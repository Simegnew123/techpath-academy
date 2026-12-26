import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readDB, mutate, type User } from "./store";

const SESSION_COOKIE = "lms_session";
const SESSION_DAYS = 30;

export async function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, 10);
}

export function verifyPassword(pw: string, hash: string): boolean {
  return bcrypt.compareSync(pw, hash);
}

/**
 * Bootstrap password used when seeding/creating the admin account.
 * Override via ADMIN_INITIAL_PASSWORD env var — strongly recommended in
 * production so fresh deployments never use a publicly-known default.
 */
export function getAdminInitialPassword(): string {
  return process.env.ADMIN_INITIAL_PASSWORD || "admin123";
}

/** Security-answer used when seeding the admin account. Override via env. */
export function getAdminSecurityAnswer(): string {
  return process.env.ADMIN_SECURITY_ANSWER || "techpath";
}

/** True when the account still authenticates with the bootstrap password. */
export function isDefaultAdminPassword(hash: string): boolean {
  try {
    return bcrypt.compareSync(getAdminInitialPassword(), hash);
  } catch {
    return false;
  }
}

/** Call from a route handler / server action only (sets a cookie). */
export async function createSession(userId: string): Promise<void> {
  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString();
  mutate((db) => {
    db.sessions.push({ token, userId, expiresAt });
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

/** Call from a route handler / server action only. */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    mutate((db) => {
      db.sessions = db.sessions.filter((s) => s.token !== token);
    });
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = readDB();
  const session = db.sessions.find((s) => s.token === token && s.expiresAt > new Date().toISOString());
  if (!session) return null;
  return db.users.find((u) => u.id === session.userId) ?? null;
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}

export async function requireInstructorOrAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "admin" && user.role !== "instructor") redirect("/");
  return user;
}
