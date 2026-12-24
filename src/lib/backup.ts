import { db, DEFAULT_SETTINGS, getSettings, saveSettings } from './db';
import { CATEGORIES, SCENES, TIERS, type Body, type Brand, type Buy, type Outfit, type Photo, type Store, type Visit } from './types';
import { cleanBody } from './fit';

export interface Backup {
  app: 'ukay-scout'; version: 1; exportedAt: string;
  stores: Store[]; visits: Visit[]; buys: Buy[]; outfits: Outfit[]; brands: Brand[]; photos: Photo[]; body: Body;
}
export const exportAll = async (): Promise<Backup> => ({
  app: 'ukay-scout', version: 1, exportedAt: new Date().toISOString(),
  stores: await db.stores.toArray(), visits: await db.visits.toArray(), buys: await db.buys.toArray(),
  outfits: await db.outfits.toArray(), brands: await db.brands.toArray(), photos: await db.photos.toArray(), body: (await getSettings()).body,
});

type Raw = Record<string, unknown>;
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x): x is Raw => !!x && typeof x === 'object' && !Array.isArray(x)) : []);
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const numb = (v: unknown, lo = 0, hi = 1e8) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0);
const time = (v: unknown) => numb(v, 0, 8.6e15);
const one = <T extends string>(v: unknown, of: readonly T[], d: T): T => (of.includes(v as T) ? (v as T) : d);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);

/** Rebuilds every record field by field, so a damaged or edited file cannot break the app. */
export function parseBackup(text: string): Backup {
  let j: Raw;
  try { j = JSON.parse(text); } catch { throw new Error('This file is not a ThriftScan backup. Choose the .json file you exported.'); }
  if (!j || typeof j !== 'object' || j.app !== 'ukay-scout') throw new Error('This file is not a ThriftScan backup. Choose the .json file you exported.');
  if (j.version !== 1) throw new Error('This backup was made by a newer version. Update the app, then import again.');

  const stores: Store[] = list(j.stores).filter((s) => str(s.id) && str(s.name)).map((s) => {
    const good = typeof s.lat === 'number' && typeof s.lng === 'number' && Math.abs(s.lat) <= 90 && Math.abs(s.lng) <= 180;
    return { id: str(s.id), name: str(s.name), area: str(s.area), lat: good ? (s.lat as number) : null, lng: good ? (s.lng as number) : null, mapsUrl: str(s.mapsUrl, 2000), createdAt: time(s.createdAt) };
  });
  const storeIds = new Set(stores.map((s) => s.id));
  const visits: Visit[] = list(j.visits).filter((v) => str(v.id) && isDay(v.day)).map((v) => ({
    id: str(v.id), storeId: storeIds.has(str(v.storeId)) ? str(v.storeId) : null, day: v.day as string,
    start: time(v.start), end: Math.max(time(v.start), time(v.end)), note: str(v.note, 500),
  }));
  const visitIds = new Set(visits.map((v) => v.id));
  const buys: Buy[] = list(j.buys).filter((b) => str(b.id) && isDay(b.day)).map((b) => {
    const low = numb(b.low);
    return {
      id: str(b.id), visitId: str(b.visitId) || `lost-${b.day}`, day: b.day as string, at: time(b.at), brandId: str(b.brandId) || null,
      brandName: str(b.brandName) || 'Unknown brand', edition: str(b.edition), tier: one(b.tier, TIERS, 'COMMON'), category: one(b.category, CATEGORIES, 'top'),
      paid: numb(b.paid), low, high: Math.max(low, numb(b.high)), size: str(b.size, 40), note: str(b.note, 500),
    };
  });
  for (const b of buys) if (!visitIds.has(b.visitId)) {
    visitIds.add(b.visitId);
    visits.push({ id: b.visitId, storeId: null, day: b.day, start: b.at, end: b.at, note: '' });
  }
  const buyIds = new Set(buys.map((b) => b.id));
  const outfits: Outfit[] = list(j.outfits).filter((o) => str(o.id) && isDay(o.day)).map((o) => ({
    id: str(o.id), day: o.day as string, name: str(o.name) || 'Outfit', at: time(o.at),
    buyIds: (Array.isArray(o.buyIds) ? o.buyIds : []).filter((x): x is string => buyIds.has(x as string)),
  })).filter((o) => o.buyIds.length >= 2);
  const brands: Brand[] = list(j.brands).filter((b) => str(b.id) && str(b.name)).map((b) => ({
    id: str(b.id), name: str(b.name), country: str(b.country), scene: one(b.scene, SCENES, 'Everyday'), custom: true,
    cats: (Array.isArray(b.cats) ? b.cats : []).filter((c): c is Brand['cats'][number] => CATEGORIES.includes(c as never)),
    aliases: (Array.isArray(b.aliases) ? b.aliases : []).filter((a): a is string => typeof a === 'string').slice(0, 20), legit: str(b.legit, 500),
    editions: list(b.editions).map((e, i) => {
      const low = numb(e.low);
      return { id: str(e.id) || `${str(b.id)}--${i}`, name: str(e.name) || 'Standard', tier: one(e.tier, TIERS, 'COMMON'), low, high: Math.max(low, numb(e.high)), clue: str(e.clue, 500) };
    }),
  })).map((b) => (b.editions.length ? b : { ...b, editions: [{ id: `${b.id}--standard`, name: 'Standard', tier: 'COMMON' as const, low: 0, high: 0, clue: '' }] }));
  const photos: Photo[] = list(j.photos).filter((p) => str(p.id) && typeof p.data === 'string' && p.data.length < 3e6 && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(p.data)).map((p) => ({
    id: str(p.id), buyId: buyIds.has(str(p.buyId)) ? str(p.buyId) : '', name: str(p.name, 60), cat: one(p.cat, CATEGORIES, 'top'), at: time(p.at), data: p.data as string,
    w: numb(p.w, 1, 4000), h: numb(p.h, 1, 4000), body: numb(p.body, 0.1, 1), bodyAt: numb(p.bodyAt, 0, 1), waist: numb(p.waist, 0.1, 1), waistAt: numb(p.waistAt, 0, 1), across: numb(p.across, 0, 200), length: numb(p.length, 0, 200),
  }));
  return { app: 'ukay-scout', version: 1, exportedAt: str(j.exportedAt), stores, visits, buys, outfits, brands, photos, body: cleanBody(j.body, DEFAULT_SETTINGS.body) };
}

/** Adds the backup to what is here. Records with the same id are replaced. */
export async function importBackup(b: Backup) {
  await db.transaction('rw', db.tables, async () => {
    await db.stores.bulkPut(b.stores);
    await db.visits.bulkPut(b.visits);
    await db.buys.bulkPut(b.buys);
    await db.outfits.bulkPut(b.outfits);
    await db.brands.bulkPut(b.brands);
    await db.photos.bulkPut(b.photos);
    await saveSettings({ body: b.body });
  });
}
