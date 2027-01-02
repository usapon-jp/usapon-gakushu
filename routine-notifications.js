"use strict";

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const scope = self.registration.scope;
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const app = windows.find(window => window.url.startsWith(scope));
    if (app) return app.focus();
    return clients.openWindow(scope);
  })());
});

importScripts("./offline-files.js");
const prefix = "usapon-study:" + self.registration.scope + ":";
const cacheName = prefix + VERSION;
const base = new URL(self.registration.scope);
const resources = new Set(FILES.map(path => new URL(path, base).href));
async function fill(files) {
  const cache = await caches.open(cacheName);
  // Bound concurrent downloads on phones. Never replace the active cache on failure.
  for (let i = 0; i < files.length; i += 6) {
    await cache.addAll(files.slice(i, i + 6).map(path =>
      new Request(new URL(path, base), {cache:"reload", redirect:"error"})));
  }
}
self.addEventListener("install", event => event.waitUntil(fill(FILES)));
self.addEventListener("activate", event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
  }
  await clients.claim();
})()));

async function serve(request, url) {
  const response = await (await caches.open(cacheName)).match(url);
  if (!response) return fetch(request);
  const range = request.headers.get("range");
  if (!range) return response;
  const match = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!match) return response;
  const blob = await response.blob(), start = Number(match[1]);
  const end = Math.min(blob.size, match[2] ? Number(match[2]) + 1 : blob.size);
  if (start >= end) return new Response(null, {status:416, headers:{"Content-Range":`bytes */${blob.size}`}});
  return new Response(blob.slice(start, end), {status:206, headers:{
    "Content-Type":blob.type, "Accept-Ranges":"bytes", "Content-Length":String(end-start),
    "Content-Range":`bytes ${start}-${end-1}/${blob.size}`
  }});
}
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  if (url.href === base.href) url.pathname += "index.html";
  if (resources.has(url.href)) event.respondWith(serve(event.request, url.href));
});
self.addEventListener("message", event => {
  if (event.data !== "check-offline") return;
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const saved = new Set((await cache.keys()).map(r => r.url));
    const missing = [...resources].filter(url => !saved.has(url));
    try {
      if (missing.length) await fill(missing);
      event.ports[0].postMessage(true);
    } catch { event.ports[0].postMessage(false); }
  })());
});
