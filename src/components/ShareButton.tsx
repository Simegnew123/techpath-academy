"use client";

import { useState } from "react";

export default function ShareButton({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = `${window.location.origin}/instructors/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback for older browsers / non-secure contexts
      const el = document.createElement("textarea");
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      onClick={copy}
      className="rounded-xl bg-white/15 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur ring-1 ring-white/30 transition hover:bg-white/25"
      aria-label="Copy profile link"
    >
      {copied ? "✓ Link copied" : "🔗 Share"}
    </button>
  );
}
