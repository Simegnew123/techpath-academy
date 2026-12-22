import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getUserSubscription,
  getPlanById,
  cancelSubscription,
  reactivateSubscription,
} from "@/lib/subscriptions";

/** GET /api/subscription/me — my subscription status + plan details. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

  const sub = getUserSubscription(user.id);
  if (!sub) return NextResponse.json({ subscription: null });
  const plan = getPlanById(sub.planId);

  return NextResponse.json({
    subscription: {
      id: sub.id,
      status: sub.status,
      planName: plan?.name ?? "TechPath Pro",
      planInterval: plan?.interval,
      price: plan?.price,
      paymentMethod: sub.paymentMethod,
      paymentRef: sub.paymentRef,
      periodStart: sub.periodStart,
      currentPeriodEnd: sub.currentPeriodEnd,
      cancelledAt: sub.cancelledAt,
    },
  });
}

/** POST /api/subscription/me — actions: cancel | reactivate. */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const action = String(body?.action || "");

  const sub = getUserSubscription(user.id);
  if (!sub || sub.status === "expired") {
    return NextResponse.json({ error: "No active subscription found." }, { status: 404 });
  }

  if (action === "cancel") {
    if (sub.status !== "active") {
      return NextResponse.json({ error: "Subscription is already set to cancel." }, { status: 400 });
    }
    cancelSubscription(sub.id);
    return NextResponse.json({ success: true, message: "Subscription will not renew. Access continues until the period ends." });
  }

  if (action === "reactivate") {
    if (sub.status !== "cancelled") {
      return NextResponse.json({ error: "Only cancelled subscriptions can be reactivated." }, { status: 400 });
    }
    reactivateSubscription(sub.id);
    return NextResponse.json({ success: true, message: "Subscription reactivated." });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
