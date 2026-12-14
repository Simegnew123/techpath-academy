"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Earning = {
  id: string;
  instructorName: string;
  studentName: string;
  courseTitle: string;
  paymentRef: string;
  grossAmount: number;
  platformShare: number;
  netAmount: number;
  method: string;
  status: "accrued" | "withdrawn";
  createdAt: string;
};

type Withdrawal = {
  id: string;
  instructorName: string;
  amount: number;
  method: string;
  destination: string;
  status: "pending" | "paid" | "rejected";
  requestedAt: string;
  note: string | null;
};

type Summary = {
  totalAccrued: number;
  totalWithdrawn: number;
  availableBalance: number;
  earningsCount: number;
  sharePct: number;
};

export default function RevenuePage() {
  const [role, setRole] = useState<string>("");
  const [earnings, setEarnings] = useState<Earning[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [payoutMethod, setPayoutMethod] = useState("telebirr");
  const [destination, setDestination] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await fetch("/api/auth/me");
      const me = await meRes.json();
      setRole(me.user?.role || "student");

      const res = await fetch("/api/revenue");
      const data = await res.json();
      setEarnings(data.earnings || []);
      setWithdrawals(data.withdrawals || []);
      setSummary(data.summary || null);
    } catch {
      setError("Could not load revenue data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const requestPayout = async () => {
    setError("");
    setMessage("");
    const res = await fetch("/api/revenue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method: payoutMethod, destination }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Payout request failed.");
      return;
    }
    setMessage(`Payout request submitted (${data.withdrawal.amount} via ${payoutMethod}).`);
    setDestination("");
    await load();
  };

  const processPayout = async (withdrawalId: string, decision: "paid" | "rejected") => {
    setProcessing(withdrawalId);
    try {
      await fetch("/api/revenue", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ withdrawalId, decision }),
      });
      await load();
    } finally {
      setProcessing(null);
    }
  };

  const fmt = (n: number) => `${n.toLocaleString()} ${process.env.NEXT_PUBLIC_CURRENCY || "KES"}`;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link href="/dashboard" className="text-sm text-slate-500 hover:text-indigo-600 dark:text-slate-400">← Dashboard</Link>
      <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">💰 Revenue Share</h1>
      <p className="mt-1 text-slate-500 dark:text-slate-400">
        {role === "admin"
          ? "All instructor earnings and payout requests across the platform."
          : `Your earnings from course sales. Instructors keep ${summary?.sharePct ?? 70}% of every sale.`}
      </p>

      {loading && <p className="mt-8 text-slate-400">Loading…</p>}
      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950 dark:text-red-300">{error}</p>}
      {message && <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-300">{message}</p>}

      {/* Instructor summary cards */}
      {summary && role !== "admin" && (
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Available balance</p>
            <p className="mt-2 text-2xl font-bold text-green-600 dark:text-green-400">{fmt(summary.availableBalance)}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Total earned</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{fmt(summary.totalAccrued)}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Paid out</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{fmt(summary.totalWithdrawn)}</p>
          </div>
        </div>
      )}

      {/* Payout request (instructor) */}
      {summary && summary.availableBalance > 0 && role !== "admin" && (
        <div className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 dark:border-indigo-900 dark:bg-indigo-950/30">
          <h2 className="font-bold text-slate-900 dark:text-slate-100">Request payout</h2>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <select
              value={payoutMethod}
              onChange={(e) => setPayoutMethod(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="telebirr">Telebirr</option>
              <option value="cbe">CBE bank</option>
              <option value="paypal">PayPal</option>
            </select>
            <input
              type="text"
              placeholder={payoutMethod === "paypal" ? "PayPal email" : "Phone / account number"}
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              onClick={requestPayout}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Request {fmt(summary.availableBalance)}
            </button>
          </div>
        </div>
      )}

      {/* Withdrawals */}
      {withdrawals.length > 0 && (
        <div className="mt-8">
          <h2 className="font-bold text-slate-900 dark:text-slate-100">Payouts</h2>
          <div className="mt-3 space-y-2">
            {withdrawals.map((w) => (
              <div key={w.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    {role === "admin" ? `${w.instructorName}: ` : ""}{fmt(w.amount)} via {w.method}
                  </p>
                  <p className="text-xs text-slate-400">
                    {w.destination} · requested {new Date(w.requestedAt).toLocaleDateString()}
                    {w.note ? ` · ${w.note}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                    w.status === "paid"
                      ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
                      : w.status === "pending"
                        ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                        : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                  }`}>
                    {w.status}
                  </span>
                  {role === "admin" && w.status === "pending" && (
                    <>
                      <button
                        onClick={() => processPayout(w.id, "paid")}
                        disabled={processing === w.id}
                        className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-green-700 disabled:opacity-50"
                      >
                        Mark paid
                      </button>
                      <button
                        onClick={() => processPayout(w.id, "rejected")}
                        disabled={processing === w.id}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Earnings table */}
      <div className="mt-8">
        <h2 className="font-bold text-slate-900 dark:text-slate-100">Earnings ({earnings.length})</h2>
        {earnings.length === 0 && !loading && (
          <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-400 dark:border-slate-700">
            No earnings yet — earnings accrue automatically when students purchase your courses.
          </p>
        )}
        {earnings.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-[640px] w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400 dark:border-slate-700">
                  <th className="py-2 pr-4">Course</th>
                  <th className="py-2 pr-4">Student</th>
                  <th className="py-2 pr-4">Gross</th>
                  <th className="py-2 pr-4">Your share</th>
                  <th className="py-2 pr-4">Method</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {earnings.map((e) => (
                  <tr key={e.id} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2.5 pr-4 font-medium text-slate-700 dark:text-slate-200">{e.courseTitle}</td>
                    <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">{role === "admin" ? `${e.instructorName} ← ${e.studentName}` : e.studentName}</td>
                    <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">{fmt(e.grossAmount)}</td>
                    <td className="py-2.5 pr-4 font-bold text-green-600 dark:text-green-400">{fmt(e.netAmount)}</td>
                    <td className="py-2.5 pr-4 text-slate-400">{e.method}</td>
                    <td className="py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        e.status === "withdrawn"
                          ? "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                          : "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
                      }`}>
                        {e.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
