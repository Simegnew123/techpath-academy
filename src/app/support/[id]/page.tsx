"use client";

import { useState, useEffect, use, useCallback } from "react";
import Link from "next/link";

type Ticket = {
  id: string; subject: string; status: string; priority: string; tier: string; category: string;
  slaResponseDue: string; slaResolutionDue: string; firstResponseAt: string | null; resolvedAt: string | null;
  requesterName: string; assignedAgentName: string | null; createdAt: string;
};
type Message = { id: string; senderName: string; body: string; isInternalNote: boolean; createdAt: string };

const statusStyle: Record<string, string> = {
  new: "bg-blue-100 text-blue-700", open: "bg-emerald-100 text-emerald-700",
  pending: "bg-amber-100 text-amber-700", escalated: "bg-red-100 text-red-700",
  resolved: "bg-slate-200 text-slate-700", closed: "bg-slate-200 text-slate-500",
};

export default function TicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState("");
  const [internal, setInternal] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/support/tickets/${id}`);
    if (!res.ok) { setError("Ticket not found or access denied."); setLoading(false); return; }
    const data = await res.json();
    setTicket(data.ticket); setMessages(data.messages || []); setLoading(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    const res = await fetch(`/api/support/tickets/${id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: reply, isInternalNote: internal }),
    });
    setSending(false);
    if (res.ok) { setReply(""); setInternal(false); load(); }
  }

  async function changeStatus(status: string) {
    await fetch(`/api/support/tickets/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    load();
  }

  if (loading) return <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-slate-500">Loading…</div>;
  if (error || !ticket) return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center">
      <p className="text-sm text-slate-500">{error || "Not found"}</p>
      <Link href="/support" className="mt-4 inline-block text-sm text-indigo-600 hover:underline">← Back to Help Desk</Link>
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/support" className="text-sm text-indigo-600 hover:underline">← Help Desk</Link>
      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold">{ticket.subject}</h1>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${statusStyle[ticket.status]}`}>{ticket.status}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500 sm:grid-cols-4">
          <div><span className="block font-medium text-slate-700">Priority</span>{ticket.priority}</div>
          <div><span className="block font-medium text-slate-700">Tier</span>{ticket.tier}</div>
          <div><span className="block font-medium text-slate-700">Category</span><span className="capitalize">{ticket.category}</span></div>
          <div><span className="block font-medium text-slate-700">Agent</span>{ticket.assignedAgentName || "Unassigned"}</div>
        </div>
        <div className="mt-3 flex gap-2">
          {ticket.status !== "closed" && <button onClick={() => changeStatus("closed")} className="rounded border border-slate-300 px-3 py-1 text-xs hover:bg-slate-100">Close</button>}
          {ticket.status === "closed" && <button onClick={() => changeStatus("open")} className="rounded border border-slate-300 px-3 py-1 text-xs hover:bg-slate-100">Reopen</button>}
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {messages.map((m) => (
          <div key={m.id} className={`rounded-xl border p-4 ${m.isInternalNote ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-white"}`}>
            <div className="mb-1 flex items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700">{m.senderName}</span>
              {m.isInternalNote && <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800">Internal</span>}
              <span>{new Date(m.createdAt).toLocaleString()}</span>
            </div>
            <p className="whitespace-pre-wrap text-sm">{m.body}</p>
          </div>
        ))}
      </div>

      <form onSubmit={sendReply} className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
        <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} placeholder="Write a reply…" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <div className="mt-2 flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs text-slate-500">
            <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
            Internal note (staff only)
          </label>
          <button type="submit" disabled={sending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
            {sending ? "Sending…" : "Send"}
          </button>
        </div>
      </form>
    </div>
  );
}
