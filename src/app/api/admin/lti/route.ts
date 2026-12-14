// GET/POST /api/admin/lti — manage LTI 1.3 platform registrations (admin).
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listLtiPlatforms, createLtiPlatform } from "@/lib/ltiTool";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  return NextResponse.json({ platforms: listLtiPlatforms() });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid body." }, { status: 400 });
  }

  const str = (k: string, max = 500) => String(body[k] || "").trim().slice(0, max);
  const platform = {
    name: str("name", 200),
    iss: str("iss"),
    clientId: str("clientId", 200),
    authEndpoint: str("authEndpoint"),
    jwksUrl: str("jwksUrl"),
    deploymentId: str("deploymentId", 200),
    courseId: str("courseId", 100),
  };

  for (const [k, v] of Object.entries(platform)) {
    if (!v) {
      return NextResponse.json({ error: `Field "${k}" is required.` }, { status: 400 });
    }
  }
  // URLs sanity
  for (const k of ["iss", "authEndpoint", "jwksUrl"] as const) {
    try {
      new URL(platform[k]);
    } catch {
      return NextResponse.json({ error: `Field "${k}" must be a valid URL.` }, { status: 400 });
    }
  }

  const created = createLtiPlatform(platform);
  return NextResponse.json({ platform: created });
}
