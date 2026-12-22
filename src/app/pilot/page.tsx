import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Cyber Readiness for Bank IT Teams — 6-week pilot | TechPath Academy",
  description:
    "A 6-week hands-on cybersecurity readiness programme for bank and microfinance IT teams in Ethiopia: skills test, labs, incident drills aligned to INSA reporting duties, and a manager report. Pilot pricing available.",
};

const WEEKS = [
  {
    week: "Week 0",
    title: "Baseline skills test",
    body: "Each learner takes a role-based skills assessment. You get a gap report per person and per team before any training starts — so progress is measurable from day one.",
  },
  {
    week: "Week 1",
    title: "Phishing, passwords & access control",
    body: "Attack-minded defence: how phishing really works, credential hygiene, and least-privilege access — practised in guided labs, not slide decks.",
  },
  {
    week: "Week 2",
    title: "Hardening Windows & Linux",
    body: "Baseline hardening for the systems banks actually run: patching, service hygiene, account policy, and secure configuration checklists learners keep.",
  },
  {
    week: "Week 3",
    title: "Network security fundamentals",
    body: "Segmentation, firewall rules, and monitoring basics — with sandboxed scanning labs (clearly labelled: simulated environments, no real hosts).",
  },
  {
    week: "Week 4",
    title: "Reading logs & spotting attacks",
    body: "Practical log-reading: what normal looks like, what compromise looks like, and how to build a first alerting habit with the tools you already have.",
  },
  {
    week: "Week 5",
    title: "Incident response drill",
    body: "A tabletop + hands-on drill for the full lifecycle: detect, contain, communicate, report — including practice with 48-hour incident-reporting duties that apply to critical sectors in Ethiopia.",
  },
  {
    week: "Week 6",
    title: "Final assessment & manager report",
    body: "Final skills test, per-learner certificates with QR verification, and a manager report: before/after scores, gaps closed, and what to train next.",
  },
];

export default function PilotPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      {/* Header */}
      <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
        Pilot programme · Ethiopia
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
        Cyber Readiness for Bank IT Teams
      </h1>
      <p className="mt-2 text-lg text-slate-500 dark:text-slate-400" lang="am" dir="ltr">
        ተግባራዊ የሳይበር ደህንነት ሰልጣኝ · ለባንክ የአይቲ ቡድኖች
      </p>
      <p className="mt-4 max-w-2xl text-lg text-slate-600 dark:text-slate-300">
        A 6-week, hands-on readiness programme for IT teams at banks, microfinance institutions,
        and insurers. Your team practises in labs, gets tested before and after, and you get the
        proof — a manager report with per-person scores.
      </p>

      {/* Why now */}
      <section className="mt-10 rounded-2xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-800 dark:bg-amber-950/30">
        <h2 className="text-lg font-bold text-amber-900 dark:text-amber-200">Why banks are training now</h2>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-amber-900 dark:text-amber-200">
          <li>
            • Ethiopia&apos;s central bank issued a cybersecurity directive binding banks and
            microfinance institutions to concrete security duties.
          </li>
          <li>
            • National cybersecurity rules for critical sectors include serious-incident
            reporting to INSA within 48 hours — a deadline teams should rehearse, not meet for
            the first time during a real incident.
          </li>
          <li>
            • The Personal Data Protection Proclamation adds handling duties for customer data —
            training your staff is the cheapest control you can buy.
          </li>
        </ul>
        <p className="mt-3 text-xs text-amber-700 dark:text-amber-400">
          We teach to these duties in plain language. This is training, not legal advice —
          confirm your own obligations with your compliance or legal team.
        </p>
      </section>

      {/* 6-week structure */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">The 6 weeks</h2>
        <ol className="mt-6 space-y-4">
          {WEEKS.map((w) => (
            <li
              key={w.week}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white">
                  {w.week}
                </span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{w.title}</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{w.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* What the manager gets */}
      <section className="mt-12 grid gap-4 md:grid-cols-3">
        {[
          {
            t: "Before / after proof",
            d: "Baseline skills test in week 0, final test in week 6. The manager report shows each person's delta — evidence, not vibes.",
          },
          {
            t: "Certificates that verify",
            d: "Every graduate gets a certificate with a QR code anyone (auditor, regulator, HR) can scan to confirm it's real.",
          },
          {
            t: "Compliance export",
            d: "Training records export to PDF/CSV for audit files — who trained, what they covered, when they finished.",
          },
        ].map((c) => (
          <div key={c.t} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="font-bold text-slate-900 dark:text-slate-100">{c.t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{c.d}</p>
          </div>
        ))}
      </section>

      {/* Honesty & scope */}
      <section className="mt-12 rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-700 dark:bg-slate-950/50">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Scope &amp; honesty</h2>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <li>
            • <strong>Labs are simulated sandboxes</strong> — clearly labelled, no real systems are
            attacked. Skills transfer; nothing illegal happens on our watch.
          </li>
          <li>
            • <strong>This is training and readiness practice.</strong> Regulated services in
            Ethiopia — such as formal security audits, penetration testing, and incident-response
            services — may require INSA authorisation. We don&apos;t sell those here; we build the
            skills, and can coordinate with licensed providers if you need a regulated service.
          </li>
          <li>
            • <strong>Your data stays yours.</strong> Training records belong to your
            organisation and export on demand.
          </li>
        </ul>
      </section>

      {/* Pricing */}
      <section className="mt-12 rounded-2xl bg-slate-900 p-8 text-white dark:bg-slate-800">
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-300">Pilot pricing</p>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-4">
          <span className="text-4xl font-extrabold">Br 15,000</span>
          <span className="text-lg text-slate-300">per learner · 6 weeks</span>
        </div>
        <p className="mt-2 text-sm text-slate-300">
          Minimum 10 learners per cohort (Br 150,000 per team). Invoice or PO billing, Telebirr /
          CBE available.
        </p>
        <p className="mt-4 rounded-xl bg-indigo-600/20 p-4 text-sm text-indigo-200 ring-1 ring-indigo-500/40">
          <strong>First 3 pilot teams: 50% off</strong> in exchange for a feedback call and
          permission to publish an anonymised case study.
        </p>
      </section>

      {/* CTA */}
      <section className="mt-10 flex flex-wrap items-center gap-4">
        <Link
          href="/quote?audience=enterprise&intent=quote"
          className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-700"
        >
          Request the pilot brief
        </Link>
        <Link
          href="/quote?audience=enterprise&intent=demo"
          className="rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
        >
          Book a 20-min walkthrough
        </Link>
        <Link
          href="/trust"
          className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Read the Trust &amp; Security page →
        </Link>
      </section>

      {/* FAQ */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Questions</h2>
        <div className="mt-6 space-y-3">
          {[
            {
              q: "Do learners need prior security experience?",
              a: "No. Week 0's skills test places each person, and the programme covers fundamentals before the drill week. Mixed-experience teams work fine — the report shows everyone's level.",
            },
            {
              q: "How much time per week?",
              a: "About 3–4 hours: one live session plus self-paced labs and quizzes. We schedule live sessions around your team's on-call rotations.",
            },
            {
              q: "Can we run it for non-bank teams?",
              a: "Yes — the same structure works for telecom, utility, and any team with incident-reporting duties. Week 5's drill adapts to your sector's reporting rules.",
            },
            {
              q: "What do we need to provide?",
              a: "A cohort of 10+ learners, a manager to receive the report, and 20 minutes for a kickoff call. We handle the rest on the platform.",
            },
          ].map((f) => (
            <details
              key={f.q}
              className="group rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
            >
              <summary className="cursor-pointer list-none font-semibold text-slate-800 dark:text-slate-200">
                <span className="mr-2 inline-block text-indigo-500 transition group-open:rotate-90">▸</span>
                {f.q}
              </summary>
              <p className="mt-3 pl-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
