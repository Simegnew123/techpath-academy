"use client";

// LabLauncher.tsx — Interactive lab tool launcher
// Renders tools grouped by category, handles launch, scope acceptance,
// iframe embedding, session tracking, and completion marking.
import { useState, useEffect, useRef } from "react";
import type { LabToolCategory, LabToolType } from "@/lib/labTools";

interface SerializableTool {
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
  prerequisiteLessonId?: string;
  prerequisiteProgressPct?: number;
  isActive: boolean;
  order: number;
  environmentSpec?: string;
  guideContent?: string;
  ltiConfig?: {
    platformUrl: string;
    clientId: string;
    deploymentId: string;
    keysetUrl: string;
  };
}

interface SessionInfo {
  status: string;
  launchedAt: string;
  completedAt: string | null;
  timeSpentMinutes: number;
}

interface CategoryMeta {
  label: string;
  icon: string;
  color: string;
  description: string;
}

interface LabLauncherProps {
  courseSlug: string;
  courseTitle: string;
  tools: SerializableTool[];
  sessions: Record<string, SessionInfo>;
  categories: Record<LabToolCategory, CategoryMeta>;
}

// ── Color classes for category badges ──
const colorClasses: Record<string, { bg: string; text: string; border: string; badge: string }> = {
  blue:   { bg: "bg-blue-50",     text: "text-blue-700",    border: "border-blue-200",    badge: "bg-blue-100" },
  red:    { bg: "bg-red-50",      text: "text-red-700",     border: "border-red-200",     badge: "bg-red-100" },
  emerald:{ bg: "bg-emerald-50",  text: "text-emerald-700", border: "border-emerald-200", badge: "bg-emerald-100" },
  amber:   { bg: "bg-amber-50",    text: "text-amber-700",   border: "border-amber-200",   badge: "bg-amber-100" },
};

// ── Tool type icons ──
const typeIcons: Record<LabToolType, string> = {
  browser_embedded: "🖥️",
  lti: "🔗",
  external_sso: "🚀",
  local_kit: "💾",
  downloadable_guide: "📄",
};

const typeLabels: Record<LabToolType, string> = {
  browser_embedded: "Browser Tool",
  lti: "LTI Platform",
  external_sso: "External Lab",
  local_kit: "Local Kit",
  downloadable_guide: "Guide",
};

export default function LabLauncher({
  courseSlug,
  courseTitle,
  tools,
  sessions,
  categories,
}: LabLauncherProps) {
  const [activeTool, setActiveTool] = useState<SerializableTool | null>(null);
  const [scopeAccepted, setScopeAccepted] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [launchData, setLaunchData] = useState<{
    launchUrl?: string;
    oidcRedirect?: { url: string; params: Record<string, string>; method: string };
    iframeAllowed: boolean;
    openInNewTab: boolean;
    sessionId: string;
    environmentSpec?: string;
    guideContent?: string;
    guideUrl?: string;
    type: LabToolType;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localSessions, setLocalSessions] = useState(sessions);
  const [heartbeatTimer, setHeartbeatTimer] = useState<ReturnType<typeof setInterval> | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // ── Group tools by category ──
  const categoryOrder: LabToolCategory[] = ["networking", "ethical_hacking", "defensive", "sandbox"];
  const grouped = categoryOrder
    .map((cat) => ({
      category: cat,
      meta: categories[cat],
      tools: tools.filter((t) => t.category === cat).sort((a, b) => a.order - b.order),
    }))
    .filter((g) => g.tools.length > 0);

  // ── Launch a tool ──
  async function handleLaunch(tool: SerializableTool) {
    setError(null);
    setLaunching(true);
    setScopeAccepted(false);

    try {
      const res = await fetch(`/api/lab-tools/${tool.id}/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to launch lab tool.");
        setLaunching(false);
        return;
      }

      const { session, launch } = data;
      setLaunchData({ ...launch, sessionId: session.id });
      setActiveTool(tool);

      // Update local session state
      setLocalSessions((prev) => ({
        ...prev,
        [tool.id]: {
          status: "launched",
          launchedAt: session.launchedAt,
          completedAt: null,
          timeSpentMinutes: 0,
        },
      }));

      // Start heartbeat (every 60s, updates time spent)
      const startTime = Date.now();
      const timer = setInterval(async () => {
        const minutes = Math.floor((Date.now() - startTime) / 60000);
        if (minutes > 0) {
          await fetch(`/api/lab-tools/sessions/${session.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "in_progress", timeSpentMinutes: minutes }),
          }).catch(() => {}); // silent heartbeat
        }
      }, 60000);
      setHeartbeatTimer(timer);
    } catch {
      setError("Network error — could not reach the lab launcher.");
    } finally {
      setLaunching(false);
    }
  }

  // ── Mark complete ──
  async function handleComplete() {
    if (!activeTool || !launchData) return;

    try {
      const res = await fetch(`/api/lab-tools/sessions/${launchData.sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });
      const data = await res.json();

      if (res.ok) {
        setLocalSessions((prev) => ({
          ...prev,
          [activeTool.id]: {
            ...prev[activeTool.id],
            status: "completed",
            completedAt: new Date().toISOString(),
          },
        }));
        handleClose();
      }
    } catch {
      setError("Could not mark lab as complete.");
    }
  }

  // ── Close active tool ──
  function handleClose() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      setHeartbeatTimer(null);
    }
    setActiveTool(null);
    setLaunchData(null);
    setScopeAccepted(false);
    setError(null);
  }

  // ── Cleanup on unmount ──
  useEffect(() => {
    return () => {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
    };
  }, [heartbeatTimer]);

  // ── Launch modal / iframe view ──
  if (activeTool && launchData) {
    return (
      <LabToolViewer
        tool={activeTool}
        launchData={launchData}
        scopeAccepted={scopeAccepted}
        setScopeAccepted={setScopeAccepted}
        onComplete={handleComplete}
        onClose={handleClose}
        error={error}
        iframeRef={iframeRef}
        sessionStatus={localSessions[activeTool.id]?.status || "launched"}
      />
    );
  }

  // ── Tool grid view ──
  return (
    <div className="space-y-10">
      {grouped.map((group) => {
        const cc = colorClasses[group.meta.color] || colorClasses.blue;
        return (
          <section key={group.category}>
            {/* Category header */}
            <div className={`mb-4 flex items-center gap-3 rounded-xl ${cc.bg} ${cc.border} border px-4 py-3`}>
              <span className="text-2xl">{group.meta.icon}</span>
              <div>
                <h2 className={`text-lg font-bold ${cc.text}`}>{group.meta.label}</h2>
                <p className="text-sm text-slate-600">{group.meta.description}</p>
              </div>
              <span className={`ml-auto rounded-full ${cc.badge} px-3 py-1 text-sm font-medium ${cc.text}`}>
                {group.tools.length} tool{group.tools.length !== 1 ? "s" : ""}
              </span>
            </div>

            {/* Tool cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.tools.map((tool) => {
                const session = localSessions[tool.id];
                const isCompleted = session?.status === "completed";
                const isLaunched = session?.status === "launched" || session?.status === "in_progress";

                return (
                  <div
                    key={tool.id}
                    className={`relative flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md ${
                      isCompleted ? "border-emerald-300" : "border-slate-200"
                    }`}
                  >
                    {/* Status badge */}
                    {isCompleted && (
                      <span className="absolute right-3 top-3 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        ✓ Done
                      </span>
                    )}
                    {isLaunched && !isCompleted && (
                      <span className="absolute right-3 top-3 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                        In Progress
                      </span>
                    )}

                    {/* Icon + name */}
                    <div className="flex items-start gap-3">
                      <span className="text-3xl">{tool.icon}</span>
                      <div className="flex-1">
                        <h3 className="font-bold text-slate-800">{tool.name}</h3>
                        <div className="mt-1 flex items-center gap-2">
                          <span className={`inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600`}>
                            {typeIcons[tool.type]} {typeLabels[tool.type]}
                          </span>
                          <span className="text-xs text-slate-400">⏱ {tool.expectedMinutes} min</span>
                        </div>
                      </div>
                    </div>

                    {/* Description */}
                    <p className="mt-3 flex-1 text-sm text-slate-600">{tool.description}</p>

                    {/* Prerequisites */}
                    {(tool.prerequisiteLessonId || tool.prerequisiteProgressPct) && (
                      <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                        ⚠️ Prerequisite: {tool.prerequisiteProgressPct ? `${tool.prerequisiteProgressPct}% course progress` : "Complete prior lesson"} required
                      </div>
                    )}

                    {/* Scope note preview */}
                    <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                      🛡️ {tool.scopeNote.length > 80 ? tool.scopeNote.slice(0, 80) + "…" : tool.scopeNote}
                    </div>

                    {/* Launch button */}
                    <button
                      onClick={() => handleLaunch(tool)}
                      disabled={launching}
                      className={`mt-4 w-full rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                        isCompleted
                          ? "bg-emerald-600 text-white hover:bg-emerald-700"
                          : "bg-indigo-600 text-white hover:bg-indigo-700"
                      } disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      {launching ? "Launching…" : isCompleted ? "↻ Redo Lab" : isLaunched ? "▶ Continue" : "🚀 Launch Lab"}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Error toast */}
      {error && (
        <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-red-600 px-5 py-3 text-sm font-medium text-white shadow-lg">
          {error}
          <button onClick={() => setError(null)} className="ml-3 opacity-70 hover:opacity-100">✕</button>
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────
// LabToolViewer — full-screen lab view (iframe / redirect / guide)
// ──────────────────────────────────────────────────────────────

interface LabToolViewerProps {
  tool: SerializableTool;
  launchData: {
    launchUrl?: string;
    oidcRedirect?: { url: string; params: Record<string, string>; method: string };
    iframeAllowed: boolean;
    openInNewTab: boolean;
    sessionId: string;
    environmentSpec?: string;
    guideContent?: string;
    guideUrl?: string;
    type: LabToolType;
  };
  scopeAccepted: boolean;
  setScopeAccepted: (v: boolean) => void;
  onComplete: () => void;
  onClose: () => void;
  error: string | null;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  sessionStatus: string;
}

function LabToolViewer({
  tool,
  launchData,
  scopeAccepted,
  setScopeAccepted,
  onComplete,
  onClose,
  error,
  sessionStatus,
}: LabToolViewerProps) {
  // For external_sso / lti with openInNewTab: auto-open in new tab after scope acceptance
  useEffect(() => {
    if (!scopeAccepted) return;
    if (launchData.openInNewTab && launchData.launchUrl) {
      window.open(launchData.launchUrl, "_blank", "noopener,noreferrer");
    }
  }, [scopeAccepted, launchData]);

  // ── Scope acceptance screen ──
  if (!scopeAccepted) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <div className="max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
          <div className="flex items-center gap-3">
            <span className="text-4xl">{tool.icon}</span>
            <div>
              <h2 className="text-xl font-bold text-slate-800">{tool.name}</h2>
              <p className="text-sm text-slate-500">{typeLabels[tool.type]} · {tool.expectedMinutes} min</p>
            </div>
          </div>

          {/* Scope / legal notice */}
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <h3 className="flex items-center gap-2 font-bold text-amber-800">
              🛡️ Authorized Scope & Safety Notice
            </h3>
            <p className="mt-2 text-sm text-amber-700">{tool.scopeNote}</p>
          </div>

          {/* Environment spec for local kits */}
          {launchData.environmentSpec && (
            <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
              <h3 className="font-bold text-blue-800">💾 Environment Specification</h3>
              <pre className="mt-2 whitespace-pre-wrap text-sm text-blue-700">{launchData.environmentSpec}</pre>
            </div>
          )}

          {/* Type-specific info */}
          <div className="mt-4 text-sm text-slate-600">
            {launchData.type === "browser_embedded" && launchData.iframeAllowed && (
              <p>This tool will open in an embedded viewer below. Your session is authenticated and time-limited.</p>
            )}
            {launchData.openInNewTab && (
              <p>This tool will open in a new browser tab with a signed, time-limited session token (4-hour expiry). You cannot share this link.</p>
            )}
            {launchData.type === "downloadable_guide" && (
              <p>The guide content will be displayed below. You can download or copy it for offline reference.</p>
            )}
            {launchData.type === "local_kit" && (
              <p>Review the environment specification above, then mark the lab as complete once you've set up and tested your local environment.</p>
            )}
          </div>

          {error && (
            <div className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">{error}</div>
          )}

          {/* Actions */}
          <div className="mt-6 flex gap-3">
            <button
              onClick={onClose}
              className="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-200 transition"
            >
              Cancel
            </button>
            <button
              onClick={() => setScopeAccepted(true)}
              className="flex-1 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 transition"
            >
              ✓ I Understand — Launch
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Guide / downloadable content ──
  if (launchData.type === "downloadable_guide") {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{tool.icon}</span>
            <h2 className="text-lg font-bold text-slate-800">{tool.name}</h2>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onComplete}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 transition"
            >
              ✓ Mark as Read
            </button>
            <button
              onClick={onClose}
              className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 transition"
            >
              Close
            </button>
          </div>
        </div>
        <div className="px-6 py-4">
          {launchData.guideContent ? (
            <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm text-slate-700">{launchData.guideContent}</pre>
          ) : launchData.guideUrl ? (
            <a
              href={launchData.guideUrl}
              download
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-700 transition"
            >
              📥 Download Guide
            </a>
          ) : (
            <p className="text-slate-500">Guide content not available.</p>
          )}
        </div>
      </div>
    );
  }

  // ── Local kit view ──
  if (launchData.type === "local_kit") {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{tool.icon}</span>
            <h2 className="text-lg font-bold text-slate-800">{tool.name}</h2>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onComplete}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 transition"
            >
              ✓ Mark Complete
            </button>
            <button
              onClick={onClose}
              className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 transition"
            >
              Close
            </button>
          </div>
        </div>
        <div className="px-6 py-4">
          {launchData.guideContent && (
            <div className="mb-4">
              <h3 className="mb-2 font-bold text-slate-700">📋 Lab Guide</h3>
              <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm text-slate-700">{launchData.guideContent}</pre>
            </div>
          )}
          {launchData.environmentSpec && (
            <div>
              <h3 className="mb-2 font-bold text-slate-700">🔧 Environment Setup</h3>
              <pre className="whitespace-pre-wrap rounded-xl bg-blue-50 p-4 text-sm text-blue-700">{launchData.environmentSpec}</pre>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── External / new-tab tools (no iframe) ──
  if (launchData.openInNewTab) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <span className="text-5xl">{tool.icon}</span>
        <h2 className="mt-4 text-xl font-bold text-slate-800">{tool.name}</h2>
        <p className="mt-2 text-slate-600">
          Your lab has been launched in a new browser tab with a signed, time-limited session.
        </p>
        <p className="mt-1 text-sm text-slate-400">
          The session token expires in 4 hours. You cannot share this link.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {launchData.launchUrl && (
            <a
              href={launchData.launchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 transition"
            >
              ↗ Open Lab Again
            </a>
          )}
          <button
            onClick={onComplete}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition"
          >
            ✓ Mark Complete
          </button>
          <button
            onClick={onClose}
            className="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-200 transition"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  // ── Embedded iframe tool ──
  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">{tool.icon}</span>
          <span className="font-bold text-slate-700">{tool.name}</span>
          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
            {sessionStatus === "completed" ? "Completed" : "Live Session"}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onComplete}
            className="rounded-lg bg-emerald-600 px-4 py-1.5 text-sm font-bold text-white hover:bg-emerald-700 transition"
          >
            ✓ Complete
          </button>
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-200 px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-300 transition"
          >
            ✕ Close
          </button>
        </div>
      </div>

      {/* Iframe */}
      {launchData.launchUrl ? (
        <iframe
          src={launchData.launchUrl}
          className="h-[70vh] w-full border-0"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          referrerPolicy="no-referrer"
          title={tool.name}
        />
      ) : launchData.oidcRedirect ? (
        <LTILaunchForm oidcRedirect={launchData.oidcRedirect} />
      ) : (
        <div className="p-8 text-center text-slate-500">No launch URL available.</div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────
// LTILaunchForm — auto-submits POST form for LTI 1.3 OIDC redirect
// ──────────────────────────────────────────────────────────────

function LTILaunchForm({
  oidcRedirect,
}: {
  oidcRedirect: { url: string; params: Record<string, string>; method: string };
}) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formRef.current?.submit();
  }, []);

  return (
    <div className="flex h-[70vh] items-center justify-center bg-slate-50">
      <div className="text-center">
        <div className="animate-pulse text-4xl">🔗</div>
        <p className="mt-3 text-slate-600">Connecting to external lab platform via LTI 1.3…</p>
        <form ref={formRef} action={oidcRedirect.url} method={oidcRedirect.method as "POST"}>
          {Object.entries(oidcRedirect.params).map(([key, value]) => (
            <input key={key} type="hidden" name={key} value={value} />
          ))}
        </form>
        <noscript>
          <button type="submit" formAction={oidcRedirect.url} className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-white">
            Click here to continue
          </button>
        </noscript>
      </div>
    </div>
  );
}
