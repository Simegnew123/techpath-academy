"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import CurrencyDisplay from "@/components/CurrencyDisplay";

/**
 * SearchBar
 * - variant="inline"     → classic always-visible input (mobile menu, /search pages)
 * - variant="expandable" → space-saving search icon that expands on click,
 *                          collapses back to the icon on ✕ / Escape / empty-blur.
 *                          Solves header crowding at medium/laptop widths.
 */
export default function SearchBar({ variant = "inline" }: { variant?: "inline" | "expandable" }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setShow(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) { setResults([]); return; }
    setLoading(true);
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&maxPrice=99999`);
      if (res.ok) {
        const data = await res.json();
        setResults(data.results.slice(0, 5));
      }
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  function goToSearch() {
    if (query.trim()) {
      router.push(`/search?q=${encodeURIComponent(query)}`);
      setShow(false);
    }
  }

  function collapse() {
    setExpanded(false);
    setQuery("");
    setResults([]);
    setShow(false);
  }

  // ── Expandable mode: collapsed icon until clicked ──
  if (variant === "expandable" && !expanded) {
    return (
      <button
        type="button"
        onClick={() => {
          setExpanded(true);
          setTimeout(() => inputRef.current?.focus(), 60);
        }}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
        aria-label="Search courses"
      >
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
        </svg>
      </button>
    );
  }

  return (
    <div ref={ref} className={variant === "expandable" ? "relative" : "relative w-full max-w-xs"}>
      <div className="flex items-center">
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setShow(true); }}
          onKeyDown={(e) => {
            if (e.key === "Enter") goToSearch();
            if (e.key === "Escape" && variant === "expandable") collapse();
          }}
          onBlur={() => { if (variant === "expandable" && !query.trim()) setTimeout(collapse, 120); }}
          onFocus={() => setShow(true)}
          placeholder="Search courses..."
          className={
            variant === "expandable"
              ? "w-48 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-400 sm:w-56"
              : "w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-400"
          }
          aria-label="Search courses"
          aria-expanded={show && query.trim().length >= 2}
          aria-controls="search-results"
          role="combobox"
          aria-autocomplete="list"
        />
        {variant === "expandable" && (
          <button
            type="button"
            onClick={collapse}
            className="ml-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
            aria-label="Close search"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Screen reader live region for search status */}
      <div className="sr-only" aria-live="polite" role="status">
        {loading ? "Searching..." : show && query.trim().length >= 2 && results.length === 0 ? "No results found" : ""}
      </div>

      {show && query.trim().length >= 2 && (
        <div id="search-results" className="absolute right-0 top-full mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white shadow-lg z-50 dark:border-slate-700 dark:bg-slate-800">
          {loading ? (
            <p className="p-3 text-center text-sm text-slate-400 dark:text-slate-500">Searching...</p>
          ) : results.length === 0 ? (
            <p className="p-3 text-center text-sm text-slate-400 dark:text-slate-500">No results</p>
          ) : (
            <ul role="listbox" aria-label="Search results">
              {results.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => { router.push(`/courses/${c.slug}`); setShow(false); setQuery(""); }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-700"
                    role="option"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{c.title}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">{c.instructor} · {c.level}</p>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      <CurrencyDisplay priceKES={c.price} />
                    </span>
                  </button>
                </li>
              ))}
              <li>
                <button
                  onClick={goToSearch}
                  className="w-full border-t border-slate-100 px-3 py-2 text-center text-xs text-indigo-600 hover:bg-indigo-50 dark:border-slate-700 dark:text-indigo-400 dark:hover:bg-indigo-950"
                >
                  View all results →
                </button>
              </li>
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
