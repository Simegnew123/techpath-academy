// PATCH /api/admin/quotes/[id] — update a quote request (admin only).
// Body: { status?: "new"|"contacted"|"demo_scheduled"|"won"|"lost", adminNotes?: string }
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { updateQuoteRequest, getQuoteRequest, type QuoteStatus } from "@/lib/quotes";

const STATUSES: QuoteStatus[] = ["new", "contacted", "demo_scheduled", "won", "lost"];

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  const existing = getQuoteRequest(id);
  if (!existing) {
    return NextResponse.json({ error: "Quote request not found." }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  // Validate status before touching the store
  const rawStatus = body.status !== undefined ? String(body.status) : undefined;
  if (rawStatus !== undefined && !STATUSES.includes(rawStatus as QuoteStatus)) {
    return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
  }
  const adminNotes =
    body.adminNotes !== undefined ? String(body.adminNotes).slice(0, 2000) : undefined;

  try {
    const updated = updateQuoteRequest(id, {
      status: rawStatus as QuoteStatus | undefined,
      adminNotes,
    });
    return NextResponse.json({ quote: updated });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Update failed." },
      { status: 400 }
    );
  }
}
