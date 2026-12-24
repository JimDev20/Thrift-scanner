// vite.config.ts fills in the file list and version when it builds.
const SHELL = 'ukay-shell-c2c1f0f766';
const OCR = 'ukay-ocr-v7';
const FILES = ["./","assets/index-CWpMP-fZ.js","assets/esm-BvF917_n.js","assets/esm-CTHLLTVZ.js","assets/src-CxouRbKy.js","assets/web-BHhhv6hh.js","assets/web-BSIimNdx.js","assets/web-l5gMgpop.js","assets/index-C4gSlGk7.css","assets/roboto-cyrillic-ext-wght-normal-BCp_3N7R.woff2","assets/roboto-cyrillic-wght-normal-fOt7epNf.woff2","assets/roboto-greek-ext-wght-normal-Bgw4czJT.woff2","assets/roboto-greek-wght-normal-DlT9XTxE.woff2","assets/roboto-latin-ext-wght-normal-DYIxWhlt.woff2","assets/roboto-latin-wght-normal-ccAYIvAh.woff2","assets/roboto-math-wght-normal-4a3xuzGk.woff2","assets/roboto-symbols-wght-normal-B7iHSfaG.woff2","assets/roboto-vietnamese-wght-normal-_f1XEJpo.woff2","apple-touch-icon.png","icon-192.png","icon-512.png","icon-maskable-512.png","icon.svg","manifest.webmanifest"];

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
