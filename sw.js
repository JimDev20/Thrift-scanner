// vite.config.ts fills in the file list and version when it builds.
const SHELL = 'ukay-shell-b9a75dc8ab';
const OCR = 'ukay-ocr-v7';
const FILES = ["./","assets/index-CPrJpjzh.js","assets/esm-CL4LFH95.js","assets/esm-DViPX6NT.js","assets/src-DuEOZDAV.js","assets/web-BWrjcnlw.js","assets/web-CJvR3sx_.js","assets/web-CwFf52uC.js","assets/archivo-latin-ext-wdth-normal-7khWdh9v.woff2","assets/archivo-latin-wdth-normal-DY7AcnAa.woff2","assets/archivo-vietnamese-wdth-normal-rJmnGBSt.woff2","assets/index-1l4RqpV3.css","apple-touch-icon.png","icon-192.png","icon-512.png","icon-maskable-512.png","icon.svg","manifest.webmanifest"];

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
  if (request.method !== 'GET' || url.origin !== location.origin) return;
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
