// compliance.ts — Compliance evidence pack for enterprise clients.
//
// Aggregates training records, certificate validity, program compliance,
// security findings, and support SLA data into an auditor-ready report.
// Maps to ISO 27001 A.6.3 (security awareness training), PCI-DSS, and
// NICE workforce framework references.

import { readDB, getCompletionPercent } from "./store";
import {
  getOrganizations,
  getOrganizationById,
  getTickets,
  getFindings,
  computePostureScore,
  readEnterprise,
} from "./enterprise";
import { PdfDoc, COLORS } from "./pdfReport";

// ---------------------------------------------------------------
// Types
// ---------------------------------------------------------------

export type MemberTrainingRecord = {
  name: string;
  email: string;
  role: string;
  lastLoginAt: string | null;
  enrollments: number;
  coursesCompleted: number;
  avgProgressPct: number;
  certificates: {
    code: string;
    courseTitle: string;
    issuedAt: string;
    expiresAt: string | null;
    validity: "valid" | "expiring" | "expired";
  }[];
};

export type OrgComplianceReport = {
  organization: {
    id: string;
    name: string;
    serviceTier: string;
    slaLevel: string;
    seats: number;
    createdAt: string;
  };
  members: MemberTrainingRecord[];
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
  findings: {
    title: string;
    severity: string;
    status: string;
    assessmentName: string;
    dueDate: string;
  }[];
  tickets: {
    subject: string;
    priority: string;
    status: string;
    slaResolutionDue: string;
    createdAt: string;
  }[];
  frameworks: {
    framework: string;
    control: string;
    title: string;
    evidence: string;
    status: "compliant" | "partial" | "attention";
  }[];
};

// ---------------------------------------------------------------
// Report builder
// ---------------------------------------------------------------

const EXPIRY_WINDOW_DAYS = 30;

function certValidity(expiresAt: string | null): "valid" | "expiring" | "expired" {
  if (!expiresAt) return "valid";
  const now = Date.now();
  const expiry = new Date(expiresAt).getTime();
  if (expiry < now) return "expired";
  if (expiry - now < EXPIRY_WINDOW_DAYS * 24 * 60 * 60 * 1000) return "expiring";
  return "valid";
}

export function getOrgComplianceReport(orgId: string): OrgComplianceReport | null {
  const org = getOrganizationById(orgId);
  if (!org) return null;

  const db = readDB();

  // Members: users linked to this org via orgMemberships (or legacy user.orgId)
  const memberLinks = readEnterprise().orgMemberships.filter((m) => m.orgId === orgId);
  const memberIds = new Set(memberLinks.map((m) => m.userId));
  const members = db.users.filter((u) => memberIds.has(u.id) || u.orgId === orgId);

  const memberRecords: MemberTrainingRecord[] = members.map((u) => {
    const userEnrollments = db.enrollments.filter((e) => e.userId === u.id);
    const userProgress = userEnrollments.map((e) => getCompletionPercent(u.id, e.courseId));
    const userCerts = db.certificates.filter((c) => c.userId === u.id);

    return {
      name: u.name,
      email: u.email,
      role: u.role,
      lastLoginAt: u.lastLoginAt || null,
      enrollments: userEnrollments.length,
      coursesCompleted: userEnrollments.filter((e) => e.completed).length,
      avgProgressPct: userProgress.length > 0 ? Math.round(userProgress.reduce((s, p) => s + p, 0) / userProgress.length) : 0,
      certificates: userCerts.map((c) => {
        const course = db.courses.find((x) => x.id === c.courseId);
        return {
          code: c.code,
          courseTitle: course?.title || "Course",
          issuedAt: c.issuedAt,
          expiresAt: c.expiresAt,
          validity: certValidity(c.expiresAt),
        };
      }),
    };
  });

  // Security findings & posture
  const findings = getFindings({ orgId });
  const posture = computePostureScore(orgId);

  // Tickets & SLA
  const tickets = getTickets({ orgId });
  const now = Date.now();
  const slaBreaches = tickets.filter((t) => {
    const due = new Date(t.slaResolutionDue).getTime();
    return t.status !== "resolved" && t.status !== "closed" && due < now;
  }).length;

  const allCerts = memberRecords.flatMap((m) => m.certificates);
  const kpis = {
    totalMembers: members.length,
    coursesCompleted: memberRecords.reduce((s, m) => s + m.coursesCompleted, 0),
    certificatesValid: allCerts.filter((c) => c.validity === "valid").length,
    certificatesExpiring: allCerts.filter((c) => c.validity === "expiring").length,
    certificatesExpired: allCerts.filter((c) => c.validity === "expired").length,
    avgProgressPct:
      memberRecords.length > 0
        ? Math.round(memberRecords.reduce((s, m) => s + m.avgProgressPct, 0) / memberRecords.length)
        : 0,
    openFindings: findings.filter((f) => f.status === "open").length,
    postureScore: posture.score,
    openTickets: tickets.filter((t) => t.status !== "resolved" && t.status !== "closed").length,
    slaBreaches,
  };

  // Framework mapping
  const frameworks: OrgComplianceReport["frameworks"] = [
    {
      framework: "ISO 27001",
      control: "A.6.3",
      title: "Information security awareness, education, and training",
      evidence: `${kpis.coursesCompleted} completed courses, ${allCerts.length} certificates issued`,
      status: kpis.coursesCompleted > 0 ? "compliant" : "partial",
    },
    {
      framework: "ISO 27001",
      control: "A.5.24",
      title: "Information security incident management planning and preparation",
      evidence: `${tickets.length} support tickets, ${slaBreaches} SLA breaches`,
      status: slaBreaches === 0 ? "compliant" : "attention",
    },
    {
      framework: "ISO 27001",
      control: "A.8.8",
      title: "Management of technical vulnerabilities",
      evidence: `${findings.length} findings tracked, posture ${posture.score}/100, ${posture.open} open`,
      status: posture.score >= 70 ? "compliant" : posture.score >= 40 ? "partial" : "attention",
    },
    {
      framework: "PCI-DSS",
      control: "6.4.3 / 12.6",
      title: "Secure development training & security awareness program",
      evidence: `${allCerts.filter((c) => c.validity === "valid").length} valid certificates`,
      status: kpis.certificatesValid > 0 ? "compliant" : "partial",
    },
    {
      framework: "NIST CSF",
      control: "PR.AT",
      title: "Awareness and training",
      evidence: `${kpis.totalMembers} staff tracked, avg progress ${kpis.avgProgressPct}%`,
      status: kpis.avgProgressPct >= 60 ? "compliant" : kpis.avgProgressPct > 0 ? "partial" : "attention",
    },
  ];

  return {
    organization: {
      id: org.id,
      name: org.name,
      serviceTier: org.serviceTier,
      slaLevel: org.slaLevel,
      seats: org.seats,
      createdAt: org.createdAt,
    },
    members: memberRecords,
    kpis,
    findings: findings.map((f) => ({
      title: f.title,
      severity: f.severity,
      status: f.status,
      assessmentName: f.assessmentName,
      dueDate: f.dueDate,
    })),
    tickets: tickets.slice(0, 50).map((t) => ({
      subject: t.subject,
      priority: t.priority,
      status: t.status,
      slaResolutionDue: t.slaResolutionDue,
      createdAt: t.createdAt,
    })),
    frameworks,
  };
}

export function getAllOrgComplianceReports(): (OrgComplianceReport & { orgId: string })[] {
  return getOrganizations().map((org) => {
    const report = getOrgComplianceReport(org.id)!;
    return { ...report, orgId: org.id };
  });
}

// ---------------------------------------------------------------
// CSV export
// ---------------------------------------------------------------

function csvEscape(value: unknown): string {
  const s = String(value ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function complianceMembersCsv(report: OrgComplianceReport): string {
  const rows = [
    ["Name", "Email", "Role", "Enrollments", "Courses Completed", "Avg Progress %", "Certificates", "Last Login"].join(","),
    ...report.members.map((m) =>
      [
        m.name,
        m.email,
        m.role,
        m.enrollments,
        m.coursesCompleted,
        m.avgProgressPct,
        m.certificates.length,
        m.lastLoginAt ? new Date(m.lastLoginAt).toISOString() : "never",
      ].map(csvEscape).join(",")
    ),
  ];
  return rows.join("\n");
}

export function complianceCertificatesCsv(report: OrgComplianceReport): string {
  const rows = [
    ["Member", "Certificate Code", "Course", "Issued At", "Expires At", "Validity"].join(","),
    ...report.members.flatMap((m) =>
      m.certificates.map((c) =>
        [
          m.name,
          c.code,
          c.courseTitle,
          new Date(c.issuedAt).toISOString(),
          c.expiresAt || "never",
          c.validity,
        ].map(csvEscape).join(",")
      )
    ),
  ];
  return rows.join("\n");
}

export function complianceFindingsCsv(report: OrgComplianceReport): string {
  const rows = [
    ["Assessment", "Finding", "Severity", "Status", "Due Date"].join(","),
    ...report.findings.map((f) =>
      [f.assessmentName, f.title, f.severity, f.status, f.dueDate].map(csvEscape).join(",")
    ),
  ];
  return rows.join("\n");
}

// ---------------------------------------------------------------
// PDF export — evidence pack as a shareable, branded PDF
// ---------------------------------------------------------------

export function exportCompliancePdf(
  report: OrgComplianceReport,
  opts: { generatedBy?: string } = {}
): Uint8Array {
  const org = report.organization;
  const generatedAt = new Date();
  const dateStr = generatedAt.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const doc = new PdfDoc({
    headerTitle: `${org.name} - Compliance Evidence Pack`,
    footerNote: `Generated ${dateStr} - Confidential`,
  });

  // ---- Cover ----
  doc.title("Compliance Evidence Pack", { size: 22 });
  doc.paragraph(
    `This pack consolidates training records, certificate validity, security findings, ` +
      `and SLA performance for ${org.name} into a single auditor-ready document. ` +
      `It maps completed training to ISO 27001, PCI-DSS, and NIST CSF controls.`
  );
  doc.gap(6);
  doc.kv("Organization", org.name);
  doc.kv("Service tier", org.serviceTier);
  doc.kv("SLA level", org.slaLevel);
  doc.kv("Seats", String(org.seats));
  doc.kv("Report date", dateStr);
  doc.gap(10);

  // ---- KPI cards ----
  doc.heading("Key metrics");
  doc.stats([
    { label: "Members tracked", value: String(report.kpis.totalMembers) },
    { label: "Courses completed", value: String(report.kpis.coursesCompleted), tone: "green" },
    { label: "Certificates valid", value: String(report.kpis.certificatesValid), tone: "green" },
    { label: "Expiring (30d)", value: String(report.kpis.certificatesExpiring), tone: "amber" },
  ]);
  doc.stats([
    { label: "Posture score", value: `${report.kpis.postureScore}/100`, tone: report.kpis.postureScore >= 70 ? "green" : "amber" },
    { label: "Open findings", value: String(report.kpis.openFindings), tone: report.kpis.openFindings === 0 ? "green" : "red" },
    { label: "Open tickets", value: String(report.kpis.openTickets) },
    { label: "SLA breaches", value: String(report.kpis.slaBreaches), tone: report.kpis.slaBreaches === 0 ? "green" : "red" },
  ]);

  // ---- Framework mapping ----
  doc.heading("Framework mapping");
  doc.table({
    columns: [
      { header: "Framework", width: 90 },
      { header: "Control", width: 70 },
      { header: "Title", width: 230 },
      { header: "Status", width: 100, pillKey: (row) => {
        if (row.Status === "COMPLIANT") return "green";
        if (row.Status === "PARTIAL") return "amber";
        return "red";
      } },
    ],
    rows: report.frameworks.map((f) => ({
      Framework: f.framework,
      Control: f.control,
      Title: f.title,
      Status: f.status.toUpperCase(),
    })),
  });

  // ---- Training matrix ----
  doc.heading("Training matrix");
  doc.table({
    columns: [
      { header: "Name", width: 140 },
      { header: "Role", width: 90 },
      { header: "Enr", width: 45, align: "right" },
      { header: "Done", width: 45, align: "right" },
      { header: "Prog %", width: 55, align: "right" },
      { header: "Certs", width: 45, align: "right" },
      { header: "Last login", width: 110 },
    ],
    rows: report.members.map((m) => ({
      Name: m.name,
      Role: m.role,
      Enr: String(m.enrollments),
      Done: String(m.coursesCompleted),
      "Prog %": String(m.avgProgressPct),
      Certs: String(m.certificates.length),
      "Last login": m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleDateString("en-GB") : "never",
    })),
  });

  // ---- Certificates ----
  doc.heading("Certificates");
  doc.table({
    columns: [
      { header: "Member", width: 130 },
      { header: "Code", width: 90 },
      { header: "Course", width: 160 },
      { header: "Issued", width: 70 },
      { header: "Expires", width: 70 },
      { header: "Validity", width: 70, pillKey: (row) => {
        if (row.Validity === "valid") return "green";
        if (row.Validity === "expiring") return "amber";
        return "red";
      } },
    ],
    rows: report.members.flatMap((m) =>
      m.certificates.map((c) => ({
        Member: m.name,
        Code: c.code,
        Course: c.courseTitle,
        Issued: new Date(c.issuedAt).toLocaleDateString("en-GB"),
        Expires: c.expiresAt ? new Date(c.expiresAt).toLocaleDateString("en-GB") : "never",
        Validity: c.validity,
      }))
    ),
  });

  // ---- Findings ----
  doc.heading("Security findings");
  doc.table({
    columns: [
      { header: "Assessment", width: 120, wrap: true },
      { header: "Finding", width: 190, wrap: true },
      { header: "Severity", width: 70, pillKey: (row) => {
        if (row.Severity === "critical" || row.Severity === "high") return "red";
        if (row.Severity === "medium") return "amber";
        return "gray";
      } },
      { header: "Status", width: 70 },
      { header: "Due", width: 70 },
    ],
    rows: report.findings.map((f) => ({
      Assessment: f.assessmentName,
      Finding: f.title,
      Severity: f.severity,
      Status: f.status,
      Due: f.dueDate ? new Date(f.dueDate).toLocaleDateString("en-GB") : "-",
    })),
  });

  // ---- Sign-off ----
  doc.signoff(opts.generatedBy || "TechPath Academy Compliance Engine");

  return doc.build();
}
