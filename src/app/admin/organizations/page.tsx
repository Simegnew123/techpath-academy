"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type Posture = { score: number; open: number; total: number; bySeverity: Record<string, number> };
type Org = {
  id: string; name: string; subdomain: string; serviceTier: string; slaLevel: string;
  advisoryHoursMonthly: number; advisoryHoursUsed: number; seats: number; isActive: boolean;
  primaryColor: string; createdAt: string; posture: Posture;
};

const TIERS = [
  { id: "standard", label: "Standard (LMS only)" },
  { id: "managed_it", label: "Managed IT Support" },
  { id: "enterprise_cyber", label: "Enterprise + Cybersecurity Advisory" },
];
const SLAS = ["silver", "gold", "platinum"];

function scoreColor(s: number) {
  if (s >= 80) return "text-emerald-600";
  if (s >= 60) return "text-amber-600";
  return "text-red-600";
}

export default function OrganizationsPage() {
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", subdomain: "", serviceTier: "managed_it", slaLevel: "gold", advisoryHoursMonthly: 10, seats: 100, primaryColor: "#4f46e5" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/organizations");
    if (res.status === 403 || res.status === 401) { setError("Admin access required."); setLoading(false); return; }
    const data = await res.json();
    setOrgs(data.organizations || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/admin/organizations", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) { setError(data.error || "Failed"); return; }
    setForm({ ...form, name: "", subdomain: "" });
    setShowForm(false);
    load();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link href="/admin" className="mb-4 inline-block text-sm text-indigo-600 hover:underline">← Admin Dashboard</Link>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Tenant Management</h1>
          <p className="mt-1 text-sm text-slate-500">Multi-tenant organizations, service tiers &amp; security posture.</p>
        </div>
        <button onClick={() => setShowForm((v) => !v)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          {showForm ? "Cancel" : "+ Provision Tenant"}
        </button>
      </div>

      {error && <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{error}</div>}

      {showForm && (
        <form onSubmit={submit} className="mb-8 grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
          <div><label className="mb-1 block text-sm font-medium">Company name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
          <div><label className="mb-1 block text-sm font-medium">Subdomain</label>
            <input value={form.subdomain} onChange={(e) => setForm({ ...form, subdomain: e.target.value })} required placeholder="horizon" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
          <div><label className="mb-1 block text-sm font-medium">Service tier</label>
            <select value={form.serviceTier} onChange={(e) => setForm({ ...form, serviceTier: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {TIERS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select></div>
          <div><label className="mb-1 block text-sm font-medium">SLA level</label>
            <select value={form.slaLevel} onChange={(e) => setForm({ ...form, slaLevel: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm capitalize">
              {SLAS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select></div>
          <div><label className="mb-1 block text-sm font-medium">Advisory hours / month</label>
            <input type="number" value={form.advisoryHoursMonthly} onChange={(e) => setForm({ ...form, advisoryHoursMonthly: +e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
          <div><label className="mb-1 block text-sm font-medium">Seats</label>
            <input type="number" value={form.seats} onChange={(e) => setForm({ ...form, seats: +e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
          <div className="sm:col-span-2">
            <button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
              {saving ? "Saving…" : "Create Tenant"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3">SLA</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3">Advisory hrs</th>
                <th className="px-4 py-3">Posture</th>
              </tr>
            </thead>
            <tbody>
              {orgs.map((o) => (
                <tr key={o.id} className="border-t border-slate-100">
                  <td className="px-4 py-3">
                    <div className="font-medium" style={{ color: o.primaryColor }}>{o.name}</div>
                    <div className="text-xs text-slate-400">{o.subdomain}.yourplatform.com</div>
                  </td>
                  <td className="px-4 py-3 text-xs capitalize">{o.serviceTier.replace(/_/g, " ")}</td>
                  <td className="px-4 py-3 text-xs capitalize">{o.slaLevel}</td>
                  <td className="px-4 py-3">{o.seats}</td>
                  <td className="px-4 py-3">{o.advisoryHoursUsed}/{o.advisoryHoursMonthly}</td>
                  <td className="px-4 py-3">
                    <span className={`text-lg font-bold ${scoreColor(o.posture?.score ?? 100)}`}>{o.posture?.score ?? 100}</span>
                    <span className="ml-2 text-xs text-slate-400">{o.posture?.open ?? 0} open</span>
                  </td>
                </tr>
              ))}
              {orgs.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">No tenants yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
