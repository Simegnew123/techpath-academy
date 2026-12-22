"use client";

import { useState } from "react";

type Sub = {
  id: string;
  userName: string;
  userEmail: string;
  planId: string;
  planName: string;
  status: string;
  paymentMethod: string;
  paymentRef: string;
  createdAt: string;
  currentPeriodEnd: string | null;
  note: string;
};

type Stats = {
  activeCount: number;
  pendingCount: number;
  mrr: number;
  arr: number;
  total: number;
};

export default function AdminSubsClient({
  initialSubs,
  stats: initialStats,
}: {
  initialSubs: Sub[];
  stats: Stats;
}) {
  const [subs, setSubs] = useState<Sub[]>(initialSubs);
  const [stats, setStats] = useState<Stats>(initialStats);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "active" | "expired" | "cancelled" | "rejected">("pending");

  async function act(subId: string, action: "approve" | "reject") {
    setBusyId(subId);
    setToast("");
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId: subId, action }),
      });
      const data = await res.json();
      setToast(data.message || data.error || "Done.");
      // refresh list + stats
      const listRes = await fetch(`/api/admin/subscriptions?status=`);
      const listData = await listRes.json();
      if (Array.isArray(listData.subscriptions)) {
        setSubs(listData.subscriptions);
        setStats(listData.stats);
      }
    } catch {
      setToast("Network error.");
    } finally {
      setBusyId(null);
    }
  }

  const visible = subs.filter((s) => (filter === "all" ? true : s.status === filter));

  return (
    <div>
      {/* Stats */}
      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-2xl font-bold text-slate-900">{stats.activeCount}</div>
          <div className="text-xs text-slate-500">Active members</div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <div className="text-2xl font-bold text-amber-700">{stats.pendingCount}</div>
          <div className="text-xs text-amber-600">Pending approval</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="text-2xl font-bold text-emerald-700">
            KSh {stats.mrr.toLocaleString()}
          </div>
          <div className="text-xs text-emerald-600">MRR (monthly)</div>
        </div>
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5">
          <div className="text-2xl font-bold text-indigo-700">
            KSh {stats.arr.toLocaleString()}
          </div>
          <div className="text-xs text-indigo-600">ARR (annualized)</div>
        </div>
      </div>

      {toast && (
        <div className="mt-4 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white">{toast}</div>
      )}

      {/* Filters */}
      <div className="mt-8 flex flex-wrap gap-2">
        {(["pending", "active", "cancelled", "expired", "rejected", "all"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium capitalize transition ${
              filter === f
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            {f} ({subs.filter((s) => (f === "all" ? true : s.status === f)).length})
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-5 py-3">Member</th>
              <th className="px-5 py-3">Plan</th>
              <th className="px-5 py-3">Payment</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Period end</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="px-5 py-3">
                  <div className="font-medium text-slate-900">{s.userName}</div>
                  <div className="text-xs text-slate-400">{s.userEmail}</div>
                </td>
                <td className="px-5 py-3 text-slate-600">{s.planName}</td>
                <td className="px-5 py-3">
                  <div className="text-xs text-slate-500">{s.paymentMethod}</div>
                  <div className="font-mono text-xs text-slate-400">{s.paymentRef}</div>
                </td>
                <td className="px-5 py-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      s.status === "active"
                        ? "bg-emerald-100 text-emerald-700"
                        : s.status === "pending"
                          ? "bg-amber-100 text-amber-700"
                          : s.status === "cancelled"
                            ? "bg-orange-100 text-orange-700"
                            : s.status === "expired"
                              ? "bg-slate-100 text-slate-500"
                              : "bg-red-100 text-red-600"
                    }`}
                  >
                    {s.status}
                  </span>
                </td>
                <td className="px-5 py-3 text-xs text-slate-500">
                  {s.currentPeriodEnd
                    ? new Date(s.currentPeriodEnd).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "—"}
                </td>
                <td className="px-5 py-3 text-right">
                  {s.status === "pending" ? (
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => act(s.id, "approve")}
                        disabled={busyId === s.id}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {busyId === s.id ? "…" : "Approve"}
                      </button>
                      <button
                        onClick={() => act(s.id, "reject")}
                        disabled={busyId === s.id}
                        className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-300">—</span>
                  )}
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                  No {filter === "all" ? "" : filter} subscriptions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
