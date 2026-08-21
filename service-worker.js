const CACHE_NAME = "attendance-cache-v1";
const ASSETS = [
  "./index.html",
  "./admin.html",
  "./css/style.css",
  "./css/admin.css",
  "./js/firebase-config.js",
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

self.addEventListener("fetch", (event) => {
  const url = event.request.url;
  // Never cache Firebase/network API calls — only cache our own static files
  if (url.includes("firestore.googleapis.com") || url.includes("identitytoolkit") || url.includes("googleapis.com")) {
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request).then((res) => {
        if (event.request.method === "GET" && res.ok && url.startsWith(self.location.origin)) {
          const resClone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, resClone));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
