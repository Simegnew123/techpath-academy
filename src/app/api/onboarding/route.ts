import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getOnboardingTracks, getOnboardingTrack, getOnboardingTrackForRole,
  getUserOnboardingProgress, completeOnboardingStep, getOnboardingCompletionPct,
  isStepLocked, type OnboardingStep,
} from "@/lib/lmsModules";

// GET /api/onboarding — list tracks, or get a specific track with user progress
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const trackId = searchParams.get("trackId");

  if (trackId) {
    const track = getOnboardingTrack(trackId);
    if (!track) return NextResponse.json({ error: "Track not found" }, { status: 404 });

    const user = await getCurrentUser();
    let progress: ReturnType<typeof getUserOnboardingProgress> = [];
    let completionPct = 0;
    let stepsWithLock: any[] = [];

    if (user) {
      progress = getUserOnboardingProgress(user.id, trackId);
      completionPct = getOnboardingCompletionPct(user.id, trackId);

      stepsWithLock = track.phases.map(phase => ({
        ...phase,
        steps: phase.steps.map(step => ({
          ...step,
          locked: isStepLocked(user.id, trackId, step, phase.steps),
          completed: progress.some(p => p.stepId === step.id),
        })),
      }));
    } else {
      stepsWithLock = track.phases;
    }

    return NextResponse.json({ track, phases: stepsWithLock, progress, completionPct });
  }

  // List all tracks
  const tracks = getOnboardingTracks();
  return NextResponse.json({ tracks, count: tracks.length });
}

// POST /api/onboarding — complete a step
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { trackId, stepId, acknowledged, signature } = body;

  if (!trackId || !stepId) {
    return NextResponse.json({ error: "trackId and stepId are required" }, { status: 400 });
  }

  const progress = completeOnboardingStep(user.id, trackId, stepId, { acknowledged, signature });
  const completionPct = getOnboardingCompletionPct(user.id, trackId);

  return NextResponse.json({ progress, completionPct });
}
