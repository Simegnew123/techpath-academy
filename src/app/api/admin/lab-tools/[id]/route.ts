// Admin Lab Tools [id] API — PATCH (update) + DELETE
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getLabToolById,
  updateLabTool,
  deleteLabTool,
} from "@/lib/labTools";
import type { LabToolCategory, LabToolType } from "@/lib/labTools";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "instructor")) {
    return NextResponse.json({ error: "Admin or instructor access required." }, { status: 403 });
  }

  const tool = getLabToolById(id);
  if (!tool) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const updates: Record<string, unknown> = {};
  const allowed = [
    "name", "description", "category", "type", "icon", "launchUrl",
    "iframeAllowed", "ltiConfig", "environmentSpec", "guideContent",
    "scopeNote", "expectedMinutes", "prerequisiteLessonId",
    "prerequisiteProgressPct", "isActive", "order",
  ];
  for (const f of allowed) {
    if (body[f] !== undefined) updates[f] = body[f];
  }

  updateLabTool(id, updates);
  return NextResponse.json({ success: true });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const tool = getLabToolById(id);
    if (!tool) return NextResponse.json({ error: "Not found." }, { status: 404 });

  deleteLabTool(id);
  return NextResponse.json({ success: true });
}
