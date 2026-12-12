"use client";

// SSOLoginButtons — Renders enterprise SSO buttons on the login page.
// Fetches active providers from /api/auth/sso/resolve and offers:
//  - "Continue with <Company> SSO" buttons (one per provider)
//  - optional email → domain detection for a smoother corporate flow
import { useEffect, useState } from "react";

type SSOProviderInfo = { id: string; name: string; type: string; domains: string[] };

export default function SSOLoginButtons() {
  const [providers, setProviders] = useState<SSOProviderInfo[]>([]);
  const [email, setEmail] = useState("");
  const [match, setMatch] = useState<SSOProviderInfo | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/sso/resolve")
      .then((r) => r.json())
      .then((d) => setProviders(d.providers || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    // Show/hide SSO error banner (e.g. ?sso_error=state)
    const params = new URLSearchParams(window.location.search);
    const err = params.get("sso_error");
    if (err) setError(err);
  }, []);

  const detectDomain = async () => {
    setError("");
    if (!email.includes("@")) return;
    const res = await fetch(`/api/auth/sso/resolve?email=${encodeURIComponent(email)}`);
    const data = await res.json();
    setMatch(data.provider || null);
  };

  if (providers.length === 0) return null;

  const startSSO = (providerId: string) => {
    window.location.href = `/api/auth/sso/authorize?provider=${providerId}`;
  };

  return (
    <div className="mb-6">
      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-600">{error}</div>
      )}
      <div className="space-y-2">
        {providers.map((p) => (
          <button
            key={p.id}
            onClick={() => startSSO(p.id)}
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
          >
            Continue with {p.name}
          </button>
        ))}
      </div>

      {/* Email → domain detection */}
      <div className="mt-4 border-t border-slate-200 pt-4">
        <label className="block text-xs text-slate-500">Corporate email (optional)</label>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={detectDomain}
          placeholder="you@cbe.com.et"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        {match && (
          <button
            onClick={() => startSSO(match.id)}
            className="mt-2 w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700"
          >
            Continue with {match.name} SSO →
          </button>
        )}
      </div>

      <div className="mt-4 flex items-center gap-3 text-xs text-slate-400">
        <div className="h-px flex-1 bg-slate-200" />
        <span>or log in with email</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>
    </div>
  );
}
