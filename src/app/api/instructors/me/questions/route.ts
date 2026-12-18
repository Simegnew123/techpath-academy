// GET /api/instructors/me/questions — all Q&A for the authenticated instructor.
// PATCH /api/instructors/questions/[id] — answer / publish / hide (separate route).

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listQuestionsForInstructor } from "@/lib/instructors";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const questions = listQuestionsForInstructor(user.id);
  return NextResponse.json({
    questions: questions.map((q) => ({
      id: q.id,
      userName: q.userName,
      question: q.question,
      answer: q.answer,
      status: q.status,
      createdAt: q.createdAt,
      answeredAt: q.answeredAt,
    })),
  });
}
