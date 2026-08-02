/*
 * Deliberately network-only.
 *
 * A service worker is what makes the app installable on Android, but this is a
 * live dispatch board — serving a cached call list during a race would be worse
 * than serving nothing. So this worker registers, claims the page, and then
 * gets out of the way of every request.
 */
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Drop anything an earlier version of this worker may have cached.
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", () => {
  // No respondWith() — the browser handles it normally.
});
