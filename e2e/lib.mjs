import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
export const URL_ = process.env.APP_URL ?? 'http://localhost:4179/';
mkdirSync('e2e/shots', { recursive: true });
let failed = 0;
export const check = (name, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && info !== '' ? '  -> ' + JSON.stringify(info) : ''}`); };
export const finish = async (b) => { await b.close(); console.log(failed ? `${failed} FAILED` : 'ALL OK'); process.exit(failed ? 1 : 0); };
export const launch = (args = []) => chromium.launch({ channel: 'chrome', args });
export async function open(b, o = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, ...o });
  const page = await ctx.newPage();
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(new URL(URL_).origin) && !/^(blob|data):/.test(r.url())) errors.push('external request ' + r.url()); });
  return { ctx, page, errors };
}
export const skip = async (page) => { await page.goto(URL_); await page.getByRole('button', { name: 'Skip setup' }).click(); await page.getByRole('navigation').waitFor(); };
export const tab = async (page, n) => {
  await page.getByRole('navigation', { name: 'Main' }).waitFor();
  const nav = page.getByRole('navigation').getByRole('button', { name: n, exact: true });
  if (await nav.isVisible()) await nav.click(); else { await page.getByRole('navigation').getByRole('button', { name: 'Manual' }).click(); await page.locator('button.tools').click(); }
};
/** Puts realistic records straight into storage. */
export const seed = (page) => page.evaluate(async () => {
  const db = await new Promise((ok, no) => { const r = indexedDB.open('ukay-scout'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const stores = [['s1', 'Kamuning Ukay Hub', '2nd floor, stall 14', 14.6290, 121.0400], ['s2', 'Anonas Thrift Corner With A Very Long Name', 'Near the LRT', 14.6282, 121.0648], ['s3', 'Bangkal Vintage', '', 14.5440, 121.0135], ['s4', 'Stall 15', 'Beside stall 14', 14.6290, 121.0400], ['s5', 'Unpinned Shop', '', null, null]].map(([id, name, area, lat, lng]) => ({ id, name, area, lat, lng, mapsUrl: '', createdAt: 1 }));
  const items = [['Levi’s', 'Redline selvedge 501', 'RARE', 'bottom', 350, 3500, 12000], ['Carhartt', 'Detroit jacket, USA made', 'MYTHIC', 'outer', 900, 6000, 18000], ['Champion', 'Reverse Weave, USA', 'RARE', 'top', 250, 2500, 8000], ['Uniqlo', 'Regular line', 'COMMON', 'top', 50, 150, 500], ['Dr. Martens', '1460 or 1461', 'UNCOMMON', 'footwear', 700, 1500, 3500]];
  const visits = [], buys = [];
  for (let w = 0; w < 9; w++) {
    const d = new Date(); d.setHours(9, 15, 0, 0); d.setDate(d.getDate() - w * 5);
    ['s1', 's3', w % 3 ? 's2' : null].forEach((s, i) => { const id = `v${w}${i}`, st = d.getTime() + i * 5400e3; visits.push({ id, storeId: w === 1 && i === 2 ? null : s, day: key(d), start: st, end: st + 2400e3, note: '' });
      items.forEach(([brandName, edition, tier, category, paid, low, high], n) => { if ((n + i + w) % 3 === 0 || (w === 0 && i === 0)) buys.push({ id: `b${w}${i}${n}`, visitId: id, day: key(d), at: st + n * 6e5, brandId: null, brandName, edition, tier, category, paid, low, high, size: 'L', note: '' }); }); });
  }
  const t = db.transaction(['stores', 'visits', 'buys', 'settings'], 'readwrite');
  stores.forEach((x) => t.objectStore('stores').put(x)); visits.forEach((x) => t.objectStore('visits').put(x)); buys.forEach((x) => t.objectStore('buys').put(x));
  const g = t.objectStore('settings').get('me'); g.onsuccess = () => t.objectStore('settings').put({ ...g.result, onboarded: true });
  await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = () => no(t.error); }); db.close();
});
/** A tee-shaped piece on a plain floor: body 200 px wide, 300 px tall. */
export const teePhoto = async (b) => { const p = await b.newPage({ viewport: { width: 500, height: 460 } }); await p.setContent('<body style="margin:0;background:#d8d4cc"><svg width=500 height=460><path fill="#243b63" d="M190 80L310 80L400 150L370 190L350 175L350 380L150 380L150 175L130 190L100 150Z"/></svg>'); const png = await p.screenshot(); await p.close(); return png; };
