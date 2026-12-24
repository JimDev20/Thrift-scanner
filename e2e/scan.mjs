// Real OCR on drawn tags, through photo import and through a fake camera, then with the network off.
import { check, finish, launch, open, skip, tab, URL_ } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('e2e/tmp', { recursive: true });
const TAGS = [
  ['light', "font:700 90px Georgia;background:#efe9dc;color:#222", 'Pendleton', '<small>WOOLEN MILLS<br>100% VIRGIN WOOL<br>SIZE L</small>', 'Pendleton'],
  ['dark', 'font:700 92px Arial;background:#14161c;color:#e8e6df', 'PATAGONIA', '<small>MADE IN U.S.A.</small>', 'Patagonia'],
  ['red', 'font:800 86px Arial;background:#a3161f;color:#fff', 'Champion', '<small>REVERSE WEAVE</small>', 'Champion'],
  ['tilt', 'font:700 84px Verdana;background:#d9d4c4;color:#1c2b55;transform:rotate(3deg);filter:blur(1px)', 'WRANGLER', '<small>BLUE BELL</small>', 'Wrangler'],
  ['care', 'font:400 34px Arial;background:#fafafa;color:#333', '100% COTTON', 'MACHINE WASH COLD<br>DO NOT BLEACH', null],
];
const b0 = await launch(); const p0 = await b0.newPage({ viewport: { width: 900, height: 480 } });
const shots = {};
for (const [n, css, big, rest] of TAGS) { await p0.setContent(`<style>body{margin:0;background:#77705f;display:grid;place-items:center;height:480px}div{padding:40px 50px;text-align:center;line-height:1.25;${css}}small{font-size:34px;font-weight:600}</style><div>${big}<br>${rest}</div>`); shots[n] = await p0.screenshot({ type: 'png' }); }
// Fake camera: one MJPEG frame, repeated
await p0.setViewportSize({ width: 1280, height: 720 });
await p0.setContent(`<style>body{margin:0;background:#5d5a52;display:grid;place-items:center;height:720px}div{background:#16181f;color:#eee;font:800 62px Arial;padding:26px 30px}</style><div>CARHARTT</div>`);
const jpg = await p0.screenshot({ type: 'jpeg', quality: 92 }); await b0.close(); writeFileSync('e2e/tmp/cam.mjpeg', Buffer.concat(Array(20).fill(jpg)));

const b = await launch(['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${process.cwd().replace(/\\/g, '/')}/e2e/tmp/cam.mjpeg`]);
const { ctx, page, errors } = await open(b, { permissions: ['camera'] });
await skip(page); await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
const card = (p = page) => p.locator('.match h2'), empty = (p = page) => p.locator('.sheet-wrap:not(.closing) h2', { hasText: 'Search brands' });
const close = async () => { if (await card().count()) await page.getByRole('button', { name: 'Next scan' }).click(); while (await page.locator('.sheet-wrap:not(.closing)').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(280); } };
const result = async (p = page) => { await card(p).or(empty(p)).first().waitFor({ timeout: 40000 }); return (await card(p).count()) ? (await card(p).textContent()).replace('Match found: ', '').replace(/ \(.*/, '') : null; };
const photo = async (n, want) => { const t = Date.now(); await page.getByLabel('Photo of a tag').setInputFiles({ name: 't.png', mimeType: 'image/png', buffer: shots[n] }); const got = await result(); check(`${n} tag reads ${want ?? 'nothing'} (${Date.now() - t} ms)`, got === want, got); };
for (const [n, , , , want] of TAGS) { await photo(n, want); if (n === 'red') check('edition is upgraded', await page.locator('.match .t-rare').isVisible()); if (n === 'light') { await page.locator('.match').getByRole('button', { name: 'Will it fit?' }).click(); check('fit check opens from a scan', await page.getByLabel('Armpit to armpit laid flat (cm)').waitFor().then(() => true, () => false)); await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.getByRole('button', { name: 'Legit check' }).click(); check('size is read', (await page.getByLabel('Size', { exact: true }).inputValue()) === 'L'); await page.getByLabel('Price paid (₱)').last().fill('180'); await page.keyboard.press('Escape'); await page.waitForTimeout(300); check('details keep the price', (await page.locator('.money input').inputValue()) === '180'); } await close(); }
await page.getByLabel('Photo of a tag').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('broken') }); await page.getByText('could not be opened').waitFor(); check('broken photo explained', true);
const cam = async (label) => { await page.getByRole('button', { name: 'Scan tag' }).click(); const got = await result(); check(label, got === 'Carhartt', got); };
await page.getByText('Fit the brand name').waitFor(); await cam('camera scan reads Carhartt'); await page.screenshot({ path: 'e2e/shots/scan-result.png' }); await close(); await page.screenshot({ path: 'e2e/shots/scan-live.png' });
await page.getByLabel('Zoom').fill('1.4'); await cam('zoomed scan reads Carhartt'); await close();
await tab(page, 'Manual'); check('camera stops off the Scan tab', await page.evaluate(() => !document.querySelector('video')));
// Offline: cold start with the network gone
await ctx.setOffline(true); await page.close(); const p2 = await ctx.newPage();p2.setDefaultTimeout(9000); const e2 = []; p2.on('pageerror', (e) => e2.push(String(e)));
await p2.goto(URL_); await p2.getByText('Fit the brand name').waitFor(); check('opens with no network', true);
await p2.getByRole('button', { name: 'Scan tag' }).click(); check('scans with no network', (await result(p2)) === 'Carhartt'); await p2.getByRole('button', { name: 'Next scan' }).click();
 await tab(p2, 'Settings'); await p2.getByText('Ready to scan with no signal').waitFor(); check('offline status is true', true);
check('no errors', !errors.length && !e2.length, [errors, e2]);
await finish(b);
