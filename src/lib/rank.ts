import { TIERS, type Brand, type Edition, type Tier } from './types';

export const tierRank = (t: Tier) => TIERS.indexOf(t);
export const isRare = (t: Tier) => t === 'MYTHIC' || t === 'RARE';

/** Rarity first, then the higher resale ceiling. */
export const byRarity = (a: { tier: Tier; high: number }, b: { tier: Tier; high: number }) =>
  tierRank(a.tier) - tierRank(b.tier) || b.high - a.high;

export interface RankedEdition { brand: Brand; edition: Edition }

export function rankEditions(brands: Brand[]): RankedEdition[] {
  return brands
    .flatMap((brand) => brand.editions.map((edition) => ({ brand, edition })))
    .sort((a, b) => byRarity(a.edition, b.edition) || a.brand.name.localeCompare(b.brand.name));
}
/** The edition you should assume until the tag proves something better. */
export const baseEdition = (b: Brand): Edition => [...b.editions].sort(byRarity)[b.editions.length - 1]!;
export const topEdition = (b: Brand): Edition => [...b.editions].sort(byRarity)[0]!;
export const rankBrands = (bs: Brand[]) =>
  [...bs].sort((a, b) => byRarity(topEdition(a), topEdition(b)) || a.name.localeCompare(b.name));
