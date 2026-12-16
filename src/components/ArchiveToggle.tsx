"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export default function ArchiveToggle({
  courseId,
  archived,
}: {
  courseId: string;
  archived: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function toggle() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${courseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: !archived }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to update course status");
      }
      // Refresh server component data (revalidate the table)
      startTransition(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <button
          onClick={toggle}
          disabled={loading}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
            archived
              ? "bg-slate-100 text-slate-600 hover:bg-slate-200"
              : "bg-amber-50 text-amber-700 hover:bg-amber-100"
          }`}
          title={
            archived
              ? "Restore this course to the catalog"
              : "Archive — hides from catalog, enrolled students keep access"
          }
        >
          {loading ? "…" : archived ? "↩ Unarchive" : "📦 Archive"}
        </button>
      </div>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
