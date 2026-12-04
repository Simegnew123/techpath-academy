import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { removePushSubscription } from "@/lib/store";

// POST /api/push/unsubscribe — remove a browser push subscription
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const endpoint: string | undefined = body?.endpoint;
  if (!endpoint) return NextResponse.json({ error: "endpoint required." }, { status: 400 });

  removePushSubscription(user.id, endpoint);
  return NextResponse.json({ ok: true });
}
