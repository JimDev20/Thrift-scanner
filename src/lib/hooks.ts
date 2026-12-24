import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ALL_BRANDS } from '../data/directory';
import { currentVisit, db, DEFAULT_SETTINGS, getSettings } from './db';
import { buildIndex, type Index } from './match';
import type { Data } from './metrics';
import type { Brand, Settings, Store, Visit } from './types';

const EMPTY: Data = { buys: [], visits: [], stores: [], outfits: [] };
/** One consistent read of everything the metrics engine needs. Undefined while loading. */
export const useData = (): Data | undefined => useLiveQuery(() => db.transaction('r', db.buys, db.visits, db.stores, db.outfits, async () => ({
  buys: await db.buys.toArray(), visits: await db.visits.toArray(), stores: await db.stores.toArray(), outfits: await db.outfits.toArray(),
})));
export const EMPTY_DATA = EMPTY;
export const useSettings = (): Settings | undefined => useLiveQuery(getSettings);
export const useSettingsOr = () => useSettings() ?? DEFAULT_SETTINGS;
export const useActive = (): { visit: Visit; store: Store | null } | null => useLiveQuery(async () => {
  const visit = await currentVisit();
  return visit ? { visit, store: visit.storeId ? (await db.stores.get(visit.storeId)) ?? null : null } : null;
}) ?? null;

const builtIn = buildIndex(ALL_BRANDS);
/** Built-in brands plus the user's own. The user's version wins when names clash. */
export function useBrands(): { brands: Brand[]; index: Index } {
  const mine = useLiveQuery(() => db.brands.toArray());
  return useMemo(() => {
    if (!mine?.length) return { brands: ALL_BRANDS, index: builtIn };
    const names = new Set(mine.map((b) => b.name.toLowerCase()));
    const brands = [...mine, ...ALL_BRANDS.filter((b) => !names.has(b.name.toLowerCase()))];
    return { brands, index: buildIndex(brands) };
  }, [mine]);
}
