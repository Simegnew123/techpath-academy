"use client";

import { useState } from "react";
import type { AudienceKey } from "./AudienceHero";

type Intent = "quote" | "demo";

const AUDIENCE_OPTIONS: { key: AudienceKey; label: string; needOrg: boolean }[] = [
  { key: "enterprise", label: "🏢 Enterprise / Business", needOrg: true },
  { key: "university", label: "🎓 University / School", needOrg: true },
  { key: "team", label: "👥 Team / Department", needOrg: false },
  { key: "individual", label: "🧑‍💻 Individual learner", needOrg: false },
];

const INTERESTS = [
  "Workforce training",
  "Cybersecurity advisory",
  "Managed IT support",
  "Compliance & audit prep",
  "Live instructor-led sessions",
  "Custom labs / content",
];

export default function QuoteForm({
  defaultIntent = "quote",
  defaultAudience = "enterprise",
}: {
  defaultIntent?: Intent;
  defaultAudience?: AudienceKey;
}) {
  const validAudience = AUDIENCE_OPTIONS.some((a) => a.key === defaultAudience)
    ? defaultAudience
    : "enterprise";
  const [intent, setIntent] = useState<Intent>(defaultIntent === "demo" ? "demo" : "quote");
  const [audience, setAudience] = useState<AudienceKey>(validAudience);
  const [orgName, setOrgName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [seats, setSeats] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [preferredTime, setPreferredTime] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const [sending, setSending] = useState(false);

  const needOrg = AUDIENCE_OPTIONS.find((a) => a.key === audience)?.needOrg ?? false;

  const toggleInterest = (i: string) =>
    setInterests((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      const composedMessage = [
        preferredTime && intent === "demo" ? `Preferred time: ${preferredTime}` : "",
        message,
      ]
        .filter(Boolean)
        .join("\n\n");

      const res = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgName,
          contactName,
          email,
          phone,
          audience,
          intent,
          seats: seats ? Number(seats) : undefined,
          interests,
          message: composedMessage,
          website, // honeypot
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      setReference(data.reference);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSending(false);
    }
  };

  if (reference) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 dark:border-emerald-800 dark:bg-emerald-950/40">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-2xl text-white">✓</div>
        <h2 className="mt-4 text-2xl font-bold text-slate-900 dark:text-slate-100">
          {intent === "demo" ? "Demo requested" : "Request received"}
        </h2>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Thanks, {contactName.split(" ")[0] || "there"} — we&apos;ll reply within{" "}
          <strong>1 business day</strong> from our team. Your reference is{" "}
          <code className="rounded bg-white px-2 py-0.5 font-mono text-sm dark:bg-slate-900">{reference}</code>.
        </p>
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
          Next steps: we&apos;ll confirm scope and send {intent === "demo" ? "a calendar invite with the walkthrough link" : "a tailored quote"}.
          Need something urgent? Email us directly and mention your reference.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900"
    >
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
        {intent === "demo" ? "Book a live walkthrough" : "Request a tailored quote"}
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        No obligation. We reply within 1 business day.
      </p>

      {/* Intent segmented control */}
      <div className="mt-5 grid grid-cols-2 gap-2" role="radiogroup" aria-label="What do you want">
        {(["quote", "demo"] as Intent[]).map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={intent === i}
            onClick={() => setIntent(i)}
            className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
              intent === i
                ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                : "border-slate-200 text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:text-slate-300"
            }`}
          >
            {i === "quote" ? "📄 Get a quote" : "🖥️ Live demo"}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            You are a<span className="text-rose-500"> *</span>
          </span>
          <select
            value={audience}
            onChange={(e) => setAudience(e.target.value as AudienceKey)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          >
            {AUDIENCE_OPTIONS.map((a) => (
              <option key={a.key} value={a.key}>{a.label}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {needOrg ? "Organization name" : "Organization (optional)"}
            {needOrg && <span className="text-rose-500"> *</span>}
          </span>
          <input
            type="text"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            placeholder={needOrg ? "e.g. Horizon Bank" : "e.g. Platform Team"}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Your name<span className="text-rose-500"> *</span>
          </span>
          <input
            type="text"
            required
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Full name"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Work email<span className="text-rose-500"> *</span>
          </span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Phone (optional)</span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+251 ..."
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Seats / learners (optional)</span>
          <input
            type="number"
            min={1}
            max={100000}
            value={seats}
            onChange={(e) => setSeats(e.target.value)}
            placeholder="e.g. 150"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>
      </div>

      {intent === "demo" && (
        <label className="mt-4 block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Preferred date / time (your timezone)
          </span>
          <input
            type="text"
            value={preferredTime}
            onChange={(e) => setPreferredTime(e.target.value)}
            placeholder="e.g. Tue or Wed, 14:00–17:00 EAT"
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>
      )}

      {/* Interests */}
      <fieldset className="mt-5">
        <legend className="text-sm font-medium text-slate-700 dark:text-slate-300">
          What are you most interested in?
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {INTERESTS.map((i) => (
            <button
              key={i}
              type="button"
              aria-pressed={interests.includes(i)}
              onClick={() => toggleInterest(i)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                interests.includes(i)
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                  : "border-slate-200 text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:text-slate-300"
              }`}
            >
              {i}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="mt-4 block">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Anything else? (optional)
        </span>
        <textarea
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us about your team, goals, timeline, or compliance requirements..."
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        />
      </label>

      {/* Honeypot — hidden from humans */}
      <input
        type="text"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 opacity-0"
      />

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={sending}
        className="mt-6 w-full rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {sending
          ? "Sending..."
          : intent === "demo"
            ? "Request live demo →"
            : "Request tailored quote →"}
      </button>
      <p className="mt-3 text-center text-[11px] text-slate-400 dark:text-slate-500">
        By submitting you agree to our privacy policy. We never share your details.
      </p>
    </form>
  );
}
