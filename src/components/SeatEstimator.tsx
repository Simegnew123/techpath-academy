"use client";

import { useState } from "react";
import type { AudienceKey } from "./AudienceHero";

type Plan = {
  key: AudienceKey;
  label: string;
  blurb: string;
  tiers: { max: number; price: number }[]; // seat cap → per-seat monthly USD
  includes: string[];
};

const PLANS: Plan[] = [
  {
    key: "enterprise",
    label: "Enterprise",
    blurb: "For organizations that need training + security posture + managed IT in one contract.",
    tiers: [
      { max: 24, price: 18 },
      { max: 99, price: 15 },
      { max: 499, price: 12 },
      { max: Infinity, price: 9.5 },
    ],
    includes: ["SSO (OIDC) + SCIM 2.0", "Dedicated success manager", "Security posture reviews", "SLA-backed support", "Custom learning tracks"],
  },
  {
    key: "university",
    label: "University",
    blurb: "Academic pricing for degree programs, continuing education, and bootcamps.",
    tiers: [
      { max: 99, price: 9 },
      { max: 499, price: 7 },
      { max: Infinity, price: 5 },
    ],
    includes: ["Cohort dashboards", "Instructor tools", "Verifiable certificates", "Lab seats for every student", "LMS-friendly exports"],
  },
  {
    key: "team",
    label: "Team",
    blurb: "For departments and squads upskilling together — no procurement marathon.",
    tiers: [
      { max: 24, price: 21 },
      { max: 99, price: 19 },
      { max: Infinity, price: 16 },
    ],
    includes: ["Team dashboard", "Structured onboarding tracks", "Progress + skill matrix", "Live sessions", "Monthly or annual billing"],
  },
];

export default function SeatEstimator({ defaultAudience = "enterprise" }: { defaultAudience?: AudienceKey }) {
  const [planKey, setPlanKey] = useState<AudienceKey>(
    PLANS.some((p) => p.key === defaultAudience) ? defaultAudience : "enterprise"
  );
  const plan = PLANS.find((p) => p.key === planKey) || PLANS[0];
  const [seats, setSeats] = useState(50);
  const [annual, setAnnual] = useState(false);

  const tier = plan.tiers.find((t) => seats <= t.max) || plan.tiers[plan.tiers.length - 1];
  const perSeat = tier.price;
  const monthly = perSeat * seats;
  const yearly = monthly * 10; // annual = 12 months − 2 free
  const fmt = (n: number) =>
    n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Estimate your investment</h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Transparent starting prices — your final quote is tailored (onboarding, custom labs, invoicing terms).
      </p>

      {/* Plan picker */}
      <div className="mt-5 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Plan type">
        {PLANS.map((p) => (
          <button
            key={p.key}
            role="radio"
            aria-checked={planKey === p.key}
            onClick={() => setPlanKey(p.key)}
            className={`rounded-xl border p-3 text-left text-sm transition ${
              planKey === p.key
                ? "border-indigo-500 bg-indigo-50 dark:border-indigo-500 dark:bg-indigo-950/60"
                : "border-slate-200 hover:border-indigo-300 dark:border-slate-700 dark:hover:border-indigo-600"
            }`}
          >
            <span className="font-semibold text-slate-900 dark:text-slate-100">{p.label}</span>
            <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
              from {fmt(p.tiers[p.tiers.length - 1].price)}/seat/mo
            </span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{plan.blurb}</p>

      {/* Seat slider */}
      <div className="mt-6">
        <label htmlFor="seat-slider" className="flex items-center justify-between text-sm font-medium text-slate-700 dark:text-slate-300">
          <span>Seats / learners</span>
          <span className="font-mono text-lg font-bold text-indigo-600 dark:text-indigo-400">{seats}</span>
        </label>
        <input
          id="seat-slider"
          type="range"
          min={5}
          max={1000}
          step={5}
          value={seats}
          onChange={(e) => setSeats(Number(e.target.value))}
          className="mt-2 w-full accent-indigo-600"
        />
        <div className="flex justify-between text-[10px] uppercase tracking-wider text-slate-400">
          <span>5</span>
          <span>500</span>
          <span>1,000+</span>
        </div>
      </div>

      {/* Billing toggle */}
      <div className="mt-5 inline-flex rounded-full border border-slate-200 p-1 text-sm dark:border-slate-700">
        <button
          onClick={() => setAnnual(false)}
          aria-pressed={!annual}
          className={`rounded-full px-4 py-1.5 font-medium transition ${
            !annual ? "bg-indigo-600 text-white" : "text-slate-600 dark:text-slate-300"
          }`}
        >
          Monthly
        </button>
        <button
          onClick={() => setAnnual(true)}
          aria-pressed={annual}
          className={`rounded-full px-4 py-1.5 font-medium transition ${
            annual ? "bg-indigo-600 text-white" : "text-slate-600 dark:text-slate-300"
          }`}
        >
          Annual <span className="text-[10px] font-bold text-emerald-500">−2 months</span>
        </button>
      </div>

      {/* Estimate */}
      <div className="mt-6 rounded-xl bg-slate-50 p-5 dark:bg-slate-800/60">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-slate-500 dark:text-slate-400">Estimated {annual ? "annual" : "monthly"} cost</span>
          <span className="font-mono text-3xl font-bold text-slate-900 dark:text-slate-100">
            {fmt(annual ? yearly : monthly)}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {fmt(perSeat)} per seat/month{seats >= 500 ? " — volume tier" : ""} · {seats} seats
          {annual ? " · 12 months billed, 2 free" : ""}
        </p>
        <ul className="mt-4 grid gap-1.5 text-xs text-slate-600 dark:text-slate-300 sm:grid-cols-2">
          {plan.includes.map((inc) => (
            <li key={inc} className="flex items-center gap-1.5">
              <svg className="h-3.5 w-3.5 shrink-0 text-emerald-500" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.29-7.296a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              {inc}
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
        Estimates in USD. Final pricing depends on contract length, custom content, and services included.
        Government and NGO discounts available. This is an estimate, not a binding offer.
      </p>
    </div>
  );
}
