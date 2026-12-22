import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { listQuoteRequests, type QuoteStatus } from "@/lib/quotes";
import QuoteStatusActions from "@/components/QuoteStatusActions";
import EmailLink from "@/components/EmailLink";
import Link from "next/link";

export const metadata = { title: "Quote Requests — TechPath Admin" };

export default async function AdminQuotesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await getCurrentUser();
  const isAdmin = user?.role === "admin";
  if (!isAdmin) redirect("/login");

  const sp = await searchParams;
  const statusFilter = sp.status as QuoteStatus | undefined;
  const all = listQuoteRequests();
  const total = all.length;
  const quotes = statusFilter ? all.filter((q) => q.status === statusFilter) : all;

  const counts: Record<string, number> = {};
  for (const q of all) counts[q.status] = (counts[q.status] || 0) + 1;

  const filters: { key: string; label: string; count: number }[] = [
    { key: "", label: "All", count: total },
    { key: "new", label: "New", count: counts.new || 0 },
    { key: "contacted", label: "Contacted", count: counts.contacted || 0 },
    { key: "demo_scheduled", label: "Demo", count: counts.demo_scheduled || 0 },
    { key: "won", label: "Won", count: counts.won || 0 },
    { key: "lost", label: "Lost", count: counts.lost || 0 },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link href="/admin" className="mb-4 inline-block text-sm text-indigo-600 hover:underline">← Admin Dashboard</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">💬 Quote &amp; Demo Requests</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            B2B leads from /quote — reply within 1 business day.
          </p>
        </div>
        <div className="flex gap-2 text-center text-xs">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 dark:border-emerald-800 dark:bg-emerald-950/50">
            <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400">{counts.won || 0}</div>
            <div className="text-emerald-600 dark:text-emerald-500">won</div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 dark:border-amber-800 dark:bg-amber-950/50">
            <div className="text-lg font-bold text-amber-700 dark:text-amber-400">{counts.new || 0}</div>
            <div className="text-amber-600 dark:text-amber-500">new</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 dark:border-slate-700 dark:bg-slate-900">
            <div className="text-lg font-bold text-slate-700 dark:text-slate-300">{total}</div>
            <div className="text-slate-500 dark:text-slate-400">total</div>
          </div>
        </div>
      </div>

      {/* Status filter pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        {filters.map((f) => (
          <a
            key={f.key}
            href={f.key ? `/admin/quotes?status=${f.key}` : "/admin/quotes"}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              (statusFilter || "") === f.key
                ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                : "border-slate-200 text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:text-slate-300"
            }`}
          >
            {f.label} ({f.count})
          </a>
        ))}
      </div>

      {/* Leads table */}
      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800">
            <tr>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Organization</th>
              <th className="px-4 py-3">Audience</th>
              <th className="px-4 py-3">Intent</th>
              <th className="px-4 py-3">Seats</th>
              <th className="px-4 py-3">Interests</th>
              <th className="px-4 py-3">Received</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
            {quotes.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400 dark:text-slate-500">
                  No quote requests yet. Leads submitted via /quote appear here instantly.
                </td>
              </tr>
            ) : (
              quotes.map((q) => (
                <tr key={q.id} className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{q.contactName}</div>
                    <EmailLink
                      email={q.email}
                      subject={`Your TechPath Academy quote — ${q.orgName}`}
                      body={`Dear ${q.contactName},\n\nThank you for your interest in TechPath Academy. Here is your quote:\n`}
                      className="text-xs text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      {q.email}
                    </EmailLink>
                    {q.phone && <div className="text-xs text-slate-400">{q.phone}</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{q.orgName}</td>
                  <td className="px-4 py-3 capitalize text-slate-700 dark:text-slate-300">{q.audience}</td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                    {q.intent === "demo" ? "🖥️ Demo" : "📄 Quote"}
                  </td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{q.seats ?? "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex max-w-[220px] flex-wrap gap-1">
                      {q.interests.map((i) => (
                        <span key={i} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {i}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    {new Date(q.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <QuoteStatusActions id={q.id} status={q.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
        Every submission is also emailed to the admin inbox — leads survive even if the runtime store resets.
      </p>
    </div>
  );
}
