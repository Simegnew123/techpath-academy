"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type CompetencySignal = {
  competencyId: string;
  competencyName: string;
  score: number;
};

type Recommendation = {
  type: "remedial" | "revisit" | "bonus";
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  lessonId: string | null;
  lessonTitle: string | null;
  moduleTitle: string | null;
  competencyId: string | null;
  competencyName: string | null;
  reason: string;
  priority: number;
  href: string;
};

type LearningPath = {
  userId: string;
  generatedAt: string;
  strengths: CompetencySignal[];
  weaknesses: CompetencySignal[];
  strugglingLessons: any[];
  recommendations: Recommendation[];
};

const TYPE_META: Record<Recommendation["type"], { icon: string; label: string; ring: string }> = {
  remedial: { icon: "🎯", label: "Build a weak skill", ring: "border-amber-200 bg-amber-50" },
  revisit: { icon: "🔁", label: "Revisit", ring: "border-rose-200 bg-rose-50" },
  bonus: { icon: "🚀", label: "Keep going", ring: "border-emerald-200 bg-emerald-50" },
};

export default function AdaptiveLearningPath({
  courseId,
  compact = false,
}: {
  courseId?: string;
  compact?: boolean;
}) {
  const [path, setPath] = useState<LearningPath | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (courseId) qs.set("courseId", courseId);
      const res = await fetch(`/api/learning-path${qs.toString() ? `?${qs}` : ""}`);
      if (!res.ok) throw new Error("Failed to load learning path");
      const data = await res.json();
      setPath(data.path);
    } catch (e: any) {
      setError(e?.message || "Unable to build your learning path");
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <div className="animate-pulse h-40 rounded-xl bg-slate-100" />;

  if (error) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
        {error}{" "}
        <button onClick={load} className="font-medium text-indigo-600 hover:underline">
          Retry
        </button>
      </div>
    );
  }

  if (!path) return null;

  const hasSignals = path.weaknesses.length > 0 || path.recommendations.length > 0;

  return (
    <div className="space-y-4" role="region" aria-label="Personalised learning path">
      {!compact && (
        <div className="rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 p-5 text-white shadow-lg">
          <h2 className="text-lg font-bold">🧭 Your Adaptive Learning Path</h2>
          <p className="mt-1 text-sm opacity-90">
            Personalised from your quiz results &amp; skill profile — updated {new Date(path.generatedAt).toLocaleDateString()}.
          </p>
        </div>
      )}

      {!hasSignals && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-500">
          🎉 No weak spots detected yet. Complete a few quizzes and a tailored path will appear here.
        </div>
      )}

      {/* Recommendations */}
      {path.recommendations.length > 0 && (
        <div className="space-y-3">
          <h3 className="flex items-center gap-2 font-bold text-slate-800">
            <span aria-hidden="true">📌</span> Recommended next steps
          </h3>
          {path.recommendations.map((rec, i) => {
            const meta = TYPE_META[rec.type] || TYPE_META.bonus;
            return (
              <Link
                key={`${rec.courseId}-${rec.lessonId}-${i}`}
                href={rec.href}
                className={`block rounded-xl border p-4 transition hover:shadow-md ${meta.ring}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-lg" aria-hidden="true">{meta.icon}</span>
                      <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-2 font-semibold text-slate-800">
                      {rec.lessonTitle || rec.courseTitle}
                    </p>
                    <p className="text-xs text-slate-500">
                      {rec.courseTitle}
                      {rec.moduleTitle ? ` • ${rec.moduleTitle}` : ""}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">{rec.reason}</p>
                  </div>
                  <span className="mt-1 text-slate-400" aria-hidden="true">→</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Skill profile: strengths + weaknesses */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-800">
            <span aria-hidden="true">💪</span> Strengths
          </h3>
          {path.strengths.length === 0 ? (
            <p className="text-sm text-slate-400">Keep practising to build strengths.</p>
          ) : (
            <ul className="space-y-2">
              {path.strengths.map((s) => (
                <SkillBar key={s.competencyId} label={s.competencyName} score={s.score} tone="emerald" />
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-800">
            <span aria-hidden="true">🧩</span> Focus areas
          </h3>
          {path.weaknesses.length === 0 ? (
            <p className="text-sm text-slate-400">No weak competencies detected. Nice work!</p>
          ) : (
            <ul className="space-y-2">
              {path.weaknesses.map((w) => (
                <SkillBar key={w.competencyId} label={w.competencyName} score={w.score} tone="amber" />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function SkillBar({ label, score, tone }: { label: string; score: number; tone: "emerald" | "amber" }) {
  const barColor = tone === "emerald" ? "bg-emerald-500" : "bg-amber-500";
  return (
    <li>
      <div className="mb-1 flex items-center justify-between text-xs text-slate-600">
        <span className="font-medium">{label}</span>
        <span>{score}/100</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(100, score)}%` }} />
      </div>
    </li>
  );
}
