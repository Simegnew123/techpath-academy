import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getOrganizations,
  createOrganization,
  updateOrganization,
  getOrganizationById,
  computePostureScore,
} from "@/lib/enterprise";

// GET /api/admin/organizations — list tenants (admin only)
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const organizations = getOrganizations().map((o) => ({
    ...o,
    posture: computePostureScore(o.id),
  }));
  return NextResponse.json({ organizations, count: organizations.length });
}

// POST /api/admin/organizations — provision a tenant (admin only)
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const body = await req.json();
  if (!body.name || !body.subdomain) {
    return NextResponse.json({ error: "name and subdomain required" }, { status: 400 });
  }
  const sub = String(body.subdomain).toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (!sub) return NextResponse.json({ error: "invalid subdomain" }, { status: 400 });

  const org = createOrganization({
    name: body.name,
    subdomain: sub,
    serviceTier: body.serviceTier,
    slaLevel: body.slaLevel,
    advisoryHoursMonthly: body.advisoryHoursMonthly,
    seats: body.seats,
    primaryColor: body.primaryColor,
    loginBanner: body.loginBanner,
  });
  return NextResponse.json({ organization: org }, { status: 201 });
}

// PATCH /api/admin/organizations — update tenant branding/tier/SLA (admin only)
export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const body = await req.json();
  if (!body.id || !getOrganizationById(body.id)) {
    return NextResponse.json({ error: "organization not found" }, { status: 404 });
  }
  const { id, ...updates } = body;
  updateOrganization(id, updates);
  return NextResponse.json({ success: true });
}
