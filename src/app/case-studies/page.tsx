import type { Metadata } from "next";
import Link from "next/link";
import { getCourses } from "@/lib/courses";
import { readDB, getLessonsForCourse } from "@/lib/store";
import { readEnterprise, computePostureScore } from "@/lib/enterprise";

export const revalidate = 300; // re-pull live metrics every 5 minutes

export const metadata: Metadata = {
  title: "Case Studies & Outcomes — TechPath Academy",
  description:
    "Real platform metrics, how organizations use TechPath for workforce training and security posture, and what a pilot includes.",
};

export default function CaseStudiesPage() {
  // ── Real, computed platform metrics — never inflated ──
  const courses = getCourses().filter((c) => c.published && !c.archivedAt);
  const db = readDB();
  const totalLessons = courses.reduce((sum, c) => sum + getLessonsForCourse(c.id).length, 0);
  const freeCourses = courses.filter((c) => c.price === 0).length;
  const labsCompleted = db.progress.length;
  const certificates = db.certificates.length;
  const learners = db.enrollments.length;
  const quizzes = db.quizzes.length;

  // ── Live demo-org data (seeded; shows the enterprise artifacts in action) ──
  const ent = readEnterprise();
  const demoOrg = ent.organizations.find((o) => o.name.includes("(Demo)")) || ent.organizations[0];
  const posture = demoOrg ? computePostureScore(demoOrg.id) : { score: 0, open: 0, total: 0 };
  const demoKb = ent.kbArticles.filter((k) => !k.orgId || (demoOrg && k.orgId === demoOrg.id)).length;

  const stats = [
    { value: `${courses.length}`, label: "Published courses" },
    { value: `${totalLessons}`, label: "Lessons & labs" },
    { value: `${learners}`, label: "Enrollments" },
    { value: `${labsCompleted}`, label: "Lessons completed" },
    { value: `${certificates}`, label: "Certificates issued" },
    { value: `${freeCourses}`, label: "Free tutorials" },
    { value: `${quizzes}`, label: "Quizzes" },
    { value: `${demoKb}`, label: "KB articles" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
        For business
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
        Outcomes, measured — not invented.
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-slate-400">
        We publish what the platform actually delivers, drawn live from our own database.
        No stock-photo case studies with round-number ROI claims.
      </p>

      {/* Live metrics grid */}
      <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 text-center dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="font-mono text-3xl font-bold text-indigo-600 dark:text-indigo-400">{s.value}</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{s.label}</div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
        Metrics update automatically as the platform is used — this is live data, not a marketing snapshot.
      </p>

      {/* How organizations use TechPath */}
      <section className="mt-16">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">How organizations use TechPath</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {[
            {
              icon: "🏢",
              title: "Enterprises — workforce + security",
              points: [
                "Role-based training tracks for SOC, network, and DBA teams",
                "Security posture scoring with findings management (NIST CSF mapped)",
                "SLA-backed support ticketing with escalation sweeps",
                "SSO (OIDC) + SCIM 2.0 provisioning",
              ],
              href: "/quote?audience=enterprise",
              cta: "Scope an enterprise rollout",
            },
            {
              icon: "🎓",
              title: "Universities — hands-on labs at scale",
              points: [
                "Browser-based networking, Linux, security, and database labs",
                "Cohort dashboards with at-risk flagging",
                "Auto-graded quizzes and verifiable certificates",
                "LTI 1.3 platform-side tooling (JWKS + signed launches)",
              ],
              href: "/quote?audience=university",
              cta: "Plan a semester pilot",
            },
            {
              icon: "👥",
              title: "Teams — onboard and upskill",
              points: [
                "Structured onboarding tracks with compliance sign-offs",
                "Skill matrices that expose gaps before they bite",
                "Live instructor-led sessions with attendance codes",
                "Progress tracking your manager can actually read",
              ],
              href: "/quote?audience=team",
              cta: "Start a team pilot",
            },
          ].map((card) => (
            <div
              key={card.title}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900"
            >
              <span aria-hidden="true" className="text-3xl">{card.icon}</span>
              <h3 className="mt-3 font-bold text-slate-900 dark:text-slate-100">{card.title}</h3>
              <ul className="mt-3 flex-1 space-y-2">
                {card.points.map((p) => (
                  <li key={p} className="flex gap-2 text-sm text-slate-600 dark:text-slate-300">
                    <svg className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.29-7.296a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    {p}
                  </li>
                ))}
              </ul>
              <Link
                href={card.href}
                className="mt-4 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                {card.cta} →
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Demo org walkthrough — real seeded data, labeled as demo */}
      {demoOrg && (
        <section className="mt-16">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            A walk through the enterprise artifacts
          </h2>
          <p className="mt-2 max-w-2xl text-slate-500 dark:text-slate-400">
            This is the seeded demo organization (clearly labeled &quot;Demo&quot;) that every deployment
            ships with — the same screens your team gets.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
              <p className="text-xs uppercase tracking-wider text-slate-400">Organization</p>
              <p className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">{demoOrg.name}</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Tier: {demoOrg.serviceTier.replace(/_/g, " ")} · SLA: {demoOrg.slaLevel}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
              <p className="text-xs uppercase tracking-wider text-slate-400">Security posture</p>
              <p className="mt-1 font-mono text-3xl font-bold text-amber-600 dark:text-amber-400">
                {posture.score}/100
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {posture.open} open of {posture.total} findings — scored, not gut-feel
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
              <p className="text-xs uppercase tracking-wider text-slate-400">Knowledge base</p>
              <p className="mt-1 font-mono text-3xl font-bold text-indigo-600 dark:text-indigo-400">{demoKb}</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Searchable articles your team can self-serve
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
            Demo data — replaced by your organization&apos;s real records on rollout.
          </p>
        </section>
      )}

      {/* Pilot program */}
      <section className="mt-16 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-8 text-white">
        <h2 className="text-2xl font-bold">The 4-week pilot</h2>
        <p className="mt-2 max-w-2xl text-indigo-100">
          A scoped, low-risk way to evaluate us with your own people.
        </p>
        <ol className="mt-5 grid gap-3 text-sm text-indigo-50 sm:grid-cols-2">
          {[
            "Week 1 — Onboarding: SSO/SCIM setup, seat provisioning, baseline skill matrix",
            "Weeks 2-3 — Training: two role-based tracks with labs, live sessions, and quizzes",
            "Week 3 — Security: posture baseline, findings review, remediation plan",
            "Week 4 — Report: completion rates, skill gains, posture delta, and a go/no-go readout",
          ].map((w) => (
            <li key={w} className="rounded-xl bg-white/10 p-4">{w}</li>
          ))}
        </ol>
        <Link
          href="/quote?intent=demo&audience=enterprise"
          className="mt-6 inline-block rounded-xl bg-white px-6 py-3 text-sm font-bold text-indigo-700 transition hover:bg-indigo-50"
        >
          Book the pilot kickoff →
        </Link>
      </section>
    </div>
  );
}
