// lti.ts — LTI 1.3 launch support (zero-dependency, Node crypto only)
// Implements: RS256 JWT signing, JWK key export, OIDC launch URL construction
// The LMS acts as the Platform (IdP), external tools act as Tool Providers.
import crypto from "crypto";
import fs from "fs";
import path from "path";

// ──────────────────────────────────────────────────────────────
// RSA Key Management — generated once, persisted to data/
// ──────────────────────────────────────────────────────────────

const DATA_DIR = path.join(process.cwd(), "data");
const PRIVATE_KEY_FILE = path.join(DATA_DIR, "lti-private.pem");
const PUBLIC_KEY_FILE = path.join(DATA_DIR, "lti-public.pem");
const KEY_ID = "lti-rs256-v1";

let cachedPrivateKey: crypto.KeyObject | null = null;
let cachedPublicKey: crypto.KeyObject | null = null;

function ensureKeys(): { privateKey: crypto.KeyObject; publicKey: crypto.KeyObject } {
  if (cachedPrivateKey && cachedPublicKey) {
    return { privateKey: cachedPrivateKey, publicKey: cachedPublicKey };
  }

  try {
    // Try loading existing keys
    const privPem = fs.readFileSync(PRIVATE_KEY_FILE, "utf8");
    const pubPem = fs.readFileSync(PUBLIC_KEY_FILE, "utf8");
    cachedPrivateKey = crypto.createPrivateKey(privPem);
    cachedPublicKey = crypto.createPublicKey(pubPem);
  } catch {
    // Generate new RSA 2048 key pair
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
    });
    fs.writeFileSync(PRIVATE_KEY_FILE, privateKey, { mode: 0o600 });
    fs.writeFileSync(PUBLIC_KEY_FILE, publicKey, { mode: 0o644 });
    cachedPrivateKey = crypto.createPrivateKey(privateKey);
    cachedPublicKey = crypto.createPublicKey(publicKey);
  }

  return { privateKey: cachedPrivateKey, publicKey: cachedPublicKey };
}

// ──────────────────────────────────────────────────────────────
// Base64url helpers
// ──────────────────────────────────────────────────────────────

function base64url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input) : input;
  return buf.toString("base64url");
}

// ──────────────────────────────────────────────────────────────
// JWT Signing (RS256)
// ──────────────────────────────────────────────────────────────

export interface JWTHeader {
  alg: "RS256";
  typ: "JWT";
  kid: string;
}

export function signJWT(
  payload: Record<string, unknown>,
  options?: { expiresInSec?: number }
): string {
  const { privateKey } = ensureKeys();
  const header: JWTHeader = { alg: "RS256", typ: "JWT", kid: KEY_ID };

  const now = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + (options?.expiresInSec ?? 300), // default 5 min
  };

  const headerB64 = base64url(JSON.stringify(header));
  const payloadB64 = base64url(JSON.stringify(fullPayload));
  const signingInput = `${headerB64}.${payloadB64}`;

  const signature = crypto
    .createSign("RSA-SHA256")
    .update(signingInput)
    .sign(privateKey);

  const sigB64 = base64url(signature);
  return `${signingInput}.${sigB64}`;
}

// ──────────────────────────────────────────────────────────────
// JWK (JSON Web Key) — for JWKS endpoint
// ──────────────────────────────────────────────────────────────

export interface JWKSResponse {
  keys: {
    kty: string;
    use: string;
    alg: string;
    kid: string;
    n: string;   // modulus (base64url)
    e: string;   // exponent (base64url)
  }[];
}

export function getJWKS(): JWKSResponse {
  const { publicKey } = ensureKeys();
  const jwk = publicKey.export({ format: "jwk" }) as {
    kty: string;
    n: string;
    e: string;
  };
  return {
    keys: [
      {
        kty: jwk.kty,
        use: "sig",
        alg: "RS256",
        kid: KEY_ID,
        n: jwk.n,
        e: jwk.e,
      },
    ],
  };
}

// ──────────────────────────────────────────────────────────────
// LTI 1.3 OIDC Launch — construct the redirect URL
// ──────────────────────────────────────────────────────────────

export interface LTILaunchContext {
  userId: string;
  userName: string;
    userEmail: string;
  userRole: "student" | "instructor" | "admin";
  courseId: string;
  courseTitle: string;
  toolId: string;
  toolName: string;
  /** LTI deployment ID configured for this tool */
  deploymentId: string;
  /** Tool provider's OIDC login initiation URL */
  loginUrl: string;
  /** Our platform issuer URL (e.g. https://techpath-academy.onrender.com) */
  platformIss: string;
  /** Target URI the tool should redirect to after OIDC login */
  targetLinkUri: string;
}

/**
 * Build the LTI 1.3 OIDC login initiation redirect.
 * The student's browser POSTs to the tool's login URL with these params.
 * The tool then requests an id_token from our platform's auth endpoint
 * and redirects to the target link with the launch.
 */
export function buildLTIOIDCRedirect(ctx: LTILaunchContext): {
  url: string;
  params: Record<string, string>;
  method: "POST";
} {
  const loginHint = Buffer.from(
    JSON.stringify({ uid: ctx.userId, tid: ctx.toolId, cid: ctx.courseId })
  ).toString("base64url");

  const params: Record<string, string> = {
    scope: "openid",
    response_type: "id_token",
    response_mode: "form_post",
    prompt: "none",
    client_id: ctx.deploymentId,
    redirect_uri: ctx.targetLinkUri,
    login_hint: loginHint,
    lti_message_hint: ctx.toolId,
    lti_deployment_id: ctx.deploymentId,
    state: crypto.randomUUID(),
    nonce: crypto.randomUUID(),
  };

  // Build query string
  const qs = Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

  return {
    url: ctx.loginUrl,
    params,
    method: "POST",
  };
}

/**
 * Build the LTI 1.3 id_token JWT (the actual launch token).
 * This is what our platform's auth endpoint returns after OIDC login.
 */
export function buildLTIIdToken(ctx: LTILaunchContext, nonce: string): string {
  const now = Math.floor(Date.now() / 1000);
  const roles =
    ctx.userRole === "student"
      ? "http://purl.imsglobal.org/vocab/lis/v2/membership#Learner"
      : "http://purl.imsglobal.org/vocab/lis/v2/membership#Instructor";

  const payload = {
    iss: ctx.platformIss,
    aud: ctx.deploymentId,
    sub: ctx.userId,
    nonce,
    iat: now,
    exp: now + 300,
    "https://purl.imsglobal.org/spec/lti/claim/message_type": "LtiResourceLinkLaunch",
    "https://purl.imsglobal.org/spec/lti/claim/version": "1.3.0",
    "https://purl.imsglobal.org/spec/lti/claim/roles": [roles],
    "https://purl.imsglobal.org/spec/lti/claim/resource_link": {
      id: `${ctx.courseId}-${ctx.toolId}`,
      title: ctx.toolName,
      description: ctx.courseTitle,
    },
    "https://purl.imsglobal.org/spec/lti/claim/context": {
      id: ctx.courseId,
      title: ctx.courseTitle,
      type: ["http://purl.imsglobal.org/vocab/lis/v2/course#CourseSection"],
    },
    "https://purl.imsglobal.org/spec/lti/claim/launch_presentation": {
      locale: "en",
      document_target: "iframe",
    },
    "https://purl.imsglobal.org/spec/lti/claim/tool_platform": {
      name: "TechPath Academy",
      version: "1.0",
      guid: "techpath-academy",
    },
    name: ctx.userName,
    email: ctx.userEmail,
  };

  return signJWT(payload, { expiresInSec: 300 });
}

/**
 * Build an LTI Advantage score passback message (AGS).
 * Called when a student completes a lab — sends the score back to the tool.
 */
export function buildLTIScoreMessage(
  score: number,
  userId: string,
  resourceLinkId: string,
  platformIss: string,
  deploymentId: string
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: platformIss,
    aud: deploymentId,
    sub: userId,
    iat: now,
    exp: now + 300,
    "https://purl.imsglobal.org/spec/lti-ags/claim/endpoint": {
      lineitem: resourceLinkId,
      scoreGiven: score,
      scoreMaximum: 100,
      activityProgress: "completed",
      gradingProgress: "FullyGraded",
      timestamp: new Date().toISOString(),
    },
  };
  return signJWT(payload, { expiresInSec: 300 });
}
