// /api/auth/sso/callback — OIDC callback: exchange code, verify ID token, JIT provision, create session.
// GET /api/auth/sso/callback?code=...&state=...
import { NextRequest, NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import {
  getSSOProvider, getDiscovery, verifyIdToken, upsertSSOUser, randomToken,
} from "@/lib/sso";
import { checkRateLimit, RATE_LIMITS, getClientIP } from "@/lib/rateLimit";

function fail(origin: string, reason: string): NextResponse {
  const url = new URL("/login", origin);
  url.searchParams.set("sso_error", reason);
  return NextResponse.redirect(url.toString());
}

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const rl = checkRateLimit(`sso-callback:${getClientIP(req)}`, RATE_LIMITS.api);
  if (!rl.allowed) return fail(origin, "Too many SSO attempts. Try again in a few minutes.");

  const params = new URL(req.url).searchParams;
  if (params.get("error")) {
    return fail(origin, `Provider rejected the login: ${params.get("error_description") || params.get("error")}`);
  }
  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) return fail(origin, "Missing authorization code.");

  // Restore the flow state (provider, PKCE verifier, nonce) from the cookie
  const flowCookie = req.cookies.get("sso_flow")?.value;
  if (!flowCookie) return fail(origin, "SSO session expired. Please try again.");
  let flow: { state: string; nonce: string; verifier: string; providerId: string };
  try {
    flow = JSON.parse(Buffer.from(flowCookie, "base64").toString("utf8"));
  } catch {
    return fail(origin, "Invalid SSO state.");
  }
  if (flow.state !== state) return fail(origin, "SSO state mismatch (possible CSRF). Please try again.");

  const provider = getSSOProvider(flow.providerId);
  if (!provider || !provider.isActive) return fail(origin, "SSO provider not found or inactive.");

  let discovery;
  try {
    discovery = await getDiscovery(provider.discoveryUrl);
  } catch {
    return fail(origin, "Provider discovery document unavailable.");
  }

  // Exchange the authorization code for tokens (client_secret_post + PKCE verifier)
  const redirectUri = new URL("/api/auth/sso/callback", origin).toString();
  const tokenRes = await fetch(discovery.token_endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: provider.clientId,
      client_secret: provider.clientSecret,
      code_verifier: flow.verifier,
    }),
  });
  if (!tokenRes.ok) {
    const detail = await tokenRes.text().catch(() => "");
    console.error(`[sso] Token exchange failed (${tokenRes.status}):`, detail.slice(0, 500));
    return fail(origin, "Could not complete sign-in (token exchange failed).");
  }
  const tokens = (await tokenRes.json()) as { id_token?: string; access_token?: string; error?: string };
  if (tokens.error || !tokens.id_token) {
    return fail(origin, `Provider did not return an ID token (${tokens.error || "missing id_token"}).`);
  }

  // Verify the ID token (signature, issuer, audience, nonce)
  let claims;
  try {
    claims = await verifyIdToken(tokens.id_token, {
      jwksUri: discovery.jwks_uri,
      issuer: discovery.issuer,
      audience: provider.clientId,
      nonce: flow.nonce,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "ID token verification failed.";
    console.error("[sso] ID token verification failed:", message);
    return fail(origin, "Sign-in could not be verified.");
  }

  const email = String(claims.email || "").trim().toLowerCase();
  if (!email) return fail(origin, "Provider did not return an email address.");

  // Find or provision the local user
  let user;
  try {
    user = upsertSSOUser(provider, email, String(claims.name || claims.preferred_username || ""));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Account provisioning failed.";
    return fail(origin, message);
  }

  // Log the SSO login into the audit trail
  try {
    const { logSSOEvent } = await import("@/lib/sso");
    logSSOEvent(user.id, user.name, "SSO_LOGIN", `SSO login via ${provider.name} (${provider.type}) for ${email}`);
  } catch {
    // audit logging is best-effort
  }

  // Create the LMS session (same cookie as password login)
  await createSession(user.id);

  const res = NextResponse.redirect(new URL("/dashboard", origin).toString());
  res.cookies.delete("sso_flow");
  return res;
}
