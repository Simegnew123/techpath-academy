import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getFindings,
  createFinding,
  updateFinding,
  computePostureScore,
  getUserOrgId,
  type FindingSeverity,
  type FindingStatus,
} from "@/lib/enterprise";

// GET /api/findings — security findings for the caller's org (+ posture score)
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const isStaff = user.role === "admin" || user.role === "instructor" || user.role === "teaching_assistant";
  const orgId = isStaff && searchParams.get("orgId") ? searchParams.get("orgId")! : getUserOrgId(user.id) || undefined;
  if (!orgId) return NextResponse.json({ findings: [], posture: null });

  const findings = getFindings({
    orgId,
    status: (searchParams.get("status") || undefined) as FindingStatus | undefined,
    severity: (searchParams.get("severity") || undefined) as FindingSeverity | undefined,
  });
  return NextResponse.json({ findings, posture: computePostureScore(orgId), orgId });
}

// POST /api/findings — record a finding (staff/consultant only)
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "instructor")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }
  const body = await req.json();
  if (!body.orgId || !body.title) return NextResponse.json({ error: "orgId and title required" }, { status: 400 });

  const finding = createFinding({
    orgId: body.orgId,
    assessmentName: body.assessmentName || "Ad-hoc Assessment",
    title: body.title,
    severity: body.severity || "medium",
    recommendation: body.recommendation || "",
    assignedTo: body.assignedTo ?? null,
    dueDate: body.dueDate,
    evidenceFile: body.evidenceFile || "",
  });
  return NextResponse.json({ finding }, { status: 201 });
}

// PATCH /api/findings — update remediation status
export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "instructor")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }
  const body = await req.json();
  const { id, ...updates } = body;
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  updateFinding(id, updates);
  return NextResponse.json({ success: true });
}
