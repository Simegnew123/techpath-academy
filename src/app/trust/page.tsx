import type { Metadata } from "next";
import Link from "next/link";
import EmailLink from "@/components/EmailLink";

export const metadata: Metadata = {
  title: "Trust & Security â€” TechPath Academy",
  description:
    "Our security posture, honest compliance roadmap, data handling practices, uptime status, and responsible disclosure policy.",
};

// â”€â”€ Real, implemented platform capabilities â€” no aspirational claims â”€â”€
const POSTURE = [
  {
    area: "Authentication & access",
    items: [
      "Passwords hashed with bcrypt (cost factor 10)",
      "Optional TOTP multi-factor authentication (MFA) per account",
      "Role-based access control â€” student, instructor, teaching assistant, admin, auditor",
      "Sessions expire automatically after 30 days",
      "OIDC single sign-on (Authorization Code + PKCE) with just-in-time provisioning",
      "SCIM 2.0 user provisioning and deprovisioning",
    ],
  },
  {
    area: "Application security",
    items: [
      "API keys are SHA-256 hashed at rest, scoped, and revocable",
      "Critical admin actions â€” payment verification, role changes, data exports â€” are audit-logged (who, what, when)",
      "Payment integrations use provider-hosted flows â€” no card data touches our servers",
      "Certificates are SHA-256 signed and publicly verifiable by code",
      "Security question recovery uses hashed answers (bcrypt), never plaintext",
    ],
  },
  {
    area: "Training environment",
    items: [
      "Labs are simulated, sandboxed environments â€” no real infrastructure is attacked",
      "Ethical hacking content includes safety, legality, and authorization modules",
      "CTF and lab tooling runs with per-session isolation",
    ],
  },
];

// â”€â”€ Honest compliance roadmap â€” aligned, not claimed â”€â”€
const ROADMAP = [
  {
    standard: "NIST Cybersecurity Framework (CSF)",
    status: "Adopted as operating framework",
    detail:
      "Security posture scoring and findings management map to Identify / Protect / Detect / Respond / Recover. We use the CSF as our internal control language.",
    badge: "bg-emerald-100 text-emerald-800",
  },
  {
    standard: "ISO/IEC 27001",
    status: "Aligned â€” certification planned",
    detail:
      "Controls are being mapped to the 2022 Annex A set. We are not ISO 27001 certified today and will say so until an accredited audit completes.",
    badge: "bg-amber-100 text-amber-800",
  },
  {
    standard: "SOC 2",
    status: "Planned",
    detail:
      "Trust Services Criteria (Security, Availability, Confidentiality) are the target. Readiness assessment scheduled before formal Type I.",
    badge: "bg-slate-100 text-slate-700",
  },
  {
    standard: "PCI DSS",
    status: "Scope outsourced",
    detail:
      "We never store card numbers. Card and mobile-money processing runs through PCI DSS Level 1 service providers (PayPal, Flutterwave) and local bank rails.",
    badge: "bg-emerald-100 text-emerald-800",
  },
  {
    standard: "GDPR / Kenya DPA 2019",
    status: "Practices in place",
    detail:
      "Data export, correction, and deletion requests are honored within 30 days. A signed DPA is available on request for enterprise engagements.",
    badge: "bg-emerald-100 text-emerald-800",
  },
];

const DATA_HANDLING = [
  {
    title: "What we store",
    body: "Account details (name, email, hashed password), learning progress, quiz attempts, certificates, and payment references. We do not store card numbers, banking PINs, or full payment credentials.",
  },
  {
    title: "Where data lives",
    body: "Application data is hosted on Render.com infrastructure (United States regions). Enterprise tenants may request regional data routing for compliance-sensitive engagements.",
  },
  {
    title: "Your rights",
    body: "Admins can export users, enrollments, and payments to CSV at any time. Learners can request a copy or deletion of their data; deletion is processed within 30 days and confirmed by email.",
  },
  {
    title: "Business continuity",
    body: "All courses, labs, and platform code are version-controlled and reproducible. Operational records are exportable, and enterprise contracts include agreed export schedules.",
  },
];

const STATUS_SERVICES = [
  { name: "Core platform (site, courses, dashboards)", status: "Operational" },
  { name: "Labs & sandboxed terminals", status: "Operational" },
  { name: "Payments (Telebirr, CBE, PayPal, Flutterwave)", status: "Operational" },
  { name: "Email notifications", status: "Operational" },
];

export default function TrustPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      {/* Header */}
      <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
        Trust center
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
        Security, honestly reported.
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-slate-400">
        We publish what our platform actually does today, what we are working toward, and
        what we deliberately do not claim. No borrowed badges, no unverified certifications.
      </p>
      <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </span>
        All systems operational
      </div>

      {/* Security posture */}
      <section className="mt-14">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Our security posture today</h2>
        <p className="mt-2 text-slate-500 dark:text-slate-400">
          Implemented and shipping â€” every item below maps to a live platform capability.
        </p>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {POSTURE.map((p) => (
            <div key={p.area} className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
              <h3 className="font-bold text-slate-900 dark:text-slate-100">{p.area}</h3>
              <ul className="mt-3 space-y-2.5">
                {p.items.map((item) => (
                  <li key={item} className="flex gap-2 text-sm text-slate-600 dark:text-slate-300">
                    <svg className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.29-7.296a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Compliance roadmap */}
      <section className="mt-14">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Compliance roadmap</h2>
        <p className="mt-2 text-slate-500 dark:text-slate-400">
          Where we stand against standards â€” including where we don&apos;t stand yet.
        </p>
        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-3">Standard</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
              {ROADMAP.map((r) => (
                <tr key={r.standard}>
                  <td className="px-4 py-4 font-semibold text-slate-900 dark:text-slate-100">{r.standard}</td>
                  <td className="px-4 py-4">
                    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${r.badge}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-slate-600 dark:text-slate-300">{r.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Data handling */}
      <section className="mt-14">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Data handling</h2>
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          {DATA_HANDLING.map((d) => (
            <div key={d.title} className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
              <h3 className="font-bold text-slate-900 dark:text-slate-100">{d.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{d.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Status */}
      <section id="status" className="mt-14 scroll-mt-24">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Platform status</h2>
        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
              {STATUS_SERVICES.map((s) => (
                <tr key={s.name}>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{s.name}</td>
                  <td className="px-4 py-3 text-right">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
          Incidents are published here and pushed to subscribed users. Questions about an incident?{" "}
          <Link href="/contact" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            Contact support
          </Link>
          .
        </p>
      </section>

      {/* Responsible disclosure */}
      <section className="mt-14">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Responsible disclosure</h2>
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Found a security issue? Thank you â€” please report it privately and give us a
            reasonable window to fix it before public disclosure.
          </p>
          <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Contact:</strong>{" "}
              <EmailLink
                email="ademezerihun2013@gmail.com"
                subject="Security disclosure"
                body="Description of the vulnerability:"
                className="text-indigo-600 hover:underline dark:text-indigo-400"
              >
                ademezerihun2013@gmail.com
              </EmailLink>
            </li>
            <li><strong className="text-slate-900 dark:text-slate-100">Response:</strong> acknowledgment within 72 hours; status updates until resolution</li>
            <li><strong className="text-slate-900 dark:text-slate-100">Scope:</strong> our web platform and APIs. Do not test systems you don&apos;t own or lack authorization for.</li>
            <li><strong className="text-slate-900 dark:text-slate-100">Safe harbor:</strong> good-faith research within scope will not result in legal action</li>
            <li><strong className="text-slate-900 dark:text-slate-100">Recognition:</strong> valid reports are credited on request</li>
          </ul>
        </div>
      </section>

      {/* CTA */}
      <section className="mt-14 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-8 text-white">
        <h2 className="text-2xl font-bold">Evaluating platforms for your organization?</h2>
        <p className="mt-2 max-w-2xl text-indigo-100">
          We&apos;ll walk you through the security architecture in detail â€” architecture diagrams,
          control mappings, and a live Q&amp;A with our founder.
        </p>
        <Link
          href="/quote?intent=demo"
          className="mt-5 inline-block rounded-xl bg-white px-6 py-3 text-sm font-bold text-indigo-700 transition hover:bg-indigo-50"
        >
          Book a security walkthrough â†’
        </Link>

          <Link
            href="/pilot"
            className="inline-block rounded-xl border border-white/40 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10"
          >
            See the bank IT pilot
          </Link>      </section>
    </div>
  );
}
