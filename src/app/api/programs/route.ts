import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getPrograms, getProgram, createProgram, updateProgram, deleteProgram,
  enrollInProgram, getProgramEnrollments, getUserProgramEnrollments,
  getProgramEnrollmentCount, type ProgramType, type ProgramStatus,
} from "@/lib/lmsModules";

// GET /api/programs — list programs
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") as ProgramType | null;
  const status = searchParams.get("status") as ProgramStatus | null;
  const mine = searchParams.get("mine") === "true";

  if (mine) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const enrollments = getUserProgramEnrollments(user.id);
    const programs = enrollments
      .map(e => getProgram(e.programId))
      .filter(Boolean)
      .map(p => ({ ...p, enrollment: enrollments.find(e => e.programId === p!.id) }));
    return NextResponse.json({ programs, count: programs.length });
  }

  const programs = getPrograms({
    type: type || undefined,
    status: status || undefined,
  }).map(p => ({
    ...p,
    enrollmentCount: getProgramEnrollmentCount(p.id),
  }));

  return NextResponse.json({ programs, count: programs.length });
}

// POST /api/programs — create a program (instructor/admin only)
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "instructor" && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const program = createProgram({
    name: body.name,
    type: body.type,
    description: body.description || "",
    badgeIcon: body.badgeIcon || "📚",
    bannerColor: body.bannerColor || "from-blue-500 to-cyan-600",
    durationWeeks: body.durationWeeks || 4,
    courses: body.courses || [],
    milestones: body.milestones || [],
    startDate: body.startDate || null,
    endDate: body.endDate || null,
    status: body.status || "draft",
    renewalCycleMonths: body.renewalCycleMonths || null,
    maxParticipants: body.maxParticipants || null,
  });

  return NextResponse.json({ program }, { status: 201 });
}
