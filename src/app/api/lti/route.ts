// LTI 1.3 endpoints: JWKS (key discovery) + Auth (id_token issuance)
import { NextRequest, NextResponse } from "next/server";
import { getJWKS, buildLTIIdToken } from "@/lib/lti";
import { readDB } from "@/lib/store";

// GET /api/lti/jwks — public JWKS endpoint for LTI key discovery
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  // If path includes /auth, handle OIDC auth response
  if (searchParams.get("lti_auth") === "true") {
    return handleAuth(req);
  }

  // Default: return JWKS
  const jwks = getJWKS();
  return NextResponse.json(jwks, {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}

// POST /api/lti/auth — OIDC auth endpoint
// The tool provider calls this after OIDC login initiation.
// We validate the request and return a signed id_token.
async function handleAuth(req: NextRequest): Promise<NextResponse> {
  let body: Record<string, string> = {};
  try {
    body = await req.json();
  } catch {
    // Try form-encoded
    const text = await req.text();
    body = Object.fromEntries(new URLSearchParams(text));
  }

  const {
    client_id,
    login_hint,
    nonce,
    redirect_uri,
    state,
  } = body;

  if (!client_id || !login_hint || !redirect_uri) {
    return NextResponse.json(
      { error: "Missing required OIDC parameters." },
      { status: 400 }
    );
  }

  // Decode login_hint to get user/tool/course context
  let ctx: { uid: string; tid: string; cid: string };
  try {
    ctx = JSON.parse(Buffer.from(login_hint, "base64url").toString("utf8"));
  } catch {
    return NextResponse.json({ error: "Invalid login_hint." }, { status: 400 });
  }

  const db = readDB();
  const user = db.users.find((u) => u.id === ctx.uid);
  if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });

  const course = db.courses.find((c) => c.id === ctx.cid);
  const platformIss = process.env.NEXT_PUBLIC_BASE_URL || `https://${req.headers.get("host")}`;

  const idToken = buildLTIIdToken(
    {
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      userRole: user.role as "student" | "instructor" | "admin",
      courseId: ctx.cid,
      courseTitle: course?.title || "",
      toolId: ctx.tid,
      toolName: "",
      deploymentId: client_id,
      loginUrl: "",
      platformIss,
      targetLinkUri: redirect_uri,
    },
    nonce || crypto.randomUUID()
  );

  // Return as form post (LTI 1.3 uses form_post response mode)
  return new NextResponse(
    `<!html><body onload="document.forms[0].submit()">
      <form method="POST" action="${redirect_uri}">
        <input type="hidden" name="id_token" value="${idToken}" />
        <input type="hidden" name="state" value="${state || ""}" />
      </form>
    </body></html>`,
    { headers: { "Content-Type": "text/html" } }
  );
}
