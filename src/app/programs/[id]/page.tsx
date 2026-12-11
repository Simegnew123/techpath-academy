"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

type ProgramDetail = {
  id: string;
  name: string;
  type: string;
  description: string;
  badgeIcon: string;
  bannerColor: string;
  durationWeeks: number;
  courses: { courseId: string; order: number; required: boolean; title?: string | null; slug?: string | null; level?: string | null; published?: boolean }[];
  milestones: {
    id: string;
    title: string;
    description: string;
    weekNumber: number;
    dueDate: string | null;
    type: string;
  }[];
  status: string;
  startDate: string | null;
  endDate: string | null;
  maxParticipants: number | null;
  enrollmentCount: number;
};

type Enrollment = {
  id: string;
  status: string;
  cohortName: string | null;
  enrolledAt: string;
  certificationExpiresAt: string | null;
};

const typeLabel: Record<string, string> = {
  cohort: "Bootcamp / Cohort",
  certification: "Certification Track",
  compliance: "Compliance / Refresher",
};

const milestoneIcon: Record<string, string> = {
  quiz: "📝", project: "🏗️", peer_review: "👥", practical_exam: "🎯", checkpoint: "✅",
};

export default function ProgramDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [program, setProgram] = useState<ProgramDetail | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [cohortName, setCohortName] = useState("");

  useEffect(() => {
    fetch(`/api/programs/${id}`)
      .then(r => r.json())
      .then(data => {
        setProgram(data.program || null);
        setEnrollment(data.myEnrollment || null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  const enroll = async () => {
    setEnrolling(true);
    const res = await fetch(`/api/programs/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cohortName: cohortName || undefined }),
    });
    const data = await res.json();
    if (data.enrollment) setEnrollment(data.enrollment);
    setEnrolling(false);
    setCohortName("");
    // Refresh
    fetch(`/api/programs/${id}`).then(r => r.json()).then(d => setProgram(d.program));
  };

  if (loading) return <div className="min-h-screen pt-20 text-center text-slate-400">Loading…</div>;
  if (!program) return (
    <div className="min-h-screen pt-20 text-center">
      <p className="text-slate-500">Program not found.</p>
      <Link href="/programs" className="text-blue-600 hover:underline">← Back to programs</Link>
    </div>
  );

  const fmtDate = (iso: string | null) => iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Self-paced";

  return (
    <div className="min-h-screen bg-slate-50 pt-20 pb-16">
      <div className="max-w-4xl mx-auto px-4">
        <Link href="/programs" className="text-sm text-slate-500 hover:text-blue-600 mb-4 inline-block">← All programs</Link>

        {/* Banner */}
        <div className={`h-32 bg-gradient-to-r ${program.bannerColor} rounded-2xl flex items-center justify-center mb-6`}>
          <span className="text-6xl">{program.badgeIcon}</span>
        </div>

        {/* Header */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-6">
          <span className="text-xs text-slate-500">{typeLabel[program.type] || program.type}</span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">{program.name}</h1>
          <p className="mt-3 text-slate-600">{program.description}</p>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-slate-800">{program.durationWeeks}</div>
              <div className="text-xs text-slate-500">Weeks</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-slate-800">{program.courses.length}</div>
              <div className="text-xs text-slate-500">Courses</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-slate-800">{program.milestones.length}</div>
              <div className="text-xs text-slate-500">Milestones</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-slate-800">{program.enrollmentCount}</div>
              <div className="text-xs text-slate-500">Enrolled</div>
            </div>
          </div>
        </div>

        {/* Enrollment */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-6">
          {!enrollment ? (
            <>
              <h3 className="font-semibold text-slate-800 mb-3">Join this program</h3>
              {program.type === "cohort" && (
                <input
                  value={cohortName}
                  onChange={e => setCohortName(e.target.value)}
                  placeholder="Cohort name (e.g., Cohort 2026-A)"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm mb-3"
                />
              )}
              <button
                onClick={enroll}
                disabled={enrolling || (program.maxParticipants !== null && program.enrollmentCount >= program.maxParticipants)}
                className="w-full py-3 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition disabled:opacity-50"
              >
                {enrolling ? "Enrolling…" : program.maxParticipants && program.enrollmentCount >= program.maxParticipants ? "Program Full" : "🚀 Enroll Now"}
              </button>
            </>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl p-4 bg-green-50 border border-green-200">
                <div className="flex items-center gap-2">
                  <span className="text-green-600">✅</span>
                  <span className="font-medium text-green-800">You&apos;re enrolled!</span>
                </div>
                {enrollment.cohortName && <p className="text-sm text-green-700 mt-1">Cohort: {enrollment.cohortName}</p>}
                <p className="text-sm text-green-700 mt-1">Enrolled on {fmtDate(enrollment.enrolledAt)}</p>
                {enrollment.certificationExpiresAt && (
                  <p className="text-sm text-amber-700 mt-1">
                    🔄 Certification expires on {fmtDate(enrollment.certificationExpiresAt)} —
                    you&apos;ll be notified 30 days before.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Milestones timeline */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-6">
          <h3 className="font-semibold text-slate-800 mb-4">🎯 Program Milestones</h3>
          {program.milestones.length === 0 ? (
            <p className="text-sm text-slate-400">No milestones defined.</p>
          ) : (
            <div className="space-y-3">
              {program.milestones.sort((a, b) => a.weekNumber - b.weekNumber).map((m, idx) => (
                <div key={m.id} className="flex items-start gap-3">
                  <div className="flex-shrink-0 flex flex-col items-center">
                    <span className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                      {milestoneIcon[m.type] || "○"}
                    </span>
                    {idx < program.milestones.length - 1 && <span className="w-px h-8 bg-slate-200 mt-1" />}
                  </div>
                  <div className="flex-1 pb-4">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-800">{m.title}</span>
                      <span className="text-xs text-slate-400">Week {m.weekNumber}</span>
                    </div>
                    <p className="text-sm text-slate-500 mt-0.5">{m.description}</p>
                    {m.dueDate && <p className="text-xs text-orange-600 mt-1">Due: {fmtDate(m.dueDate)}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Courses list */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="font-semibold text-slate-800 mb-4">📚 Courses in this program</h3>
          {program.courses.length === 0 ? (
            <p className="text-sm text-slate-400">No courses linked yet.</p>
          ) : (
            <div className="space-y-2">
              {program.courses.sort((a, b) => a.order - b.order).map((c, idx) => (
                <div key={idx} className="flex items-center gap-3 px-4 py-3 rounded-lg bg-slate-50">
                  <span className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-sm font-bold text-slate-600">
                    {c.order}
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="text-sm text-slate-700">{c.title || "Course unavailable"}</span>
                    {c.level && <span className="ml-2 text-xs text-slate-400">{c.level}</span>}
                    {c.required && <span className="ml-2 text-xs text-red-500">Required</span>}
                    {c.slug && !c.published && <span className="ml-2 text-xs text-amber-500">Draft</span>}
                  </div>
                  {c.slug ? (
                    <Link href={`/courses/${c.slug}`} className="text-xs text-blue-600 hover:underline">Open →</Link>
                  ) : (
                    <span className="text-xs text-slate-400" title={`Course ${c.courseId} not found`}>Unavailable</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Schedule */}
        {(program.startDate || program.endDate) && (
          <div className="mt-6 flex items-center justify-center gap-4 text-sm text-slate-500">
            {program.startDate && <span>Start: {fmtDate(program.startDate)}</span>}
            {program.endDate && <span>End: {fmtDate(program.endDate)}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
