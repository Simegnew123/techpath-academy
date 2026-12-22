import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getManualPaymentInfo, getPaymentConfig } from "@/lib/payments";
import {
  ensureSeed,
  getPlans,
  getPlanById,
  createSubscription,
  approveSubscription,
  getUserSubscription,
} from "@/lib/subscriptions";

/** GET /api/subscription — public: list active plans (+ my status if logged in). */
export async function GET() {
  ensureSeed();
  const user = await getCurrentUser();
  const plans = getPlans().map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    tagline: p.tagline,
    interval: p.interval,
    price: p.price,
    originalPrice: p.originalPrice,
    features: p.features,
    badge: p.badge,
  }));
  const mySub = user ? getUserSubscription(user.id) : null;
  return NextResponse.json({
    plans,
    currency: process.env.CURRENCY || "KES",
    demoMode: (process.env.PAYMENT_MODE || "demo") !== "live",
    mySubscription: mySub
      ? {
          id: mySub.id,
          planId: mySub.planId,
          status: mySub.status,
          currentPeriodEnd: mySub.currentPeriodEnd,
        }
      : null,
  });
}

/**
 * POST /api/subscription — subscribe to a plan.
 * Body: { planId: string, method: "telebirr" | "cbe" | "mpesa" | "card" | "paypal" | "demo" }
 *
 * PAYMENT_MODE=demo → auto-approves instantly.
 * PAYMENT_MODE=live → manual transfer (telebirr/cbe) creates a pending
 * subscription; the admin approves after verifying payment.
 */
export async function POST(req: NextRequest) {
  ensureSeed();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const planId = String(body?.planId || "");
  const method = String(body?.method || "demo");

  const plan = getPlanById(planId);
  if (!plan || !plan.active) {
    return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  }

  const config = getPaymentConfig();
  const demoMode = config.demoMode;

  // In live mode, only manual methods are supported for subscriptions (v1).
  if (!demoMode && !["telebirr", "cbe"].includes(method)) {
    return NextResponse.json(
      { error: "Subscriptions currently support Telebirr and CBE. Card/M-Pesa/PayPal coming soon." },
      { status: 400 }
    );
  }

  const { subscription, ref } = createSubscription({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    planId: plan.id,
    paymentMethod: method,
  });

  // Demo mode: approve instantly so the flow is testable end-to-end.
  if (demoMode) {
    approveSubscription(subscription.id, "demo-auto");
    return NextResponse.json({
      success: true,
      ref,
      demoApproved: true,
      message: "Subscription activated (demo mode).",
      redirect: "/dashboard?subscribed=1",
    });
  }

  // Live mode: manual transfer instructions
  const info = getManualPaymentInfo(method as "telebirr" | "cbe");
  return NextResponse.json({
    success: true,
    ref,
    pending: true,
    amount: plan.price,
    currency: process.env.CURRENCY || "KES",
    account: info.account,
    accountName: info.name,
    instructions: info.note,
    message: `Complete the ${method === "telebirr" ? "Telebirr" : "CBE"} transfer using ref ${ref}, then wait for admin confirmation.`,
  });
}
