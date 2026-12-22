import type { Metadata } from "next";
import Link from "next/link";
import PricingClient from "./PricingClient";
import { getPlans, ensureSeed } from "@/lib/subscriptions";

export const metadata: Metadata = {
  title: "Pricing — TechPath Academy",
  description:
    "Simple pricing for serious skills. Get all-access to every TechPath course with TechPath Pro, or buy individual courses. Cancel anytime.",
};

export default function PricingPage() {
  ensureSeed();
  const plans = getPlans();
  const currency = process.env.CURRENCY || "KES";

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero */}
      <section className="bg-gradient-to-b from-indigo-50 to-slate-50 pt-16 pb-12">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-100 px-4 py-1.5 text-xs font-semibold text-indigo-700">
            <span>🎓</span> Cancel anytime · Certificates included
          </div>
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Simple pricing.
            <br />
            <span className="text-indigo-600">Serious skills.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
            Unlock every course, lab, and CTF challenge with one membership — or buy just the
            course you need. No hidden fees, ever.
          </p>
        </div>
      </section>

      {/* Plans */}
      <PricingClient plans={plans} currency={currency} />

      {/* Comparison */}
      <section className="mx-auto max-w-5xl px-4 py-16">
        <h2 className="text-center text-2xl font-bold text-slate-900">Pro vs. buying individually</h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-sm text-slate-500">
          Individual courses cost {currency} 3,000–7,900 each. Pro gives you all of them — plus
          everything new we launch.
        </p>
        <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left">
                <th className="px-6 py-4 font-semibold text-slate-700">What you get</th>
                <th className="px-6 py-4 text-center font-semibold text-slate-700">Free</th>
                <th className="px-6 py-4 text-center font-semibold text-indigo-600">
                  TechPath Pro
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                ["Free intro courses & previews", true, true],
                ["Career roadmap & skill tracker", true, true],
                ["Community discussions", true, true],
                ["ALL paid courses (10+)", false, true],
                ["Hands-on labs & CTF challenges", false, true],
                ["Verifiable certificates (QR)", false, true],
                ["Capstone projects & portfolio", false, true],
                ["New courses on launch day", false, true],
                ["Job board & recruiter visibility", false, true],
              ].map(([label, free, pro]) => (
                <tr key={label as string}>
                  <td className="px-6 py-3.5 text-slate-700">{label as string}</td>
                  <td className="px-6 py-3.5 text-center">
                    {free ? (
                      <span className="text-emerald-600">✓</span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-6 py-3.5 text-center">
                    {pro ? (
                      <span className="font-semibold text-emerald-600">✓</span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-4 pb-20">
        <h2 className="text-center text-2xl font-bold text-slate-900">Questions, answered</h2>
        <div className="mt-8 space-y-3">
          {[
            {
              q: "Can I cancel anytime?",
              a: "Yes. Cancelling stops future renewals — you keep full access until the end of your paid period. No questions asked.",
            },
            {
              q: "What happens when my subscription ends?",
              a: "Paid courses lock again, but nothing is deleted: your progress, certificates you already earned, and quiz history all stay. Re-subscribe anytime and continue exactly where you left off.",
            },
            {
              q: "Do I keep certificates earned during my subscription?",
              a: "Yes — certificates you earn are yours forever, with verifiable QR codes. They never expire or lock.",
            },
            {
              q: "How do I pay?",
              a: "Telebirr or CBE bank transfer — the details are shown at checkout. Enterprise teams can pay by invoice; request a quote.",
            },
            {
              q: "Do you offer team or business plans?",
              a: "Yes — enterprise plans include managed IT support, cybersecurity advisory, SLAs, and compliance packs. Request a quote and we'll tailor seats and pricing.",
            },
            {
              q: "Is there a student discount?",
              a: "We run scholarship and promo-code programs. Follow announcements and check your notifications — codes apply at checkout.",
            },
          ].map((f) => (
            <details
              key={f.q}
              className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm open:border-indigo-200"
            >
              <summary className="cursor-pointer list-none font-semibold text-slate-800 marker:hidden">
                <span className="mr-2 inline-block text-indigo-500 transition group-open:rotate-90">
                  ▸
                </span>
                {f.q}
              </summary>
              <p className="mt-3 pl-6 text-sm leading-relaxed text-slate-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <h2 className="text-2xl font-bold text-slate-900">Start learning today</h2>
          <p className="mt-2 text-slate-600">
            Browse free courses now — upgrade to Pro whenever you&apos;re ready.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <a
              href="/courses"
              className="rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Browse Courses
            </a>
            <a
              href="#plans"
              className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Get TechPath Pro
            </a>
            <Link
              href="/quote"
              className="rounded-xl bg-slate-900 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-slate-800"
            >
              Enterprise Quote
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
