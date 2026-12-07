// Admin Lab Tools API — GET (list all) + POST (create)
// Admin/instructor only
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getAllLabTools,
  createLabTool,
  LAB_CATEGORY_META,
  LAB_TYPE_META,
} from "@/lib/labTools";
import type { LabToolCategory, LabToolType } from "@/lib/labTools";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "instructor")) {
    return NextResponse.json({ error: "Admin or instructor access required." }, { status: 403 });
  }

  const tools = getAllLabTools();
  return NextResponse.json({
    tools,
    categories: LAB_CATEGORY_META,
    types: LAB_TYPE_META,
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "instructor")) {
    return NextResponse.json({ error: "Admin or instructor access required." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  // Validate required fields
  const required = ["courseId", "name", "category", "type", "scopeNote"];
  for (const f of required) {
    if (!body[f]) return NextResponse.json({ error: `Missing field: ${f}` }, { status: 400 });
  }

  const tool = createLabTool({
    courseId: body.courseId,
    name: body.name,
    description: body.description || "",
    category: body.category as LabToolCategory,
    type: body.type as LabToolType,
    icon: body.icon || "🧪",
    launchUrl: body.launchUrl || "",
    iframeAllowed: body.iframeAllowed ?? false,
    ltiConfig: body.ltiConfig || undefined,
    environmentSpec: body.environmentSpec || undefined,
    guideContent: body.guideContent || undefined,
    scopeNote: body.scopeNote,
    expectedMinutes: body.expectedMinutes || 30,
    prerequisiteLessonId: body.prerequisiteLessonId || undefined,
    prerequisiteProgressPct: body.prerequisiteProgressPct || undefined,
    isActive: body.isActive ?? true,
    order: body.order ?? 0,
  });

  return NextResponse.json({ success: true, tool });
}
