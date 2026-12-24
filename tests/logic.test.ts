import { describe, expect, it } from 'vitest';
import { BRANDS } from '../src/data/brands';
import { buildIndex, matchTag, readFacts, searchBrands } from '../src/lib/match';
import { rankBrands, rankEditions, tierRank } from '../src/lib/rank';
import { parsePin, project, resolveStore } from '../src/lib/stores';
import { bestWeekday, dayView, outfitsFor, pendingVisits, storeRows, weekdayRows, type Data } from '../src/lib/metrics';
import { bottomFit, cleanBody, fitOf, shoeFit, shoeSizes, topFit, WANTED, wantedRange } from '../src/lib/fit';
import { dayKey, dayLabel, num, peso, shiftDay } from '../src/lib/format';
import { DEFAULT_BODY } from '../src/lib/db';
import type { Buy, Category, Store, Tier, Visit } from '../src/lib/types';

const ix = buildIndex(BRANDS);
const top = (t: string) => matchTag(ix, t)[0];

describe('brand data', () => {
  it('has unique ids and sane editions', () => {
    expect(BRANDS.length).toBeGreaterThan(120);
    expect(new Set(BRANDS.map((b) => b.id)).size).toBe(BRANDS.length);
    const eds = BRANDS.flatMap((b) => b.editions);
    expect(new Set(eds.map((e) => e.id)).size).toBe(eds.length);
    for (const b of BRANDS) {
      expect(b.cats.length && b.cats.every(Boolean), b.name).toBeTruthy();
      for (const e of b.editions) { expect(e.low, e.id).toBeGreaterThan(0); expect(e.high, e.id).toBeGreaterThan(e.low); expect(e.clue).toBeTruthy(); }
    }
  });
  it('ranks mythic first, then by price ceiling', () => {
    const r = rankEditions(BRANDS);
    expect(r[0]!.edition.tier).toBe('MYTHIC');
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1]!.edition, b = r[i]!.edition;
      expect(tierRank(a.tier) < tierRank(b.tier) || (a.tier === b.tier && a.high >= b.high)).toBe(true);
    }
    expect(rankBrands(BRANDS)[0]!.editions.some((e) => e.tier === 'MYTHIC')).toBe(true);
  });
});

describe('tag matching', () => {
  it('finds every brand from its own printed name', () => {
    const miss = BRANDS.filter((b) => top(`${b.name}\nMADE IN CHINA\nSIZE M`)?.brand.id !== b.id && b.id !== 'gu').map((b) => b.name);
    expect(miss).toEqual([]);
  });
  it.each([
    ['LEVI STRAUSS & CO', 'levi-s'], ['Carhart\nWIP', 'carhartt'], ['THE NORTH FACF', 'the-north-face'], ['PATAGONlA', 'patagonia'],
    ['CHAMPI0N\nREVERSE WEAVE', 'champion'], ['Lee Cooper', 'lee-cooper'], ['polo\nby Ralph Lauren', 'polo-ralph-lauren'],
    ['ST0NE ISLAND', 'stone-island'], ['TOMMY HILFlGER', 'tommy-hilfiger'], ['Dr. Martens AirWair', 'dr-martens'], ['COMME des GARCONS', 'comme-des-garcons'],
  ])('reads %j', (t, id) => expect(top(t)?.brand.id).toBe(id));
  it.each(['', ' ', '\n\n', '100% COTTON\nMADE IN CHINA\nMACHINE WASH COLD', 'TUMBLE DRY LOW', 'RN 54023 CA 12345', '|| ~ -- .', 'DO NOT BLEACH IRON LOW', 'SIZE X-LARGE', '60% COTTON 40% POLYESTER WASH WARM INSIDE OUT'])(
    'finds nothing in %j', (t) => expect(matchTag(ix, t).filter((m) => m.brand.id !== 'x-large')).toEqual([]));
  it('upgrades the edition from words on the tag', () => {
    expect(top('CHAMPION REVERSE WEAVE')!.edition.tier).toBe('RARE');
    expect(top('CARHARTT\nMADE IN U.S.A.')!.edition.tier).toBe('RARE');
    expect(top('ADIDAS MADE IN WEST GERMANY')!.edition.tier).toBe('MYTHIC');
    expect(top('CARHARTT')!.edition.tier).toBe('COMMON');
  });
  it('reads care label facts', () => {
    expect(readFacts('SIZE L\n100% COTTON\nMADE IN U.S.A.')).toEqual({ size: 'L', fabric: '100% cotton', madeIn: 'USA' });
    expect(readFacts('W32 L34 made in Japan')).toMatchObject({ size: 'W32 L34', madeIn: 'Japan' });
    expect(readFacts('hello')).toEqual({ size: null, fabric: null, madeIn: null });
  });
  it('searches by typing', () => {
    expect(searchBrands(ix, 'lev')[0]!.id).toBe('levi-s');
    expect(searchBrands(ix, 'bape')[0]!.id).toBe('a-bathing-ape');
    expect(searchBrands(ix, 'stussy')[0]!.id).toBe('stussy');
    expect(searchBrands(ix, 'arc')[0]!.id).toBe('arc-teryx');
    expect(searchBrands(ix, '   ')).toEqual([]);
    expect(searchBrands(ix, '((([[')).toBeInstanceOf(Array);
  });
});

const store = (id: string, lat: number | null, lng: number | null = 121): Store => ({ id, name: id, area: '', lat, lng: lat === null ? null : lng, mapsUrl: '', createdAt: 0 });
const M = 1 / 111195; // one metre of latitude
describe('shop resolver', () => {
  const a = store('a', 14.6), b = store('b', 14.6 + 10 * M), c = store('c', 14.6 + 50 * M), far = store('far', 14.7), none = store('none', null);
  const fix = (accuracy = 10) => ({ lat: 14.6, lng: 121, accuracy });
  it('matches a clear winner', () => expect(resolveStore([far, c, a], fix())).toMatchObject({ kind: 'matched', store: { id: 'a' } }));
  it('asks on a tie within 15 m', () => expect(resolveStore([a, b], fix())).toMatchObject({ kind: 'ask', reason: 'tie' }));
  it('accepts 60 m accuracy but not worse', () => {
    expect(resolveStore([a], fix(60)).kind).toBe('matched');
    expect(resolveStore([a], fix(61))).toMatchObject({ reason: 'weak-signal' });
    expect(resolveStore([a], fix(NaN))).toMatchObject({ reason: 'weak-signal' });
  });
  it('asks when far, offline or unpinned', () => {
    expect(resolveStore([far], fix())).toMatchObject({ reason: 'none-near' });
    expect(resolveStore([none], fix())).toMatchObject({ reason: 'none-near' });
    expect(resolveStore([a, none], null, ['none'])).toMatchObject({ reason: 'no-fix', candidates: [{ store: { id: 'none' } }, { store: { id: 'a' } }] });
    expect(resolveStore([], null).kind).toBe('ask');
  });
  it('reads Google Maps pins', () => {
    const p = { lat: 14.5995, lng: 120.9842 };
    for (const s of ['14.5995, 120.9842', '(14.5995,120.9842)', '14.5995 120.9842', 'https://www.google.com/maps/@14.5995,120.9842,17z', 'https://www.google.com/maps?q=14.5995,120.9842',
      'https://www.google.com/maps/search/?api=1&query=14.5995%2C120.9842', 'https://www.google.com/maps/place/X/@14.1,120.1,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d14.5995!4d120.9842'])
      expect(parsePin(s), s).toEqual(p);
    for (const s of ['', 'hello', 'https://maps.app.goo.gl/abc', '95, 120', '14.5', '0,0', '%E0%A4%A']) expect(parsePin(s), s).toBeNull();
  });
  it('projects pins to metres', () => {
    expect(project([none])).toEqual([]);
    const [p, q] = project([a, c]);
    expect(Math.abs(p!.y - q!.y)).toBeCloseTo(50, 0);
  });
});

let n = 0;
const buy = (day: string, visitId: string, category: Category, tier: Tier = 'COMMON', x: Partial<Buy> = {}): Buy =>
  ({ id: `b${++n}`, visitId, day, at: n, brandId: null, brandName: 'X', edition: '', tier, category, paid: 100, low: 200, high: 400, size: '', note: '', ...x });
const visit = (id: string, storeId: string | null, day: string): Visit => ({ id, storeId, day, start: 1, end: 2, note: '' });

describe('metrics', () => {
  it('counts outfits without using a piece twice', () => {
    const d = '2026-12-21';
    expect(outfitsFor([], [])).toEqual([]);
    expect(outfitsFor([buy(d, 'v', 'top'), buy(d, 'v', 'top')], [])).toHaveLength(0);
    const list = [buy(d, 'v', 'top'), buy(d, 'v', 'top', 'RARE'), buy(d, 'v', 'bottom'), buy(d, 'v', 'footwear'), buy(d, 'v', 'dress')];
    const o = outfitsFor(list, []);
    expect(o).toHaveLength(2);
    expect(o[0]!.rare).toBe(true);
    const ids = o.flatMap((x) => x.buys.map((b) => b.id));
    expect(new Set(ids).size).toBe(ids.length);
    const c = outfitsFor(list, [{ id: 'o', day: d, name: 'Set', at: 1, buyIds: [list[1]!.id, list[3]!.id, 'gone'] }]);
    expect(c.map((x) => x.confirmed)).toEqual([true, false, false]);
  });
  const mon = '2026-12-21', tue = '2026-12-22';
  const data: Data = {
    stores: [store('s1', 1), store('s2', 2)], outfits: [],
    visits: [visit('v1', 's1', mon), visit('v2', 's2', mon), visit('v3', null, tue), visit('v4', 's1', '2026-12-14'), visit('v5', 's1', '2026-12-07')],
    buys: [buy(mon, 'v1', 'top', 'MYTHIC'), buy(mon, 'v2', 'bottom'), buy(tue, 'v3', 'top', 'RARE'), buy('2026-12-14', 'v4', 'top', 'RARE')],
  };
  it('keeps every view in agreement', () => {
    const v = dayView(data, mon);
    expect(v).toMatchObject({ count: 2, paid: 200, low: 400, high: 800, rare: 1, mythic: 1 });
    expect(v.sessions.reduce((t, s) => t + s.buys.length, 0)).toBe(v.count);
    const rows = storeRows(data);
    expect(rows[0]!.store.id).toBe('s1');
    expect(rows[0]).toMatchObject({ rareOutfits: 1, rare: 2, heat: 3, visits: 3 });
    expect(rows[1]).toMatchObject({ rareOutfits: 0, heat: 0 });
    const pend = pendingVisits(data);
    expect(rows.reduce((t, r) => t + r.buys, 0) + pend.reduce((t, p) => t + p.buys.length, 0)).toBe(data.buys.length);
    expect(weekdayRows(data).reduce((t, r) => t + r.buys, 0)).toBe(data.buys.length);
  });
  it('labels weekday signals by sample size', () => {
    const w = weekdayRows(data);
    expect(w[1]).toMatchObject({ visits: 4, rare: 2, buys: 3, signal: 'proven' });
    expect(w[2]).toMatchObject({ visits: 1, signal: 'early' });
    expect(w[0]).toMatchObject({ signal: 'none', score: 0 });
    expect(bestWeekday(w)!.weekday).toBe(1);
    expect(bestWeekday(weekdayRows({ stores: [], visits: [], buys: [], outfits: [] }))).toBeNull();
    expect(w.every((r) => r.score >= 0 && r.score <= 100)).toBe(true);
  });
});

describe('fit', () => {
  const b = DEFAULT_BODY.boy;
  it('grades ease', () => {
    expect(topFit(b, 40).name).toBe('Too small');
    expect([48, 51, 55, 62, 80].map((p) => topFit(b, p).name)).toEqual(['Slim', 'Tailored', 'Boxy', 'Oversized', 'Too big']);
    expect(bottomFit(b, 41).name).toBe('Tailored');
    expect(shoeFit(b, 27).name).toBe('Tailored');
  });
  it('converts shoes', () => expect(shoeSizes(27)).toEqual({ cm: 27, usMen: 9, usWomen: 10.5, uk: 8, eu: 43 }));
  it('cleans bad measurements', () => {
    expect(cleanBody({ kind: 'x', height: 9999, chest: 'no', waist: NaN }, b)).toMatchObject({ kind: 'boy', height: 215, chest: 92, waist: 80 });
    expect(cleanBody(null, b)).toEqual(b);
  });
  it('the range to look for always gives the wanted fit, and just outside it does not', () => {
    for (const body of [b, DEFAULT_BODY.girl, { ...b, chest: 131, waist: 117 }, { ...b, chest: 60, waist: 50 }]) for (const k of ['top', 'outer', 'dress', 'bottom'] as const) for (const pref of ['slim', 'regular', 'oversized'] as const) {
      const [lo, hi] = wantedRange(body, k, pref), good = (n: number) => WANTED[pref].includes(fitOf(body, k, n).name);
      for (let n = lo; n <= hi; n += 0.5) expect(good(n), `${k} ${pref} ${n}`).toBe(true);
      expect(good(lo - 1)).toBe(false); expect(good(hi + 1)).toBe(false);
    }
    const [lo, hi] = wantedRange(b, 'shoes', 'regular'); expect(fitOf(b, 'shoes', lo).name).not.toMatch(/Too/); expect(fitOf(b, 'shoes', hi).name).toBe('Tailored');
  });
});

describe('format', () => {
  it('uses local days', () => {
    expect(dayKey(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
    expect(dayLabel('2026-12-24', '2026-12-24')).toBe('Today');
  });
  it('reads money', () => {
    expect(num('₱1,250')).toBe(1250); expect(num('')).toBeNull(); expect(num('abc')).toBeNull(); expect(num('.5')).toBe(0.5); expect(num('-5')).toBeNull(); expect(num('.')).toBeNull();
    expect(peso(-1250)).toBe('−₱1,250');
  });
});
