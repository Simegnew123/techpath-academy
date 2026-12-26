import { NextRequest, NextResponse } from "next/server";
import { readDB, mutate, uid, nowISO } from "@/lib/store";
import { checkRateLimit, RATE_LIMITS, getClientIP } from "@/lib/rateLimit";
import { getAdminInitialPassword, getAdminSecurityAnswer } from "@/lib/auth";
import bcrypt from "bcryptjs";
import crypto from "crypto";

/**
 * Admin Recovery Endpoint — emergency owner-account repair.
 *
 * SECURITY: gated behind the RECOVERY_SECRET environment variable.
 * Every request must carry header  x-recovery-secret: <RECOVERY_SECRET>.
 * When RECOVERY_SECRET is not set, this endpoint returns 404 (disabled).
 * The previous "security answer" gate used a value committed to the
 * public repository, which was effectively public knowledge — replaced
 * by this server-side secret.
 *
 * POST body: { newPassword? }  (min 6 chars when provided)
 * Actions: create the owner account if missing (bootstrap password or
 * newPassword), force role=admin, reset password when newPassword given.
 */

const OWNER_EMAIL = "ademezerihun2013@gmail.com";

function authorized(req: NextRequest): boolean {
  const secret = process.env.RECOVERY_SECRET;
  if (!secret) return false;
  const provided = req.headers.get("x-recovery-secret") || "";
  const a = Buffer.from(secret, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) {
  return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const db = readDB();
  const owner = db.users.find((u) => u.email === OWNER_EMAIL);
  return NextResponse.json({
    ownerExists: !!owner,
    ownerRole: owner?.role || "NOT_FOUND",
    mfaEnabled: !!owner?.mfaEnabled,
    totalUsers: db.users.length,
    coursesExist: db.courses.length > 0,
  });
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const ip = getClientIP(req);
  const rl = checkRateLimit(`recover:${ip}`, RATE_LIMITS.auth);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many attempts. Try again in ${rl.retryAfter} seconds.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    );
  }

  const body = await req.json().catch(() => null);
  const newPassword = String(body?.newPassword || "").trim();
  if (newPassword && newPassword.length < 6) {
    return NextResponse.json(
      { error: "New password must be at least 6 characters." },
      { status: 400 }
    );
  }

  const db = readDB();
  const existing = db.users.find((u) => u.email === OWNER_EMAIL);

  if (existing) {
    mutate((d) => {
      const u = d.users.find((x) => x.email === OWNER_EMAIL);
      if (u) {
        u.role = "admin" as const;
        if (newPassword) u.passwordHash = bcrypt.hashSync(newPassword, 10);
      }
    });
    return NextResponse.json({
      success: true,
      message: `Owner account repaired. Role set to admin${newPassword ? " and password updated" : ""}.`,
    });
  }

  const admin = {
    id: uid(),
    name: "Simegnew Ademe",
    email: OWNER_EMAIL,
    passwordHash: bcrypt.hashSync(newPassword || getAdminInitialPassword(), 10),
    role: "admin" as const,
    bio: "IT educator and founder of TechPath Academy.",
    avatar: "",
    title: "Founder & Lead Instructor",
    createdAt: nowISO(),
    securityQuestion: "What was the name of your first pet?",
    securityAnswerHash: bcrypt.hashSync(getAdminSecurityAnswer(), 10),
  };
  mutate((d) => {
    d.users.push(admin);
  });
  return NextResponse.json({
    success: true,
    message: `Owner account created with admin role. Log in and change the password immediately.`,
  });
}
