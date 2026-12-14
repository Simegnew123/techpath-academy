import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getInstructorEarnings,
  getInstructorWithdrawals,
  requestWithdrawal,
  processWithdrawal,
  getAllEarnings,
  getWithdrawals,
} from "@/lib/revenue";
import { createNotification } from "@/lib/store";

// GET /api/revenue — instructor: own earnings + withdrawals; admin: everything
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (user.role === "admin") {
    return NextResponse.json({
      earnings: getAllEarnings(),
      withdrawals: getWithdrawals(),
    });
  }

  const { summary, earnings } = getInstructorEarnings(user.id);
  return NextResponse.json({
    summary,
    earnings,
    withdrawals: getInstructorWithdrawals(user.id),
  });
}

// POST /api/revenue — instructor requests a payout of accrued balance
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const { method, destination } = body;
  const result = requestWithdrawal(user.id, String(method || ""), String(destination || ""));

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

  createNotification({
    userId: user.id,
    type: "payment",
    title: "💸 Payout requested",
    message: `Your payout request of ${result.withdrawal.amount} via ${result.withdrawal.method} is being processed.`,
    link: "/revenue",
  });

  return NextResponse.json({ withdrawal: result.withdrawal }, { status: 201 });
}

// PATCH /api/revenue — admin approves (paid) or rejects a withdrawal
export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access required." }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const { withdrawalId, decision, note } = body;
  if (!withdrawalId || !["paid", "rejected"].includes(decision)) {
    return NextResponse.json({ error: "withdrawalId and decision (paid/rejected) required." }, { status: 400 });
  }

  const result = processWithdrawal(withdrawalId, user.id, decision, note ? String(note) : undefined);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

  createNotification({
    userId: result.withdrawal.instructorId,
    type: "payment",
    title: decision === "paid" ? "✅ Payout sent" : "❌ Payout rejected",
    message:
      decision === "paid"
        ? `Your payout of ${result.withdrawal.amount} has been sent via ${result.withdrawal.method}.`
        : `Your payout request was rejected. ${note || "Please contact support."}`,
    link: "/revenue",
  });

  return NextResponse.json({ withdrawal: result.withdrawal });
}
