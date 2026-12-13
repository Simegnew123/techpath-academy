// GET /api/admin/quotes — list quote requests (admin only).
// ?status=new|contacted|demo_scheduled|won|lost — optional filter.
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listQuoteRequests, type QuoteStatus } from "@/lib/quotes";

const STATUSES: QuoteStatus[] = ["new", "contacted", "demo_scheduled", "won", "lost"];

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const statusParam = req.nextUrl.searchParams.get("status") as QuoteStatus | null;
  const filter = statusParam && STATUSES.includes(statusParam) ? { status: statusParam } : undefined;

  const quotes = listQuoteRequests(filter);
  return NextResponse.json({
    quotes,
    count: quotes.length,
  });
}
