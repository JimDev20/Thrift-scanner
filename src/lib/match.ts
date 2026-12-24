import Fuse from 'fuse.js';
import type { Brand, Edition } from './types';
import { baseEdition, byRarity } from './rank';

export const norm = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[’'`.]/g, '').replace(/[^A-Z0-9]+/g, ' ').trim();

export interface Match { brand: Brand; score: number; edition: Edition; why: 'exact' | 'close' }
export interface TagFacts { size: string | null; madeIn: string | null; fabric: string | null }

interface Entry { key: string; tight: string; brand: Brand; main: boolean }
export interface Index { entries: Entry[]; fuse: Fuse<Entry>; brands: Fuse<Brand> }

export function buildIndex(brands: Brand[]): Index {
  const entries: Entry[] = [];
  for (const brand of brands) {
    const seen = new Set<string>();
    [brand.name, ...brand.aliases].forEach((n, i) => {
      const key = norm(n);
      if (key.length < 2 || seen.has(key)) return;
      seen.add(key);
      entries.push({ key, tight: key.replace(/ /g, ''), brand, main: i === 0 });
    });
  }
  return {
    entries,
    // The wider list is matched only by exact name, or its thousands of names would cause false hits.
    fuse: new Fuse(entries.filter((e) => !e.brand.listed), { keys: ['tight'], includeScore: true, threshold: 0.34, ignoreLocation: false, distance: 20, minMatchCharLength: 3 }),
    brands: new Fuse(brands, { keys: [{ name: 'name', weight: 3 }, { name: 'aliases', weight: 2 }, 'country', 'scene', 'editions.name'], includeScore: true, threshold: 0.35, ignoreLocation: true }),
  };
}

/** Edit distance, used to reject fuzzy hits that merely share letters. */
export function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}

const TAG_WORDS = /^(SIZE|SMALL|MEDIUM|LARGE|X?XL|COTTON|WOOL|SILK|LINEN|NYLON|POLYESTER|RAYON|LEATHER|DENIM|MADE|WASH|WARM|COLD|DRY|IRON|CLEAN|ONLY|MEN|MENS|WOMEN|WOMENS|KIDS|BOYS|GIRLS|ORIGINAL|CLASSIC|QUALITY|PREMIUM|VINTAGE|AUTHENTIC|SPORT|SPORTSWEAR|FASHION|STYLE|REGULAR|SLIM|RELAXED|FIT|NEW|USA|CHINA|JAPAN|ITALY|KOREA|MEXICO|ENGLAND|FRANCE|PHILIPPINES|JEANS|SHIRT|JACKET|COAT|SHOES|EXCLUSIVE|COLLECTION|UNION|STANDARD|HAND WASH|MACHINE WASH|DRY CLEAN|TRADE ?MARK)$/;
const has = (hay: string, needle: string) => ` ${hay} `.includes(` ${needle} `);

export function pickEdition(brand: Brand, text: string): Edition {
  const t = norm(text);
  const hit = brand.editions
    .filter((e) => e.keys?.some((k) => has(t, norm(k))))
    .sort(byRarity);
  return hit[0] ?? baseEdition(brand);
}

/** Finds brands in raw tag text, best first. */
export function matchTag(index: Index, raw: string): Match[] {
  const text = norm(raw);
  if (text.length < 2) return [];
  const best = new Map<string, Match>();
  const add = (brand: Brand, score: number, why: Match['why']) => {
    const old = best.get(brand.id);
    if (!old || old.score < score) best.set(brand.id, { brand, score, why, edition: pickEdition(brand, raw) });
  };

  const whole = new Set(raw.split(/\n/).map(norm));
  for (const e of index.entries) {
    if (e.brand.listed) {
      // Alone on its own line, or a long name of two words or more. Everyday tag words never count.
      if (e.key.length > 2 && !TAG_WORDS.test(e.key) && (whole.has(e.key) || (e.key.includes(' ') && e.key.length > 8 && has(text, e.key)))) add(e.brand, 0.86 + Math.min(e.tight.length, 20) / 400, 'exact');
      continue;
    }
    // Longer names are stronger evidence. Two-letter names only count when they are nearly all of the tag.
    if (e.key.length <= 2 && text.length > 8) continue;
    if (has(text, e.key)) add(e.brand, 0.9 + Math.min(e.tight.length, 20) / 200, 'exact');
  }

  const lines = raw.split(/\n/).map(norm).filter(Boolean);
  for (const line of lines) {
    const w = line.split(' ');
    for (let i = 0; i < w.length; i++) {
      for (let n = 1; n <= 4 && i + n <= w.length; n++) {
        const gram = w.slice(i, i + n).join('');
        if (gram.length < 4 || gram.length > 24) continue;
        for (const r of index.fuse.search(gram, { limit: 3 })) {
          const { tight, brand } = r.item;
          if (tight.length < 4) continue;
          const d = distance(gram, tight);
          const allowed = tight.length <= 4 ? 0 : tight.length <= 6 ? 1 : tight.length <= 10 ? 2 : 3;
          if (d > allowed) continue;
          add(brand, (1 - d / tight.length) * 0.88, d === 0 ? 'exact' : 'close');
        }
      }
    }
  }
  const out = [...best.values()].sort((a, b) => b.score - a.score || a.brand.name.localeCompare(b.brand.name));
  // "Lee Cooper" also contains "Lee": drop a shorter name that sits inside a longer hit.
  return out.filter((m) => !out.some((o) => o !== m && o.score > m.score && o.why === 'exact' && m.why === 'exact'
    && norm(o.brand.name).length > norm(m.brand.name).length && has(norm(o.brand.name), norm(m.brand.name)))).slice(0, 5);
}

export function readFacts(raw: string): TagFacts {
  const t = norm(raw);
  const made = t.match(/\b(?:MADE|MODE|FABRIQUE|HECHO|FATTO)\s+(?:IN|EN)\s+(?:THE\s+)?(U S A|USA|WEST GERMANY|EL SALVADOR|SRI LANKA|HONG KONG|GREAT BRITAIN|[A-Z]{4,12})/);
  const size = t.match(/\b(?:SIZE|TAILLE|TALLA)\s+(XXS|XS|S|M|L|XL|XXL|XXXL|[2-5]XL|\d{1,2})\b/)
    ?? t.match(/\bW\s?(\d{2}\s?L\s?\d{2})\b/)
    ?? t.match(/(?:^|\s)(XXS|XS|XL|XXL|XXXL|[2-5]XL|SMALL|MEDIUM|LARGE)(?:\s|$)/);
  const fab = raw.toUpperCase().match(/(\d{2,3})\s?%\s?(?:PURE\s|VIRGIN\s|ORGANIC\s)?(COTTON|WOOL|POLYESTER|NYLON|LINEN|SILK|LEATHER|CASHMERE|ACRYLIC|RAYON|VISCOSE|DOWN)/);
  const title = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  const country = made?.[1]?.replace(/^U S A$/, 'USA') ?? null;
  return {
    madeIn: country === null ? null : country === 'USA' ? 'USA' : title(country),
    size: size ? (/^\d{2}\s?L/.test(size[1]!) ? 'W' + size[1]!.replace(/\s/g, '').replace('L', ' L') : size[1]!) : null,
    fabric: fab && Number(fab[1]) <= 100 ? `${Number(fab[1])}% ${fab[2]!.toLowerCase()}` : null,
  };
}

export function searchBrands(index: Index, q: string): Brand[] {
  const n = norm(q);
  if (!n) return [];
  const starts = index.entries.filter((e) => e.key.startsWith(n) || e.tight.startsWith(n.replace(/ /g, ''))).sort((a, b) => Number(b.main) - Number(a.main)).map((e) => e.brand);
  const fuzzy = index.brands.search(q.trim().slice(0, 40), { limit: 30 }).map((r) => r.item);
  return [...new Set([...starts, ...fuzzy])];
}
