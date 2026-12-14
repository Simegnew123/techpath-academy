// revenue.ts — Instructor revenue share & payouts.
//
// Self-contained data layer backed by data/revenue.json so it never
// destabilises the main single-file store. Import from server components
// and route handlers only (uses fs).
//
// Money flow:
//   payment marked "paid" → settlePaymentForInstructor() → Earning record
//   instructor requests payout → Withdrawal (pending)
//   admin marks payout sent  → Withdrawal (paid) + earnings marked withdrawn

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { readDB as readMainDB, createAuditLog } from "./store";

// ---------------------------------------------------------------
// Config
// ---------------------------------------------------------------

// Platform keeps this percentage; instructor receives the rest.
const PLATFORM_SHARE_PCT = Number(process.env.PLATFORM_SHARE_PCT || 30);

export function instructorSharePct(): number {
  return Math.max(0, Math.min(100, 100 - PLATFORM_SHARE_PCT));
}

// ---------------------------------------------------------------
// Types
// ---------------------------------------------------------------

export type Earning = {
  id: string;
  instructorId: string;
  instructorName: string;
  studentId: string;
  studentName: string;
  courseId: string;
  courseTitle: string;
  paymentId: string;
  paymentRef: string;
  grossAmount: number;
  platformShare: number;        // absolute amount kept by the platform
  netAmount: number;            // instructor payout amount
  method: string;               // telebirr | cbe | paypal | card | mpesa | demo
  status: "accrued" | "withdrawn";
  withdrawalId: string | null;
  createdAt: string;
};

export type Withdrawal = {
  id: string;
  instructorId: string;
  instructorName: string;
  amount: number;
  method: string;               // telebirr | cbe | paypal | bank
  destination: string;          // phone / account / paypal email
  status: "pending" | "paid" | "rejected";
  earningIds: string[];
  requestedAt: string;
  processedAt: string | null;
  processedBy: string | null;
  note: string | null;
};

export type RevenueDB = {
  earnings: Earning[];
  withdrawals: Withdrawal[];
};

// ---------------------------------------------------------------
// Storage
// ---------------------------------------------------------------

const DATA_DIR = path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "revenue.json");

const emptyDB = (): RevenueDB => ({ earnings: [], withdrawals: [] });

function uid(): string {
  return crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function nowISO(): string {
  return new Date().toISOString();
}

function readDB(): RevenueDB {
  try {
    const raw = fs.readFileSync(FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<RevenueDB>;
    return {
      earnings: Array.isArray(parsed.earnings) ? parsed.earnings : [],
      withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [],
    };
  } catch {
    return emptyDB();
  }
}

function writeDB(db: RevenueDB): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}

// ---------------------------------------------------------------
// Settlement
// ---------------------------------------------------------------

/**
 * Idempotent: accrues the instructor's share for a payment that just
 * became "paid". Safe to call from every payment-confirmation path
 * (admin verify, PayPal capture, Flutterwave callback, demo checkout).
 */
export function settlePaymentForInstructor(paymentId: string): Earning | null {
  const main = readMainDB();
  const payment = main.payments.find((p) => p.id === paymentId);
  if (!payment || payment.status !== "paid") return null;

  const course = main.courses.find((c) => c.id === payment.courseId);
  if (!course) return null;

  const instructor = main.users.find((u) => u.id === course.instructorId);
  if (!instructor) return null;

  // Self-purchase: instructor buying their own course → no payout
  if (instructor.id === payment.userId) return null;

  const db = readDB();
  if (db.earnings.some((e) => e.paymentId === payment.id)) return null; // already settled

  const share = instructorSharePct() / 100;
  const netAmount = Math.round(payment.amount * share * 100) / 100;
  const platformShare = Math.round((payment.amount - netAmount) * 100) / 100;

  const student = main.users.find((u) => u.id === payment.userId);

  const earning: Earning = {
    id: uid(),
    instructorId: instructor.id,
    instructorName: instructor.name,
    studentId: payment.userId,
    studentName: student?.name || "Student",
    courseId: course.id,
    courseTitle: course.title,
    paymentId: payment.id,
    paymentRef: payment.ref,
    grossAmount: payment.amount,
    platformShare,
    netAmount,
    method: payment.method,
    status: "accrued",
    withdrawalId: null,
    createdAt: nowISO(),
  };

  db.earnings.push(earning);
  writeDB(db);
  return earning;
}

// ---------------------------------------------------------------
// Queries
// ---------------------------------------------------------------

export type InstructorEarningsSummary = {
  totalAccrued: number;
  totalWithdrawn: number;
  availableBalance: number;
  earningsCount: number;
  sharePct: number;
  byCourse: { courseTitle: string; netAmount: number; sales: number }[];
};

export function getInstructorEarnings(instructorId: string): { summary: InstructorEarningsSummary; earnings: Earning[] } {
  const db = readDB();
  const earnings = db.earnings
    .filter((e) => e.instructorId === instructorId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const totalAccrued = earnings.reduce((s, e) => s + e.netAmount, 0);
  const totalWithdrawn = earnings
    .filter((e) => e.status === "withdrawn")
    .reduce((s, e) => s + e.netAmount, 0);

  const byCourseMap = new Map<string, { courseTitle: string; netAmount: number; sales: number }>();
  for (const e of earnings) {
    const cur = byCourseMap.get(e.courseId) || { courseTitle: e.courseTitle, netAmount: 0, sales: 0 };
    cur.netAmount += e.netAmount;
    cur.sales += 1;
    byCourseMap.set(e.courseId, cur);
  }

  return {
    summary: {
      totalAccrued: Math.round(totalAccrued * 100) / 100,
      totalWithdrawn: Math.round(totalWithdrawn * 100) / 100,
      availableBalance: Math.round((totalAccrued - totalWithdrawn) * 100) / 100,
      earningsCount: earnings.length,
      sharePct: instructorSharePct(),
      byCourse: Array.from(byCourseMap.values()).sort((a, b) => b.netAmount - a.netAmount),
    },
    earnings,
  };
}

export function getAllEarnings(): Earning[] {
  return readDB().earnings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getWithdrawals(status?: Withdrawal["status"]): Withdrawal[] {
  const db = readDB();
  return status ? db.withdrawals.filter((w) => w.status === status) : db.withdrawals;
}

export function getInstructorWithdrawals(instructorId: string): Withdrawal[] {
  return readDB().withdrawals.filter((w) => w.instructorId === instructorId);
}

// ---------------------------------------------------------------
// Withdrawals
// ---------------------------------------------------------------

export function requestWithdrawal(
  instructorId: string,
  method: string,
  destination: string
): { ok: true; withdrawal: Withdrawal } | { ok: false; error: string } {
  const db = readDB();
  const accrued = db.earnings.filter((e) => e.instructorId === instructorId && e.status === "accrued");
  const available = Math.round(accrued.reduce((s, e) => s + e.netAmount, 0) * 100) / 100;

  if (available <= 0) return { ok: false, error: "No accrued balance available for withdrawal." };
  if (!method || !destination) return { ok: false, error: "Payout method and destination are required." };

  const pending = db.withdrawals.some((w) => w.instructorId === instructorId && w.status === "pending");
  if (pending) return { ok: false, error: "You already have a pending withdrawal request." };

  const main = readMainDB();
  const instructor = main.users.find((u) => u.id === instructorId);

  const withdrawal: Withdrawal = {
    id: uid(),
    instructorId,
    instructorName: instructor?.name || "Instructor",
    amount: available,
    method,
    destination,
    status: "pending",
    earningIds: accrued.map((e) => e.id),
    requestedAt: nowISO(),
    processedAt: null,
    processedBy: null,
    note: null,
  };

  db.withdrawals.push(withdrawal);
  writeDB(db);
  return { ok: true, withdrawal };
}

export function processWithdrawal(
  withdrawalId: string,
  adminUserId: string,
  decision: "paid" | "rejected",
  note?: string
): { ok: true; withdrawal: Withdrawal } | { ok: false; error: string } {
  const db = readDB();
  const w = db.withdrawals.find((x) => x.id === withdrawalId);
  if (!w) return { ok: false, error: "Withdrawal not found." };
  if (w.status !== "pending") return { ok: false, error: `Withdrawal already ${w.status}.` };

  w.status = decision;
  w.processedAt = nowISO();
  w.processedBy = adminUserId;
  w.note = note || null;

  if (decision === "paid") {
    // Mark the included earnings as withdrawn
    for (const e of db.earnings) {
      if (w.earningIds.includes(e.id)) {
        e.status = "withdrawn";
        e.withdrawalId = w.id;
      }
    }
  }

  writeDB(db);

  const adminName = readMainDB().users.find((u) => u.id === adminUserId)?.name || "admin";
  createAuditLog({
    userId: adminUserId,
    userName: adminName,
    action: decision === "paid" ? "WITHDRAWAL_PAID" : "WITHDRAWAL_REJECTED",
    entity: "withdrawal",
    entityId: withdrawalId,
    details: `Payout ${decision} for ${w.instructorName}: ${w.amount} via ${w.method}${note ? ` — ${note}` : ""}`,
  });

  return { ok: true, withdrawal: w };
}
