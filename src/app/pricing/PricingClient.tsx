"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { SubscriptionPlan } from "@/lib/subscriptions";

type Props = {
  plans: SubscriptionPlan[];
  currency: string;
};

type SubscribeResult = {
  success?: boolean;
  ref?: string;
  pending?: boolean;
  demoApproved?: boolean;
  amount?: number;
  account?: string;
  accountName?: string;
  instructions?: string;
  message?: string;
  error?: string;
};

export default function PricingClient({ plans, currency }: Props) {
  const router = useRouter();
  const [interval, setInterval] = useState<"monthly" | "annual">(
    plans.find((p) => p.interval === "monthly") ? "monthly" : "annual"
  );
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [method, setMethod] = useState<"telebirr" | "cbe">("telebirr");
  const [result, setResult] = useState<SubscribeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setLoggedIn(!!d.user))
      .catch(() => setLoggedIn(false));
  }, []);

  const visiblePlans = plans.filter((p) => p.interval === interval);
  const monthly = plans.find((p) => p.interval === "monthly");
  const annual = plans.find((p) => p.interval === "annual");

  async function subscribe(planId: string) {
    if (!loggedIn) {
      router.push(`/login?next=${encodeURIComponent("/pricing")}`);
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, method }),
      });
      const data = await res.json();
      setResult(data);
      if (data.demoApproved) {
        router.push(data.message?.redirect || "/dashboard?subscribed=1");
      }
    } catch {
      setResult({ error: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="plans" className="mx-auto max-w-5xl px-4 pb-16">
      {/* Interval toggle */}
      <div className="flex items-center justify-center gap-2">
        <button
          onClick={() => setInterval("monthly")}
          className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
            interval === "monthly"
              ? "bg-indigo-600 text-white shadow"
              : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
          }`}
        >
          Monthly
        </button>
        <button
          onClick={() => setInterval("annual")}
          className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
            interval === "annual"
              ? "bg-indigo-600 text-white shadow"
              : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
          }`}
        >
          Annual
          {annual && monthly && (
            <span className="ml-1.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
              2 months free
            </span>
          )}
        </button>
      </div>

      {/* Plan cards */}
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {visiblePlans.map((plan) => {
          const isSelected = selectedPlan === plan.id;
          return (
            <div
              key={plan.id}
              onClick={() => setSelectedPlan(plan.id)}
              className={`relative cursor-pointer rounded-2xl border-2 bg-white p-8 shadow-sm transition ${
                isSelected
                  ? "border-indigo-500 ring-4 ring-indigo-100"
                  : "border-slate-200 hover:border-indigo-200"
              }`}
            >
              {plan.badge && (
                <div
                  className={`absolute -top-3 right-6 rounded-full px-3 py-1 text-xs font-bold ${
                    plan.badge === "Best value"
                      ? "bg-emerald-500 text-white"
                      : "bg-indigo-600 text-white"
                  }`}
                >
                  {plan.badge}
                </div>
              )}
              <h3 className="text-xl font-bold text-slate-900">{plan.name}</h3>
              <p className="mt-1 text-sm text-slate-500">{plan.tagline}</p>
              <div className="mt-5 flex items-end gap-2">
                <span className="text-4xl font-extrabold text-slate-900">
                  {currency} {plan.price.toLocaleString()}
                </span>
                <span className="pb-1 text-sm text-slate-500">
                  /{plan.interval === "monthly" ? "month" : "year"}
                </span>
              </div>
              {plan.originalPrice && (
                <p className="mt-1 text-sm text-slate-400 line-through">
                  {currency} {plan.originalPrice.toLocaleString()}
                </p>
              )}
              <ul className="mt-6 space-y-2.5">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-slate-700">
                    <span className="mt-0.5 text-emerald-500">✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  subscribe(plan.id);
                }}
                disabled={loading}
                className="mt-8 w-full rounded-xl bg-indigo-600 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {loading && isSelected ? "Processing…" : `Get ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Payment method */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
        <span className="text-slate-500">Pay with:</span>
        {(["telebirr", "cbe"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMethod(m)}
            className={`rounded-lg px-4 py-2 font-medium transition ${
              method === m
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            {m === "telebirr" ? "📲 Telebirr" : "🏦 CBE Bank"}
          </button>
        ))}
      </div>

      {/* Result panel */}
      {result && (
        <div className="mx-auto mt-6 max-w-xl">
          {result.error ? (
            <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200">
              {result.error}
            </div>
          ) : result.demoApproved ? (
            <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 ring-1 ring-emerald-200">
              🎉 Subscription activated — redirecting to your dashboard…
            </div>
          ) : (
            <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-indigo-200">
              <h4 className="font-bold text-slate-900">Almost there — complete your payment</h4>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Amount</dt>
                  <dd className="font-semibold">
                    {result.amount?.toLocaleString()} {currency}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">{method === "telebirr" ? "Telebirr" : "CBE"} account</dt>
                  <dd className="font-mono font-semibold">{result.account}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Account name</dt>
                  <dd>{result.accountName}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Reference (use this!)</dt>
                  <dd className="font-mono font-bold text-indigo-600">{result.ref}</dd>
                </div>
              </dl>
              <p className="mt-4 text-sm text-slate-600">{result.instructions}</p>
              <p className="mt-2 text-xs text-slate-400">
                Your membership activates as soon as we verify the transfer.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
