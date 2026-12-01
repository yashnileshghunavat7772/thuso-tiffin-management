// Service Worker for Thuso Tiffin Management & Customer Portal PWA
// Keeps API & navigation live (network-first) while enabling native browser Add to Home Screen prompts.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  // Handle page navigations cleanly so live pages stay fresh while meeting PWA offline-capable checks
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(
        () =>
          new Response(
            '<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Thuso — Offline</title></head><body style="font-family:system-ui,sans-serif;background:#FBF9F5;color:#1c1917;text-align:center;padding:48px 20px"><h2>You are offline</h2><p>Please check your internet connection to open Thuso.</p></body></html>',
            { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
          )
      )
    );
  }
});
