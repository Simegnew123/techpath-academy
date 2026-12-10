"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

type Program = {
  id: string;
  name: string;
  type: string;
  description: string;
  badgeIcon: string;
  bannerColor: string;
  durationWeeks: number;
  courses: { courseId: string; order: number; required: boolean }[];
  milestones: { id: string; title: string; weekNumber: number; type: string }[];
  status: string;
  maxParticipants: number | null;
  enrollmentCount: number;
};

const typeMeta: Record<string, { label: string; filterIcon: string; filterColor: string }> = {
  cohort: { label: "Bootcamp / Cohort", filterIcon: "🛡️", filterColor: "from-red-500 to-orange-600" },
  certification: { label: "Certification Track", filterIcon: "🎓", filterColor: "from-blue-500 to-cyan-600" },
  compliance: { label: "Compliance / Refresher", filterIcon: "🔄", filterColor: "from-green-500 to-emerald-600" },
};

export default function ProgramsPage() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");

  useEffect(() => {
    fetch("/api/programs")
      .then(r => r.json())
      .then(data => { setPrograms(data.programs || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const filtered = filter === "all" ? programs : programs.filter(p => p.type === filter);

  return (
    <div className="min-h-screen bg-slate-50 pt-20 pb-16">
      <div className="max-w-6xl mx-auto px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Programs &amp; Tracks</h1>
          <p className="mt-2 text-slate-600">
            Multi-course programs with milestones, peer review, and verifiable certificates.
            Choose a bootcamp, certification track, or compliance refresher.
          </p>
        </div>

        {/* Type filter */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${filter === "all" ? "bg-slate-800 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            All Programs
          </button>
          {Object.entries(typeMeta).map(([key, meta]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${filter === key ? "bg-slate-800 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
            >
              {meta.filterIcon} {meta.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-20 text-slate-400">Loading programs…</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 text-slate-400">No programs in this category yet.</div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map(p => {
              const meta = typeMeta[p.type] || typeMeta.cohort;
              return (
                <Link
                  key={p.id}
                  href={`/programs/${p.id}`}
                  className="group block bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-blue-300 hover:shadow-xl transition"
                >
                  {/* Banner */}
                  <div className={`h-24 bg-gradient-to-r ${p.bannerColor} flex items-center justify-center`}>
                    <span className="text-5xl">{p.badgeIcon}</span>
                  </div>
                  {/* Body */}
                  <div className="p-5">
                    <span className="text-xs text-slate-500">{meta.label}</span>
                    <h3 className="text-lg font-semibold text-slate-900 group-hover:text-blue-600 transition mt-1">
                      {p.name}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 line-clamp-2">{p.description}</p>

                    <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-500">
                      <span>⏱️ {p.durationWeeks} weeks</span>
                      <span>📚 {p.courses.length} courses</span>
                      <span>🎯 {p.milestones.length} milestones</span>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      {p.maxParticipants ? (
                        <span className="text-xs text-slate-500">
                          {p.enrollmentCount}/{p.maxParticipants} enrolled
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">{p.enrollmentCount} enrolled</span>
                      )}
                      <span className="text-blue-600 text-sm font-medium group-hover:underline">View details →</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
