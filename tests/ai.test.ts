import { afterEach, describe, expect, it, vi } from 'vitest';
import { aiKey, identify, MODELS, WAIT, looksLikeKey, readAnswer, readOutline } from '../src/lib/ai';
import { shapeOf } from '../src/lib/cutout';
import { photoLinks, pickTitles, readCommons, readFree, searchFree } from '../src/lib/freephotos';
const KEY = 'test-key-not-real-000000000000';
const good = { brand: 'Carhartt', item: 'Detroit jacket', category: 'outer', confidence: 'High', clues: ['Square label'], resale_low_php: 9000, resale_high_php: 3000 };
const answer = (o: unknown, status = 200) => new Response(status === 200 ? JSON.stringify({ candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text: JSON.stringify(o) }] } }] }) : JSON.stringify(o), { status });
const mock = (...r: (Response | Error)[]) => { const f = vi.fn((_u: string, _i: RequestInit) => { const x = r.shift()!; return x instanceof Error ? Promise.reject(x) : Promise.resolve(x); }); vi.stubGlobal('fetch', f); return f; };
afterEach(() => { vi.unstubAllGlobals(); aiKey.clear(); });
describe('AI answer', () => {
  it('reads a good answer and puts prices in order', () => expect(readAnswer('```json\n' + JSON.stringify(good) + '\n```')).toMatchObject({ brand: 'Carhartt', cat: 'outer', sure: 'High', low: 3000, high: 9000, era: '' }));
  it('survives wrong types, long text and unknown brands', () => { const f = readAnswer(JSON.stringify({ brand: 'Unknown', item: 'x'.repeat(999), category: 'spaceship', confidence: 9, clues: [1, 'ok', null], resale_low_php: 'cheap', resale_high_php: 1e99 })); expect(f).toMatchObject({ brand: '', cat: 'top', sure: 'Low', clues: ['ok'], low: 0, high: 0 }); expect(f.item).toHaveLength(100); });
  it('rejects empty or broken answers', () => { for (const t of ['', 'sorry', '{}', '[]', '{"brand":']) expect(() => readAnswer(t)).toThrow('unclear'); });
});
describe('AI request', () => {
  it('sends the key only in a header, only to Google', async () => { const f = mock(answer(good)); await identify('AAAA', KEY); const [u, i] = f.mock.calls[0]!; expect(new URL(u).host).toBe('generativelanguage.googleapis.com'); expect(u).not.toContain(KEY); expect(String(i.body)).not.toContain(KEY); expect((i.headers as Record<string, string>)['x-goog-api-key']).toBe(KEY); });
  it('tries a second model when the first is full or gone', async () => { const f = mock(answer({}, 404), answer(good)); expect((await identify('A', KEY)).brand).toBe('Carhartt'); expect(f).toHaveBeenCalledTimes(2); });
  it('explains each problem', async () => {
    mock(answer({}, 429), answer({}, 429), answer({}, 429)); await expect(identify('A', KEY)).rejects.toThrow('limit');
    const f = mock(answer({ error: { details: [{ reason: 'API_KEY_INVALID' }] } }, 400)); await expect(identify('A', KEY)).rejects.toThrow('key'); expect(f).toHaveBeenCalledTimes(1);
    mock(answer({}, 503), answer({}, 503), answer({}, 503)); await expect(identify('A', KEY)).rejects.toMatchObject({ problem: 'busy', code: 503 });
    mock(new TypeError('no network')); await expect(identify('A', KEY)).rejects.toThrow('offline');
    await expect(identify('A', '')).rejects.toThrow('key');
  });
  it('a slow model is dropped for the next one, and only then called slow', async () => {
    vi.useFakeTimers(); const asked: string[] = []; let good2 = true;
    vi.stubGlobal('fetch', (u: string, i: RequestInit) => { asked.push(u); return good2 && u.includes(MODELS[1]!) ? Promise.resolve(answer(good)) : new Promise((_, no) => i.signal!.addEventListener('abort', () => no(new Error('aborted')))); });
    const a = identify('A', KEY); await vi.advanceTimersByTimeAsync(WAIT); expect((await a).brand).toBe('Carhartt'); expect(asked).toHaveLength(2);
    good2 = false; const b = expect(identify('A', KEY)).rejects.toThrow('slow'); await vi.advanceTimersByTimeAsync(WAIT * 3); await b; vi.useRealTimers();
  });
  it('asks for a quick answer and can be cancelled', async () => {
    const f = mock(answer(good)); await identify('A', KEY); expect(JSON.parse(String(f.mock.calls[0]![1].body)).generationConfig.thinkingConfig.thinkingLevel).toBe('low');
    const c = new AbortController(); vi.stubGlobal('fetch', (_u: string, i: RequestInit) => new Promise((_, no) => i.signal!.addEventListener('abort', () => no(new Error('aborted'))))); const p = identify('A', KEY, c.signal); c.abort(); await expect(p).rejects.toThrow('stopped');
  });
  it('checks what was pasted', () => { expect(looksLikeKey(KEY)).toBe(true); for (const s of ['', 'short', 'my key is here and it is long enough', 'https://aistudio.google.com/apikey']) expect(looksLikeKey(s)).toBe(false); });
});
describe('AI outline', () => {
  const ring = (n: number, r = 300) => Array.from({ length: n }, (_, i) => [500 + r * Math.cos((i / n) * 6.283), 500 + r * Math.sin((i / n) * 6.283)]);
  const read = (outlines: unknown, category: unknown = 'outer') => readOutline(JSON.stringify({ category, outlines }));
  it('reads an edge as shares of the photo', () => { const o = read([ring(40)]); expect(o.cat).toBe('outer'); expect(o.parts[0]).toHaveLength(40); expect(o.parts[0]![0]![0]).toBeCloseTo(0.8); });
  it('keeps two shoes and drops specks and bad points', () => { expect(read([ring(20, 150), ring(20, 150), ring(20, 5)]).parts).toHaveLength(2); expect(read([[...ring(20), ['x', 1], [9999, 4], null]], 'spaceship')).toMatchObject({ cat: null, parts: [{ length: 20 }] }); });
  it('refuses an answer that is not a garment', () => { for (const x of [[], null, 'no', [ring(3)], [ring(20, 20)]]) expect(() => read(x)).toThrow('unclear'); expect(() => readOutline('sorry')).toThrow('unclear'); });
});
describe('cutting along an outline', () => {
  it('measures the body, not the sleeves', () => { const w = 100, h = 100, keep = new Uint8Array(w * h); for (let y = 20; y < 80; y++) for (let x = 20; x < 80; x++) if (y < 40 || (x >= 30 && x < 70)) keep[y * w + x] = 1; const m = shapeOf(keep, w, h); expect(m).toMatchObject({ x: 20, y: 20, w: 60, h: 60, clean: true }); expect(m.body).toBeCloseTo(40 / 60, 2); expect(m.bodyAt).toBeCloseTo(0.5, 2); });
});
describe('free photos', () => {
  const p = (title: string, license = 'by-sa', o = {}) => ({ id: title, title, license, license_version: '4.0', creator: 'Ana', thumbnail: 'https://api.openverse.org/v1/images/x/thumb/', foreign_landing_url: 'https://www.flickr.com/x', ...o });
  const names = (list: unknown[], brand: string, loose = false) => readFree({ results: list }, brand, loose).map((x) => x.title), ok = (...results: unknown[]) => new Response(JSON.stringify({ results }));
  const wiki = (title: string, license = 'CC BY 4.0', thumburl = 'https://upload.wikimedia.org/x.jpg') => ({ query: { pages: { 1: { pageid: 1, title: `File:${title}.jpg`, imageinfo: [{ thumburl, descriptionurl: 'https://commons.wikimedia.org/x', extmetadata: { LicenseShortName: { value: license }, Artist: { value: '<a href="x">Ana &amp; Co</a>' } } }] } } } });
  it('gives plain credit', () => { expect(readFree({ results: [p("Levi's 501 jeans")] }, 'Levi’s')[0]).toMatchObject({ by: 'Ana', license: 'CC BY-SA 4.0' }); expect(readFree({ results: [p('Nike shoes', 'cc0', { creator: null })] }, 'Nike')[0]).toMatchObject({ by: 'Unknown author', license: 'CC0' }); });
  it('drops other brands, shops, limited licences and unsafe addresses', () => expect(names([p('Lee jeans'), p("Levi's stadium"), p("Levi's jeans store"), p("Levi's jeans", 'by-nc'), p("Levi's jeans", 'by', { thumbnail: 'https://evil.example/y.jpg' }), p("Levi's jeans", 'by', { foreign_landing_url: 'javascript:alert(1)' }), null, 5], "Levi's")).toEqual([]));
  it('keeps a model name only when the exact piece was asked for', () => { expect(names([p('Nike Court Zoom')], 'Nike', true)).toHaveLength(1); expect(names([p('Nike Court Zoom')], 'Nike')).toEqual([]); });
  it('a busy photo site is never shown as "no photos"', async () => { vi.useFakeTimers(); const err = () => answer({}, 503), run = async (n: string) => { const r = searchFree(n, 'sneakers').then((x) => x.length, (e: Error) => e.message); await vi.runAllTimersAsync(); return r; };
    const names1 = () => new Response(JSON.stringify({ query: { allimages: [{ title: 'File:Nike sneakers.jpg' }] } }));
    mock(err(), err()); expect(await run('Nike')).toBe('busy');
    mock(err(), new Response('{"error":{"code":"busy"}}')); expect(await run('Nike')).toBe('busy');
    mock(err(), names1(), new Response(JSON.stringify(wiki('Nike sneakers')))); expect(await run('Nike')).toBe(1);
    mock(ok(p('Nike sneakers')), err()); expect(await run('Nike')).toBe(1);
    const f = mock(ok(p('Puma sneakers'), p('Puma shoe'), p('Puma boot'))); expect(await run('Puma')).toBe(3); expect(await run('Puma')).toBe(3); expect(f).toHaveBeenCalledTimes(1); vi.useRealTimers(); });
  it('puts titles of the same piece first and drops other files', () => expect(pickTitles({ query: { allimages: ['Nike shoe.jpg', 'Nike store shoes.jpg', 'Nike logo.svg', 'Nike blue windbreaker.jpg', 'Nike shoe video.webm'].map((t) => ({ title: `File:${t}` })) } }, 'Nike', 'Windbreaker')).toEqual(['File:Nike blue windbreaker.jpg', 'File:Nike shoe.jpg']));
  it('checks Commons photos the same way', () => { expect(readCommons(wiki("Levi's 505 label"), "Levi's")[0]).toMatchObject({ by: 'Ana & Co', license: 'CC BY 4.0' }); for (const [t, l, u] of [['Lee jeans'], ["Levi's store jeans"], ["Levi's jeans", 'Fair use'], ["Levi's jeans", 'CC0', 'https://evil.example/a.jpg']] as const) expect(readCommons(wiki(t, l, u), "Levi's")).toEqual([]); });
  it('survives an empty answer and encodes links', () => { expect(readFree(null, 'Nike')).toEqual([]); for (const [, u] of photoLinks('A&B', 'x y')) expect(u).toContain('A%26B'); });
});
