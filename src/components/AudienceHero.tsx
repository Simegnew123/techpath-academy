"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

export type AudienceKey = "enterprise" | "university" | "team" | "individual";

export type Spec = { value: string; label: string };

type AudienceContent = {
  key: AudienceKey;
  label: string;
  icon: string;
  eyebrow: string;
  headline: [string, string, string]; // before / accent / after
  sub: string;
  bullets: { icon: string; title: string; desc: string }[];
  chips: string[];
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
};

const AUDIENCES: AudienceContent[] = [
  {
    key: "enterprise",
    label: "Enterprises",
    icon: "🏢",
    eyebrow: "Workforce training · Managed IT · Cybersecurity advisory",
    headline: [
      "Train, certify, and ",
      "secure your entire workforce",
      " on one platform.",
    ],
    sub: "Reduce audit findings and human-error incidents with role-based, hands-on training — then keep systems running with SLA-backed IT support and continuous security posture reviews.",
    bullets: [
      {
        icon: "🎓",
        title: "Role-based training tracks",
        desc: "Assign learning paths by job role — SOC analysts, network engineers, DBAs — with compliance sign-offs and expiry tracking.",
      },
      {
        icon: "🛡️",
        title: "Cybersecurity advisory",
        desc: "Security posture scoring, findings management, and remediation guidance mapped to NIST CSF — not just a PDF report.",
      },
      {
        icon: "🎧",
        title: "Managed IT with SLA",
        desc: "Ticketing with tiered response targets, a searchable knowledge base, and escalation workflows your team can actually track.",
      },
    ],
    chips: ["SSO (OIDC) + SCIM 2.0", "Invoiced billing", "Audit-ready exports", "Dedicated success manager"],
    primary: { label: "Request a quote", href: "/quote?audience=enterprise" },
    secondary: { label: "Book a live demo", href: "/quote?intent=demo&audience=enterprise" },
  },
  {
    key: "university",
    label: "Universities",
    icon: "🎓",
    eyebrow: "Hands-on labs that plug into your curriculum",
    headline: [
      "Give every student ",
      "real lab experience",
      " — without a physical lab.",
    ],
    sub: "Supplement lectures with browser-based command-line labs, auto-graded quizzes, and verifiable certificates. Track cohorts, flag at-risk students early, and let instructors focus on teaching.",
    bullets: [
      {
        icon: "🧪",
        title: "Browser-based labs",
        desc: "Networking, Linux, security, and database labs run in the browser — no campus machine rooms, no seat licenses per PC.",
      },
      {
        icon: "📊",
        title: "Cohort analytics",
        desc: "Instructor dashboards show progress, quiz heatmaps, at-risk flags, and skill matrices per class or per student.",
      },
      {
        icon: "📜",
        title: "Verifiable certificates",
        desc: "SHA-256-signed completion certificates with public QR verification — proof employers can check in seconds.",
      },
    ],
    chips: ["Cohort tracking", "Instructor tools", "Grading + rubrics", "Academic pricing"],
    primary: { label: "Get academic pricing", href: "/quote?audience=university" },
    secondary: { label: "See a class walkthrough", href: "/quote?intent=demo&audience=university" },
  },
  {
    key: "team",
    label: "Teams",
    icon: "👥",
    eyebrow: "Onboard faster · Upskill together",
    headline: [
      "Take new hires from ",
      "day one to productive",
      " in weeks, not months.",
    ],
    sub: "Structured onboarding tracks with drip-fed content, compliance sign-offs, and live sessions. Managers see exactly where every engineer stands — no guesswork.",
    bullets: [
      {
        icon: "🚀",
        title: "Structured onboarding",
        desc: "Phased tracks (pre-boarding → orientation → role integration) with sequential unlocking and typed compliance sign-offs.",
      },
      {
        icon: "🎯",
        title: "Skill matrix",
        desc: "See each member's competency coverage across networking, security, databases, and cloud — spot gaps before they bite.",
      },
      {
        icon: "🔴",
        title: "Live sessions",
        desc: "Scheduled virtual instructor-led sessions with waitlists, calendar invites, attendance codes, and recordings.",
      },
    ],
    chips: ["Team dashboards", "Progress tracking", "Seat management", "Monthly or annual"],
    primary: { label: "Get team pricing", href: "/quote?audience=team" },
    secondary: { label: "Start a pilot", href: "/quote?intent=demo&audience=team" },
  },
  {
    key: "individual",
    label: "Learners",
    icon: "🧑‍💻",
    eyebrow: "Career-focused, lab-based training",
    headline: [
      "Master network engineering, ",
      "Linux security & cloud",
      " — by doing.",
    ],
    sub: "Skip passive, theory-only lectures. Practice in browser-based command-line labs, troubleshoot live scenarios, and earn verifiable certificates.",
    bullets: [
      {
        icon: "🧪",
        title: "Hands-on labs",
        desc: "Every course includes command-line exercises and lab scenarios you'd encounter on the job — not just slides.",
      },
      {
        icon: "🏅",
        title: "Verifiable certificates",
        desc: "Completion certificates are cryptographically signed with SHA-256 hashes and QR-code verification.",
      },
      {
        icon: "📈",
        title: "Career-track roadmaps",
        desc: "Follow structured paths from beginner to job-ready, with skill matrices and progress tracking.",
      },
    ],
    chips: ["Free tutorials", "Self-paced", "Mobile + offline", "Job board"],
    primary: { label: "Start free lab →", href: "#virtual-lab" },
    secondary: { label: "Browse courses", href: "/courses" },
  },
];

export default function AudienceHero({
  specs,
  terminal,
}: {
  specs: Spec[];
  terminal: ReactNode;
}) {
  const [active, setActive] = useState<AudienceKey>("enterprise");
  const activeIndex = AUDIENCES.findIndex((a) => a.key === active);
  const content = AUDIENCES[activeIndex];

  const onTabKey = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const next = (idx + (e.key === "ArrowRight" ? 1 : -1) + AUDIENCES.length) % AUDIENCES.length;
      setActive(AUDIENCES[next].key);
      // focus moves with the roving tabindex
      const btn = document.getElementById(`audience-tab-${AUDIENCES[next].key}`);
      btn?.focus();
    }
  };

  return (
    <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800">
      {/* Ambient background accents */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="tp-blob absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-indigo-100/70 blur-3xl dark:bg-indigo-950/40" />
        <div className="tp-blob absolute -bottom-32 -left-24 h-[380px] w-[380px] rounded-full bg-emerald-50 blur-3xl dark:bg-emerald-950/20" style={{ animationDelay: "-11s" }} />
      </div>

      <div className="relative mx-auto max-w-6xl px-4 py-10 lg:py-14">
        {/* Audience tabs — roving tabindex, arrow-key navigable */}
        <div
          role="tablist"
          aria-label="Choose your audience"
          className="flex flex-wrap items-center gap-1 rounded-full border border-slate-200 bg-white/80 p-1 backdrop-blur dark:border-slate-700 dark:bg-slate-900/70"
        >
          {AUDIENCES.map((a, idx) => (
            <button
              key={a.key}
              id={`audience-tab-${a.key}`}
              role="tab"
              aria-selected={active === a.key}
              aria-controls={`audience-panel-${a.key}`}
              tabIndex={active === a.key ? 0 : -1}
              onClick={() => setActive(a.key)}
              onKeyDown={(e) => onTabKey(e, idx)}
              className={`relative rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                active === a.key
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-indigo-600 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <span aria-hidden="true" className="mr-1.5">{a.icon}</span>
              {a.label}
            </button>
          ))}
        </div>

        <div className="mt-10 grid items-center gap-12 lg:grid-cols-2">
          {/* Left — value proposition for the active audience */}
          <div key={content.key} id={`audience-panel-${content.key}`} role="tabpanel" aria-labelledby={`audience-tab-${content.key}`}>
            <p className="tp-fade-up text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
              {content.eyebrow}
            </p>

            <h1
              className="tp-fade-up mt-4 text-4xl font-bold leading-[1.12] tracking-tight text-slate-900 dark:text-slate-100 sm:text-5xl"
              style={{ animationDelay: "0.08s" }}
            >
              {content.headline[0]}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-500 bg-clip-text text-transparent dark:from-indigo-400 dark:to-violet-400">
                {content.headline[1]}
              </span>
              {content.headline[2]}
            </h1>

            <p
              className="tp-fade-up mt-5 max-w-xl text-lg leading-relaxed text-slate-600 dark:text-slate-400"
              style={{ animationDelay: "0.16s" }}
            >
              {content.sub}
            </p>

            <ul className="mt-7 space-y-4">
              {content.bullets.map((b, i) => (
                <li
                  key={b.title}
                  className="tp-fade-up flex gap-3"
                  style={{ animationDelay: `${0.24 + i * 0.08}s` }}
                >
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg dark:bg-indigo-950"
                  >
                    {b.icon}
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{b.title}</p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{b.desc}</p>
                  </div>
                </li>
              ))}
            </ul>

            {/* CTAs */}
            <div className="tp-fade-up mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: "0.52s" }}>
              {content.primary.href.startsWith("#") ? (
                <a
                  href={content.primary.href}
                  onClick={(e) => {
                    e.preventDefault();
                    document
                      .getElementById("virtual-lab")
                      ?.scrollIntoView({ behavior: "smooth", block: "center" });
                    document
                      .getElementById("virtual-lab")
                      ?.querySelector<HTMLInputElement>("input")
                      ?.focus();
                  }}
                  className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700"
                >
                  {content.primary.label}
                </a>
              ) : (
                <Link
                  href={content.primary.href}
                  className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700"
                >
                  {content.primary.label}
                </Link>
              )}
              <Link
                href={content.secondary.href}
                className="rounded-xl border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-600 dark:text-slate-200 dark:hover:border-indigo-500"
              >
                {content.secondary.label}
              </Link>
            </div>

            {/* Proof chips */}
            <div className="tp-fade-up mt-6 flex flex-wrap gap-2" style={{ animationDelay: "0.6s" }}>
              {content.chips.map((c) => (
                <span
                  key={c}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <svg className="h-3.5 w-3.5 text-emerald-500" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.29-7.296a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  {c}
                </span>
              ))}
            </div>

            {/* Platform specs */}
            <dl
              className="tp-fade-up mt-8 grid grid-cols-2 gap-4 border-t border-slate-200 pt-6 dark:border-slate-800 sm:grid-cols-4"
              style={{ animationDelay: "0.68s" }}
            >
              {specs.map((s) => (
                <div key={s.label} className="flex flex-col-reverse">
                  <dt className="text-xs text-slate-500 dark:text-slate-400">{s.label}</dt>
                  <dd className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Right — live sandboxed terminal (server-rendered children) */}
          <div id="virtual-lab" className="relative scroll-mt-24">
            <div className="mb-3 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <svg className="h-4 w-4 text-indigo-500" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M2 4.5A2.5 2.5 0 014.5 2h11A2.5 2.5 0 0118 4.5v11a2.5 2.5 0 01-2.5 2.5h-11A2.5 2.5 0 012 15.5v-11z M5 6.25a.75.75 0 01.75-.75h8.5a.75.75 0 010 1.5h-8.5A.75.75 0 015 6.25z" />
              </svg>
              <span className="font-medium">Live sandboxed terminal — no setup, no sign-up</span>
            </div>
            {terminal}
            <p className="mt-3 text-center text-xs text-slate-400 dark:text-slate-500">
              Simulated sandbox — no real hosts are scanned. Start with <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-indigo-600 dark:bg-slate-800 dark:text-indigo-400">help</code> or tap a chip below.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
