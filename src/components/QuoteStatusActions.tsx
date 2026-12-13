"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { QuoteStatus } from "@/lib/quotes";

const STATUSES: QuoteStatus[] = ["new", "contacted", "demo_scheduled", "won", "lost"];

const STYLES: Record<QuoteStatus, string> = {
  new: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  contacted: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  demo_scheduled: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  won: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  lost: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
};

export default function QuoteStatusActions({ id, status }: { id: string; status: QuoteStatus }) {
  const router = useRouter();
  const [current, setCurrent] = useState<QuoteStatus>(status);
  const [saving, setSaving] = useState(false);

  const update = async (next: QuoteStatus) => {
    setSaving(true);
    const prev = current;
    setCurrent(next); // optimistic
    try {
      const res = await fetch(`/api/admin/quotes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) throw new Error();
      router.refresh(); // re-pull server-rendered counts
    } catch {
      setCurrent(prev);
    } finally {
      setSaving(false);
    }
  };

  return (
    <select
      aria-label="Quote status"
      disabled={saving}
      value={current}
      onChange={(e) => update(e.target.value as QuoteStatus)}
      className={`rounded-full border-none px-3 py-1 text-xs font-semibold focus:ring-2 focus:ring-indigo-300 dark:focus:ring-indigo-700 ${STYLES[current]}`}
    >
      {STATUSES.map((s) => (
        <option key={s} value={s} className="bg-white text-slate-800 dark:bg-slate-800 dark:text-slate-200">
          {s.replace("_", " ")}
        </option>
      ))}
    </select>
  );
}
