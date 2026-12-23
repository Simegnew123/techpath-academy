import Link from "next/link";
import CourseCard from "@/components/CourseCard";
import TerminalDemo from "@/components/TerminalDemo";
import CareerPathSelector from "@/components/CareerPathSelector";
import AudienceHero from "@/components/AudienceHero";
import PreFooterCTA from "@/components/PreFooterCTA";
import { getCourses } from "@/lib/courses";
import { CATEGORIES } from "@/lib/categories";
import { buildCourseCardData } from "@/lib/courseData";
import { getLessonsForCourse, readDB } from "@/lib/store";
import { getInstructorProfileByUserId } from "@/lib/instructors";

export const revalidate = 60;

export default function HomePage() {
  const courses = getCourses();
  const published = courses.filter((c) => c.published && !c.archivedAt);
  const allCardData = published.map(buildCourseCardData);

  const free = allCardData.filter((c) => c.price === 0).slice(0, 3);
  const paid = allCardData.filter((c) => c.price > 0).slice(0, 6);
  const featured = [...allCardData].sort((a, b) => b.rating - a.rating).slice(0, 3);

  const totalLessons = published.reduce(
    (sum, c) => sum + getLessonsForCourse(c.id).length, 0
  );
  const db = readDB();
  const totalQuizzes = db.quizzes.length;
  const totalCertificates = db.certificates.length;
  const totalStudents = db.enrollments.length;
  const careerPaths = CATEGORIES.filter((c) => c.slug !== "other").length;

  // Real reviews only — no fabricated testimonials. If a learner hasn't
  // publicly reviewed a course, we don't invent a quote for them.
  const realReviews = db.reviews
    .filter((r) => r.comment && r.comment.length > 20 && r.rating >= 4)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3)
    .map((r) => {
      const student = db.users.find((u) => u.id === r.userId);
      const course = db.courses.find((c) => c.id === r.courseId);
      return {
        quote: r.comment as string,
        name: student?.name || "TechPath learner",
        role: course ? `Studying ${course.title}` : "TechPath Academy learner",
        avatar: (student?.name || "L").charAt(0).toUpperCase(),
      };
    });

  // Founder: real account data (photo, certifications) — falls back to initials
  const founder = db.users.find((u) => u.role === "admin") || db.users[0];
  const founderProfile = founder ? getInstructorProfileByUserId(founder.id) : undefined;
  const founderSkills =
    founderProfile?.specialties?.length
      ? founderProfile.specialties
      : ["Network Engineering", "Linux Security", "Penetration Testing", "Cloud Infrastructure"];
  const founderCerts = founderProfile?.certifications || [];

  // Real, verifiable specs — never show 0+
  const specs = [
    { value: `${careerPaths}`, label: "Career Tracks" },
    { value: `${published.length}`, label: "Published Courses" },
    { value: `${totalLessons}`, label: "Lessons & Labs" },
    { value: totalQuizzes > 0 ? `${totalQuizzes}` : "Auto-graded", label: "Quizzes" },
  ];

  return (
    <div>
      {/* ===============================================
          HERO — audience-switching value proposition
          (Enterprise / University / Teams / Learners)
          =============================================== */}
      <AudienceHero specs={specs} terminal={<TerminalDemo />} />

      {/* ===============================================
          CAREER PATH SELECTOR — interactive
          =============================================== */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Choose Your Career Path</h2>
          <p className="mt-2 text-slate-500 dark:text-slate-400">
            Click a role to see the full curriculum roadmap, required tools, and estimated timeline.
          </p>
        </div>
        <div className="mt-8">
          <CareerPathSelector />
        </div>
      </section>

      {/* ===============================================
          FEATURED COURSES
          =============================================== */}
      {featured.length > 0 && (
        <section className="bg-slate-50 py-16 dark:bg-slate-950/50">
          <div className="mx-auto max-w-6xl px-4">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Top-Rated Courses</h2>
                <p className="mt-2 text-slate-500 dark:text-slate-400">Most loved by our students</p>
              </div>
              <Link
                href="/courses"
                className="text-sm font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
              >
                View all →
              </Link>
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ===============================================
          FREE TUTORIALS
          =============================================== */}
      <section id="free-tutorials" className="bg-white py-16 dark:bg-slate-900">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Free Tutorials</h2>
              <p className="mt-2 text-slate-500 dark:text-slate-400">Start learning right now — no account or payment needed</p>
            </div>
            <Link
              href="/courses"
              className="text-sm font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              View all →
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {free.length > 0 ? (
              free.map((course) => <CourseCard key={course.id} course={course} />)
            ) : (
              <p className="text-slate-400 dark:text-slate-500">New free tutorials coming soon — check back!</p>
            )}
          </div>
        </div>
      </section>

      {/* ===============================================
          TRY BEFORE YOU SIGN UP — interactive previews
          =============================================== */}
      <section className="bg-slate-50 py-16 dark:bg-slate-950/50">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Try Before You Sign Up</h2>
            <p className="mt-2 text-slate-500 dark:text-slate-400">
              Get a feel for the learning experience — no registration required
            </p>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            <Link
              href="/placement"
              className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-800 dark:hover:border-indigo-600"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 dark:bg-indigo-950">
                <svg className="h-6 w-6 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <h3 className="mt-4 font-bold text-slate-900 dark:text-slate-100">Skill Placement Quiz</h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Answer 3 quick questions and we'll recommend the right starting point for your level.
              </p>
              <span className="mt-3 inline-block text-sm font-medium text-indigo-600 dark:text-indigo-400 group-hover:underline">
                Take the quiz →
              </span>
            </Link>

            <Link
              href="/flashcards"
              className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-800 dark:hover:border-indigo-600"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-100 dark:bg-purple-950">
                <svg className="h-6 w-6 text-purple-600 dark:text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 8l-4 4 4 4m6-8l4 4-4 4" />
                </svg>
              </div>
              <h3 className="mt-4 font-bold text-slate-900 dark:text-slate-100">Flashcard Preview</h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Flip through sample flashcards with spaced repetition — see how memory retention works.
              </p>
              <span className="mt-3 inline-block text-sm font-medium text-indigo-600 dark:text-indigo-400 group-hover:underline">
                Try flashcards →
              </span>
            </Link>

            <Link
              href="/search"
              className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-800 dark:hover:border-indigo-600"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-100 dark:bg-green-950">
                <svg className="h-6 w-6 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <h3 className="mt-4 font-bold text-slate-900 dark:text-slate-100">Search Lessons</h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Search across all courses, lessons, and books — find exactly what you need to learn.
              </p>
              <span className="mt-3 inline-block text-sm font-medium text-indigo-600 dark:text-indigo-400 group-hover:underline">
                Start searching →
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* ===============================================
          WHY CHOOSE US — improved copy, no generic buzzwords
          =============================================== */}
      <section className="bg-white py-16 dark:bg-slate-900">
        <div className="mx-auto max-w-6xl px-4">
          <div>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Built for how IT actually works</h2>
            <p className="mt-2 text-slate-500 dark:text-slate-400">Not another video-only platform</p>
          </div>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                title: "Hands-On Labs",
                desc: "Every course includes command-line exercises and lab scenarios you'd encounter on the job — not just slides.",
                icon: (
                  <svg className="h-6 w-6 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                ),
              },
              {
                title: "Verifiable Certificates",
                desc: "Completion certificates are cryptographically signed with SHA-256 hashes and QR-code verification.",
                icon: (
                  <svg className="h-6 w-6 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                  </svg>
                ),
              },
              {
                title: "Learn Anywhere, Anytime",
                desc: "Mobile-friendly interface with dark mode, offline notes, bookmarks, and Pomodoro timer built in.",
                icon: (
                  <svg className="h-6 w-6 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 18h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                ),
              },
              {
                title: "Career-Track Roadmaps",
                desc: "Follow structured paths from beginner to job-ready, with skill matrices and progress tracking.",
                icon: (
                  <svg className="h-6 w-6 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                  </svg>
                ),
              },
            ].map((f) => (
              <div key={f.title} className="rounded-2xl border border-slate-200 p-6 dark:border-slate-700">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950">
                  {f.icon}
                </div>
                <h3 className="mt-4 font-bold text-slate-900 dark:text-slate-100">{f.title}</h3>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===============================================
          TESTIMONIALS — real reviews only (hidden until learners review)
          =============================================== */}
      {realReviews.length > 0 && (
      <section className="border-t border-slate-200 py-16 dark:border-slate-800">
        <div className="mx-auto max-w-5xl px-4">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100">What learners say</h2>
            <p className="mt-2 text-slate-500 dark:text-slate-400">
              Real feedback from students who put in the work.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {realReviews.map((t) => (
              <div key={`${t.name}-${t.role}`} className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
                {/* Stars */}
                <div className="flex gap-0.5 text-amber-400">
                  {[1,2,3,4,5].map((s) => (
                    <svg key={s} className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
                  ))}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300" dangerouslySetInnerHTML={{ __html: t.quote }} />
                <div className="mt-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    {t.avatar}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* ===============================================
          FOUNDER / INSTRUCTOR — Trust & credibility
          =============================================== */}
      <section className="border-t border-slate-200 bg-slate-50 py-16 dark:border-slate-800 dark:bg-slate-950/50">
        <div className="mx-auto max-w-4xl px-4">
          <div className="grid items-center gap-8 md:grid-cols-3">
            {/* Avatar — real uploaded photo, falls back to initials */}
            <div className="flex justify-center md:justify-start">
              {founder?.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={founder.avatar}
                  alt={founder?.name || "Founder"}
                  className="h-32 w-32 rounded-2xl object-cover shadow-xl ring-4 ring-indigo-100 dark:ring-indigo-950"
                />
              ) : (
                <div className="flex h-32 w-32 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-5xl font-bold text-white shadow-xl">
                  {(founder?.name || "SA").split(" ").map((w) => w.charAt(0)).slice(0, 2).join("").toUpperCase()}
                </div>
              )}
            </div>

            {/* Bio */}
            <div className="md:col-span-2">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Meet the instructor</h2>
              <h3 className="mt-1 text-lg font-semibold text-indigo-600 dark:text-indigo-400">Simegnew Ademe</h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Founder &amp; Lead Instructor, TechPath Academy</p>

              <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Simegnew built TechPath Academy from the ground up with one goal: make practical IT training
                accessible to everyone, not just those who can afford expensive bootcamps. With years of
                hands-on experience in network engineering and cybersecurity, every course here is designed
                around real-world scenarios — not just theory.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {founderSkills.map((skill) => (
                  <span key={skill} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                    {skill}
                  </span>
                ))}
              </div>

              {founderCerts.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {founderCerts.map((cert) => (
                    <span key={cert} className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-900">
                      🏅 {cert}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-6 flex gap-3">
                <Link href="/contact" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-600 dark:text-slate-300">
                  Get in touch
                </Link>
                <Link href="/instructors/simegnew-ademe" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-600 dark:text-slate-300">
                  View full profile
                </Link>
                <Link href="/courses" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                  Explore courses
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===============================================
          CTA — session-aware (different for logged-in users)
          =============================================== */}
      <PreFooterCTA />

      {/* ===============================================
          SEO: JSON-LD structured data — EducationalOrganization
          Helps Google show rich results (courses, ratings)
          =============================================== */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "EducationalOrganization",
            name: "TechPath Academy",
            url: "https://techpath-academy.onrender.com",
            description:
              "Lab-based IT training platform offering courses in IT Support, Networking, Cyber Security, Database Administration, and AI.",
            founder: {
              "@type": "Person",
              name: "Simegnew Ademe",
            },
            knowsAbout: [
              "IT Support",
              "Networking",
              "Cyber Security",
              "Ethical Hacking",
              "Database Administration",
              "Artificial Intelligence",
            ],
            hasOfferCatalog: {
              "@type": "OfferCatalog",
              name: "IT Training Courses",
              itemListElement: published.slice(0, 6).map((c) => ({
                "@type": "Course",
                name: c.title,
                description: c.description.slice(0, 200),
                provider: {
                  "@type": "EducationalOrganization",
                  name: "TechPath Academy",
                  url: "https://techpath-academy.onrender.com",
                },
              })),
            },
          }),
        }}
      />
    </div>
  );
}
