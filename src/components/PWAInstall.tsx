"use client";

import { useEffect, useState } from "react";
import { flushOfflineQueue } from "@/lib/offlineQueue";

// PWAInstall — registers service worker and shows install button
// Appears as a floating button when the app is installable
export default function PWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);
  const [showButton, setShowButton] = useState(false);

  useEffect(() => {
    // Register service worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .catch(() => {});
    }

    // Flush the offline quiz queue whenever the SW asks us to,
    // or when connectivity is restored.
    const flush = () => {
      flushOfflineQueue().catch(() => {});
    };
    const onMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === "TPA_FLUSH_QUEUE") flush();
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onMessage);
    }
    window.addEventListener("online", flush);

    // Check if already installed (standalone mode)
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setInstalled(true);
      return;
    }

    // iOS doesn't support beforeinstallprompt — detect iOS for custom instructions
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS) {
      // Show button on iOS after a delay (iOS uses "Add to Home Screen" via Safari share)
      const timer = setTimeout(() => setShowButton(true), 3000);
      return () => clearTimeout(timer);
    }

    // Android/Desktop — listen for install prompt
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowButton(true);
    };

    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", () => {
      setInstalled(true);
      setShowButton(false);
    });

    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setInstalled(true);
        setShowButton(false);
      }
      setDeferredPrompt(null);
    } else {
      // iOS or browser without prompt support — go to install page
      window.location.href = "/install";
    }
  };

  if (installed || !showButton) return null;

  return (
    <button
      onClick={handleInstall}
      className="fixed bottom-16 right-16 z-50 flex items-center gap-2 rounded-full bg-indigo-600/90 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 backdrop-blur transition hover:bg-indigo-700 hover:shadow-xl animate-fade-in dark:bg-indigo-500/90 dark:hover:bg-indigo-600"
      aria-label="Install TechPath Academy app"
    >
      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
      Install App
    </button>
  );
}
