"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type Article = { id: string; category: string; title: string; content: string; views: number; helpfulCount: number };

export default function KbPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [voted, setVoted] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (activeCategory !== "all") params.set("category", activeCategory);
    const res = await fetch(`/api/support/kb?${params}`);
    const data = await res.json();
    setArticles(data.articles || []);
    setLoading(false);
  }, [search, activeCategory]);

  useEffect(() => { load(); }, [load]);

  const categories = Array.from(new Set(articles.map((a) => a.category)));

  function toggle(id: string) {
    if (openId === id) { setOpenId(null); return; }
    setOpenId(id);
    fetch("/api/support/kb", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "view", id }) });
  }

  function vote(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    if (voted[id]) return;
    setVoted((v) => ({ ...v, [id]: true }));
    fetch("/api/support/kb", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "helpful", id }) });
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link href="/support" className="text-sm text-indigo-600 hover:underline">← Help Desk</Link>
      <h1 className="mt-4 text-2xl font-bold">Knowledge Base</h1>
      <p className="mt-1 text-sm text-slate-500">Tier-0 self-service — find the answer before you raise a ticket.</p>

      <div className="mt-5 flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search articles…"
          className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select value={activeCategory} onChange={(e) => setActiveCategory(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div className="mt-6 space-y-3">
        {loading ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : articles.length === 0 ? (
          <p className="text-sm text-slate-500">No articles found.</p>
        ) : (
          articles.map((a) => (
            <div key={a.id} className="rounded-xl border border-slate-200 bg-white">
              <button onClick={() => toggle(a.id)} className="flex w-full items-center justify-between px-5 py-4 text-left">
                <span>
                  <span className="block font-medium">{a.title}</span>
                  <span className="text-xs text-slate-400">{a.category} · {a.views} views · {a.helpfulCount} found helpful</span>
                </span>
                <span className="text-slate-400">{openId === a.id ? "▲" : "▼"}</span>
              </button>
              {openId === a.id && (
                <div className="border-t border-slate-100 px-5 py-4">
                  <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700">{a.content}</pre>
                  <button onClick={(e) => vote(e, a.id)} className="mt-4 rounded border border-slate-300 px-3 py-1 text-xs hover:bg-slate-100">
                    {voted[a.id] ? "Thanks for the feedback! ✓" : "👍 This helped me"}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
