import Dexie, { type Table } from 'dexie';
import type { Body, Brand, Buy, Outfit, Photo, Settings, Store, Visit } from './types';
import { dayKey } from './format';
import { uid } from './id';
import { aiKey } from './ai';

export const DEFAULT_BODY: Record<Body['kind'], Body> = {
  boy: { kind: 'boy', height: 168, weight: 65, chest: 92, shoulder: 44, waist: 80, hips: 94, inseam: 76, foot: 26 },
  girl: { kind: 'girl', height: 156, weight: 54, chest: 86, shoulder: 38, waist: 70, hips: 93, inseam: 71, foot: 23.5 },
};
export const DEFAULT_SETTINGS: Settings = {
  id: 'me', onboarded: false, body: DEFAULT_BODY.boy, useLocation: true, outfitAlert: true, fitPref: 'regular', activeVisit: null,
};
/** A visit goes quiet after this long, so the next buy asks for the shop again. */
export const VISIT_IDLE_MS = 4 * 3600_000;

class DB extends Dexie {
  stores!: Table<Store, string>;
  visits!: Table<Visit, string>;
  buys!: Table<Buy, string>;
  outfits!: Table<Outfit, string>;
  brands!: Table<Brand, string>;
  settings!: Table<Settings, string>;
  photos!: Table<Photo, string>;
  constructor() {
    super('ukay-scout');
    this.version(1).stores({
      stores: 'id, name', visits: 'id, day, storeId', buys: 'id, day, visitId, at', outfits: 'id, day', brands: 'id, name', settings: 'id',
    });
    this.version(2).stores({ photos: 'id, buyId, at' });
  }
}
export const db = new DB();

export const getSettings = async (): Promise<Settings> => ({ ...DEFAULT_SETTINGS, ...(await db.settings.get('me')) });
export const saveSettings = (patch: Partial<Settings>) =>
  db.transaction('rw', db.settings, async () => { await db.settings.put({ ...(await getSettings()), ...patch, id: 'me' }); });

const all = () => [db.stores, db.visits, db.buys, db.outfits, db.settings, db.photos];

/** The visit new buys should join, or null when it is another day or has gone quiet. */
export async function currentVisit(now = Date.now()): Promise<Visit | null> {
  const id = (await getSettings()).activeVisit;
  const v = id ? await db.visits.get(id) : undefined;
  return v && v.day === dayKey(now) && now - v.end < VISIT_IDLE_MS ? v : null;
}

/** Keeps a visit's times in step with its buys, and drops a pending visit that has none left. */
async function settle(visitId: string) {
  const v = await db.visits.get(visitId);
  if (!v) return;
  const buys = await db.buys.where('visitId').equals(visitId).toArray();
  if (!buys.length) {
    if (!v.storeId) await db.visits.delete(visitId);
    return;
  }
  await db.visits.update(visitId, { start: Math.min(v.start, ...buys.map((b) => b.at)), end: Math.max(v.end, ...buys.map((b) => b.at)) });
}

export type NewBuy = Omit<Buy, 'id' | 'visitId' | 'day' | 'at'>;
/** Saves first and asks about the shop later, so a buy is never blocked or lost. */
export const addBuy = (b: NewBuy, now = Date.now()): Promise<{ buy: Buy; visit: Visit; needsShop: boolean }> =>
  db.transaction('rw', all(), async () => {
    let visit = await currentVisit(now);
    const needsShop = !visit;
    if (!visit) {
      visit = { id: uid(), storeId: null, day: dayKey(now), start: now, end: now, note: '' };
      await db.visits.add(visit);
      await saveSettings({ activeVisit: visit.id });
    }
    const buy: Buy = { ...b, id: uid(), visitId: visit.id, day: visit.day, at: now };
    await db.buys.add(buy);
    await settle(visit.id);
    return { buy, visit, needsShop };
  });

async function visitAt(storeId: string | null, day: string, at: number, not?: string): Promise<Visit> {
  const same = (await db.visits.where('day').equals(day).toArray()).find((v) => v.storeId === storeId && v.id !== not);
  if (same) return same;
  const v: Visit = { id: uid(), storeId, day, start: at, end: at, note: '' };
  await db.visits.add(v);
  return v;
}

/** Attaches a shop to a whole visit. Two visits to one shop on one day become a single visit. */
export const setVisitStore = (visitId: string, storeId: string | null): Promise<string> =>
  db.transaction('rw', all(), async () => {
    const v = await db.visits.get(visitId);
    if (!v) return visitId;
    const twin = storeId ? (await db.visits.where('day').equals(v.day).toArray()).find((x) => x.storeId === storeId && x.id !== v.id) : undefined;
    if (!twin) { await db.visits.update(visitId, { storeId }); return visitId; }
    await db.buys.where('visitId').equals(v.id).modify({ visitId: twin.id });
    await db.visits.update(twin.id, { start: Math.min(twin.start, v.start), end: Math.max(twin.end, v.end) });
    await db.visits.delete(v.id);
    if ((await getSettings()).activeVisit === v.id) await saveSettings({ activeVisit: twin.id });
    return twin.id;
  });

/** Moves one buy to another shop without touching the rest of its visit. */
export const moveBuy = (buyId: string, storeId: string | null) =>
  db.transaction('rw', all(), async () => {
    const b = await db.buys.get(buyId);
    if (!b) return;
    const from = await db.visits.get(b.visitId);
    if (from && from.storeId === storeId) return;
    const to = await visitAt(storeId, b.day, b.at, b.visitId);
    await db.buys.update(buyId, { visitId: to.id });
    await settle(to.id);
    await settle(b.visitId);
  });

/** "I am at this shop now." Buys that follow join this visit. */
export const startVisit = (storeId: string, now = Date.now()): Promise<Visit> =>
  db.transaction('rw', all(), async () => {
    const v = await visitAt(storeId, dayKey(now), now);
    await db.visits.update(v.id, { end: Math.max(v.end, now) });
    await saveSettings({ activeVisit: v.id });
    return v;
  });
export const endVisit = () => saveSettings({ activeVisit: null });

/** Deletes a buy and returns a function that puts everything back. */
export const deleteBuy = (id: string): Promise<() => Promise<void>> =>
  db.transaction('rw', all(), async () => {
    const buy = await db.buys.get(id);
    if (!buy) return async () => {};
    const visit = await db.visits.get(buy.visitId);
    const outfits = (await db.outfits.where('day').equals(buy.day).toArray()).filter((o) => o.buyIds.includes(id));
    const photos = await db.photos.where('buyId').equals(id).toArray();
    await db.buys.delete(id);
    await db.photos.bulkDelete(photos.map((p) => p.id));
    for (const o of outfits) {
      const buyIds = o.buyIds.filter((x) => x !== id);
      if (buyIds.length < 2) await db.outfits.delete(o.id);
      else await db.outfits.update(o.id, { buyIds });
    }
    await settle(buy.visitId);
    return () => db.transaction('rw', all(), async () => {
      if (visit && !(await db.visits.get(visit.id))) await db.visits.put(visit);
      await db.buys.put(buy);
      await db.outfits.bulkPut(outfits);
      await db.photos.bulkPut(photos);
    });
  });

export const saveOutfit = (day: string, name: string, buyIds: string[], id?: string) =>
  db.transaction('rw', db.outfits, async () => {
    const others = await db.outfits.where('day').equals(day).toArray();
    for (const o of others) {
      if (o.id === id) continue;
      const left = o.buyIds.filter((x) => !buyIds.includes(x));
      if (left.length === o.buyIds.length) continue;
      if (left.length < 2) await db.outfits.delete(o.id);
      else await db.outfits.update(o.id, { buyIds: left });
    }
    await db.outfits.put({ id: id ?? uid(), day, name: name.trim() || 'Outfit', buyIds, at: others.find((o) => o.id === id)?.at ?? Date.now() });
  });

export const saveStore = async (s: Omit<Store, 'id' | 'createdAt'> & { id?: string }): Promise<Store> => {
  const old = s.id ? await db.stores.get(s.id) : undefined;
  const store: Store = { ...s, id: s.id ?? uid(), name: s.name.trim(), area: s.area.trim(), createdAt: old?.createdAt ?? Date.now() };
  await db.stores.put(store);
  return store;
};
/** Removes a shop. Its buys stay and become pending pins. */
export const deleteStore = (id: string) =>
  db.transaction('rw', all(), async () => {
    const visits = await db.visits.where('storeId').equals(id).toArray();
    for (const v of visits) {
      await db.visits.update(v.id, { storeId: null });
      await settle(v.id);
    }
    await db.stores.delete(id);
  });

export const wipe = async () => {
  await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((t) => t.clear())));
  aiKey.clear();
};
