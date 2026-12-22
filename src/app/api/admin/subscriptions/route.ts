import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  ensureSeed,
  listSubscriptions,
  getSubscriptionStats,
  getPlanById,
  approveSubscription,
  rejectSubscription,
  type SubscriptionStatus,
} from "@/lib/subscriptions";

/** GET /api/admin/subscriptions?status=pending — admin: list + stats. */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  ensureSeed();

  const status = (req.nextUrl.searchParams.get("status") || "") as SubscriptionStatus | "";
  const subs = listSubscriptions(status === "" ? undefined : status).map((s) => ({
    id: s.id,
    userId: s.userId,
    userName: s.userName,
    userEmail: s.userEmail,
    planId: s.planId,
    planName: getPlanById(s.planId)?.name ?? s.planId,
    status: s.status,
    paymentMethod: s.paymentMethod,
    paymentRef: s.paymentRef,
    createdAt: s.createdAt,
    reviewedAt: s.reviewedAt,
    periodStart: s.periodStart,
    currentPeriodEnd: s.currentPeriodEnd,
    note: s.note,
  }));

  return NextResponse.json({ subscriptions: subs, stats: getSubscriptionStats() });
}

/** POST /api/admin/subscriptions — approve or reject a pending subscription. */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const subId = String(body?.subscriptionId || "");
  const action = String(body?.action || "");
  const note = String(body?.note || "");

  try {
    if (action === "approve") {
      const sub = approveSubscription(subId, user.id);
      return NextResponse.json({
        success: true,
        message: `Subscription approved — active until ${new Date(sub.currentPeriodEnd || "").toLocaleDateString("en-GB")}.`,
      });
    }
    if (action === "reject") {
      rejectSubscription(subId, user.id, note);
      return NextResponse.json({ success: true, message: "Subscription rejected." });
    }
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Action failed." }, { status: 400 });
  }
}
