"use client";

import { useMemo, useState } from "react";
import CourseCard, { type CourseCardData } from "./CourseCard";

export type CatalogCourse = CourseCardData & {
  createdAt: string;
  language: string;
};

type SortKey = "popular" | "rating" | "price-asc" | "price-desc" | "newest" | "title";

const LEVELS = ["Beginner", "Intermediate", "Advanced"];
const SORTS: { key: SortKey; label: string }[] = [
  { key: "popular", label: "Most popular" },
  { key: "rating", label: "Highest rated" },
  { key: "newest", label: "Newest" },
  { key: "price-asc", label: "Price: low to high" },
  { key: "price-desc", label: "Price: high to low" },
  { key: "title", label: "Title A–Z" },
];

function durationLabel(minutes: number): string {
  if (!minutes) return "Any";
  if (minutes < 120) return "Under 2h";
  if (minutes < 480) return "2–8h";
  return "8h+";
}

function bucketOf(minutes: number): "short" | "medium" | "long" {
  if (minutes < 120) return "short";
  if (minutes < 480) return "medium";
  return "long";
}

export default function CourseCatalog({
  courses,
  categories,
}: {
  courses: CatalogCourse[];
  categories: { slug: string; name: string; icon: string }[];
}) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [price, setPrice] = useState("");
  const [duration, setDuration] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<SortKey>("popular");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = courses.filter((c) => {
      if (q && !`${c.title} ${c.description} ${c.categoryName} ${c.instructorName}`.toLowerCase().includes(q))
        return false;
      if (level && c.level !== level) return false;
      if (price === "free" && c.price !== 0) return false;
      if (price === "paid" && c.price === 0) return false;
      if (duration && bucketOf(c.totalDuration) !== duration) return false;
      if (category && c.categoryName !== category) return false;
      return true;
    });
    list = [...list].sort((a, b) => {
      switch (sort) {
        case "rating":
          return b.rating - a.rating || b.reviewCount - a.reviewCount;
        case "price-asc":
          return a.price - b.price;
        case "price-desc":
          return b.price - a.price;
        case "newest":
          return (b.createdAt || "").localeCompare(a.createdAt || "");
        case "title":
          return a.title.localeCompare(b.title);
        default:
          return b.reviewCount * 10 + b.rating - (a.reviewCount * 10 + a.rating);
      }
    });
    return list;
  }, [courses, query, level, price, duration, category, sort]);

  const activeFilters = [query, level, price, duration, category].filter(Boolean).length;

  function reset() {
    setQuery("");
    setLevel("");
    setPrice("");
    setDuration("");
    setCategory("");
    setSort("popular");
  }

  return (
    <div>
      {/* Search + sort row */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true">
            🔍
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses, topics, instructors…"
            aria-label="Search courses"
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-indigo-900"
          />
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          aria-label="Sort courses"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        >
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {/* Filter pills row */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setCategory("")}
          aria-pressed={category === ""}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
            category === ""
              ? "bg-indigo-600 text-white shadow-sm"
              : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700"
          }`}
        >
          All categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.slug}
            onClick={() => setCategory(category === cat.name ? "" : cat.name)}
            aria-pressed={category === cat.name}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              category === cat.name
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700"
            }`}
          >
            {cat.icon} {cat.name}
          </button>
        ))}
      </div>

      {/* Structured filters */}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <select
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          aria-label="Filter by level"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="">All levels</option>
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <select
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          aria-label="Filter by price"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="">Any price</option>
          <option value="free">Free</option>
          <option value="paid">Paid</option>
        </select>
        <select
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          aria-label="Filter by duration"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="">Any duration</option>
          <option value="short">Under 2h</option>
          <option value="medium">2–8h</option>
          <option value="long">8h+</option>
        </select>
        {activeFilters > 0 && (
          <button
            onClick={reset}
            className="rounded-xl px-3 py-2 text-sm font-medium text-indigo-600 underline-offset-2 hover:underline dark:text-indigo-400"
          >
            Clear all ({activeFilters})
          </button>
        )}
      </div>

      {/* Result count */}
      <p className="mt-5 text-sm text-slate-500 dark:text-slate-400" role="status">
        Showing <strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong> of{" "}
        {courses.length} courses
      </p>

      {/* Grid */}
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((c) => (
          <CourseCard key={c.id} course={c} />
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="mt-12 rounded-2xl border border-dashed border-slate-300 py-12 text-center dark:border-slate-700">
          <div className="text-5xl" aria-hidden="true">
            🔍
          </div>
          <p className="mt-4 font-medium text-slate-700 dark:text-slate-200">No courses match your filters</p>
          <p className="mt-1 text-sm text-slate-400">Try clearing a filter or searching for something else.</p>
          <button
            onClick={reset}
            className="mt-4 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}
