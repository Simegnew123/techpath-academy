// ===============================================================
// Adaptive Learning Path Engine
// ---------------------------------------------------------------
// Analyzes a learner's quiz attempts + competency scores and
// recommends concrete remedial lessons and "revisit" assignments
// based on their individual weak spots.
// ===============================================================

import {
  readDB,
  updateSkillProfile,
  getSkillProfile,
  getAllCompetencies,
} from "@/lib/store";
import { getCourseById, getEnrollments, isLessonCompleted } from "@/lib/courses";

export type LearningRecommendation = {
  type: "remedial" | "revisit" | "bonus";
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  lessonId: string | null;
  lessonTitle: string | null;
  moduleTitle: string | null;
  competencyId: string | null;
  competencyName: string | null;
  reason: string;
  /** Higher = more urgent. Used for ordering. */
  priority: number;
  href: string;
};

export type CompetencySignal = {
  competencyId: string;
  competencyName: string;
  score: number;
};

export type LearningPath = {
  userId: string;
  generatedAt: string;
  strengths: CompetencySignal[];
  weaknesses: CompetencySignal[];
  strugglingLessons: {
    courseId: string;
    courseTitle: string;
    lessonId: string;
    lessonTitle: string;
    bestScore: number;
    passingScore: number;
  }[];
  recommendations: LearningRecommendation[];
};

const WEAK_THRESHOLD = 60; // competency score below this is considered a weak spot
const STRONG_THRESHOLD = 75; // competency score above this is a strength

/**
 * Build a personalised learning path for a user.
 * @param userId  The learner
 * @param opts.courseId  Optionally scope to a single course
 * @param opts.limit     Max number of recommendations to return
 */
export function buildLearningPath(
  userId: string,
  opts: { courseId?: string; limit?: number; weakThreshold?: number } = {}
): LearningPath {
  const limit = opts.limit ?? 8;
  const weakThreshold = opts.weakThreshold ?? WEAK_THRESHOLD;
  const db = readDB();

  // Refresh the skill profile so recommendations reflect the latest attempts.
  let profile = getSkillProfile(userId);
  try {
    profile = updateSkillProfile(userId);
  } catch {
    // non-fatal — fall back to any previously stored profile
  }

  const allComps = getAllCompetencies();
  const compName = (id: string) => allComps.find((c) => c.id === id)?.name || id;

  const strengths: CompetencySignal[] = (profile?.competencies || [])
    .filter((c) => c.score >= STRONG_THRESHOLD)
    .map((c) => ({ competencyId: c.competencyId, competencyName: compName(c.competencyId), score: c.score }))
    .sort((a, b) => b.score - a.score);

  const weaknesses: CompetencySignal[] = (profile?.competencies || [])
    .filter((c) => c.score < weakThreshold)
    .map((c) => ({ competencyId: c.competencyId, competencyName: compName(c.competencyId), score: c.score }))
    .sort((a, b) => a.score - b.score);

  // Which courses should we recommend for?
  const enrollments = getEnrollments(userId);
  const courseIds = opts.courseId ? [opts.courseId] : enrollments.map((e) => e.courseId);

  const recommendations: LearningRecommendation[] = [];
  const strugglingLessons: LearningPath["strugglingLessons"] = [];

  for (const courseId of courseIds) {
    const course = getCourseById(courseId);
    if (!course) continue;

    // ---- A) Remedial lessons for weak competencies ----
    for (const weak of weaknesses) {
      const tagged = db.lessonCompetencies.filter((lc) => lc.competencyId === weak.competencyId);
      for (const lc of tagged) {
        const lesson = db.lessons.find((l) => l.id === lc.lessonId);
        if (!lesson || lesson.courseId !== courseId) continue;
        if (isLessonCompleted(userId, lesson.id)) continue;
        const module = db.modules.find((m) => m.id === lesson.moduleId);
        recommendations.push({
          type: "remedial",
          courseId,
          courseTitle: course.title,
          courseSlug: course.slug,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          moduleTitle: module?.title ?? null,
          competencyId: weak.competencyId,
          competencyName: weak.competencyName,
          reason: `Strengthen "${weak.competencyName}" — your current score is ${weak.score}/100. This lesson builds that skill.`,
          priority: (weakThreshold - weak.score) + lc.weight * 2,
          href: `/courses/${course.slug}?lessonId=${lesson.id}`,
        });
      }
    }

    // ---- B) Revisit lessons where the quiz score is below the pass mark ----
    const lessons = db.lessons.filter((l) => l.courseId === courseId);
    for (const lesson of lessons) {
      const quiz = db.quizzes.find((q) => q.lessonId === lesson.id);
      if (!quiz) continue;
      const attempts = db.quizAttempts.filter((a) => a.userId === userId && a.quizId === quiz.id);
      if (attempts.length === 0) continue; // not attempted yet — not a signal of weakness
      const bestScore = Math.max(...attempts.map((a) => a.score));
      if (bestScore < quiz.passingScore) {
        const module = db.modules.find((m) => m.id === lesson.moduleId);
        strugglingLessons.push({
          courseId,
          courseTitle: course.title,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          bestScore,
          passingScore: quiz.passingScore,
        });
        recommendations.push({
          type: "revisit",
          courseId,
          courseTitle: course.title,
          courseSlug: course.slug,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          moduleTitle: module?.title ?? null,
          competencyId: null,
          competencyName: null,
          reason: `Your best quiz score here is ${bestScore}% — below the ${quiz.passingScore}% pass mark. Revisit to retake it.`,
          priority: 45 + (quiz.passingScore - bestScore) / 2,
          href: `/courses/${course.slug}?lessonId=${lesson.id}`,
        });
      }
    }
  }

  // ---- C) Bonus: when the learner is doing well, tee up the next step ----
  if (weaknesses.length === 0 && recommendations.length === 0) {
    for (const courseId of courseIds) {
      const course = getCourseById(courseId);
      if (!course) continue;
      const lessons = db.lessons
        .filter((l) => l.courseId === courseId)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      const next = lessons.find((l) => !isLessonCompleted(userId, l.id));
      if (next) {
        recommendations.push({
          type: "bonus",
          courseId,
          courseTitle: course.title,
          courseSlug: course.slug,
          lessonId: next.id,
          lessonTitle: next.title,
          moduleTitle: db.modules.find((m) => m.id === next.moduleId)?.title ?? null,
          competencyId: null,
          competencyName: null,
          reason: `You're ahead of the curve — continue with the next lesson in "${course.title}".`,
          priority: 10,
          href: `/courses/${course.slug}?lessonId=${next.id}`,
        });
      }
    }
  }

  // De-dupe by (courseId + lessonId), keeping the highest-priority reason.
  const byLesson = new Map<string, LearningRecommendation>();
  for (const rec of recommendations) {
    const key = `${rec.courseId}::${rec.lessonId ?? "_"}`;
    const existing = byLesson.get(key);
    if (!existing || rec.priority > existing.priority) byLesson.set(key, rec);
  }
  const deduped = Array.from(byLesson.values()).sort((a, b) => b.priority - a.priority);

  return {
    userId,
    generatedAt: new Date().toISOString(),
    strengths,
    weaknesses,
    strugglingLessons,
    recommendations: deduped.slice(0, limit),
  };
}
