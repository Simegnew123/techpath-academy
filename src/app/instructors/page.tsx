import type { Metadata } from "next";
import Link from "next/link";
import { readDB } from "@/lib/store";
import { listInstructorProfiles } from "@/lib/instructors";
import { isVerifiedExpert } from "@/lib/experts";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Our Instructors — TechPath Academy",
  description:
    "Learn from verified networking, cybersecurity, Linux, and AI instructors with years of hands-on industry experience.",
  alternates: { canonical: "/instructors" },
};

export default function InstructorsPage() {
  const db = readDB();
  const profiles = listInstructorProfiles();

  const cards = profiles.map((p) => {
    const user = db.users.find((u) => u.id === p.userId);
    const courses = db.courses.filter(
      (c) => c.instructorId === p.userId && c.published && !c.archivedAt
    );
    let studentCount = 0;
    let ratingSum = 0;
    let ratingCount = 0;
    for (const course of courses) {
      studentCount += db.enrollments.filter((e) => e.courseId === course.id).length;
      for (const r of db.reviews.filter((rev) => rev.courseId === course.id)) {
        ratingSum += r.rating;
        ratingCount += 1;
      }
    }
    return {
      profile: p,
      user,
      courseCount: courses.length,
      studentCount,
      averageRating: ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : 0,
      reviewCount: ratingCount,
      verified: isVerifiedExpert(p.userId),
    };
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Our Instructors</h1>
      <p className="mt-2 max-w-2xl text-slate-500 dark:text-slate-400">
        Learn from practicing engineers — every instructor teaches what they do daily in
        production networks, security operations, and cloud platforms.
      </p>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(({ profile, user, courseCount, studentCount, averageRating, reviewCount, verified }) => (
          <Link
            key={profile.id}
            href={`/instructors/${profile.slug}`}
            className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="flex items-start gap-4">
              {user?.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="h-14 w-14 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-xl font-bold text-white">
                  {(user?.name || "I").charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h2 className="truncate font-bold text-slate-900 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-300">
                  {user?.name || "Instructor"}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{profile.headline}</p>
                {verified && (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                    ✓ Verified Expert
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {profile.specialties.slice(0, 4).map((s) => (
                <span
                  key={s}
                  className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300"
                >
                  {s}
                </span>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center dark:border-slate-700">
              <div>
                <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{courseCount}</p>
                <p className="text-[11px] uppercase tracking-wide text-slate-400">Courses</p>
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{studentCount}</p>
                <p className="text-[11px] uppercase tracking-wide text-slate-400">Students</p>
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {averageRating > 0 ? `★ ${averageRating}` : "—"}
                </p>
                <p className="text-[11px] uppercase tracking-wide text-slate-400">{reviewCount} reviews</p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {cards.length === 0 && (
        <div className="mt-12 text-center">
          <div className="text-5xl">👩‍🏫</div>
          <p className="mt-4 text-slate-400">Instructor profiles coming soon.</p>
        </div>
      )}
    </div>
  );
}
