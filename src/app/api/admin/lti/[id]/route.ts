// DELETE /api/admin/lti/[id] — remove an LTI platform registration (admin).
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { deleteLtiPlatform } from "@/lib/ltiTool";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const { id } = await params;
  const ok = deleteLtiPlatform(id);
  if (!ok) return NextResponse.json({ error: "Platform not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
