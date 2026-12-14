"use client";

import { useState } from "react";

type Platform = {
  id: string;
  name: string;
  iss: string;
  clientId: string;
  authEndpoint: string;
  jwksUrl: string;
  deploymentId: string;
  courseId: string;
  createdAt: string;
  isActive: boolean;
};

type Course = { id: string; title: string; slug: string };

type FormState = {
  name: string;
  iss: string;
  clientId: string;
  authEndpoint: string;
  jwksUrl: string;
  deploymentId: string;
  courseId: string;
};

const EMPTY: FormState = {
  name: "",
  iss: "",
  clientId: "",
  authEndpoint: "",
  jwksUrl: "",
  deploymentId: "",
  courseId: "",
};

export default function LtiPlatformManager({
  platforms,
  courses,
}: {
  platforms: Platform[];
  courses: Course[];
}) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState<Platform[]>(platforms);

  const set = (k: keyof FormState, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setOkMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/lti", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to register platform");
      setList((l) => [...l, data.platform]);
      setForm(EMPTY);
      setOkMsg(`Registered "${data.platform.name}". Paste the connection details into your LMS admin panel.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to register platform");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/lti/${id}`, { method: "DELETE" });
      if (res.ok) setList((l) => l.filter((p) => p.id !== id));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-8 space-y-8">
      {/* Registered platforms */}
      <section>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Registered platforms ({list.length})
        </h2>
        {list.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No LMS platforms registered yet. Add one below.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {list.map((p) => {
              const course = courses.find((c) => c.id === p.courseId);
              return (
                <div
                  key={p.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-slate-100">{p.name}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Launches:{" "}
                        <span className="font-medium text-indigo-600 dark:text-indigo-400">
                          {course ? course.title : `course ${p.courseId}`}
                        </span>
                      </p>
                    </div>
                    <button
                      onClick={() => remove(p.id)}
                      disabled={busy}
                      className="rounded-lg border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950"
                    >
                      Remove
                    </button>
                  </div>
                  <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
                    {[
                      ["Client ID", p.clientId],
                      ["Deployment ID", p.deploymentId],
                      ["Issuer (iss)", p.iss],
                      ["JWKS URL", p.jwksUrl],
                    ].map(([label, value]) => (
                      <div key={label} className="flex gap-2">
                        <dt className="font-semibold text-slate-500 dark:text-slate-400">{label}:</dt>
                        <dd className="break-all font-mono text-slate-700 dark:text-slate-300">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Register a platform */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Register a new LMS platform
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Get these values from your Canvas/Moodle LTI 1.3 developer key or external tool config.
        </p>

        <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Platform name *</span>
            <input
              required
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. AAU Canvas (Test)"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              TechPath course to launch *
            </span>
            <select
              required
              value={form.courseId}
              onChange={(e) => set("courseId", e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="">— choose a course —</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Issuer (iss) *</span>
            <input
              required
              value={form.iss}
              onChange={(e) => set("iss", e.target.value)}
              placeholder="https://canvas.instructure.com"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Client ID *</span>
            <input
              required
              value={form.clientId}
              onChange={(e) => set("clientId", e.target.value)}
              placeholder="12345000000000001"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              OIDC authorization endpoint *
            </span>
            <input
              required
              value={form.authEndpoint}
              onChange={(e) => set("authEndpoint", e.target.value)}
              placeholder="https://canvas.instructure.com/api/lti/authorize_redirect"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Platform JWKS URL *</span>
            <input
              required
              value={form.jwksUrl}
              onChange={(e) => set("jwksUrl", e.target.value)}
              placeholder="https://canvas.instructure.com/api/lti/security/jwks"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-300">Deployment ID *</span>
            <input
              required
              value={form.deploymentId}
              onChange={(e) => set("deploymentId", e.target.value)}
              placeholder="847:xxxxxxxxxxxx"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>

          <div className="sm:col-span-2">
            {error && (
              <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                {error}
              </p>
            )}
            {okMsg && (
              <p className="mb-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                {okMsg}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {busy ? "Registering..." : "Register platform"}
            </button>
          </div>
        </form>

        <div className="mt-6 rounded-xl bg-slate-50 p-4 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <p className="font-semibold">Paste these into your LMS admin panel (LTI 1.3 tool config):</p>
          <ul className="mt-2 space-y-1 font-mono">
            <li>Login initiation URL: …/api/lti/tool/login</li>
            <li>Tool redirect (launch) URL: …/api/lti/tool/launch</li>
          </ul>
          <p className="mt-2">
            TechPath verifies your platform&apos;s launch tokens against the JWKS URL you register above.
          </p>
        </div>
      </section>
    </div>
  );
}
