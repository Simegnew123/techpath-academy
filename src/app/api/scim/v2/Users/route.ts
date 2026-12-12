// /api/scim/v2/Users — SCIM 2.0 (RFC 7644) user provisioning.
// Auth: Authorization: Bearer <API key> with the "scim" scope.
// Supports: list (with filter), create.
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { readDB, mutate, uid, nowISO } from "@/lib/store";
import { authenticateAPIKey, hasScope } from "@/lib/apiKeys";

function scimError(status: number, detail: string) {
  return NextResponse.json(
    { schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status, detail },
    { status }
  );
}

function toSCIMUser(u: {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  deactivatedAt?: string;
  orgId?: string;
}) {
  return {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    id: u.id,
    userName: u.email,
    active: !u.deactivatedAt,
    name: { formatted: u.name, givenName: u.name.split(" ")[0] || u.name, familyName: u.name.split(" ").slice(1).join(" ") },
    displayName: u.name,
    emails: [{ value: u.email, type: "work", primary: true }],
    "urn:ietf:params:scim:schemas:extension:enterprise:2.0:User": {
      employeeNumber: u.id,
      department: u.orgId || undefined,
    },
    meta: { resourceType: "User", created: u.createdAt, location: `/api/scim/v2/Users/${u.id}` },
    role: u.role,
  };
}

// GET /api/scim/v2/Users?filter=userName eq "user@example.com"&count=100&startIndex=1
export async function GET(req: NextRequest) {
  const principal = authenticateAPIKey(req.headers.get("authorization"));
  if (!principal || !hasScope(principal, "scim")) return scimError(401, "Unauthorized: valid API key with scim scope required.");

  const params = new URL(req.url).searchParams;
  const filter = params.get("filter") || "";
  const count = Math.min(parseInt(params.get("count") || "100", 10) || 100, 200);
  const startIndex = Math.max(parseInt(params.get("startIndex") || "1", 10) || 1, 1);

  let users = readDB().users;
  // Support the common Azure AD/Okta filter: userName eq "x@y.z" (also email eq / emails.value eq)
  const eqMatch = /(\w+(?:\.\w+)?)\s+eq\s+"([^"]+)"/i.exec(filter);
  if (eqMatch) {
    const [, attr, value] = eqMatch;
    const needle = value.toLowerCase();
    users = users.filter((u) => {
      switch (attr.toLowerCase()) {
        case "username":
        case "email":
        case "emails.value":
        case "emailaddress":
          return u.email.toLowerCase() === needle;
        case "id":
          return u.id === value;
        case "displayname":
          return u.name.toLowerCase() === needle;
        default:
          return false;
      }
    });
  }

  const total = users.length;
  const slice = users.slice((startIndex - 1) * count, (startIndex - 1) * count + count);
  return NextResponse.json({
    schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
    totalResults: total,
    startIndex,
    itemsPerPage: slice.length,
    Resources: slice.map(toSCIMUser),
  });
}

// POST /api/scim/v2/Users — create a user (provisioned by HRIS/IdP sync)
export async function POST(req: NextRequest) {
  const principal = authenticateAPIKey(req.headers.get("authorization"));
  if (!principal || !hasScope(principal, "scim")) return scimError(401, "Unauthorized: valid API key with scim scope required.");

  const body = await req.json().catch(() => null);
  if (!body) return scimError(400, "Invalid JSON body.");

  const userName = String(body.userName || body.emails?.[0]?.value || "").trim().toLowerCase();
  if (!userName || !userName.includes("@")) return scimError(400, "userName (email) is required.");

  const existing = readDB().users.find((u) => u.email.toLowerCase() === userName);
  if (existing) return scimError(409, `User ${userName} already exists.`);

  const displayName = String(body.displayName || body.name?.formatted || userName.split("@")[0]);
  const role = String(body.role || "student");
  const allowedRoles = ["student", "instructor", "admin", "teaching_assistant", "auditor"];
  if (!allowedRoles.includes(role)) return scimError(400, `Invalid role "${role}". Allowed: ${allowedRoles.join(", ")}.`);

  const user = {
    id: uid(),
    name: displayName,
    email: userName,
    passwordHash: bcrypt.hashSync(crypto.randomBytes(24).toString("hex"), 10), // random password; login via SSO or admin reset
    role: role as import("@/lib/store").Role,
    createdAt: nowISO(),
  };
  mutate((db) => db.users.push(user));
  return NextResponse.json(toSCIMUser(user), { status: 201 });
}
