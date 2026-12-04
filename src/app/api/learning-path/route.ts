import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { buildLearningPath } from "@/lib/adaptive";

// GET /api/learning-path[?courseId=xxx&limit=n]
// Returns a personalised, adaptive learning path for the current user based on
// their quiz attempts and competency skill profile.
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);

  // Users see their own path; admins/instructors may request another learner's.
  const targetUserId = searchParams.get("userId") || user.id;
  if (targetUserId !== user.id && user.role !== "admin" && user.role !== "instructor") {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const courseId = searchParams.get("courseId") || undefined;
  const limit = parseInt(searchParams.get("limit") || "8", 10);

  const path = buildLearningPath(targetUserId, {
    courseId,
    limit: Number.isFinite(limit) && limit > 0 ? limit : 8,
  });

  return NextResponse.json({ path });
}
