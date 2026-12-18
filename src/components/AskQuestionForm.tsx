"use client";

import { useState } from "react";

export default function AskQuestionForm({ slug }: { slug: string }) {
  const [question, setQuestion] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (question.trim().length < 10) {
      setError("Please write at least 10 characters.");
      return;
    }
    setStatus("sending");
    setError(null);

    const res = await fetch(`/api/instructors/${slug}/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });

    if (res.status === 401) {
      setStatus("error");
      setError("Please log in to ask a question.");
      return;
    }

    const data = await res.json().catch(() => null);
    if (res.ok) {
      setStatus("sent");
      setQuestion("");
    } else {
      setStatus("error");
      setError(data?.error || "Failed to send — try again.");
    }
  }

  if (status === "sent") {
    return (
      <div className="rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300 ring-1 ring-emerald-400/30">
        ✓ Question sent — you&apos;ll be notified when it&apos;s answered.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <textarea
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        rows={3}
        maxLength={600}
        placeholder="Ask about the courses, labs, career paths, or teaching style…"
        className="w-full rounded-xl bg-white/10 px-4 py-3 text-sm text-white placeholder-white/40 ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-indigo-400"
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-white/40">{question.length}/600</span>
        <button
          type="submit"
          disabled={status === "sending"}
          className="rounded-xl bg-indigo-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
        >
          {status === "sending" ? "Sending…" : "Ask Question"}
        </button>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  );
}
