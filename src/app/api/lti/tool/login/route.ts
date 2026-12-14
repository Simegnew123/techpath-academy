// POST /api/lti/tool/login — LTI 1.3 OIDC third-party-initiated login.
// Canvas/Moodle POST here with iss/client_id/login_hint; we redirect to
// the platform's authorization endpoint with our launch URL as redirect_uri.
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { findLtiPlatformByIssuer, newNonce } from "@/lib/ltiTool";

const STATE_COOKIE = "lti_state";
const STATE_TTL_SEC = 600; // 10 minutes

export async function POST(req: NextRequest) {
  const ct = req.headers.get("content-type") || "";
  let form: Record<string, string> = {};
  if (ct.includes("application/json")) {
    form = (await req.json()) as Record<string, string>;
  } else {
    const f = await req.formData();
    for (const [k, v] of f.entries()) form[k] = String(v);
  }

  const iss = String(form.iss || "");
  const clientId = String(form.client_id || "");
  const loginHint = String(form.login_hint || "");
  const ltiMessageHint = form.lti_message_hint ? String(form.lti_message_hint) : undefined;
  const deploymentId = form.lti_deployment_id ? String(form.lti_deployment_id) : undefined;

  if (!iss || !clientId || !loginHint) {
    return NextResponse.json(
      { error: "Missing required parameters: iss, client_id, login_hint." },
      { status: 400 }
    );
  }

  const platform = findLtiPlatformByIssuer(iss, clientId);
  if (!platform) {
    return NextResponse.json(
      { error: `Unknown platform (iss=${iss}). Ask the TechPath admin to register this LMS.` },
      { status: 401 }
    );
  }
  if (deploymentId && platform.deploymentId && deploymentId !== platform.deploymentId) {
    return NextResponse.json({ error: "Deployment not registered for this platform." }, { status: 401 });
  }

  // Anti-CSRF + anti-replay: state binds the browser; nonce binds the token.
  // SameSite=None in production: the launch POST arrives cross-site from the
  // LMS, so a Lax cookie would never be sent and every launch would fail.
  const state = crypto.randomBytes(24).toString("hex");
  const nonce = newNonce();

  const cookieStore = await cookies();
  cookieStore.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: STATE_TTL_SEC,
  });

  const url = new URL(platform.authEndpoint);
  url.searchParams.set("scope", "openid");
  url.searchParams.set("response_type", "id_token");
  url.searchParams.set("response_mode", "form_post");
  url.searchParams.set("prompt", "none");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", `${req.nextUrl.origin}/api/lti/tool/launch`);
  url.searchParams.set("login_hint", loginHint);
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  if (ltiMessageHint) url.searchParams.set("lti_message_hint", ltiMessageHint);

  return NextResponse.redirect(url, 303);
}
