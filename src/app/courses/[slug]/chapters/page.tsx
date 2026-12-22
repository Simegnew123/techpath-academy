import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getCourseBySlug, getLessons, hasAccess, isLessonCompleted } from "@/lib/courses";

export const revalidate = 0;

/**
 * /courses/[slug]/chapters — legacy redirect target.
 *
 * Lesson pages live at /courses/[slug]/chapters/[lessonId], but the
 * checkout flow, enrollment notifications, lesson-complete notifications,
 * payment-verification emails, the career roadmap, and the TechPath Pro
 * enroll flow all link to the bare /chapters path. This page heals every
 * one of those links by forwarding to the right lesson:
 *
 *   logged out        → /login (then back here)
 *   no access         → course page (shows enroll / buy button)
 *   no lessons yet    → course page
 *   has access        → first INCOMPLETE lesson (resume where you left off),
 *                       falling back to the first lesson
 */
export default async function ChaptersRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = getCourseBySlug(slug);
  if (!course) notFound();

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/courses/${slug}/chapters`)}`);
  }

  // Not enrolled (and not a Pro member / free course) → course page
  if (!hasAccess(user.id, course)) {
    redirect(`/courses/${slug}`);
  }

  // Course with no lessons yet → course page
  const lessons = getLessons(course.id);
  if (lessons.length === 0) {
    redirect(`/courses/${slug}`);
  }

  // Resume at the first incomplete lesson, else start from the top
  const next = lessons.find((l) => !isLessonCompleted(user.id, l.id)) ?? lessons[0];
  redirect(`/courses/${slug}/chapters/${next.id}`);
}
