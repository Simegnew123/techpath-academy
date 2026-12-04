"use client";

import { useEffect, useState } from "react";

// PushNotificationToggle — lets a learner opt into browser push notifications.
// Requires VAPID keys to be configured on the server.
export default function PushNotificationToggle() {
  const [supported, setSupported] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [publicKey, setPublicKey] = useState<string | null>(null);

  useEffect(() => {
    const ok =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    setSupported(ok);
    if (!ok) return;

    (async () => {
      try {
        const res = await fetch("/api/push/public-key");
        const data = await res.json();
        setConfigured(!!data.configured);
        setPublicKey(data.publicKey || null);
        if (data.configured) {
          const reg = await navigator.serviceWorker.register("/sw.js");
          const sub = await reg.pushManager.getSubscription();
          setSubscribed(!!sub);
        }
      } catch {
        /* ignore */
      }
    })();
  }, []);

  function urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = atob(base64);
    const output = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) output[i] = rawData.charCodeAt(i);
    return output;
  }

  const enable = async () => {
    if (!publicKey) return;
    setBusy(true);
    setMessage(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setMessage("Permission denied. Enable notifications in your browser settings.");
        setBusy(false);
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });
      const json: any = sub.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
      });
      if (res.ok) {
        setSubscribed(true);
        setMessage("Push notifications enabled ✓");
      } else {
        setMessage("Could not register this device. Please try again.");
      }
    } catch (e: any) {
      setMessage(e?.message || "Failed to enable push notifications.");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setMessage("Push notifications disabled.");
    } catch {
      setMessage("Failed to disable push notifications.");
    } finally {
      setBusy(false);
    }
  };

  if (!supported) {
    return <p className="text-sm text-slate-500">This browser doesn&apos;t support push notifications.</p>;
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="flex items-center gap-2 font-bold text-slate-800">
            <span aria-hidden="true">🔔</span> Push notifications
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Get alerts on this device about new lessons, replies and streaks.
          </p>
          {!configured && (
            <p className="mt-1 text-xs text-amber-600">
              Not configured on the server yet (set VAPID keys).
            </p>
          )}
        </div>
        <button
          disabled={busy || !configured}
          onClick={subscribed ? disable : enable}
          className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50 ${
            subscribed
              ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              : "bg-indigo-600 text-white hover:bg-indigo-700"
          }`}
        >
          {busy ? "…" : subscribed ? "Disable" : "Enable"}
        </button>
      </div>
      {message && <p className="mt-2 text-sm text-slate-600">{message}</p>}
    </div>
  );
}
