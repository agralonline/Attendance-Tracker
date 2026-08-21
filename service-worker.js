const CACHE_NAME = "attendance-cache-v2";
const ASSETS = [
  "./index.html",
  "./admin.html",
  "./css/style.css",
  "./css/admin.css",
  "./js/firebase-config.js",
  "./js/i18n.js",
  "./js/app.js",
  "./js/admin.js",
  "./js/reports.js",
  "./js/payroll.js",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-first for our own files, so deploys always show immediately.
// Only falls back to the cached copy when the network request fails (offline).
self.addEventListener("fetch", (event) => {
  const url = event.request.url;
  if (url.includes("firestore.googleapis.com") || url.includes("identitytoolkit") || url.includes("googleapis.com")) {
    return;
  }
  if (event.request.method !== "GET") return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok && url.startsWith(self.location.origin)) {
          const resClone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, resClone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
