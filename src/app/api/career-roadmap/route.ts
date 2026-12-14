import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getCareerPathSummaries, getCareerPathDetail } from "@/lib/careerRoadmap";

// GET /api/career-roadmap            — all paths with personalized readiness
// GET /api/career-roadmap?pathId=x   — one path, full detail
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const pathId = req.nextUrl.searchParams.get("pathId");

  if (pathId) {
    const detail = getCareerPathDetail(user.id, pathId);
    if (!detail) return NextResponse.json({ error: "Career path not found" }, { status: 404 });
    return NextResponse.json({ path: detail });
  }

  const paths = getCareerPathSummaries(user.id);
  return NextResponse.json({ paths });
}
