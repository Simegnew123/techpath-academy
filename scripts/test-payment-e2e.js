// test-payment-e2e.js — Full payment lifecycle E2E:
// 1. Student logs in → checkout page shows payment methods (Telebirr/CBE/PayPal/Card/M-Pesa/Demo)
// 2. Student starts Telebirr checkout → pending payment created
// 3. Student submits transaction ID on /api/payments/submit-ref
// 4. Admin sees it in /api/payments (pending list) and approves via /api/payments/admin-verify
// 5. Student is enrolled + gets "paid" notification
const fs = require("fs");
const path = require("path");
const DB = path.join(__dirname, "..", "data", "db.json");

const BASE = "http://localhost:3011";

function cookies(res) {
  const out = {};
  for (const raw of res.headers.getSetCookie?.() || []) {
    const [pair] = raw.split(";");
    const eq = pair.indexOf("=");
    out[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
  }
  return out;
}

async function login(email, password) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();
  return { jar: cookies(res), user: body.user };
}

const withCookies = (jar) =>
  Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");

async function main() {
  let pass = 0, fail = 0;
  const check = (name, ok, extra = "") => {
    if (ok) { pass++; console.log(`  ✅ ${name}${extra ? " — " + extra : ""}`); }
    else { fail++; console.log(`  ❌ ${name}${extra ? " — " + extra : ""}`); }
  };

  // ── Student side ──
  console.log("\n━━━ STUDENT FLOW ━━━");
  const student = await login("pay-student@test.local", "test-student-pw");
  check("student login", Boolean(student.user), student.user?.email);

  const db = JSON.parse(fs.readFileSync(DB, "utf8"));
  const course = db.courses.find((c) => c.slug === "bug-bounty-hunting");

  // Checkout page loads with payment methods
  const checkoutRes = await fetch(`${BASE}/checkout/${course.id}`, {
    headers: { cookie: withCookies(student.jar) },
    redirect: "manual",
  });
  const checkoutHtml = await checkoutRes.text();
  check("checkout page loads (200)", checkoutRes.status === 200);
  check(
    "payment methods rendered",
    checkoutHtml.includes("Telebirr") && checkoutHtml.includes("CBE Bank Transfer") &&
    checkoutHtml.includes("PayPal") && checkoutHtml.includes("M-Pesa") && checkoutHtml.includes("Card")
  );
  check(
    "payment config API returns methods",
    (await (await fetch(`${BASE}/api/payments/config`)).json()).methods?.telebirr !== undefined
  );

  // Student initiates Telebirr checkout (creates pending payment)
  const checkout = await fetch(`${BASE}/api/checkout/${course.id}`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: withCookies(student.jar) },
    body: JSON.stringify({ method: "telebirr" }),
  });
  const checkoutBody = await checkout.json();
  check("telebirr checkout accepted", checkout.status === 200, checkoutBody.message || "");

  // Find the pending payment (re-read DB — the checkout mutation wrote to disk)
  const dbFresh = JSON.parse(fs.readFileSync(DB, "utf8"));
  const payment = dbFresh.payments.find(
    (p) => p.userId === student.user.id && p.status === "pending" && p.method === "telebirr"
  );
  const paymentId = payment?.id || checkoutBody.paymentId;
  check("pending payment created", Boolean(paymentId), `id=${paymentId}`);

  // Student submits transaction ID
  const txRes = await fetch(`${BASE}/api/payments/submit-ref`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: withCookies(student.jar) },
    body: JSON.stringify({ paymentId, txRef: "TX-TEST-12345" }),
  });
  const txBody = await txRes.json();
  check("student submits TX ID", txRes.status === 200, txBody.message?.slice(0, 50));

  // Double-submit should fail
  const dupRes = await fetch(`${BASE}/api/payments/submit-ref`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: withCookies(student.jar) },
    body: JSON.stringify({ paymentId, txRef: "TX-DUP" }),
  });
  check("duplicate TX submit rejected", dupRes.status === 400);

  // ── Admin side ──
  console.log("\n━━━ ADMIN FLOW ━━━");
  const admin = await login("admin-e2e@test.local", "test-admin-pw");
  check("admin login", Boolean(admin.user?.role === "admin"));

  // Admin payments page loads and shows the pending payment
  const adminPayRes = await fetch(`${BASE}/admin/payments`, {
    headers: { cookie: withCookies(admin.jar) },
  });
  const adminPayHtml = await adminPayRes.text();
  check("admin /admin/payments loads (200)", adminPayRes.status === 200);
  check(
    "pending payment visible to admin",
    adminPayHtml.includes("TX-TEST-12345") || adminPayHtml.includes(paymentId)
  );
  check(
    "payment providers section rendered",
    adminPayHtml.includes("Payment Providers") && adminPayHtml.includes("Telebirr")
  );

  // Admin approves
  const approveRes = await fetch(`${BASE}/api/payments/admin-verify`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: withCookies(admin.jar) },
    body: JSON.stringify({ paymentId, action: "approve" }),
  });
  const approveBody = await approveRes.json();
  check("admin approves payment", approveRes.status === 200, `status=${approveBody.status}`);

  // ── Verification ──
  console.log("\n━━━ VERIFY ━━━");
  const dbAfter = JSON.parse(fs.readFileSync(DB, "utf8"));
  const paidPayment = dbAfter.payments.find((p) => p.id === paymentId);
  check("payment status = paid", paidPayment?.status === "paid");
  check(
    "student enrolled in course",
    dbAfter.enrollments.some((e) => e.userId === student.user.id && e.courseId === course.id)
  );
  check(
    "student has 'paid' notification",
    dbAfter.notifications?.some(
      (n) => n.userId === student.user.id && (n.title?.includes("confirmed") || n.title?.includes("Confirmed"))
    )
  );

  // Reject flow with a fresh payment
  dbAfter.payments.push({
    id: "pay-test-002",
    userId: "pay-student-id",
    courseId: course.id,
    method: "cbe",
    amount: course.price,
    status: "pending",
    ref: "PAY-TEST-002",
    createdAt: new Date().toISOString(),
  });
  fs.writeFileSync(DB, JSON.stringify(dbAfter, null, 2));

  const rejectRes = await fetch(`${BASE}/api/payments/admin-verify`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: withCookies(admin.jar) },
    body: JSON.stringify({ paymentId: "pay-test-002", action: "reject" }),
  });
  const dbFinal = JSON.parse(fs.readFileSync(DB, "utf8"));
  check("admin rejects payment", rejectRes.status === 200);
  check(
    "rejected payment status = failed",
    dbFinal.payments.find((p) => p.id === "pay-test-002")?.status === "failed"
  );

  console.log(`\n${fail === 0 ? "✅" : "❌"} PAYMENT E2E: ${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => { console.error("E2E error:", e); process.exit(1); });
