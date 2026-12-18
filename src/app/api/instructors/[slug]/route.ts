// GET /api/instructors/[slug] — public professional profile aggregate.

import { NextResponse } from "next/server";
import { getInstructorPublicData } from "@/lib/instructors";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const data = getInstructorPublicData(slug);
  if (!data) {
    return NextResponse.json({ error: "Instructor not found" }, { status: 404 });
  }
  return NextResponse.json(data);
}
