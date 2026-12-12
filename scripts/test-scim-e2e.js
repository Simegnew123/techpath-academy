// test-scim-e2e.js — API key + SCIM provisioning E2E against the local dev server.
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

  // 1. Admin login
  const loginRes = await doFetch("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "admin-e2e@test.local", password: "test-admin-pw" }),
  });
  Object.assign(cookieJar, parseCookies(loginRes));
  console.log(`1. Admin login: ${loginRes.status}`);

  // 2. Create API key with scim scope
  const keyRes = await doFetch("/api/admin/api-keys", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "E2E SCIM key", scopes: ["scim"] }),
  });
  const keyBody = await keyRes.json();
  const plaintext = keyBody.plaintext;
  console.log(`2. Create API key: ${keyRes.status} → ${plaintext.slice(0, 12)}…`);
  if (!plaintext) process.exit(1);

  // 3. SCIM list with Bearer key
  const listRes = await fetch(`${BASE}/api/scim/v2/Users`, {
    headers: { authorization: `Bearer ${plaintext}` },
  });
  const listBody = await listRes.json();
  console.log(`3. SCIM list: ${listRes.status} → totalResults=${listBody.totalResults}`);

  // 4. SCIM create user (as Workday/Azure would)
  const createRes = await fetch(`${BASE}/api/scim/v2/Users`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${plaintext}` },
    body: JSON.stringify({ userName: "hr.bot@test-sso.example", displayName: "HR Provisioned Bot" }),
  });
  const created = await createRes.json();
  console.log(`4. SCIM create: ${createRes.status} → id=${created.id} userName=${created.userName}`);
  if (createRes.status !== 201) process.exit(1);

  // 5. SCIM get single
  const getRes = await fetch(`${BASE}/api/scim/v2/Users/${created.id}`, {
    headers: { authorization: `Bearer ${plaintext}` },
  });
  const got = await getRes.json();
  console.log(`5. SCIM get: ${getRes.status} → active=${got.active}`);

  // 6. SCIM PATCH deactivate
  const patchRes = await fetch(`${BASE}/api/scim/v2/Users/${created.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", authorization: `Bearer ${plaintext}` },
    body: JSON.stringify({ Operations: [{ op: "replace", path: "active", value: false }] }),
  });
  const patched = await patchRes.json();
  console.log(`6. SCIM patch: ${patchRes.status} → active=${patched.active}`);

  // 7. SCIM DELETE
  const delRes = await fetch(`${BASE}/api/scim/v2/Users/${created.id}`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${plaintext}` },
  });
  console.log(`7. SCIM delete: ${delRes.status} (expect 204)`);

  // 8. Wrong/absent key → 401
  const badRes = await fetch(`${BASE}/api/scim/v2/Users`, { headers: { authorization: "Bearer tpa_bogus" } });
  console.log(`8. Bad key: ${badRes.status} (expect 401)`);

  // 9. Revoke key → 401
  const revokeRes = await doFetch(`/api/admin/api-keys?id=${keyBody.apiKey.id}`, { method: "DELETE" });
  console.log(`9. Revoke key: ${revokeRes.status}`);
  const afterRevoke = await fetch(`${BASE}/api/scim/v2/Users`, {
    headers: { authorization: `Bearer ${plaintext}` },
  });
  console.log(`10. Revoked key use: ${afterRevoke.status} (expect 401)`);

  const pass =
    listRes.status === 200 &&
    createRes.status === 201 &&
    getRes.status === 200 &&
    patched.active === false &&
    delRes.status === 204 &&
    badRes.status === 401 &&
    afterRevoke.status === 401;

  console.log(pass ? "\n✅ API KEYS + SCIM E2E PASSED" : "\n❌ SCIM E2E FAILED");
  process.exit(pass ? 0 : 1);
}

main().catch((e) => {
  console.error("E2E error:", e);
  process.exit(1);
});
