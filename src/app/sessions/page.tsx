"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

type Session = {
  id: string;
  title: string;
  description: string;
  instructorName: string;
  startTime: string;
  endTime: string;
  timezone: string;
  meetingPlatform: string;
  capacity: number;
  category: string;
  status: string;
  recordingUrl: string;
  registeredCount: number;
  seatsRemaining: number;
};

const platformIcon: Record<string, string> = {
  zoom: "📹", teams: "💼", meet: "🌐", other: "🔗",
};

const statusBadge: Record<string, { label: string; cls: string }> = {
  scheduled: { label: "Upcoming", cls: "bg-blue-100 text-blue-700" },
  live: { label: "● LIVE NOW", cls: "bg-red-100 text-red-700 animate-pulse" },
  completed: { label: "Completed", cls: "bg-slate-200 text-slate-600" },
  cancelled: { label: "Cancelled", cls: "bg-red-100 text-red-700" },
};

const categoryFilter = ["All", "Workshop", "Webinar", "Office Hours", "Bootcamp Session"];

export default function SessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("All");
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [userTz, setUserTz] = useState("");

  useEffect(() => {
    setUserTz(Intl.DateTimeFormat().resolvedOptions().timeZone);
    fetch("/api/sessions")
      .then(r => r.json())
      .then(data => { setSessions(data.sessions || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const filtered = sessions.filter(s => {
    const catMatch = filter === "All" || s.category === filter;
    const isPast = s.status === "completed";
    return catMatch && (tab === "past" ? isPast : !isPast);
  });

  const fmtDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: userTz || undefined });
  };
  const fmtTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone: userTz || undefined });
  };

  return (
    <div className="min-h-screen bg-slate-50 pt-20 pb-16">
      <div className="max-w-6xl mx-auto px-4">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Live Training Sessions</h1>
          <p className="mt-2 text-slate-600">
            Join live workshops, webinars, and Q&amp;A sessions. Register with one click —
            get a calendar invite automatically. Times shown in {userTz || "your local timezone"}.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setTab("upcoming")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${tab === "upcoming" ? "bg-blue-600 text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"}`}
          >
            📅 Upcoming
          </button>
          <button
            onClick={() => setTab("past")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${tab === "past" ? "bg-blue-600 text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"}`}
          >
            ▶️ Past Replays
          </button>
        </div>

        {/* Category filter */}
        <div className="flex flex-wrap gap-2 mb-6">
          {categoryFilter.map(cat => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${filter === cat ? "bg-slate-800 text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"}`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-20 text-slate-400">Loading sessions…</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 text-slate-400">
            No {tab === "past" ? "past" : "upcoming"} sessions in this category.
          </div>
        ) : (
          <div className="grid gap-4">
            {filtered.map(s => {
              const badge = statusBadge[s.status] || statusBadge.scheduled;
              return (
                <Link
                  key={s.id}
                  href={`/sessions/${s.id}`}
                  className="group block bg-white rounded-xl border border-slate-200 p-5 hover:border-blue-300 hover:shadow-lg transition"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${badge.cls}`}>{badge.label}</span>
                        <span className="text-xs text-slate-500">{s.category}</span>
                        <span className="text-lg">{platformIcon[s.meetingPlatform] || "🔗"}</span>
                      </div>
                      <h3 className="text-lg font-semibold text-slate-900 group-hover:text-blue-600 transition">
                        {s.title}
                      </h3>
                      <p className="mt-1 text-sm text-slate-600 line-clamp-2">{s.description}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-slate-500">
                        <span>👤 {s.instructorName}</span>
                        <span>📅 {fmtDate(s.startTime)} · {fmtTime(s.startTime)}–{fmtTime(s.endTime)}</span>
                        {s.status === "scheduled" && (
                          <span className={s.seatsRemaining <= 5 ? "text-orange-600 font-medium" : ""}>
                            🪑 {s.seatsRemaining > 0 ? `${s.seatsRemaining} seats left` : "Waitlist only"}
                          </span>
                        )}
                        {s.recordingUrl && <span className="text-blue-600">▶️ Recording available</span>}
                      </div>
                    </div>
                    <div className="flex-shrink-0">
                      <span className="inline-flex items-center justify-center w-16 h-16 rounded-xl bg-gradient-to-br from-blue-100 to-cyan-100 text-2xl">
                        {platformIcon[s.meetingPlatform] || "📅"}
                      </span>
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
