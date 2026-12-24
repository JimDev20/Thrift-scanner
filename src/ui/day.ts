import { useSyncExternalStore } from 'react';
import { dayKey } from '../lib/format';

/** The day shown in Daily collection and Analytics, shared so both always match. Null means today. */
let day: string | null = null;
const subs = new Set<() => void>();
export const setDay = (d: string | null) => { day = d && d < dayKey() ? d : null; subs.forEach((f) => f()); };
export const useDay = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => day) ?? dayKey();
