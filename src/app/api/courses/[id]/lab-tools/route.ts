// GET /api/courses/[id]/lab-tools
// Returns active lab tools for a course — enrollment-gated.
// Also returns the user's completion status for each tool.
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readDB } from "@/lib/store";
import {
  getLabToolsForCourse,
  isLabToolCompleted,
  LAB_CATEGORY_META,
  LAB_TYPE_META,
  checkLabAccess,
} from "@/lib/labTools";
import type { LabToolCategory } from "@/lib/labTools";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();

  const db = readDB();
  const course = db.courses.find((c) => c.id === id);
  if (!course) {
    return NextResponse.json({ error: "Course not found." }, { status: 404 });
  }

  // Enrollment check — free courses bypass, unauthenticated users see nothing
  if (course.price > 0) {
    if (!user) {
      return NextResponse.json(
        { error: "You must be logged in and enrolled to view lab tools." },
        { status: 401 }
      );
    }
    const enrolled = db.enrollments.some(
      (e) => e.userId === user.id && e.courseId === id
    );
    if (!enrolled) {
      return NextResponse.json(
        { error: "You must be enrolled in this course to access lab tools." },
        { status: 403 }
      );
    }
  }

  const tools = getLabToolsForCourse(id);

  // Enrich with completion status + access check
  const enriched = tools.map((t) => {
    const completed = user ? isLabToolCompleted(user.id, t.id) : false;
    const access = user ? checkLabAccess(user.id, t) : { allowed: false, reason: "Not logged in." };
    return {
      ...t,
      completed,
      accessAllowed: access.allowed,
      accessReason: access.allowed ? "" : access.reason,
      categoryMeta: LAB_CATEGORY_META[t.category as LabToolCategory],
      typeMeta: LAB_TYPE_META[t.type],
      // Strip sensitive fields
      ltiConfig: t.ltiConfig ? { deploymentId: t.ltiConfig.deploymentId } : undefined,
      guideContent: undefined, // guide is fetched on demand
    };
  });

  // Group by category
  const grouped: Record<string, typeof enriched> = {};
  for (const t of enriched) {
    if (!grouped[t.category]) grouped[t.category] = [];
    grouped[t.category].push(t);
  }

  return NextResponse.json({
    course: { id: course.id, title: course.title, slug: course.slug },
    tools: enriched,
    grouped,
    categories: LAB_CATEGORY_META,
  });
}
