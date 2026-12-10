import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { runSessionReminderSweep } from "@/lib/viltEmail";
import { isEmailConfigured } from "@/lib/email";

// GET/POST /api/sessions/reminders — deliver due VILT reminder emails.
//
// Intended to be called by a scheduler (Render Cron Job / external cron).
// Auth (either):
//   • `Authorization: Bearer <CRON_SECRET>` (or `?secret=<CRON_SECRET>`), OR
//   • an admin/instructor session.
// If CRON_SECRET is unset, only session auth is accepted.

async function authorize(req: NextRequest): Promise<boolean> {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const header = req.headers.get("authorization") || "";
    const qs = new URL(req.url).searchParams.get("secret");
    if (header === `Bearer ${secret}` || qs === secret) return true;
  }
  const user = await getCurrentUser().catch(() => null);
  return !!user && (user.role === "admin" || user.role === "instructor");
}

async function handle(req: NextRequest) {
  if (!(await authorize(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isEmailConfigured()) {
    return NextResponse.json(
      { configured: false, message: "SMTP not configured — set SMTP_HOST/USER/PASS to enable reminders." },
      { status: 200 }
    );
  }
  const result = await runSessionReminderSweep();
  return NextResponse.json(result);
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
