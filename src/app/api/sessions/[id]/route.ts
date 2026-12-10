import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getSession, getRegistrations, registerForSession, cancelRegistration,
  markAttendance, generateICS, getRegistrationCount, updateSession,
} from "@/lib/lmsModules";
import { sendSessionRegistrationEmail, sendWaitlistPromotionEmail } from "@/lib/email";
import { notifySessionCancelled } from "@/lib/viltEmail";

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
    const session = getSession(id);
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    // Was the user already registered? (avoid duplicate confirmation emails)
    const existing = getRegistrations(id).find(r => r.userId === user.id && r.status !== "cancelled");
    const reg = registerForSession(id, user.id, user.name, user.email);
    const ics = generateICS(session);

    // Fire-and-forget confirmation / waitlist email (never block the response)
    if (!existing) {
      if (reg.status === "waitlist") {
        sendSessionRegistrationEmail(user.name, user.email, session, null, true)
          .catch(err => console.error("[sessions] waitlist email failed:", err));
      } else {
        sendSessionRegistrationEmail(user.name, user.email, session, ics, false)
          .catch(err => console.error("[sessions] registration email failed:", err));
      }
    }

    return NextResponse.json({ registration: reg, ics });
  }

  if (action === "cancel") {
    const session = getSession(id);
    const result = cancelRegistration(id, user.id);

    // A seat freed up → promote + email the next person on the waitlist
    if (result.promoted && session) {
      sendWaitlistPromotionEmail(
        result.promoted.userName,
        result.promoted.userEmail,
        session,
        generateICS(session)
      ).catch(err => console.error("[sessions] promotion email failed:", err));
    }

    return NextResponse.json({ cancelled: result.cancelled });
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
  const before = getSession(id);
  const session = updateSession(id, body);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  // Notify registrants on the transition into "cancelled"
  if (body.status === "cancelled" && before?.status !== "cancelled") {
    notifySessionCancelled(id).catch(err => console.error("[sessions] cancellation notices failed:", err));
  }

  return NextResponse.json({ session });
}
