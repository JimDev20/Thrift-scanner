export const TIERS = ['MYTHIC', 'RARE', 'UNCOMMON', 'COMMON'] as const;
export type Tier = (typeof TIERS)[number];
export const TIER_LABEL: Record<Tier, string> = { MYTHIC: 'Mythic', RARE: 'Rare', UNCOMMON: 'Uncommon', COMMON: 'Common' };

export const CATEGORIES = ['top', 'outer', 'bottom', 'dress', 'footwear', 'accessory'] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABEL: Record<Category, string> = {
  top: 'Top', outer: 'Jacket', bottom: 'Bottom', dress: 'Dress', footwear: 'Shoes', accessory: 'Accessory',
};

export const SCENES = ['Workwear', 'Denim', 'Streetwear', 'Sportswear', 'Outdoor', 'Designer', 'Footwear', 'Classic', 'Everyday'] as const;
export type Scene = (typeof SCENES)[number];

export interface Edition {
  id: string; name: string; tier: Tier; low: number; high: number;
  /** What to look for on the tag. */
  clue: string;
  /** Words that, when read on the same tag, point to this edition. */
  keys?: string[];
}
export interface Brand {
  id: string; name: string; country: string; scene: Scene; cats: Category[];
  aliases: string[]; legit: string;
  /** Best edition first. Always at least one. */
  editions: Edition[];
  custom?: boolean;
}

export interface Store {
  id: string; name: string; area: string; lat: number | null; lng: number | null;
  mapsUrl: string; createdAt: number;
}
/** One stop at one shop. storeId null means "pending pin". */
export interface Visit { id: string; storeId: string | null; day: string; start: number; end: number; note: string }
export interface Buy {
  id: string; visitId: string; day: string; at: number;
  brandId: string | null; brandName: string; edition: string; tier: Tier; category: Category;
  paid: number; low: number; high: number; size: string; note: string;
}
export interface Outfit { id: string; day: string; name: string; buyIds: string[]; at: number }

export type BodyKind = 'boy' | 'girl';
export interface Body {
  kind: BodyKind; height: number; weight: number; chest: number; shoulder: number;
  waist: number; hips: number; inseam: number; foot: number;
}
export interface Settings {
  id: 'me'; onboarded: boolean; body: Body; theme: 'system' | 'light' | 'dark'; useLocation: boolean;
  /** The visit new buys join, until the user switches shops. */
  activeVisit: string | null;
}
