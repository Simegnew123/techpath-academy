import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readDB, createNotification } from "@/lib/store";
import {
  applyForExpert,
  getExpertApplicationByUserId,
  listExpertApplications,
  reviewExpertApplication,
} from "@/lib/experts";

// GET /api/expert-verification
//   - user: own application status
//   - admin: all applications (optionally ?status=pending|verified|rejected)
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const status = req.nextUrl.searchParams.get("status") as "pending" | "verified" | "rejected" | null;

  if (user.role === "admin") {
    const applications = listExpertApplications(status || undefined);
    const db = readDB();
    const enriched = applications.map((a) => {
      const u = db.users.find((x) => x.id === a.userId);
      return {
        ...a,
        userName: u?.name || "Unknown",
        userEmail: u?.email || "",
        userRole: u?.role || "student",
        certificateCount: db.certificates.filter((c) => c.userId === a.userId).length,
        coursesCreated: db.courses.filter((c) => c.instructorId === a.userId).length,
      };
    });
    return NextResponse.json({ applications: enriched });
  }

  const application = getExpertApplicationByUserId(user.id);
  return NextResponse.json({ application: application || null });
}

// POST /api/expert-verification — apply for Verified Expert status
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const { title, summary, yearsExperience, links } = body;

  if (!title || !summary) {
    return NextResponse.json({ error: "Professional title and summary are required." }, { status: 400 });
  }

  const result = applyForExpert({
    userId: user.id,
    title: String(title),
    summary: String(summary),
    yearsExperience: Number(yearsExperience) || 0,
    links: links || {},
  });

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

  createNotification({
    userId: user.id,
    type: "admin",
    title: "🛡️ Expert application submitted",
    message: "Thanks for applying! Our team reviews applications within 2 business days.",
    link: "/settings",
  });

  return NextResponse.json({ application: result.application }, { status: 201 });
}

// PATCH /api/expert-verification — admin approves or rejects an application
export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const { applicationId, decision, note } = body;
  if (!applicationId || !["verified", "rejected"].includes(decision)) {
    return NextResponse.json({ error: "applicationId and decision (verified/rejected) required." }, { status: 400 });
  }

  const result = reviewExpertApplication(applicationId, user.id, decision, note ? String(note) : undefined);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

  // Notify the applicant
  const applicantId = result.application.userId;
  createNotification({
    userId: applicantId,
    type: "admin",
    title: decision === "verified" ? "🎉 You are now a Verified Expert!" : "Expert application update",
    message:
      decision === "verified"
        ? "Your Verified Expert badge is now live on your public profile."
        : `Your application was not approved. ${note || "You can re-apply after strengthening your profile."}`,
    link: "/settings",
  });

  return NextResponse.json({ application: result.application });
}
