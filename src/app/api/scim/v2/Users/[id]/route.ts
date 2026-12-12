// /api/scim/v2/Users/[id] — SCIM 2.0 single-user operations: get, patch (activate/deactivate/update), delete.
import { NextRequest, NextResponse } from "next/server";
import { readDB, mutate } from "@/lib/store";
import { authenticateAPIKey, hasScope } from "@/lib/apiKeys";
import { nowISO } from "@/lib/store";

function scimError(status: number, detail: string) {
  return NextResponse.json(
    { schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status, detail },
    { status }
  );
}

function toSCIMUser(u: { id: string; name: string; email: string; role: string; createdAt: string; deactivatedAt?: string; orgId?: string }) {
  return {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    id: u.id,
    userName: u.email,
    active: !u.deactivatedAt,
    name: { formatted: u.name, givenName: u.name.split(" ")[0] || u.name, familyName: u.name.split(" ").slice(1).join(" ") },
    displayName: u.name,
    emails: [{ value: u.email, type: "work", primary: true }],
    role: u.role,
    meta: { resourceType: "User", created: u.createdAt, location: `/api/scim/v2/Users/${u.id}` },
  };
}

// GET /api/scim/v2/Users/:id
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const principal = authenticateAPIKey(req.headers.get("authorization"));
  if (!principal || !hasScope(principal, "scim")) return scimError(401, "Unauthorized: valid API key with scim scope required.");

  const { id } = await params;
  const user = readDB().users.find((u) => u.id === id || u.email.toLowerCase() === id.toLowerCase());
  if (!user) return scimError(404, `User ${id} not found.`);
  return NextResponse.json(toSCIMUser(user));
}

// PATCH /api/scim/v2/Users/:id — { Operations: [{ op: "replace", path: "active", value: false }] }
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const principal = authenticateAPIKey(req.headers.get("authorization"));
  if (!principal || !hasScope(principal, "scim")) return scimError(401, "Unauthorized: valid API key with scim scope required.");

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body?.Operations) return scimError(400, "Missing Operations array.");

  const user = readDB().users.find((u) => u.id === id || u.email.toLowerCase() === id.toLowerCase());
  if (!user) return scimError(404, `User ${id} not found.`);

  mutate((db) => {
    const u = db.users.find((x) => x.id === user.id);
    if (!u) return;
    for (const op of body.Operations) {
      const path = String(op.path || "").toLowerCase();
      const value = op.value;
      if (path === "active" || path === "urn:ietf:params:scim:schemas:extension:enterprise:2.0:user:active") {
        u.deactivatedAt = value === false || value === "false" ? nowISO() : undefined;
      } else if (path.includes("displayname") || path.includes("name")) {
        if (typeof value === "string") u.name = value;
        else if (value?.formatted) u.name = String(value.formatted);
        else if (value?.givenName) u.name = `${value.givenName} ${value.familyName || ""}`.trim();
      } else if (path.includes("role")) {
        const allowed = ["student", "instructor", "admin", "teaching_assistant", "auditor"];
        const newRole = typeof value === "string" ? value : value?.value;
        if (allowed.includes(newRole)) u.role = newRole;
      }
    }
  });

  const updated = readDB().users.find((u) => u.id === user.id);
  return NextResponse.json(toSCIMUser(updated!));
}

// DELETE /api/scim/v2/Users/:id — deactivate (soft delete)
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const principal = authenticateAPIKey(req.headers.get("authorization"));
  if (!principal || !hasScope(principal, "scim")) return scimError(401, "Unauthorized: valid API key with scim scope required.");

  const { id } = await params;
  const user = readDB().users.find((u) => u.id === id || u.email.toLowerCase() === id.toLowerCase());
  if (!user) return scimError(404, `User ${id} not found.`);

  mutate((db) => {
    const u = db.users.find((x) => x.id === user.id);
    if (u) u.deactivatedAt = nowISO();
  });
  return new NextResponse(null, { status: 204 });
}
