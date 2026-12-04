import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { savePushSubscription, removePushSubscription } from "@/lib/store";

// POST /api/push/subscribe — register a browser push subscription
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const endpoint: string | undefined = body?.endpoint;
  const p256dh: string | undefined = body?.keys?.p256dh;
  const auth: string | undefined = body?.keys?.auth;

  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json({ error: "Invalid subscription object." }, { status: 400 });
  }

  savePushSubscription({
    userId: user.id,
    endpoint,
    p256dh,
    auth,
    userAgent: req.headers.get("user-agent") || "",
  });

  return NextResponse.json({ ok: true });
}

// DELETE /api/push/subscribe — remove a browser push subscription
export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const endpoint: string | undefined = body?.endpoint;
  if (!endpoint) return NextResponse.json({ error: "endpoint required." }, { status: 400 });

  removePushSubscription(user.id, endpoint);
  return NextResponse.json({ ok: true });
}
