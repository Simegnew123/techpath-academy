import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CourseCard from "@/components/CourseCard";
import InquiryForm from "@/components/InquiryForm";
import ShareButton from "@/components/ShareButton";
import AskQuestionForm from "@/components/AskQuestionForm";
import { getInstructorPublicData } from "@/lib/instructors";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = getInstructorPublicData(slug);
  if (!data) return { title: "Instructor not found — TechPath Academy" };
  return {
    title: `${data.name} — ${data.profile.headline} | TechPath Academy`,
    description: `${data.name}: ${data.profile.headline}. ${data.stats.courseCount} courses, ${data.stats.studentCount} students taught. ${data.profile.specialties.join(", ")}.`,
    alternates: { canonical: `/instructors/${data.profile.slug}` },
  };
}

function formatSessionDate(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function InstructorProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = getInstructorPublicData(slug);
  if (!data) notFound();

  const { profile, stats } = data;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      {/* ─── Hero ─── */}
      <div className="bg-gradient-to-br from-indigo-600 via-purple-600 to-indigo-700 px-4 py-14 text-white">
        <div className="mx-auto max-w-5xl">
          <p className="text-xs uppercase tracking-widest text-white/70">Instructor Profile</p>

          <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-start">
            {data.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={data.avatar}
                alt={data.name}
                className="h-24 w-24 rounded-2xl border-4 border-white/20 object-cover shadow-lg"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-white/20 bg-white/10 text-4xl font-bold shadow-lg backdrop-blur">
                {data.name.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-bold">{data.name}</h1>
                {data.verified && (
                  <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold text-emerald-100 ring-1 ring-emerald-300/40">
                    ✓ Verified Expert
                  </span>
                )}
                {/* Live availability indicator */}
                {profile.bookingEnabled ? (
                  <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-100 ring-1 ring-emerald-400/30">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    </span>
                    Available for sessions
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/60">
                    <span className="h-2 w-2 rounded-full bg-slate-400" />
                    Not accepting bookings
                  </span>
                )}
              </div>
              <p className="mt-1 text-lg text-white/90">{profile.headline}</p>
              {data.title && <p className="text-sm text-white/70">{data.title}</p>}

              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                <span className="rounded-full bg-white/10 px-3 py-1 backdrop-blur">
                  🎯 {profile.yearsExperience}+ years experience
                </span>
                {stats.averageRating > 0 && (
                  <span className="rounded-full bg-white/10 px-3 py-1 backdrop-blur">
                    ★ {stats.averageRating} ({stats.reviewCount} reviews)
                  </span>
                )}
                {profile.languages.map((l) => (
                  <span key={l} className="rounded-full bg-white/10 px-3 py-1 backdrop-blur">
                    🗣 {l}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {profile.specialties.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-white/15 px-3 py-1 text-sm font-medium backdrop-blur"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#courses"
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-indigo-700 shadow transition hover:bg-indigo-50"
            >
              View Courses ({stats.courseCount})
            </a>
            <a
              href="/sessions"
              className="rounded-xl bg-white/15 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur ring-1 ring-white/30 transition hover:bg-white/25"
            >
              📅 Book Live Session
            </a>
            {profile.calendlyUrl && (
              <a
                href={profile.calendlyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-white/15 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur ring-1 ring-white/30 transition hover:bg-white/25"
              >
                📆 Open Booking Calendar
              </a>
            )}
            <ShareButton slug={profile.slug} />
          </div>
        </div>
      </div>

      {/* ─── Stats bar ─── */}
      <div className="border-b border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 px-4 py-6 text-center sm:grid-cols-4">
          <div>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stats.courseCount}</p>
            <p className="text-xs uppercase tracking-wide text-slate-400">Courses</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stats.studentCount}</p>
            <p className="text-xs uppercase tracking-wide text-slate-400">Students</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {stats.averageRating > 0 ? `★ ${stats.averageRating}` : "—"}
            </p>
            <p className="text-xs uppercase tracking-wide text-slate-400">Avg rating</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{data.labs.length}</p>
            <p className="text-xs uppercase tracking-wide text-slate-400">Hands-on labs</p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl space-y-12 px-4 py-12">
        {/* ─── About ─── */}
        {(data.bio || profile.availabilityNote) && (
          <section>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">About</h2>
            <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
              {data.bio && (
                <p className="text-slate-600 dark:text-slate-300">{data.bio}</p>
              )}
              {profile.availabilityNote && (
                <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  ⏰ <span className="font-medium">Availability:</span> {profile.availabilityNote}
                </p>
              )}
            </div>
          </section>
        )}

        {/* ─── Upcoming Live Sessions ─── */}
        {data.upcomingSessions.length > 0 && (
          <section id="sessions" className="scroll-mt-20">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Upcoming Live Sessions
              </h2>
              <a
                href="/sessions"
                className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                All sessions →
              </a>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {data.upcomingSessions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                        {s.category}
                      </span>
                      <h3 className="mt-2 font-bold text-slate-900 dark:text-slate-100">{s.title}</h3>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        🕐 {formatSessionDate(s.startTime)} ({s.timezone})
                      </p>
                    </div>
                    <span className="whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                      {s.seatsRemaining} seats left
                    </span>
                  </div>
                  <a
                    href="/sessions"
                    className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
                  >
                    Register →
                  </a>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ─── Courses ─── */}
        <section id="courses" className="scroll-mt-20">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Courses ({stats.courseCount})
          </h2>
          <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.courses.map((c) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>
        </section>

        {/* ─── Hands-on Labs ─── */}
        {data.labs.length > 0 && (
          <section id="labs" className="scroll-mt-20">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Hands-on Labs ({data.labs.length}+)
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Practice environments bundled with the courses — run real tools, break real
              (sandboxed) systems.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.labs.map((lab) => (
                <a
                  key={lab.id}
                  href={`/courses/${lab.courseSlug}`}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700 dark:bg-slate-800"
                >
                  <span className="text-2xl" aria-hidden="true">{lab.icon}</span>
                  <h3 className="mt-2 font-semibold text-slate-900 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-300">
                    {lab.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    {lab.description}
                  </p>
                  <p className="mt-3 text-[11px] font-medium uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                    {lab.courseTitle}
                  </p>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* ─── Teaching Philosophy ─── */}
        {profile.teachingPhilosophy && (
          <section>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Teaching Philosophy
            </h2>
            <blockquote className="mt-3 rounded-2xl border-l-4 border-indigo-500 bg-white p-6 text-slate-600 italic dark:bg-slate-800 dark:text-slate-300">
              &ldquo;{profile.teachingPhilosophy}&rdquo;
            </blockquote>
          </section>
        )}

        {/* ─── Certifications ─── */}
        {profile.certifications && profile.certifications.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Certifications & Credentials
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {profile.certifications.map((cert) => (
                <span
                  key={cert}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  🏅 {cert}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* ─── Q&A ─── */}
        {(data.questions.length > 0 || profile.bookingEnabled) && (
          <section id="qa" className="scroll-mt-20">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Learner Q&amp;A {data.questions.length > 0 && `(${data.questions.length})`}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Questions from other learners, answered by {data.name.split(" ")[0]}.
            </p>

            {data.questions.length > 0 && (
              <div className="mt-4 space-y-4">
                {data.questions.slice(0, 5).map((q) => (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 text-lg" aria-hidden="true">❓</span>
                      <div className="flex-1">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {q.question}
                        </p>
                        <p className="text-xs text-slate-400">
                          asked by {q.userName} ·{" "}
                          {new Date(q.createdAt).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>

                        <div className="mt-4 flex items-start gap-3 border-t border-slate-100 pt-4 dark:border-slate-700">
                          <span className="mt-0.5 text-lg" aria-hidden="true">💡</span>
                          <div>
                            <p className="text-sm text-slate-600 dark:text-slate-300">{q.answer}</p>
                            <p className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                              — {data.name.split(" ")[0]},{" "}
                              {new Date(q.answeredAt).toLocaleDateString("en-GB", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950 p-6 text-white">
              <h3 className="text-lg font-bold">Have a question?</h3>
              <p className="mt-1 text-sm text-white/60">
                Ask about course content, career paths, or the labs. Your question will be
                answered here (anonymously if you prefer — just ask in the question).
              </p>
              <div className="mt-4">
                <AskQuestionForm slug={profile.slug} />
              </div>
            </div>
          </section>
        )}

        {/* ─── Reviews ─── */}
        {data.reviews.length > 0 && (
          <section>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Learner Reviews ({stats.reviewCount})
            </h2>

            <div className="mt-4 grid gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
                <p className="text-4xl font-bold text-slate-900 dark:text-slate-100">
                  {stats.averageRating}
                </p>
                <p className="text-sm text-slate-400">average rating</p>
                <div className="mt-4 space-y-2">
                  {([5, 4, 3, 2, 1] as const).map((star) => {
                    const count = data.ratingBreakdown[star];
                    const pct =
                      stats.reviewCount > 0 ? Math.round((count / stats.reviewCount) * 100) : 0;
                    return (
                      <div key={star} className="flex items-center gap-2 text-xs">
                        <span className="w-6 text-slate-500 dark:text-slate-400">{star}★</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                          <div
                            className="h-full rounded-full bg-amber-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-8 text-right text-slate-400">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4 lg:col-span-2">
                {data.reviews.slice(0, 6).map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                          {r.studentName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                            {r.studentName}
                          </p>
                          <a
                            href={`/courses/${r.courseSlug}`}
                            className="text-xs text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            {r.courseTitle}
                          </a>
                        </div>
                      </div>
                      <span className="text-sm text-amber-500">{"★".repeat(r.rating)}</span>
                    </div>
                    <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{r.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ─── Enterprise training CTA ─── */}
        <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950 p-8 text-white">
          <h2 className="text-xl font-bold">Enterprise & Team Training</h2>
          <p className="mt-2 max-w-2xl text-sm text-white/70">
            Need this expertise in-house? Get a custom cohort for your organization —
            banks, telecoms, hospitals, and government networks. Instructor-led,
            lab-based, with completion tracking and certificates.
          </p>
          <div className="mt-6">
            <InquiryForm
              instructorSlug={profile.slug}
              instructorName={data.name}
              headline={profile.headline}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
