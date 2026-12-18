// POST /api/instructors/[slug]/inquiry — enterprise/team training inquiry
// for a specific instructor. Reuses the quotes pipeline (data/quotes.json,
// /admin/quotes dashboard) and notifies admins.

import { NextResponse } from "next/server";
import { notifyAdmins } from "@/lib/store";
import { checkRateLimit, getClientIP } from "@/lib/rateLimit";
import { sanitizeText, isValidEmail } from "@/lib/inputSanitizer";
import { getInstructorProfileBySlug } from "@/lib/instructors";
import { createQuoteRequest } from "@/lib/quotes";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const profile = getInstructorProfileBySlug(slug);
  if (!profile) {
    return NextResponse.json({ error: "Instructor not found" }, { status: 404 });
  }

  // Rate limit: 5 inquiries per hour per IP
  const ip = getClientIP(req);
  const rl = checkRateLimit(`instructor-inquiry:${ip}`, {
    windowMs: 60 * 60 * 1000,
    maxRequests: 5,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many inquiries — try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    );
  }

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  const contactName = sanitizeText(body.contactName, 120);
  const email = sanitizeText(body.email, 254);
  const orgName = sanitizeText(body.orgName, 160) || "Unknown Organization";
  const message = sanitizeText(body.message, 2000);
  const interests = Array.isArray(body.interests)
    ? body.interests.map((s: unknown) => sanitizeText(String(s), 60)).slice(0, 10)
    : [];
  const audience = ["enterprise", "university", "team", "individual"].includes(body.audience)
    ? body.audience
    : "enterprise";
  const paymentLabels: Record<string, string> = {
    invoice: "Bank Invoice",
    telebirr: "Telebirr",
    cbe: "CBE Birr",
    mpesa: "M-Pesa",
    card: "Card (Flutterwave)",
    paypal: "PayPal",
  };
  const preferredPayment = paymentLabels[body.preferredPayment]
    ? paymentLabels[body.preferredPayment]
    : "Bank Invoice";

  if (!contactName || !isValidEmail(email) || !message) {
    return NextResponse.json(
      { error: "Name, valid email, and message are required." },
      { status: 422 }
    );
  }

  const quote = createQuoteRequest({
    orgName,
    contactName,
    email,
    phone: body.phone ? sanitizeText(body.phone, 32) : undefined,
    audience,
    intent: "quote",
    seats: Math.max(1, Math.min(5000, Number(body.seats) || 1)),
    interests: [`${profile.headline} — ${profile.specialties.join(", ")}`, ...interests],
    message: `[Instructor: ${profile.headline}]\nPreferred payment: ${preferredPayment}\n${message}`,
    source: `instructor:${profile.slug}`,
  });

  notifyAdmins(
    "New instructor inquiry",
    `${contactName} (${orgName}) inquired about ${profile.headline} training. Email: ${email}`,
    "/admin/quotes"
  );

  return NextResponse.json(
    { ok: true, quoteId: quote.id, message: "Inquiry sent — we'll reply within 1 business day." },
    { status: 201 }
  );
}
