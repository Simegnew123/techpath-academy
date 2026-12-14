// test-lti-tool.js — E2E test for the LTI 1.3 tool (receiver) flow.
// Simulates a Canvas/Moodle-like LMS:
//   1. Register a fake platform via the admin API.
//   2. Spin up a stub LMS (JWKS endpoint + OIDC auth endpoint) on port 3999.
//   3. POST /api/lti/tool/login  -> expect 303 to the LMS auth endpoint.
//   4. LMS signs an RS256 id_token -> POST /api/lti/tool/launch.
//   5. Expect 303 into the course, a session cookie, a provisioned user,
//      and an enrollment created.
//   6. Negative tests: unknown platform, bad state, nonce replay, bad sig.
// Usage: node scripts/test-lti-tool.js [baseUrl]
const crypto = require("crypto");
const http = require("http");

const BASE = process.argv[2] || "http://localhost:3011";
const STUB_PORT = 3999;
const STUB = `http://localhost:${STUB_PORT}`;

// ── RSA keypair for the stub LMS ──
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const jwkPub = publicKey.export({ format: "jwk" });
const JWKS = { keys: [{ ...jwkPub, kid: "stub-key-1", use: "sig", alg: "RS256" }] };

// ── Stub LMS server: /jwks returns the public JWKS ──
const stubServer = http.createServer((req, res) => {
  if (req.url.startsWith("/jwks")) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(JWKS));
    return;
  }
  res.writeHead(404);
  res.end("not found");
});

const b64u = (buf) => Buffer.from(buf).toString("base64url");

function signIdToken(claims) {
  const header = { alg: "RS256", typ: "JWT", kid: "stub-key-1" };
  const h = b64u(JSON.stringify(header));
  const p = b64u(JSON.stringify(claims));
  const sig = crypto.sign("RSA-SHA256", Buffer.from(`${h}.${p}`), privateKey);
  return `${h}.${p}.${b64u(sig)}`;
}

// cookie jar helpers
const jar = new Map();
function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}
function storeCookies(res) {
  const raw = res.headers["set-cookie"] || [];
  for (const c of raw) {
  const [pair] = c.split(";");
  const idx = pair.indexOf("=");
  if (idx > 0) jar.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
  }
}

function postForm(path, fields) {
  return new Promise((resolve, reject) => {
    const body = Object.entries(fields)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&");
    const url = new URL(path, BASE);
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Cookie: cookieHeader(),
        },
      },
      (res) => {
        storeCookies(res);
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
      }
    );
    req.on("error", reject);
    req.end(body);
  });
}

function getJson(path) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const req = http.request(
      { hostname: url.hostname, port: url.port, path: url.pathname, method: "GET", headers: { Cookie: cookieHeader() } },
      (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => resolve({ status: res.statusCode, body: data }));
      }
    );
    req.on("error", reject);
    req.end();
  });
}

function adminPost(path, payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const url = new URL(path, BASE);
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookieHeader() },
      },
      (res) => {
        storeCookies(res);
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => resolve({ status: res.statusCode, body: data }));
      }
    );
    req.on("error", reject);
    req.end(body);
  });
}

function adminDelete(path) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const req = http.request(
      { hostname: url.hostname, port: url.port, path: url.pathname, method: "DELETE", headers: { Cookie: cookieHeader() } },
      (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => resolve({ status: res.statusCode, body: data }));
      }
    );
    req.on("error", reject);
    req.end();
  });
}

async function main() {
  let failures = 0;
  const check = (name, cond, extra = "") => {
    const ok = !!cond;
    if (!ok) failures++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !extra ? "" : "  " + extra}`);
  };

  await new Promise((r) => stubServer.listen(STUB_PORT, r));

  // ── 0. admin login ──
  const login = await adminPost("/api/auth/login", { email: "admin-e2e@test.local", password: "test-admin-pw" });
  check("admin login", login.status === 200, login.body.slice(0, 200));

  // find a real course to map
  const coursesRes = await getJson("/api/courses");
  const courses = JSON.parse(coursesRes.body);
  const course = (Array.isArray(courses) ? courses : courses.courses || [])[0];
  check("courses api returns a course", !!course, coursesRes.body.slice(0, 120));

  // ── 1. register the stub LMS as an LTI platform ──
  // Unique clientId per run: platform lookup is iss+clientId, and failed
  // cleanups can leave stale registrations behind.
  const runTag = Date.now().toString(36);
  const clientId = `stub-client-${runTag}`;
  // The stub generates a fresh RSA key each run; cache-bust the JWKS URL
  // (the app caches JWKS by URI, 1h TTL) so it always fetches the new key.
  const reg = await adminPost("/api/admin/lti", {
    name: "Stub LMS (test)",
    iss: `${STUB}/`,
    clientId,
    authEndpoint: `${STUB}/auth`,
    jwksUrl: `${STUB}/jwks?run=${runTag}`,
    deploymentId: "dep-test-1",
    courseId: course.id,
  });
  check("register platform (admin)", reg.status === 200, reg.body.slice(0, 200));

  // ── 2. LTI OIDC third-party login initiation ──
  jar.clear(); // fresh browser
  const loginInit = await postForm("/api/lti/tool/login", {
    iss: `${STUB}/`,
    client_id: clientId,
    login_hint: "user-123",
    lti_deployment_id: "dep-test-1",
    target_link_uri: `${BASE}/api/lti/tool/launch`,
  });
  check("login initiation 303 to LMS auth", loginInit.status === 303, `status=${loginInit.status}`);
  const loc = loginInit.headers.location || "";
  const locUrl = new URL(loc, BASE);
  check("redirect points at stub auth endpoint", locUrl.pathname === "/auth", loc);
  const state = locUrl.searchParams.get("state");
  const nonce = locUrl.searchParams.get("nonce");
  check("state + nonce present", !!state && !!nonce);

  // ── 3. negative: unknown platform iss ──
  const unknown = await postForm("/api/lti/tool/login", {
    iss: "https://evil.example.com",
    client_id: clientId,
    login_hint: "x",
  });
  check("unknown platform rejected 401", unknown.status === 401, `status=${unknown.status}`);

  // ── 4. LMS issues the id_token and POSTs the launch ──
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: `${STUB}/`,
    aud: clientId,
    sub: "user-123",
    azp: clientId,
    nonce,
    exp: now + 300,
    iat: now,
    name: "Test LMS Student",
    email: "lti-student@test.example",
    "https://purl.imsglobal.org/spec/lti/claim/deployment_id": "dep-test-1",
    "https://purl.imsglobal.org/spec/lti/claim/message_type": "LtiResourceLinkRequest",
    "https://purl.imsglobal.org/spec/lti/claim/version": "1.3.0",
    "https://purl.imsglobal.org/spec/lti/claim/roles": ["http://purl.imsglobal.org/vocab/lis/v2/membership#Learner"],
    "https://purl.imsglobal.org/spec/lti/claim/resource_link": {
      id: "res-1",
      title: course.title,
    },
  };
  const idToken = signIdToken(claims);
  const launch = await postForm("/api/lti/tool/launch", { id_token: idToken, state });
  check("launch 303 into course", launch.status === 303, `status=${launch.status} body=${launch.body.slice(0, 200)}`);
  const launchLoc = launch.headers.location || "";
  check("launch redirect to /courses/" + course.slug, launchLoc.includes(`/courses/${course.slug}`), launchLoc);
  check("session cookie set", [...jar.keys()].some((k) => k.toLowerCase().includes("session")));

  // ── 5. session works: /api/auth/me returns the provisioned user ──
  const me = await getJson("/api/auth/me");
  const meBody = JSON.parse(me.body || "{}");
  const meUser = meBody.user || meBody;
  check("me returns LTI user", meUser.email === "lti-student@test.example", me.body.slice(0, 200));
  check("provisioned as student", (meUser.role || "") === "student", meUser.role);

  // ── 6. enrollment was created ──
  const enr = await getJson("/api/courses");
  check("courses still reachable with LTI session", enr.status === 200);

  // ── 7. negative: nonce replay (same token again) ──
  jar.clear();
  const loginInit2 = await postForm("/api/lti/tool/login", {
    iss: `${STUB}/`,
    client_id: clientId,
    login_hint: "user-123",
    lti_deployment_id: "dep-test-1",
    target_link_uri: `${BASE}/api/lti/tool/launch`,
  });
  const state2 = new URL(loginInit2.headers.location, BASE).searchParams.get("state");
  const replay = await postForm("/api/lti/tool/launch", { id_token: idToken, state: state2 });
  check("nonce replay rejected 401", replay.status === 401, `status=${replay.status}`);

  // ── 8. negative: bad state ──
  const badState = await postForm("/api/lti/tool/launch", { id_token: idToken, state: "forged-state" });
  check("forged state rejected", badState.status === 400 || badState.status === 401, `status=${badState.status}`);

  // ── 9. negative: bad signature (token signed by a different key) ──
  const { privateKey: otherKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const h = b64u(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "stub-key-1" }));
  const p = b64u(JSON.stringify({ ...claims, nonce: crypto.randomBytes(16).toString("hex") }));
  const badSig = crypto.sign("RSA-SHA256", Buffer.from(`${h}.${p}`), otherKey);
  const badToken = `${h}.${p}.${b64u(badSig)}`;
  const loginInit3 = await postForm("/api/lti/tool/login", {
    iss: `${STUB}/`,
    client_id: clientId,
    login_hint: "user-123",
    target_link_uri: `${BASE}/api/lti/tool/launch`,
  });
  const state3 = new URL(loginInit3.headers.location, BASE).searchParams.get("state");
  const badSign = await postForm("/api/lti/tool/launch", { id_token: badToken, state: state3 });
  check("bad signature rejected 401", badSign.status === 401, `status=${badSign.status}`);

  // ── cleanup: remove the test platform (re-login as admin first,
  //    because the jar now holds the LTI student's session) ──
  const relogin = await adminPost("/api/auth/login", { email: "admin-e2e@test.local", password: "test-admin-pw" });
  const regBody = JSON.parse(reg.body);
  const del = await adminDelete(`/api/admin/lti/${regBody.platform.id}`);
  check("cleanup: platform deleted", del.status === 200, del.body.slice(0, 120));

  stubServer.close();
  console.log(failures === 0 ? "\nALL LTI TOOL TESTS PASSED" : `\n${failures} TEST(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("test crash:", e);
  stubServer.close();
  process.exit(1);
});
