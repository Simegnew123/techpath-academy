"use client";

import { useState } from "react";
import { useCurrency } from "@/components/CurrencyProvider";

type Props = {
  priceKES: number;         // price in KES (base currency)
  className?: string;
  showSelector?: boolean;   // show currency dropdown
};

/**
 * Displays a KES-based price in the user's selected currency.
 * Uses the shared CurrencyProvider: one rates fetch, one global
 * currency choice, persisted across navigations.
 */
export default function CurrencyDisplay({ priceKES, className = "", showSelector = false }: Props) {
  const { currency, currencies, format, setCurrency, loading } = useCurrency();
  const [open, setOpen] = useState(false);

  if (priceKES === 0) {
    return <span className={className}>Free</span>;
  }

  // While rates load (first paint), fall back to the KES list price.
  if (loading) {
    return <span className={className}>KSh {priceKES.toLocaleString()}</span>;
  }

  return (
    <span className={`relative inline-flex items-center gap-1.5 ${className}`}>
      <span className="font-semibold">{format(priceKES)}</span>
      {showSelector && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded px-1 text-xs text-slate-400 transition hover:text-indigo-600 dark:text-slate-500 dark:hover:text-indigo-400"
          title="Change currency"
          aria-haspopup="listbox"
          aria-expanded={open}
        >
          ▾
        </button>
      )}
      {open && (
        <>
          <button
            type="button"
            aria-label="Close currency list"
            className="fixed inset-0 z-10 cursor-default"
            onClick={() => setOpen(false)}
          />
          <ul
            role="listbox"
            aria-label="Choose currency"
            className="absolute right-0 top-full z-20 mt-1 w-52 rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
          >
            {currencies.map((c) => (
              <li key={c.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={c.code === currency}
                  onClick={() => {
                    setCurrency(c.code);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between px-3 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 ${
                    c.code === currency
                      ? "font-semibold text-indigo-600 dark:text-indigo-400"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <span>
                    {c.symbol} {c.code}
                  </span>
                  <span className="text-xs text-slate-400">{c.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </span>
  );
}
