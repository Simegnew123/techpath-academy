import { NextResponse } from "next/server";
import { readDB } from "@/lib/store";

/**
 * Public diagnostic endpoint — returns only aggregate counts.
 * Deliberately exposes no PII: no user emails, roles, or filesystem paths.
 * Use this to check whether the database survived a restart.
 */
export async function GET() {
  const db = readDB();
  return NextResponse.json({
    status: "ok",
    totalUsers: db.users.length,
    totalCourses: db.courses.length,
    timestamp: new Date().toISOString(),
  });
}
