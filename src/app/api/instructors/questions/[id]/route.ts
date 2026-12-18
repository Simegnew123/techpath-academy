// PATCH /api/instructors/questions/[id] — answer / publish / hide a question.
// Auth: the instructor who owns the question, or an admin.

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeText } from "@/lib/inputSanitizer";
import {
  getInstructorQuestionById,
  updateInstructorQuestion,
  type InstructorQuestionStatus,
} from "@/lib/instructors";

const ALLOWED_STATUSES: InstructorQuestionStatus[] = ["pending", "published", "hidden"];

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const question = getInstructorQuestionById(id);
  if (!question) {
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  }

  const isOwner = question.instructorUserId === user.id;
  const isAdmin = user.role === "admin";
  if (!isOwner && !isAdmin) {
    return NextResponse.json({ error: "Not your question to moderate" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  const patch: { answer?: string; status?: InstructorQuestionStatus } = {};

  if (body.answer !== undefined) {
    const answer = sanitizeText(body.answer, 1500);
    if (answer.length < 3) {
      return NextResponse.json({ error: "Answer must be at least 3 characters." }, { status: 422 });
    }
    patch.answer = answer;
  }

  if (body.status !== undefined) {
    if (!ALLOWED_STATUSES.includes(body.status)) {
      return NextResponse.json(
        { error: "Status must be pending, published, or hidden." },
        { status: 422 }
      );
    }
    patch.status = body.status;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  const updated = updateInstructorQuestion(id, patch);
  if (!updated) {
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    question: {
      id: updated.id,
      question: updated.question,
      answer: updated.answer,
      status: updated.status,
      answeredAt: updated.answeredAt,
    },
  });
}
