"use client";

// /admin/api-keys — Create, list, and revoke API keys for server-to-server integration.
import { useEffect, useState } from "react";
import Link from "next/link";

type APIKeyRecord = {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  userId: string;
  createdAt: string;
  lastUsedAt?: string;
};

const SCOPES = [
  { value: "courses:read", label: "Courses — read" },
  { value: "enrollments:read", label: "Enrollments — read" },
  { value: "enrollments:write", label: "Enrollments — write" },
  { value: "users:read", label: "Users — read" },
  { value: "analytics:read", label: "Analytics — read" },
  { value: "scim", label: "SCIM provisioning" },
  { value: "*", label: "All scopes (admin)" },
];

export default function AdminAPIKeysPage() {
  const [keys, setKeys] = useState<APIKeyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>(["courses:read"]);
  const [createdKey, setCreatedKey] = useState("");
  const [error, setError] = useState("");

  const load = () =>
    fetch("/api/admin/api-keys")
      .then((r) => r.json())
      .then((d) => {
        setKeys(d.keys || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setCreatedKey("");
    const res = await fetch("/api/admin/api-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, scopes }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to create API key.");
      return;
    }
    setCreatedKey(data.plaintext);
    setName("");
    load();
  };

  const revoke = async (id: string) => {
    await fetch(`/api/admin/api-keys?id=${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="min-h-screen bg-slate-50 pt-20 pb-16">
      <div className="mx-auto max-w-4xl px-4">
        <Link href="/admin" className="mb-4 inline-block text-sm text-indigo-600 hover:underline">← Admin Dashboard</Link>
        <h1 className="text-2xl font-bold text-slate-900">API Keys</h1>
        <p className="mt-1 text-sm text-slate-500">
          Bearer tokens for server-to-server integrations (HRIS sync, BI tools, custom apps).
        </p>

        {/* Newly created key — shown once */}
        {createdKey && (
          <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-6">
            <h2 className="font-semibold text-amber-900">Copy your API key now</h2>
            <p className="mt-1 text-xs text-amber-700">This is the only time the full key is shown.</p>
            <div className="mt-3 flex items-center gap-3">
              <code className="flex-1 break-all rounded-lg bg-white px-4 py-3 font-mono text-sm text-amber-900">
                {createdKey}
              </code>
              <button
                onClick={() => navigator.clipboard.writeText(createdKey)}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700"
              >
                Copy
              </button>
            </div>
            <p className="mt-3 text-xs text-amber-700">
              Use it as: <code className="rounded bg-white px-2 py-0.5">Authorization: Bearer {createdKey.slice(0, 12)}…</code>
            </p>
          </div>
        )}

        {/* Keys list */}
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-800">Your keys</h2>
          {loading ? (
            <p className="mt-4 text-sm text-slate-400">Loading…</p>
          ) : keys.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No API keys yet.</p>
          ) : (
            <div className="mt-4 space-y-2">
              {keys.map((k) => (
                <div key={k.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
                  <div>
                    <div className="font-medium text-slate-800">{k.name}</div>
                    <div className="mt-0.5 font-mono text-xs text-slate-400">
                      {k.prefix}••••••  ·  {k.scopes.join(", ")}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      Created {new Date(k.createdAt).toLocaleDateString()} ·{" "}
                      {k.lastUsedAt ? `Last used ${new Date(k.lastUsedAt).toLocaleDateString()}` : "Never used"}
                    </div>
                  </div>
                  <button
                    onClick={() => revoke(k.id)}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Create form */}
        <form onSubmit={create} className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-800">Create new key</h2>
          <label className="mt-4 block text-sm">
            <span className="text-slate-600">Key name</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="HRIS sync (Workday)"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <fieldset className="mt-4">
            <legend className="text-sm text-slate-600">Scopes</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {SCOPES.map((s) => (
                <label key={s.value} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={scopes.includes(s.value)}
                    onChange={(e) =>
                      setScopes(e.target.checked ? [...scopes, s.value] : scopes.filter((x) => x !== s.value))
                    }
                    className="h-4 w-4"
                  />
                  <span className="text-slate-700">{s.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            className="mt-4 w-full rounded-xl bg-slate-800 py-3 font-medium text-white transition hover:bg-slate-700"
          >
            Generate key
          </button>
        </form>
      </div>
    </div>
  );
}
