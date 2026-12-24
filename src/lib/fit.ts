import type { Body, BodyKind, FitPref } from './types';

export const LIMITS: Record<Exclude<keyof Body, 'kind'>, { min: number; max: number; step: number; label: string; unit: string; how: string }> = {
  height: { min: 120, max: 215, step: 1, label: 'Height', unit: 'cm', how: 'Barefoot, back against a wall.' },
  weight: { min: 30, max: 180, step: 1, label: 'Weight', unit: 'kg', how: 'No longer used.' },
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

const grade = (ease: number, cuts: Cuts, unit: string): FitResult => {
  const [a, b, c, d] = cuts;
  const e = Math.round(ease * 10) / 10;
  if (ease < 0) return { name: 'Too small', ease: e, advice: `Short by ${Math.abs(e)} cm around the ${unit}. Skip it unless it stretches.` };
  if (ease < a) return { name: 'Slim', ease: e, advice: `Close to the ${unit}. Good for stretch or a single layer.` };
  if (ease < b) return { name: 'Tailored', ease: e, advice: 'Clean everyday fit with room to move.' };
  if (ease < c) return { name: 'Boxy', ease: e, advice: 'Relaxed and square. Works over a tee.' };
  if (ease < d) return { name: 'Oversized', ease: e, advice: 'Deliberately big. Pair it with a slimmer half.' };
  return { name: 'Too big', ease: e, advice: 'Wider than a usual oversized fit. Plan on tailoring.' };
};
type Cuts = [number, number, number, number];
const CUTS: Record<'top' | 'outer' | 'bottom', Cuts> = { top: [7, 14, 24, 44], outer: [10, 18, 28, 48], bottom: [2, 5, 9, 16] };
/** pit = armpit to armpit laid flat, in cm. Jackets need more room for layers. */
export const topFit = (body: Body, pit: number, outer = false) => grade(pit * 2 - body.chest, CUTS[outer ? 'outer' : 'top'], 'chest');
/** waistFlat = waistband laid flat, in cm. */
export const bottomFit = (body: Body, waistFlat: number) => grade(waistFlat * 2 - body.waist, CUTS.bottom, 'waist');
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
export const inches = (cm: number) => `${Math.round((cm / 2.54) * 2) / 2} in`;

export const FIT_KINDS = ['top', 'outer', 'dress', 'bottom', 'shoes'] as const;
export type FitKind = (typeof FIT_KINDS)[number];
export const fitOf = (body: Body, kind: FitKind, cm: number): FitResult => (kind === 'bottom' ? bottomFit(body, cm) : kind === 'shoes' ? shoeFit(body, cm) : topFit(body, cm, kind === 'outer'));
/** Everyday words for each verdict. */
export const PLAIN: Record<FitName, string> = { 'Too small': 'Too tight', Slim: 'Close fit', Tailored: 'Good fit', Boxy: 'Loose', Oversized: 'Very loose', 'Too big': 'Too big' };
/** Flat measurements to look for on the rack, in whole centimetres that always give the wanted fit. */
export function wantedRange(body: Body, kind: FitKind, pref: FitPref): [number, number] {
  if (kind === 'shoes') return [body.foot + 0.5, body.foot + 1.5];
  const c = CUTS[kind === 'dress' ? 'top' : kind], around = kind === 'bottom' ? body.waist : body.chest;
  const [lo, hi] = pref === 'slim' ? [0, c[1]] : pref === 'regular' ? [c[0], c[2]] : [c[1], c[3]];
  const from = Math.ceil((around + lo) / 2); return [from, Math.max(from, Math.ceil((around + hi) / 2) - 1)];
}
