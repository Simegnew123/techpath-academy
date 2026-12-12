// test-sso-e2e.js — End-to-end SSO (OIDC) test against the local dev server.
// Prereqs: dev server on :3011, fake IdP on :3099 (scripts/fake-oidc-idp.js)
// Flow: admin login → create provider → authorize → fake IdP → callback → session → /api/auth/me
const BASE = "http://localhost:3011";

function parseCookies(res) {
  const out = {};
  for (const raw of res.headers.getSetCookie?.() || []) {
    const [pair] = raw.split(";");
    const eq = pair.indexOf("=");
    out[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
  }
  return out;
}

async function main() {
  let cookieJar = {};

  const doFetch = (path, opts = {}) => {
    const cookie = Object.entries(cookieJar).map(([k, v]) => `${k}=${v}`).join("; ");
    return fetch(BASE + path, {
      ...opts,
      redirect: "manual",
      headers: { ...(opts.headers || {}), ...(cookie ? { cookie } : {}) },
    });
  };

  // 1. Admin login (test admin, created by the test setup)
  const loginRes = await doFetch("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "admin-e2e@test.local", password: "test-admin-pw" }),
  });
  const loginBody = await loginRes.json();
  console.log(`1. Admin login: ${loginRes.status} → ${loginBody.user?.email || loginBody.error}`);
  if (!loginBody.user) process.exit(1);
  Object.assign(cookieJar, parseCookies(loginRes));

  // 2. Create SSO provider pointing at the fake IdP
  const provRes = await doFetch("/api/admin/sso", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Test SSO IdP",
      type: "generic",
      discoveryUrl: "http://localhost:3099/.well-known/openid-configuration",
      clientId: "test-client",
      clientSecret: "test-secret",
      domains: "test-sso.example",
      defaultRole: "student",
      autoProvision: true,
    }),
  });
  const provBody = await provRes.json();
  console.log(`2. Create provider: ${provRes.status} → ${provBody.provider?.name || provBody.error}`);
  const providerId = provBody.provider?.id;
  if (!providerId) process.exit(1);

  // 3. Start the OIDC flow (Next.js redirects with 307)
  const authRes = await doFetch(`/api/auth/sso/authorize?provider=${providerId}`);
  const authCookies = parseCookies(authRes);
  console.log(`3. Authorize: ${authRes.status} → ${authRes.headers.get("location")?.slice(0, 80)}…`);
  if (authRes.status !== 302 && authRes.status !== 307) process.exit(1);
  cookieJar.sso_flow = authCookies.sso_flow;

  // 4. Fake IdP /authorize → 302 back to our callback with code+state
  const idpRes = await fetch(authRes.headers.get("location"), { redirect: "manual" });
  const callbackUrl = idpRes.headers.get("location");
  console.log(`4. Fake IdP: ${idpRes.status} → ${callbackUrl?.slice(0, 90)}…`);
  if (idpRes.status !== 302 || !callbackUrl) process.exit(1);

  // 5. Hit the callback (exchange code, verify ID token, JIT provision, create session)
  const cbRes = await doFetch(callbackUrl.replace(BASE, ""), { headers: { cookie: `sso_flow=${cookieJar.sso_flow}` } });
  const cbCookies = parseCookies(cbRes);
  console.log(`5. Callback: ${cbRes.status} → ${cbRes.headers.get("location")}`);
  if (cbRes.status !== 302 && cbRes.status !== 307) {
    const txt = await cbRes.text();
    console.log("   body:", txt.slice(0, 300));
    process.exit(1);
  }
  if (cbCookies.lms_session) cookieJar.lms_session = cbCookies.lms_session;

  // 6. Verify the session — the JIT-provisioned user should be logged in
  const meRes = await doFetch("/api/auth/me");
  const me = await meRes.json();
  console.log(`6. /api/auth/me: ${meRes.status} → user=${me.user?.email || me.email || JSON.stringify(me).slice(0, 120)}`);

  const ssoEmail = me.user?.email || me.email;
  if (ssoEmail === "sso.tester@test-sso.example") {
    console.log("\n✅ SSO E2E PASSED — user JIT-provisioned and logged in via OIDC!");
  } else {
    console.log("\n❌ SSO E2E FAILED — unexpected user.");
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("E2E error:", e);
  process.exit(1);
});
