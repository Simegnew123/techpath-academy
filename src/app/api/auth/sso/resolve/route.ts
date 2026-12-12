// /api/auth/sso/resolve — Public: resolve an email domain to an SSO provider, and list active providers.
// Used by the login page to show "Continue with <Company> SSO" buttons.
import { NextRequest, NextResponse } from "next/server";
import { resolveProviderForEmail, listSSOProviders } from "@/lib/sso";

export async function GET(req: NextRequest) {
  const email = new URL(req.url).searchParams.get("email");
  const providers = listSSOProviders().map((p) => ({
    id: p.id,
    name: p.name,
    type: p.type,
    domains: p.domains,
  }));

  if (!email) {
    return NextResponse.json({ providers, provider: null });
  }
  const provider = resolveProviderForEmail(email);
  return NextResponse.json({
    providers,
    provider: provider ? { id: provider.id, name: provider.name, type: provider.type } : null,
  });
}
