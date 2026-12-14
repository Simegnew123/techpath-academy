"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type CourseInfo = {
  slug: string;
  title: string;
  level: string;
  price: number;
  optional: boolean;
  skills: string[];
  status: "completed" | "in_progress" | "not_started";
  progressPct: number;
  certified: boolean;
};

type PathSummary = {
  id: string;
  title: string;
  icon: string;
  tagline: string;
  durationWeeks: number;
  outcomes: string[];
  totalCourses: number;
  completedCourses: number;
  readinessPct: number;
  nextCourseSlug: string | null;
};

type PathDetail = PathSummary & {
  courses: CourseInfo[];
  verifiedSkills: string[];
  nextCourseSlug: string | null;
};

const STATUS_BADGE: Record<CourseInfo["status"], { label: string; cls: string }> = {
  completed: { label: "✓ Completed", cls: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300" },
  in_progress: { label: "In progress", cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" },
  not_started: { label: "Not started", cls: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400" },
};

function CareerRoadmapInner() {
  const searchParams = useSearchParams();
  const initialPath = searchParams.get("path") || null;

  const [paths, setPaths] = useState<PathSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialPath);
  const [detail, setDetail] = useState<PathDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");

  // Load all paths once
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/career-roadmap");
        if (!res.ok) {
          setError(res.status === 401 ? "Please log in to see your personalized roadmap." : "Could not load career paths.");
          return;
        }
        const data = await res.json();
        setPaths(data.paths || []);
        if (!initialPath && data.paths?.length > 0) {
          setActiveId((prev) => prev || data.paths[0].id);
        }
      } catch {
        setError("Network error — please retry.");
      } finally {
        setLoading(false);
      }
    })();
  }, [initialPath]);

  // Load detail when active path changes
  const loadDetail = useCallback(async (pathId: string) => {
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/career-roadmap?pathId=${pathId}`);
      const data = await res.json();
      setDetail(res.ok ? data.path : null);
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeId) loadDetail(activeId);
  }, [activeId, loadDetail]);

  const readinessColor = (pct: number) =>
    pct >= 100 ? "bg-green-500" : pct >= 50 ? "bg-indigo-500" : pct > 0 ? "bg-amber-500" : "bg-slate-300 dark:bg-slate-600";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      {/* Header */}
      <div className="flex flex-col gap-2">
        <Link href="/" className="text-sm text-slate-500 hover:text-indigo-600 dark:text-slate-400">← Home</Link>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">🧭 My Career Roadmap</h1>
        <p className="text-slate-500 dark:text-slate-400">
          Pick a career goal and track your personalized progress — courses, verified skills, and the exact next step.
        </p>
      </div>

      {loading && <p className="mt-8 text-slate-400">Loading your roadmap…</p>}

      {error && (
        <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
          {error}{" "}
          <Link href="/login" className="font-semibold underline">Log in</Link>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* Path cards */}
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paths.map((p) => {
              const active = p.id === activeId;
              return (
                <button
                  key={p.id}
                  onClick={() => setActiveId(p.id)}
                  className={`rounded-2xl border p-5 text-left transition ${
                    active
                      ? "border-indigo-500 bg-indigo-50 shadow-md dark:border-indigo-500 dark:bg-indigo-950/40"
                      : "border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <span className="text-3xl">{p.icon}</span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                      p.readinessPct >= 100
                        ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                    }`}>
                      {p.readinessPct}%
                    </span>
                  </div>
                  <h3 className="mt-3 font-bold text-slate-900 dark:text-slate-100">{p.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{p.tagline}</p>
                  <div className="mt-3">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div className={`h-full rounded-full ${readinessColor(p.readinessPct)}`} style={{ width: `${Math.max(p.readinessPct, 2)}%` }} />
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      {p.completedCourses}/{p.totalCourses} courses · ~{p.durationWeeks} weeks
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail panel */}
          <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            {detailLoading && <p className="text-slate-400">Loading path details…</p>}

            {!detailLoading && detail && (
              <>
                {/* Path header */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                      {detail.icon} {detail.title}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{detail.tagline}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {detail.outcomes.map((o) => (
                        <span key={o} className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          🎯 {o}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">{detail.readinessPct}%</div>
                    <div className="text-xs text-slate-400">roadmap readiness</div>
                  </div>
                </div>

                {/* Verified skills */}
                {detail.verifiedSkills.length > 0 && (
                  <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4 dark:border-green-900 dark:bg-green-950/40">
                    <h3 className="text-sm font-bold text-green-800 dark:text-green-300">✓ Verified skills (from your certificates)</h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {detail.verifiedSkills.map((s) => (
                        <span key={s} className="rounded-full bg-white px-3 py-1 text-xs font-medium text-green-700 dark:bg-green-900 dark:text-green-300">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Course list */}
                <div className="mt-6 space-y-3">
                  {detail.courses.map((c, idx) => {
                    const badge = STATUS_BADGE[c.status];
                    return (
                      <div
                        key={c.slug}
                        className={`rounded-xl border p-4 ${
                          c.status === "completed"
                            ? "border-green-200 bg-green-50/50 dark:border-green-900 dark:bg-green-950/20"
                            : "border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                              c.status === "completed"
                                ? "bg-green-500 text-white"
                                : c.status === "in_progress"
                                  ? "bg-indigo-600 text-white"
                                  : "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400"
                            }`}>
                              {c.status === "completed" ? "✓" : idx + 1}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-semibold text-slate-800 dark:text-slate-100">{c.title}</p>
                                {c.optional && (
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-400 dark:bg-slate-700">
                                    optional
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-400">
                                {c.level} · skills: {c.skills.slice(0, 4).join(", ")}{c.skills.length > 4 ? "…" : ""}
                              </p>
                            </div>
                          </div>
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge.cls}`}>{badge.label}</span>
                        </div>

                        {/* Progress bar */}
                        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                          <div className={`h-full rounded-full ${readinessColor(c.progressPct)}`} style={{ width: `${Math.max(c.progressPct, c.status === "not_started" ? 0 : 3)}%` }} />
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <span className="text-xs text-slate-400">{c.progressPct}% complete</span>
                          {c.status !== "completed" && (
                            <Link
                              href={c.status === "in_progress" ? `/courses/${c.slug}/chapters` : `/courses/${c.slug}`}
                              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                            >
                              {c.status === "in_progress" ? "Continue →" : "Start course →"}
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Next step callout */}
                {detail.nextCourseSlug && (
                  <div className="mt-6 rounded-xl bg-indigo-600 p-5 text-white">
                    <p className="text-sm font-semibold uppercase tracking-wide opacity-80">Your next step</p>
                    <p className="mt-1 font-bold">
                      Continue with the next course on this path — you&apos;re {detail.readinessPct}% of the way to your goal.
                    </p>
                    <Link
                      href={`/courses/${detail.nextCourseSlug}`}
                      className="mt-3 inline-block rounded-lg bg-white px-5 py-2.5 text-sm font-bold text-indigo-700 transition hover:bg-indigo-50"
                    >
                      Go to next course →
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function CareerRoadmapPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-10 text-slate-400">Loading your roadmap…</div>}>
      <CareerRoadmapInner />
    </Suspense>
  );
}
