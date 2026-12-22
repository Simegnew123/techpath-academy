"use client";

import { useState, useRef, useEffect, type ReactNode } from "react";

/**
 * EmailLink — an email address that actually opens when clicked.
 *
 * Raw `mailto:` links silently do nothing on devices without a configured
 * desktop mail client (most phones + Windows without Outlook). This
 * component shows a small popover instead:
 *
 *   📧 Gmail        → https://mail.google.com compose (prefilled, new tab)
 *   ✉️ Mail app     → the classic mailto: fallback for configured clients
 *   📋 Copy         → copies the address, shows ✓ Copied!
 *
 * Usage:
 *   <EmailLink email="support@x.com" subject="Hello" body="Hi team,">
 *     support@x.com
 *   </EmailLink>
 */
export default function EmailLink({
  email,
  subject = "",
  body = "",
  children,
  className = "",
}: {
  email: string;
  subject?: string;
  body?: string;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const q = (s: string) => encodeURIComponent(s);
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${q(email)}&su=${q(subject)}&body=${q(body)}`;
  const mailtoUrl = `mailto:${email}${subject || body ? "?" : ""}${subject ? `subject=${q(subject)}` : ""}${subject && body ? "&" : ""}${body ? `body=${q(body)}` : ""}`;

  async function copy(e: React.MouseEvent) {
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 1200);
    } catch {
      // clipboard API unavailable (e.g. insecure context) — keep menu open
    }
  }

  return (
    <span ref={wrapRef} className="relative inline-block">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          setOpen((v) => !v);
        }}
        className={className}
        aria-haspopup="menu"
        aria-expanded={open}
        title={`Email ${email}`}
      >
        {children}
      </button>

      {open && (
        <span
          className="absolute left-0 z-50 mt-2 block w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-800"
          role="menu"
          aria-label={`Email ${email}`}
        >
          <span className="block px-3 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Compose in
          </span>
          <a
            href={gmailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700"
            role="menuitem"
          >
            <span aria-hidden="true">📧</span> Gmail
            <span className="ml-auto text-[10px] font-normal text-slate-400">new tab</span>
          </a>
          <a
            href={mailtoUrl}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700"
            role="menuitem"
          >
            <span aria-hidden="true">🖥️</span> Default mail app
          </a>
          <button
            type="button"
            onClick={copy}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700"
            role="menuitem"
          >
            <span aria-hidden="true">📋</span>
            {copied ? "✓ Copied!" : "Copy address"}
          </button>
          <span className="mt-1 block border-t border-slate-100 px-3 pb-1 pt-1.5 text-[11px] break-all text-slate-400 dark:border-slate-700 dark:text-slate-500">
            {email}
          </span>
        </span>
      )}
    </span>
  );
}
