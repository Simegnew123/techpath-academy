// setup-e2e-admin.js — Insert/Remove a temporary admin for E2E tests (local dev only).
// Usage: node scripts/setup-e2e-admin.js add|remove
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");

const mode = process.argv[2] || "add";
const DB = path.join(__dirname, "..", "data", "db.json");
const db = JSON.parse(fs.readFileSync(DB, "utf8"));

if (mode === "add") {
  if (db.users.some((u) => u.email === "admin-e2e@test.local")) {
    console.log("[setup] test admin already exists");
    process.exit(0);
  }
  db.users.push({
    id: "e2e-admin-id",
    name: "E2E Test Admin",
    email: "admin-e2e@test.local",
    passwordHash: bcrypt.hashSync("test-admin-pw", 10),
    role: "admin",
    createdAt: new Date().toISOString(),
  });
  fs.writeFileSync(DB, JSON.stringify(db, null, 2));
  console.log("[setup] added admin-e2e@test.local (admin)");
} else if (mode === "remove") {
  const before = db.users.length;
  db.users = db.users.filter(
    (u) =>
      u.email !== "admin-e2e@test.local" &&
      u.email !== "sso.tester@test-sso.example" &&
      u.email !== "hr.bot@test-sso.example"
  );
  db.ssoProviders = (db.ssoProviders || []).filter((p) => p.name !== "Test SSO IdP");
  db.apiKeys = (db.apiKeys || []).filter((k) => k.name !== "E2E SCIM key");
  fs.writeFileSync(DB, JSON.stringify(db, null, 2));
  console.log(`[setup] removed test data (${before} → ${db.users.length} users)`);
} else {
  console.log("Usage: node setup-e2e-admin.js add|remove");
}
