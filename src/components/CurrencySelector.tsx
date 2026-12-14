"use client";

import { useState } from "react";
import { useCurrency } from "@/components/CurrencyProvider";

/**
 * Compact currency picker for the Nav. Shows the active currency code
 * (e.g. "USD") and lets users switch — one global, persisted choice.
 */
export default function CurrencySelector() {
  const { currency, currencies, setCurrency } = useCurrency();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="rounded-lg border border-slate-200 px-2 py-1.5 font-mono text-xs font-semibold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-indigo-500 dark:hover:text-indigo-400"
        title="Change display currency"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {currency} ▾
      </button>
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
    </div>
  );
}
