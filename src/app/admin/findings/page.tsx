"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type Finding = {
  id: string; orgId: string; assessmentName: string; title: string; severity: string;
  recommendation: string; assignedTo: string | null; dueDate: string; status: string;
  evidenceFile: string; createdAt: string; closedAt: string | null;
};
type Posture = { score: number; open: number; total: number; bySeverity: Record<string, number> };

const sevStyle: Record<string, string> = {
  critical: "bg-red-100 text-red-700", high: "bg-orange-100 text-orange-700",
  medium: "bg-amber-100 text-amber-700", low: "bg-slate-100 text-slate-600",
};
const STATUSES = ["open", "in_progress", "verified_closed"];

function scoreColor(s: number) {
  if (s >= 80) return "text-emerald-600";
  if (s >= 60) return "text-amber-600";
  return "text-red-600";
}

export default function FindingsPage() {
  const [findings, setFindings] = useState<Finding[]>([]);
  const [posture, setPosture] = useState<Posture | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/findings");
    if (!res.ok) { setError("Sign in to view findings."); setLoading(false); return; }
    const data = await res.json();
    setFindings(data.findings || []);
    setPosture(data.posture || null);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function setStatus(id: string, status: string) {
    await fetch("/api/findings", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    load();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link href="/admin" className="mb-4 inline-block text-sm text-indigo-600 hover:underline">← Admin Dashboard</Link>
      <h1 className="text-2xl font-bold">Security Advisory &amp; Remediation</h1>
      <p className="mt-1 text-sm text-slate-500">Vulnerability assessment findings, audit gaps &amp; a live posture score.</p>

      {error && <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{error}</div>}

      {posture && (
        <div className="mt-6 grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs uppercase text-slate-500">Posture Score</div>
            <div className={`mt-1 text-4xl font-bold ${scoreColor(posture.score)}`}>{posture.score}</div>
            <div className="text-xs text-slate-400">/ 100</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs uppercase text-slate-500">Open Findings</div>
            <div className="mt-1 text-4xl font-bold">{posture.open}</div>
            <div className="text-xs text-slate-400">of {posture.total} total</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:col-span-2">
            <div className="text-xs uppercase text-slate-500">Open by severity</div>
            <div className="mt-2 flex flex-wrap gap-2 text-sm">
              {(["critical", "high", "medium", "low"] as const).map((s) => (
                <span key={s} className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${sevStyle[s]}`}>
                  {s}: {posture.bySeverity[s] || 0}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 space-y-3">
        {loading ? <p className="text-sm text-slate-500">Loading…</p> :
          findings.length === 0 ? <p className="text-sm text-slate-500">No findings recorded.</p> :
          findings.map((f) => (
            <div key={f.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold uppercase ${sevStyle[f.severity]}`}>{f.severity}</span>
                  <span className="font-medium">{f.title}</span>
                </div>
                <span className="text-xs text-slate-400">Due {f.dueDate}</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">{f.assessmentName}</p>
              <p className="mt-2 text-sm text-slate-600"><span className="font-medium">Recommendation: </span>{f.recommendation}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {STATUSES.map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatus(f.id, s)}
                    className={`rounded border px-3 py-1 text-xs capitalize ${f.status === s ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-slate-300 hover:bg-slate-100"}`}
                  >
                    {s.replace("_", " ")}
                  </button>
                ))}
                {f.evidenceFile && <span className="ml-auto text-xs text-slate-400">📎 {f.evidenceFile}</span>}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
