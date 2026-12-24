import { describe, expect, it } from 'vitest';
import { ALL_BRANDS } from '../src/data/directory';
import { BRANDS } from '../src/data/brands';
import { YEARS } from '../src/data/years';
import { buildIndex, matchTag, norm, searchBrands } from '../src/lib/match';

describe('wider brand list', () => {
  const index = buildIndex(ALL_BRANDS);
  it('has unique ids and names, and never a price', () => {
    expect(new Set(ALL_BRANDS.map((b) => b.id)).size).toBe(ALL_BRANDS.length);
    const names = ALL_BRANDS.map((b) => norm(b.name)); expect(new Set(names).size).toBe(names.length);
    for (const b of ALL_BRANDS.filter((x) => x.listed)) { expect(b.wd).toMatch(/^Q\d+$/); expect(b.editions.every((e) => e.high === 0)).toBe(true); if (b.since) expect(b.since > 1500 && b.since < 2027).toBe(true); }
  });
  it('dates only editions that exist', () => { const all = new Set(BRANDS.flatMap((b) => b.editions.map((e) => `${b.name}|${e.name}`))); expect(Object.keys(YEARS).filter((k) => !all.has(k))).toEqual([]); });
  it('still finds each priced brand first', () => { const bad = BRANDS.filter((b) => b.name.length > 2 && matchTag(index, `${b.name}\nSIZE L\nMADE IN CHINA`)[0]?.brand.name !== b.name).map((b) => b.name); expect(bad).toEqual([]); }, 30000);
  it('does not read plain care labels as brands', () => { for (const t of ['100% COTTON\nMACHINE WASH COLD\nDO NOT BLEACH', 'SIZE\nMEDIUM\nMADE IN KOREA', 'HAND WASH ONLY\nDRY FLAT\nWARM IRON', '65% POLYESTER\n35% RAYON\nTUMBLE DRY LOW']) expect(matchTag(index, t).map((m) => m.brand.name)).toEqual([]); });
  it('puts the exact name first when typing', () => { for (const n of ['Nike', 'Lee', 'Gap', 'Vans', 'Bench']) expect(searchBrands(index, n)[0]!.name).toBe(n); });
});
