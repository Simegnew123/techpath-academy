// PATCH /api/lab-tools/sessions/[id] — update session (mark complete, heartbeat time)
// When marking complete: awards XP, sends notification, optionally marks related lesson done
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getLabToolSessionById,
  updateLabToolSession,
  getLabToolById,
} from "@/lib/labTools";
import { readDB, mutate, createNotification } from "@/lib/store";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "You must be logged in." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const session = getLabToolSessionById(id);
  if (!session || session.userId !== user.id) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  const updates: Partial<{
    status: "launched" | "in_progress" | "completed";
    timeSpentMinutes: number;
    score: number | null;
  }> = {};

  if (body.status) updates.status = body.status;
  if (typeof body.timeSpentMinutes === "number") updates.timeSpentMinutes = body.timeSpentMinutes;
  if (typeof body.score === "number") updates.score = body.score;

  const updated = updateLabToolSession(id, user.id, updates);

  // If just completed — award XP + notification
  if (body.status === "completed" && updated) {
    const tool = getLabToolById(session.toolId);
    if (tool) {
      mutate((db) => {
        const streak = db.streaks.find((s) => s.userId === user.id);
        if (streak) {
          streak.totalXP = (streak.totalXP || 0) + 150; // 150 XP per lab tool completion
        }
      });

      // Look up course slug for the notification link
      const course = readDB().courses.find((c) => c.id === session.courseId);
      const courseSlug = course?.slug || session.courseId;

      createNotification({
        userId: user.id,
        type: "lab_complete",
        title: "🧪 Lab Completed!",
        message: `You completed the lab "${tool.name}". +150 XP`,
        link: `/courses/${courseSlug}/labs`,
      });
    }
  }

  return NextResponse.json({ success: true, session: updated });
}
