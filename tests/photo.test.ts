import { describe, expect, it } from 'vitest';
import { hemNote, maskOf, place } from '../src/lib/cutout';
import { DEFAULT_BODY } from '../src/lib/db';
import { ALL_BRANDS } from '../src/data/directory';
import { BRANDS } from '../src/data/brands';
import { YEARS } from '../src/data/years';
import { buildIndex, matchTag, norm, searchBrands } from '../src/lib/match';

/** Draws a tee: 40 wide body, sleeves to 60, with a soft shadow in the floor. */
const tee = (floor: number, cloth: number, touch = false) => {
  const w = 100, h = 100, px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const on = y >= 20 && y < 80 && ((x >= 30 && x < 70) || (y < 40 && x >= (touch ? 0 : 20) && x < 80)), v = on ? cloth : floor + Math.round(x / 10);
    px.set([v, v, v, 255], (y * w + x) * 4);
  }
  return px;
};
describe('photo try-on', () => {
  it('cuts a piece from a plain floor, light or dark', () => {
    for (const [f, c] of [[200, 40], [30, 220]] as const) {
      const m = maskOf(tee(f, c), 100, 100);
      expect(m).toMatchObject({ clean: true, x: 20, y: 20, w: 60, h: 60 });
      expect(m.body).toBeCloseTo(40 / 60, 2); expect(m.bodyAt).toBeCloseTo(0.5, 1);
    }
  });
  it('copes with a sleeve touching the frame', () => expect(maskOf(tee(200, 40, true), 100, 100)).toMatchObject({ clean: true, x: 0, w: 80 }));
  it('keeps the whole photo when nothing stands out', () => expect(maskOf(tee(100, 104), 100, 100)).toMatchObject({ clean: false, w: 100, h: 100 }));
  it('sizes in true centimetres and follows the body', () => {
    const p = { body: 2 / 3, bodyAt: 0.5, waist: 1, waistAt: 0.5, w: 60, h: 60, across: 54, length: 70 }, b = DEFAULT_BODY.boy;
    const a = place(p, 'top', b);
    expect(a.h).toBe(70); expect(a.w * (2 / 3)).toBeCloseTo(54 * 2 * 0.356, 5); expect(a.x + a.w / 2).toBeCloseTo(60, 5);
    expect(place({ ...p, length: 0 }, 'top', b).h).toBeCloseTo(81, 5);
    expect(place({ ...p, across: 60 }, 'top', b).w).toBeGreaterThan(a.w);
    expect(hemNote('top', a.y + a.h, b)).toMatch(/hips/); expect(hemNote('top', a.y + a.h, { ...b, height: 205 })).not.toBe(hemNote('top', a.y + a.h, { ...b, height: 150 }));
    expect(hemNote('bottom', b.height + 5, b)).toMatch(/too long/);
  });
});
describe('wider brand list', () => {
  const index = buildIndex(ALL_BRANDS);
  it('has unique ids and names, and never a price', () => {
    expect(new Set(ALL_BRANDS.map((b) => b.id)).size).toBe(ALL_BRANDS.length);
    const names = ALL_BRANDS.map((b) => norm(b.name)); expect(new Set(names).size).toBe(names.length);
    for (const b of ALL_BRANDS.filter((x) => x.listed)) { expect(b.wd).toMatch(/^Q\d+$/); expect(b.editions.every((e) => e.high === 0)).toBe(true); if (b.since) expect(b.since > 1500 && b.since < 2027).toBe(true); }
  });
  it('dates only editions that exist', () => { const all = new Set(BRANDS.flatMap((b) => b.editions.map((e) => `${b.name}|${e.name}`))); expect(Object.keys(YEARS).filter((k) => !all.has(k))).toEqual([]); });
  it('still finds each priced brand first', () => { const bad = BRANDS.filter((b) => b.name.length > 2 && matchTag(index, `${b.name}\nSIZE L\nMADE IN CHINA`)[0]?.brand.name !== b.name).map((b) => b.name); expect(bad).toEqual([]); });
  it('does not read plain care labels as brands', () => { for (const t of ['100% COTTON\nMACHINE WASH COLD\nDO NOT BLEACH', 'SIZE\nMEDIUM\nMADE IN KOREA', 'HAND WASH ONLY\nDRY FLAT\nWARM IRON', '65% POLYESTER\n35% RAYON\nTUMBLE DRY LOW']) expect(matchTag(index, t).map((m) => m.brand.name)).toEqual([]); });
  it('puts the exact name first when typing', () => { for (const n of ['Nike', 'Lee', 'Gap', 'Vans', 'Bench']) expect(searchBrands(index, n)[0]!.name).toBe(n); });
});
