// /api/admin/api-keys — Create, list, and revoke API keys (admin only).
// The plaintext key is returned exactly once, at creation time.
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAPIKey, listAPIKeys, revokeAPIKey, API_KEY_SCOPES } from "@/lib/apiKeys";

const VALID_SCOPES = new Set<string>(API_KEY_SCOPES.map((s) => s.value));

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  return NextResponse.json({
    keys: listAPIKeys().map(({ keyHash, ...rest }) => rest), // never expose hashes
    scopes: API_KEY_SCOPES,
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  if (!body?.name) return NextResponse.json({ error: "Key name is required." }, { status: 400 });

  const requested: string[] = Array.isArray(body.scopes) ? body.scopes : [];
  const scopes = requested.filter((s) => VALID_SCOPES.has(s));
  if (scopes.length === 0) {
    return NextResponse.json({ error: "At least one valid scope is required." }, { status: 400 });
  }

  const { apiKey, plaintext } = createAPIKey({
    name: String(body.name).slice(0, 100),
    scopes,
    orgId: body.orgId || undefined,
    userId: user.id,
  });
  // plaintext is shown once — it is NOT persisted anywhere
  return NextResponse.json({ apiKey, plaintext }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Key id required." }, { status: 400 });
  const revoked = revokeAPIKey(id);
  if (!revoked) return NextResponse.json({ error: "Key not found or already revoked." }, { status: 404 });
  return NextResponse.json({ revoked: true });
}
