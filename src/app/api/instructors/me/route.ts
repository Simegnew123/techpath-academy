// GET /api/instructors/me — current user's instructor profile (for the editor).
// PUT /api/instructors/me — self-service upsert. Auth: instructor/admin.

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  validateProfileInput,
  upsertInstructorProfile,
  getInstructorProfileByUserId,
} from "@/lib/instructors";
import { checkRateLimit } from "@/lib/rateLimit";
import { sanitizeText } from "@/lib/inputSanitizer";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const profile = getInstructorProfileByUserId(user.id);
  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      role: user.role,
      avatar: user.avatar || "",
    },
    instructorProfile: profile || null,
  });
}

export async function PUT(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (user.role !== "instructor" && user.role !== "admin") {
    return NextResponse.json({ error: "Instructor or admin role required" }, { status: 403 });
  }

  const rl = checkRateLimit(`instructor-profile:${user.id}`, {
    windowMs: 15 * 60 * 1000,
    maxRequests: 10,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many updates — try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    );
  }

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  // Sanitize free-text before validation
  const cleaned = {
    slug: sanitizeText(body.slug, 60),
    headline: sanitizeText(body.headline, 120),
    specialties: Array.isArray(body.specialties)
      ? body.specialties.map((s: unknown) => sanitizeText(String(s), 40))
      : [],
    yearsExperience: body.yearsExperience,
    languages: Array.isArray(body.languages)
      ? body.languages.map((s: unknown) => sanitizeText(String(s), 30))
      : [],
    availabilityNote: sanitizeText(body.availabilityNote, 300),
    bookingEnabled: body.bookingEnabled !== false,
    calendlyUrl: body.calendlyUrl ? sanitizeText(body.calendlyUrl, 300) : null,
    teachingPhilosophy: body.teachingPhilosophy ? sanitizeText(body.teachingPhilosophy, 600) : "",
    certifications: Array.isArray(body.certifications)
      ? body.certifications.map((s: unknown) => sanitizeText(String(s), 80))
      : [],
  };

  const validated = validateProfileInput(cleaned);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 422 });
  }

  const result = upsertInstructorProfile(user.id, validated.value);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 422 });
  }
  return NextResponse.json({ profile: result.profile });
}
