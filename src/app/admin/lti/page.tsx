import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getCourses } from "@/lib/courses";
import { listLtiPlatforms } from "@/lib/ltiTool";
import LtiPlatformManager from "@/components/LtiPlatformManager";
import Link from "next/link";

export const metadata: Metadata = {
  title: "LTI 1.3 / LMS Integration — TechPath Admin",
};

export default async function AdminLtiPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Admin access required</h1>
        <p className="mt-2 text-slate-500">LMS integrations are managed by platform administrators.</p>
      </div>
    );
  }

  const platforms = listLtiPlatforms();
  const courses = getCourses().map((c) => ({ id: c.id, title: c.title, slug: c.slug }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link href="/admin" className="mb-4 inline-block text-sm text-indigo-600 hover:underline">← Admin Dashboard</Link>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
        🔗 LTI 1.3 / LMS Integration
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Register Canvas / Moodle / Open edX platforms so their courses can launch TechPath
        course content with single sign-on.
      </p>

      <LtiPlatformManager platforms={platforms} courses={courses} />
    </div>
  );
}
