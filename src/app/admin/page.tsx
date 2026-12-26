import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, isDefaultAdminPassword } from "@/lib/auth";
import { getCourses, getLessons, formatPrice } from "@/lib/courses";
import {
  readDB,
  getCategoryById,
  getModulesForCourse,
  getReviewsForCourse,
  getAverageRating,
  getPlatformStats,
} from "@/lib/store";
import RecertCheckButton from "@/components/RecertCheckButton";
import SeedDemoButton from "@/components/SeedDemoButton";
import ArchiveToggle from "@/components/ArchiveToggle";
import ResetDbButton from "@/components/ResetDbButton";

export const revalidate = 0;

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin" && user.role !== "instructor" && user.role !== "teaching_assistant" && user.role !== "auditor") redirect("/");

  // Auditors only see audit logs
  if (user.role === "auditor") redirect("/admin/audit-logs");

  const db = readDB();
  const stats = getPlatformStats();

  // Security posture for the signed-in admin
  const usingDefaultPassword =
    user.role === "admin" && isDefaultAdminPassword(user.passwordHash);
  const mfaMissing = user.role === "admin" && !user.mfaEnabled;
  const allCourses = getCourses();
  // Instructors see only their own courses; admins see all
  const courses =
    user.role === "admin"
      ? allCourses
      : allCourses.filter((c) => c.instructorId === user.id);

  // Stats
  const publishedCount = courses.filter((c) => c.published).length;
  const totalLessons = courses.reduce(
    (s, c) => s + getLessons(c.id).length, 0
  );
  const totalEnrollments = db.enrollments.filter((e) =>
    courses.some((c) => c.id === e.courseId)
  ).length;
  const totalRevenue = db.payments
    .filter((p) => p.status === "paid" && courses.some((c) => c.id === p.courseId))
    .reduce((s, p) => s + p.amount, 0);
  const totalReviews = courses.reduce(
    (s, c) => s + getReviewsForCourse(c.id).length, 0
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      {/* Security banners */}
      {(usingDefaultPassword || mfaMissing) && (
        <div className="mb-6 space-y-3">
          {usingDefaultPassword && (
            <div className="rounded-xl border-2 border-red-400 bg-red-50 p-4 text-sm text-red-800">
              <p>
                <strong>⚠️ Security alert — default password detected.</strong>{" "}
                This admin account still authenticates with the bootstrap
                password, which is public knowledge.{" "}
                <Link href="/settings" className="font-bold underline">
                  Change your password now
                </Link>
                .
              </p>
            </div>
          )}
          {mfaMissing && (
            <div className="rounded-xl border-2 border-amber-400 bg-amber-50 p-4 text-sm text-amber-800">
              <p>
                <strong>🔐 MFA is not enabled.</strong> Admin accounts must use
                multi-factor authentication (TOTP).{" "}
                <Link href="/settings" className="font-bold underline">
                  Enable MFA in Settings
                </Link>
                .
              </p>
            </div>
          )}
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">
            {user.role === "admin" ? "Admin Dashboard" : "Instructor Dashboard"}
          </h1>
          <p className="mt-1 text-slate-500">
            {user.role === "admin"
              ? "Manage all courses, students, and platform settings."
              : "Manage your courses and training content."}
          </p>
        </div>
        <div className="flex gap-3">
          {user.role === "admin" && (
            <Link
              href="/admin/audit-logs"
              className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              📋 Audit Logs
            </Link>
          )}
          <Link
            href="/admin/books"
            className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            📚 Manage Books
          </Link>
          <Link
            href="/admin/exam"
            className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-2.5 font-semibold text-[#fcd34d] hover:text-amber-700 transition hover:bg-amber-100"
          >
            📋 Final Exam Builder
          </Link>
          {user.role === "admin" && (
            <>
              <Link
                href="/admin/users"
                className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                👥 Users
              </Link>
              <Link
                href="/admin/grading"
                className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                📝 Grading
              </Link>
              <Link
                href="/admin/analytics"
                className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                📊 Analytics
              </Link>
              <Link
                href="/admin/payments"
                className="rounded-xl border border-green-300 bg-green-50 px-5 py-2.5 font-semibold text-green-700 transition hover:bg-green-100"
              >
                💳 Payments
              </Link>
              <Link
                href="/admin/subscriptions"
                className="rounded-xl border border-indigo-300 bg-indigo-50 px-5 py-2.5 font-semibold text-indigo-700 transition hover:bg-indigo-100"
              >
                ⭐ Subscriptions
              </Link>
            </>
          )}
          <Link
            href="/admin/new"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white transition hover:bg-indigo-700"
          >
            + New Course
          </Link>
        </div>
      </div>

      {/* Phase 5 Advanced Tools (admin & instructor) */}
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/admin/at-risk"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-[#fca5a5] hover:text-red-700 transition hover:bg-red-100"
        >
          ⚠️ At-Risk Students
        </Link>
        <Link
          href="/admin/analytics-heatmap"
          className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-2.5 text-sm font-semibold text-[#fdba74] hover:text-orange-700 transition hover:bg-orange-100"
        >
          🔥 Question Heatmap
        </Link>
        <Link
          href="/admin/skill-matrix"
          className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-[#c4b5fd] hover:text-indigo-700 transition hover:bg-indigo-100"
        >
          🎯 Skill Matrix
        </Link>
        <Link
          href="/admin/ai-authoring"
          className="rounded-xl border border-purple-200 bg-purple-50 px-4 py-2.5 text-sm font-semibold text-[#e9d5ff] hover:text-purple-700 transition hover:bg-purple-100"
        >
          🤖 AI Authoring
        </Link>
        {user.role === "admin" && (
          <Link
            href="/admin/integrations"
            className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            🔌 Integrations
          </Link>
        )}
        {user.role === "admin" && (
          <Link
            href="/admin/sso"
            className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
          >
            🔐 SSO (OIDC)
          </Link>
        )}
        {user.role === "admin" && (
          <Link
            href="/admin/api-keys"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100"
          >
            🗝️ API Keys
          </Link>
        )}
        {user.role === "admin" && (
          <Link
            href="/admin/organizations"
            className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-700 transition hover:bg-teal-100"
          >
            🏢 Enterprise Tenants
          </Link>
        )}
        {user.role === "admin" && (
          <Link
            href="/admin/compliance"
            className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            📋 Compliance Pack
          </Link>
        )}
        {(user.role === "admin" || user.role === "instructor") && (
          <Link
            href="/admin/findings"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            🛡️ Security Advisory
          </Link>
        )}
        {(user.role === "admin" || user.role === "instructor") && (
          <Link
            href="/admin/lab-tools"
            className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-100"
          >
            🧪 Lab Tools
          </Link>
        )}
        {user.role === "admin" && (
          <Link
            href="/admin/lti"
            className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-sky-700 transition hover:bg-sky-100"
          >
            🔗 LTI / LMS Integration
          </Link>
        )}
      </div>

      {/* Recertification check (admin only) */}
      {user.role === "admin" && (
        <div className="mt-6">
          <RecertCheckButton />
        </div>
      )}

      {/* Seed Demo Data button (shows when empty state) */}
      {user.role === "admin" && stats.totalStudents === 0 && stats.totalQuizzes === 0 && stats.totalCertificates === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-indigo-300 bg-indigo-50 p-6 text-center dark:border-indigo-700 dark:bg-indigo-950">
          <div className="text-3xl">🧪</div>
          <h3 className="mt-3 text-lg font-bold text-indigo-900 dark:text-indigo-200">Ready to Showcase?</h3>
          <p className="mt-1 text-sm text-indigo-700 dark:text-indigo-300">
            Seed demo students, enrollments, quiz attempts, and certificates to populate your analytics.
          </p>
          <SeedDemoButton />
        </div>
      )}

      {/* Stats */}
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-2xl">📚</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{courses.length}</div>
          <div className="text-xs text-slate-500">Total Courses</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-2xl">👥</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{stats.totalStudents}</div>
          <div className="text-xs text-slate-500">Students</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-2xl">📝</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{stats.totalQuizzes}</div>
          <div className="text-xs text-slate-500">Quizzes</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-2xl">🏅</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{stats.totalCertificates}</div>
          <div className="text-xs text-slate-500">Certificates</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-2xl">📊</div>
          <div className="mt-1 text-xl font-bold text-slate-900">{stats.avgQuizScore}%</div>
          <div className="text-xs text-slate-500">Avg Quiz Score</div>
        </div>
        {user.role === "admin" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-2xl">💰</div>
            <div className="mt-1 text-xl font-bold text-slate-900">{formatPrice(stats.totalRevenue)}</div>
            <div className="text-xs text-slate-500">Revenue</div>
          </div>
        )}
      </div>

      {/* Courses table */}
      <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-bold text-slate-900">Courses</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Course</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Level</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3">Modules</th>
                <th className="px-5 py-3">Lessons</th>
                <th className="px-5 py-3">Rating</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {courses.map((c) => {
                const cat = getCategoryById(c.categoryId);
                const modules = getModulesForCourse(c.id);
                const lessons = getLessons(c.id);
                const rating = getAverageRating(c.id);
                const reviewCount = getReviewsForCourse(c.id).length;
                const enrollCount = db.enrollments.filter(
                  (e) => e.courseId === c.id
                ).length;
                return (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{c.title}</div>
                      <div className="text-xs text-slate-400">{enrollCount} enrolled</div>
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {cat?.icon} {cat?.name || "—"}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{c.level}</td>
                    <td className="px-5 py-3 text-slate-600">
                      {c.price === 0 ? (
                        <span className="text-emerald-600 font-medium">Free</span>
                      ) : (
                        formatPrice(c.price)
                      )}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{modules.length}</td>
                    <td className="px-5 py-3 text-slate-600">{lessons.length}</td>
                    <td className="px-5 py-3 text-slate-600">
                      {rating > 0 ? (
                        <span className="text-amber-500">★ {rating.toFixed(1)}</span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                      {reviewCount > 0 && (
                        <span className="ml-1 text-xs text-slate-400">({reviewCount})</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {c.archivedAt ? (
                        <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                          📦 Archived
                        </span>
                      ) : c.published ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                          Published
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                          Draft
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-3">
                        <ArchiveToggle courseId={c.id} archived={!!c.archivedAt} />
                        <Link
                          href={`/admin/edit/${c.id}`}
                          className="text-sm font-medium text-indigo-600 hover:underline"
                        >
                          Edit →
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {courses.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center text-slate-400">
                    <div className="text-3xl">📝</div>
                    <p className="mt-2">No courses yet — click &quot;+ New Course&quot; to create your first one!</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Danger zone — factory reset (admin only) */}
      {user.role === "admin" && (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">Danger zone</h2>
          <p className="mt-1 text-xs text-slate-500">
            Reset the platform to a fresh-deployment state for production go-live. Wipes all test
            users, sessions, payments, enrollments, and tickets — timestamped backups are saved to
            the <code className="rounded bg-slate-200 px-1">data/</code> directory first.
          </p>
          <div className="mt-4">
            <ResetDbButton />
          </div>
        </div>
      )}
    </div>
  );
}
