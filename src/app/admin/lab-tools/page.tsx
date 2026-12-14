"use client";

// /admin/lab-tools — Admin/Instructor Lab Tools Management
// Create, edit, toggle active, delete lab tools per course.
import { useState, useEffect } from "react";
import type { LabToolCategory, LabToolType } from "@/lib/labTools";
import Link from "next/link";

interface AdminTool {
  id: string;
  courseId: string;
  name: string;
  description: string;
  category: LabToolCategory;
  type: LabToolType;
  icon: string;
  launchUrl: string;
  iframeAllowed: boolean;
  scopeNote: string;
  expectedMinutes: number;
  isActive: boolean;
  order: number;
  createdAt: string;
}

interface Course {
  id: string;
  title: string;
  slug: string;
}

const categories: { value: LabToolCategory; label: string; icon: string }[] = [
  { value: "networking", label: "Networking & Topology", icon: "🌐" },
  { value: "ethical_hacking", label: "Ethical Hacking & Pentesting", icon: "⚔️" },
  { value: "defensive", label: "Defensive / Monitoring", icon: "🛡️" },
  { value: "sandbox", label: "Sandbox Utilities", icon: "📦" },
];

const toolTypes: { value: LabToolType; label: string; icon: string }[] = [
  { value: "browser_embedded", label: "Browser Embedded (iframe)", icon: "🖥️" },
  { value: "lti", label: "LTI 1.3 Platform", icon: "🔗" },
  { value: "external_sso", label: "External SSO Redirect", icon: "🚀" },
  { value: "local_kit", label: "Local Lab Kit (VM/Container)", icon: "💾" },
  { value: "downloadable_guide", label: "Downloadable Guide", icon: "📄" },
];

export default function AdminLabToolsPage() {
  const [tools, setTools] = useState<AdminTool[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Form state
  const [form, setForm] = useState({
    courseId: "",
    name: "",
    description: "",
    category: "networking" as LabToolCategory,
    type: "browser_embedded" as LabToolType,
    icon: "🧪",
    launchUrl: "",
    iframeAllowed: false,
    scopeNote: "",
    expectedMinutes: 30,
    isActive: true,
    order: 0,
  });

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/lab-tools").then((r) => r.json()),
      fetch("/api/courses").then((r) => r.json()),
    ]).then(([toolsData, coursesData]) => {
      if (toolsData.tools) setTools(toolsData.tools);
      if (coursesData.courses) {
        setCourses(coursesData.courses.map((c: Course) => ({ id: c.id, title: c.title, slug: c.slug })));
      }
      setLoading(false);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);

    const method = editingId ? "PATCH" : "POST";
    const url = editingId ? `/api/admin/lab-tools/${editingId}` : "/api/admin/lab-tools";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();

    if (res.ok) {
      setMsg(editingId ? "✓ Tool updated." : "✓ Tool created.");
      setShowForm(false);
      setEditingId(null);
      // Refresh
      const refreshed = await fetch("/api/admin/lab-tools").then((r) => r.json());
      if (refreshed.tools) setTools(refreshed.tools);
      resetForm();
    } else {
      setMsg(data.error || "Failed to save tool.");
    }
  }

  function resetForm() {
    setForm({
      courseId: "", name: "", description: "", category: "networking",
      type: "browser_embedded", icon: "🧪", launchUrl: "", iframeAllowed: false,
      scopeNote: "", expectedMinutes: 30, isActive: true, order: 0,
    });
  }

  function startEdit(tool: AdminTool) {
    setEditingId(tool.id);
    setForm({
      courseId: tool.courseId, name: tool.name, description: tool.description,
      category: tool.category, type: tool.type, icon: tool.icon,
      launchUrl: tool.launchUrl, iframeAllowed: tool.iframeAllowed,
      scopeNote: tool.scopeNote, expectedMinutes: tool.expectedMinutes,
      isActive: tool.isActive, order: tool.order,
    });
    setShowForm(true);
  }

  async function toggleActive(tool: AdminTool) {
    const res = await fetch(`/api/admin/lab-tools/${tool.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !tool.isActive }),
    });
    if (res.ok) {
      setTools((prev) => prev.map((t) => t.id === tool.id ? { ...t, isActive: !tool.isActive } : t));
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this lab tool? This also removes all associated sessions.")) return;
    const res = await fetch(`/api/admin/lab-tools/${id}`, { method: "DELETE" });
    if (res.ok) {
      setTools((prev) => prev.filter((t) => t.id !== id));
      setMsg("✓ Tool deleted.");
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading lab tools…</div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Link href="/admin" className="mb-4 inline-block text-sm text-indigo-600 hover:underline">← Admin Dashboard</Link>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">🧪 Lab Tools Management</h1>
          <p className="mt-1 text-sm text-slate-500">Create and manage interactive lab tools for your courses.</p>
        </div>
        <button
          onClick={() => { resetForm(); setEditingId(null); setShowForm(true); }}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 transition"
        >
          + New Tool
        </button>
      </div>

      {msg && <div className="mt-4 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-700">{msg}</div>}

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={handleSubmit} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="mb-4 text-lg font-bold text-slate-800">{editingId ? "Edit Tool" : "Create Lab Tool"}</h2>

            {/* Course */}
            <div className="mb-3">
              <label className="block text-sm font-medium text-slate-700">Course *</label>
              <select
                value={form.courseId}
                onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select a course…</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </div>

            {/* Name + Icon */}
            <div className="mb-3 grid grid-cols-4 gap-3">
              <div className="col-span-3">
                <label className="block text-sm font-medium text-slate-700">Tool Name *</label>
                <input
                  type="text" value={form.name} required
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="e.g. Wireshark Packet Capture Lab"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Icon</label>
                <input
                  type="text" value={form.icon}
                  onChange={(e) => setForm({ ...form, icon: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-center"
                  placeholder="🧪"
                />
              </div>
            </div>

            {/* Description */}
            <div className="mb-3">
              <label className="block text-sm font-medium text-slate-700">Description</label>
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                rows={2}
                placeholder="What will students practice in this lab?"
              />
            </div>

            {/* Category + Type */}
            <div className="mb-3 grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700">Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as LabToolCategory })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.value} value={c.value}>{c.icon} {c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Type *</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value as LabToolType })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {toolTypes.map((t) => (
                    <option key={t.value} value={t.value}>{t.icon} {t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Launch URL */}
            <div className="mb-3">
              <label className="block text-sm font-medium text-slate-700">Launch URL</label>
              <input
                type="url" value={form.launchUrl}
                onChange={(e) => setForm({ ...form, launchUrl: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="https://… (for browser_embedded, external_sso, lti)"
              />
            </div>

            {/* Scope note */}
            <div className="mb-3">
              <label className="block text-sm font-medium text-slate-700">Authorized Scope & Safety Notice *</label>
              <textarea
                value={form.scopeNote} required
                onChange={(e) => setForm({ ...form, scopeNote: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                rows={2}
                placeholder="e.g. Only scan the designated lab IP range (10.10.0.0/24). Unauthorized scanning of other networks is prohibited."
              />
            </div>

            {/* Expected minutes + order */}
            <div className="mb-3 grid grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700">Expected Minutes</label>
                <input
                  type="number" value={form.expectedMinutes} min={1}
                  onChange={(e) => setForm({ ...form, expectedMinutes: parseInt(e.target.value) || 30 })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Order</label>
                <input
                  type="number" value={form.order} min={0}
                  onChange={(e) => setForm({ ...form, order: parseInt(e.target.value) || 0 })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox" checked={form.iframeAllowed}
                    onChange={(e) => setForm({ ...form, iframeAllowed: e.target.checked })}
                    className="h-4 w-4 rounded"
                  />
                  iframe Embed
                </label>
              </div>
            </div>

            {/* Active toggle */}
            <div className="mb-4">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox" checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="h-4 w-4 rounded"
                />
                Active (visible to students)
              </label>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => { setShowForm(false); setEditingId(null); resetForm(); }}
                className="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-200 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 transition"
              >
                {editingId ? "Update Tool" : "Create Tool"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tools table */}
      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left font-bold text-slate-600">Tool</th>
              <th className="px-4 py-3 text-left font-bold text-slate-600">Course</th>
              <th className="px-4 py-3 text-left font-bold text-slate-600">Category</th>
              <th className="px-4 py-3 text-left font-bold text-slate-600">Type</th>
              <th className="px-4 py-3 text-center font-bold text-slate-600">Active</th>
              <th className="px-4 py-3 text-right font-bold text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {tools.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  No lab tools yet. Click "New Tool" to create one.
                </td>
              </tr>
            ) : (
              tools.map((tool) => {
                const course = courses.find((c) => c.id === tool.courseId);
                const catMeta = categories.find((c) => c.value === tool.category);
                const typeMeta = toolTypes.find((t) => t.value === tool.type);
                return (
                  <tr key={tool.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{tool.icon}</span>
                        <span className="font-medium text-slate-800">{tool.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{course?.title || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{catMeta?.icon} {catMeta?.label}</td>
                    <td className="px-4 py-3 text-slate-600">{typeMeta?.icon} {typeMeta?.label}</td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => toggleActive(tool)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          tool.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {tool.isActive ? "Active" : "Hidden"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => startEdit(tool)}
                        className="mr-2 rounded-lg bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 transition"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(tool.id)}
                        className="rounded-lg bg-red-50 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-100 transition"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
