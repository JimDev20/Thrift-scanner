import type { Body, Category } from './types';
import type { Outline } from './ai';

/** Shape of a piece in its photo. All values are shares of the cropped photo's width. */
export interface Shape { body: number; bodyAt: number; waist: number; waistAt: number }
export interface Mask extends Shape { x: number; y: number; w: number; h: number; keep: Uint8Array; clean: boolean }

/** Finds a piece laid on a plain background by flooding in from the edges. */
export function maskOf(px: Uint8ClampedArray, w: number, h: number, tol = 34): Mask {
  const n = w * h, keep = new Uint8Array(n).fill(1), queue: number[] = [];
  const near = (a: number, b: number, t: number) => { const i = a * 4, j = b * 4; return Math.abs(px[i]! - px[j]!) + Math.abs(px[i + 1]! - px[j + 1]!) + Math.abs(px[i + 2]! - px[j + 2]!) < t; };
  const edge: number[] = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
  // The usual edge colour is the background, even when a sleeve touches the frame.
  const mid = (c: number) => edge.map((i) => px[i * 4 + c]!).sort((a, b) => a - b)[edge.length >> 1]!;
  const bg = [mid(0), mid(1), mid(2)] as const;
  const off = (i: number) => Math.abs(px[i * 4]! - bg[0]) + Math.abs(px[i * 4 + 1]! - bg[1]) + Math.abs(px[i * 4 + 2]! - bg[2]);
  for (const i of edge) if (keep[i] && off(i) < tol * 2.2) { keep[i] = 0; queue.push(i); }
  while (queue.length) {
    const i = queue.pop()!, x = i % w;
    // A step may drift with soft shadows, but never far from the background colour.
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
      if (j >= 0 && j < n && keep[j] && off(j) < tol * 3 && near(i, j, tol)) { keep[j] = 0; queue.push(j); }
  }
  return shapeOf(keep, w, h);
}
/** Measures a piece from the pixels that belong to it. */
export function shapeOf(keep: Uint8Array, w: number, h: number): Mask {
  const n = w * h;
  // Ignore specks: a row or column counts only when enough of it is kept.
  const rows = new Array<number>(h).fill(0), cols = new Array<number>(w).fill(0);
  let sum = 0;
  for (let i = 0; i < n; i++) if (keep[i]) { rows[(i / w) | 0]!++; cols[i % w]!++; sum++; }
  const span = (a: number[], min: number) => { const f = a.findIndex((v) => v > min); let l = a.length - 1; while (l > f && a[l]! <= min) l--; return [f, l] as const; };
  const [y0, y1] = span(rows, w * 0.02), [x0, x1] = span(cols, h * 0.02);
  const clean = y0 >= 0 && x0 >= 0 && sum > n * 0.04 && sum < n * 0.96 && x1 - x0 > 8 && y1 - y0 > 8;
  const box = clean ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : { x: 0, y: 0, w, h };
  if (!clean) keep.fill(1);
  /** Median width and centre of the middle run over a band of rows. */
  const band = (a: number, b: number) => {
    const ws: [number, number][] = [];
    for (let y = Math.round(box.y + box.h * a); y <= Math.min(h - 1, box.y + box.h * b); y++) {
      let best: [number, number] | null = null, run = -1;
      for (let x = box.x; x <= box.x + box.w; x++) {
        const on = x < box.x + box.w && keep[y * w + x];
        if (on && run < 0) run = x;
        if (!on && run >= 0) { if (!best || x - run > best[1] - best[0]) best = [run, x]; run = -1; }
      }
      if (best) ws.push(best);
    }
    if (!ws.length) return [1, 0.5] as const;
    ws.sort((p, q) => p[1] - p[0] - (q[1] - q[0]));
    const [s, e] = ws[ws.length >> 1]!;
    return [(e - s) / box.w, ((s + e) / 2 - box.x) / box.w] as const;
  };
  const [body, bodyAt] = band(0.6, 0.9), [waist, waistAt] = band(0.01, 0.06);
  return { ...box, keep, clean, body, bodyAt, waist, waistAt };
}

export interface Cut extends Shape { data: string; w: number; h: number; clean: boolean }
/** Shrinks a photo and removes its background on the phone: a plain one by colour, or any other along the given outline. */
export function cutPhoto(src: HTMLCanvasElement, remove: boolean, outline?: Outline['parts']): Cut {
  const k = Math.min(1, 560 / Math.max(src.width, src.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(src.width * k)); c.height = Math.max(1, Math.round(src.height * k));
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  if (remove && outline) {
    g.globalCompositeOperation = 'destination-in'; g.beginPath();
    for (const l of outline) { l.forEach(([x, y], i) => (i ? g.lineTo(x * c.width, y * c.height) : g.moveTo(x * c.width, y * c.height))); g.closePath(); }
    g.fill();
  }
  const img = g.getImageData(0, 0, c.width, c.height);
  const m = remove && outline ? shapeOf(Uint8Array.from({ length: c.width * c.height }, (_, i) => (img.data[i * 4 + 3]! > 127 ? 1 : 0)), c.width, c.height) : maskOf(img.data, c.width, c.height), use = remove && m.clean;
  if (use) for (let i = 0; i < m.keep.length; i++) if (!m.keep[i] && !outline) img.data[i * 4 + 3] = 0;
  g.putImageData(img, 0, 0);
  const out = document.createElement('canvas'), b = use ? m : { x: 0, y: 0, w: c.width, h: c.height };
  out.width = b.w; out.height = b.h;
  out.getContext('2d')!.drawImage(c, -b.x, -b.y);
  const s = use ? m : { body: 1, bodyAt: 0.5, waist: 1, waistAt: 0.5 };
  return { data: out.toDataURL('image/webp', 0.82), w: b.w, h: b.h, clean: m.clean, body: s.body, bodyAt: s.bodyAt, waist: s.waist, waistAt: s.waistAt };
}

export interface Placed { x: number; y: number; w: number; h: number }
/** Front width of the figure per centimetre around it. The avatar uses the same number. */
export const FRONT = 0.356;
/**
 * Where a photo sits on the avatar, in centimetres. `across` is the flat width (armpit to armpit,
 * waistband, or insole) and `length` the flat length. Without a length the photo keeps its proportions.
 */
export function place(p: Shape & { w: number; h: number; across: number; length: number }, cat: Category, body: Body): Placed {
  const H = body.height, C = 60, flat = (share: number) => (p.across / Math.max(0.15, share)) * (p.h / p.w);
  if (cat === 'footwear') {
    const w = (body.hips * 0.183 * 0.84 + 3 + body.foot * 0.4 + 3) * (p.across / body.foot), h = w * (p.h / p.w);
    return { x: C - w / 2, y: H - h, w, h };
  }
  if (cat === 'accessory') { const w = p.across, h = p.length || (w * p.h) / p.w; return { x: C - body.hips * 0.183 - 8 - w / 2, y: H * 0.5 - 2, w, h }; }
  const low = cat === 'bottom', share = low ? p.waist : p.body, at = low ? p.waistAt : p.bodyAt;
  const w = (p.across * 2 * FRONT) / Math.max(0.15, share), h = p.length || flat(share);
  return { x: C - w * at, y: low ? H * 0.385 + 5 : H * 0.182 - 4, w, h };
}
/** Where the bottom edge lands on this body. */
export function hemNote(cat: Category, bottomY: number, body: Body): string {
  const H = body.height, y = bottomY / H;
  if (cat === 'bottom') return bottomY > H - 1 ? `About ${Math.max(1, Math.round(bottomY - H + 3))} cm too long. Cuff or hem it.` : y > 0.93 ? 'Reaches the ankle.' : y > 0.76 ? 'Ends at the calf.' : y > 0.66 ? 'Ends near the knee.' : 'Ends above the knee.';
  return y < 0.41 ? 'Cropped, ends near the waist.' : y < 0.53 ? 'Ends at the hips.' : y < 0.62 ? 'Long, ends below the hips.' : y < 0.76 ? 'Ends near the knee.' : 'Ends below the knee.';
}
