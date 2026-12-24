import { useSyncExternalStore } from 'react';
import { dayKey } from '../lib/format';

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
