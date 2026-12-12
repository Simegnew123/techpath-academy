// apiKeys.ts — Bearer-token API keys for programmatic (server-to-server) access.
// Format: "tpa_" + 43 chars of base64url entropy. Only the SHA-256 hash is stored;
// the plaintext is shown once at creation time.

import crypto from "crypto";
import { readDB, mutate, uid, nowISO, type APIKey, type User } from "./store";

export const API_KEY_SCOPES = [
  { value: "courses:read", label: "Courses — read (catalog, modules, lessons)" },
  { value: "enrollments:read", label: "Enrollments — read" },
  { value: "enrollments:write", label: "Enrollments — create/update" },
  { value: "users:read", label: "Users — read" },
  { value: "analytics:read", label: "Analytics — read" },
  { value: "scim", label: "SCIM provisioning (user lifecycle)" },
  { value: "*", label: "All scopes (admin)" },
] as const;

export type ApiKeyScope = (typeof API_KEY_SCOPES)[number]["value"];

function generateKey(): string {
  return `tpa_${crypto.randomBytes(32).toString("base64url")}`;
}

function hashKey(key: string): string {
  return crypto.createHash("sha256").update(key).digest("hex");
}

// ---------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------
export function createAPIKey(data: {
  name: string;
  scopes: string[];
  orgId?: string;
  userId: string; // creator
}): { apiKey: APIKey; plaintext: string } {
  const plaintext = generateKey();
  const apiKey: APIKey = {
    id: uid(),
    name: data.name,
    prefix: plaintext.slice(0, 8),
    keyHash: hashKey(plaintext),
    scopes: data.scopes.length ? data.scopes : ["courses:read"],
    orgId: data.orgId,
    userId: data.userId,
    createdAt: nowISO(),
  };
  mutate((db) => db.apiKeys.push(apiKey));
  return { apiKey, plaintext };
}

export function listAPIKeys(): APIKey[] {
  return readDB().apiKeys.filter((k) => !k.revokedAt);
}

export function revokeAPIKey(id: string): boolean {
  let revoked = false;
  mutate((db) => {
    const k = db.apiKeys.find((x) => x.id === id);
    if (k && !k.revokedAt) {
      k.revokedAt = nowISO();
      revoked = true;
    }
  });
  return revoked;
}

// ---------------------------------------------------------------
// Verification
// ---------------------------------------------------------------
export type APIKeyPrincipal = {
  kind: "apiKey";
  apiKey: APIKey;
  scopes: string[];
};

export type SessionPrincipal = {
  kind: "session";
  user: User;
};

export type Principal = APIKeyPrincipal | SessionPrincipal | null;

/** Extract a bearer API key from an Authorization header, verify it, and return the principal. */
export function authenticateAPIKey(authHeader: string | null): APIKeyPrincipal | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+(tpa_[A-Za-z0-9_-]+)$/i.exec(authHeader.trim());
  if (!match) return null;
  const plaintext = match[1];
  const keyHash = hashKey(plaintext);
  const apiKey = readDB().apiKeys.find((k) => k.keyHash === keyHash && !k.revokedAt);
  if (!apiKey) return null;
  // fire-and-forget lastUsedAt update
  mutate((db) => {
    const k = db.apiKeys.find((x) => x.id === apiKey.id);
    if (k) k.lastUsedAt = nowISO();
  });
  return { kind: "apiKey", apiKey, scopes: apiKey.scopes };
}

/** Check whether a principal has a required scope. */
export function hasScope(principal: Principal, required: string): boolean {
  if (!principal) return false;
  if (principal.kind === "session") return true; // session users pass through with their own authz
  return principal.scopes.includes("*") || principal.scopes.includes(required);
}
