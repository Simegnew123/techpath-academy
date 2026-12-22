// Next.js Instrumentation — runs once on server startup
// https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation
export async function register() {
  // Only run on the Node.js server (not Edge)
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { autoSeed } = await import("./src/lib/autoseed");
      autoSeed();
    } catch (err) {
      // Don't crash the server if seeding fails — the app can still run
      console.error("[instrumentation] Auto-seed failed (non-fatal):", err);
    }

    // ── Subscription sweep (expiry + 3-day warning) ──
    try {
      const { ensureSeed, runSubscriptionSweep } = await import("./src/lib/subscriptions");
      ensureSeed();
      runSubscriptionSweep();
      const g2 = globalThis as unknown as { __subSweepTimer?: ReturnType<typeof setInterval> };
      if (!g2.__subSweepTimer) {
        g2.__subSweepTimer = setInterval(async () => {
          try {
            const { runSubscriptionSweep: sweep } = await import("./src/lib/subscriptions");
            const r = sweep();
            if (r.expired > 0) console.log(`[subscriptions] ${r.expired} expired, ${r.warned} warned`);
          } catch (err) {
            console.error("[subscriptions] sweep failed (non-fatal):", err);
          }
        }, 6 * 60 * 60 * 1000); // every 6 hours
        g2.__subSweepTimer.unref?.();
      }
    } catch (err) {
      console.error("[instrumentation] Subscription sweep init failed (non-fatal):", err);
    }

    // ── Optional in-process VILT reminder scheduler ──
    // Runs only when real SMTP delivery is configured. Disable with
    // ENABLE_SESSION_REMINDERS=false (e.g. if you drive reminders via an
    // external cron hitting /api/sessions/reminders instead).
    if (process.env.ENABLE_SESSION_REMINDERS !== "false" && process.env.SMTP_HOST) {
      const g = globalThis as unknown as { __viltReminderTimer?: ReturnType<typeof setInterval> };
      if (!g.__viltReminderTimer) {
        const everyMinutes = Math.max(1, parseInt(process.env.REMINDER_SWEEP_MINUTES || "5", 10));
        const everyMs = everyMinutes * 60 * 1000;

        const run = async () => {
          try {
            const { runSessionReminderSweep } = await import("./src/lib/viltEmail");
            const r = await runSessionReminderSweep();
            if (r.sent > 0) console.log(`[vilt] reminder sweep — ${r.sent} email(s) sent`);
          } catch (err) {
            console.error("[vilt] reminder sweep failed (non-fatal):", err);
          }
        };

        g.__viltReminderTimer = setInterval(run, everyMs);
        g.__viltReminderTimer.unref?.();
        console.log(`[vilt] in-process reminder scheduler enabled (every ${everyMinutes}m)`);
        setTimeout(run, 30_000).unref?.();
      }
    }
  }
}
