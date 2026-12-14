// POST /api/lti/tool/launch — receive the LTI 1.3 launch (id_token).
// Verifies the RS256-signed token against the platform's JWKS, JIT-provisions
// the user, enrolls them in the mapped course, and redirects into the course.
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { verifyIdToken } from "@/lib/sso";
import { findLtiPlatformByIssuer, consumeNonce } from "@/lib/ltiTool";
import { upsertLtiUser } from "@/lib/ltiTool";
import { createSession } from "@/lib/auth";
import { enroll, getCourseById } from "@/lib/courses";

const STATE_COOKIE = "lti_state";
const ROLES_CLAIM = "https://purl.imsglobal.org/spec/lti/claim/roles";
const DEPLOYMENT_CLAIM = "https://purl.imsglobal.org/spec/lti/claim/deployment_id";

type LtiTokenPayload = {
  iss?: string;
  aud?: string | string[];
  sub?: string;
  nonce?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  email?: string;
  [ROLES_CLAIM]?: string[];
  [DEPLOYMENT_CLAIM]?: string;
};

export async function POST(req: NextRequest) {
  const ct = req.headers.get("content-type") || "";
  let form: Record<string, string> = {};
  if (ct.includes("application/json")) {
    form = (await req.json()) as Record<string, string>;
  } else {
    const f = await req.formData();
    for (const [k, v] of f.entries()) form[k] = String(v);
  }

  const idToken = String(form.id_token || "");
  const state = String(form.state || "");
  if (!idToken || !state) {
    return NextResponse.json({ error: "Missing id_token or state." }, { status: 400 });
  }

  // 1) state must match the cookie we set at login initiation
  const cookieStore = await cookies();
  if (cookieStore.get(STATE_COOKIE)?.value !== state) {
    return NextResponse.json(
      { error: "Invalid launch state. Restart the launch from your LMS." },
      { status: 400 }
    );
  }

  // 2) peek at the unverified iss/client_id to find the platform
  const [, payloadB64] = idToken.split(".");
  let unverified: LtiTokenPayload;
  try {
    unverified = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return NextResponse.json({ error: "Malformed id_token." }, { status: 400 });
  }

  const aud = unverified.aud;
  const clientId = Array.isArray(aud) ? String(aud[0]) : String(aud || "");
  const iss = String(unverified.iss || "");
  if (!iss || !clientId) {
    return NextResponse.json({ error: "id_token missing iss/aud." }, { status: 400 });
  }

  const platform = findLtiPlatformByIssuer(iss, clientId);
  if (!platform) {
    return NextResponse.json({ error: `Unknown platform (iss=${iss}).` }, { status: 401 });
  }

  // 3) verify signature + claims (iss, aud, exp, nonce)
  let payload: LtiTokenPayload;
  try {
    payload = (await verifyIdToken(idToken, {
      jwksUri: platform.jwksUrl,
      issuer: platform.iss,
      audience: platform.clientId,
    })) as unknown as LtiTokenPayload;
  } catch (e) {
    return NextResponse.json(
      { error: `Launch verification failed: ${e instanceof Error ? e.message : "unknown"}` },
      { status: 401 }
    );
  }

  // 4) nonce single-use (replay protection)
  if (!payload.nonce || !consumeNonce(payload.nonce)) {
    return NextResponse.json({ error: "Replayed or unknown nonce." }, { status: 401 });
  }

  // 5) JIT provision + session + enroll
  const email = String(payload.email || "").trim().toLowerCase();
  const sub = String(payload.sub || "");
  if (!sub) {
    return NextResponse.json({ error: "id_token missing sub claim." }, { status: 400 });
  }
  const displayName = payload.name ||
    [payload.given_name, payload.family_name].filter(Boolean).join(" ") ||
    email.split("@")[0] || `LTI user ${sub.slice(0, 8)}`;

  if (!email) {
    return NextResponse.json(
      { error: "Your LMS did not send an email claim. Enable email sharing in the LMS privacy settings, then relaunch." },
      { status: 400 }
    );
  }

  const user = await upsertLtiUser(platform, email, displayName, payload[ROLES_CLAIM]);

  // invalidate the one-time state cookie
  cookieStore.delete(STATE_COOKIE);

  await createSession(user.id);

  // enroll into the mapped course if not already enrolled
  const course = getCourseById(platform.courseId);
  if (course) {
    enroll(user.id, course.id, `lti:${platform.id}`);
  }

  const target = course ? `/courses/${course.slug}` : "/dashboard";
  return NextResponse.redirect(new URL(target, req.nextUrl.origin), 303);
}
