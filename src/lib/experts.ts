// experts.ts — Verified Expert program data layer.
//
// Self-contained data layer backed by data/experts.json so it never
// destabilises the main single-file store. Import from server components
// and route handlers only (uses fs).

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { createAuditLog, readDB as readMainDB } from "./store";

// ---------------------------------------------------------------
// Types
// ---------------------------------------------------------------

export type ExpertStatus = "pending" | "verified" | "rejected";

export type ExpertApplication = {
  id: string;
  userId: string;
  title: string;              // professional headline, e.g. "Senior SOC Analyst"
  summary: string;            // markdown: experience, certifications, links
  yearsExperience: number;
  links: {
    linkedin?: string;
    github?: string;
    website?: string;
  };
  status: ExpertStatus;
  appliedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;  // admin user id
  reviewNote: string | null;  // approval note or rejection reason
};

export type ExpertsDB = {
  applications: ExpertApplication[];
};

// ---------------------------------------------------------------
// Storage
// ---------------------------------------------------------------

const DATA_DIR = path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "experts.json");

const emptyDB = (): ExpertsDB => ({ applications: [] });

function uid(): string {
  return crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function nowISO(): string {
  return new Date().toISOString();
}

function readDB(): ExpertsDB {
  try {
    const raw = fs.readFileSync(FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<ExpertsDB>;
    return { applications: Array.isArray(parsed.applications) ? parsed.applications : [] };
  } catch {
    return emptyDB();
  }
}

function writeDB(db: ExpertsDB): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}

// ---------------------------------------------------------------
// Functions
// ---------------------------------------------------------------

export function applyForExpert(data: {
  userId: string;
  title: string;
  summary: string;
  yearsExperience: number;
  links?: ExpertApplication["links"];
}): { ok: true; application: ExpertApplication } | { ok: false; error: string } {
  const db = readDB();

  const existing = db.applications.find((a) => a.userId === data.userId);
  if (existing) {
    if (existing.status === "verified") return { ok: false, error: "You are already a Verified Expert." };
    if (existing.status === "pending") return { ok: false, error: "Your application is already under review." };
  }

  if (!data.title || !data.summary) return { ok: false, error: "Title and summary are required." };

  // Re-application after rejection: reuse the record so getExpertApplicationByUserId stays correct
  if (existing && existing.status === "rejected") {
    existing.title = data.title.slice(0, 120);
    existing.summary = data.summary.slice(0, 4000);
    existing.yearsExperience = Math.max(0, Math.min(50, Number(data.yearsExperience) || 0));
    existing.links = data.links || {};
    existing.status = "pending";
    existing.appliedAt = nowISO();
    existing.reviewedAt = null;
    existing.reviewedBy = null;
    existing.reviewNote = null;
    writeDB(db);
    return { ok: true, application: existing };
  }

  const application: ExpertApplication = {
    id: uid(),
    userId: data.userId,
    title: data.title.slice(0, 120),
    summary: data.summary.slice(0, 4000),
    yearsExperience: Math.max(0, Math.min(50, Number(data.yearsExperience) || 0)),
    links: data.links || {},
    status: "pending",
    appliedAt: nowISO(),
    reviewedAt: null,
    reviewedBy: null,
    reviewNote: null,
  };

  db.applications.push(application);
  writeDB(db);
  return { ok: true, application };
}

export function getExpertApplicationByUserId(userId: string): ExpertApplication | undefined {
  return readDB().applications.find((a) => a.userId === userId);
}

export function getExpertApplicationById(id: string): ExpertApplication | undefined {
  return readDB().applications.find((a) => a.id === id);
}

export function listExpertApplications(status?: ExpertStatus): ExpertApplication[] {
  const db = readDB();
  return status ? db.applications.filter((a) => a.status === status) : db.applications;
}

export function reviewExpertApplication(
  applicationId: string,
  adminUserId: string,
  decision: "verified" | "rejected",
  note?: string
): { ok: true; application: ExpertApplication } | { ok: false; error: string } {
  const db = readDB();
  const app = db.applications.find((a) => a.id === applicationId);
  if (!app) return { ok: false, error: "Application not found." };
  if (app.status !== "pending") return { ok: false, error: `Application already ${app.status}.` };

  app.status = decision;
  app.reviewedAt = nowISO();
  app.reviewedBy = adminUserId;
  app.reviewNote = note || null;
  writeDB(db);

  const adminName = readMainDB().users.find((u) => u.id === adminUserId)?.name || "admin";
  createAuditLog({
    userId: adminUserId,
    userName: adminName,
    action: decision === "verified" ? "EXPERT_VERIFIED" : "EXPERT_REJECTED",
    entity: "expert_application",
    entityId: applicationId,
    details: `Expert application ${decision}${note ? ` — ${note}` : ""}`,
  });

  return { ok: true, application: app };
}

export function isVerifiedExpert(userId: string): boolean {
  const app = readDB().applications.find((a) => a.userId === userId);
  return !!app && app.status === "verified";
}

export function getVerifiedExpertProfile(userId: string): ExpertApplication | undefined {
  const app = readDB().applications.find((a) => a.userId === userId);
  return app && app.status === "verified" ? app : undefined;
}

export function getVerifiedExperts(): ExpertApplication[] {
  return readDB().applications.filter((a) => a.status === "verified");
}

/** Count of pending applications (for admin badges). */
export function countPendingExpertApplications(): number {
  return readDB().applications.filter((a) => a.status === "pending").length;
}
