import raw from './directory.json';
import { BRANDS, slug } from './brands';
import { YEARS } from './years';
import type { Brand } from '../lib/types';

/*
 * The wider brand list, built from Wikidata (CC0) by scripts/directory.py. It gives names, countries and
 * founding years. It has no prices, so these brands say so instead of showing a made-up number.
 */
type Row = [string, string, number, string, number, string[]?];
const { years, brands } = raw as unknown as { years: Record<string, [number, string]>; brands: Row[] };

const listed = ([name, country, since, wd, shoe, aliases = []]: Row): Brand => ({
  id: `wd-${wd}`, name, country, scene: shoe ? 'Footwear' : 'Everyday', cats: [shoe ? 'footwear' : 'top'], aliases, legit: '', wd, listed: true, ...(since ? { since } : {}),
  editions: [{ id: `wd-${wd}--${slug('any')}`, name: 'Any edition', tier: 'COMMON', low: 0, high: 0, clue: 'Known brand. No rarity or price notes yet, so check recent sales.' }],
});
export const ALL_BRANDS: Brand[] = [
  ...BRANDS.map((b) => {
    const y = years[b.name];
    return { ...b, ...(y ? { since: y[0], wd: y[1] } : {}), editions: b.editions.map((e) => { const m = YEARS[`${b.name}|${e.name}`]; return m ? { ...e, years: m[0], src: m[1] } : e; }) };
  }),
  ...brands.map(listed),
];
