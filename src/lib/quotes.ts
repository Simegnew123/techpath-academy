// quotes.ts — Quote & demo request data layer (B2B lead capture).
// Self-contained: data/quotes.json — never touches store.ts (enterprise.ts pattern).
import fs from "fs";
import path from "path";

export type QuoteAudience = "enterprise" | "university" | "team" | "individual";
export type QuoteIntent = "quote" | "demo";
export type QuoteStatus = "new" | "contacted" | "demo_scheduled" | "won" | "lost";

export type QuoteRequest = {
  id: string;
  orgName: string;
  contactName: string;
  email: string;
  phone?: string;
  audience: QuoteAudience;
  intent: QuoteIntent;
  seats?: number;
  interests: string[];
  message?: string;
  status: QuoteStatus;
  adminNotes?: string;
  source?: string;
  createdAt: string;
  updatedAt: string;
};

type QuotesFile = { quotes: QuoteRequest[] };

const QUOTES_PATH = path.join(process.cwd(), "data", "quotes.json");

function readQuotesFile(): QuotesFile {
  try {
    const raw = fs.readFileSync(QUOTES_PATH, "utf8");
    const parsed = JSON.parse(raw) as QuotesFile;
    if (!Array.isArray(parsed.quotes)) return { quotes: [] };
    return parsed;
  } catch {
    return { quotes: [] };
  }
}

function writeQuotesFile(data: QuotesFile): void {
  fs.mkdirSync(path.dirname(QUOTES_PATH), { recursive: true });
  fs.writeFileSync(QUOTES_PATH, JSON.stringify(data, null, 2));
}

export function listQuoteRequests(filter?: {
  status?: QuoteStatus;
  audience?: QuoteAudience;
}): QuoteRequest[] {
  const { quotes } = readQuotesFile();
  let out = quotes;
  if (filter?.status) out = out.filter((q) => q.status === filter.status);
  if (filter?.audience) out = out.filter((q) => q.audience === filter.audience);
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getQuoteRequest(id: string): QuoteRequest | undefined {
  return readQuotesFile().quotes.find((q) => q.id === id);
}

export function createQuoteRequest(
  data: Omit<QuoteRequest, "id" | "status" | "createdAt" | "updatedAt">
): QuoteRequest {
  const file = readQuotesFile();
  const now = new Date().toISOString();
  const quote: QuoteRequest = {
    ...data,
    id: `qr_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    status: "new",
    createdAt: now,
    updatedAt: now,
  };
  file.quotes.push(quote);
  writeQuotesFile(file);
  return quote;
}

export function updateQuoteRequest(
  id: string,
  updates: Partial<Pick<QuoteRequest, "status" | "adminNotes">>
): QuoteRequest | undefined {
  const file = readQuotesFile();
  const q = file.quotes.find((x) => x.id === id);
  if (!q) return undefined;
  if (updates.status) {
    const valid: QuoteStatus[] = ["new", "contacted", "demo_scheduled", "won", "lost"];
    if (!valid.includes(updates.status)) throw new Error("Invalid status");
    q.status = updates.status;
  }
  if (updates.adminNotes !== undefined) q.adminNotes = updates.adminNotes;
  q.updatedAt = new Date().toISOString();
  writeQuotesFile(file);
  return q;
}

export function getQuoteStats(): {
  total: number;
  byStatus: Record<QuoteStatus, number>;
  byAudience: Record<QuoteAudience, number>;
} {
  const { quotes } = readQuotesFile();
  const byStatus: Record<QuoteStatus, number> = {
    new: 0, contacted: 0, demo_scheduled: 0, won: 0, lost: 0,
  };
  const byAudience: Record<QuoteAudience, number> = {
    enterprise: 0, university: 0, team: 0, individual: 0,
  };
  for (const q of quotes) {
    byStatus[q.status] = (byStatus[q.status] || 0) + 1;
    byAudience[q.audience] = (byAudience[q.audience] || 0) + 1;
  }
  return { total: quotes.length, byStatus, byAudience };
}
