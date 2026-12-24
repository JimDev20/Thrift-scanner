import { TIERS, type Buy, type Outfit, type Store, type Tier, type Visit } from './types';
import { byRarity, isRare } from './rank';
import { dayDate } from './format';

/*
 * The single metrics engine. Every screen reads its numbers from here, so they always agree.
 * An outfit is: a set the user confirmed, or a dress, or one top paired with one bottom from the same day.
 * Jackets, shoes and accessories complete an outfit but do not create one.
 */
export interface Data { buys: Buy[]; visits: Visit[]; stores: Store[]; outfits: Outfit[] }
export interface OutfitView { id: string; name: string; buys: Buy[]; confirmed: boolean; rare: boolean }
export interface Session { visit: Visit; store: Store | null; buys: Buy[]; rare: number }
export interface DayView {
  day: string; buys: Buy[]; count: number; paid: number; low: number; high: number;
  rare: number; mythic: number; outfits: OutfitView[]; sessions: Session[];
}

const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((t, x) => t + f(x), 0);
export const rareCount = (b: Buy[]) => b.filter((x) => isRare(x.tier)).length;

export function outfitsFor(buys: Buy[], confirmed: Outfit[]): OutfitView[] {
  const byId = new Map(buys.map((b) => [b.id, b]));
  const used = new Set<string>();
  const out: OutfitView[] = [];
  const push = (id: string, name: string, items: Buy[], c: boolean) => {
    items.forEach((i) => used.add(i.id));
    out.push({ id, name, buys: items, confirmed: c, rare: items.some((i) => isRare(i.tier)) });
  };
  for (const o of [...confirmed].sort((a, b) => a.at - b.at)) {
    const items = o.buyIds.map((i) => byId.get(i)).filter((b): b is Buy => !!b && !used.has(b.id));
    if (items.length >= 2) push(o.id, o.name, items, true);
  }
  const free = (c: Buy['category']) => buys.filter((b) => b.category === c && !used.has(b.id)).sort(byRarity);
  const shoes = free('footwear'), outer = free('outer'), extra = free('accessory');
  const finish = (core: Buy[]) => [...core, outer.shift(), shoes.shift(), extra.shift()].filter((b): b is Buy => !!b);
  const tops = free('top'), bottoms = free('bottom');
  for (let i = 0; i < Math.min(tops.length, bottoms.length); i++)
    push(`auto-${tops[i]!.id}`, 'Top and bottom', finish([tops[i]!, bottoms[i]!]), false);
  for (const d of free('dress')) push(`auto-${d.id}`, 'Dress', finish([d]), false);
  return out;
}

export function dayView(d: Data, day: string): DayView {
  const buys = d.buys.filter((b) => b.day === day).sort((a, b) => byRarity(a, b) || b.at - a.at);
  const stores = new Map(d.stores.map((s) => [s.id, s]));
  return {
    day, buys, count: buys.length,
    paid: sum(buys, (b) => b.paid), low: sum(buys, (b) => b.low), high: sum(buys, (b) => b.high),
    rare: rareCount(buys), mythic: buys.filter((b) => b.tier === 'MYTHIC').length,
    outfits: outfitsFor(buys, d.outfits.filter((o) => o.day === day)),
    sessions: d.visits.filter((v) => v.day === day).sort((a, b) => a.start - b.start).map((visit) => {
      const mine = buys.filter((b) => b.visitId === visit.id);
      return { visit, store: visit.storeId ? stores.get(visit.storeId) ?? null : null, buys: mine, rare: rareCount(mine) };
    }),
  };
}

export interface StoreRow {
  store: Store; visits: number; buys: number; tiers: Record<Tier, number>;
  rare: number; outfits: number; rareOutfits: number; hitRate: number; paid: number; heat: 0 | 1 | 2 | 3;
}
/** Store x rarity, best shop first. Pending buys are left out: they have no shop yet. */
export function storeRows(d: Data): StoreRow[] {
  const visitStore = new Map(d.visits.map((v) => [v.id, v.storeId]));
  const rareOutfits = new Map<string, number>(), outfits = new Map<string, number>();
  for (const day of new Set(d.buys.map((b) => b.day))) {
    for (const o of outfitsFor(d.buys.filter((b) => b.day === day), d.outfits.filter((x) => x.day === day))) {
      const shops = new Set(o.buys.filter((b) => isRare(b.tier)).map((b) => visitStore.get(b.visitId)));
      for (const s of new Set(o.buys.map((b) => visitStore.get(b.visitId)))) if (s) outfits.set(s, (outfits.get(s) ?? 0) + 1);
      for (const s of shops) if (s) rareOutfits.set(s, (rareOutfits.get(s) ?? 0) + 1);
    }
  }
  const rows = d.stores.map((store) => {
    const buys = d.buys.filter((b) => visitStore.get(b.visitId) === store.id);
    const tiers = Object.fromEntries(TIERS.map((t) => [t, buys.filter((b) => b.tier === t).length])) as Record<Tier, number>;
    return {
      store, visits: d.visits.filter((v) => v.storeId === store.id).length, buys: buys.length, tiers,
      rare: rareCount(buys), outfits: outfits.get(store.id) ?? 0, rareOutfits: rareOutfits.get(store.id) ?? 0, hitRate: buys.length ? rareCount(buys) / buys.length : 0, paid: sum(buys, (b) => b.paid), heat: 0 as StoreRow['heat'],
    };
  }).sort((a, b) => b.rareOutfits - a.rareOutfits || b.rare - a.rare || b.buys - a.buys || a.store.name.localeCompare(b.store.name));
  const max = Math.max(0, ...rows.map((r) => r.rareOutfits));
  for (const r of rows) r.heat = !r.rareOutfits ? 0 : r.rareOutfits === max ? 3 : r.rareOutfits >= max / 2 ? 2 : 1;
  return rows;
}

export interface WeekdayRow {
  weekday: number; visits: number; buys: number; rare: number;
  perVisit: number; hitRate: number; score: number; signal: 'none' | 'early' | 'proven';
}
/** Sunday is 0. The score is half rare finds per visit (against the best day) and half hit rate. */
export function weekdayRows(d: Data, storeId?: string): WeekdayRow[] {
  const visits = storeId ? d.visits.filter((v) => v.storeId === storeId) : d.visits;
  const ids = new Set(visits.map((v) => v.id));
  const rows = Array.from({ length: 7 }, (_, weekday) => {
    const on = (day: string) => dayDate(day).getDay() === weekday;
    const v = visits.filter((x) => on(x.day)).length;
    const buys = d.buys.filter((b) => ids.has(b.visitId) && on(b.day));
    const rare = rareCount(buys);
    return {
      weekday, visits: v, buys: buys.length, rare, perVisit: v ? rare / v : 0, hitRate: buys.length ? rare / buys.length : 0,
      score: 0, signal: (v === 0 ? 'none' : v < 3 ? 'early' : 'proven') as WeekdayRow['signal'],
    };
  });
  const max = Math.max(...rows.map((r) => r.perVisit));
  for (const r of rows) r.score = max ? Math.round((r.perVisit / max) * 50 + r.hitRate * 50) : 0;
  return rows;
}
/** The day to recommend: a proven day beats an early signal. */
export const bestWeekday = (rows: WeekdayRow[]) =>
  [...rows].filter((r) => r.score > 0).sort((a, b) => Number(b.signal === 'proven') - Number(a.signal === 'proven') || b.score - a.score)[0] ?? null;

export interface Pending { visit: Visit; buys: Buy[] }
export const pendingVisits = (d: Data): Pending[] =>
  d.visits.filter((v) => !v.storeId).map((visit) => ({ visit, buys: d.buys.filter((b) => b.visitId === visit.id) }))
    .filter((p) => p.buys.length).sort((a, b) => b.visit.start - a.visit.start);
