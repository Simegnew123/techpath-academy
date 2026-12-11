import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readDB } from "@/lib/store";
import {
  getProgram, enrollInProgram, getProgramEnrollments,
  getProgramEnrollmentCount, updateProgram, deleteProgram,
} from "@/lib/lmsModules";

// GET /api/programs/[id] — program detail
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const program = getProgram(id);
  if (!program) return NextResponse.json({ error: "Program not found" }, { status: 404 });

  const user = await getCurrentUser();
  const enrollments = getProgramEnrollments(id);
  const myEnrollment = user ? enrollments.find(e => e.userId === user.id && e.status === "active") : null;

  // Resolve course references to real courses (title/slug) so the UI can link by slug
  const courses = readDB().courses;
  const resolvedCourses = (program.courses || []).map((pc) => {
    const c = courses.find((x) => x.id === pc.courseId);
    return {
      ...pc,
      title: c?.title || null,
      slug: c?.slug || null,
      level: c?.level || null,
      published: c ? !!c.published : false,
    };
  });

  return NextResponse.json({
    program: {
      ...program,
      courses: resolvedCourses,
      enrollmentCount: getProgramEnrollmentCount(id),
    },
    myEnrollment,
    cohortEnrollments: enrollments.filter(e => e.status === "active"),
  });
}

// POST /api/programs/[id] — enroll in program
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const enrollment = enrollInProgram(id, user.id, user.name, body.cohortName);
  return NextResponse.json({ enrollment }, { status: 201 });
}

// PATCH /api/programs/[id] — update program (instructor/admin)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "instructor" && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const program = updateProgram(id, body);
  if (!program) return NextResponse.json({ error: "Program not found" }, { status: 404 });
  return NextResponse.json({ program });
}

// DELETE /api/programs/[id]
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const ok = deleteProgram(id);
  if (!ok) return NextResponse.json({ error: "Program not found" }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
