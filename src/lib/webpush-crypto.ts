// ===============================================================
// Web Push crypto primitives (RFC 8291 aes128gcm + VAPID ES256)
// Dependency-free — uses only Node's built-in `crypto`.
// Kept separate from store-dependent code so it can be unit tested.
// ===============================================================

import crypto from "crypto";

export type PushSubscriptionKeys = {
  endpoint: string;
  p256dh: string; // base64url client public key (65 bytes)
  auth: string;   // base64url auth secret (16 bytes)
};

export const b64u = (buf: Buffer | Uint8Array) => Buffer.from(buf).toString("base64url");
export const fromB64u = (s: string) => Buffer.from(s, "base64url");

export function isWebPushConfigured(): boolean {
  return !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export function getVapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY || null;
}

export function getPrivateKeyObject(): crypto.KeyObject {
  const priv = process.env.VAPID_PRIVATE_KEY;
  const pub = process.env.VAPID_PUBLIC_KEY;
  if (!priv || !pub) throw new Error("VAPID keys are not configured");

  if (priv.includes("BEGIN")) return crypto.createPrivateKey(priv);

  const d = fromB64u(priv);
  const pubRaw = fromB64u(pub);
  const x = pubRaw.subarray(1, 33);
  const y = pubRaw.subarray(33, 65);
  return crypto.createPrivateKey({
    key: { kty: "EC", crv: "P-256", d: b64u(d), x: b64u(x), y: b64u(y) },
    format: "jwk",
  });
}

/** Build a signed VAPID authorization header for a push endpoint. */
export function vapidAuthHeader(endpoint: string): string {
  const audience = new URL(endpoint).origin;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@techpath.academy";
  const header = { typ: "JWT", alg: "ES256" };
  const payload = {
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: subject,
  };
  const signingInput =
    b64u(Buffer.from(JSON.stringify(header))) + "." + b64u(Buffer.from(JSON.stringify(payload)));
  const key = getPrivateKeyObject();
  const sig = crypto.sign("sha256", Buffer.from(signingInput), {
    key,
    dsaEncoding: "ieee-p1363",
  });
  const jwt = signingInput + "." + b64u(sig);
  return `vapid t=${jwt}, k=${process.env.VAPID_PUBLIC_KEY!}`;
}

/**
 * Encrypt a payload for a subscription per RFC 8291 (aes128gcm).
 * Returns { body, salt, serverPublicKey } — body is what gets POSTed.
 */
export function encryptPayload(
  sub: { p256dh: string; auth: string },
  payload: Buffer
): { body: Buffer; salt: Buffer; serverPublicKey: Buffer } {
  const uaPublic = fromB64u(sub.p256dh);
  const authSecret = fromB64u(sub.auth);

  const ecdh = crypto.createECDH("prime256v1");
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const ecdhSecret = ecdh.computeSecret(uaPublic);

  const authInfo = Buffer.concat([
    Buffer.from("WebPush: info\u0000", "utf8"),
    uaPublic,
    asPublic,
  ]);
  const ikm = Buffer.from(crypto.hkdfSync("sha256", ecdhSecret, authSecret, authInfo, 32));

  const salt = crypto.randomBytes(16);
  const cekInfo = Buffer.from("Content-Encoding: aes128gcm\u0000", "utf8");
  const nonceInfo = Buffer.from("Content-Encoding: nonce\u0000", "utf8");

  const prk = Buffer.from(crypto.hkdfSync("sha256", ikm, salt, Buffer.alloc(0), 32));
  const cek = Buffer.from(crypto.hkdfSync("sha256", prk, Buffer.alloc(0), cekInfo, 16));
  const nonce = Buffer.from(crypto.hkdfSync("sha256", prk, Buffer.alloc(0), nonceInfo, 12));

  const plaintext = Buffer.concat([payload, Buffer.from([0x02])]);
  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);

  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096, 0);
  const body = Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, ciphertext]);
  return { body, salt, serverPublicKey: asPublic };
}

/**
 * Send a push notification. Returns the HTTP status from the push service.
 */
export async function sendWebPush(
  sub: PushSubscriptionKeys,
  payload: Record<string, unknown>
): Promise<number> {
  const { body } = encryptPayload(sub, Buffer.from(JSON.stringify(payload), "utf8"));
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: vapidAuthHeader(sub.endpoint),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "2419200",
    },
    body: new Uint8Array(body),
  });
  return res.status;
}
