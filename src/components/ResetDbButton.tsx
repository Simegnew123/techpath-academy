"use client";

import { useState } from "react";

type ResetResult = {
  success: boolean;
  message: string;
  backups: { db: string | null; enterprise: string | null };
  before: Record<string, number>;
  after: Record<string, number>;
};

/**
 * Danger-zone factory reset for the platform database.
 * Requires typing RESET to enable. Wipes users/sessions/payments and
 * restores fresh-deployment state (admin + courses + demo seed).
 */
export default function ResetDbButton() {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ResetResult | null>(null);
  const [error, setError] = useState("");

  async function handleReset() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/reset-db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "RESET" }),
      });
      const data = await res.json();
      if (res.ok) {
        setResult(data);
        // All sessions are destroyed by the reset — re-login required.
        setTimeout(() => {
          window.location.href = "/login?reset=done";
        }, 2500);
      } else {
        setError(data.error || "Reset failed.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div className="rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white">
        ✅ Platform reset complete. Backups saved to data/. Redirecting to login...
      </div>
    );
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded-xl border border-red-300 bg-white px-5 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
      >
        ⚠️ Reset Platform Data…
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-red-300 bg-red-50 p-5">
      <h3 className="text-sm font-bold text-red-800">⚠️ Factory reset — this cannot be undone</h3>
      <ul className="mt-2 space-y-1 text-xs text-red-700">
        <li>• All users, sessions, payments, enrollments, and tickets are permanently wiped.</li>
        <li>• Timestamped backups of db.json / enterprise.json are saved to data/ first.</li>
        <li>• The admin account, categories, and courses are restored automatically.</li>
        <li>• Everyone (including you) will be logged out immediately after.</li>
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder='Type "RESET" to confirm'
          className="w-48 rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-mono text-red-800 placeholder:text-red-300 focus:border-red-500 focus:outline-none"
        />
        <button
          onClick={handleReset}
          disabled={confirmText !== "RESET" || loading}
          className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? "⏳ Resetting…" : "🗑️ Reset Everything"}
        </button>
        <button
          onClick={() => {
            setOpen(false);
            setConfirmText("");
            setError("");
          }}
          className="rounded-xl border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-100"
        >
          Cancel
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
