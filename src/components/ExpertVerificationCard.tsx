"use client";

import { useState } from "react";

type ExpertApp = {
  status: "pending" | "verified" | "rejected";
  title: string;
  reviewNote: string | null;
  appliedAt: string;
} | null;

export default function ExpertVerificationCard({ initialApplication }: { initialApplication: ExpertApp }) {
  const [app, setApp] = useState<ExpertApp>(initialApplication);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [years, setYears] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [github, setGithub] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!title.trim() || !summary.trim()) {
      setError("Title and experience summary are required.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/expert-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          summary,
          yearsExperience: Number(years) || 0,
          links: { linkedin, github, website },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Application failed.");
        return;
      }
      setApp({ status: "pending", title, reviewNote: null, appliedAt: new Date().toISOString() });
      setOpen(false);
    } catch {
      setError("Network error — please retry.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-6 dark:border-indigo-900 dark:bg-indigo-950/30">
      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">🛡️ Verified Expert</h2>

      {app?.status === "verified" && (
        <div className="mt-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1.5 text-sm font-bold text-green-700 dark:bg-green-900/40 dark:text-green-300">
            ✓ Verified Expert
          </span>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Your badge is live on your public profile and course pages.
          </p>
        </div>
      )}

      {app?.status === "pending" && (
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          ⏳ Your application <strong>{app.title ? `“${app.title}”` : ""}</strong> is under review. We usually respond within 2 business days.
        </p>
      )}

      {app?.status === "rejected" && (
        <div className="mt-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Your last application was not approved. {app.reviewNote || ""}
          </p>
          <button
            onClick={() => setOpen((v) => !v)}
            className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Re-apply
          </button>
        </div>
      )}

      {!app && (
        <>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Apply for the Verified Expert badge — showcase verified credentials on your public profile and courses.
            Our team reviews your experience, certifications, and community contributions.
          </p>
          {!open && (
            <button
              onClick={() => setOpen(true)}
              className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Apply for Verified Expert →
            </button>
          )}
        </>
      )}

      {open && (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <input
            type="text"
            placeholder="Professional title — e.g. Senior SOC Analyst at Ethio Telecom"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
          <div className="grid grid-cols-4 gap-2">
            <input
              type="number"
              min="0"
              max="50"
              placeholder="Years exp"
              value={years}
              onChange={(e) => setYears(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              type="url"
              placeholder="LinkedIn URL"
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              className="col-span-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <textarea
            placeholder="Summarize your experience, certifications (e.g. CISSP, OSCP), and links to proof of work…"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={4}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="url"
              placeholder="GitHub / portfolio URL (optional)"
              value={github}
              onChange={(e) => setGithub(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              type="url"
              placeholder="Website (optional)"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? "Submitting…" : "Submit application"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-500 dark:border-slate-600"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
