// POST /api/quote — public quote/demo request intake.
// Rate-limited in memory; honeypot for bots; fires admin notification + email.
import { NextRequest, NextResponse } from "next/server";
import { createQuoteRequest, type QuoteAudience, type QuoteIntent } from "@/lib/quotes";
import { notifyAdmins } from "@/lib/store";
import { sendAdminNotificationEmail } from "@/lib/email";

const AUDIENCES: QuoteAudience[] = ["enterprise", "university", "team", "individual"];
const INTENTS: QuoteIntent[] = ["quote", "demo"];

// ── Simple in-memory rate limit: 5 submissions per IP per hour ──
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (list.length >= RATE_LIMIT) {
    hits.set(ip, list);
    return true;
  }
  list.push(now);
  hits.set(ip, list);
  // opportunistic cleanup
  if (hits.size > 500) {
    for (const [key, times] of hits) {
      if (times.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(key);
    }
  }
  return false;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Escape user-provided strings before interpolating into the admin email HTML.
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  if (rateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later or email us directly." },
      { status: 429 }
    );
  }

  // Honeypot — bots fill hidden fields; humans never see them.
  if (String(body.website || "").trim().length > 0) {
    // Pretend success so bots don't retry.
    return NextResponse.json({ ok: true, reference: "qr_thanks" });
  }

  const orgName = String(body.orgName || "").trim();
  const contactName = String(body.contactName || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const phone = String(body.phone || "").trim() || undefined;
  const audience = String(body.audience || "enterprise") as QuoteAudience;
  const intent = String(body.intent || "quote") as QuoteIntent;
  const seatsRaw = Number(body.seats);
  const seats = Number.isFinite(seatsRaw) && seatsRaw > 0 ? Math.min(Math.floor(seatsRaw), 100000) : undefined;
  const message = String(body.message || "").trim().slice(0, 2000) || undefined;
  const source = String(body.source || "").trim().slice(0, 100) || undefined;

  let interests: string[] = [];
  if (Array.isArray(body.interests)) {
    interests = body.interests.map((i) => String(i).trim().slice(0, 60)).filter(Boolean).slice(0, 10);
  }

  // ── Validation ──
  if (!contactName || contactName.length > 120) {
    return NextResponse.json({ error: "Please provide your name." }, { status: 400 });
  }
  if (!EMAIL_RE.test(email) || email.length > 200) {
    return NextResponse.json({ error: "Please provide a valid work email." }, { status: 400 });
  }
  if (!AUDIENCES.includes(audience)) {
    return NextResponse.json({ error: "Invalid audience type." }, { status: 400 });
  }
  if (!INTENTS.includes(intent)) {
    return NextResponse.json({ error: "Invalid intent." }, { status: 400 });
  }
  // Enterprises/universities almost always have an org name; teams can be a squad.
  if ((audience === "enterprise" || audience === "university") && !orgName) {
    return NextResponse.json(
      { error: "Please provide your organization's name." },
      { status: 400 }
    );
  }

  const quote = createQuoteRequest({
    orgName: orgName || "(not provided)",
    contactName,
    email,
    phone,
    audience,
    intent,
    seats,
    interests,
    message,
    source,
  });

  // In-app admin notification
  notifyAdmins(
    intent === "demo" ? "Demo request" : "Quote request",
    `${contactName}${orgName ? ` (${orgName})` : ""} requested ${intent === "demo" ? "a live walkthrough" : "a quote"} — ${audience}${seats ? `, ${seats} seats` : ""}. Email: ${email}`,
    "/admin/quotes"
  );

  // Durable email copy (fire-and-forget — survives JSON store resets)
  sendAdminNotificationEmail(
    `New ${intent} request — ${orgName || contactName}`,
    `<p><strong>${intent === "demo" ? "Demo" : "Quote"} request</strong> from <strong>${escapeHtml(contactName)}</strong>${orgName ? ` — ${escapeHtml(orgName)}` : ""}</p>
     <ul>
       <li>Email: ${escapeHtml(email)}${phone ? ` · Phone: ${escapeHtml(phone)}` : ""}</li>
       <li>Audience: ${escapeHtml(audience)}${seats ? ` · Seats: ${seats}` : ""}</li>
       <li>Interests: ${interests.length ? escapeHtml(interests.join(", ")) : "—"}</li>
       ${message ? `<li>Message: ${escapeHtml(message)}</li>` : ""}
     </ul>
     <p>Reference: <code>${escapeHtml(quote.id)}</code></p>`
  ).catch(() => {});

  return NextResponse.json({ ok: true, reference: quote.id });
}
