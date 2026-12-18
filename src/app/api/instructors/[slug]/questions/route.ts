// POST /api/instructors/[slug]/questions — "Ask the Instructor" (auth required).
// Rate-limited 5/15min per user. Question lands as pending (moderated).

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { sanitizeText } from "@/lib/inputSanitizer";
import {
  getInstructorProfileBySlug,
  createInstructorQuestion,
  validateQuestionInput,
} from "@/lib/instructors";
import { createNotification } from "@/lib/store";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const profile = getInstructorProfileBySlug(slug);
  if (!profile) {
    return NextResponse.json({ error: "Instructor not found" }, { status: 404 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Log in to ask a question" }, { status: 401 });
  }

  const rl = checkRateLimit(`instructor-ask:${user.id}`, {
    windowMs: 15 * 60 * 1000,
    maxRequests: 5,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "You've asked several questions recently — please wait a bit." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    );
  }

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  const question = sanitizeText(body.question, 600);
  const validated = validateQuestionInput({ question });
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 422 });
  }

  const q = createInstructorQuestion({
    instructorUserId: profile.userId,
    slug: profile.slug,
    userId: user.id,
    userName: user.name,
    question: validated.value,
  });

  // Notify the instructor they have a pending question
  createNotification({
    userId: profile.userId,
    type: "instructor_question",
    title: "New question from a learner",
    message: `${user.name} asked: "${validated.value.slice(0, 120)}${validated.value.length > 120 ? "…" : ""}"`,
    link: `/instructor/profile`,
  });

  // Also notify the asker (confirmation)
  createNotification({
    userId: user.id,
    type: "instructor_question",
    title: "Question sent",
    message: `Your question for ${profile.headline} was sent — you'll be notified when it's answered.`,
    link: `/instructors/${profile.slug}`,
  });

  return NextResponse.json(
    {
      ok: true,
      id: q.id,
      message: "Question sent — you'll be notified when it's answered.",
    },
    { status: 201 }
  );
}
