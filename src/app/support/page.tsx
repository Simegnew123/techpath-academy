"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type Org = { id: string; name: string; subdomain: string; serviceTier: string; slaLevel: string; primaryColor: string };
type Ticket = {
  id: string;
  subject: string;
  status: string;
  priority: string;
  tier: string;
  category: string;
  createdAt: string;
  slaResolutionDue: string;
  resolvedAt: string | null;
};

const PRIORITIES = [
  { id: "P1", label: "P1 · Critical", desc: "Org-wide outage / suspected breach / core server down" },
  { id: "P2", label: "P2 · High", desc: "Branch blocked, SSO failure, degraded critical app" },
  { id: "P3", label: "P3 · Medium", desc: "Single-user issue, workstation error, configuration" },
  { id: "P4", label: "P4 · Low", desc: "General inquiry, request, scheduled onboarding" },
];

const CATEGORIES = ["access", "endpoint", "network", "security", "lms", "other"];

const statusStyle: Record<string, string> = {
  new: "bg-blue-100 text-blue-700",
  open: "bg-emerald-100 text-emerald-700",
  pending: "bg-amber-100 text-amber-700",
  escalated: "bg-red-100 text-red-700",
  resolved: "bg-slate-200 text-slate-700",
  closed: "bg-slate-200 text-slate-500",
};

function slaCountdown(iso: string, resolved: string | null) {
  if (resolved) return "Resolved";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "SLA breached";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m left` : `${m}m left`;
}

export default function SupportPage() {
  const [organization, setOrganization] = useState<Org | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isStaff, setIsStaff] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [subject, setSubject] = useState("");
  const [priority, setPriority] = useState("P3");
  const [category, setCategory] = useState("other");
  const [body, setBody] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/support/tickets?sweep=true");
    if (res.status === 401) {
      setError("Please sign in to access the support portal.");
      setLoading(false);
      return;
    }
    const data = await res.json();
    setTickets(data.tickets || []);
    setOrganization(data.organization || null);
    setIsStaff(!!data.isStaff);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim()) return;
    setSubmitting(true);
    setError("");
    const res = await fetch("/api/support/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, priority, category, body }),
    });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) { setError(data.error || "Failed to create ticket"); return; }
    setSubject(""); setPriority("P3"); setCategory("other"); setBody("");
    setShowForm(false);
    load();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Help Desk</h1>
          {organization && (
            <p className="mt-1 text-sm text-slate-500">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                {organization.name}
              </span>
              <span className="ml-2 capitalize">{organization.slaLevel} SLA</span>
              <span className="ml-2 uppercase">{organization.serviceTier.replace("_", " ")}</span>
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Link href="/support/kb" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100">
            📚 Knowledge Base
          </Link>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            {showForm ? "Cancel" : "+ New Ticket"}
          </button>
        </div>
      </div>

      {error && <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{error}</div>}

      {showForm && (
        <form onSubmit={submit} className="mb-8 space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <label className="mb-1 block text-sm font-medium">Subject</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              placeholder="Brief summary of the issue"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Priority (drives SLA)</label>
            <div className="grid gap-2 sm:grid-cols-2">
              {PRIORITIES.map((p) => (
                <label
                  key={p.id}
                  className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm ${priority === p.id ? "border-indigo-500 bg-indigo-50" : "border-slate-200"}`}
                >
                  <input type="radio" name="priority" value={p.id} checked={priority === p.id} onChange={() => setPriority(p.id)} className="mt-1" />
                  <span>
                    <span className="block font-medium">{p.label}</span>
                    <span className="block text-xs text-slate-500">{p.desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm capitalize">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Describe the problem</label>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Steps to reproduce, error messages, affected users…" />
          </div>
          <button type="submit" disabled={submitting} className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
            {submitting ? "Submitting…" : "Submit Ticket"}
          </button>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading tickets…</div>
        ) : tickets.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No tickets yet. {isStaff ? "" : "Open one above if you need help."}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">SLA</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/support/${t.id}`} className="font-medium text-indigo-600 hover:underline">{t.subject}</Link>
                    <span className="ml-2 text-xs capitalize text-slate-400">{t.category} · {t.tier}</span>
                  </td>
                  <td className="px-4 py-3 font-semibold">{t.priority}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${statusStyle[t.status] || "bg-slate-100"}`}>{t.status}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{slaCountdown(t.slaResolutionDue, t.resolvedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
