import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getCourseById } from "@/lib/courses";
import { readDB, writeDB, uid, nowISO, createNotification, notifyAdmins } from "@/lib/store";
import { getUserSubscription, getPlanById } from "@/lib/subscriptions";

/**
 * POST /api/subscription/enroll — enroll in any course free with an active
 * TechPath Pro membership. Uses one membership "seat" per course to keep
 * audit trails honest (paymentRef = sub:<id>).
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const courseId = String(body?.courseId || "");
  const course = getCourseById(courseId);
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 });

  const sub = getUserSubscription(user.id);
  if (!sub || sub.status === "expired" || sub.status === "rejected") {
    return NextResponse.json(
      { error: "You need an active TechPath Pro membership to enroll free." },
      { status: 402 }
    );
  }

  // Already enrolled?
  if (readDB().enrollments.some((e) => e.userId === user.id && e.courseId === courseId)) {
    return NextResponse.json({ redirect: `/courses/${course.slug}/chapters` });
  }

  const db = readDB();
  db.enrollments.push({
    id: uid(),
    userId: user.id,
    courseId,
    purchasedAt: nowISO(),
    paymentRef: `sub:${sub.id}`,
    completed: false,
    completedAt: null,
  });
  writeDB(db);

  const plan = getPlanById(sub.planId);
  createNotification({
    userId: user.id,
    type: "enrollment",
    title: `🎓 Enrolled in ${course.title}!`,
    message: `Included with your ${plan?.name || "TechPath Pro"} membership. Start learning now!`,
    link: `/courses/${course.slug}/chapters`,
  });
  notifyAdmins(
    "Pro enrollment",
    `${user.name} enrolled in "${course.title}" via ${plan?.name || "TechPath Pro"} subscription.`,
    "/admin/subscriptions"
  );

  return NextResponse.json({ redirect: `/courses/${course.slug}/chapters?enrolled=1` });
}
