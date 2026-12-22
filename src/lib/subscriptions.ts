/**
 * subscriptions.ts — TechPath Pro membership (all-access subscription).
 *
 * Self-contained data layer (same pattern as enterprise.ts):
 *   data/subscriptions.json
 *     { plans: SubscriptionPlan[], subscriptions: UserSubscription[] }
 *
 * Flow:
 *   1. User subscribes from /pricing → POST /api/subscription
 *      → creates a pending UserSubscription (payment ref sub_<uid>).
 *   2. PAYMENT_MODE=demo → auto-approves instantly (for testing).
 *      PAYMENT_MODE=live  → admin approves after verifying payment
 *      (Telebirr/CBE manual transfer; M-Pesa/card/paypal as available).
 *   3. Approval activates the subscription for one interval
 *      (monthly = 31 days, annual = 366 days) from now.
 *      If the user already has an active subscription, the new period
 *      STACKS on top of the current end date.
 *   4. Cancelling keeps access until currentPeriodEnd, then it lapses.
 *   5. A sweep (called lazily + from instrumentation) flips expired
 *      subscriptions and sends in-app notifications.
 */

import fs from "fs";
import path from "path";
import { uid, nowISO, createNotification, notifyAdmins } from "./store";

const DATA_DIR = path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "subscriptions.json");

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────

export type SubscriptionInterval = "monthly" | "annual";

export type SubscriptionPlan = {
  id: string;
  slug: string; // "pro-monthly" | "pro-annual"
  name: string; // "TechPath Pro"
  tagline: string;
  interval: SubscriptionInterval;
  price: number; // base currency (KES)
  originalPrice: number | null; // annual: 12x monthly (for savings badge)
  features: string[];
  badge: string | null; // "Most popular" | "Best value" | null
  active: boolean;
};

export type SubscriptionStatus =
  | "pending" // awaiting payment / admin approval
  | "active" // paid, access granted
  | "cancelled" // user cancelled renewal; access until period end
  | "expired" // period ended
  | "rejected"; // admin rejected (e.g. payment not found)

export type UserSubscription = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  planId: string;
  status: SubscriptionStatus;
  paymentMethod: string; // telebirr | cbe | mpesa | card | paypal | demo
  paymentRef: string; // shown to user for manual transfer
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null; // admin user id
  periodStart: string | null;
  currentPeriodEnd: string | null;
  cancelledAt: string | null;
  note: string; // admin review note
};

export type SubscriptionDB = {
  plans: SubscriptionPlan[];
  subscriptions: UserSubscription[];
};

// ─────────────────────────────────────────────────────────────
// Storage
// ─────────────────────────────────────────────────────────────

const emptyDB = (): SubscriptionDB => ({ plans: [], subscriptions: [] });

function readDB(): SubscriptionDB {
  const base = emptyDB();
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, "utf-8")) as Partial<SubscriptionDB>;
    return {
      plans: Array.isArray(parsed.plans) ? parsed.plans : [],
      subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
    };
  } catch {
    return base;
  }
}

function writeDB(db: SubscriptionDB): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);
}

function mutate(fn: (db: SubscriptionDB) => void): SubscriptionDB {
  const db = readDB();
  fn(db);
  writeDB(db);
  return db;
}

// ─────────────────────────────────────────────────────────────
// Seed plans (idempotent)
// ─────────────────────────────────────────────────────────────

const MONTHLY_PRICE = 1900; // KES ≈ access to everything
const ANNUAL_PRICE = 19000; // 12 x 1900 = 22800 → 2 months free

const SEED_PLANS: SubscriptionPlan[] = [
  {
    id: "plan-pro-monthly",
    slug: "pro-monthly",
    name: "TechPath Pro",
    tagline: "All-access membership, billed monthly",
    interval: "monthly",
    price: MONTHLY_PRICE,
    originalPrice: null,
    features: [
      "Unlimited access to ALL courses",
      "Hands-on labs, CTF challenges & capstones",
      "Certificates with verifiable QR codes",
      "Career roadmap & skill tracking",
      "Cancel anytime — access till period end",
    ],
    badge: "Most popular",
    active: true,
  },
  {
    id: "plan-pro-annual",
    slug: "pro-annual",
    name: "TechPath Pro Annual",
    tagline: "All-access membership, 2 months free",
    interval: "annual",
    price: ANNUAL_PRICE,
    originalPrice: MONTHLY_PRICE * 12,
    features: [
      "Everything in TechPath Pro monthly",
      "2 months free vs monthly billing",
      "Priority support ticket handling",
      "Early access to new courses",
      "Annual progress report PDF",
    ],
    badge: "Best value",
    active: true,
  },
];

export function ensureSeed(): void {
  const db = readDB();
  let changed = false;
  for (const plan of SEED_PLANS) {
    if (!db.plans.some((p) => p.id === plan.id)) {
      db.plans.push({ ...plan });
      changed = true;
    }
  }
  if (changed) {
    writeDB(db);
    console.log(`[subscriptions] seeded ${db.plans.length} plan(s)`);
  }
}

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

function addInterval(from: Date, interval: SubscriptionInterval): Date {
  const d = new Date(from);
  if (interval === "monthly") d.setDate(d.getDate() + 31);
  else d.setFullYear(d.getFullYear() + 1);
  return d;
}

export function getPlans(activeOnly = true): SubscriptionPlan[] {
  const db = readDB();
  const plans = activeOnly ? db.plans.filter((p) => p.active) : db.plans;
  // monthly first, then annual
  return plans.sort((a, b) => (a.interval === b.interval ? a.price - b.price : a.interval === "monthly" ? -1 : 1));
}

export function getPlanById(id: string): SubscriptionPlan | null {
  return readDB().plans.find((p) => p.id === id) ?? null;
}

export function getPlanBySlug(slug: string): SubscriptionPlan | null {
  return readDB().plans.find((p) => p.slug === slug) ?? null;
}

/** All subscriptions for a user, newest first. */
export function getUserSubscriptions(userId: string): UserSubscription[] {
  return readDB()
    .subscriptions.filter((s) => s.userId === userId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

/** The user's current best subscription (active or cancelled-not-yet-lapsed). */
export function getUserSubscription(userId: string): UserSubscription | null {
  const subs = getUserSubscriptions(userId).filter(
    (s) => s.status === "active" || s.status === "cancelled"
  );
  if (subs.length === 0) return null;
  // pick the one with the furthest currentPeriodEnd
  const best = subs.reduce((a, b) =>
    (a.currentPeriodEnd || "") > (b.currentPeriodEnd || "") ? a : b
  );
  // lazily expire
  if (best.currentPeriodEnd && new Date(best.currentPeriodEnd) <= new Date()) {
    expireSubscription(best.id);
    return { ...best, status: "expired" };
  }
  return best;
}

export function hasActiveSubscription(userId: string): boolean {
  const sub = getUserSubscription(userId);
  return !!sub && (sub.status === "active" || sub.status === "cancelled");
}

// ─────────────────────────────────────────────────────────────
// Lifecycle
// ─────────────────────────────────────────────────────────────

/** Step 1: user requests a subscription → pending record with payment ref. */
export function createSubscription(input: {
  userId: string;
  userName: string;
  userEmail: string;
  planId: string;
  paymentMethod: string;
}): { subscription: UserSubscription; ref: string } {
  const plan = getPlanById(input.planId);
  if (!plan) throw new Error("Plan not found");
  const ref = `sub_${uid().replace(/-/g, "").slice(0, 12)}`;
  const sub: UserSubscription = {
    id: uid(),
    userId: input.userId,
    userName: input.userName,
    userEmail: input.userEmail,
    planId: plan.id,
    status: "pending",
    paymentMethod: input.paymentMethod,
    paymentRef: ref,
    createdAt: nowISO(),
    reviewedAt: null,
    reviewedBy: null,
    periodStart: null,
    currentPeriodEnd: null,
    cancelledAt: null,
    note: "",
  };
  mutate((db) => db.subscriptions.push(sub));

  createNotification({
    userId: input.userId,
    type: "payment",
    title: "⏳ Subscription pending",
    message: `Your ${plan.name} subscription request was received. Complete payment with ref ${ref}. You'll get access as soon as it's confirmed.`,
    link: "/dashboard",
  });
  notifyAdmins(
    "Subscription pending approval",
    `${input.userName} requested ${plan.name} (ref ${ref}). Verify payment and approve.`,
    "/admin/subscriptions"
  );

  return { subscription: sub, ref };
}

/** Step 2: admin approves → activate or stack on existing period. */
export function approveSubscription(subId: string, adminId: string): UserSubscription {
  const db = mutate((d) => {
    const sub = d.subscriptions.find((s) => s.id === subId);
    if (!sub) throw new Error("Subscription not found");
    if (sub.status !== "pending") throw new Error(`Subscription is already ${sub.status}`);

    const plan = d.plans.find((p) => p.id === sub.planId);
    if (!plan) throw new Error("Plan not found");

    const now = new Date();
    // Stack on the furthest existing active/cancelled period, else start now.
    const existing = d.subscriptions
      .filter(
        (s) =>
          s.userId === sub.userId &&
          (s.status === "active" || s.status === "cancelled") &&
          s.currentPeriodEnd &&
          new Date(s.currentPeriodEnd) > now
      )
      .sort((a, b) => (a.currentPeriodEnd! < b.currentPeriodEnd! ? 1 : -1))[0];

    const startFrom = existing ? new Date(existing.currentPeriodEnd!) : now;
    const end = addInterval(startFrom, plan.interval);

    sub.status = "active";
    sub.reviewedAt = nowISO();
    sub.reviewedBy = adminId;
    sub.periodStart = existing ? existing.periodStart : nowISO();
    sub.currentPeriodEnd = end.toISOString();

    createNotification({
      userId: sub.userId,
      type: "payment",
      title: "🎉 Subscription active!",
      message:
        `Your ${plan.name} membership is active until ${end.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}. ` +
        `ALL courses are now unlocked — happy learning!`,
      link: "/courses",
    });
  });
  return db.subscriptions.find((s) => s.id === subId)!;
}

/** Admin rejects a pending request (e.g. payment not found). */
export function rejectSubscription(subId: string, adminId: string, note = ""): UserSubscription {
  const db = mutate((d) => {
    const sub = d.subscriptions.find((s) => s.id === subId);
    if (!sub) throw new Error("Subscription not found");
    if (sub.status !== "pending") throw new Error(`Subscription is already ${sub.status}`);
    sub.status = "rejected";
    sub.reviewedAt = nowISO();
    sub.reviewedBy = adminId;
    sub.note = note;
    createNotification({
      userId: sub.userId,
      type: "payment",
      title: "❌ Subscription not confirmed",
      message:
        `We couldn't verify your payment (ref ${sub.paymentRef}). ` +
        (note ? `Note: ${note}. ` : "") +
        `If you already paid, contact support with your receipt.`,
      link: "/pricing",
    });
  });
  return db.subscriptions.find((s) => s.id === subId)!;
}

/** User cancels renewal — keeps access until currentPeriodEnd. */
export function cancelSubscription(subId: string): UserSubscription {
  const db = mutate((d) => {
    const sub = d.subscriptions.find((s) => s.id === subId);
    if (!sub) throw new Error("Subscription not found");
    if (sub.status !== "active") throw new Error("Only active subscriptions can be cancelled");
    sub.status = "cancelled";
    sub.cancelledAt = nowISO();
    const end = sub.currentPeriodEnd
      ? new Date(sub.currentPeriodEnd).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
      : "the period end";
    createNotification({
      userId: sub.userId,
      type: "payment",
      title: "Subscription cancelled",
      message: `Your TechPath Pro membership won't renew. You keep full access until ${end}.`,
      link: "/pricing",
    });
  });
  return db.subscriptions.find((s) => s.id === subId)!;
}

/** User un-cancels (before expiry). */
export function reactivateSubscription(subId: string): UserSubscription {
  const db = mutate((d) => {
    const sub = d.subscriptions.find((s) => s.id === subId);
    if (!sub) throw new Error("Subscription not found");
    if (sub.status !== "cancelled") throw new Error("Only cancelled subscriptions can be reactivated");
    if (sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) <= new Date()) {
      throw new Error("This subscription already expired — please subscribe again");
    }
    sub.status = "active";
    sub.cancelledAt = null;
    createNotification({
      userId: sub.userId,
      type: "payment",
      title: "✅ Subscription reactivated",
      message: "Welcome back! Your TechPath Pro membership will renew normally.",
      link: "/dashboard",
    });
  });
  return db.subscriptions.find((s) => s.id === subId)!;
}

function expireSubscription(subId: string): void {
  mutate((d) => {
    const sub = d.subscriptions.find((s) => s.id === subId);
    if (!sub) return;
    if (sub.status === "active" || sub.status === "cancelled") {
      sub.status = "expired";
      createNotification({
        userId: sub.userId,
        type: "payment",
        title: "⌛ Subscription expired",
        message:
          "Your TechPath Pro membership has ended. Re-subscribe any time to unlock ALL courses again — your progress is saved.",
        link: "/pricing",
      });
    }
  });
}

// ─────────────────────────────────────────────────────────────
// Sweep (expiry + 3-day warning) — called from instrumentation
// ─────────────────────────────────────────────────────────────

export function runSubscriptionSweep(): { expired: number; warned: number } {
  let expired = 0;
  let warned = 0;
  const now = new Date();
  const db = readDB();

  for (const sub of db.subscriptions) {
    if (!sub.currentPeriodEnd) continue;
    const end = new Date(sub.currentPeriodEnd);
    const daysLeft = (end.getTime() - now.getTime()) / 86_400_000;
    const note = sub.note || "";

    if ((sub.status === "active" || sub.status === "cancelled") && daysLeft <= 0) {
      expireSubscription(sub.id);
      expired++;
    } else if (sub.status === "active" && daysLeft > 0 && daysLeft <= 3 && !note.includes("[warned]")) {
      mutate((d) => {
        const s = d.subscriptions.find((x) => x.id === sub.id);
        if (!s) return;
        s.note = ((s.note || "") + " [warned]").trim();
        createNotification({
          userId: s.userId,
          type: "payment",
          title: "⏰ Subscription expiring soon",
          message:
            `Your TechPath Pro membership ends on ${end.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}. ` +
            `Renew now to keep access to ALL courses.`,
          link: "/pricing",
        });
      });
      warned++;
    }
  }
  return { expired, warned };
}

// ─────────────────────────────────────────────────────────────
// Admin stats
// ─────────────────────────────────────────────────────────────

export function getSubscriptionStats() {
  const db = readDB();
  const now = new Date();
  const active = db.subscriptions.filter(
    (s) =>
      (s.status === "active" || s.status === "cancelled") &&
      s.currentPeriodEnd &&
      new Date(s.currentPeriodEnd) > now
  );
  const pending = db.subscriptions.filter((s) => s.status === "pending");

  // MRR = sum of monthly-equivalent revenue of active subs
  let mrr = 0;
  for (const s of active) {
    const plan = db.plans.find((p) => p.id === s.planId);
    if (!plan) continue;
    mrr += plan.interval === "monthly" ? plan.price : plan.price / 12;
  }

  return {
    activeCount: active.length,
    pendingCount: pending.length,
    mrr: Math.round(mrr),
    arr: Math.round(mrr * 12),
    total: db.subscriptions.length,
  };
}

export function listSubscriptions(status?: SubscriptionStatus): UserSubscription[] {
  const db = readDB();
  const subs = [...db.subscriptions].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return status ? subs.filter((s) => s.status === status) : subs;
}
