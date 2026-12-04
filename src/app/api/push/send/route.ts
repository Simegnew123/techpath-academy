import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getPushSubscriptionsForUser,
  getAllPushSubscriptions,
  removePushSubscriptionByEndpoint,
} from "@/lib/store";
import { sendWebPush, isWebPushConfigured } from "@/lib/webpush";

// POST /api/push/send — deliver a web-push notification.
// Admins/instructors may target a specific user (userId) or broadcast to all.
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
  if (user.role !== "admin" && user.role !== "instructor") {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  if (!isWebPushConfigured()) {
    return NextResponse.json(
      { error: "Web push is not configured. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY." },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => null);
  const title: string = body?.title || "TechPath Academy";
  const text: string = body?.body || "";
  const url: string = body?.url || "/dashboard";
  const targetUserId: string | undefined = body?.userId;

  const subs = targetUserId
    ? getPushSubscriptionsForUser(targetUserId)
    : getAllPushSubscriptions();

  let sent = 0;
  let pruned = 0;
  const errors: string[] = [];

  for (const sub of subs) {
    try {
      const status = await sendWebPush(
        { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
        { title, body: text, url }
      );
      if (status >= 200 && status < 300) {
        sent++;
      } else if (status === 404 || status === 410) {
        // Subscription is gone — prune it.
        removePushSubscriptionByEndpoint(sub.endpoint);
        pruned++;
      } else {
        errors.push(`${status}`);
      }
    } catch (e: any) {
      errors.push(e?.message || "send failed");
    }
  }

  return NextResponse.json({ ok: true, candidates: subs.length, sent, pruned, errors });
}
