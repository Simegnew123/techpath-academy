import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getKbArticles,
  createKbArticle,
  getKbArticleById,
  incrementKbView,
  markKbHelpful,
} from "@/lib/enterprise";

// GET /api/support/kb — list/search articles (public for tenant scope)
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (id) {
    const article = getKbArticleById(id);
    if (!article) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ article });
  }
  const user = await getCurrentUser();
  const orgId = searchParams.get("orgId") || undefined;
  const articles = getKbArticles({
    orgId: user ? undefined : orgId,
    category: searchParams.get("category") || undefined,
    search: searchParams.get("search") || undefined,
  });
  return NextResponse.json({ articles, count: articles.length });
}

// POST /api/support/kb — create article (staff) or record a view/helpful vote
export async function POST(req: NextRequest) {
  const body = await req.json();

  if (body.action === "view" && body.id) {
    incrementKbView(body.id);
    return NextResponse.json({ success: true });
  }
  if (body.action === "helpful" && body.id) {
    markKbHelpful(body.id);
    return NextResponse.json({ success: true });
  }

  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "instructor")) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }
  if (!body.title || !body.content) return NextResponse.json({ error: "title and content required" }, { status: 400 });

  const article = createKbArticle({
    orgId: body.orgId ?? null,
    category: body.category || "General",
    title: body.title,
    content: body.content,
  });
  return NextResponse.json({ article }, { status: 201 });
}
