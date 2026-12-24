import type { Store } from './types';

export const MAX_ACCURACY_M = 60;
export const TIE_M = 15;
export const NEAR_M = 80;

export interface Fix { lat: number; lng: number; accuracy: number }
export interface Candidate { store: Store; meters: number | null }
export type Resolution =
  | { kind: 'matched'; store: Store; meters: number }
  | { kind: 'ask'; reason: 'no-fix' | 'weak-signal' | 'tie' | 'none-near'; candidates: Candidate[] };

export function meters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = Math.PI / 180, R = 6371000;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2
    + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function resolveStore(stores: Store[], fix: Fix | null, recent: string[] = []): Resolution {
  const candidates: Candidate[] = stores
    .map((store) => ({ store, meters: fix && store.lat !== null && store.lng !== null ? meters(fix, { lat: store.lat, lng: store.lng }) : null }))
    .sort((a, b) => {
      if (a.meters !== null && b.meters !== null) return a.meters - b.meters;
      if (a.meters !== null) return -1;
      if (b.meters !== null) return 1;
      const ra = recent.indexOf(a.store.id), rb = recent.indexOf(b.store.id);
      return (ra < 0 ? 1e9 : ra) - (rb < 0 ? 1e9 : rb) || a.store.name.localeCompare(b.store.name);
    });
  if (!fix) return { kind: 'ask', reason: 'no-fix', candidates };
  if (!(fix.accuracy <= MAX_ACCURACY_M)) return { kind: 'ask', reason: 'weak-signal', candidates };
  const near = candidates.filter((c) => c.meters !== null && c.meters <= NEAR_M);
  if (!near.length) return { kind: 'ask', reason: 'none-near', candidates };
  if (near.length > 1 && near[1]!.meters! - near[0]!.meters! <= TIE_M) return { kind: 'ask', reason: 'tie', candidates };
  return { kind: 'matched', store: near[0]!.store, meters: near[0]!.meters! };
}

const ok = (lat: number, lng: number) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

/** Reads coordinates from "14.59, 120.98" or a full Google Maps link. Short links carry none. */
export function parsePin(input: string): { lat: number; lng: number } | null {
  let s = input.trim();
  try { s = decodeURIComponent(s); } catch { /* keep as typed */ }
  const n = '(-?\\d{1,3}(?:\\.\\d+)?)';
  const pats = [
    new RegExp(`!3d${n}!4d${n}`), // the place itself; preferred over the @ map centre
    new RegExp(`[?&](?:q|query|ll|destination|daddr)=(?:loc:)?${n},\\s*\\+?${n}`),
    new RegExp(`@${n},${n}`),
    new RegExp(`^\\(?${n}\\s*[,\\s]\\s*${n}\\)?$`),
  ];
  for (const p of pats) {
    const m = s.match(p);
    if (m) {
      const lat = Number(m[1]), lng = Number(m[2]);
      if (ok(lat, lng)) return { lat, lng };
    }
  }
  return null;
}
export const isShortLink = (s: string) => /(?:maps\.app\.)?goo\.gl\//.test(s);
export const mapsSearch = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
export const mapsLink = (s: Store) =>
  s.lat !== null && s.lng !== null ? mapsSearch(`${s.lat},${s.lng}`) : mapsSearch([s.name, s.area].filter(Boolean).join(' '));

/** Flat positions in metres from the centre, for the offline pin map. */
export function project(stores: Store[]): { store: Store; x: number; y: number }[] {
  const pinned = stores.filter((s) => s.lat !== null && s.lng !== null);
  if (!pinned.length) return [];
  const lat0 = pinned.reduce((t, s) => t + s.lat!, 0) / pinned.length;
  const lng0 = pinned.reduce((t, s) => t + s.lng!, 0) / pinned.length;
  const k = 111320;
  return pinned.map((store) => ({ store, x: (store.lng! - lng0) * k * Math.cos((lat0 * Math.PI) / 180), y: -(store.lat! - lat0) * k }));
}
