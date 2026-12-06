// enterprise.ts — Enterprise tier: Multi-tenancy, Managed IT Support (ITSM),
// and Cybersecurity Advisory / Consulting.
//
// Self-contained data layer backed by data/enterprise.json so it never
// destabilises the main single-file store. Import friendly helpers from here
// inside server components and route handlers only (uses fs).

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { createAuditLog } from "./store";

// ---------------------------------------------------------------
// Types
// ---------------------------------------------------------------

export type OrgServiceTier = "standard" | "managed_it" | "enterprise_cyber";
export type SlaLevel = "silver" | "gold" | "platinum";
export type TicketTier = "tier0" | "tier1" | "tier2" | "tier3";
export type TicketPriority = "P1" | "P2" | "P3" | "P4";
export type TicketStatus = "new" | "open" | "pending" | "escalated" | "resolved" | "closed";
export type FindingSeverity = "critical" | "high" | "medium" | "low";
export type FindingStatus = "open" | "in_progress" | "verified_closed";

export type Organization = {
  id: string;
  name: string;
  subdomain: string;         // clientname.yourplatform.com
  serviceTier: OrgServiceTier;
  slaLevel: SlaLevel;
  advisoryHoursMonthly: number;
  advisoryHoursUsed: number;
  seats: number;
  primaryColor: string;
  logo: string;
  loginBanner: string;
  isActive: boolean;
  createdAt: string;
};

export type SupportTicket = {
  id: string;
  orgId: string;
  requesterId: string;
  requesterName: string;
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  tier: TicketTier;
  priority: TicketPriority;
  category: string;          // "access" | "endpoint" | "network" | "security" | "other"
  subject: string;
  status: TicketStatus;
  slaResponseDue: string;    // ISO
  slaResolutionDue: string;  // ISO
  firstResponseAt: string | null;
  resolvedAt: string | null;
  escalationLog: { at: string; note: string }[];
  createdAt: string;
  updatedAt: string;
};

export type TicketMessage = {
  id: string;
  ticketId: string;
  senderId: string;
  senderName: string;
  isInternalNote: boolean;   // internal notes are hidden from the client
  body: string;
  createdAt: string;
};

export type KbArticle = {
  id: string;
  orgId: string | null;      // null = global (all tenants)
  category: string;
  title: string;
  content: string;
  views: number;
  helpfulCount: number;
  createdAt: string;
};

export type SecurityFinding = {
  id: string;
  orgId: string;
  assessmentName: string;    // e.g. "Q1 2026 ISO 27001 Gap Assessment"
  title: string;
  severity: FindingSeverity;
  recommendation: string;
  assignedTo: string | null;
  dueDate: string;           // YYYY-MM-DD
  status: FindingStatus;
  evidenceFile: string;
  createdAt: string;
  closedAt: string | null;
};

export type OrgMembership = { userId: string; orgId: string; orgRole: string };

export type EnterpriseDB = {
  organizations: Organization[];
  orgMemberships: OrgMembership[];
  supportTickets: SupportTicket[];
  ticketMessages: TicketMessage[];
  kbArticles: KbArticle[];
  securityFindings: SecurityFinding[];
};

// ---------------------------------------------------------------
// Storage
// ---------------------------------------------------------------

const DATA_DIR = path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "enterprise.json");

const emptyEnterprise = (): EnterpriseDB => ({
  organizations: [],
  orgMemberships: [],
  supportTickets: [],
  ticketMessages: [],
  kbArticles: [],
  securityFindings: [],
});

function uid(): string {
  return crypto.randomUUID();
}
function nowISO(): string {
  return new Date().toISOString();
}

export function readEnterprise(): EnterpriseDB {
  try {
    if (!fs.existsSync(FILE)) {
      const fresh = emptyEnterprise();
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(FILE, JSON.stringify(fresh, null, 2));
      return fresh;
    }
    const parsed = JSON.parse(fs.readFileSync(FILE, "utf-8")) as Partial<EnterpriseDB>;
    const base = emptyEnterprise();
    return { ...base, ...parsed };
  } catch {
    return emptyEnterprise();
  }
}

function writeEnterprise(db: EnterpriseDB): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}

export function mutateEnterprise<T>(fn: (db: EnterpriseDB) => T): T {
  const db = readEnterprise();
  const result = fn(db);
  writeEnterprise(db);
  return result;
}

// ---------------------------------------------------------------
// SLA engine
// ---------------------------------------------------------------

/** Minutes for first response and resolution, per priority. */
export const SLA_TARGETS: Record<TicketPriority, { responseMin: number; resolutionMin: number; escalateAtPct: number; note: string }> = {
  P1: { responseMin: 15, resolutionMin: 240, escalateAtPct: 0, note: "Org-wide outage / suspected breach / core server down" },
  P2: { responseMin: 30, resolutionMin: 480, escalateAtPct: 50, note: "Dept/branch blocked, SSO failure, degraded critical app" },
  P3: { responseMin: 120, resolutionMin: 1440, escalateAtPct: 75, note: "Single-user issue, workstation error, non-urgent config" },
  P4: { responseMin: 480, resolutionMin: 4320, escalateAtPct: 100, note: "General inquiry, feature request, scheduled onboarding" },
};

export const PRIORITY_ORDER: TicketPriority[] = ["P1", "P2", "P3", "P4"];
export const TIER_ORDER: TicketTier[] = ["tier0", "tier1", "tier2", "tier3"];

export function computeSla(priority: TicketPriority, createdAtISO: string) {
  const t = SLA_TARGETS[priority];
  const created = new Date(createdAtISO).getTime();
  return {
    slaResponseDue: new Date(created + t.responseMin * 60_000).toISOString(),
    slaResolutionDue: new Date(created + t.resolutionMin * 60_000).toISOString(),
  };
}

export type SlaState = {
  responseRemainingMs: number | null; // null once first response sent
  resolutionRemainingMs: number;
  responseBreached: boolean;
  resolutionBreached: boolean;
  atRisk: boolean;
};

export function slaState(ticket: SupportTicket, now = Date.now()): SlaState {
  const resDue = new Date(ticket.slaResolutionDue).getTime();
  const respDue = new Date(ticket.slaResponseDue).getTime();
  const resolutionRemainingMs = resDue - now;
  const responseRemainingMs = ticket.firstResponseAt ? null : respDue - now;
  const total = resDue - new Date(ticket.createdAt).getTime();
  const atRisk = !ticket.resolvedAt && resolutionRemainingMs > 0 && resolutionRemainingMs < total * 0.25;
  return {
    responseRemainingMs,
    resolutionRemainingMs,
    responseBreached: !ticket.firstResponseAt && now > respDue,
    resolutionBreached: !ticket.resolvedAt && now > resDue,
    atRisk,
  };
}

// ---------------------------------------------------------------
// Organizations (multi-tenancy)
// ---------------------------------------------------------------

export function getOrganizations(): Organization[] {
  return readEnterprise().organizations;
}
export function getOrganizationById(id: string): Organization | undefined {
  return readEnterprise().organizations.find((o) => o.id === id);
}
export function getOrganizationBySubdomain(sub: string): Organization | undefined {
  return readEnterprise().organizations.find((o) => o.subdomain === sub);
}

/** Resolve which organization a user belongs to (explicit membership, else demo org). */
export function getUserOrgId(userId: string): string | null {
  const db = readEnterprise();
  const m = db.orgMemberships.find((x) => x.userId === userId);
  if (m) return m.orgId;
  return db.organizations[0]?.id ?? null;
}

export function setUserOrg(userId: string, orgId: string, orgRole = "member"): void {
  mutateEnterprise((db) => {
    const existing = db.orgMemberships.find((x) => x.userId === userId);
    if (existing) existing.orgId = orgId;
    else db.orgMemberships.push({ userId, orgId, orgRole });
  });
}

export function createOrganization(data: {
  name: string;
  subdomain: string;
  serviceTier?: OrgServiceTier;
  slaLevel?: SlaLevel;
  advisoryHoursMonthly?: number;
  seats?: number;
  primaryColor?: string;
  loginBanner?: string;
}): Organization {
  const org: Organization = {
    id: uid(),
    name: data.name,
    subdomain: data.subdomain,
    serviceTier: data.serviceTier || "standard",
    slaLevel: data.slaLevel || "silver",
    advisoryHoursMonthly: data.advisoryHoursMonthly ?? 0,
    advisoryHoursUsed: 0,
    seats: data.seats ?? 0,
    primaryColor: data.primaryColor || "#4f46e5",
    logo: "",
    loginBanner: data.loginBanner || "",
    isActive: true,
    createdAt: nowISO(),
  };
  mutateEnterprise((db) => { db.organizations.push(org); });
  return org;
}

export function updateOrganization(id: string, updates: Partial<Organization>): void {
  mutateEnterprise((db) => {
    const o = db.organizations.find((x) => x.id === id);
    if (o) Object.assign(o, updates);
  });
}

// ---------------------------------------------------------------
// Support Tickets (ITSM)
// ---------------------------------------------------------------

export function getTickets(filter?: {
  orgId?: string;
  requesterId?: string;
  assignedAgentId?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
}): SupportTicket[] {
  let list = readEnterprise().supportTickets;
  if (filter?.orgId) list = list.filter((t) => t.orgId === filter.orgId);
  if (filter?.requesterId) list = list.filter((t) => t.requesterId === filter.requesterId);
  if (filter?.assignedAgentId) list = list.filter((t) => t.assignedAgentId === filter.assignedAgentId);
  if (filter?.status) list = list.filter((t) => t.status === filter.status);
  if (filter?.priority) list = list.filter((t) => t.priority === filter.priority);
  return [...list].sort((a, b) => {
    const pa = PRIORITY_ORDER.indexOf(a.priority);
    const pb = PRIORITY_ORDER.indexOf(b.priority);
    if (pa !== pb) return pa - pb;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function getTicketById(id: string): SupportTicket | undefined {
  return readEnterprise().supportTickets.find((t) => t.id === id);
}

export function createTicket(data: {
  orgId: string;
  requesterId: string;
  requesterName: string;
  priority: TicketPriority;
  category?: string;
  tier?: TicketTier;
  subject: string;
  body: string;
}): SupportTicket {
  const createdAt = nowISO();
  const { slaResponseDue, slaResolutionDue } = computeSla(data.priority, createdAt);
  const ticket: SupportTicket = {
    id: uid(),
    orgId: data.orgId,
    requesterId: data.requesterId,
    requesterName: data.requesterName,
    assignedAgentId: null,
    assignedAgentName: null,
    tier: data.tier || "tier1",
    priority: data.priority,
    category: data.category || "other",
    subject: data.subject,
    status: "new",
    slaResponseDue,
    slaResolutionDue,
    firstResponseAt: null,
    resolvedAt: null,
    escalationLog: data.priority === "P1" ? [{ at: createdAt, note: "P1 auto-escalation: Lead Engineer & Account Manager alerted" }] : [],
    createdAt,
    updatedAt: createdAt,
  };
  mutateEnterprise((db) => {
    db.supportTickets.push(ticket);
    if (data.body) {
      db.ticketMessages.push({
        id: uid(), ticketId: ticket.id, senderId: data.requesterId, senderName: data.requesterName,
        isInternalNote: false, body: data.body, createdAt,
      });
    }
  });
  try {
    createAuditLog({ userId: data.requesterId, userName: data.requesterName, action: "TICKET_CREATE", entity: "support_ticket", entityId: ticket.id, details: `[${data.priority}] ${data.subject}` });
  } catch { /* audit is best-effort */ }
  return ticket;
}

export function updateTicket(id: string, updates: Partial<SupportTicket>): SupportTicket | undefined {
  let updated: SupportTicket | undefined;
  mutateEnterprise((db) => {
    const t = db.supportTickets.find((x) => x.id === id);
    if (!t) return;
    if (updates.status && (updates.status === "resolved" || updates.status === "closed")) {
      t.resolvedAt = t.resolvedAt || nowISO();
    }
    Object.assign(t, updates, { updatedAt: nowISO() });
    updated = t;
  });
  return updated;
}

export function getTicketMessages(ticketId: string, includeInternal = true): TicketMessage[] {
  return readEnterprise().ticketMessages
    .filter((m) => m.ticketId === ticketId && (includeInternal || !m.isInternalNote))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function addTicketMessage(data: {
  ticketId: string;
  senderId: string;
  senderName: string;
  body: string;
  isInternalNote?: boolean;
}): TicketMessage {
  const msg: TicketMessage = {
    id: uid(), ticketId: data.ticketId, senderId: data.senderId, senderName: data.senderName,
    isInternalNote: data.isInternalNote ?? false, body: data.body, createdAt: nowISO(),
  };
  mutateEnterprise((db) => {
    db.ticketMessages.push(msg);
    const t = db.supportTickets.find((x) => x.id === data.ticketId);
    if (t) {
      t.updatedAt = msg.createdAt;
      if (!t.firstResponseAt && data.senderId !== t.requesterId) t.firstResponseAt = msg.createdAt;
      if (t.status === "new") t.status = "open";
    }
  });
  return msg;
}

/** Escalation sweep — call on dashboard load. Escalates at-risk tickets. */
export function runEscalationSweep(): number {
  let count = 0;
  const now = Date.now();
  mutateEnterprise((db) => {
    for (const t of db.supportTickets) {
      if (t.resolvedAt || t.status === "closed") continue;
      const st = slaState(t, now);
      if (st.resolutionBreached) {
        if (t.status !== "escalated") {
          t.status = "escalated";
          t.escalationLog.push({ at: nowISO(), note: "SLA resolution breached — escalated to Tier 3 / Account Manager" });
          count++;
        }
      } else if (st.atRisk) {
        const tgt = SLA_TARGETS[t.priority];
        const already = t.escalationLog.some((e) => e.note.startsWith("Auto-escalate"));
        if (!already) {
          t.escalationLog.push({ at: nowISO(), note: `Auto-escalate at ${tgt.escalateAtPct}% SLA — notify Tier 2` });
          if (t.tier === "tier1") t.tier = "tier2";
          count++;
        }
      }
    }
  });
  return count;
}

// ---------------------------------------------------------------
// Knowledge Base (Tier 0 Self-Service)
// ---------------------------------------------------------------

export function getKbArticles(filter?: { orgId?: string; category?: string; search?: string }): KbArticle[] {
  let list = readEnterprise().kbArticles;
  if (filter?.orgId) list = list.filter((a) => a.orgId === null || a.orgId === filter.orgId);
  if (filter?.category) list = list.filter((a) => a.category === filter.category);
  if (filter?.search) {
    const q = filter.search.toLowerCase();
    list = list.filter((a) => a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q));
  }
  return [...list].sort((a, b) => b.views - a.views);
}

export function getKbArticleById(id: string): KbArticle | undefined {
  return readEnterprise().kbArticles.find((a) => a.id === id);
}

export function createKbArticle(data: { orgId?: string | null; category: string; title: string; content: string }): KbArticle {
  const article: KbArticle = {
    id: uid(), orgId: data.orgId ?? null, category: data.category, title: data.title,
    content: data.content, views: 0, helpfulCount: 0, createdAt: nowISO(),
  };
  mutateEnterprise((db) => { db.kbArticles.push(article); });
  return article;
}

export function incrementKbView(id: string): void {
  mutateEnterprise((db) => {
    const a = db.kbArticles.find((x) => x.id === id);
    if (a) a.views++;
  });
}

export function markKbHelpful(id: string): void {
  mutateEnterprise((db) => {
    const a = db.kbArticles.find((x) => x.id === id);
    if (a) a.helpfulCount++;
  });
}

// ---------------------------------------------------------------
// Security Findings (Remediation Tracker / Advisory Vault)
// ---------------------------------------------------------------

export function getFindings(filter?: { orgId?: string; status?: FindingStatus; severity?: FindingSeverity }): SecurityFinding[] {
  let list = readEnterprise().securityFindings;
  if (filter?.orgId) list = list.filter((f) => f.orgId === filter.orgId);
  if (filter?.status) list = list.filter((f) => f.status === filter.status);
  if (filter?.severity) list = list.filter((f) => f.severity === filter.severity);
  const sevOrder: FindingSeverity[] = ["critical", "high", "medium", "low"];
  return [...list].sort((a, b) => sevOrder.indexOf(a.severity) - sevOrder.indexOf(b.severity));
}

export function createFinding(data: {
  orgId: string;
  assessmentName: string;
  title: string;
  severity: FindingSeverity;
  recommendation: string;
  assignedTo?: string | null;
  dueDate?: string;
  evidenceFile?: string;
}): SecurityFinding {
  const f: SecurityFinding = {
    id: uid(),
    orgId: data.orgId,
    assessmentName: data.assessmentName,
    title: data.title,
    severity: data.severity,
    recommendation: data.recommendation,
    assignedTo: data.assignedTo ?? null,
    dueDate: data.dueDate || new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
    status: "open",
    evidenceFile: data.evidenceFile || "",
    createdAt: nowISO(),
    closedAt: null,
  };
  mutateEnterprise((db) => { db.securityFindings.push(f); });
  return f;
}

export function updateFinding(id: string, updates: Partial<SecurityFinding>): void {
  mutateEnterprise((db) => {
    const f = db.securityFindings.find((x) => x.id === id);
    if (!f) return;
    if (updates.status === "verified_closed") f.closedAt = nowISO();
    Object.assign(f, updates);
  });
}

/** Security Posture Score (0–100). Weighted by open-finding severity. */
export function computePostureScore(orgId: string): { score: number; open: number; total: number; bySeverity: Record<FindingSeverity, number> } {
  const findings = getFindings({ orgId });
  const bySeverity: Record<FindingSeverity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
  let penalty = 0;
  let open = 0;
  for (const f of findings) {
    if (f.status !== "verified_closed") {
      open++;
      bySeverity[f.severity]++;
      penalty += { critical: 25, high: 12, medium: 5, low: 2 }[f.severity];
    }
  }
  const score = Math.max(0, 100 - penalty);
  return { score, open, total: findings.length, bySeverity };
}

// ---------------------------------------------------------------
// Seed — idempotent, called from autoseed()
// ---------------------------------------------------------------

export function ensureEnterpriseSeed(): void {
  const db = readEnterprise();
  let changed = false;

  if (db.organizations.length === 0) {
    db.organizations.push({
      id: uid(),
      name: "Horizon Bank (Demo)",
      subdomain: "horizon",
      serviceTier: "enterprise_cyber",
      slaLevel: "platinum",
      advisoryHoursMonthly: 20,
      advisoryHoursUsed: 6,
      seats: 1200,
      primaryColor: "#0f766e",
      logo: "",
      loginBanner: "Horizon Bank — Secure Learning Portal",
      isActive: true,
      createdAt: nowISO(),
    });
    changed = true;
  }

  if (db.kbArticles.length === 0) {
    const seedArticles: { category: string; title: string; content: string }[] = [
      { category: "Access & Accounts", title: "How to reset your password & unlock your account", content: "## Self-service password reset\n\n1. Go to the login page and click **Forgot password**.\n2. Answer your security question or use the emailed reset link.\n3. Choose a new password of at least 12 characters with MFA enabled.\n\n## Account lockout\nAccounts lock after 5 failed attempts and auto-unlock after 15 minutes. If you are still locked, raise a **Tier 1** ticket with your username and the exact error." },
      { category: "MFA & SSO", title: "Setting up Multi-Factor Authentication (MFA)", content: "## Why MFA\nMFA blocks over 99% of automated account-takeover attacks.\n\n## Setup\n1. Install an authenticator app (Microsoft Authenticator, Google Authenticator).\n2. Scan the QR code from **Settings → Security**.\n3. Save your backup codes in a password manager.\n\n## SSO users\nIf your organization uses Microsoft Entra ID / Okta, you will be prompted automatically — no separate LMS password needed." },
      { category: "Networking", title: "Cannot connect to VPN — troubleshooting", content: "## Quick checks\n1. Confirm your internet connection works.\n2. Ensure the VPN client is up to date.\n3. Check that your account is not locked.\n\n## Common errors\n- **Authentication failed** — your password may have changed; re-login.\n- **Timeout** — corporate firewall may be blocking the port; raise a **Tier 2** ticket.\n\n> Tier 2 handles VPN/firewall rule changes." },
      { category: "Security", title: "I think I received a phishing email — what now?", content: "## Do\n1. **Do not** click links or open attachments.\n2. Report it using the **Report Phishing** button (or forward to security@).\n3. If you already clicked, disconnect from the network and call the helpdesk **immediately**.\n\n## Don't\n- Don't reply to the sender.\n- Don't forward it to colleagues.\n\nSuspected compromise is a **P1** incident." },
      { category: "LMS", title: "How to enroll in a mandatory compliance course", content: "## Enrolling\n1. Open **Courses** and filter by your department track.\n2. Click **Enroll**; mandatory modules are pinned to your Dashboard.\n3. Complete all lessons and pass the final exam (70%).\n4. Your certificate is issued automatically and appears under **Certificates**." },
    ];
    for (const a of seedArticles) {
      db.kbArticles.push({ id: uid(), orgId: null, category: a.category, title: a.title, content: a.content, views: 0, helpfulCount: 0, createdAt: nowISO() });
    }
    changed = true;
  }

  if (db.securityFindings.length === 0 && db.organizations[0]) {
    const orgId = db.organizations[0].id;
    const seed: { assessmentName: string; title: string; severity: FindingSeverity; recommendation: string; status: FindingStatus; dueInDays: number }[] = [
      { assessmentName: "Q1 2026 ISO 27001 Gap Assessment", title: "No centralised privileged-access review process", severity: "high", recommendation: "Implement quarterly privileged account reviews with documented approver sign-off.", status: "in_progress", dueInDays: 21 },
      { assessmentName: "Q1 2026 ISO 27001 Gap Assessment", title: "Backups not tested for restore in last 12 months", severity: "critical", recommendation: "Perform a documented restore test and store the evidence with the DR plan.", status: "open", dueInDays: 10 },
      { assessmentName: "External VAPT — Web Banking", title: "Reflected XSS in loan-calculator search parameter", severity: "medium", recommendation: "Encode output and deploy a strict Content-Security-Policy.", status: "verified_closed", dueInDays: -5 },
      { assessmentName: "External VAPT — Web Banking", title: "Verbose error pages reveal framework versions", severity: "low", recommendation: "Return generic error pages and log details server-side.", status: "open", dueInDays: 30 },
      { assessmentName: "NIST CSF Maturity Review", title: "No formal incident-response tabletop exercise this year", severity: "high", recommendation: "Schedule a ransomware tabletop exercise with executive participation.", status: "open", dueInDays: 14 },
    ];
    for (const s of seed) {
      db.securityFindings.push({
        id: uid(), orgId, assessmentName: s.assessmentName, title: s.title, severity: s.severity,
        recommendation: s.recommendation, assignedTo: null,
        dueDate: new Date(Date.now() + s.dueInDays * 86400_000).toISOString().slice(0, 10),
        status: s.status, evidenceFile: s.status === "verified_closed" ? "restore-test-report.pdf" : "",
        createdAt: nowISO(), closedAt: s.status === "verified_closed" ? nowISO() : null,
      });
    }
    changed = true;
  }

  if (changed) {
    writeEnterprise(db);
    console.log("[enterprise] Seeded organizations/KB/findings");
  }
}
