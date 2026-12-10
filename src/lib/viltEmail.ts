// viltEmail.ts — Orchestration layer for VILT (live session) emails.
//
// Combines the VILT data layer (lmsModules) with the mailer (email.ts) to:
//   • send time-based reminders before a session (dedup via registration.remindersSent)
//   • notify all registered students when a session is cancelled
//
// Kept separate from both layers to avoid circular imports and so the sweep can
// be triggered by a cron endpoint, an admin action, or the in-process scheduler.

import {
  getSessionsNeedingReminders,
  getRegistrations,
  getSession,
  markRemindersSent,
} from "./lmsModules";
import {
  isEmailConfigured,
  sendSessionReminderEmail,
  sendSessionCancelledEmail,
} from "./email";

// Reminder lead times (minutes before start). 24h and 15m by default.
const REMINDER_1_MINUTES = parseInt(process.env.REMINDER_1_MINUTES || "1440", 10);
const REMINDER_2_MINUTES = parseInt(process.env.REMINDER_2_MINUTES || "15", 10);

export type ReminderSweepResult = {
  configured: boolean;
  sessions: number;
  sent: number;
  errors: number;
};

/**
 * Scan upcoming sessions and deliver any due reminder emails.
 *
 * A registration is only reminded once per key ("24h" / "15m"): once a reminder
 * is delivered successfully we record the key in `remindersSent`. If delivery
 * fails we do NOT mark it, so the next sweep retries.
 */
export async function runSessionReminderSweep(): Promise<ReminderSweepResult> {
  if (!isEmailConfigured()) {
    return { configured: false, sessions: 0, sent: 0, errors: 0 };
  }

  const lookAhead = Math.max(REMINDER_1_MINUTES, REMINDER_2_MINUTES);
  const sessions = getSessionsNeedingReminders(lookAhead);
  const now = Date.now();
  let sent = 0;
  let errors = 0;

  for (const session of sessions) {
    const minutesUntil = (new Date(session.startTime).getTime() - now) / 60000;
    const registrations = getRegistrations(session.id).filter(r => r.status === "registered");

    for (const reg of registrations) {
      const already = reg.remindersSent || [];
      const due: Array<"24h" | "15m"> = [];
      if (minutesUntil <= REMINDER_1_MINUTES && !already.includes("24h")) due.push("24h");
      if (minutesUntil <= REMINDER_2_MINUTES && !already.includes("15m")) due.push("15m");
      if (due.length === 0) continue;

      const kind = due[due.length - 1];
      try {
        const ok = await sendSessionReminderEmail(
          reg.userName,
          reg.userEmail,
          session,
          Math.round(minutesUntil),
          kind
        );
        if (ok) {
          markRemindersSent(session.id, reg.userId, due);
          sent++;
        }
      } catch (err) {
        errors++;
        console.error("[viltEmail] reminder delivery failed:", (err as Error).message);
      }
    }
  }

  return { configured: true, sessions: sessions.length, sent, errors };
}

/** Notify every confirmed registrant that a session has been cancelled. */
export async function notifySessionCancelled(sessionId: string): Promise<number> {
  if (!isEmailConfigured()) return 0;
  const session = getSession(sessionId);
  if (!session) return 0;

  const registrations = getRegistrations(sessionId).filter(r => r.status === "registered");
  let sent = 0;
  for (const reg of registrations) {
    try {
      if (await sendSessionCancelledEmail(reg.userName, reg.userEmail, session)) sent++;
    } catch (err) {
      console.error("[viltEmail] cancellation notice failed:", (err as Error).message);
    }
  }
  return sent;
}
