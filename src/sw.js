// vite.config.ts fills in the file list and version when it builds.
const SHELL = 'ukay-shell-__VERSION__';
const OCR = 'ukay-ocr-v7';
const FILES = __FILES__;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
// A new version waits until the user agrees, so an open screen never loses its files.
self.addEventListener('message', (e) => { if (e.data === 'activate') self.skipWaiting(); });

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('ukay-') && k !== SHELL && k !== OCR).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('.apk')) return;
  if (url.pathname.includes('/ocr/')) {
    e.respondWith(caches.open(OCR).then(async (c) => {
      const hit = await c.match(request.url, { ignoreVary: true });
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok) await c.put(request.url, res.clone());
      return res;
    }));
    return;
  }
  if (request.mode === 'navigate') {
    e.respondWith(caches.open(SHELL).then((c) => c.match('./', { ignoreVary: true })).then((r) => r || fetch(request)));
    return;
  }
  e.respondWith(caches.match(request, { ignoreVary: true }).then((r) => r || fetch(request)));
});
