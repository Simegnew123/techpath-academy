// instructors.ts — Professional instructor profiles & public aggregates.
//
// Self-contained data layer backed by data/instructor-profiles.json
// and data/instructor-questions.json (same isolation pattern as
// experts.ts — never touches store.ts writes).
// Import from server components and route handlers only (uses fs).

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { readDB as readMainDB } from "./store";
import { getSessions, getRegistrationCount } from "./lmsModules";
import { getLabToolsForCourse } from "./labTools";
import { buildCourseCardData } from "./courseData";
import type { CourseCardData } from "@/components/CourseCard";
import { isVerifiedExpert } from "./experts";

// ---------------------------------------------------------------
// Types
// ---------------------------------------------------------------

export type InstructorProfile = {
  id: string;
  userId: string;              // FK -> users.id (must exist)
  slug: string;                // URL slug, ^[a-z0-9-]{2,60}$
  headline: string;            // e.g. "Networking, Telecom & Cybersecurity Instructor"
  specialties: string[];       // e.g. ["Networking", "Cybersecurity"]
  yearsExperience: number;
  languages: string[];         // e.g. ["English", "Amharic"]
  availabilityNote: string;    // e.g. "Office hours Tue/Thu 18:00 EAT"
  bookingEnabled: boolean;     // show "Book Live Session" CTA
  calendlyUrl: string | null;  // optional external booking link
  teachingPhilosophy?: string; // short philosophy blurb (<= 600 chars)
  certifications?: string[];   // e.g. ["CCNA", "CEH"] (<= 10 x 80 chars)
  createdAt: string;
  updatedAt: string;
};

export type InstructorReviewItem = {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  studentName: string;
  courseTitle: string;
  courseSlug: string;
};

export type InstructorSessionItem = {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  timezone: string;
  capacity: number;
  registeredCount: number;
  seatsRemaining: number;
  category: string;
  meetingPlatform: string;
};

export type InstructorLabItem = {
  id: string;
  name: string;
  description: string;
  category: string;
  type: string;
  icon: string;
  expectedMinutes: number;
  courseTitle: string;
  courseSlug: string;
};

// ── Q&A ("Ask the Instructor") with moderation ──

export type InstructorQuestionStatus = "pending" | "published" | "hidden";

export type InstructorQuestion = {
  id: string;
  instructorUserId: string;                  // owner (denormalized for authz)
  slug: string;                              // profile slug when asked
  userId: string;                            // asker
  userName: string;                          // asker display name (denormalized)
  question: string;                          // 10..600 chars
  answer: string | null;                     // <= 1500 chars
  status: InstructorQuestionStatus;          // pending | published | hidden
  createdAt: string;
  answeredAt: string | null;
};

export type PublicQuestionItem = {
  id: string;
  userName: string;
  question: string;
  answer: string;
  createdAt: string;
  answeredAt: string;
};

export type InstructorStats = {
  courseCount: number;
  studentCount: number;        // total enrollments across their courses
  reviewCount: number;
  averageRating: number;       // 0 when no reviews
  upcomingSessionCount: number;
};

export type InstructorPublicData = {
  profile: InstructorProfile;
  name: string;
  title: string;               // User.title, e.g. "Founder & Lead Instructor"
  bio: string;                 // User.bio
  avatar: string | null;       // User.avatar
  verified: boolean;           // verified-expert program status
  courses: CourseCardData[];   // published, non-archived
  stats: InstructorStats;
  reviews: InstructorReviewItem[];
  ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number>;
  upcomingSessions: InstructorSessionItem[];
  labs: InstructorLabItem[];
  questions: PublicQuestionItem[]; // published Q&A, newest first
};

// ---------------------------------------------------------------
// Storage — data/instructor-profiles.json + data/instructor-questions.json
// ---------------------------------------------------------------

const DATA_DIR = path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "instructor-profiles.json");
const QUESTIONS_FILE = path.join(DATA_DIR, "instructor-questions.json");

type ProfilesFile = { profiles: InstructorProfile[] };
type QuestionsFile = { questions: InstructorQuestion[] };

function uid(): string {
  return crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function nowISO(): string {
  return new Date().toISOString();
}

function readProfiles(): InstructorProfile[] {
  try {
    const raw = fs.readFileSync(FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<ProfilesFile>;
    return Array.isArray(parsed.profiles) ? parsed.profiles : [];
  } catch {
    return [];
  }
}

function writeProfiles(profiles: InstructorProfile[]): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ profiles }, null, 2));
}

function readQuestions(): InstructorQuestion[] {
  try {
    const raw = fs.readFileSync(QUESTIONS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<QuestionsFile>;
    return Array.isArray(parsed.questions) ? parsed.questions : [];
  } catch {
    return [];
  }
}

function writeQuestions(questions: InstructorQuestion[]): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(QUESTIONS_FILE, JSON.stringify({ questions }, null, 2));
}

// ---------------------------------------------------------------
// Validation (shared by API + seed)
// ---------------------------------------------------------------

export const SLUG_PATTERN = /^[a-z0-9-]{2,60}$/;

export function validateProfileInput(input: {
  slug?: unknown;
  headline?: unknown;
  specialties?: unknown;
  yearsExperience?: unknown;
  languages?: unknown;
  availabilityNote?: unknown;
  calendlyUrl?: unknown;
  bookingEnabled?: unknown;
  teachingPhilosophy?: unknown;
  certifications?: unknown;
}): { ok: true; value: Omit<InstructorProfile, "id" | "userId" | "createdAt" | "updatedAt"> } | { ok: false; error: string } {
  const slug = String(input.slug || "").trim().toLowerCase();
  if (!SLUG_PATTERN.test(slug)) {
    return { ok: false, error: "Slug must be 2-60 chars: lowercase letters, numbers, hyphens." };
  }
  const headline = String(input.headline || "").trim().slice(0, 120);
  if (headline.length < 4) {
    return { ok: false, error: "Headline must be at least 4 characters." };
  }
  const specialties = (Array.isArray(input.specialties) ? input.specialties : [])
    .map((s) => String(s).trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 12);
  if (specialties.length === 0) {
    return { ok: false, error: "Add at least one specialty." };
  }
  const yearsExperience = Math.max(0, Math.min(50, Number(input.yearsExperience) || 0));
  const languages = (Array.isArray(input.languages) ? input.languages : [])
    .map((s) => String(s).trim().slice(0, 30))
    .filter(Boolean)
    .slice(0, 8);
  const availabilityNote = String(input.availabilityNote || "").trim().slice(0, 300);
  const rawUrl = String(input.calendlyUrl || "").trim();
  if (rawUrl && !/^https:\/\//.test(rawUrl)) {
    return { ok: false, error: "Booking URL must start with https://" };
  }
  const teachingPhilosophy = String(input.teachingPhilosophy || "").trim().slice(0, 600) || undefined;
  const certifications = (Array.isArray(input.certifications) ? input.certifications : [])
    .map((s) => String(s).trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 10);
  return {
    ok: true,
    value: {
      slug,
      headline,
      specialties,
      yearsExperience,
      languages,
      availabilityNote,
      bookingEnabled: input.bookingEnabled !== false,
      calendlyUrl: rawUrl ? rawUrl.slice(0, 300) : null,
      ...(teachingPhilosophy ? { teachingPhilosophy } : {}),
      ...(certifications.length > 0 ? { certifications } : {}),
    },
  };
}

export function validateQuestionInput(input: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const question = String((input as { question?: unknown })?.question || "").trim().slice(0, 600);
  if (question.length < 10) {
    return { ok: false, error: "Question must be at least 10 characters." };
  }
  return { ok: true, value: question };
}

// ---------------------------------------------------------------
// Profile CRUD
// ---------------------------------------------------------------

export function getInstructorProfileBySlug(slug: string): InstructorProfile | undefined {
  return readProfiles().find((p) => p.slug === slug.toLowerCase());
}

export function getInstructorProfileByUserId(userId: string): InstructorProfile | undefined {
  return readProfiles().find((p) => p.userId === userId);
}

export function listInstructorProfiles(): InstructorProfile[] {
  return readProfiles();
}

export function upsertInstructorProfile(
  userId: string,
  input: Omit<InstructorProfile, "id" | "userId" | "createdAt" | "updatedAt">
): { ok: true; profile: InstructorProfile } | { ok: false; error: string } {
  const profiles = readProfiles();
  const user = readMainDB().users.find((u) => u.id === userId);
  if (!user) return { ok: false, error: "User not found." };

  // Slug uniqueness (excluding self)
  const clash = profiles.find((p) => p.slug === input.slug && p.userId !== userId);
  if (clash) return { ok: false, error: `Slug "${input.slug}" is already taken.` };

  const existing = profiles.find((p) => p.userId === userId);
  if (existing) {
    Object.assign(existing, input, { updatedAt: nowISO() });
    writeProfiles(profiles);
    return { ok: true, profile: existing };
  }
  const profile: InstructorProfile = {
    ...input,
    id: uid(),
    userId,
    createdAt: nowISO(),
    updatedAt: nowISO(),
  };
  profiles.push(profile);
  writeProfiles(profiles);
  return { ok: true, profile };
}

// ---------------------------------------------------------------
// Q&A CRUD
// ---------------------------------------------------------------

export function createInstructorQuestion(args: {
  instructorUserId: string;
  slug: string;
  userId: string;
  userName: string;
  question: string;
}): InstructorQuestion {
  const q: InstructorQuestion = {
    id: uid(),
    instructorUserId: args.instructorUserId,
    slug: args.slug,
    userId: args.userId,
    userName: args.userName,
    question: args.question,
    answer: null,
    status: "pending",
    createdAt: nowISO(),
    answeredAt: null,
  };
  const all = readQuestions();
  all.push(q);
  writeQuestions(all);
  return q;
}

export function getInstructorQuestionById(id: string): InstructorQuestion | undefined {
  return readQuestions().find((q) => q.id === id);
}

/** All questions for an instructor (any status) — for the owner panel. */
export function listQuestionsForInstructor(instructorUserId: string): InstructorQuestion[] {
  return readQuestions()
    .filter((q) => q.instructorUserId === instructorUserId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Published questions for an instructor — for the public profile. */
export function listPublishedQuestions(instructorUserId: string, limit = 8): PublicQuestionItem[] {
  return readQuestions()
    .filter((q) => q.instructorUserId === instructorUserId && q.status === "published" && q.answer)
    .sort((a, b) => (b.answeredAt || b.createdAt).localeCompare(a.answeredAt || a.createdAt))
    .slice(0, limit)
    .map((q) => ({
      id: q.id,
      userName: q.userName,
      question: q.question,
      answer: q.answer as string,
      createdAt: q.createdAt,
      answeredAt: (q.answeredAt || q.createdAt) as string,
    }));
}

export function updateInstructorQuestion(
  id: string,
  patch: { answer?: string; status?: InstructorQuestionStatus }
): InstructorQuestion | undefined {
  const all = readQuestions();
  const q = all.find((x) => x.id === id);
  if (!q) return undefined;
  if (patch.answer !== undefined) {
    q.answer = patch.answer.trim().slice(0, 1500) || null;
    q.answeredAt = q.answer ? nowISO() : null;
  }
  if (patch.status) q.status = patch.status;
  writeQuestions(all);
  return q;
}

// ---------------------------------------------------------------
// Public aggregate — the data the professional page renders
// ---------------------------------------------------------------

export function getInstructorPublicData(slug: string): InstructorPublicData | null {
  const profile = readProfiles().find((p) => p.slug === slug.toLowerCase());
  if (!profile) return null;

  const db = readMainDB();
  const user = db.users.find((u) => u.id === profile.userId);
  if (!user) return null;

  // Their published, non-archived courses
  const courses = db.courses.filter(
    (c) => c.instructorId === profile.userId && c.published && !c.archivedAt
  );
  const courseCards: CourseCardData[] = courses.map(buildCourseCardData);

  // Aggregate reviews across their courses
  const reviews: InstructorReviewItem[] = [];
  let ratingSum = 0;
  let ratingCount = 0;
  const breakdown: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let studentCount = 0;

  for (const course of courses) {
    studentCount += db.enrollments.filter((e) => e.courseId === course.id).length;

    for (const r of db.reviews.filter((rev) => rev.courseId === course.id)) {
      ratingSum += r.rating;
      ratingCount += 1;
      if (r.rating >= 1 && r.rating <= 5) breakdown[r.rating as 1 | 2 | 3 | 4 | 5] += 1;
      const student = db.users.find((u) => u.id === r.userId);
      reviews.push({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        studentName: student?.name || "Learner",
        courseTitle: course.title,
        courseSlug: course.slug,
      });
    }
  }
  reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Upcoming live sessions taught by this instructor (next 4)
  const now = nowISO();
  const upcomingSessions: InstructorSessionItem[] = getSessions({ status: "scheduled" })
    .filter((s) => s.instructorId === profile.userId && s.startTime > now)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .slice(0, 4)
    .map((s) => {
      const registeredCount = getRegistrationCount(s.id);
      return {
        id: s.id,
        title: s.title,
        startTime: s.startTime,
        endTime: s.endTime,
        timezone: s.timezone,
        capacity: s.capacity,
        registeredCount,
        seatsRemaining: Math.max(0, s.capacity - registeredCount),
        category: s.category,
        meetingPlatform: s.meetingPlatform,
      };
    });

  // Hands-on labs attached to their courses (up to 6)
  const labs: InstructorLabItem[] = [];
  for (const course of courses) {
    for (const tool of getLabToolsForCourse(course.id)) {
      if (!tool.isActive) continue;
      labs.push({
        id: tool.id,
        name: tool.name,
        description: tool.description,
        category: tool.category,
        type: tool.type,
        icon: tool.icon,
        expectedMinutes: tool.expectedMinutes,
        courseTitle: course.title,
        courseSlug: course.slug,
      });
      if (labs.length >= 6) break;
    }
    if (labs.length >= 6) break;
  }

  return {
    profile,
    name: user.name,
    title: user.title || "",
    bio: user.bio || "",
    avatar: user.avatar || null,
    verified: isVerifiedExpert(user.id),
    courses: courseCards,
    stats: {
      courseCount: courses.length,
      studentCount,
      reviewCount: ratingCount,
      averageRating: ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : 0,
      upcomingSessionCount: upcomingSessions.length,
    },
    reviews,
    ratingBreakdown: breakdown,
    upcomingSessions,
    labs,
    questions: listPublishedQuestions(profile.userId),
  };
}

// ---------------------------------------------------------------
// Seed — idempotent, called from autoseed.ts
// ---------------------------------------------------------------

/** The userId that teaches the most courses (the founder), or null. */
function findTopInstructorId(db: ReturnType<typeof readMainDB>): string | null {
  const counts = new Map<string, number>();
  for (const c of db.courses) {
    if (c.instructorId) counts.set(c.instructorId, (counts.get(c.instructorId) || 0) + 1);
  }
  let topUserId: string | null = null;
  let topCount = 0;
  for (const [id, count] of counts.entries()) {
    if (count > topCount) {
      topCount = count;
      topUserId = id;
    }
  }
  return topUserId;
}

export function ensureInstructorProfilesSeed(): void {
  const db = readMainDB();
  const profiles = readProfiles();

  // ── Self-heal: re-link orphaned profiles ──────────────────────
  // A factory reset (or any re-seed) can regenerate users with new
  // IDs, leaving instructor profiles pointing at missing users —
  // which 404s the public instructor page. Re-link any profile whose
  // userId no longer exists to the current top instructor (founder).
  if (profiles.length > 0) {
    const topId = findTopInstructorId(db);
    let healed = false;
    for (const p of profiles) {
      const userExists = db.users.some((u) => u.id === p.userId);
      if (!userExists && topId) {
        p.userId = topId;
        p.updatedAt = nowISO();
        healed = true;
      }
    }
    if (healed) {
      writeProfiles(profiles);
      console.log("[instructors] re-linked orphaned instructor profile(s) to current founder");
    }
    return;
  }

  // Find the user who teaches the most courses (the founder)
  const topUserId = findTopInstructorId(db);
  if (!topUserId) return;

  const user = db.users.find((u) => u.id === topUserId);
  if (!user) return;

  const slugBase = user.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const slug = SLUG_PATTERN.test(slugBase) ? slugBase : `instructor-${uid().slice(0, 8)}`;

  profiles.push({
    id: uid(),
    userId: topUserId,
    slug,
    headline: "Networking, Telecom & Cybersecurity Instructor",
    specialties: ["Networking", "Cybersecurity", "Linux", "Cloud", "AI"],
    yearsExperience: 10,
    languages: ["English", "Amharic"],
    availabilityNote: "Office hours Tue/Thu 18:00–20:00 EAT",
    bookingEnabled: true,
    calendlyUrl: null,
    createdAt: nowISO(),
    updatedAt: nowISO(),
  });
  writeProfiles(profiles);
}
