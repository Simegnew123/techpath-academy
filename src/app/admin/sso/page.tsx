"use client";

// /admin/sso — Configure enterprise SSO (OIDC) providers: Azure AD, Google, Okta, generic.
import { useEffect, useState } from "react";
import Link from "next/link";

type Provider = {
  id: string;
  name: string;
  type: "azure" | "google" | "okta" | "generic";
  discoveryUrl: string;
  clientId: string;
  domains: string[];
  defaultRole: string;
  autoProvision: boolean;
  isActive: boolean;
};

const TYPE_META: Record<string, { label: string; icon: string; discoveryHint: string }> = {
  azure: {
    label: "Microsoft Azure AD / Entra ID",
    icon: "🪟",
    discoveryHint: "https://login.microsoftonline.com/{tenant-id}/v2.0/.well-known/openid-configuration",
  },
  google: {
    label: "Google Workspace",
    icon: "🔍",
    discoveryHint: "https://accounts.google.com/.well-known/openid-configuration",
  },
  okta: {
    label: "Okta",
    icon: "🔵",
    discoveryHint: "https://{your-okta-domain}/.well-known/openid-configuration",
  },
  generic: {
    label: "Generic OIDC provider",
    icon: "🔗",
    discoveryHint: "https://{idp-host}/.well-known/openid-configuration",
  },
};

const ROLES = ["student", "instructor", "admin", "teaching_assistant", "auditor"];

export default function AdminSSOPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    type: "generic" as Provider["type"],
    discoveryUrl: "",
    clientId: "",
    clientSecret: "",
    domains: "",
    defaultRole: "student",
    autoProvision: true,
  });

  const load = () =>
    fetch("/api/admin/sso")
      .then((r) => r.json())
      .then((d) => {
        setProviders(d.providers || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setMessage("");
    const res = await fetch("/api/admin/sso", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to create provider.");
      return;
    }
    setMessage(`Provider "${data.provider.name}" created. Redirect URI: ${window.location.origin}/api/auth/sso/callback`);
    setForm({ ...form, name: "", clientId: "", clientSecret: "" });
    load();
  };

  const toggle = async (id: string) => {
    await fetch("/api/admin/sso", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive: false }),
    });
    load();
  };

  const remove = async (id: string) => {
    await fetch(`/api/admin/sso?id=${id}`, { method: "DELETE" });
    load();
  };

  const callbackUrl = typeof window !== "undefined" ? `${window.location.origin}/api/auth/sso/callback` : "";

  return (
    <div className="min-h-screen bg-slate-50 pt-20 pb-16">
      <div className="mx-auto max-w-4xl px-4">
        <Link href="/admin" className="mb-4 inline-block text-sm text-indigo-600 hover:underline">← Admin Dashboard</Link>
        <h1 className="text-2xl font-bold text-slate-900">Enterprise SSO (OIDC)</h1>
        <p className="mt-1 text-sm text-slate-500">
          Let staff sign in with their corporate identity (Azure AD, Google Workspace, Okta, or any OIDC provider).
        </p>

        {/* Redirect URI callout */}
        <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm">
          <div className="font-semibold text-indigo-900">Redirect URI (set this in your IdP app registration):</div>
          <code className="mt-1 block break-all rounded bg-white px-3 py-2 font-mono text-xs text-indigo-700">
            {callbackUrl}
          </code>
        </div>

        {/* Provider list */}
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-800">Configured providers</h2>
          {loading ? (
            <p className="mt-4 text-sm text-slate-400">Loading…</p>
          ) : providers.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No providers configured yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {providers.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{TYPE_META[p.type]?.icon || "🔗"}</span>
                      <span className="font-medium text-slate-800">{p.name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs ${p.isActive ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"}`}>
                        {p.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {p.domains.join(", ")} · default role: {p.defaultRole} · {p.autoProvision ? "auto-provision" : "invite-only"}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => toggle(p.id)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50">
                      {p.isActive ? "Disable" : "Enable"}
                    </button>
                    <button onClick={() => remove(p.id)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50">
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Create form */}
        <form onSubmit={create} className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-800">Add provider</h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              <span className="text-slate-600">Display name</span>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Commercial Bank of Ethiopia"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="text-sm">
              <span className="text-slate-600">Provider type</span>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as Provider["type"] })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {Object.entries(TYPE_META).map(([k, v]) => (
                  <option key={k} value={k}>{v.icon} {v.label}</option>
                ))}
              </select>
            </label>

            <label className="text-sm sm:col-span-2">
              <span className="text-slate-600">Discovery document URL</span>
              <input
                required
                value={form.discoveryUrl}
                onChange={(e) => setForm({ ...form, discoveryUrl: e.target.value })}
                placeholder={TYPE_META[form.type]?.discoveryHint}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
              <span className="mt-1 block text-xs text-slate-400">Example: {TYPE_META[form.type]?.discoveryHint}</span>
            </label>

            <label className="text-sm">
              <span className="text-slate-600">Client ID</span>
              <input
                required
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </label>

            <label className="text-sm">
              <span className="text-slate-600">Client secret</span>
              <input
                type="password"
                value={form.clientSecret}
                onChange={(e) => setForm({ ...form, clientSecret: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </label>

            <label className="text-sm">
              <span className="text-slate-600">Email domains (comma-separated)</span>
              <input
                required
                value={form.domains}
                onChange={(e) => setForm({ ...form, domains: e.target.value })}
                placeholder="cbe.com.et, cbe.et"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>

            <label className="text-sm">
              <span className="text-slate-600">Default role for new users</span>
              <select
                value={form.defaultRole}
                onChange={(e) => setForm({ ...form, defaultRole: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>

            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={form.autoProvision}
                onChange={(e) => setForm({ ...form, autoProvision: e.target.checked })}
                className="h-4 w-4"
              />
              <span className="text-slate-600">Auto-provision users on first SSO login (JIT)</span>
            </label>
          </div>

          {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
          {message && <p className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>}

          <button
            type="submit"
            className="mt-4 w-full rounded-xl bg-slate-800 py-3 font-medium text-white transition hover:bg-slate-700"
          >
            Create provider
          </button>
        </form>
      </div>
    </div>
  );
}
