import type { Metadata } from "next";
import CourseCatalog, { type CatalogCourse } from "@/components/CourseCatalog";
import { getCourses } from "@/lib/courses";
import { CATEGORIES } from "@/lib/categories";
import { buildCourseCardData } from "@/lib/courseData";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Browse Courses — IT, Networking, Security & AI",
  description:
    "Explore hands-on IT courses in IT Support, Networking, Database Administration, Cyber Security, Ethical Hacking, and Artificial Intelligence. Free tutorials and premium lab-based training.",
  alternates: { canonical: "/courses" },
  openGraph: {
    title: "Browse Courses — TechPath Academy",
    description:
      "Hands-on IT courses: IT Support, Networking, Cyber Security, Database Administration, and AI. Free and premium options.",
    url: "/courses",
  },
};

export default async function CoursesPage() {
  const published = getCourses().filter((c) => c.published && !c.archivedAt);

  const courses: CatalogCourse[] = published.map((c) => ({
    ...buildCourseCardData(c),
    createdAt: c.createdAt,
    language: c.language,
  }));

  const categories = CATEGORIES.filter((c) => c.slug !== "other").map((c) => ({
    slug: c.slug,
    name: c.name,
    icon: c.icon,
  }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">All Courses</h1>
      <p className="mt-2 text-slate-500 dark:text-slate-400">
        Browse our catalog — free tutorials and premium courses. Filter by level, price, or duration.
      </p>
      <CourseCatalog courses={courses} categories={categories} />
    </div>
  );
}
