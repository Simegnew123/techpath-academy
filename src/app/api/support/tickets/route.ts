import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getTickets,
  createTicket,
  getUserOrgId,
  getOrganizationById,
  runEscalationSweep,
  type TicketPriority,
  type TicketStatus,
} from "@/lib/enterprise";

// GET /api/support/tickets — list tickets scoped to the caller's organization
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = (searchParams.get("status") || undefined) as TicketStatus | undefined;
  const priority = (searchParams.get("priority") || undefined) as TicketPriority | undefined;
  const scope = searchParams.get("scope") || "mine"; // "mine" | "org"
  const sweep = searchParams.get("sweep") === "true";
  if (sweep) runEscalationSweep();

  const isStaff = user.role === "admin" || user.role === "instructor" || user.role === "teaching_assistant";
  const orgId = getUserOrgId(user.id) || undefined;

  const tickets = isStaff && scope === "org"
    ? getTickets({ orgId, status, priority })
    : getTickets({ requesterId: user.id, status, priority });

  const organization = orgId ? getOrganizationById(orgId) : null;
  return NextResponse.json({ tickets, count: tickets.length, organization, isStaff });
}

// POST /api/support/tickets — open a new ticket
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  if (!body.subject) return NextResponse.json({ error: "subject required" }, { status: 400 });

  const orgId = getUserOrgId(user.id);
  if (!orgId) return NextResponse.json({ error: "No organization associated with account" }, { status: 400 });
  const org = getOrganizationById(orgId);

  const priority: TicketPriority = (["P1", "P2", "P3", "P4"] as const).includes(body.priority) ? body.priority : "P3";

  const ticket = createTicket({
    orgId,
    requesterId: user.id,
    requesterName: user.name,
    priority,
    category: body.category || "other",
    subject: body.subject,
    body: body.body || "",
  });

  return NextResponse.json({ ticket, organization: org ? { name: org.name, slaLevel: org.slaLevel } : null }, { status: 201 });
}
