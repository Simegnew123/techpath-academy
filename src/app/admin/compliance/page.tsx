"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Org = { id: string; name: string; serviceTier: string; seats: number };

type Report = {
  organization: { id: string; name: string; serviceTier: string; slaLevel: string; seats: number; createdAt: string };
  members: {
    name: string;
    email: string;
    role: string;
    lastLoginAt: string | null;
    enrollments: number;
    coursesCompleted: number;
    avgProgressPct: number;
    certificates: { code: string; courseTitle: string; issuedAt: string; expiresAt: string | null; validity: string }[];
  }[];
  kpis: {
    totalMembers: number;
    coursesCompleted: number;
    certificatesValid: number;
    certificatesExpiring: number;
    certificatesExpired: number;
    avgProgressPct: number;
    openFindings: number;
    postureScore: number;
    openTickets: number;
    slaBreaches: number;
  };
  findings: { title: string; severity: string; status: string; assessmentName: string; dueDate: string }[];
  tickets: { subject: string; priority: string; status: string; slaResolutionDue: string; createdAt: string }[];
  frameworks: { framework: string; control: string; title: string; evidence: string; status: string }[];
};

export default function AdminCompliancePage() {
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/organizations");
        const data = await res.json();
        setOrgs(data.organizations || []);
        if (data.organizations?.length > 0) setSelected(data.organizations[0].id);
      } catch {
        setError("Could not load organizations.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const loadReport = useCallback(async (orgId: string) => {
    setReportLoading(true);
    try {
      const res = await fetch(`/api/admin/compliance?orgId=${orgId}`);
      const data = await res.json();
      setReport(res.ok ? data.report : null);
      if (!res.ok) setError(data.error || "Could not load report.");
    } catch {
      setError("Could not load report.");
    } finally {
      setReportLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selected) loadReport(selected);
  }, [selected, loadReport]);

  const statusColor = (s: string) =>
    s === "compliant"
      ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
      : s === "partial"
        ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
        : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link href="/admin" className="text-sm text-slate-500 hover:text-indigo-600 dark:text-slate-400">← Admin</Link>
      <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">📋 Compliance Evidence Pack</h1>
      <p className="mt-1 text-slate-500 dark:text-slate-400">
        Auditor-ready training records, certificate validity, and security posture — mapped to ISO 27001, PCI-DSS, and NIST CSF.
      </p>

      {loading && <p className="mt-8 text-slate-400">Loading…</p>}
      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950 dark:text-red-300">{error}</p>}

      {/* Org selector + downloads */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        >
          {orgs.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>
        {selected && (
          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/admin/compliance?orgId=${selected}&format=pdf`}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              📄 Download evidence pack (PDF)
            </a>
            <a
              href={`/api/admin/compliance?orgId=${selected}&format=csv&section=members`}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-600 dark:text-slate-300"
            >
              ⬇ Training matrix CSV
            </a>
            <a
              href={`/api/admin/compliance?orgId=${selected}&format=csv&section=certificates`}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-600 dark:text-slate-300"
            >
              ⬇ Certificates CSV
            </a>
            <a
              href={`/api/admin/compliance?orgId=${selected}&format=csv&section=findings`}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-600 dark:text-slate-300"
            >
              ⬇ Findings CSV
            </a>
          </div>
        )}
      </div>

      {reportLoading && <p className="mt-8 text-slate-400">Building report…</p>}

      {report && !reportLoading && (
        <>
          {/* Org header */}
          <div className="mt-8 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-700 p-6 text-white">
            <h2 className="text-xl font-bold">{report.organization.name}</h2>
            <p className="mt-1 text-sm text-white/80">
              {report.organization.serviceTier} tier · SLA {report.organization.slaLevel} · {report.organization.seats} seats · client since{" "}
              {new Date(report.organization.createdAt).toLocaleDateString()}
            </p>
          </div>

          {/* KPI cards */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Staff tracked", value: report.kpis.totalMembers, sub: "members in training matrix" },
              { label: "Avg progress", value: `${report.kpis.avgProgressPct}%`, sub: "across all enrollments" },
              { label: "Security posture", value: `${report.kpis.postureScore}/100`, sub: `${report.kpis.openFindings} open findings` },
              { label: "SLA breaches", value: report.kpis.slaBreaches, sub: `${report.kpis.openTickets} open tickets` },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{kpi.label}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">{kpi.value}</p>
                <p className="text-xs text-slate-400">{kpi.sub}</p>
              </div>
            ))}
          </div>

          {/* Framework mapping */}
          <h2 className="mt-10 font-bold text-slate-900 dark:text-slate-100">Framework mapping</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-[640px] w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400 dark:border-slate-700">
                  <th className="py-2 pr-4">Framework</th>
                  <th className="py-2 pr-4">Control</th>
                  <th className="py-2 pr-4">Requirement</th>
                  <th className="py-2 pr-4">Evidence</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {report.frameworks.map((f) => (
                  <tr key={`${f.framework}-${f.control}`} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2.5 pr-4 font-medium text-slate-700 dark:text-slate-200">{f.framework}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-500 dark:text-slate-400">{f.control}</td>
                    <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">{f.title}</td>
                    <td className="py-2.5 pr-4 text-xs text-slate-400">{f.evidence}</td>
                    <td className="py-2.5">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusColor(f.status)}`}>{f.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Training matrix */}
          <h2 className="mt-10 font-bold text-slate-900 dark:text-slate-100">Training matrix</h2>
          {report.members.length === 0 && (
            <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-6 text-sm text-slate-400 dark:border-slate-700">
              No staff linked to this organization yet — add members from the Enterprise Tenants page.
            </p>
          )}
          {report.members.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="min-w-[640px] w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400 dark:border-slate-700">
                    <th className="py-2 pr-4">Member</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2 pr-4">Enrolled</th>
                    <th className="py-2 pr-4">Completed</th>
                    <th className="py-2 pr-4">Avg progress</th>
                    <th className="py-2 pr-4">Certificates</th>
                    <th className="py-2">Last login</th>
                  </tr>
                </thead>
                <tbody>
                  {report.members.map((m) => (
                    <tr key={m.email} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-2.5 pr-4 font-medium text-slate-700 dark:text-slate-200">{m.name}<span className="block text-xs text-slate-400">{m.email}</span></td>
                      <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">{m.role}</td>
                      <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">{m.enrollments}</td>
                      <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">{m.coursesCompleted}</td>
                      <td className="py-2.5 pr-4">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                          <div className="h-full rounded-full bg-indigo-500" style={{ width: `${m.avgProgressPct}%` }} />
                        </div>
                        <span className="text-xs text-slate-400">{m.avgProgressPct}%</span>
                      </td>
                      <td className="py-2.5 pr-4 text-xs">
                        {m.certificates.length === 0 && <span className="text-slate-400">—</span>}
                        {m.certificates.map((c) => (
                          <span key={c.code} className={`mr-1 inline-block rounded px-1.5 py-0.5 ${c.validity === "valid" ? "bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400" : c.validity === "expiring" ? "bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400" : "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400"}`}>
                            {c.code}
                          </span>
                        ))}
                      </td>
                      <td className="py-2.5 text-xs text-slate-400">{m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleDateString() : "never"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Findings */}
          {report.findings.length > 0 && (
            <>
              <h2 className="mt-10 font-bold text-slate-900 dark:text-slate-100">Security findings ({report.findings.length})</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {report.findings.map((f, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
                    <div className="flex items-center justify-between">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase ${
                        f.severity === "critical" ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                          : f.severity === "high" ? "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                      }`}>{f.severity}</span>
                      <span className="text-xs text-slate-400">{f.status}</span>
                    </div>
                    <p className="mt-2 font-semibold text-slate-800 dark:text-slate-100">{f.title}</p>
                    <p className="text-xs text-slate-400">{f.assessmentName} · due {f.dueDate}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
