// GET /api/instructors — public directory of instructor profiles.
// Returns light profiles + aggregate stats for directory cards.

import { NextResponse } from "next/server";
import { readDB } from "@/lib/store";
import { listInstructorProfiles } from "@/lib/instructors";
import { isVerifiedExpert } from "@/lib/experts";

export async function GET() {
  const db = readDB();
  const instructors = listInstructorProfiles().map((p) => {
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
      slug: p.slug,
      name: user?.name || "Instructor",
      headline: p.headline,
      title: user?.title || "",
      avatar: user?.avatar || null,
      specialties: p.specialties.slice(0, 4),
      yearsExperience: p.yearsExperience,
      courseCount: courses.length,
      studentCount,
      averageRating: ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : 0,
      reviewCount: ratingCount,
      verified: isVerifiedExpert(p.userId),
    };
  });
  return NextResponse.json({ instructors });
}
