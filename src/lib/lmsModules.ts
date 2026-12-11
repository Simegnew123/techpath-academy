// lmsModules.ts — Three enterprise LMS modules adapted to our stack:
//   1. Live Online Training Sessions (VILT)
//   2. Structured Online Onboarding
//   3. Specialized Programs & Tracks
//
// Self-contained data layer backed by data/lms-modules.json — never touches
// the main store.ts single-file DB.  Import from server components and
// route handlers only (uses fs).

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { readDB as readMainDB } from "./store";

// ---------------------------------------------------------------
// Utility
// ---------------------------------------------------------------
const DB_FILE = path.join(process.cwd(), "data", "lms-modules.json");
const uid = () => crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
const nowISO = () => new Date().toISOString();

// ===============================================================
// 1.  LIVE ONLINE TRAINING SESSIONS (VILT)
// ===============================================================

export type SessionStatus = "scheduled" | "live" | "completed" | "cancelled";
export type MeetingPlatform = "zoom" | "teams" | "meet" | "other";
export type RegistrationStatus = "registered" | "waitlist" | "attended" | "cancelled";

export type TrainingSession = {
  id: string;
  title: string;
  description: string;
  instructorId: string;
  instructorName: string;
  instructorBio: string;
  startTime: string;       // ISO 8601
  endTime: string;         // ISO 8601
  timezone: string;        // IANA tz, e.g. "Africa/Nairobi"
  meetingPlatform: MeetingPlatform;
  meetingUrl: string;
  capacity: number;
  category: string;        // "Workshop", "Webinar", "Office Hours", "Bootcamp Session"
  recordingUrl: string;    // populated after session ends
  slideDeckUrl: string;
  checkInCode: string;     // post-session attendance code
  status: SessionStatus;
  createdAt: string;
};

export type SessionRegistration = {
  id: string;
  sessionId: string;
  userId: string;
  userName: string;
  userEmail: string;
  status: RegistrationStatus;
  registeredAt: string;
  joinedAt: string | null;
  leftAt: string | null;
  attended: boolean;
  remindersSent?: string[];   // e.g. ["24h", "15m"] — reminder keys already delivered
};

// ===============================================================
// 2.  STRUCTURED ONLINE ONBOARDING
// ===============================================================

export type OnboardingPhaseType = "preboarding" | "orientation" | "role_integration";
export type OnboardingStepType = "video" | "document" | "signoff" | "task" | "quiz" | "survey";

export type OnboardingStep = {
  id: string;
  phaseId: string;
  title: string;
  description: string;
  type: OnboardingStepType;
  contentUrl: string;        // link to video/doc/quiz
  courseId: string | null;   // link to LMS course if applicable
  lessonId: string | null;
  required: boolean;
  order: number;
  estimatedMinutes: number;
  // sequential drip: step is locked until all earlier *required* steps in the
  // same phase are completed
  lockedUntilPrerequisitesMet: boolean;
};

export type OnboardingPhase = {
  id: string;
  trackId: string;
  name: string;
  type: OnboardingPhaseType;
  description: string;
  order: number;
  steps: OnboardingStep[];
};

export type OnboardingTrack = {
  id: string;
  name: string;
  roleId: string;            // maps to Role or job-title
  roleName: string;
  description: string;
  phases: OnboardingPhase[];
  isActive: boolean;
  createdAt: string;
};

export type UserOnboardingProgress = {
  id: string;
  userId: string;
  trackId: string;
  stepId: string;
  completedAt: string;
  acknowledged: boolean;     // for signoff steps
  signature: string;         // user's typed name for compliance sign-offs
};

// ===============================================================
// 3.  PROGRAMS & TRACKS
// ===============================================================

export type ProgramType = "cohort" | "certification" | "compliance";
export type ProgramStatus = "draft" | "open" | "in_progress" | "completed" | "archived";

export type ProgramCourse = {
  courseId: string;
  order: number;
  required: boolean;
};

export type ProgramMilestone = {
  id: string;
  programId: string;
  title: string;
  description: string;
  weekNumber: number;
  dueDate: string | null;     // ISO
  type: "quiz" | "project" | "peer_review" | "practical_exam" | "checkpoint";
};

export type ProgramEnrollment = {
  id: string;
  programId: string;
  userId: string;
  userName: string;
  cohortName: string | null;
  enrolledAt: string;
  status: "active" | "completed" | "dropped";
  completedAt: string | null;
  // compliance: when current certification expires
  certificationExpiresAt: string | null;
};

export type Program = {
  id: string;
  name: string;
  type: ProgramType;
  description: string;
  badgeIcon: string;          // emoji
  bannerColor: string;        // tailwind gradient class
  durationWeeks: number;
  courses: ProgramCourse[];
  milestones: ProgramMilestone[];
  startDate: string | null;
  endDate: string | null;
  status: ProgramStatus;
  // compliance programs: renewal cycle in months
  renewalCycleMonths: number | null;
  maxParticipants: number | null;
  createdAt: string;
};

// ===============================================================
// DB shape
// ===============================================================

export type LmsModulesDB = {
  trainingSessions: TrainingSession[];
  sessionRegistrations: SessionRegistration[];
  onboardingTracks: OnboardingTrack[];
  onboardingProgress: UserOnboardingProgress[];
  programs: Program[];
  programEnrollments: ProgramEnrollment[];
};

function emptyDB(): LmsModulesDB {
  return {
    trainingSessions: [],
    sessionRegistrations: [],
    onboardingTracks: [],
    onboardingProgress: [],
    programs: [],
    programEnrollments: [],
  };
}

function readDB(): LmsModulesDB {
  try {
    const raw = fs.readFileSync(DB_FILE, "utf-8");
    return { ...emptyDB(), ...JSON.parse(raw) };
  } catch {
    return emptyDB();
  }
}

function writeDB(db: LmsModulesDB) {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// ===============================================================
// VILT — Training Sessions CRUD
// ===============================================================

export function getSessions(filter?: { status?: SessionStatus; category?: string }): TrainingSession[] {
  const db = readDB();
  let list = db.trainingSessions;
  if (filter?.status) list = list.filter(s => s.status === filter.status);
  if (filter?.category) list = list.filter(s => s.category === filter.category);
  return list.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
}

export function getSession(id: string): TrainingSession | null {
  return readDB().trainingSessions.find(s => s.id === id) || null;
}

export function createSession(data: Omit<TrainingSession, "id" | "createdAt" | "checkInCode" | "recordingUrl" | "slideDeckUrl" | "status">): TrainingSession {
  const session: TrainingSession = {
    ...data,
    id: uid(),
    checkInCode: "",
    recordingUrl: "",
    slideDeckUrl: "",
    status: "scheduled",
    createdAt: nowISO(),
  };
  const db = readDB();
  db.trainingSessions.push(session);
  writeDB(db);
  return session;
}

export function updateSession(id: string, patch: Partial<TrainingSession>): TrainingSession | null {
  const db = readDB();
  const idx = db.trainingSessions.findIndex(s => s.id === id);
  if (idx < 0) return null;
  db.trainingSessions[idx] = { ...db.trainingSessions[idx], ...patch };
  writeDB(db);
  return db.trainingSessions[idx];
}

export function deleteSession(id: string): boolean {
  const db = readDB();
  const before = db.trainingSessions.length;
  db.trainingSessions = db.trainingSessions.filter(s => s.id !== id);
  db.sessionRegistrations = db.sessionRegistrations.filter(r => r.sessionId !== id);
  writeDB(db);
  return db.trainingSessions.length < before;
}

// --- Registration ---

export function getRegistrations(sessionId: string): SessionRegistration[] {
  return readDB().sessionRegistrations.filter(r => r.sessionId === sessionId);
}

export function getUserRegistrations(userId: string): SessionRegistration[] {
  return readDB().sessionRegistrations.filter(r => r.userId === userId && r.status !== "cancelled");
}

export function getRegistrationCount(sessionId: string): number {
  return readDB().sessionRegistrations.filter(r => r.sessionId === sessionId && r.status === "registered").length;
}

export function registerForSession(
  sessionId: string,
  userId: string,
  userName: string,
  userEmail: string
): SessionRegistration {
  const db = readDB();
  // Check if already registered
  const existing = db.sessionRegistrations.find(
    r => r.sessionId === sessionId && r.userId === userId && r.status !== "cancelled"
  );
  if (existing) return existing;

  const session = db.trainingSessions.find(s => s.id === sessionId);
  if (!session) throw new Error("Session not found");

  const confirmed = db.sessionRegistrations.filter(
    r => r.sessionId === sessionId && r.status === "registered"
  ).length;

  const isWaitlist = confirmed >= session.capacity;

  const reg: SessionRegistration = {
    id: uid(),
    sessionId,
    userId,
    userName,
    userEmail,
    status: isWaitlist ? "waitlist" : "registered",
    registeredAt: nowISO(),
    joinedAt: null,
    leftAt: null,
    attended: false,
  };
  db.sessionRegistrations.push(reg);
  writeDB(db);
  return reg;
}

export function cancelRegistration(
  sessionId: string,
  userId: string
): { cancelled: boolean; promoted: SessionRegistration | null } {
  const db = readDB();
  const reg = db.sessionRegistrations.find(
    r => r.sessionId === sessionId && r.userId === userId && r.status === "registered"
  );
  if (!reg) return { cancelled: false, promoted: null };
  reg.status = "cancelled";

  // Promote first waitlist entry
  const waitlist = db.sessionRegistrations
    .filter(r => r.sessionId === sessionId && r.status === "waitlist")
    .sort((a, b) => new Date(a.registeredAt).getTime() - new Date(b.registeredAt).getTime());
  let promoted: SessionRegistration | null = null;
  if (waitlist.length > 0) {
    promoted = waitlist[0];
    promoted.status = "registered";
    promoted.remindersSent = [];   // promoted user starts fresh so reminders still fire
  }
  writeDB(db);
  return { cancelled: true, promoted };
}

/** Record which reminders have been delivered for a registration (dedup key tracking). */
export function markRemindersSent(sessionId: string, userId: string, keys: string[]): void {
  const db = readDB();
  const reg = db.sessionRegistrations.find(
    r => r.sessionId === sessionId && r.userId === userId && r.status === "registered"
  );
  if (!reg) return;
  reg.remindersSent = Array.from(new Set([...(reg.remindersSent || []), ...keys]));
  writeDB(db);
}

/** Scheduled sessions that have not yet started within the look-ahead window. */
export function getSessionsNeedingReminders(withinMinutes = 1440): TrainingSession[] {
  const now = Date.now();
  return readDB()
    .trainingSessions.filter(s => s.status === "scheduled")
    .filter(s => {
      const minutesUntil = (new Date(s.startTime).getTime() - now) / 60000;
      return minutesUntil > 0 && minutesUntil <= withinMinutes;
    });
}

export function markAttendance(sessionId: string, userId: string, checkInCode: string): boolean {
  const db = readDB();
  const session = db.trainingSessions.find(s => s.id === sessionId);
  if (!session || session.checkInCode !== checkInCode) return false;

  const reg = db.sessionRegistrations.find(
    r => r.sessionId === sessionId && r.userId === userId && r.status === "registered"
  );
  if (!reg) return false;
  reg.attended = true;
  reg.joinedAt = reg.joinedAt || nowISO();
  writeDB(db);
  return true;
}

// --- .ics calendar invite generation (zero-dependency) ---

export function generateICS(session: TrainingSession): string {
  const fmt = (d: string) => new Date(d).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const uid = `${session.id}@techpath-academy`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TechPath Academy//VILT//EN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${fmt(nowISO())}`,
    `DTSTART:${fmt(session.startTime)}`,
    `DTEND:${fmt(session.endTime)}`,
    `SUMMARY:${session.title}`,
    `DESCRIPTION:${session.description.replace(/\n/g, "\\n")}`,
    `LOCATION:${session.meetingUrl}`,
    `URL:${session.meetingUrl}`,
    `ORGANIZER;CN=${session.instructorName}:mailto:noreply@techpath.academy`,
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Session starts in 15 minutes",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

// ===============================================================
// Onboarding CRUD
// ===============================================================

export function getOnboardingTracks(): OnboardingTrack[] {
  return readDB().onboardingTracks.filter(t => t.isActive);
}

export function getOnboardingTrack(id: string): OnboardingTrack | null {
  return readDB().onboardingTracks.find(t => t.id === id) || null;
}

export function getOnboardingTrackForRole(roleId: string): OnboardingTrack | null {
  return readDB().onboardingTracks.find(t => t.roleId === roleId && t.isActive) || null;
}

export function createOnboardingTrack(data: Omit<OnboardingTrack, "id" | "createdAt" | "isActive">): OnboardingTrack {
  const track: OnboardingTrack = { ...data, id: uid(), isActive: true, createdAt: nowISO() };
  const db = readDB();
  db.onboardingTracks.push(track);
  writeDB(db);
  return track;
}

export function getUserOnboardingProgress(userId: string, trackId: string): UserOnboardingProgress[] {
  return readDB().onboardingProgress.filter(p => p.userId === userId && p.trackId === trackId);
}

export function completeOnboardingStep(
  userId: string,
  trackId: string,
  stepId: string,
  opts?: { acknowledged?: boolean; signature?: string }
): UserOnboardingProgress {
  const db = readDB();
  const existing = db.onboardingProgress.find(
    p => p.userId === userId && p.trackId === trackId && p.stepId === stepId
  );
  if (existing) {
    if (opts?.acknowledged) existing.acknowledged = true;
    if (opts?.signature) existing.signature = opts.signature;
    writeDB(db);
    return existing;
  }
  const progress: UserOnboardingProgress = {
    id: uid(),
    userId,
    trackId,
    stepId,
    completedAt: nowISO(),
    acknowledged: opts?.acknowledged || false,
    signature: opts?.signature || "",
  };
  db.onboardingProgress.push(progress);
  writeDB(db);
  return progress;
}

export function getOnboardingCompletionPct(userId: string, trackId: string): number {
  const db = readDB();
  const track = db.onboardingTracks.find(t => t.id === trackId);
  if (!track) return 0;
  const allSteps = track.phases.flatMap(p => p.steps);
  const requiredSteps = allSteps.filter(s => s.required);
  if (requiredSteps.length === 0) return 0;
  const completedStepIds = db.onboardingProgress
    .filter(p => p.userId === userId && p.trackId === trackId)
    .map(p => p.stepId);
  const completedRequired = requiredSteps.filter(s => completedStepIds.includes(s.id));
  return Math.round((completedRequired.length / requiredSteps.length) * 100);
}

export function isStepLocked(
  userId: string,
  trackId: string,
  step: OnboardingStep,
  allStepsInPhase: OnboardingStep[]
): boolean {
  if (!step.lockedUntilPrerequisitesMet) return false;
  const db = readDB();
  const completedIds = db.onboardingProgress
    .filter(p => p.userId === userId && p.trackId === trackId)
    .map(p => p.stepId);
  // All *required* steps with lower order in same phase must be completed
  const prereqs = allStepsInPhase
    .filter(s => s.order < step.order && s.required)
    .filter(s => !completedIds.includes(s.id));
  return prereqs.length > 0;
}

// ===============================================================
// Programs CRUD
// ===============================================================

export function getPrograms(filter?: { type?: ProgramType; status?: ProgramStatus }): Program[] {
  const db = readDB();
  let list = db.programs;
  if (filter?.type) list = list.filter(p => p.type === filter.type);
  if (filter?.status) list = list.filter(p => p.status === filter.status);
  return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function getProgram(id: string): Program | null {
  return readDB().programs.find(p => p.id === id) || null;
}

export function createProgram(data: Omit<Program, "id" | "createdAt">): Program {
  const program: Program = { ...data, id: uid(), createdAt: nowISO() };
  const db = readDB();
  db.programs.push(program);
  writeDB(db);
  return program;
}

export function updateProgram(id: string, patch: Partial<Program>): Program | null {
  const db = readDB();
  const idx = db.programs.findIndex(p => p.id === id);
  if (idx < 0) return null;
  db.programs[idx] = { ...db.programs[idx], ...patch };
  writeDB(db);
  return db.programs[idx];
}

export function deleteProgram(id: string): boolean {
  const db = readDB();
  const before = db.programs.length;
  db.programs = db.programs.filter(p => p.id !== id);
  db.programEnrollments = db.programEnrollments.filter(e => e.programId !== id);
  writeDB(db);
  return db.programs.length < before;
}

// --- Enrollment ---

export function getProgramEnrollments(programId: string): ProgramEnrollment[] {
  return readDB().programEnrollments.filter(e => e.programId === programId);
}

export function getUserProgramEnrollments(userId: string): ProgramEnrollment[] {
  return readDB().programEnrollments.filter(e => e.userId === userId && e.status === "active");
}

export function enrollInProgram(
  programId: string,
  userId: string,
  userName: string,
  cohortName?: string
): ProgramEnrollment {
  const db = readDB();
  const existing = db.programEnrollments.find(
    e => e.programId === programId && e.userId === userId && e.status === "active"
  );
  if (existing) return existing;

  const program = db.programs.find(p => p.id === programId);
  if (!program) throw new Error("Program not found");

  const enrollment: ProgramEnrollment = {
    id: uid(),
    programId,
    userId,
    userName,
    cohortName: cohortName || null,
    enrolledAt: nowISO(),
    status: "active",
    completedAt: null,
    certificationExpiresAt: program.type === "compliance" && program.renewalCycleMonths
      ? new Date(Date.now() + program.renewalCycleMonths * 30 * 24 * 60 * 60 * 1000).toISOString()
      : null,
  };
  db.programEnrollments.push(enrollment);
  writeDB(db);
  return enrollment;
}

export function getProgramEnrollmentCount(programId: string): number {
  return readDB().programEnrollments.filter(e => e.programId === programId && e.status === "active").length;
}

// --- Compliance auto-reset check ---
export function getExpiringCompliance(userId: string, withinDays = 30): ProgramEnrollment[] {
  const db = readDB();
  const threshold = Date.now() + withinDays * 24 * 60 * 60 * 1000;
  return db.programEnrollments.filter(e =>
    e.userId === userId &&
    e.status === "active" &&
    e.certificationExpiresAt &&
    new Date(e.certificationExpiresAt).getTime() <= threshold
  );
}

// ===============================================================
// Seed data
// ===============================================================

// Legacy seeded programs referenced placeholder course IDs that never matched
// real courses (which use generated IDs). Map them to real course slugs so
// program pages can resolve titles and working /courses/<slug> links.
const LEGACY_PROGRAM_COURSE_SLUGS: Record<string, string> = {
  "course-net-plus": "networking-fundamentals",
  "course-linux-sec": "linux-administration",
  "course-eth-hack": "ethical-hacking-basics",
  "course-ir": "ransomware-defense-malware-lab",
  "course-cyber-aware": "cyber-security-essentials",
  "course-adv-net": "kali-linux-for-penetration-testing",
};

/** Rewrites unresolvable program course refs to real course IDs; drops refs that can't be resolved. Returns true if anything changed. */
function repairProgramCourseRefs(db: LmsModulesDB): boolean {
  const courses = readMainDB().courses;
  let anyChanged = false;
  for (const p of db.programs) {
    if (!Array.isArray(p.courses) || p.courses.length === 0) continue;
    let progChanged = false;
    const resolved: ProgramCourse[] = [];
    for (const ref of p.courses) {
      if (courses.some((c) => c.id === ref.courseId)) {
        resolved.push(ref);
        continue;
      }
      const slug = LEGACY_PROGRAM_COURSE_SLUGS[ref.courseId];
      const real = slug ? courses.find((c) => c.slug === slug) : undefined;
      if (real) {
        resolved.push({ ...ref, courseId: real.id });
        progChanged = true;
      } else {
        progChanged = true; // drop unresolvable ref
      }
    }
    if (progChanged) {
      p.courses = resolved;
      anyChanged = true;
    }
  }
  return anyChanged;
}

export function ensureLmsModulesSeed() {
  const db = readDB();
  if (db.trainingSessions.length > 0 || db.onboardingTracks.length > 0 || db.programs.length > 0) {
    // Migration: repair legacy placeholder course references in already-seeded DBs
    if (repairProgramCourseRefs(db)) {
      writeDB(db);
      console.log("[lms-modules] Migrated program course references to real course IDs");
    }
    return; // already seeded
  }

  const instructorId = "seed-instructor-001";

  // --- VILT Sessions ---
  const now = new Date();
  const daysFromNow = (d: number, h: number, m = 0) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() + d);
    dt.setHours(h, m, 0, 0);
    return dt.toISOString();
  };

  db.trainingSessions = [
    {
      id: uid(), title: "Linux Security Essentials — Live Workshop",
      description: "Hands-on workshop covering firewall configuration, SELinux basics, and intrusion detection. Bring your own VM!",
      instructorId, instructorName: "Simegnew Ademe", instructorBio: "Founder & Lead Instructor, TechPath Academy",
      startTime: daysFromNow(3, 14), endTime: daysFromNow(3, 16),
      timezone: "Africa/Nairobi", meetingPlatform: "zoom",
      meetingUrl: "https://zoom.us/j/1234567890", capacity: 50,
      category: "Workshop", recordingUrl: "", slideDeckUrl: "", checkInCode: "",
      status: "scheduled", createdAt: nowISO(),
    },
    {
      id: uid(), title: "Network+ Q&A — Ask Me Anything",
      description: "Open Q&A session for Network+ students. Bring your subnetting, routing, and switching questions.",
      instructorId, instructorName: "Simegnew Ademe", instructorBio: "Founder & Lead Instructor, TechPath Academy",
      startTime: daysFromNow(7, 16), endTime: daysFromNow(7, 17),
      timezone: "Africa/Nairobi", meetingPlatform: "meet",
      meetingUrl: "https://meet.google.com/abc-defg-hij", capacity: 100,
      category: "Webinar", recordingUrl: "", slideDeckUrl: "", checkInCode: "",
      status: "scheduled", createdAt: nowISO(),
    },
    {
      id: uid(), title: "Ethical Hacking Live Lab — SQL Injection",
      description: "Live demonstration and guided practice of SQL injection techniques in a safe lab environment.",
      instructorId, instructorName: "Simegnew Ademe", instructorBio: "Founder & Lead Instructor, TechPath Academy",
      startTime: daysFromNow(14, 14), endTime: daysFromNow(14, 17),
      timezone: "Africa/Nairobi", meetingPlatform: "teams",
      meetingUrl: "https://teams.microsoft.com/l/meetup-xyz", capacity: 30,
      category: "Bootcamp Session", recordingUrl: "", slideDeckUrl: "", checkInCode: "",
      status: "scheduled", createdAt: nowISO(),
    },
    {
      id: uid(), title: "IT Support Fundamentals — Past Session Replay",
      description: "Recorded session covering ticketing systems, remote support tools, and escalation workflows.",
      instructorId, instructorName: "Simegnew Ademe", instructorBio: "Founder & Lead Instructor, TechPath Academy",
      startTime: daysFromNow(-7, 14), endTime: daysFromNow(-7, 15),
      timezone: "Africa/Nairobi", meetingPlatform: "zoom",
      meetingUrl: "https://zoom.us/j/0987654321", capacity: 50,
      category: "Workshop",
      recordingUrl: "https://youtu.be/example-replay",
      slideDeckUrl: "https://drive.google.com/example-slides",
      checkInCode: "", status: "completed", createdAt: nowISO(),
    },
  ];

  // --- Onboarding Tracks ---
  const mkStep = (
    phaseId: string, order: number, title: string, type: OnboardingStepType,
    desc: string, opts: Partial<OnboardingStep> = {}
  ): OnboardingStep => ({
    id: uid(), phaseId, title, description: desc, type,
    contentUrl: "", courseId: null, lessonId: null,
    required: true, order, estimatedMinutes: 15,
    lockedUntilPrerequisitesMet: order > 1, ...opts,
  });

  const trackId = uid();
  const phase1Id = uid(), phase2Id = uid(), phase3Id = uid();

  db.onboardingTracks = [{
    id: trackId,
    name: "IT Support Engineer Onboarding",
    roleId: "student",
    roleName: "IT Support Engineer",
    description: "Structured 30-day onboarding for new IT support team members. Complete each phase before moving to the next.",
    isActive: true,
    createdAt: nowISO(),
    phases: [
      {
        id: phase1Id, trackId, name: "Pre-boarding",
        type: "preboarding", order: 1,
        description: "Welcome and account setup before Day 1.",
        steps: [
          mkStep(phase1Id, 1, "Welcome to TechPath", "video", "Watch a 5-minute welcome video from the founder.", { estimatedMinutes: 5 }),
          mkStep(phase1Id, 2, "Create Your Account", "task", "Set up your learner account and complete your profile.", { estimatedMinutes: 10 }),
          mkStep(phase1Id, 3, "Review the Learner Handbook", "document", "Read through the learner handbook covering policies and expectations.", { estimatedMinutes: 15 }),
        ],
      },
      {
        id: phase2Id, trackId, name: "Orientation",
        type: "orientation", order: 2,
        description: "Policies, culture, and core tools — Day 1 through Week 1.",
        steps: [
          mkStep(phase2Id, 1, "Information Security Policy", "signoff", "Read and acknowledge the information security policy.", { estimatedMinutes: 20, lockedUntilPrerequisitesMet: true }),
          mkStep(phase2Id, 2, "Acceptable Use Policy", "signoff", "Read and sign the acceptable use policy.", { estimatedMinutes: 15, lockedUntilPrerequisitesMet: true }),
          mkStep(phase2Id, 3, "Ticketing System Overview", "video", "Watch a walkthrough of the help-desk ticketing workflow.", { estimatedMinutes: 25, lockedUntilPrerequisitesMet: true }),
          mkStep(phase2Id, 4, "Tools Setup Checklist", "task", "Install and configure: VPN, ticketing tool, remote support tool, communication app.", { estimatedMinutes: 45, lockedUntilPrerequisitesMet: true }),
        ],
      },
      {
        id: phase3Id, trackId, name: "Role Integration",
        type: "role_integration", order: 3,
        description: "Technical labs and job-specific workflows — Week 2 through Day 30.",
        steps: [
          mkStep(phase3Id, 1, "IT Support Fundamentals Course", "video", "Complete the IT Support Fundamentals course.", { estimatedMinutes: 180, lockedUntilPrerequisitesMet: true, contentUrl: "/courses/it-support-fundamentals" }),
          mkStep(phase3Id, 2, "First Shadow Shift", "task", "Shadow a senior agent on live tickets for one shift.", { estimatedMinutes: 240, lockedUntilPrerequisitesMet: true }),
          mkStep(phase3Id, 3, "Onboarding Quiz", "quiz", "Pass the onboarding knowledge check with 80% or higher.", { estimatedMinutes: 30, lockedUntilPrerequisitesMet: true }),
          mkStep(phase3Id, 4, "Final Sign-off", "signoff", "Supervisor confirms onboarding is complete.", { estimatedMinutes: 10, lockedUntilPrerequisitesMet: true, required: true }),
        ],
      },
    ],
  }];

  // --- Programs ---
  db.programs = [
    {
      id: uid(),
      name: "Cybersecurity Bootcamp — Cohort 2026",
      type: "cohort",
      description: "12-week intensive bootcamp covering networking, Linux security, ethical hacking, and incident response. Cohort-based with peer review and weekly milestones.",
      badgeIcon: "🛡️",
      bannerColor: "from-red-500 to-orange-600",
      durationWeeks: 12,
      courses: [
        { courseId: "course-net-plus", order: 1, required: true },
        { courseId: "course-linux-sec", order: 2, required: true },
        { courseId: "course-eth-hack", order: 3, required: true },
        { courseId: "course-ir", order: 4, required: true },
      ],
      milestones: [
        { id: uid(), programId: "", title: "Networking Fundamentals Checkpoint", description: "Complete Network+ modules and pass the checkpoint quiz.", weekNumber: 3, dueDate: daysFromNow(21, 9), type: "checkpoint" },
        { id: uid(), programId: "", title: "Linux Security Project", description: "Configure a hardened Linux server and submit for peer review.", weekNumber: 6, dueDate: daysFromNow(42, 9), type: "project" },
        { id: uid(), programId: "", title: "Ethical Hacking Practical", description: "Complete a scoped penetration test in the lab environment.", weekNumber: 9, dueDate: daysFromNow(63, 9), type: "practical_exam" },
        { id: uid(), programId: "", title: "Incident Response Simulation", description: "Respond to a simulated security incident within 4 hours.", weekNumber: 12, dueDate: daysFromNow(84, 9), type: "practical_exam" },
      ],
      startDate: nowISO(), endDate: daysFromNow(84, 9),
      status: "open", renewalCycleMonths: null, maxParticipants: 40,
      createdAt: nowISO(),
    },
    {
      id: uid(),
      name: "Network Engineer Certification Track",
      type: "certification",
      description: "Bundle of networking courses plus a final practical simulation. Earn a verifiable digital certificate upon passing.",
      badgeIcon: "🎓",
      bannerColor: "from-blue-500 to-cyan-600",
      durationWeeks: 8,
      courses: [
        { courseId: "course-net-plus", order: 1, required: true },
        { courseId: "course-adv-net", order: 2, required: true },
      ],
      milestones: [
        { id: uid(), programId: "", title: "Subnetting Mastery Quiz", description: "Pass the subnetting and VLSM quiz with 90%+.", weekNumber: 4, dueDate: null, type: "quiz" },
        { id: uid(), programId: "", title: "Final Practical Simulation", description: "Design, configure, and troubleshoot a multi-site network in the simulator.", weekNumber: 8, dueDate: null, type: "practical_exam" },
      ],
      startDate: null, endDate: null,
      status: "open", renewalCycleMonths: null, maxParticipants: null,
      createdAt: nowISO(),
    },
    {
      id: uid(),
      name: "Annual Cybersecurity Awareness — Compliance",
      type: "compliance",
      description: "Mandatory annual cybersecurity awareness training. Automatically resets every 12 months. All staff must complete before certification expires.",
      badgeIcon: "🔄",
      bannerColor: "from-green-500 to-emerald-600",
      durationWeeks: 1,
      courses: [
        { courseId: "course-cyber-aware", order: 1, required: true },
      ],
      milestones: [
        { id: uid(), programId: "", title: "Awareness Knowledge Check", description: "Pass the cybersecurity awareness quiz with 80%+.", weekNumber: 1, dueDate: null, type: "quiz" },
      ],
      startDate: null, endDate: null,
      status: "open", renewalCycleMonths: 12, maxParticipants: null,
      createdAt: nowISO(),
    },
  ];

  // Fix milestone programId references
  for (const p of db.programs) {
    for (const m of p.milestones) {
      m.programId = p.id;
    }
  }

  // Resolve placeholder course IDs to real course IDs
  repairProgramCourseRefs(db);

  writeDB(db);
  console.log("[lms-modules] Seeded VILT sessions, onboarding tracks, programs");
}
