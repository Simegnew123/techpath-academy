// PATCH /api/users/me/avatar — set or remove the current user's profile photo.
//
// Accepts one of:
//   { avatar: "" }                              → remove photo
//   { avatar: "https://example.com/me.jpg" }    → external image URL (<= 500 chars)
//   { avatar: "data:image/jpeg;base64,..." }    → inline data URL (<= 400_000 chars)
//
// Stored on the user record (user.avatar) so it shows up on the instructor
// profile, review cards, and anywhere else avatars are rendered.

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { mutate } from "@/lib/store";
import { checkRateLimit } from "@/lib/rateLimit";

const MAX_DATA_URL = 400_000; // ~300 KB binary once base64-decoded
const MAX_URL = 500;

const DATA_URL_RE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const HTTPS_URL_RE = /^https:\/\/\S+$/i;

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const rl = checkRateLimit(`avatar:${user.id}`, {
    windowMs: 15 * 60 * 1000,
    maxRequests: 20,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many updates — try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    );
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body.avatar !== "string") {
    return NextResponse.json({ error: "avatar (string) is required." }, { status: 400 });
  }

  const avatar = body.avatar.trim();

  if (avatar === "") {
    // Remove the photo
    mutate((db) => {
      const u = db.users.find((x) => x.id === user.id);
      if (u) u.avatar = "";
    });
    return NextResponse.json({ ok: true, avatar: "" });
  }

  if (HTTPS_URL_RE.test(avatar)) {
    if (avatar.length > MAX_URL) {
      return NextResponse.json({ error: "Image URL too long." }, { status: 422 });
    }
    mutate((db) => {
      const u = db.users.find((x) => x.id === user.id);
      if (u) u.avatar = avatar;
    });
    return NextResponse.json({ ok: true, avatar });
  }

  if (DATA_URL_RE.test(avatar)) {
    if (avatar.length > MAX_DATA_URL) {
      return NextResponse.json(
        { error: "Image too large — please use a smaller photo (max ~300 KB)." },
        { status: 422 }
      );
    }
    mutate((db) => {
      const u = db.users.find((x) => x.id === user.id);
      if (u) u.avatar = avatar;
    });
    return NextResponse.json({ ok: true, avatar });
  }

  return NextResponse.json(
    { error: "Invalid avatar. Use an https:// image URL or an image data URL." },
    { status: 422 }
  );
}
