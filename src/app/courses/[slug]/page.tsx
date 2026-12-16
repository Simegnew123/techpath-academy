import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getCourseBySlug,
  getCourseById,
  formatPrice,
  hasAccess,
  getLessons,
  getRelatedCourses,
} from "@/lib/courses";
import {
  getModulesForCourse,
  getLessonsForModule,
  getLessonsForCourse,
  getCategoryById,
  getInstructor,
  getReviewsForCourse,
  getAverageRating,
  getCompletionPercent,
  getFinalExamForCourse,
  hasPassedFinalExam,
} from "@/lib/store";
import { getCurrentUser } from "@/lib/auth";
import { buildCourseCardData } from "@/lib/courseData";
import AITutor from "@/components/AITutor";
import PrerequisiteCheck from "@/components/PrerequisiteCheck";
import CurrencyDisplay from "@/components/CurrencyDisplay";

export const revalidate = 0;

// ── Dynamic SEO metadata per course ──
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = getCourseBySlug(slug);
  if (!course) {
    return {
      title: "Course Not Found",
      description: "The requested course could not be found.",
    };
  }
  const category = getCategoryById(course.categoryId);
  const instructor = course.instructorId ? getInstructor(course.instructorId) : undefined;
  const avgRating = getAverageRating(course.id);
  const allLessons = getLessonsForCourse(course.id);
  const totalDuration = allLessons.reduce((s, l) => s + (l.duration || 0), 0);

  const desc = course.description.slice(0, 155);
  const title = `${course.title} — ${course.level} IT Course`;

  return {
    title,
    description: desc,
    keywords: [
      course.title,
      category?.name || "IT",
      course.level,
      "IT course",
      "online training",
      "lab-based",
      instructor?.name || "TechPath Academy",
    ].filter(Boolean),
    alternates: { canonical: `/courses/${course.slug}` },
    openGraph: {
      type: "website",
      title: `${course.title} | TechPath Academy`,
      description: desc,
      url: `/courses/${course.slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${course.title} | TechPath Academy`,
      description: desc,
    },
  };
}

function Stars({ rating, size = "text-sm" }: { rating: number; size?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${size}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= Math.round(rating) ? "text-amber-400" : "text-slate-300"}>
          ★
        </span>
      ))}
    </span>
  );
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

// Lesson-type icon for the syllabus list
function lessonIcon(type: string): string {
  if (type === "video") return "▶️";
  if (type === "quiz") return "❓";
  if (type === "lab") return "🧪";
  if (type === "ctf") return "🚩";
  return "📄";
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = getCourseBySlug(slug);
  if (!course) notFound();

  const modules = getModulesForCourse(course.id);
  const allLessons = getLessonsForCourse(course.id);
  const user = await getCurrentUser();
  const access = user ? hasAccess(user.id, course) : course.price === 0;
  const category = getCategoryById(course.categoryId);
  const instructor = course.instructorId ? getInstructor(course.instructorId) : undefined;
  const reviews = getReviewsForCourse(course.id);
  const avgRating = getAverageRating(course.id);
  const totalDuration = allLessons.reduce((s, l) => s + (l.duration || 0), 0);
  const progress = user ? getCompletionPercent(user.id, course.id) : 0;

  const firstLesson = allLessons[0];

  // Related courses (same category, excluding current)
  const relatedCourses = getRelatedCourses(course.id, course.categoryId, 3).map(buildCourseCardData);

  // ── Derived About-section data (unique content — the hero carries the summary) ──
  const prereqCourses = (course.prerequisiteCourseIds || [])
    .map((id) => getCourseById(id))
    .filter((c): c is NonNullable<typeof c> => !!c && c.id !== course.id);
  const labCount = allLessons.filter((l) => l.type === "lab" || l.type === "ctf").length;
  const quizCount = allLessons.filter((l) => l.type === "quiz").length;
  const hasFinalExam = !!getFinalExamForCourse(course.id);
  const previewLessons = allLessons.filter((l) => l.preview);

  const catName = category?.name || "IT";

  const whoFor =
    course.level === "Beginner"
      ? [
          `Complete newcomers to ${catName} — no prior experience assumed`,
          "Self-taught learners who want a structured path instead of random tutorials",
          "Students and career-switchers building job-ready skills",
        ]
      : course.level === "Intermediate"
        ? [
            `Learners with basic IT fundamentals who want practical ${catName} skills`,
            "Tech professionals adding a hands-on specialty to their toolkit",
            "Graduates of a beginner course ready for the next step",
          ]
        : [
            `Practitioners with solid grounding in ${catName}`,
            "Professionals preparing for senior or specialized roles",
            "Anyone who wants depth over breadth — real scenarios, real tools",
          ];

  const prereqText =
    prereqCourses.length > 0
      ? null
      : course.level === "Beginner"
        ? "None — we start from zero. Just bring a computer and a willingness to practice."
        : course.level === "Intermediate"
          ? "Comfortable with computer basics. Command-line familiarity helps, but isn't required — we cover what you need as we go."
          : `Solid fundamentals in ${catName} and prior hands-on practice are expected.`;

  const formatItems = [
    `${formatDuration(totalDuration)} of guided content across ${modules.length} ${
      modules.length === 1 ? "module" : "modules"
    }`,
    "Self-paced — start anytime, learn on any modern browser, keep lifetime access",
    ...(labCount > 0
      ? [`${labCount} hands-on ${labCount === 1 ? "lab" : "labs"} — you run the tools yourself, not just watch`]
      : []),
    ...(hasFinalExam ? ["Final exam with auto-grading — pass to unlock your certificate"] : []),
  ];

  const outcomeItems = [
    ...(hasFinalExam
      ? ["A verifiable certificate with a unique code and QR link employers can check"]
      : ["A completion certificate you can add to your CV and LinkedIn profile"]),
    ...(relatedCourses[0]
      ? [`A clear next step — continue with ${relatedCourses[0].title} when you finish`]
      : []),
    "Practical skills you can apply immediately in labs, projects, and job interviews",
  ];

  // FAQ — every answer is backed by the Terms of Service and checkout flow
  const faqItems: { q: string; a: string }[] = [
    {
      q: "How long do I have access?",
      a: "Forever. One payment gives you lifetime access to this course, including future updates — no subscription, no expiry.",
    },
    ...(hasFinalExam
      ? [
          {
            q: "Do I get a certificate?",
            a: "Yes. Complete the lessons and pass the final exam to earn a certificate with a unique verification code and QR link that employers can check.",
          },
        ]
      : []),
    ...(prereqCourses.length > 0
      ? [
          {
            q: "Do I need to take another course first?",
            a: `We recommend completing ${prereqCourses.map((p) => p.title).join(" and ")} before this one — it covers the fundamentals this course builds on.`,
          },
        ]
      : []),
    {
      q: "What payment methods do you accept?",
      a: "Telebirr and CBE bank transfer for Ethiopia, M-Pesa for Kenya, plus Card (Visa/Mastercard) and PayPal for international learners — all at secure checkout.",
    },
    {
      q: "What's the refund policy?",
      a: "If you've completed less than 25% of the course, you can request a full refund within 7 days of purchase — just email ademezerihun2013@gmail.com and we'll sort it out.",
    },
    ...(previewLessons.length > 0
      ? [
          {
            q: "Can I try it before I buy?",
            a: `Yes — ${previewLessons.length} ${
              previewLessons.length === 1 ? "lesson is" : "lessons are"
            } free to preview. Look for "Preview" in the course content below and click to watch, no payment needed.`,
          },
        ]
      : []),
  ];

  return (
    <div className="bg-slate-50">
      {/* Header */}
      <section className="bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 text-white">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
            {/* Left: Course info */}
            <div className="flex-1">
              <div className="flex items-center gap-2 text-sm">
                <Link href="/courses" className="text-indigo-300 hover:text-white">Courses</Link>
                <span className="text-slate-500">/</span>
                <span className="text-indigo-300">{category?.name || "Other"}</span>
              </div>
              <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">{course.title}</h1>
              <p className="mt-4 max-w-2xl text-slate-300">{course.description}</p>

              {/* Meta row */}
              <div className="mt-5 flex flex-wrap items-center gap-4 text-sm">
                {avgRating > 0 && (
                  <span className="flex items-center gap-1.5">
                    <span className="text-amber-400">★ {avgRating.toFixed(1)}</span>
                    <span className="text-slate-400">({reviews.length} reviews)</span>
                  </span>
                )}
                <span className="text-slate-400">👥 {allLessons.length} lessons</span>
                <span className="text-slate-400">⏱ {formatDuration(totalDuration)}</span>
                <span className="rounded-full bg-indigo-500/30 px-2.5 py-0.5 text-xs font-medium text-indigo-200">
                  {course.level}
                </span>
                <span className="text-slate-400">🌐 {course.language}</span>
              </div>

              {/* Instructor */}
              {instructor && (
                <div className="mt-5 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 font-bold text-white">
                    {instructor.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-sm font-medium">{instructor.name}</div>
                    <div className="text-xs text-slate-400">{instructor.title || "Instructor"}</div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Sidebar card (desktop) */}
            <div className="hidden w-80 shrink-0 lg:block">
              <div className="rounded-2xl bg-white p-6 text-slate-900 shadow-xl">
                <div className="text-3xl font-bold">
                  <CurrencyDisplay priceKES={course.price} />
                </div>
                {course.price === 0 ? (
                  <p className="mt-1 text-sm text-emerald-600">100% Free — no payment needed</p>
                ) : (
                  <p className="mt-1 text-sm text-slate-500">One-time payment · Lifetime access</p>
                )}

                {/* Accepted payment methods — clear local + international options */}
                {course.price > 0 && (
                  <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                      Secure checkout accepts
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                      <span>📲 Telebirr</span>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span>🏦 CBE</span>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span>📱 M-Pesa</span>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span>💳 Card</span>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span>🅿️ PayPal</span>
                    </div>
                  </div>
                )}

                {/* Prerequisites check */}
                {!access && (
                  <div className="mt-3">
                    <PrerequisiteCheck courseId={course.id} />
                  </div>
                )}

                {access ? (
                  <Link
                    href={firstLesson ? `/courses/${course.slug}/chapters/${firstLesson.id}` : "#"}
                    className="mt-4 block rounded-xl bg-emerald-500 px-6 py-3 text-center font-semibold text-white transition hover:bg-emerald-600"
                  >
                    {progress > 0 ? `Continue Learning (${progress}%)` : "Start Course →"}
                  </Link>
                ) : course.archivedAt ? (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-sm text-slate-600">
                    <span className="block font-medium text-slate-700">📦 Course archived</span>
                    <span className="mt-1 block text-xs text-slate-500">
                      This course is no longer open for new enrollment.
                    </span>
                  </div>
                ) : course.price === 0 ? (
                  <Link
                    href={user ? (firstLesson ? `/courses/${course.slug}/chapters/${firstLesson.id}` : "#") : "/register"}
                    className="mt-4 block rounded-xl bg-emerald-500 px-6 py-3 text-center font-semibold text-white transition hover:bg-emerald-600"
                  >
                    {user ? "Start Free Course →" : "Register to Start Free →"}
                  </Link>
                ) : (
                  <Link
                    href={`/checkout/${course.id}`}
                    className="mt-4 block rounded-xl bg-indigo-600 px-6 py-3 text-center font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Enroll Now →
                  </Link>
                )}

                <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-sm text-slate-600">
                  <div className="flex justify-between"><span>📚 Lessons</span><span className="font-medium">{allLessons.length}</span></div>
                  <div className="flex justify-between"><span>⏱ Duration</span><span className="font-medium">{formatDuration(totalDuration)}</span></div>
                  <div className="flex justify-between"><span>📊 Level</span><span className="font-medium">{course.level}</span></div>
                  <div className="flex justify-between"><span>🌐 Language</span><span className="font-medium">{course.language}</span></div>
                  <div className="flex justify-between"><span>🏆 Certificate</span><span className="font-medium">Yes</span></div>
                </div>

                {/* Final Exam button (enrolled students who completed 100%) */}
                {access && progress === 100 && getFinalExamForCourse(course.id) && (
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    {hasPassedFinalExam(user!.id, course.id) ? (
                      <div className="rounded-xl bg-green-50 border border-green-200 p-3 text-center">
                        <span className="text-sm font-semibold text-green-700">✅ Final Exam Passed</span>
                      </div>
                    ) : (
                      <Link
                        href={`/courses/${course.slug}/exam`}
                        className="block rounded-xl bg-amber-500 px-6 py-3 text-center font-bold text-white transition hover:bg-amber-600"
                      >
                        📋 Take Final Exam
                      </Link>
                    )}
                  </div>
                )}

                {/* Labs & Tools (enrolled students only) */}
                {access && (
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <Link
                      href={`/courses/${course.slug}/labs`}
                      className="block rounded-xl bg-violet-50 border border-violet-200 px-4 py-3 text-center font-semibold text-violet-700 transition hover:bg-violet-100"
                    >
                      🧪 Labs & Tools
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile CTA bar */}
      <div className="sticky top-0 z-30 bg-white shadow-sm lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <span className="text-xl font-bold text-slate-900"><CurrencyDisplay priceKES={course.price} showSelector={false} /></span>
          {access ? (
            <Link
              href={firstLesson ? `/courses/${course.slug}/chapters/${firstLesson.id}` : "#"}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 font-semibold text-white"
            >
              {progress > 0 ? `Continue (${progress}%)` : "Start →"}
            </Link>
          ) : course.archivedAt ? (
            <span className="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-medium text-slate-500">
              📦 Archived
            </span>
          ) : course.price === 0 ? (
            <Link
              href={user ? (firstLesson ? `/courses/${course.slug}/chapters/${firstLesson.id}` : "#") : "/register"}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 font-semibold text-white"
            >
              {user ? "Start Free →" : "Register →"}
            </Link>
          ) : (
            <Link
              href={`/checkout/${course.id}`}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white"
            >
              Enroll →
            </Link>
          )}
        </div>
      </div>

      {/* Main content */}
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Left: about + modules + reviews */}
          <div className="lg:col-span-2">
            {/* About — deeper dive (the hero above carries the one-line summary) */}
            <h2 className="text-xl font-bold text-slate-900">About this course</h2>
            <p className="mt-3 text-slate-600 leading-relaxed">
              This {course.level.toLowerCase()}-level {catName} track runs across {modules.length}{" "}
              {modules.length === 1 ? "module" : "modules"} and {allLessons.length} lessons —{" "}
              {formatDuration(totalDuration)} of guided content{labCount > 0 ? `, including ${labCount} hands-on ${labCount === 1 ? "lab" : "labs"}` : ""}
              {quizCount > 0 ? ` and ${quizCount} ${quizCount === 1 ? "quiz" : "quizzes"}` : ""}.
              {course.language ? ` Taught in ${course.language}.` : ""} Here&apos;s who it&apos;s for,
              what you need, and where it takes you:
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {/* Who it's for */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-slate-900">👥 Who this course is for</h3>
                <ul className="mt-2.5 space-y-1.5 text-sm text-slate-600">
                  {whoFor.map((w) => (
                    <li key={w} className="flex items-start gap-2">
                      <span className="mt-0.5 text-indigo-500">•</span>
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Prerequisites */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-slate-900">📋 Prerequisites</h3>
                {prereqText ? (
                  <p className="mt-2.5 text-sm text-slate-600">{prereqText}</p>
                ) : (
                  <ul className="mt-2.5 space-y-1.5 text-sm text-slate-600">
                    {prereqCourses.map((p) => (
                      <li key={p.id} className="flex items-start gap-2">
                        <span className="mt-0.5 text-amber-500">▲</span>
                        <Link href={`/courses/${p.slug}`} className="text-indigo-600 hover:underline dark:text-indigo-400">
                          {p.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Format & requirements */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-slate-900">🖥 Format & requirements</h3>
                <ul className="mt-2.5 space-y-1.5 text-sm text-slate-600">
                  {formatItems.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <span className="mt-0.5 text-emerald-500">✓</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* After this course */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-slate-900">🎯 After this course</h3>
                <ul className="mt-2.5 space-y-1.5 text-sm text-slate-600">
                  {outcomeItems.map((o) => (
                    <li key={o} className="flex items-start gap-2">
                      <span className="mt-0.5 text-violet-500">→</span>
                      <span>{o}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* What you'll learn */}
            <div className="mt-6 rounded-xl border border-indigo-100 bg-indigo-50/50 p-5">
              <h3 className="font-bold text-slate-900">🎯 What you&apos;ll learn</h3>
              <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
                {allLessons.slice(0, 6).map((l) => (
                  <li key={l.id} className="flex items-start gap-2">
                    <span className="text-emerald-500">✓</span>
                    <span>
                      {l.title}
                      {(l.type === "lab" || l.type === "ctf") && (
                        <span className="ml-1.5 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                          HANDS-ON
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Course content - modules */}
            <h2 className="mt-10 text-xl font-bold text-slate-900">Course content</h2>
            <p className="mt-1 text-sm text-slate-500">
              {modules.length} {modules.length === 1 ? "module" : "modules"} · {allLessons.length} lessons · {formatDuration(totalDuration)}
            </p>

            <div className="mt-4 space-y-3">
              {modules.map((mod, mi) => {
                const modLessons = getLessonsForModule(mod.id);
                const modDuration = modLessons.reduce((s, l) => s + (l.duration || 0), 0);
                return (
                  <div key={mod.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex items-center justify-between bg-slate-50 px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                          {mi + 1}
                        </span>
                        <span className="font-semibold text-slate-800">{mod.title}</span>
                      </div>
                      <span className="text-xs text-slate-400">
                        {modLessons.length} lessons · {formatDuration(modDuration)}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {modLessons.map((lesson, li) => {
                        const canAccess = access || lesson.preview;
                        return (
                          <div
                            key={lesson.id}
                            className="flex items-center justify-between px-5 py-3"
                          >
                            <div className="flex items-center gap-3">
                              <span className="text-slate-400">{lessonIcon(lesson.type)}</span>
                              <div>
                                <div className="text-sm font-medium text-slate-700">
                                  {mi + 1}.{li + 1} {lesson.title}
                                  {(lesson.type === "lab" || lesson.type === "ctf") && (
                                    <span className="ml-1.5 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                                      {lesson.type === "ctf" ? "CTF" : "LAB"}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-400">
                                  {lesson.duration}m{lesson.preview && !access ? " · Preview" : ""}
                                </div>
                              </div>
                            </div>
                            {canAccess ? (
                              <Link
                                href={`/courses/${course.slug}/chapters/${lesson.id}`}
                                className="rounded-lg bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-100"
                              >
                                {access ? "View" : "Preview"}
                              </Link>
                            ) : (
                              <span className="text-slate-300">🔒</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {modules.length === 0 && allLessons.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-sm text-slate-500">
                    Lessons are being organized into modules. Check back soon!
                  </p>
                </div>
              )}
            </div>

            {/* FAQ — answers backed by Terms of Service & checkout */}
            <h2 className="mt-10 text-xl font-bold text-slate-900">Frequently asked questions</h2>
            <div className="mt-4 space-y-2">
              {faqItems.map((f) => (
                <details
                  key={f.q}
                  className="group rounded-xl border border-slate-200 bg-white transition open:border-indigo-200 open:bg-indigo-50/30 dark:border-slate-700 dark:bg-slate-800 dark:open:border-indigo-800 dark:open:bg-indigo-950/20"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-sm font-semibold text-slate-800 marker:hidden dark:text-slate-200 [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span className="shrink-0 text-slate-400 transition-transform group-open:rotate-180">▾</span>
                  </summary>
                  <p className="px-5 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{f.a}</p>
                </details>
              ))}
            </div>

            {/* Reviews */}
            {reviews.length > 0 && (
              <div className="mt-10">
                <h2 className="text-xl font-bold text-slate-900">Student Reviews</h2>
                <div className="mt-3 flex items-center gap-4">
                  <div className="text-4xl font-bold text-slate-900">{avgRating.toFixed(1)}</div>
                  <div>
                    <Stars rating={avgRating} size="text-lg" />
                    <div className="text-sm text-slate-500">{reviews.length} reviews</div>
                  </div>
                </div>
                <div className="mt-5 space-y-4">
                  {reviews.map((rev) => {
                    const revUser = getInstructor(rev.userId);
                    return (
                      <div key={rev.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                            {revUser?.name?.charAt(0).toUpperCase() || "U"}
                          </div>
                          <div>
                            <div className="text-sm font-medium text-slate-800">{revUser?.name || "Anonymous"}</div>
                            <Stars rating={rev.rating} size="text-xs" />
                          </div>
                        </div>
                        <p className="mt-3 text-sm text-slate-600">{rev.comment}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right sidebar (mobile shows below, desktop shows sticky) */}
          <div className="lg:col-span-1">
            <div className="lg:sticky lg:top-6 space-y-6">
              {/* Instructor card */}
              {instructor && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="font-bold text-slate-900">👨‍🏫 Instructor</h3>
                  <div className="mt-4 flex items-center gap-3">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-xl font-bold text-white">
                      {instructor.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-semibold text-slate-800">{instructor.name}</div>
                      <div className="text-sm text-slate-500">{instructor.title || "Instructor"}</div>
                    </div>
                  </div>
                  {instructor.bio && (
                    <p className="mt-3 text-sm text-slate-600 leading-relaxed">{instructor.bio}</p>
                  )}
                </div>
              )}

              {/* Related courses */}
              {relatedCourses.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="font-bold text-slate-900">Related Courses</h3>
                  <div className="mt-3 space-y-3">
                    {relatedCourses.map((rc) => (
                      <Link
                        key={rc.id}
                        href={`/courses/${rc.slug}`}
                        className="block rounded-lg p-2 transition hover:bg-slate-50"
                      >
                        <div className="text-sm font-medium text-slate-800 hover:text-indigo-600">{rc.title}</div>
                        <div className="mt-1 text-xs text-slate-500">
                          {rc.categoryIcon} {rc.categoryName} · {rc.lessonCount} lessons
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* AI Tutor — floating chat widget */}
      {user && access && <AITutor courseId={course.id} courseTitle={course.title} />}
    </div>
  );
}
