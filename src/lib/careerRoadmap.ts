// careerRoadmap.ts — Personalized, goal-driven career roadmaps.
//
// The homepage shows a static CareerPathSelector (curriculum showcase).
// This module adds the personalized layer: for the current user it computes
// per-path readiness, per-course progress, verified skills from certificates,
// and the exact next action (continue lesson / enroll / browse).
//
// Server-side only (uses the store).

import { readDB, getCompletionPercent, type Course } from "./store";
import { getLessons } from "./courses";

// ---------------------------------------------------------------
// Path definitions — real course slugs from the catalog
// ---------------------------------------------------------------

export type RoadmapCourseDef = {
  slug: string;
  skills: string[];
  optional?: boolean;
};

export type CareerPathDef = {
  id: string;                 // matches category slug
  title: string;
  icon: string;
  tagline: string;
  durationWeeks: number;
  outcomes: string[];         // target job titles
  courses: RoadmapCourseDef[];
};

export const CAREER_PATHS: CareerPathDef[] = [
  {
    id: "it-support",
    title: "IT Support Specialist",
    icon: "🖥️",
    tagline: "Be the go-to problem solver for hardware, OS, and network issues",
    durationWeeks: 8,
    outcomes: ["Help Desk Technician", "IT Support Specialist", "Field Support Engineer"],
    courses: [
      { slug: "it-support-fundamentals", skills: ["Hardware Troubleshooting", "Operating Systems", "Customer Service"] },
      { slug: "linux-administration", skills: ["Linux Administration", "Bash Scripting", "System Maintenance"] },
      { slug: "networking-fundamentals", skills: ["TCP/IP", "Network Troubleshooting", "DNS & DHCP"] },
    ],
  },
  {
    id: "networking",
    title: "Network Engineer",
    icon: "🌐",
    tagline: "Design, configure, and troubleshoot enterprise networks",
    durationWeeks: 12,
    outcomes: ["Network Technician", "Network Engineer", "NOA Engineer"],
    courses: [
      { slug: "networking-fundamentals", skills: ["OSI Model", "TCP/IP", "Subnetting (VLSM)", "Routing Protocols"] },
      { slug: "linux-administration", skills: ["Linux Networking", "Bash Scripting"] },
      { slug: "cyber-security-essentials", skills: ["Network Security", "Firewalls", "VPNs"], optional: true },
    ],
  },
  {
    id: "cyber-security",
    title: "SOC Analyst",
    icon: "🔐",
    tagline: "Monitor, detect, and respond to security threats",
    durationWeeks: 14,
    outcomes: ["SOC Analyst (Tier 1)", "Security Monitoring Engineer", "Incident Responder"],
    courses: [
      { slug: "cyber-security-essentials", skills: ["Security Fundamentals", "Threat Analysis", "Risk Management"] },
      { slug: "linux-administration", skills: ["Log Analysis", "Linux Hardening"] },
      { slug: "ransomware-defense-malware-lab", skills: ["Malware Analysis", "Incident Response", "Ransomware Defense"] },
    ],
  },
  {
    id: "ethical-hacking",
    title: "Penetration Tester / Bug Bounty Hunter",
    icon: "🛡️",
    tagline: "Find and fix vulnerabilities before attackers do",
    durationWeeks: 16,
    outcomes: ["Junior Penetration Tester", "Bug Bounty Hunter", "AppSec Engineer"],
    courses: [
      { slug: "ethical-hacking-basics", skills: ["Reconnaissance", "Vulnerability Assessment", "Reporting"] },
      { slug: "kali-linux-for-penetration-testing", skills: ["Kali Linux", "Exploitation", "Metasploit"] },
      { slug: "bug-bounty-hunting", skills: ["Web App Testing", "OSINT", "Responsible Disclosure"] },
    ],
  },
  {
    id: "database-administration",
    title: "Database Administrator",
    icon: "🗄️",
    tagline: "Manage, optimize, and secure mission-critical databases",
    durationWeeks: 10,
    outcomes: ["Junior DBA", "Database Developer", "Data Platform Engineer"],
    courses: [
      { slug: "database-administration-starter", skills: ["SQL", "Database Design", "Backup & Recovery"] },
      { slug: "linux-administration", skills: ["Server Administration", "Performance Monitoring"] },
    ],
  },
  {
    id: "artificial-intelligence",
    title: "AI Engineer",
    icon: "🤖",
    tagline: "Build and deploy machine learning and AI-powered solutions",
    durationWeeks: 14,
    outcomes: ["ML Engineer (Junior)", "AI Solutions Developer", "Data Scientist"],
    courses: [
      { slug: "introduction-to-artificial-intelligence", skills: ["Machine Learning", "AI Fundamentals", "Data Analysis"] },
      { slug: "database-administration-starter", skills: ["Data Modeling", "SQL"], optional: true },
    ],
  },
];

// ---------------------------------------------------------------
// Personalized computation
// ---------------------------------------------------------------

export type RoadmapCourseStatus = "completed" | "in_progress" | "not_started";

export type RoadmapCourseInfo = {
  slug: string;
  title: string;
  level: string;
  price: number;
  optional: boolean;
  skills: string[];
  status: RoadmapCourseStatus;
  progressPct: number;
  certified: boolean;
};

export type CareerPathSummary = {
  id: string;
  title: string;
  icon: string;
  tagline: string;
  durationWeeks: number;
  outcomes: string[];
  totalCourses: number;
  completedCourses: number;
  readinessPct: number;
  nextCourseSlug: string | null;
};

export type CareerPathDetail = CareerPathSummary & {
  courses: RoadmapCourseInfo[];
  verifiedSkills: string[];
};

function courseDefToInfo(course: Course, def: RoadmapCourseDef, userId: string): RoadmapCourseInfo {
  const db = readDB();
  const enrolled = db.enrollments.find((e) => e.userId === userId && e.courseId === course.id);
  const cert = db.certificates.find((c) => c.userId === userId && c.courseId === course.id);
  const progressPct = enrolled || course.price === 0
    ? getCompletionPercent(userId, course.id)
    : 0;

  let status: RoadmapCourseStatus = "not_started";
  if (cert) status = "completed";
  else if (enrolled && progressPct > 0) status = "in_progress";

  return {
    slug: course.slug,
    title: course.title,
    level: course.level,
    price: course.price,
    optional: !!def.optional,
    skills: def.skills,
    status,
    progressPct: Math.round(progressPct),
    certified: !!cert,
  };
}

/** Readiness = share of *required* courses completed (optional courses are bonus). */
function computeReadiness(infos: RoadmapCourseInfo[]): { readinessPct: number; completedCourses: number } {
  const required = infos.filter((c) => !c.optional);
  const base = required.length > 0 ? required : infos;
  const completed = base.filter((c) => c.status === "completed").length;
  const partial = base
    .filter((c) => c.status === "in_progress")
    .reduce((s, c) => s + c.progressPct / 100, 0);
  const readiness = base.length > 0 ? ((completed + partial) / base.length) * 100 : 0;
  return {
    readinessPct: Math.min(100, Math.round(readiness)),
    completedCourses: infos.filter((c) => c.status === "completed").length,
  };
}

export function getCareerPathSummaries(userId: string): CareerPathSummary[] {
  const db = readDB();
  const courseBySlug = new Map(db.courses.map((c) => [c.slug, c]));

  return CAREER_PATHS.flatMap((path) => {
    const infos = path.courses
      .map((def) => {
        const course = courseBySlug.get(def.slug);
        return course ? courseDefToInfo(course, def, userId) : null;
      })
      .filter((x): x is RoadmapCourseInfo => x !== null);
    if (infos.length === 0) return [];

    const { readinessPct, completedCourses } = computeReadiness(infos);
    const next = infos.find((c) => c.status !== "completed") || null;

    return [{
      id: path.id,
      title: path.title,
      icon: path.icon,
      tagline: path.tagline,
      durationWeeks: path.durationWeeks,
      outcomes: path.outcomes,
      totalCourses: infos.length,
      completedCourses,
      readinessPct,
      nextCourseSlug: next ? next.slug : null,
    }];
  });
}

export function getCareerPathDetail(userId: string, pathId: string): CareerPathDetail | null {
  const path = CAREER_PATHS.find((p) => p.id === pathId);
  if (!path) return null;

  const db = readDB();
  const courseBySlug = new Map(db.courses.map((c) => [c.slug, c]));
  const infos = path.courses
    .map((def) => {
      const course = courseBySlug.get(def.slug);
      return course ? courseDefToInfo(course, def, userId) : null;
    })
    .filter((x): x is RoadmapCourseInfo => x !== null);
  if (infos.length === 0) return null;

  const { readinessPct, completedCourses } = computeReadiness(infos);
  const next = infos.find((c) => c.status !== "completed") || null;

  // Verified skills: skills from certificates for this path's courses
  const courseIds = new Set(
    path.courses.map((d) => courseBySlug.get(d.slug)?.id).filter((x): x is string => !!x)
  );
  const verifiedSkills = Array.from(
    new Set(
      db.certificates
        .filter((c) => c.userId === userId && courseIds.has(c.courseId))
        .flatMap((c) => c.skills || [])
    )
  );

  return {
    id: path.id,
    title: path.title,
    icon: path.icon,
    tagline: path.tagline,
    durationWeeks: path.durationWeeks,
    outcomes: path.outcomes,
    totalCourses: infos.length,
    completedCourses,
    readinessPct,
    nextCourseSlug: next ? next.slug : null,
    courses: infos,
    verifiedSkills,
  };
}

/** First un-completed lesson id for a course (for "Continue" deep links). */
export function getNextLessonId(userId: string, courseSlug: string): string | null {
  const db = readDB();
  const course = db.courses.find((c) => c.slug === courseSlug);
  if (!course) return null;
  const lessons = getLessons(course.id);
  const done = new Set(
    db.progress.filter((p) => p.userId === userId).map((p) => p.lessonId)
  );
  const next = lessons.find((l) => !done.has(l.id));
  return next ? next.id : null;
}
