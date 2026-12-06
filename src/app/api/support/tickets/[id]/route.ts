import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getTicketById,
  getTicketMessages,
  updateTicket,
  addTicketMessage,
  getUserOrgId,
  type TicketStatus,
} from "@/lib/enterprise";

// GET /api/support/tickets/[id]
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const ticket = getTicketById(id);
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });

  const isStaff = user.role === "admin" || user.role === "instructor" || user.role === "teaching_assistant";
  const isOwner = ticket.requesterId === user.id;
  if (!isStaff && !isOwner) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const messages = getTicketMessages(id, isStaff);
  return NextResponse.json({ ticket, messages });
}

// PATCH /api/support/tickets/[id] — update status/priority/tier/assignment (staff only)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const ticket = getTicketById(id);
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });

  const isStaff = user.role === "admin" || user.role === "instructor" || user.role === "teaching_assistant";
  const isOwner = ticket.requesterId === user.id;
  const body = await req.json();

  // Owners may only close/reopen their own ticket; staff may change anything.
  if (!isStaff) {
    if (!isOwner) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    const allowed: TicketStatus[] = ["closed", "open"];
    if (!allowed.includes(body.status)) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    updateTicket(id, { status: body.status });
    return NextResponse.json({ success: true });
  }

  const updates: Record<string, unknown> = {};
  for (const k of ["status", "priority", "tier", "assignedAgentId", "assignedAgentName", "category"]) {
    if (body[k] !== undefined) updates[k] = body[k];
  }
  if (updates.priority && !ticket.firstResponseAt) {
    // recompute SLA if priority changed pre-response
    const { computeSla } = await import("@/lib/enterprise");
    const s = computeSla(updates.priority as never, ticket.createdAt);
    updates.slaResponseDue = s.slaResponseDue;
    updates.slaResolutionDue = s.slaResolutionDue;
  }
  const updated = updateTicket(id, updates);
  return NextResponse.json({ success: true, ticket: updated });
}

// POST /api/support/tickets/[id] — add a reply / internal note
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const ticket = getTicketById(id);
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });

  const isStaff = user.role === "admin" || user.role === "instructor" || user.role === "teaching_assistant";
  const isOwner = ticket.requesterId === user.id;
  if (!isStaff && !isOwner) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const body = await req.json();
  if (!body.body) return NextResponse.json({ error: "body required" }, { status: 400 });

  const msg = addTicketMessage({
    ticketId: id,
    senderId: user.id,
    senderName: user.name,
    body: body.body,
    isInternalNote: isStaff ? !!body.isInternalNote : false,
  });
  return NextResponse.json({ message: msg }, { status: 201 });
}
