// fake-oidc-idp.js — Minimal local OIDC Identity Provider for testing the SSO flow.
// Endpoints: discovery, authorize (auto-approves), token (signed RS256 ID token), jwks.
// Usage: node scripts/fake-oidc-idp.js  [port=3099]
const http = require("http");
const crypto = require("crypto");

const PORT = parseInt(process.argv[2] || "3099", 10);
const ISSUER = `http://localhost:${PORT}`;

const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const KID = "test-key-1";
const jwk = publicKey.export({ format: "jwk" });

const codes = new Map(); // code -> { sub, email, name, nonce, clientId }

function b64url(buf) {
  return Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function signIdToken(payload) {
  const header = { alg: "RS256", kid: KID, typ: "JWT" };
  const h = b64url(JSON.stringify(header));
  const p = b64url(JSON.stringify(payload));
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(`${h}.${p}`);
  const sig = b64url(signer.sign(privateKey));
  return `${h}.${p}.${sig}`;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, ISSUER);

  // CORS (not strictly needed server-to-server, but harmless)
  res.setHeader("Access-Control-Allow-Origin", "*");

  if (url.pathname === "/.well-known/openid-configuration") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({
      issuer: ISSUER,
      authorization_endpoint: `${ISSUER}/authorize`,
      token_endpoint: `${ISSUER}/token`,
      jwks_uri: `${ISSUER}/jwks.json`,
      userinfo_endpoint: `${ISSUER}/userinfo`,
      scopes_supported: ["openid", "email", "profile"],
      response_types_supported: ["code"],
    }));
  }

  if (url.pathname === "/jwks.json") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ keys: [{ kty: "RSA", kid: KID, use: "sig", alg: "RS256", n: jwk.n, e: jwk.e }] }));
  }

  if (url.pathname === "/authorize") {
    const clientId = url.searchParams.get("client_id");
    const redirectUri = url.searchParams.get("redirect_uri");
    const state = url.searchParams.get("state");
    const nonce = url.searchParams.get("nonce");
    const loginHint = url.searchParams.get("login_hint") || "sso.tester@test-sso.example";
    if (!clientId || !redirectUri || !state || !nonce) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "invalid_request" }));
    }
    const code = crypto.randomBytes(16).toString("hex");
    codes.set(code, { sub: `sub-${loginHint}`, email: loginHint, name: "SSO Tester", nonce, clientId });
    const back = new URL(redirectUri);
    back.searchParams.set("code", code);
    back.searchParams.set("state", state);
    console.log(`[idp] authorize → ${back.pathname}?... (code=${code.slice(0, 8)}…)`);
    res.writeHead(302, { Location: back.toString() });
    return res.end();
  }

  if (url.pathname === "/token" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const params = new URLSearchParams(body);
      const code = params.get("code");
      const grantType = params.get("grant_type");
      const record = codes.get(code);
      if (grantType !== "authorization_code" || !record) {
        res.writeHead(400, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: "invalid_grant" }));
      }
      codes.delete(code); // one-time use
      const now = Math.floor(Date.now() / 1000);
      const idToken = signIdToken({
        iss: ISSUER,
        sub: record.sub,
        aud: record.clientId,
        exp: now + 3600,
        iat: now,
        nonce: record.nonce,
        email: record.email,
        email_verified: true,
        name: record.name,
        preferred_username: record.email.split("@")[0],
      });
      console.log(`[idp] token → id_token issued for ${record.email} (nonce ok)`);
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ access_token: "fake-access", id_token: idToken, token_type: "Bearer", expires_in: 3600 }));
    });
    return;
  }

  if (url.pathname === "/userinfo") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ sub: "x", email: "sso.tester@test-sso.example", email_verified: true }));
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "not_found" }));
});

server.listen(PORT, () => console.log(`[idp] Fake OIDC IdP listening on ${ISSUER}`));
