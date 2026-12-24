import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { addBuy, currentVisit, db, deleteBuy, deleteStore, endVisit, getSettings, moveBuy, saveOutfit, saveSettings, saveStore, setVisitStore, startVisit, VISIT_IDLE_MS, wipe, type NewBuy } from '../src/lib/db';
import { exportAll, importBackup, parseBackup } from '../src/lib/backup';

const item: NewBuy = { brandId: 'x', brandName: 'X', edition: 'E', tier: 'RARE', category: 'top', paid: 50, low: 100, high: 200, size: '', note: '' };
const T = new Date(2026, 11, 21, 10).getTime();
const shop = (name: string) => saveStore({ name, area: '', lat: null, lng: null, mapsUrl: '' });
beforeEach(wipe);

describe('buys and visits', () => {
  it('saves before a shop is known, then groups follow-ups', async () => {
    const a = await addBuy(item, T);
    expect(a.needsShop).toBe(true);
    expect(a.visit.storeId).toBeNull();
    const b = await addBuy(item, T + 60_000);
    expect(b).toMatchObject({ needsShop: false, visit: { id: a.visit.id } });
    expect(await db.visits.get(a.visit.id)).toMatchObject({ start: T, end: T + 60_000 });
  });
  it('keeps rapid double taps in one visit', async () => {
    await Promise.all([addBuy(item, T), addBuy(item, T), addBuy(item, T)]);
    expect(await db.visits.count()).toBe(1);
    expect(await db.buys.count()).toBe(3);
  });
  it('starts a new visit after a break or a new day', async () => {
    await addBuy(item, T);
    expect(await currentVisit(T + VISIT_IDLE_MS)).toBeNull();
    expect((await addBuy(item, T + 864e5)).needsShop).toBe(true);
    await endVisit();
    expect(await currentVisit(T)).toBeNull();
  });
  it('merges visits to one shop on one day', async () => {
    const s = await shop('A');
    const a = await addBuy(item, T); await setVisitStore(a.visit.id, s.id);
    await endVisit();
    const b = await addBuy(item, T + 3600_000); await setVisitStore(b.visit.id, s.id);
    expect(await db.visits.count()).toBe(1);
    expect((await getSettings()).activeVisit).toBe(a.visit.id);
    expect(await db.buys.where('visitId').equals(a.visit.id).count()).toBe(2);
  });
  it('moves one buy and drops an empty pending visit', async () => {
    const s = await shop('A');
    const a = await addBuy(item, T);
    await moveBuy(a.buy.id, s.id);
    const vs = await db.visits.toArray();
    expect(vs).toHaveLength(1);
    expect(vs[0]!.storeId).toBe(s.id);
    await moveBuy(a.buy.id, s.id); await moveBuy('nope', s.id);
    expect(await db.visits.count()).toBe(1);
  });
  it('starts a visit with no buys and keeps it', async () => {
    const s = await shop('A');
    const v = await startVisit(s.id, T);
    expect((await addBuy(item, T + 1000)).visit.id).toBe(v.id);
  });
  it('undoes a delete, outfits included', async () => {
    const a = await addBuy(item, T), b = await addBuy(item, T);
    await saveOutfit(a.buy.day, '', [a.buy.id, b.buy.id]);
    const undo = await deleteBuy(a.buy.id);
    expect(await db.outfits.count()).toBe(0);
    const undo2 = await deleteBuy(b.buy.id);
    expect(await db.visits.count()).toBe(0);
    await undo2(); await undo();
    expect([await db.buys.count(), await db.outfits.count(), await db.visits.count()]).toEqual([2, 1, 1]);
  });
  it('never puts a piece in two saved outfits', async () => {
    const [a, b, c] = [await addBuy(item, T), await addBuy(item, T), await addBuy(item, T)].map((x) => x.buy.id);
    await saveOutfit('2026-12-21', 'One', [a!, b!]); await saveOutfit('2026-12-21', 'Two', [b!, c!]);
    expect((await db.outfits.toArray()).map((o) => o.name)).toEqual(['Two']);
  });
  it('keeps buys when a shop is deleted', async () => {
    const s = await shop('A'); const a = await addBuy(item, T); await setVisitStore(a.visit.id, s.id);
    await deleteStore(s.id);
    expect(await db.buys.count()).toBe(1);
    expect((await db.visits.get(a.visit.id))!.storeId).toBeNull();
  });
});

describe('backup', () => {
  it('round-trips everything', async () => {
    const s = await saveStore({ name: 'A', area: 'B', lat: 14.5, lng: 121, mapsUrl: '' });
    const a = await addBuy(item, T); await setVisitStore(a.visit.id, s.id);
    await saveSettings({ body: { ...(await getSettings()).body, height: 180 } });
    const x = await exportAll();
    await wipe();
    expect(await db.buys.count()).toBe(0);
    await importBackup(parseBackup(JSON.stringify(x)));
    expect({ ...(await exportAll()), exportedAt: '' }).toEqual({ ...x, exportedAt: '' });
    await importBackup(parseBackup(JSON.stringify(x)));
    expect(await db.buys.count()).toBe(1);
  });
  it('refuses other files and repairs damaged ones', () => {
    for (const t of ['', 'hi', 'null', '[]', '{}', '{"app":"ukay-scout","version":2}']) expect(() => parseBackup(t)).toThrow(/backup/);
    const b = parseBackup(JSON.stringify({ app: 'ukay-scout', version: 1, stores: [null, { id: 's', name: 'S', lat: 'x' }], brands: [{ id: 'q', name: 'Q' }],
      buys: [{ id: 'b', day: '2026-01-01', tier: 'WOW', paid: '9', low: 500, high: 1 }, { id: 'c', day: 'bad' }, 7], outfits: [{ id: 'o', day: '2026-01-01', buyIds: ['b', 'zz'] }] }));
    expect(b.stores).toHaveLength(1);
    expect(b.stores[0]!.lat).toBeNull();
    expect(b.buys).toMatchObject([{ tier: 'COMMON', paid: 0, low: 500, high: 500 }]);
    expect(b.visits).toHaveLength(1);
    expect(b.outfits).toEqual([]);
    expect(b.brands[0]!.editions).toHaveLength(1);
  });
});
