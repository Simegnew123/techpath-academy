// /api/auth/sso/authorize — Start an OIDC Authorization Code + PKCE flow.
// GET /api/auth/sso/authorize?provider=<id>
// Redirects the browser to the provider's authorization endpoint.
import { NextRequest, NextResponse } from "next/server";
import { getSSOProvider, getDiscovery, generatePKCE, randomToken } from "@/lib/sso";

export async function GET(req: NextRequest) {
  const providerId = new URL(req.url).searchParams.get("provider");
  if (!providerId) {
    return NextResponse.json({ error: "Provider id required." }, { status: 400 });
  }
  const provider = getSSOProvider(providerId);
  if (!provider || !provider.isActive) {
    return NextResponse.json({ error: "SSO provider not found or inactive." }, { status: 404 });
  }

  let discovery;
  try {
    discovery = await getDiscovery(provider.discoveryUrl);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Discovery document unavailable.";
    return NextResponse.json({ error: message }, { status: 502 });
  }

  const redirectUri = new URL("/api/auth/sso/callback", req.nextUrl.origin).toString();
  const { verifier, challenge } = generatePKCE();
  const state = randomToken(16);
  const nonce = randomToken(16);

  const authorizeUrl = new URL(discovery.authorization_endpoint);
  authorizeUrl.searchParams.set("client_id", provider.clientId);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("scope", "openid email profile");
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("nonce", nonce);
  authorizeUrl.searchParams.set("code_challenge", challenge);
  authorizeUrl.searchParams.set("code_challenge_method", "S256");

  const flowState = Buffer.from(
    JSON.stringify({ state, nonce, verifier, providerId: provider.id })
  ).toString("base64");

  const res = NextResponse.redirect(authorizeUrl.toString());
  res.cookies.set("sso_flow", flowState, {
    httpOnly: true,
    sameSite: "lax", // must be lax so the IdP redirect back keeps the cookie
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600, // 10 minutes
  });
  return res;
}
