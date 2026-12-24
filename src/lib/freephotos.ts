/** Free-licensed photos from Openverse and Wikimedia Commons. Both are free and limit how often they answer, so each backs up the other. Photos are shown live with credit and never stored. */
export interface FreePhoto { id: string; title: string; src: string; by: string; license: string; page: string }

const API = 'https://api.openverse.org/v1/images/';
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f’'`.]/g, '').toLowerCase();
const PIECE = /jacket|shirt|tee\b|jeans|denim|trouser|pants|shorts|shoe|sneaker|boot|sandal|clog|bag|dress|coat|parka|hood|sweat|knit|polo|\bcap\b|\bhat\b|label|\btag\b|loafer|fleece|vest|windbreaker|suit|wallet|501|1460|chuck/;
const NOT = /\b(logo|store|stores|shop|street|road|mall|outlet|building|headquarters|hq|factory|stadium|arena|museum|missile|airport|station|plaza|center|centre|sign|billboard|advert\w*|geograph|truck|team|cup|championship|marathon|infringing|counterfeit|victory|goddess|her|statue|sculpture|relief|temple|protest)\b/;
const words = (s: string) => ` ${fold(s).replace(/[^a-z0-9]+/g, ' ').trim()} `;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

const names = (title: string, brand: string, loose: boolean) => { const t = words(title), n = words(brand); return !!n.trim() && t.includes(n) && !NOT.test(t) && (loose || PIECE.test(t)); };

/** Keeps photos with a clear free licence that name the brand. `loose` is for a search that already asked for the exact piece. */
export function readFree(json: unknown, brand: string, loose = false): FreePhoto[] {
  const all = (json as { results?: unknown } | null)?.results;
  return (Array.isArray(all) ? all : []).flatMap((x: unknown) => {
    const p = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, kind = text(p.license, 12).toLowerCase();
    const id = text(p.id, 60), title = text(p.title, 90), src = text(p.thumbnail, 300), page = text(p.foreign_landing_url, 500);
    if (!id || !src.startsWith(API) || !page.startsWith('https://') || !/^(by|by-sa|cc0|pdm)$/.test(kind) || !names(title, brand, loose)) return [];
    return [{ id, title, src, page, by: text(p.creator, 60) || 'Unknown author', license: kind === 'cc0' ? 'CC0' : kind === 'pdm' ? 'Public domain' : `CC ${kind.toUpperCase()} ${text(p.license_version, 5)}`.trim() }];
  });
}
interface CPage { pageid?: number; title?: string; index?: number; imageinfo?: { thumburl?: string; descriptionurl?: string; extmetadata?: Record<string, { value?: unknown } | undefined> }[] }
const plain = (v: unknown, max: number) => text(typeof v === 'string' ? v.replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&') : '', max);
/** The same checks for Wikimedia Commons. */
export function readCommons(json: unknown, brand: string): FreePhoto[] {
  const pages = Object.values((json as { query?: { pages?: Record<string, CPage> } } | null)?.query?.pages ?? {});
  return pages.sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).flatMap((p) => {
    const i = p.imageinfo?.[0], license = plain(i?.extmetadata?.LicenseShortName?.value, 30), src = text(i?.thumburl, 600), page = text(i?.descriptionurl, 600);
    const title = text(p.title, 200).replace(/^File:/, '').replace(/\.\w+$/, '').replace(/_/g, ' ').slice(0, 90);
    if (!/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(src) || !page.startsWith('https://commons.wikimedia.org/') || !/^(cc0|cc by|public domain|pd\b)/i.test(license) || !names(title, brand, false)) return [];
    return [{ id: `c${p.pageid}`, title, src, page, by: plain(i?.extmetadata?.Artist?.value, 60) || 'Unknown author', license }];
  });
}
const opts = (): RequestInit => ({ credentials: 'omit', signal: AbortSignal.timeout(15_000) });
async function openverse(brand: string, piece: string): Promise<FreePhoto[]> {
  const r = await fetch(`${API}?${new URLSearchParams({ q: `${brand} ${piece || 'clothing'}`.slice(0, 120), license: 'by,by-sa,cc0,pdm', page_size: '20' })}`, opts());
  if (!r.ok) throw new Error('busy');
  return readFree(await r.json(), brand, !!piece);
}
const wiki = async (q: Record<string, string>): Promise<unknown> => {
  const r = await fetch(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', origin: '*', ...q })}`, opts());
  const j = r.ok ? ((await r.json()) as { error?: unknown }) : null;
  if (!j || j.error) throw new Error('busy'); // Commons can report an error with a normal status
  return j;
};
/** Best titles first: those that share words with the piece. */
export function pickTitles(json: unknown, brand: string, piece: string): string[] {
  const all = (json as { query?: { allimages?: { title?: unknown }[] } } | null)?.query?.allimages, want = words(piece).split(' ').filter((w) => w.length > 2);
  return (Array.isArray(all) ? all : []).flatMap((x) => {
    const file = text(x?.title, 240), t = file.replace(/^File:/, '').replace(/\.\w+$/, '');
    return /\.(jpe?g|png|webp)$/i.test(file) && !file.includes('|') && names(t, brand, false) ? [{ file, n: want.filter((w) => words(t).includes(` ${w} `)).length }] : [];
  }).sort((x, y) => y.n - x.n).slice(0, 12).map((x) => x.file);
}
/** Lists files by name, because the Commons search is often too busy to answer. */
async function commons(brand: string, piece: string): Promise<FreePhoto[]> {
  const titles = pickTitles(await wiki({ list: 'allimages', aiprefix: brand.replace(/’/g, "'"), ailimit: '500', aiprop: '' }), brand, piece);
  if (!titles.length) return [];
  const got = readCommons(await wiki({ titles: titles.join('|'), prop: 'imageinfo', iiprop: 'url|extmetadata', iiextmetadatafilter: 'LicenseShortName|Artist', iiurlwidth: '330' }), brand);
  const at = (p: FreePhoto) => { const i = titles.findIndex((t) => t.replace(/^File:/, '').startsWith(p.title)); return i < 0 ? 99 : i; };
  return got.sort((x, y) => at(x) - at(y));
}
const seen = new Map<string, FreePhoto[]>();
export async function searchFree(brand: string, piece: string): Promise<FreePhoto[]> {
  const key = `${brand}|${piece}`, old = seen.get(key);
  if (old) return old;
  let out: FreePhoto[] = [], failed = 0;
  try { out = await openverse(brand, piece); } catch { failed++; }
  if (out.length < 3) try { out = [...out, ...(await commons(brand, piece)).filter((p) => !out.some((q) => q.page === p.page))]; } catch { failed++; }
  if (!out.length && failed) throw new Error('busy');
  out = out.slice(0, 6);
  if (!failed) seen.set(key, out); // a partial answer is asked again next time
  return out;
}
/** Result pages for the same piece on other sites. Built here, because links written by an AI are often dead. */
export const photoLinks = (brand: string, piece: string, sales = true): [string, string][] => {
  const q = encodeURIComponent(`${brand} ${piece}`.trim());
  const all: [string, string][] = [['Google Images', `https://www.google.com/search?udm=2&q=${q}`], ['Sold on eBay', `https://www.ebay.com/sch/i.html?_nkw=${q}&LH_Sold=1&LH_Complete=1`], ['Carousell PH', `https://www.carousell.ph/search/${q}`], ['Wikimedia Commons', `https://commons.wikimedia.org/w/index.php?ns6=1&search=${q}`]];
  return sales ? all : [all[0]!, all[3]!];
};
