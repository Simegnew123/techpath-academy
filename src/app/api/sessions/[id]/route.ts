import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getSession, getRegistrations, registerForSession, cancelRegistration,
  markAttendance, generateICS, getRegistrationCount, updateSession,
} from "@/lib/lmsModules";

// GET /api/sessions/[id] — session detail with registrations
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = getSession(id);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  const user = await getCurrentUser();
  const registrations = getRegistrations(id);
  const myReg = user ? registrations.find(r => r.userId === user.id && r.status !== "cancelled") : null;

  return NextResponse.json({
    session: {
      ...session,
      registeredCount: getRegistrationCount(id),
      seatsRemaining: session.capacity - getRegistrationCount(id),
    },
    myRegistration: myReg,
    registrationCount: registrations.length,
  });
}

// POST /api/sessions/[id] — register, cancel, or check-in
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const action = body.action || "register";

  if (action === "register") {
    const reg = registerForSession(id, user.id, user.name, user.email);
    return NextResponse.json({ registration: reg, ics: generateICS(getSession(id)!) });
  }

  if (action === "cancel") {
    const ok = cancelRegistration(id, user.id);
    return NextResponse.json({ cancelled: ok });
  }

  if (action === "checkin") {
    const ok = markAttendance(id, user.id, body.checkInCode || "");
    return NextResponse.json({ attended: ok });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

// PATCH /api/sessions/[id] — update session (instructor/admin)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "instructor" && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const session = updateSession(id, body);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  return NextResponse.json({ session });
}
