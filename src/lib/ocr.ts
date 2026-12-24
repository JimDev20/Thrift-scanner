import type { PSM, Worker } from 'tesseract.js';
import type { Index, Match } from './match';
import { matchTag } from './match';
import { isNative } from './platform';

/*
 * Local text reading. Files come from ./ocr/ inside the app, never from a CDN.
 * The engine holds about 100 MB while loaded, so it is released after two quiet minutes.
 */
const IDLE_MS = 120_000;
let worker: Promise<Worker> | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;
let queue: Promise<unknown> = Promise.resolve();

function load(): Promise<Worker> {
  clearTimeout(idle);
  worker ??= (async () => {
    const { createWorker } = (await import('tesseract.js')).default;
    const at = (p: string) => new URL(`ocr/${p}`, document.baseURI).href;
    const w = await createWorker('eng', 1, {
      workerPath: at('worker.min.js'), corePath: at('').replace(/\/$/, ''), langPath: at('').replace(/\/$/, ''),
      gzip: false, cacheMethod: 'none', workerBlobURL: false, errorHandler: () => {},
    });
    await w.setParameters({ user_defined_dpi: '150' });
    return w;
  })().catch((e) => { worker = null; throw e; });
  return worker;
}
const rest = () => {
  clearTimeout(idle);
  idle = setTimeout(() => { const w = worker; worker = null; void w?.then((x) => x.terminate()).catch(() => {}); }, IDLE_MS);
};

/** Grey, contrast-stretched copy with dark text on light. Dark tags are flipped first. */
export function clean(src: HTMLCanvasElement): { normal: HTMLCanvasElement; flipped: HTMLCanvasElement } {
  const { width: w, height: h } = src;
  const img = src.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h);
  const d = img.data, g = new Uint8ClampedArray(w * h), hist = new Uint32Array(256);
  for (let i = 0; i < g.length; i++) {
    g[i] = d[i * 4]! * 0.299 + d[i * 4 + 1]! * 0.587 + d[i * 4 + 2]! * 0.114;
    hist[g[i]!]!++; // read back: the array has rounded it to a whole number
  }
  const cut = (share: number) => { let n = 0; for (let v = 0; v < 256; v++) if ((n += hist[v]!) >= g.length * share) return v; return 255; };
  const lo = cut(0.02), hi = Math.max(cut(0.98), lo + 24), mid = cut(0.5);
  const dark = mid - lo < hi - mid; // most of the tag sits near the dark end
  const make = (flip: boolean) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const out = new ImageData(w, h);
    for (let i = 0; i < g.length; i++) {
      let v = ((g[i]! - lo) * 255) / (hi - lo);
      if (flip) v = 255 - v;
      out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = v; out.data[i * 4 + 3] = 255;
    }
    c.getContext('2d')!.putImageData(out, 0, 0);
    return c;
  };
  return { normal: make(dark), flipped: make(!dark) };
}

export interface ScanResult { text: string; matches: Match[] }
const SURE = 0.85;

export function scan(canvas: HTMLCanvasElement, index: Index): Promise<ScanResult> {
  const job = async (): Promise<ScanResult> => {
    const w = await load();
    try {
      const { normal, flipped } = clean(canvas);
      // Block mode reads one-word tags that sparse mode skips; sparse mode helps with scattered text.
      const passes = [[normal, '6'], [flipped, '6'], [normal, '11']] as const;
      const read: string[] = [];
      for (const [image, mode] of passes) {
        await w.setParameters({ tessedit_pageseg_mode: mode as PSM });
        const text = (await w.recognize(image)).data.text.trim();
        if (text) read.push(text);
        const matches = matchTag(index, text);
        if ((matches[0]?.score ?? 0) >= SURE) return { text, matches };
      }
      const text = read.join('\n');
      return { text, matches: matchTag(index, text) };
    } finally { rest(); }
  };
  const run = queue.then(job, job);
  queue = run.catch(() => {});
  return run;
}

/** True once every scanning file is stored on this device. */
export async function ocrReady(): Promise<boolean> {
  if (isNative) return true;
  if (!('caches' in window)) return false;
  try {
    const urls = (await (await caches.open('ukay-ocr-v7')).keys()).map((r) => r.url);
    return ['worker.min.js', 'eng.traineddata', '.wasm.js'].every((f) => urls.some((u) => u.endsWith(f)));
  } catch { return false; }
}

/** Downloads the scanning files once (about 7 MB) so scanning works with no signal. */
export async function prepareOffline(): Promise<boolean> {
  if (await ocrReady()) return true;
  if ('serviceWorker' in navigator && import.meta.env.PROD && !navigator.serviceWorker.controller) {
    await Promise.race([
      new Promise<void>((ok) => navigator.serviceWorker.addEventListener('controllerchange', () => ok(), { once: true })),
      new Promise<void>((ok) => setTimeout(ok, 20_000)),
    ]);
  }
  await load();
  rest();
  return ocrReady();
}

/** Copies part of an image into a canvas sized for reading. */
export function toCanvas(src: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, target = 1100): HTMLCanvasElement {
  const k = Math.min(target / Math.max(sw, sh), 3);
  const c = document.createElement('canvas');
  c.width = Math.max(8, Math.round(sw * k)); c.height = Math.max(8, Math.round(sh * k));
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}
export function fileToCanvas(file: File): Promise<HTMLCanvasElement> {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { try { ok(toCanvas(img, 0, 0, img.naturalWidth, img.naturalHeight, 1500)); } catch (e) { no(e); } finally { URL.revokeObjectURL(url); } };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error('unreadable')); };
    img.src = url;
  });
}
