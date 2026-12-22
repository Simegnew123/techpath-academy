import { requireAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";
import { listSubscriptions, getSubscriptionStats, getPlans, ensureSeed } from "@/lib/subscriptions";
import AdminSubsClient from "./AdminSubsClient";

export const revalidate = 0;

export default async function AdminSubscriptionsPage() {
  const admin = await requireAdmin();
  if (!admin) redirect("/login");

  ensureSeed();
  const plans = getPlans(false);
  const subs = listSubscriptions();
  const stats = getSubscriptionStats();

  const planMap = Object.fromEntries(plans.map((p) => [p.id, p.name]));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Subscriptions</h1>
          <p className="mt-1 text-sm text-slate-500">
            Approve payments, track memberships, and keep MRR moving.
          </p>
        </div>
        <a
          href="/admin"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          ← Admin
        </a>
      </div>

      <AdminSubsClient
        initialSubs={subs.map((s) => ({
          id: s.id,
          userName: s.userName,
          userEmail: s.userEmail,
          planId: s.planId,
          planName: planMap[s.planId] || s.planId,
          status: s.status,
          paymentMethod: s.paymentMethod,
          paymentRef: s.paymentRef,
          createdAt: s.createdAt,
          currentPeriodEnd: s.currentPeriodEnd,
          note: s.note || "",
        }))}
        stats={stats}
      />
    </div>
  );
}
