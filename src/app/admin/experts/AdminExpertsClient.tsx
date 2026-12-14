"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Application = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  title: string;
  summary: string;
  yearsExperience: number;
  links: { linkedin?: string; github?: string; website?: string };
  status: "pending" | "verified" | "rejected";
  appliedAt: string;
  reviewNote: string | null;
  certificateCount: number;
  coursesCreated: number;
};

export default function AdminExpertsClient() {
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"pending" | "verified" | "rejected" | "all">("pending");
  const [reviewNote, setReviewNote] = useState<Record<string, string>>({});
  const [processing, setProcessing] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/expert-verification${filter !== "all" ? `?status=${filter}` : ""}`);
      const data = await res.json();
      setApps(data.applications || []);
    } catch {
      setApps([]);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const review = async (applicationId: string, decision: "verified" | "rejected") => {
    setProcessing(applicationId);
    try {
      await fetch("/api/expert-verification", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId, decision, note: reviewNote[applicationId] || undefined }),
      });
      await load();
    } finally {
      setProcessing(null);
    }
  };

  const statusChip = (s: Application["status"]) => {
    if (s === "verified") return "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300";
    if (s === "rejected") return "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
    return "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300";
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link href="/admin" className="text-sm text-slate-500 hover:text-indigo-600 dark:text-slate-400">← Admin</Link>
      <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">🛡️ Verified Expert Applications</h1>
      <p className="mt-1 text-slate-500 dark:text-slate-400">
        Review professional applications. Approved experts get the Verified Expert badge on their public profile.
      </p>

      {/* Filter tabs */}
      <div className="mt-6 flex gap-2">
        {(["pending", "verified", "rejected", "all"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize transition ${
              filter === f
                ? "bg-indigo-600 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {loading && <p className="mt-8 text-slate-400">Loading applications…</p>}

      {!loading && apps.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
          <div className="text-5xl">🗂️</div>
          <p className="mt-3 font-semibold text-slate-600 dark:text-slate-300">No {filter} applications</p>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {apps.map((app) => (
          <div key={app.id} className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100">{app.userName}</h3>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusChip(app.status)}`}>{app.status}</span>
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {app.userEmail} · {app.yearsExperience} yrs experience · {app.certificateCount} certs · {app.coursesCreated} courses created
                </p>
              </div>
              <span className="text-xs text-slate-400">{new Date(app.appliedAt).toLocaleDateString()}</span>
            </div>

            <p className="mt-3 font-semibold text-indigo-700 dark:text-indigo-400">{app.title}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{app.summary}</p>

            {(app.links.linkedin || app.links.github || app.links.website) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {app.links.linkedin && (
                  <a href={app.links.linkedin} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">LinkedIn ↗</a>
                )}
                {app.links.github && (
                  <a href={app.links.github} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-300">GitHub ↗</a>
                )}
                {app.links.website && (
                  <a href={app.links.website} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-300">Website ↗</a>
                )}
              </div>
            )}

            {app.status === "pending" && (
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  placeholder="Review note (optional)"
                  value={reviewNote[app.id] || ""}
                  onChange={(e) => setReviewNote((prev) => ({ ...prev, [app.id]: e.target.value }))}
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                />
                <button
                  onClick={() => review(app.id, "verified")}
                  disabled={processing === app.id}
                  className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-700 disabled:opacity-50"
                >
                  ✓ Approve
                </button>
                <button
                  onClick={() => review(app.id, "rejected")}
                  disabled={processing === app.id}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                >
                  ✕ Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
