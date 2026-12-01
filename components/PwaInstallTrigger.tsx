"use client";

import { useEffect } from "react";

/**
 * Registers the PWA Service Worker cleanly without rendering any UI or footer buttons.
 * Intentionally does NOT call preventDefault() on `beforeinstallprompt`, allowing mobile
 * browsers (Chrome Android, Edge, Samsung Internet) to display their native browser-level
 * "Add to Home screen" prompt automatically whenever the app is not yet installed.
 */
export default function PwaInstallTrigger() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      Boolean((window.navigator as any).standalone);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => {
          // Ignore registration failures on unsupported browsers/contexts
        });
    }

    if (isStandalone) return;

    const handleBeforeInstallPrompt = () => {
      // Do NOT call event.preventDefault(); let the browser display its native
      // Add to Home screen / Install mini-infobar automatically without any site button.
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  return null;
}
