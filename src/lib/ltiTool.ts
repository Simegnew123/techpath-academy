// ltiTool.ts — LTI 1.3 tool (receiver) registry + helpers.
// TechPath acts as an LTI Tool: Canvas/Moodle launch TechPath courses
// via OIDC third-party login + signed id_token launches (RS256).
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { readDB, writeDB, uid, nowISO } from "@/lib/store";
import { hashPassword } from "@/lib/auth";
import type { User } from "@/lib/store";

export type LtiPlatform = {
  id: string;
  name: string;             // e.g. "Addis Ababa University Canvas"
  iss: string;              // platform issuer identifier
  clientId: string;         // client_id registered on the platform
  authEndpoint: string;     // platform OIDC authorization endpoint
  jwksUrl: string;          // platform JWKS endpoint
  deploymentId: string;     // LTI deployment id
  courseId: string;         // our course launched by this deployment
  createdAt: string;
  isActive: boolean;
};

const FILE = path.join(process.cwd(), "data", "lti-platforms.json");

function readAll(): LtiPlatform[] {
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, "utf8")) as { platforms?: LtiPlatform[] };
    return Array.isArray(raw.platforms) ? raw.platforms : [];
  } catch {
    return [];
  }
}

function writeAll(list: LtiPlatform[]): void {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ platforms: list }, null, 2));
}

export function listLtiPlatforms(): LtiPlatform[] {
  return readAll();
}

export function getLtiPlatform(id: string): LtiPlatform | undefined {
  return readAll().find((p) => p.id === id);
}

export function findLtiPlatformByIssuer(iss: string, clientId: string): LtiPlatform | undefined {
  return readAll().find((p) => p.iss === iss && p.clientId === clientId && p.isActive);
}

export function createLtiPlatform(
  data: Omit<LtiPlatform, "id" | "createdAt" | "isActive">
): LtiPlatform {
  const platform: LtiPlatform = {
    ...data,
    id: `ltipl_${uid()}`,
    createdAt: nowISO(),
    isActive: true,
  };
  const all = readAll();
  all.push(platform);
  writeAll(all);
  return platform;
}

export function deleteLtiPlatform(id: string): boolean {
  const all = readAll();
  const next = all.filter((p) => p.id !== id);
  if (next.length === all.length) return false;
  writeAll(next);
  return true;
}

// ---------------------------------------------------------------
// Nonce store (single-instance, in-memory, TTL 10 min)
// ---------------------------------------------------------------
const NONCE_TTL_MS = 10 * 60 * 1000;
const nonces = new Map<string, number>(); // nonce -> created at

export function newNonce(): string {
  const n = crypto.randomBytes(24).toString("hex");
  nonces.set(n, Date.now());
  if (nonces.size > 1000) {
    const now = Date.now();
    for (const [k, t] of nonces) if (now - t > NONCE_TTL_MS) nonces.delete(k);
  }
  return n;
}

export function consumeNonce(nonce: string): boolean {
  const t = nonces.get(nonce);
  if (t === undefined) return false;
  nonces.delete(nonce);
  return Date.now() - t <= NONCE_TTL_MS;
}

// ---------------------------------------------------------------
// JIT user provisioning — match by email, else create
// ---------------------------------------------------------------
export function mapLtiRolesToPlatformRole(roles: unknown): "student" | "instructor" {
  const arr = Array.isArray(roles) ? roles.map(String) : [];
  const joined = arr.join(" ");
  if (/Instructor|Faculty|TeachingAssistant|Staff/i.test(joined)) return "instructor";
  if (/Administrator|SysAdmin/i.test(joined)) return "instructor"; // safer than platform admin
  return "student";
}

export async function upsertLtiUser(
  platform: LtiPlatform,
  email: string,
  displayName: string,
  roles: unknown
): Promise<User> {
  const normalized = email.trim().toLowerCase();
  const db = readDB();
  const existing = db.users.find((u) => u.email.toLowerCase() === normalized);
  if (existing) return existing;

  const role = mapLtiRolesToPlatformRole(roles);
  // Random unusable password — this account logs in via LTI launches only.
  const randomPassword = crypto.randomBytes(32).toString("hex");
  const user: User = {
    id: uid(),
    name: displayName || normalized.split("@")[0],
    email: normalized,
    passwordHash: await hashPassword(randomPassword),
    role,
    createdAt: nowISO(),
    lastLoginAt: nowISO(),
    ssoProviderId: `lti:${platform.id}`,
  };
  db.users.push(user);
  writeDB(db);
  return user;
}
