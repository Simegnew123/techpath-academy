"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

type Step = {
  id: string;
  title: string;
  description: string;
  type: string;
  contentUrl: string;
  required: boolean;
  order: number;
  estimatedMinutes: number;
  lockedUntilPrerequisitesMet: boolean;
  locked: boolean;
  completed: boolean;
};

type Phase = {
  id: string;
  name: string;
  type: string;
  description: string;
  order: number;
  steps: Step[];
};

type Track = {
  id: string;
  name: string;
  roleName: string;
  description: string;
};

const stepIcon: Record<string, string> = {
  video: "🎬", document: "📄", signoff: "✍️", task: "✅", quiz: "📝", survey: "📊",
};

const phaseStyle: Record<string, { icon: string; color: string; bg: string }> = {
  preboarding: { icon: "🚀", color: "text-blue-700", bg: "bg-blue-50 border-blue-200" },
  orientation: { icon: "🧭", color: "text-purple-700", bg: "bg-purple-50 border-purple-200" },
  role_integration: { icon: "🎯", color: "text-green-700", bg: "bg-green-50 border-green-200" },
};

export default function OnboardingPage() {
  const [track, setTrack] = useState<Track | null>(null);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [completionPct, setCompletionPct] = useState(0);
  const [loading, setLoading] = useState(true);
  const [signStep, setSignStep] = useState<string | null>(null);
  const [signature, setSignature] = useState("");
  const [tracks, setTracks] = useState<Track[]>([]);

  useEffect(() => {
    // First, try to load the first available track
    fetch("/api/onboarding")
      .then(r => r.json())
      .then(data => {
        setTracks(data.tracks || []);
        if (data.tracks?.length > 0) {
          loadTrack(data.tracks[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, []);

  const loadTrack = (trackId: string) => {
    setLoading(true);
    fetch(`/api/onboarding?trackId=${trackId}`)
      .then(r => r.json())
      .then(data => {
        setTrack(data.track || null);
        setPhases(data.phases || []);
        setCompletionPct(data.completionPct || 0);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  const completeStep = async (step: Step, phase: Phase) => {
    if (step.locked) return;

    if (step.type === "signoff") {
      setSignStep(step.id);
      setSignature("");
      return;
    }

    await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId: track?.id, stepId: step.id }),
    });

    // Refresh
    if (track) loadTrack(track.id);
  };

  const submitSignoff = async () => {
    if (!signature.trim() || !track || !signStep) return;
    await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId: track.id, stepId: signStep, acknowledged: true, signature }),
    });
    setSignStep(null);
    setSignature("");
    loadTrack(track.id);
  };

  if (loading) return <div className="min-h-screen pt-20 text-center text-slate-400">Loading onboarding…</div>;

  if (!track) return (
    <div className="min-h-screen pt-20 text-center">
      <p className="text-slate-500">No onboarding tracks available yet.</p>
    </div>
  );

  const totalSteps = phases.reduce((sum, p) => sum + p.steps.length, 0);
  const completedSteps = phases.reduce((sum, p) => sum + p.steps.filter(s => s.completed).length, 0);

  return (
    <div className="min-h-screen bg-slate-50 pt-20 pb-16">
      <div className="max-w-4xl mx-auto px-4">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-slate-900">{track.name}</h1>
          <p className="mt-2 text-slate-600">{track.description}</p>
        </div>

        {/* Progress bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-slate-800">Your Progress</h3>
            <span className="text-2xl font-bold text-blue-600">{completionPct}%</span>
          </div>
          <div className="bg-slate-100 rounded-full h-3 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-cyan-500 transition-all duration-500"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-sm text-slate-500">
            <span>{completedSteps} of {totalSteps} steps completed</span>
            <span>Role: {track.roleName}</span>
          </div>
        </div>

        {/* Track selector */}
        {tracks.length > 1 && (
          <div className="flex gap-2 mb-6">
            {tracks.map(t => (
              <button
                key={t.id}
                onClick={() => loadTrack(t.id)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${t.id === track.id ? "bg-slate-800 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
              >
                {t.name}
              </button>
            ))}
          </div>
        )}

        {/* Phases */}
        <div className="space-y-4">
          {phases.map(phase => {
            const style = phaseStyle[phase.type] || phaseStyle.orientation;
            const phaseCompleted = phase.steps.filter(s => s.completed).length;
            const phaseTotal = phase.steps.length;
            const allDone = phaseCompleted === phaseTotal;

            return (
              <div key={phase.id} className={`rounded-2xl border-2 ${style.bg} overflow-hidden`}>
                {/* Phase header */}
                <div className="px-6 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{style.icon}</span>
                    <div>
                      <h3 className={`font-semibold ${style.color}`}>{phase.name}</h3>
                      <p className="text-xs text-slate-500">{phase.description}</p>
                    </div>
                  </div>
                  <span className={`text-sm font-medium ${allDone ? "text-green-600" : "text-slate-500"}`}>
                    {allDone ? "✅ Complete" : `${phaseCompleted}/${phaseTotal}`}
                  </span>
                </div>

                {/* Steps */}
                <div className="bg-white border-t border-slate-100">
                  {phase.steps.map((step, idx) => (
                    <div
                      key={step.id}
                      className={`flex items-start gap-3 px-6 py-4 border-b border-slate-50 last:border-b-0 ${step.locked ? "opacity-50" : ""}`}
                    >
                      <div className="flex-shrink-0 mt-0.5">
                        {step.completed ? (
                          <span className="w-7 h-7 rounded-full bg-green-100 flex items-center justify-center text-green-600 text-sm">✓</span>
                        ) : step.locked ? (
                          <span className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 text-sm">🔒</span>
                        ) : (
                          <span className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 text-sm">{stepIcon[step.type] || "○"}</span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-800">{step.title}</span>
                          {step.required && <span className="text-xs text-red-500">*Required</span>}
                        </div>
                        <p className="text-sm text-slate-500 mt-0.5">{step.description}</p>
                        <div className="text-xs text-slate-400 mt-1">
                          ⏱️ {step.estimatedMinutes} min · {step.type}
                        </div>
                        {step.contentUrl && !step.locked && !step.completed && (
                          <Link href={step.contentUrl} className="text-xs text-blue-600 hover:underline mt-1 inline-block">
                            Open resource →
                          </Link>
                        )}
                      </div>
                      <div className="flex-shrink-0">
                        {step.locked ? (
                          <span className="text-xs text-slate-400">Complete previous steps first</span>
                        ) : step.completed ? (
                          <span className="text-xs text-green-600">Done</span>
                        ) : (
                          <button
                            onClick={() => completeStep(step, phase)}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-medium hover:bg-slate-700 transition"
                          >
                            {step.type === "signoff" ? "Sign Off" : "Mark Done"}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sign-off modal */}
        {signStep && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setSignStep(null)}>
            <div className="bg-white rounded-2xl p-6 max-w-md w-full mx-4" onClick={e => e.stopPropagation()}>
              <h3 className="font-semibold text-slate-800 mb-2">✍️ Acknowledge &amp; Sign Off</h3>
              <p className="text-sm text-slate-600 mb-4">
                By typing your name below, you acknowledge that you have read and understood this document.
                Your signature will be recorded with a timestamp.
              </p>
              <input
                value={signature}
                onChange={e => setSignature(e.target.value)}
                placeholder="Type your full name"
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm mb-3"
                onKeyDown={e => e.key === "Enter" && submitSignoff()}
              />
              <div className="flex gap-2">
                <button
                  onClick={submitSignoff}
                  disabled={!signature.trim()}
                  className="flex-1 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                >
                  Sign &amp; Submit
                </button>
                <button onClick={() => setSignStep(null)} className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-600">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
