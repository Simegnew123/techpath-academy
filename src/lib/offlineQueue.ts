// ===============================================================
// Offline Quiz Submission Queue
// ---------------------------------------------------------------
// When a learner submits a quiz while offline (or the request fails
// due to a flaky connection), the submission is persisted locally and
// replayed automatically once connectivity returns. Attempts are graded
// server-side, so replaying the original answers yields the same result.
// ===============================================================

export type QueuedSubmission = {
  /** local queue id (not the server attempt id) */
  localId: string;
  quizId: string;
  answers: Record<string, string>;
  timeTakenSec: number;
  violations: number;
  queuedAt: string;
};

export type FlushResult = {
  synced: number;
  failed: number;
  results: { quizId: string; score: number; passed: boolean }[];
};

const STORAGE_KEY = "tpa_offline_quiz_queue";
const EVT = "tpa-offline-queue-change";

function safeLocalStorage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function read(): QueuedSubmission[] {
  const ls = safeLocalStorage();
  if (!ls) return [];
  try {
    const raw = ls.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(queue: QueuedSubmission[]): void {
  const ls = safeLocalStorage();
  if (!ls) return;
  try {
    ls.setItem(STORAGE_KEY, JSON.stringify(queue));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(EVT, { detail: { size: queue.length } }));
    }
  } catch {
    /* storage full / unavailable — ignore */
  }
}

export function getQueuedSubmissions(): QueuedSubmission[] {
  return read();
}

export function queueSize(): number {
  return read().length;
}

export function queueQuizSubmission(
  submission: Omit<QueuedSubmission, "localId" | "queuedAt">
): QueuedSubmission {
  const item: QueuedSubmission = {
    ...submission,
    localId:
      (typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `q_${Date.now()}_${Math.random().toString(36).slice(2)}`),
    queuedAt: new Date().toISOString(),
  };
  const queue = read();
  queue.push(item);
  write(queue);
  // Ask the service worker for a background sync when supported.
  requestBackgroundSync();
  return item;
}

export function clearQueue(): void {
  write([]);
}

/**
 * Attempt to replay all queued submissions.
 * - 2xx responses are removed from the queue.
 * - Network errors abort the flush and keep the remaining items.
 * - Other HTTP errors (e.g. attempts exhausted) are dropped to avoid
 *   an infinite retry loop, and reported in `failed`.
 */
export async function flushOfflineQueue(): Promise<FlushResult> {
  const result: FlushResult = { synced: 0, failed: 0, results: [] };
  const queue = read();
  if (queue.length === 0) return result;

  const remaining: QueuedSubmission[] = [];

  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    try {
      const res = await fetch(`/api/quizzes/${item.quizId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: item.answers,
          timeTakenSec: item.timeTakenSec,
          violations: item.violations,
          offlineSynced: true,
        }),
      });

      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        result.synced++;
        result.results.push({ quizId: item.quizId, score: data.score ?? 0, passed: !!data.passed });
      } else {
        // Server rejected (attempts exhausted, auth, etc.) — don't retry forever.
        result.failed++;
      }
    } catch {
      // Network still down — keep this and all subsequent items.
      remaining.push(item);
      for (let j = i + 1; j < queue.length; j++) remaining.push(queue[j]);
      break;
    }
  }

  write(remaining);
  return result;
}

/** Register a Background Sync (best-effort; ignored where unsupported). */
export function requestBackgroundSync(): void {
  try {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.ready
      .then((reg: any) => {
        if (reg.sync?.register) return reg.sync.register("tpa-quiz-sync");
      })
      .catch(() => {});
  } catch {
    /* no-op */
  }
}

/** Subscribe to queue size changes. Returns an unsubscribe fn. */
export function onQueueChange(cb: (size: number) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => {
    const detail = (e as CustomEvent).detail;
    cb(detail?.size ?? read().length);
  };
  window.addEventListener(EVT, handler);
  window.addEventListener("storage", handler as EventListener);
  return () => {
    window.removeEventListener(EVT, handler);
    window.removeEventListener("storage", handler as EventListener);
  };
}
