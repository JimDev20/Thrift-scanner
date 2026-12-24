import type { Body, BodyKind, Category, FitPref } from './types';

export const LIMITS: Record<Exclude<keyof Body, 'kind'>, { min: number; max: number; step: number; label: string; unit: string; how: string }> = {
  height: { min: 120, max: 215, step: 1, label: 'Height', unit: 'cm', how: 'Barefoot, back against a wall.' },
  weight: { min: 30, max: 180, step: 1, label: 'Weight', unit: 'kg', how: 'Used only to shape the avatar.' },
  chest: { min: 60, max: 150, step: 1, label: 'Chest', unit: 'cm', how: 'Around the fullest part, tape level.' },
  shoulder: { min: 28, max: 64, step: 1, label: 'Shoulder', unit: 'cm', how: 'Bone to bone across the back.' },
  waist: { min: 50, max: 150, step: 1, label: 'Waist', unit: 'cm', how: 'Where your trousers sit.' },
  hips: { min: 60, max: 160, step: 1, label: 'Hips', unit: 'cm', how: 'Around the widest part.' },
  inseam: { min: 50, max: 100, step: 1, label: 'Inseam', unit: 'cm', how: 'Crotch to ankle bone.' },
  foot: { min: 19, max: 33, step: 0.5, label: 'Foot length', unit: 'cm', how: 'Heel to longest toe, standing.' },
};
export type BodyKey = keyof typeof LIMITS;

export function cleanBody(v: unknown, fallback: Body): Body {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const out: Body = { ...fallback, kind: o.kind === 'girl' || o.kind === 'boy' ? (o.kind as BodyKind) : fallback.kind };
  for (const k of Object.keys(LIMITS) as BodyKey[]) {
    const x = o[k];
    if (typeof x === 'number' && Number.isFinite(x)) out[k] = Math.min(LIMITS[k].max, Math.max(LIMITS[k].min, x));
  }
  return out;
}

const half = (n: number) => Math.round(n * 2) / 2;
/** Common sneaker chart (27 cm is US men's 9). Brands differ by about half a size. */
export function shoeSizes(foot: number) {
  const men = half(foot - 18);
  return { cm: half(foot), usMen: men, usWomen: men + 1.5, uk: men - 1, eu: half((foot + 1.5) * 1.5) };
}

export type FitName = 'Too small' | 'Slim' | 'Tailored' | 'Boxy' | 'Oversized' | 'Too big';
export interface FitResult { name: FitName; ease: number; advice: string }

const grade = (ease: number, cuts: [number, number, number, number], unit: string): FitResult => {
  const [a, b, c, d] = cuts;
  const e = Math.round(ease * 10) / 10;
  if (ease < 0) return { name: 'Too small', ease: e, advice: `Short by ${Math.abs(e)} cm around the ${unit}. Skip it unless it stretches.` };
  if (ease < a) return { name: 'Slim', ease: e, advice: `Close to the ${unit}. Good for stretch or a single layer.` };
  if (ease < b) return { name: 'Tailored', ease: e, advice: 'Clean everyday fit with room to move.' };
  if (ease < c) return { name: 'Boxy', ease: e, advice: 'Relaxed and square. Works over a tee.' };
  if (ease < d) return { name: 'Oversized', ease: e, advice: 'Deliberately big. Pair it with a slimmer half.' };
  return { name: 'Too big', ease: e, advice: 'Wider than a usual oversized fit. Plan on tailoring.' };
};
/** pit = armpit to armpit laid flat, in cm. Jackets need more room for layers. */
export const topFit = (body: Body, pit: number, outer = false) =>
  grade(pit * 2 - body.chest, outer ? [10, 18, 28, 48] : [7, 14, 24, 44], 'chest');
/** waistFlat = waistband laid flat, in cm. */
export const bottomFit = (body: Body, waistFlat: number) => grade(waistFlat * 2 - body.waist, [2, 5, 9, 16], 'waist');
export function lengthNote(body: Body, inseam: number): string {
  const d = Math.round(inseam - body.inseam);
  if (d < -6) return `Cropped, ${-d} cm above the ankle.`;
  if (d < -1) return 'Ankle length.';
  if (d <= 3) return 'Full length with a light break.';
  return `${d} cm long. Cuff or hem it.`;
}
export function shoeFit(body: Body, insole: number): FitResult {
  const e = Math.round((insole - body.foot) * 10) / 10;
  if (e < 0) return { name: 'Too small', ease: e, advice: 'Shorter than your foot. Leather stretches in width, not length.' };
  if (e < 0.6) return { name: 'Slim', ease: e, advice: 'Snug. Fine for loafers and thin socks.' };
  if (e <= 1.5) return { name: 'Tailored', ease: e, advice: 'Right for sneakers and boots with normal socks.' };
  if (e <= 2.2) return { name: 'Boxy', ease: e, advice: 'Roomy. Add an insole or thick socks.' };
  return { name: 'Too big', ease: e, advice: 'Your heel will slip.' };
}

/** How a verdict sits against the user's preferred fit. */
export const WANTED: Record<FitPref, FitName[]> = { slim: ['Slim', 'Tailored'], regular: ['Tailored', 'Boxy'], oversized: ['Boxy', 'Oversized'] };
export const feetInches = (cm: number) => { const t = Math.round(cm / 2.54); return `${Math.floor(t / 12)} ft ${t % 12} in`; };
export const inches = (cm: number) => `${Math.round((cm / 2.54) * 2) / 2} in`;
export const pounds = (kg: number) => `${Math.round(kg * 2.20462)} lb`;

export const SEASONS = ['Hot and dry', 'Rainy', 'Cool amihan', 'Cold trip'] as const;
export type Season = (typeof SEASONS)[number];
export const SEASON_NOTE: Record<Season, string> = {
  'Hot and dry': 'March to May. Light cotton and linen, open collars.',
  Rainy: 'June to November. Quick-dry layers, darker shoes.',
  'Cool amihan': 'December to February. One light layer for evenings.',
  'Cold trip': 'Baguio nights or travel. Wool, down and boots.',
};
export function seasonNow(d = new Date()): Season {
  const m = d.getMonth();
  return m >= 2 && m <= 4 ? 'Hot and dry' : m >= 5 && m <= 10 ? 'Rainy' : 'Cool amihan';
}

export type TopShape = 'tee' | 'shirt' | 'polo' | 'sweat' | 'tank';
export type BottomShape = 'jeans' | 'wide' | 'shorts' | 'skirt';
export type ShoeShape = 'sneaker' | 'boot' | 'loafer' | 'sandal';
export type Extra = 'cap' | 'beanie' | 'tote' | 'belt' | 'scarf';
export interface Piece { name: string; color: string }
export interface Look {
  id: string; name: string; season: Season; kinds: BodyKind[]; why: string;
  top: Piece & { shape: TopShape }; bottom: Piece & { shape: BottomShape };
  outer?: Piece; shoes: Piece & { shape: ShoeShape }; extras: (Piece & { shape: Extra })[];
}
const both: BodyKind[] = ['boy', 'girl'];
export const LOOKS: Look[] = [
  { id: 'camp', name: 'Camp collar and shorts', season: 'Hot and dry', kinds: both, why: 'An open collar and loose legs let air through.',
    top: { shape: 'shirt', name: 'Printed camp-collar shirt', color: '#3f8f87' }, bottom: { shape: 'shorts', name: 'Pleated chino shorts', color: '#cdbb94' },
    shoes: { shape: 'loafer', name: 'Leather loafers', color: '#5a3524' }, extras: [{ shape: 'tote', name: 'Canvas tote', color: '#e8e0cc' }] },
  { id: 'band', name: 'Band tee and washed denim', season: 'Hot and dry', kinds: both, why: 'A faded single-stitch tee is thin enough for the heat.',
    top: { shape: 'tee', name: 'Faded band tee', color: '#3a3b40' }, bottom: { shape: 'jeans', name: 'Light-wash 501', color: '#8fb0cf' },
    shoes: { shape: 'sneaker', name: 'Black canvas sneakers', color: '#22242a' }, extras: [{ shape: 'cap', name: 'Washed cap', color: '#7a2f2c' }] },
  { id: 'tank-skirt', name: 'Tank and denim skirt', season: 'Hot and dry', kinds: ['girl'], why: 'Light on top, with sturdy denim below.',
    top: { shape: 'tank', name: 'Ribbed tank', color: '#f0ece2' }, bottom: { shape: 'skirt', name: 'Denim midi skirt', color: '#4f739c' },
    shoes: { shape: 'sandal', name: 'Cork sandals', color: '#6e4a30' }, extras: [{ shape: 'belt', name: 'Brown leather belt', color: '#5a3524' }, { shape: 'tote', name: 'Woven bag', color: '#c69c5d' }] },
  { id: 'shell', name: 'Shell and dark denim', season: 'Rainy', kinds: both, why: 'The shell sheds rain and dark denim hides splashes.',
    top: { shape: 'tee', name: 'White heavyweight tee', color: '#eeeeea' }, bottom: { shape: 'jeans', name: 'Dark indigo jeans', color: '#27395f' },
    outer: { name: 'Light rain shell', color: '#d8a22b' }, shoes: { shape: 'boot', name: 'Waterproof boots', color: '#7d5735' }, extras: [{ shape: 'cap', name: 'Nylon cap', color: '#28303c' }] },
  { id: 'track', name: 'Track top and wide pants', season: 'Rainy', kinds: both, why: 'Nylon and polyester dry fast after a downpour.',
    top: { shape: 'tee', name: 'Sports tee', color: '#dfe3e8' }, bottom: { shape: 'wide', name: 'Wide work pants', color: '#33373f' },
    outer: { name: 'Vintage track jacket', color: '#1f5a8e' }, shoes: { shape: 'sneaker', name: 'Grey runners', color: '#9ba2ab' }, extras: [] },
  { id: 'polo', name: 'Polo and pleats', season: 'Rainy', kinds: both, why: 'Tidy enough for work, with no long hems to get wet.',
    top: { shape: 'polo', name: 'Piqué polo', color: '#1f5b45' }, bottom: { shape: 'wide', name: 'Cropped pleated trousers', color: '#8c8576' },
    shoes: { shape: 'loafer', name: 'Rubber-sole loafers', color: '#24201f' }, extras: [{ shape: 'belt', name: 'Black belt', color: '#1f1d1d' }] },
  { id: 'wind', name: 'Windbreaker and double-knees', season: 'Cool amihan', kinds: both, why: 'A light shell blocks the breeze and duck canvas lasts for years.',
    top: { shape: 'tee', name: 'White boxy tee', color: '#ddd5c6' }, bottom: { shape: 'jeans', name: 'Duck double-knee work pants', color: '#8f7c60' },
    outer: { name: 'Vintage windbreaker', color: '#aa9e90' }, shoes: { shape: 'boot', name: 'Moc-toe leather boots', color: '#97502f' }, extras: [{ shape: 'tote', name: 'Thrifted messenger bag', color: '#85704f' }] },
  { id: 'chore', name: 'Chore coat and white tee', season: 'Cool amihan', kinds: both, why: 'One cotton layer is enough for a breezy evening.',
    top: { shape: 'tee', name: 'White tee', color: '#f1efe9' }, bottom: { shape: 'jeans', name: 'Selvedge denim', color: '#2f4470' },
    outer: { name: 'Duck chore coat', color: '#a8743d' }, shoes: { shape: 'boot', name: 'Moc-toe boots', color: '#8a4b26' }, extras: [{ shape: 'beanie', name: 'Knit beanie', color: '#2c3440' }] },
  { id: 'weave', name: 'Heavy sweatshirt and wide denim', season: 'Cool amihan', kinds: both, why: 'Heavy fleece holds a boxy shape over wide legs.',
    top: { shape: 'sweat', name: 'Reverse-weave sweatshirt', color: '#a9afb6' }, bottom: { shape: 'wide', name: 'Baggy mid-wash jeans', color: '#5c81ab' },
    shoes: { shape: 'sneaker', name: 'White leather sneakers', color: '#f2f2ef' }, extras: [{ shape: 'cap', name: 'Team cap', color: '#233a6b' }] },
  { id: 'flannel', name: 'Flannel over a skirt', season: 'Cool amihan', kinds: ['girl'], why: 'An open flannel works as a light jacket.',
    top: { shape: 'tee', name: 'Fitted tee', color: '#ece7da' }, bottom: { shape: 'skirt', name: 'Pleated wool skirt', color: '#4b4f58' },
    outer: { name: 'Wool flannel shirt', color: '#a13a31' }, shoes: { shape: 'boot', name: '8-eye boots', color: '#1f1d1f' }, extras: [{ shape: 'tote', name: 'Leather shoulder bag', color: '#5b3526' }] },
  { id: 'puffer', name: 'Down jacket and cords', season: 'Cold trip', kinds: both, why: 'Down traps heat; corduroy blocks wind better than thin denim.',
    top: { shape: 'sweat', name: 'Wool crewneck', color: '#dcd5c5' }, bottom: { shape: 'jeans', name: 'Corduroy trousers', color: '#6d4f35' },
    outer: { name: 'Down puffer', color: '#23262d' }, shoes: { shape: 'boot', name: 'Leather hikers', color: '#7a4e2c' }, extras: [{ shape: 'beanie', name: 'Wool beanie', color: '#b13a2e' }] },
  { id: 'overcoat', name: 'Wool coat and denim', season: 'Cold trip', kinds: both, why: 'A long wool layer over simple basics.',
    top: { shape: 'sweat', name: 'Fine knit jumper', color: '#31425f' }, bottom: { shape: 'jeans', name: 'Black jeans', color: '#25262a' },
    outer: { name: 'Camel wool coat', color: '#b98a52' }, shoes: { shape: 'boot', name: 'Chelsea boots', color: '#2b211d' }, extras: [{ shape: 'scarf', name: 'Checked scarf', color: '#8d2f35' }] },
];
export const looksFor = (kind: BodyKind, season: Season) => LOOKS.filter((l) => l.season === season && l.kinds.includes(kind));
export const LOOK_SLOTS: { key: 'outer' | 'top' | 'bottom' | 'shoes'; cat: Category; label: string }[] = [
  { key: 'outer', cat: 'outer', label: 'Jacket' }, { key: 'top', cat: 'top', label: 'Top' },
  { key: 'bottom', cat: 'bottom', label: 'Bottom' }, { key: 'shoes', cat: 'footwear', label: 'Shoes' },
];

/** How a piece without a photo is drawn: its shape and a usual colour, judged from its name. */
export function drawPiece(cat: Category, text: string): { slot: 'top' | 'outer' | 'bottom' | 'shoes' | 'extra'; shape: string; color: string; name: string } {
  const t = text.toLowerCase(), has = (r: RegExp) => r.test(t), name = text;
  if (cat === 'outer') return { slot: 'outer', shape: '', name, color: has(/denim|trucker/) ? '#3f5f8c' : has(/duck|carhartt|detroit|chore|canvas/) ? '#a8743d' : has(/leather|perfecto|moto/) ? '#2a2527' : has(/puffer|nuptse|down/) ? '#23262d' : has(/wax|barbour|bedale|m-65|ma-1/) ? '#5b5f45' : has(/coat|trench/) ? '#b98a52' : '#aa9e90' };
  if (cat === 'bottom') return { slot: 'bottom', shape: has(/skirt/) ? 'skirt' : has(/short/) ? 'shorts' : has(/wide|baggy|cargo/) ? 'wide' : 'jeans', name, color: has(/jean|denim|501|505|517|levi|wrangler|lee\b|selvedge/) ? '#2f4470' : has(/black/) ? '#25262a' : '#8f7c60' };
  if (cat === 'footwear') return { slot: 'shoes', shape: has(/boot|1460|red wing|timberland/) ? 'boot' : has(/loafer|1461|oxford/) ? 'loafer' : has(/sandal|birkenstock/) ? 'sandal' : 'sneaker', name, color: has(/martens|1460|1461/) ? '#1f1d1f' : has(/boot|loafer|red wing/) ? '#97502f' : has(/chuck|converse|vans/) ? '#22242a' : '#dfe0de' };
  if (cat === 'accessory') return { slot: 'extra', shape: has(/beanie/) ? 'beanie' : has(/cap\b|hat/) ? 'cap' : has(/belt/) ? 'belt' : has(/scarf/) ? 'scarf' : 'tote', name: `${text} bag`, color: '#85704f' };
  return { slot: 'top', shape: has(/weave|sweat|hood|knit|fleece|crewneck|jumper/) ? 'sweat' : has(/polo/) ? 'polo' : has(/flannel|shirt(?!.*tee)/) && !has(/t-shirt/) ? 'shirt' : has(/tank/) ? 'tank' : 'tee', name, color: has(/reverse weave/) ? '#a9afb6' : has(/flannel/) ? '#a13a31' : has(/polo/) ? '#1f5b45' : '#ddd5c6' };
}
