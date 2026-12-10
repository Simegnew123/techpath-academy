import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getSessions, createSession, getSession, getRegistrationCount, type SessionStatus } from "@/lib/lmsModules";

// GET /api/sessions — list upcoming/past sessions
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") as SessionStatus | null;
  const category = searchParams.get("category") || undefined;

  const sessions = getSessions(status ? { status } : undefined)
    .filter(s => !category || s.category === category)
    .map(s => ({
      ...s,
      registeredCount: getRegistrationCount(s.id),
      seatsRemaining: s.capacity - getRegistrationCount(s.id),
    }));

  return NextResponse.json({ sessions, count: sessions.length });
}

// POST /api/sessions — create a new session (instructor/admin only)
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "instructor" && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const session = createSession({
    title: body.title,
    description: body.description || "",
    instructorId: user.id,
    instructorName: body.instructorName || user.name,
    instructorBio: body.instructorBio || "",
    startTime: body.startTime,
    endTime: body.endTime,
    timezone: body.timezone || "Africa/Nairobi",
    meetingPlatform: body.meetingPlatform || "zoom",
    meetingUrl: body.meetingUrl,
    capacity: body.capacity || 50,
    category: body.category || "Workshop",
  });

  return NextResponse.json({ session }, { status: 201 });
}
