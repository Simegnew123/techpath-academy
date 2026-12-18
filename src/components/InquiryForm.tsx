"use client";

import { useState } from "react";

const PAYMENT_METHODS = [
  { value: "invoice", label: "Bank Invoice" },
  { value: "telebirr", label: "Telebirr" },
  { value: "cbe", label: "CBE Birr" },
  { value: "mpesa", label: "M-Pesa" },
  { value: "card", label: "Card (Flutterwave)" },
  { value: "paypal", label: "PayPal" },
];

export default function InquiryForm({
  instructorSlug,
  instructorName,
  headline,
}: {
  instructorSlug: string;
  instructorName: string;
  headline: string;
}) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    const res = await fetch(`/api/instructors/${instructorSlug}/inquiry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contactName: form.get("contactName"),
        email: form.get("email"),
        orgName: form.get("orgName"),
        seats: form.get("seats"),
        message: form.get("message"),
        preferredPayment: form.get("preferredPayment"),
      }),
    });

    setSubmitting(false);
    if (res.ok) {
      setSent(true);
      setOpen(false);
    } else {
      const data = await res.json().catch(() => null);
      setError(data?.error || "Failed to send — try again.");
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(!open)}
        className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-indigo-700 shadow transition hover:bg-indigo-50"
      >
        {open ? "Close" : "Request Enterprise Training →"}
      </button>

      {sent && (
        <p className="mt-4 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300 ring-1 ring-emerald-400/30">
          ✓ Inquiry sent — {instructorName.split(" ")[0]} will reply within 1 business day.
        </p>
      )}

      {open && (
        <form
          onSubmit={submit}
          className="mt-6 space-y-4 rounded-2xl bg-white/5 p-6 ring-1 ring-white/10"
        >
          <p className="text-sm text-white/60">
            Training inquiry for <span className="font-semibold text-white">{headline}</span>
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <input
              name="contactName"
              required
              placeholder="Your name *"
              className="rounded-xl bg-white/10 px-4 py-2.5 text-sm text-white placeholder-white/40 ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <input
              name="email"
              type="email"
              required
              placeholder="Work email *"
              className="rounded-xl bg-white/10 px-4 py-2.5 text-sm text-white placeholder-white/40 ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <input
              name="orgName"
              placeholder="Organization"
              className="rounded-xl bg-white/10 px-4 py-2.5 text-sm text-white placeholder-white/40 ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <input
              name="seats"
              type="number"
              min={1}
              placeholder="Team size (seats)"
              className="rounded-xl bg-white/10 px-4 py-2.5 text-sm text-white placeholder-white/40 ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <select
              name="preferredPayment"
              defaultValue="invoice"
              className="rounded-xl bg-white/10 px-4 py-2.5 text-sm text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-indigo-400 sm:col-span-2 [&>option]:text-slate-900"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <textarea
            name="message"
            required
            rows={4}
            placeholder="What does your team need to learn? *"
            className="w-full rounded-xl bg-white/10 px-4 py-2.5 text-sm text-white placeholder-white/40 ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-indigo-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
          >
            {submitting ? "Sending…" : "Send Inquiry"}
          </button>
        </form>
      )}
    </>
  );
}
