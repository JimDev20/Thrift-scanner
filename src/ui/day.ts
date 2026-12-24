import { useSyncExternalStore } from 'react';
import { dayKey } from '../lib/format';
import type { Buy, Category, Tier } from '../lib/types';

/** The day shown in Daily collection and Analytics, shared so both always match. Null means today. */
let day: string | null = null;
const subs = new Set<() => void>();
export const setDay = (d: string | null) => { day = d && d < dayKey() ? d : null; subs.forEach((f) => f()); };
export const useDay = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => day) ?? dayKey();

/** Which part of Analytics is open, so other screens can link straight to the map. */
export type View = 'timeline' | 'matrix' | 'days' | 'map';
let view: View = 'timeline';
export const setView = (v: View) => { view = v; subs.forEach((f) => f()); };
export const useView = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => view);

/** What the user sent to the fitting room. `id` is the find's id, empty for a brand they are only looking at. */
export interface TryPiece { id: string; brand: string; edition: string; cat: Category; tier: Tier; size: string }
export interface TryOn { title: string; pieces: TryPiece[] }
let trying: TryOn | null = null;
export const setTry = (t: TryOn | null) => { trying = t; subs.forEach((f) => f()); };
export const useTry = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => trying);
export const asPiece = (b: Buy): TryPiece => ({ id: b.id, brand: b.brandName, edition: b.edition, cat: b.category, tier: b.tier, size: b.size });
