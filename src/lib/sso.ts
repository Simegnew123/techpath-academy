// sso.ts — Zero-dependency OIDC (OpenID Connect) client for enterprise SSO.
// Implements the Authorization Code Flow with PKCE (RFC 7636), JWT RS256/ES256
// verification via JWKS, discovery-document caching, and JIT user provisioning.
//
// Supported provider types: Azure AD (Entra ID), Google Workspace, Okta, generic OIDC.
// Import from server code only (uses Node crypto + the JSON store).

import crypto from "crypto";
import bcrypt from "bcryptjs";
import {
  readDB, mutate, uid, nowISO, createAuditLog,
  type SSOProvider, type User,
} from "./store";

// ---------------------------------------------------------------
// base64url helpers
// ---------------------------------------------------------------
function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(input: string): Buffer {
  const s = input.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(s, "base64");
}

// ---------------------------------------------------------------
// OIDC discovery document (cached in memory, 1 hour TTL)
// ---------------------------------------------------------------
export type OIDCDiscovery = {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
  userinfo_endpoint?: string;
  scopes_supported?: string[];
};

const discoveryCache = new Map<string, { doc: OIDCDiscovery; fetchedAt: number }>();
const DISCOVERY_TTL_MS = 60 * 60 * 1000;

export async function getDiscovery(discoveryUrl: string): Promise<OIDCDiscovery> {
  const cached = discoveryCache.get(discoveryUrl);
  if (cached && Date.now() - cached.fetchedAt < DISCOVERY_TTL_MS) return cached.doc;
  const res = await fetch(discoveryUrl, { cache: "no-store" });
  if (!res.ok) throw new Error(`Discovery document fetch failed (${res.status}). Check the discovery URL.`);
  const doc = (await res.json()) as OIDCDiscovery;
  for (const field of ["issuer", "authorization_endpoint", "token_endpoint", "jwks_uri"] as const) {
    if (!doc[field]) throw new Error(`Discovery document is missing "${field}".`);
  }
  discoveryCache.set(discoveryUrl, { doc, fetchedAt: Date.now() });
  return doc;
}

// ---------------------------------------------------------------
// JWKS (cached in memory, 1 hour TTL)
// ---------------------------------------------------------------
export type JWK = {
  kty: string;
  kid?: string;
  use?: string;
  alg?: string;
  n?: string;
  e?: string;
  x?: string;
  y?: string;
  crv?: string;
};

const jwksCache = new Map<string, { keys: JWK[]; fetchedAt: number }>();

async function getJWKS(jwksUri: string): Promise<JWK[]> {
  const cached = jwksCache.get(jwksUri);
  if (cached && Date.now() - cached.fetchedAt < DISCOVERY_TTL_MS) return cached.keys;
  const res = await fetch(jwksUri, { cache: "no-store" });
  if (!res.ok) throw new Error(`JWKS fetch failed (${res.status}).`);
  const body = (await res.json()) as { keys?: JWK[] };
  const keys = body.keys || [];
  if (keys.length === 0) throw new Error("JWKS contains no keys.");
  jwksCache.set(jwksUri, { keys, fetchedAt: Date.now() });
  return keys;
}

// ---------------------------------------------------------------
// ID token verification (RS256 / ES256) — zero dependencies
// ---------------------------------------------------------------
export type IdTokenPayload = {
  iss: string;
  sub: string;
  aud: string | string[];
  exp: number;
  iat?: number;
  nonce?: string;
  email?: string;
  email_verified?: boolean | string;
  name?: string;
  preferred_username?: string;
  [key: string]: unknown;
};

export async function verifyIdToken(
  idToken: string,
  opts: { jwksUri: string; issuer: string; audience: string; nonce?: string }
): Promise<IdTokenPayload> {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Malformed ID token.");
  const [h, p, s] = parts;
  const header = JSON.parse(b64urlDecode(h).toString("utf8")) as { alg: string; kid?: string };
  const payload = JSON.parse(b64urlDecode(p).toString("utf8")) as IdTokenPayload;
  const signature = b64urlDecode(s);

  if (header.alg !== "RS256" && header.alg !== "ES256") {
    throw new Error(`Unsupported ID token algorithm "${header.alg}".`);
  }

  const keys = await getJWKS(opts.jwksUri);
  const jwk = header.kid ? keys.find((k) => k.kid === header.kid) : keys[0];
  if (!jwk) throw new Error("No matching signing key found in JWKS.");

  const signingInput = Buffer.from(`${h}.${p}`, "utf8");
  const publicKey = crypto.createPublicKey({ key: jwk as crypto.JsonWebKey, format: "jwk" });

  let ok: boolean;
  if (header.alg === "RS256") {
    ok = crypto.verify("RSA-SHA256", signingInput, publicKey, signature);
  } else {
    ok = crypto.verify("sha256", signingInput, { key: publicKey, dsaEncoding: "ieee-p1363" }, signature);
  }
  if (!ok) throw new Error("ID token signature verification failed.");

  // Claims validation
  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp < now - 60) throw new Error("ID token has expired.");
  if (payload.iss !== opts.issuer) throw new Error(`ID token issuer mismatch (got "${payload.iss}").`);
  const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!auds.includes(opts.audience)) throw new Error("ID token audience mismatch.");
  if (opts.nonce && payload.nonce !== opts.nonce) throw new Error("ID token nonce mismatch (possible replay).");

  return payload;
}

// ---------------------------------------------------------------
// PKCE (RFC 7636)
// ---------------------------------------------------------------
export function generatePKCE(): { verifier: string; challenge: string } {
  const verifier = b64url(crypto.randomBytes(32));
  const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

export function randomToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString("hex");
}

// ---------------------------------------------------------------
// Provider CRUD
// ---------------------------------------------------------------
export function listSSOProviders(includeInactive = false): SSOProvider[] {
  const all = readDB().ssoProviders || [];
  return includeInactive ? all : all.filter((p) => p.isActive);
}

export function getSSOProvider(id: string): SSOProvider | null {
  return (readDB().ssoProviders || []).find((p) => p.id === id) ?? null;
}

export function createSSOProvider(data: Omit<SSOProvider, "id" | "createdAt" | "updatedAt">): SSOProvider {
  const provider: SSOProvider = { ...data, id: uid(), createdAt: nowISO(), updatedAt: nowISO() };
  mutate((db) => db.ssoProviders.push(provider));
  return provider;
}

export function updateSSOProvider(id: string, updates: Partial<SSOProvider>): SSOProvider | null {
  let out: SSOProvider | null = null;
  mutate((db) => {
    const p = db.ssoProviders.find((x) => x.id === id);
    if (p) {
      Object.assign(p, updates, { updatedAt: nowISO() });
      out = p;
    }
  });
  return out;
}

export function deleteSSOProvider(id: string): boolean {
  let deleted = false;
  mutate((db) => {
    const before = db.ssoProviders.length;
    db.ssoProviders = db.ssoProviders.filter((p) => p.id !== id);
    deleted = db.ssoProviders.length < before;
  });
  return deleted;
}

/** Resolve an email address to its SSO provider by domain match. */
export function resolveProviderForEmail(email: string): SSOProvider | null {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized.includes("@")) return null;
  const domain = normalized.split("@")[1];
  return listSSOProviders().find((p) => p.domains.some((d) => d.toLowerCase() === domain)) ?? null;
}

// ---------------------------------------------------------------
// JIT provisioning / user link
// ---------------------------------------------------------------
/**
 * Find or create the local user for an SSO identity.
 * - Existing users are linked (ssoProviderId) if not already linked.
 * - New users are provisioned when the provider has autoProvision enabled.
 * - Deactivated users are rejected.
 */
export function upsertSSOUser(provider: SSOProvider, email: string, displayName: string): User {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = readDB().users.find((u) => u.email.toLowerCase() === normalizedEmail);

  if (existing) {
    if (existing.deactivatedAt) {
      throw new Error("This account has been deactivated. Contact your administrator.");
    }
    mutate((db) => {
      const u = db.users.find((x) => x.id === existing.id);
      if (u) {
        u.ssoProviderId = u.ssoProviderId || provider.id;
        u.ssoLinkedAt = u.ssoLinkedAt || nowISO();
        u.lastLoginAt = nowISO();
      }
    });
    return existing;
  }

  if (!provider.autoProvision) {
    throw new Error(`No account exists for ${normalizedEmail}. Ask your administrator to provision your account.`);
  }

  // Provision a new user. Random unusable password — login happens via SSO.
  const randomPassword = crypto.randomBytes(24).toString("hex");
  const record: User = {
    id: uid(),
    name: displayName || normalizedEmail.split("@")[0],
    email: normalizedEmail,
    passwordHash: bcrypt.hashSync(randomPassword, 10),
    role: provider.defaultRole,
    createdAt: nowISO(),
    orgId: provider.orgId || undefined,
    ssoProviderId: provider.id,
    ssoLinkedAt: nowISO(),
    lastLoginAt: nowISO(),
  };
  mutate((db) => db.users.push(record));
  return record;
}

// ---------------------------------------------------------------
// Audit log helper for SSO events
// ---------------------------------------------------------------
export function logSSOEvent(userId: string, userName: string, action: string, detail: string): void {
  createAuditLog({ userId, userName, action, entity: "sso", entityId: userId, details: detail });
}
