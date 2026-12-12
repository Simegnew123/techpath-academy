// /api/admin/sso — Admin management of SSO (OIDC) providers.
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  listSSOProviders, createSSOProvider, updateSSOProvider, deleteSSOProvider,
} from "@/lib/sso";
import type { SSOProviderType, Role } from "@/lib/store";

const PROVIDER_TYPES: SSOProviderType[] = ["azure", "google", "okta", "generic"];

function serialize(p: ReturnType<typeof listSSOProviders>[number]) {
  // Never expose the client secret in list responses
  const { clientSecret, ...rest } = p;
  return { ...rest, hasSecret: Boolean(clientSecret) };
}

// GET /api/admin/sso — list providers (admin only)
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  return NextResponse.json({ providers: listSSOProviders(true).map(serialize) });
}

// POST /api/admin/sso — create provider
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const { name, type, discoveryUrl, clientId, clientSecret, domains, defaultRole, orgId, autoProvision } = body;
  if (!name || !discoveryUrl || !clientId) {
    return NextResponse.json({ error: "Name, discovery URL, and client ID are required." }, { status: 400 });
  }
  if (!PROVIDER_TYPES.includes(type)) {
    return NextResponse.json({ error: `Provider type must be one of: ${PROVIDER_TYPES.join(", ")}.` }, { status: 400 });
  }
  const domainList = String(domains || "")
    .split(",")
    .map((d: string) => d.trim().toLowerCase())
    .filter(Boolean);
  if (domainList.length === 0) {
    return NextResponse.json({ error: "At least one email domain is required." }, { status: 400 });
  }
  if (!/^https?:\/\//.test(discoveryUrl)) {
    return NextResponse.json({ error: "Discovery URL must start with http:// or https://" }, { status: 400 });
  }

  const provider = createSSOProvider({
    name: String(name),
    type,
    discoveryUrl: String(discoveryUrl),
    clientId: String(clientId),
    clientSecret: String(clientSecret || ""),
    domains: domainList,
    defaultRole: (defaultRole || "student") as Role,
    orgId: orgId || undefined,
    autoProvision: Boolean(autoProvision),
    isActive: true,
  });
  return NextResponse.json({ provider: serialize(provider) }, { status: 201 });
}

// PATCH /api/admin/sso — update provider (body: { id, ...updates })
export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  if (!body?.id) return NextResponse.json({ error: "Provider id required." }, { status: 400 });

  const updates: Record<string, unknown> = {};
  for (const field of ["name", "discoveryUrl", "clientId", "orgId", "autoProvision", "isActive"]) {
    if (field in body) updates[field] = body[field];
  }
  if (typeof body.clientSecret === "string" && body.clientSecret.length > 0) updates.clientSecret = body.clientSecret;
  if (typeof body.domains === "string") {
    updates.domains = body.domains.split(",").map((d: string) => d.trim().toLowerCase()).filter(Boolean);
  } else if (Array.isArray(body.domains)) {
    updates.domains = body.domains.map((d: string) => String(d).trim().toLowerCase()).filter(Boolean);
  }
  if (body.defaultRole) updates.defaultRole = body.defaultRole;
  if (body.type && PROVIDER_TYPES.includes(body.type)) updates.type = body.type;

  const updated = updateSSOProvider(String(body.id), updates);
  if (!updated) return NextResponse.json({ error: "Provider not found." }, { status: 404 });
  return NextResponse.json({ provider: serialize(updated) });
}

// DELETE /api/admin/sso?id=xxx
export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Provider id required." }, { status: 400 });
  const deleted = deleteSSOProvider(id);
  if (!deleted) return NextResponse.json({ error: "Provider not found." }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
