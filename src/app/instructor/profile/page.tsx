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
};

export default function InstructorProfileEditor() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/instructors/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.error || !d.user) {
          setMessage({ type: "err", text: d.error || "Instructor or admin login required." });
          setLoading(false);
          return;
        }
        // Pre-fill from existing profile if present
        setProfile({
          slug: "",
          headline: "",
          specialties: [],
          yearsExperience: 0,
          languages: ["English"],
          availabilityNote: "",
          bookingEnabled: true,
          calendlyUrl: null,
          ...d.instructorProfile,
        });
        setLoading(false);
      })
      .catch(() => {
        setMessage({ type: "err", text: "Failed to load profile." });
        setLoading(false);
      });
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
    <div className="mx-auto max-w-2xl px-4 py-12">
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
            placeholder="e.g. jane-doe"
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
          Show &quot;Book Live Session&quot; on my profile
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
  );
}
