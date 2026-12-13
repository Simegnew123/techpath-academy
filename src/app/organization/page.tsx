import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { readDB } from "@/lib/store";
import { readEnterprise, computePostureScore, slaState, type TicketPriority } from "@/lib/enterprise";

export const metadata: Metadata = {
  title: "My Organization — TechPath Academy",
  description: "Your organization's dashboard: members, support tickets, and security posture.",
};

const PRIORITY_STYLES: Record<TicketPriority, string> = {
  P1: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
  P2: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  P3: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  P4: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

export default async function OrganizationPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const ent = readEnterprise();
  const db = readDB();

  // Membership lookup: the user's org, or (for platform admins) the first active org
  const membership = ent.orgMemberships.find((m) => m.userId === user.id);
  const org =
    (membership && ent.organizations.find((o) => o.id === membership.orgId)) ||
    (user.role === "admin"
      ? ent.organizations.find((o) => o.isActive) || ent.organizations[0]
      : undefined);

  // ── Friendly empty state: account not linked to an organization ──
  if (!org) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <span aria-hidden="true" className="text-5xl">🏢</span>
        <h1 className="mt-4 text-3xl font-bold text-slate-900 dark:text-slate-100">
          You&apos;re not linked to an organization yet
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-slate-500 dark:text-slate-400">
          This portal shows your organization&apos;s members, support tickets, and security posture.
          If your team is already a customer, ask your org admin to add you — or reach out and
          we&apos;ll link your account.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/support"
            className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            🎧 Contact Support
          </Link>
          <Link
            href="/quote"
            className="rounded-xl border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-600 dark:text-slate-200"
          >
            💼 For Business
          </Link>
        </div>
      </div>
    );
  }

  // RBAC: managers+ see members & findings; members see their own tickets + KB
  const myMembership = ent.orgMemberships.find((m) => m.userId === user.id && m.orgId === org.id);
  const orgRole = myMembership?.orgRole || (user.role === "admin" ? "admin" : "member");
  const canManage = user.role === "admin" || ["owner", "admin", "manager"].includes(orgRole);

  const posture = computePostureScore(org.id);
  const members = ent.orgMemberships.filter((m) => m.orgId === org.id);
  const memberUsers = members
    .map((m) => {
      const u = db.users.find((x) => x.id === m.userId);
      return u ? { id: u.id, name: u.name, email: u.email, role: u.role, orgRole: m.orgRole } : null;
    })
    .filter(Boolean) as { id: string; name: string; email: string; role: string; orgRole: string }[];
  const tickets = ent.supportTickets
    .filter((t) => t.orgId === org.id)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, 6);
  const openTickets = ent.supportTickets.filter((t) => t.orgId === org.id && !["resolved", "closed"].includes(t.status));
  const kbCount = ent.kbArticles.filter((k) => !k.orgId || k.orgId === org.id).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      {/* Org header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            Organization portal
          </p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {org.name}
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {org.serviceTier.replace(/_/g, " ")} tier · SLA {org.slaLevel} · {org.seats} seats ·{" "}
            <span className={org.isActive ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600"}>
              {org.isActive ? "active" : "inactive"}
            </span>
            {canManage ? ` · your role: ${orgRole}` : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/support"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            🎧 New support ticket
          </Link>
          <Link
            href="/support/kb"
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-400 dark:border-slate-600 dark:text-slate-200"
          >
            📚 Knowledge base
          </Link>
        </div>
      </div>

      {/* Stat cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
          <p className="text-xs uppercase tracking-wider text-slate-400">Security posture</p>
          <p className={`mt-1 font-mono text-3xl font-bold ${posture.score >= 70 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
            {posture.score}/100
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {posture.open} open / {posture.total} findings
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
          <p className="text-xs uppercase tracking-wider text-slate-400">Members</p>
          <p className="mt-1 font-mono text-3xl font-bold text-slate-900 dark:text-slate-100">
            {memberUsers.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            of {org.seats} seats
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
          <p className="text-xs uppercase tracking-wider text-slate-400">Open tickets</p>
          <p className="mt-1 font-mono text-3xl font-bold text-slate-900 dark:text-slate-100">
            {openTickets.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {tickets.length} most recent shown
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
          <p className="text-xs uppercase tracking-wider text-slate-400">KB articles</p>
          <p className="mt-1 font-mono text-3xl font-bold text-slate-900 dark:text-slate-100">{kbCount}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">self-serve answers</p>
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {/* Recent tickets */}
        <section>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Recent support tickets</h2>
          <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">SLA</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                {tickets.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-400 dark:text-slate-500">
                      No tickets yet — open one from 🎧 Support.
                    </td>
                  </tr>
                ) : (
                  tickets.map((t) => {
                    const sla = slaState(t);
                    const breached = sla.resolutionBreached || sla.responseBreached;
                    const label = breached
                      ? "SLA breached"
                      : sla.atRisk
                        ? "at risk"
                        : t.resolvedAt || t.status === "resolved"
                          ? "met"
                          : "on track";
                    return (
                      <tr key={t.id}>
                        <td className="px-4 py-3">
                          <Link href={`/support/${t.id}`} className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                            {t.subject}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${PRIORITY_STYLES[t.priority]}`}>
                            {t.priority}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span className={breached ? "font-semibold text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400"}>
                            {label}
                          </span>
                        </td>
                        <td className="px-4 py-3 capitalize text-slate-600 dark:text-slate-300">{t.status}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Members (managers+) */}
        <section>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Members</h2>
          {canManage ? (
            <>
              <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800">
                    <tr>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Platform role</th>
                      <th className="px-4 py-3">Org role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                    {memberUsers.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-6 text-center text-slate-400 dark:text-slate-500">
                          No members linked yet.
                        </td>
                      </tr>
                    ) : (
                      memberUsers.map((m) => (
                        <tr key={m.id}>
                          <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">{m.name}</td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{m.email}</td>
                          <td className="px-4 py-3 capitalize text-slate-600 dark:text-slate-300">{m.role}</td>
                          <td className="px-4 py-3 capitalize text-slate-600 dark:text-slate-300">{m.orgRole}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
                Need more seats? <Link href="/quote" className="text-indigo-600 hover:underline dark:text-indigo-400">Request a quote</Link> or ask your success manager.
              </p>
            </>
          ) : (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Member lists and security findings are visible to organization managers and admins.
                Your tickets and the knowledge base are always available.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Findings by severity (managers+) */}
      {canManage && (
        <section className="mt-10">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Open findings by severity</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-4">
            {(["critical", "high", "medium", "low"] as const).map((sev) => (
              <div
                key={sev}
                className={`rounded-2xl border p-5 ${
                  sev === "critical"
                    ? "border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40"
                    : sev === "high"
                      ? "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40"
                      : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
                }`}
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {sev}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {posture.bySeverity[sev] || 0}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
            Findings are managed by your security team in the advisory workspace.
          </p>
        </section>
      )}
    </div>
  );
}
