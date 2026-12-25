// vite.config.ts fills in the file list and version when it builds.
const SHELL = 'ukay-shell-f953f0441f';
const OCR = 'ukay-ocr-v7';
const FILES = ["./","assets/index-Zt_HUPoO.js","assets/esm-D7BQw2Hm.js","assets/esm-U9feYV0L.js","assets/src-Cc86DwIs.js","assets/web--NkRUsTS.js","assets/web-BTH187W1.js","assets/web-D4_aJcH-.js","assets/index-DCXR_Ye1.css","assets/roboto-cyrillic-ext-wdth-normal-DpyssUN2.woff2","assets/roboto-cyrillic-wdth-normal-Cra-9ij-.woff2","assets/roboto-greek-ext-wdth-normal-Bvr-wiR1.woff2","assets/roboto-greek-wdth-normal-D_8LGuaP.woff2","assets/roboto-latin-ext-wdth-normal-3fqY08Gk.woff2","assets/roboto-latin-wdth-normal-C1b2OEh1.woff2","assets/roboto-math-wdth-normal-CJRryDIT.woff2","assets/roboto-symbols-wdth-normal-_AqTVcxQ.woff2","assets/roboto-vietnamese-wdth-normal-DxaS257d.woff2","apple-touch-icon.png","icon-192.png","icon-512.png","icon-maskable-512.png","icon.svg","manifest.webmanifest"];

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
