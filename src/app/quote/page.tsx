import type { Metadata } from "next";
import Link from "next/link";
import SeatEstimator from "@/components/SeatEstimator";
import QuoteForm from "@/components/QuoteForm";
import type { AudienceKey } from "@/components/AudienceHero";

export const metadata: Metadata = {
  title: "Request a Quote â€” TechPath Academy",
  description:
    "Get a tailored quote or book a live walkthrough for workforce training, cybersecurity advisory, and managed IT support. Reply within 1 business day.",
};

type Params = Promise<{ intent?: string; audience?: string }>;

const AUD: AudienceKey[] = ["enterprise", "university", "team", "individual"];

export default async function QuotePage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const intent = sp.intent === "demo" ? "demo" : "quote";
  const audience = AUD.includes(sp.audience as AudienceKey)
    ? (sp.audience as AudienceKey)
    : "enterprise";

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      {/* Breadcrumb-ish header */}
      <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
        For business
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
        {intent === "demo" ? "Book a live walkthrough" : "Get a tailored quote"}
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-slate-600 dark:text-slate-400">
        See the platform with your own use case â€” labs, cohort dashboards, security posture,
        and support workflows. Or start with a seat estimate and a tailored quote.
      </p>

      {/* Trust strip */}
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500 dark:text-slate-400">
        {[
          "âœ‰ï¸ Reply within 1 business day",
          "ðŸ”’ NDA-friendly",
          "ðŸ§¾ Invoice / PO billing available",
          "ðŸŒ Serves teams across Africa, the Gulf & beyond",
        ].map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>

      {/* Bank pilot strip */}
      <div className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50 p-5 dark:border-indigo-800 dark:bg-indigo-950/40">
        <p className="text-sm text-indigo-900 dark:text-indigo-200">
          <strong>Bank or microfinance IT team?</strong> We run a 6-week Cyber Readiness pilot:
          skills test, labs, an incident drill aligned to Ethiopian reporting duties, and a manager report. 
          <Link href="/pilot" className="font-bold underline">
            See the pilot programme
          </Link>
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {/* Left: estimator + proof */}
        <div className="space-y-6">
          <SeatEstimator defaultAudience={audience} />
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">What you get</h2>
            <ul className="mt-3 space-y-3 text-sm text-slate-600 dark:text-slate-300">
              {[
                ["ðŸŽ“", "Role-based training tracks", "From SOC analyst to network engineer â€” hands-on labs, not slide decks."],
                ["ðŸ›¡ï¸", "Cybersecurity advisory", "Posture scoring, findings management, and remediation guidance mapped to NIST CSF."],
                ["ðŸŽ§", "Managed IT support", "SLA-backed ticketing with tiered escalation, knowledge base, and status visibility."],
                ["ðŸ”—", "SSO + SCIM 2.0", "Your identity provider provisions seats â€” no manual user management."],
              ].map(([icon, title, desc]) => (
                <li key={title} className="flex gap-3">
                  <span aria-hidden="true" className="text-lg">{icon}</span>
                  <span>
                    <strong className="text-slate-900 dark:text-slate-100">{title}.</strong> {desc}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
              Want the security details first?{" "}
              <Link href="/trust" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                Read the Trust &amp; Security page â†’
              </Link>
            </p>
          </div>
        </div>

        {/* Right: the form */}
        <QuoteForm defaultIntent={intent} defaultAudience={audience} />
      </div>
    </div>
  );
}
