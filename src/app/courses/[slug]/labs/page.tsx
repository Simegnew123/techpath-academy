// /courses/[slug]/labs — Course Labs & Tools Hub
// Server component: fetches course, checks enrollment, loads tools + sessions,
// passes serializable data to LabLauncher client component.
import { notFound } from "next/navigation";
import Link from "next/link";
import { getCourseBySlug, hasAccess } from "@/lib/courses";
import { getCurrentUser } from "@/lib/auth";
import {
  getLabToolsForCourse,
  getLabToolSessions,
  LAB_CATEGORY_META,
} from "@/lib/labTools";
import LabLauncher from "@/components/LabLauncher";

export default async function CourseLabsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = getCourseBySlug(slug);

  if (!course) {
    notFound();
  }

  const user = await getCurrentUser();

  // Enrollment gate — only enrolled students can access labs
  if (!user || !hasAccess(user.id, course)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="text-5xl">🔒</div>
        <h1 className="mt-4 text-2xl font-bold text-slate-800">Labs & Tools — Enroll to Access</h1>
        <p className="mt-2 text-slate-600">
          Interactive lab tools are available only to enrolled students in this course.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href={`/courses/${course.slug}`}
            className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-700"
          >
            ← Back to Course
          </Link>
          {!user && (
            <Link
              href="/login"
              className="rounded-xl bg-slate-100 px-6 py-3 font-semibold text-slate-700 transition hover:bg-slate-200"
            >
              Log In
            </Link>
          )}
        </div>
      </div>
    );
  }

  // Load lab tools for this course
  const tools = getLabToolsForCourse(course.id);
  const sessions = getLabToolSessions(user.id, course.id);

  // Build sessions map: toolId → latest session info
  const sessionsMap: Record<string, { status: string; launchedAt: string; completedAt: string | null; timeSpentMinutes: number }> = {};
  for (const s of sessions) {
    // Keep only the most recent session per tool
    if (!sessionsMap[s.toolId] || new Date(s.launchedAt) > new Date(sessionsMap[s.toolId].launchedAt)) {
      sessionsMap[s.toolId] = {
        status: s.status,
        launchedAt: s.launchedAt,
        completedAt: s.completedAt,
        timeSpentMinutes: s.timeSpentMinutes,
      };
    }
  }

  // Serialize tools for client component
  const serializableTools = tools.map((t) => ({
    id: t.id,
    courseId: t.courseId,
    name: t.name,
    description: t.description,
    category: t.category,
    type: t.type,
    icon: t.icon,
    launchUrl: t.launchUrl,
    iframeAllowed: t.iframeAllowed,
    scopeNote: t.scopeNote,
    expectedMinutes: t.expectedMinutes,
    prerequisiteLessonId: t.prerequisiteLessonId,
    prerequisiteProgressPct: t.prerequisiteProgressPct,
    isActive: t.isActive,
    order: t.order,
    environmentSpec: t.environmentSpec,
    guideContent: t.guideContent,
    ltiConfig: t.ltiConfig,
  }));

  // Serialize category meta (cast to satisfy Record<LabToolCategory, ...>)
  const categories = Object.fromEntries(
    Object.entries(LAB_CATEGORY_META).map(([key, meta]) => [
      key,
      { label: meta.label, icon: meta.icon, color: meta.color, description: meta.description },
    ])
  ) as Record<string, { label: string; icon: string; color: string; description: string }>;

  const completedCount = Object.values(sessionsMap).filter((s) => s.status === "completed").length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Breadcrumb */}
      <div className="mb-4 flex items-center gap-2 text-sm text-slate-500">
        <Link href={`/courses/${course.slug}`} className="hover:text-indigo-600">
          ← {course.title}
        </Link>
      </div>

      {/* Header */}
      <div className="mb-8 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">🧪 Labs & Tools</h1>
            <p className="mt-1 text-sm text-violet-100">
              {course.title} — Interactive lab environments, simulation tools, and practice exercises
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold">{completedCount}/{tools.length}</div>
            <div className="text-sm text-violet-200">Completed</div>
          </div>
        </div>
      </div>

      {/* Scope notice */}
      <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-amber-800">
          🛡️ Authorized Use Only
        </h3>
        <p className="mt-1 text-sm text-amber-700">
          All lab tools are provided for educational purposes within your course scope.
          Only test systems you own or have explicit written authorization to test.
          Unauthorized scanning, exploitation, or access of any other network is prohibited and may be illegal.
        </p>
      </div>

      {/* Lab tools */}
      {tools.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center">
          <div className="text-4xl">🧪</div>
          <h3 className="mt-3 text-lg font-bold text-slate-700">No lab tools available yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            Lab tools for this course will appear here once they are configured by your instructor.
          </p>
        </div>
      ) : (
        <LabLauncher
          courseSlug={course.slug}
          courseTitle={course.title}
          tools={serializableTools}
          sessions={sessionsMap}
          categories={categories}
        />
      )}
    </div>
  );
}
