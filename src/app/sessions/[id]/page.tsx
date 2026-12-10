"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

type SessionDetail = {
  id: string;
  title: string;
  description: string;
  instructorName: string;
  instructorBio: string;
  startTime: string;
  endTime: string;
  timezone: string;
  meetingPlatform: string;
  meetingUrl: string;
  capacity: number;
  category: string;
  status: string;
  recordingUrl: string;
  slideDeckUrl: string;
  checkInCode: string;
  registeredCount: number;
  seatsRemaining: number;
};

type Registration = {
  id: string;
  status: string;
  attended: boolean;
};

const platformIcon: Record<string, string> = {
  zoom: "📹", teams: "💼", meet: "🌐", other: "🔗",
};

export default function SessionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [myReg, setMyReg] = useState<Registration | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [checkInCode, setCheckInCode] = useState("");
  const [userTz, setUserTz] = useState("");

  useEffect(() => {
    setUserTz(Intl.DateTimeFormat().resolvedOptions().timeZone);
    fetch(`/api/sessions/${id}`)
      .then(r => r.json())
      .then(data => {
        setSession(data.session || null);
        setMyReg(data.myRegistration || null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  const doRegister = async () => {
    setActionLoading(true);
    const res = await fetch(`/api/sessions/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "register" }),
    });
    const data = await res.json();
    if (data.registration) setMyReg(data.registration);
    setActionLoading(false);
    // Refresh seat count
    fetch(`/api/sessions/${id}`).then(r => r.json()).then(d => setSession(d.session));
  };

  const doCancel = async () => {
    setActionLoading(true);
    await fetch(`/api/sessions/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel" }),
    });
    setMyReg(null);
    setActionLoading(false);
    fetch(`/api/sessions/${id}`).then(r => r.json()).then(d => setSession(d.session));
  };

  const doCheckIn = async () => {
    const res = await fetch(`/api/sessions/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "checkin", checkInCode }),
    });
    const data = await res.json();
    if (data.attended) {
      setMyReg(prev => prev ? { ...prev, attended: true } : prev);
      setCheckInCode("");
    } else {
      alert("Invalid check-in code. Please verify with your instructor.");
    }
  };

  const downloadICS = () => {
    if (!session) return;
    const ics = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TechPath Academy//VILT//EN",
      "BEGIN:VEVENT",
      `UID:${session.id}@techpath-academy`,
      `DTSTART:${new Date(session.startTime).toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
      `DTEND:${new Date(session.endTime).toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
      `SUMMARY:${session.title}`,
      `DESCRIPTION:${session.description}`,
      `LOCATION:${session.meetingUrl}`,
      `URL:${session.meetingUrl}`,
      "END:VEVENT", "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${session.title.replace(/[^a-z0-9]/gi, "-")}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className="min-h-screen pt-20 text-center text-slate-400">Loading…</div>;
  if (!session) return (
    <div className="min-h-screen pt-20 text-center">
      <p className="text-slate-500">Session not found.</p>
      <Link href="/sessions" className="text-blue-600 hover:underline">← Back to sessions</Link>
    </div>
  );

  const fmtFull = (iso: string) => new Date(iso).toLocaleString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
    hour: "2-digit", minute: "2-digit", timeZone: userTz || undefined,
  });

  const isLive = session.status === "live";
  const isPast = session.status === "completed";

  return (
    <div className="min-h-screen bg-slate-50 pt-20 pb-16">
      <div className="max-w-4xl mx-auto px-4">
        <Link href="/sessions" className="text-sm text-slate-500 hover:text-blue-600 mb-4 inline-block">← All sessions</Link>

        {/* Header card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 mb-6">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-2xl">{platformIcon[session.meetingPlatform]}</span>
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">{session.category}</span>
            {isLive && <span className="px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700 animate-pulse">● LIVE NOW</span>}
            {isPast && <span className="px-3 py-1 rounded-full text-xs font-medium bg-slate-200 text-slate-600">Completed</span>}
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{session.title}</h1>
          <p className="mt-3 text-slate-600">{session.description}</p>

          <div className="mt-6 grid sm:grid-cols-2 gap-4">
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="text-xs text-slate-500 mb-1">📅 Date &amp; Time</div>
              <div className="font-medium text-slate-800">{fmtFull(session.startTime)}</div>
              <div className="text-sm text-slate-500">to {fmtFull(session.endTime)}</div>
              <div className="text-xs text-slate-400 mt-1">Displayed in {userTz}</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="text-xs text-slate-500 mb-1">👤 Instructor</div>
              <div className="font-medium text-slate-800">{session.instructorName}</div>
              <div className="text-sm text-slate-500">{session.instructorBio}</div>
            </div>
          </div>

          {/* Seat counter */}
          {!isPast && (
            <div className="mt-4 flex items-center gap-3">
              <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                <div
                  className={`h-full ${session.seatsRemaining > 5 ? "bg-green-500" : session.seatsRemaining > 0 ? "bg-orange-500" : "bg-red-500"}`}
                  style={{ width: `${Math.min(100, (session.registeredCount / session.capacity) * 100)}%` }}
                />
              </div>
              <span className="text-sm font-medium text-slate-600">
                {session.registeredCount}/{session.capacity} registered
                {session.seatsRemaining <= 0 && " · Waitlist active"}
              </span>
            </div>
          )}
        </div>

        {/* Registration / Actions */}
        {!isPast && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-6">
            {!myReg ? (
              <button
                onClick={doRegister}
                disabled={actionLoading}
                className="w-full py-3 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition disabled:opacity-50"
              >
                {actionLoading ? "Registering…" : session.seatsRemaining > 0 ? "🎟️ Register Now (One Click)" : "📋 Join Waitlist"}
              </button>
            ) : (
              <div className="space-y-4">
                <div className={`rounded-xl p-4 ${myReg.status === "waitlist" ? "bg-amber-50 border border-amber-200" : "bg-green-50 border border-green-200"}`}>
                  <div className="flex items-center gap-2">
                    {myReg.status === "waitlist" ? (
                      <>
                        <span className="text-amber-600">📋</span>
                        <span className="font-medium text-amber-800">You&apos;re on the waitlist</span>
                      </>
                    ) : (
                      <>
                        <span className="text-green-600">✅</span>
                        <span className="font-medium text-green-800">You&apos;re registered!</span>
                      </>
                    )}
                  </div>
                  {myReg.status === "registered" && (
                    <p className="text-sm text-green-700 mt-1">You&apos;ll receive a calendar invite. We&apos;ll notify you 15 minutes before the session starts.</p>
                  )}
                  {myReg.status === "waitlist" && (
                    <p className="text-sm text-amber-700 mt-1">You&apos;ll be automatically promoted if a seat opens up.</p>
                  )}
                </div>

                {myReg.status === "registered" && (
                  <>
                    <button onClick={downloadICS} className="w-full py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition">
                      📥 Download Calendar Invite (.ics)
                    </button>
                    {isLive && (
                      <a href={session.meetingUrl} target="_blank" rel="noopener noreferrer"
                        className="block w-full py-3 rounded-xl bg-red-600 text-white font-bold text-center hover:bg-red-700 transition animate-pulse">
                        🔴 Join Live Session Now
                      </a>
                    )}
                    {!isLive && (
                      <a href={session.meetingUrl} target="_blank" rel="noopener noreferrer"
                        className="block w-full py-2.5 rounded-xl border border-blue-300 text-blue-700 font-medium hover:bg-blue-50 transition text-center">
                        🔗 Meeting Link (active when session starts)
                      </a>
                    )}
                    {/* Check-in */}
                    {session.checkInCode && (
                      <div className="flex gap-2">
                        <input
                          value={checkInCode}
                          onChange={e => setCheckInCode(e.target.value)}
                          placeholder="Enter check-in code"
                          className="flex-1 px-4 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                        <button onClick={doCheckIn} className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium">
                          Check In
                        </button>
                      </div>
                    )}
                    {myReg.attended && <p className="text-center text-sm text-green-600">✅ Attendance confirmed</p>}
                    <button onClick={doCancel} className="w-full py-2 text-sm text-slate-500 hover:text-red-600 transition">
                      Cancel registration
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Past session replays */}
        {isPast && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-6">
            <h3 className="font-semibold text-slate-800 mb-3">▶️ Session Replay &amp; Materials</h3>
            {session.recordingUrl ? (
              <a href={session.recordingUrl} target="_blank" rel="noopener noreferrer"
                className="block w-full py-3 rounded-xl bg-blue-600 text-white font-medium text-center hover:bg-blue-700 transition">
                Watch Recording
              </a>
            ) : (
              <p className="text-sm text-slate-400">Recording not yet uploaded.</p>
            )}
            {session.slideDeckUrl && (
              <a href={session.slideDeckUrl} target="_blank" rel="noopener noreferrer"
                className="block w-full py-2.5 mt-3 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition text-center">
                📑 Download Slide Deck
              </a>
            )}
            {myReg?.attended && <p className="text-center text-sm text-green-600 mt-3">✅ You attended this session</p>}
          </div>
        )}
      </div>
    </div>
  );
}
