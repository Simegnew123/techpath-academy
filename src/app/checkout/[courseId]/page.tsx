import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCourseById } from "@/lib/courses";
import { getCurrentUser } from "@/lib/auth";
import { getCategoryById, getLessonsForCourse } from "@/lib/store";
import { getPaymentConfig, getManualPaymentInfo } from "@/lib/payments";
import { getUserSubscription, getPlanById } from "@/lib/subscriptions";
import CheckoutForm from "@/components/CheckoutForm";
import CurrencyDisplay from "@/components/CurrencyDisplay";
import ProEnrollButton from "@/components/ProEnrollButton";

export const revalidate = 0;

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const course = getCourseById(courseId);
  if (!course) notFound();

  // Archived course — no new purchases, redirect to course page (shows archived banner)
  if (course.archivedAt) redirect(`/courses/${course.slug}`);

  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (course.price === 0) redirect(`/courses/${course.slug}`);

  const config = getPaymentConfig();
  const demoMode = config.demoMode;
  const category = getCategoryById(course.categoryId);
  const lessonCount = getLessonsForCourse(course.id).length;

  // TechPath Pro subscriber? → free enrollment, no payment
  const sub = getUserSubscription(user.id);
  const isPro = !!sub && sub.status !== "expired" && sub.status !== "rejected";
  const plan = sub ? getPlanById(sub.planId) : null;

  // Build method config for the client component
  const methodConfig = demoMode ? null : {
    telebirr: config.methods.telebirr.available,
    cbe: config.methods.cbe.available,
    paypal: config.methods.paypal.available,
    card: config.methods.card.available,
    mpesa: config.methods.mpesa.available,
  };

  // Manual payment info (server-side, passed to client)
  const manualInfo = {
    telebirr: getManualPaymentInfo("telebirr"),
    cbe: getManualPaymentInfo("cbe"),
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-14">
      <h1 className="text-2xl font-bold text-slate-900">Checkout</h1>
      <p className="mt-1 text-slate-500">
        {isPro ? "Included with your membership" : "Complete your purchase to unlock this course."}
      </p>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <div className="text-xs uppercase tracking-wide text-slate-400">
              {category?.icon} {category?.name || "Other"} · {lessonCount} lessons · {course.level}
            </div>
            <div className="font-semibold text-slate-900">{course.title}</div>
          </div>
          <div className="text-xl font-bold">
            {isPro ? (
              <span className="text-emerald-600">Free</span>
            ) : (
              <CurrencyDisplay priceKES={course.price} />
            )}
          </div>
        </div>

        <div className="pt-5">
          {isPro ? (
            <div>
              <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 ring-1 ring-emerald-200">
                🎉 This course is included in your{" "}
                <strong>{plan?.name || "TechPath Pro"}</strong> membership.
                {sub?.currentPeriodEnd && (
                  <span className="block mt-1 text-xs text-emerald-600">
                    Membership active until{" "}
                    {new Date(sub.currentPeriodEnd).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                )}
              </div>
              <ProEnrollButton courseId={course.id} />
            </div>
          ) : (
            <CheckoutForm
              courseId={course.id}
              price={course.price}
              demoMode={demoMode}
              methodConfig={methodConfig}
              manualInfo={manualInfo}
            />
          )}
        </div>
      </div>

      {!isPro && (
        <div className="mt-4 rounded-xl bg-indigo-50 p-4 text-sm ring-1 ring-indigo-100">
          <strong className="text-indigo-900">TechPath Pro member?</strong>{" "}
          <span className="text-indigo-700">
            All courses are included in the membership.
          </span>{" "}
          <Link href="/pricing" className="font-semibold text-indigo-600 hover:underline">
            See pricing →
          </Link>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-slate-400">
        Questions? Reach out to us before purchasing — happy to help.
      </p>
      <p className="mt-2 text-center">
        <Link href={`/courses/${course.slug}`} className="text-sm text-indigo-600 hover:underline">
          ← Back to course
        </Link>
      </p>
    </div>
  );
}
