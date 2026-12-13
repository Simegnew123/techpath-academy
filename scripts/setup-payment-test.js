// setup-payment-test.js — Create test data for payment E2E: student + admin + pending Telebirr payment.
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const DB = path.join(__dirname, "..", "data", "db.json");
const db = JSON.parse(fs.readFileSync(DB, "utf8"));

// find the Bug Bounty course (paid)
const course = db.courses.find((c) => c.slug === "bug-bounty-hunting");
if (!course) { console.error("[setup] course not found"); process.exit(1); }

// create test student + admin if missing
if (!db.users.some((u) => u.email === "pay-student@test.local")) {
  db.users.push({
    id: "pay-student-id",
    name: "Payment Test Student",
    email: "pay-student@test.local",
    passwordHash: bcrypt.hashSync("test-student-pw", 10),
    role: "student",
    createdAt: new Date().toISOString(),
  });
}
if (!db.users.some((u) => u.email === "admin-e2e@test.local")) {
  db.users.push({
    id: "e2e-admin-id",
    name: "E2E Test Admin",
    email: "admin-e2e@test.local",
    passwordHash: bcrypt.hashSync("test-admin-pw", 10),
    role: "admin",
    createdAt: new Date().toISOString(),
  });
}

// Reset any previous test state (idempotent re-runs)
db.payments = db.payments.filter((p) => !p.id.startsWith("pay-test-"));
db.enrollments = db.enrollments.filter(
  (e) => e.userId !== "pay-student-id" || e.courseId !== course.id
);
db.notifications = (db.notifications || []).filter(
  (n) => n.userId !== "pay-student-id"
);

// create pending telebirr payment for the student
db.payments.push({
  id: "pay-test-001",
  userId: "pay-student-id",
  courseId: course.id,
  method: "telebirr",
  amount: course.price,
  status: "pending",
  ref: "PAY-TEST-001",
  createdAt: new Date().toISOString(),
});

fs.writeFileSync(DB, JSON.stringify(db, null, 2));
console.log(`[setup] test data ready: student=pay-student@test.local, admin=admin-e2e@test.local, pending payment=pay-test-001 (${course.title})`);
