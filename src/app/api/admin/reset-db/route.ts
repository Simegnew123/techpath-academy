import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { readDB, writeDB, emptyDB } from "@/lib/store";
import { readEnterprise } from "@/lib/enterprise";
import { autoSeed } from "@/lib/autoseed";
import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");

function backupFile(name: string): string | null {
  const src = path.join(DATA_DIR, name);
  if (!fs.existsSync(src)) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dst = path.join(DATA_DIR, `${name}.backup-${stamp}`);
  fs.copyFileSync(src, dst);
  return path.basename(dst);
}

function snapshot() {
  const db = readDB();
  const ent = readEnterprise();
  let subsCount = 0;
  try {
    subsCount = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "subscriptions.json"), "utf-8")).subscriptions.length;
  } catch {
    subsCount = 0;
  }
  return {
    users: db.users.length,
    courses: db.courses.length,
    enrollments: db.enrollments.length,
    certificates: db.certificates.length,
    payments: db.payments.length,
    notifications: db.notifications.length,
    auditLogs: db.auditLogs.length,
    organizations: ent.organizations.length,
    supportTickets: ent.supportTickets.length,
    kbArticles: ent.kbArticles.length,
    securityFindings: ent.securityFindings.length,
    subscriptions: subsCount,
  };
}

/**
 * POST /api/admin/reset-db — factory reset to fresh-deployment state.
 *
 * Body: { confirm: "RESET" } — required to prevent accidental calls.
 *
 * What it does:
 *   1. Backs up data/db.json and data/enterprise.json (timestamped copies
 *      stay in data/ so nothing is lost).
 *   2. Wipes db.json to an empty database — all users, sessions, payments,
 *      enrollments, certificates, tickets, and notifications are cleared.
 *   3. Re-runs autoSeed(): restores the admin account, categories, courses,
 *      demo student + reviews, public KB, and demo org (same state as a
 *      brand-new deployment).
 *
 * After the reset, all sessions are invalid — everyone must re-login.
 */
export async function POST(req: NextRequest) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { confirm?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (body.confirm !== "RESET") {
    return NextResponse.json(
      { error: 'Missing confirm field. Send { "confirm": "RESET" } to proceed.' },
      { status: 400 }
    );
  }

  try {
    const before = snapshot();
    const dbBackup = backupFile("db.json");
    const entBackup = backupFile("enterprise.json");
    const subBackup = backupFile("subscriptions.json");

    // 1. Factory-reset the main database (users, sessions, payments, …)
    writeDB(emptyDB());

    // 2. Wipe TechPath Pro subscriptions (fresh plans re-seed below)
    fs.writeFileSync(
      path.join(DATA_DIR, "subscriptions.json"),
      JSON.stringify({ plans: [], subscriptions: [] }, null, 2)
    );

    // 3. Re-seed to fresh-deployment state (admin, categories, courses,
    //    demo student + reviews, public KB, demo org)
    autoSeed();

    // 4. Re-seed subscription plans
    const { ensureSeed } = await import("@/lib/subscriptions");
    ensureSeed();

    const after = snapshot();

    return NextResponse.json({
      success: true,
      message:
        "Platform data reset to fresh-deployment state. All test users, " +
        "sessions, payments, enrollments, and tickets cleared. Admin account " +
        "and courses restored. Everyone must re-login.",
      backups: { db: dbBackup, enterprise: entBackup, subscriptions: subBackup },
      before,
      after,
    });
  } catch (err) {
    console.error("[reset-db] failed:", err);
    return NextResponse.json(
      { error: "Reset failed. Timestamped backups (if written) are in the data/ directory." },
      { status: 500 }
    );
  }
}
