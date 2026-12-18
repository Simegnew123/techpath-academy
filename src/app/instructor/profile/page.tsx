"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Profile = {
  slug: string;
  headline: string;
  specialties: string[];
  yearsExperience: number;
  languages: string[];
  availabilityNote: string;
  bookingEnabled: boolean;
  calendlyUrl: string | null;
  teachingPhilosophy: string;
  certifications: string[];
};

type Question = {
  id: string;
  userName: string;
  question: string;
  answer: string | null;
  status: "pending" | "published" | "hidden";
  createdAt: string;
  answeredAt: string | null;
};

export default function InstructorProfileEditor() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [qaMsg, setQaMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/instructors/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.error || !d.user) {
          setMessage({ type: "err", text: d.error || "Instructor or admin login required." });
          setLoading(false);
          return;
        }
        setProfile({
          slug: "",
          headline: "",
          specialties: [],
          yearsExperience: 0,
          languages: ["English"],
          availabilityNote: "",
          bookingEnabled: true,
          calendlyUrl: null,
          teachingPhilosophy: "",
          certifications: [],
          ...d.instructorProfile,
        });
        setLoading(false);
      })
      .catch(() => {
        setMessage({ type: "err", text: "Failed to load profile." });
        setLoading(false);
      });
  }, []);

  async function loadQuestions() {
    const res = await fetch("/api/instructors/me/questions");
    if (res.ok) {
      const d = await res.json();
      setQuestions(d.questions || []);
    }
  }

  useEffect(() => {
    loadQuestions();
  }, []);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setMessage(null);

    const res = await fetch("/api/instructors/me", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...profile,
        specialties: profile.specialties,
        languages: profile.languages.filter(Boolean),
        certifications: profile.certifications.filter(Boolean),
      }),
    });

    setSaving(false);
    const data = await res.json().catch(() => null);
    if (res.ok) {
      setMessage({ type: "ok", text: "Profile saved ✓" });
      router.refresh();
    } else {
      setMessage({ type: "err", text: data?.error || "Save failed" });
    }
  }

  async function updateQuestion(id: string, patch: { answer?: string; status?: string }) {
    setQaMsg(null);
    const res = await fetch(`/api/instructors/questions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      setQaMsg("Saved ✓");
      loadQuestions();
    } else {
      const d = await res.json().catch(() => null);
      setQaMsg(d?.error || "Update failed");
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-slate-400">Loading…</div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-red-500">
        {message?.text || "Unauthorized"}
      </div>
    );
  }

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) =>
    setProfile({ ...profile, [key]: value });

  return (
    <div className="mx-auto max-w-2xl space-y-12 px-4 py-12">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Instructor Profile
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          This powers your public instructor page at /instructors/&lt;slug&gt;.
        </p>

        <form onSubmit={save} className="mt-8 space-y-5">
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Profile slug *
            </label>
            <input
              value={profile.slug}
              onChange={(e) => set("slug", e.target.value.toLowerCase())}
              placeholder="e.g. simegnew-ademe"
              required
              className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <p className="mt-1 text-xs text-slate-400">
              Lowercase letters, numbers, hyphens. This is your public URL.
            </p>
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Headline *
            </label>
            <input
              value={profile.headline}
              onChange={(e) => set("headline", e.target.value)}
              placeholder="e.g. Networking, Telecom & Cybersecurity Instructor"
              required
              className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Years of experience
              </label>
              <input
                type="number"
                min={0}
                max={50}
                value={profile.yearsExperience}
                onChange={(e) => set("yearsExperience", Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Languages (comma-separated)
              </label>
              <input
                value={profile.languages.join(", ")}
                onChange={(e) =>
                  set(
                    "languages",
                    e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
                  )
                }
                placeholder="English, Amharic"
                className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Specialties (comma-separated) *
            </label>
            <input
              value={profile.specialties.join(", ")}
              onChange={(e) =>
                set(
                  "specialties",
                  e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
                )
              }
              placeholder="Networking, Cybersecurity, Linux"
              required
              className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Teaching philosophy
            </label>
            <textarea
              value={profile.teachingPhilosophy}
              onChange={(e) => set("teachingPhilosophy", e.target.value.slice(0, 600))}
              rows={3}
              placeholder="e.g. Every network tells a story. My job is to teach you to read it — one packet, one config, one lab at a time."
              className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <p className="mt-1 text-xs text-slate-400">{profile.teachingPhilosophy.length}/600</p>
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Certifications (comma-separated)
            </label>
            <input
              value={profile.certifications.join(", ")}
              onChange={(e) =>
                set(
                  "certifications",
                  e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
                )
              }
              placeholder="e.g. CCNA, CEH, CompTIA Security+"
              className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Availability note
            </label>
            <input
              value={profile.availabilityNote}
              onChange={(e) => set("availabilityNote", e.target.value)}
              placeholder="e.g. Office hours Tue/Thu 18:00–20:00 EAT"
              className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
              External booking URL (optional)
            </label>
            <input
              value={profile.calendlyUrl || ""}
              onChange={(e) => set("calendlyUrl", e.target.value || null)}
              placeholder="https://calendly.com/..."
              className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <label className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={profile.bookingEnabled}
              onChange={(e) => set("bookingEnabled", e.target.checked)}
              className="h-4 w-4 rounded"
            />
            Show &quot;Available for sessions&quot; on my profile
          </label>

          {message && (
            <p
              className={`text-sm ${
                message.type === "ok" ? "text-emerald-600" : "text-red-500"
              }`}
            >
              {message.text}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Profile"}
          </button>
        </form>
      </div>

      {/* ─── Q&A management ─── */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Learner Questions
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Answer questions to publish them on your public profile. Hidden questions stay
          private.
        </p>

        {qaMsg && <p className="mt-2 text-sm text-indigo-600 dark:text-indigo-400">{qaMsg}</p>}

        <div className="mt-4 space-y-4">
          {questions.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-400 dark:border-slate-700">
              No questions yet — they&apos;ll appear here when learners ask.
            </p>
          )}

          {questions.map((q) => (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">{q.question}</p>
                  <p className="text-xs text-slate-400">
                    {q.userName} ·{" "}
                    {new Date(q.createdAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                    })}
                  </p>
                </div>
                <span
                  className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    q.status === "published"
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                      : q.status === "hidden"
                        ? "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                  }`}
                >
                  {q.status === "published" ? "Published" : q.status === "hidden" ? "Hidden" : "Pending"}
                </span>
              </div>

              <textarea
                value={answers[q.id] ?? q.answer ?? ""}
                onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value.slice(0, 1500) })}
                rows={3}
                placeholder="Write your answer…"
                className="mt-3 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() =>
                    updateQuestion(q.id, {
                      answer: answers[q.id] ?? q.answer ?? "",
                      status: "published",
                    })
                  }
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                >
                  ✓ Answer & Publish
                </button>
                <button
                  onClick={() => updateQuestion(q.id, { status: "hidden" })}
                  className="rounded-lg bg-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                >
                  Hide
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
