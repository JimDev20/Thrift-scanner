// Draws every app icon and splash picture from one mark: a swing tag with the scan line running through it.
// Usage: node scripts/icons.mjs (needs Chrome). Change the mark or colours here, never in the PNG files.
import { chromium } from 'playwright-core';
import { readdirSync, writeFileSync } from 'node:fs';
const GOLD = '#ffb51f', INK = '#17140a', DARK = '#121311';
const MARK = '<path fill-rule="evenodd" d="M12 1h8l5 5v6.500H7V6zM16 4a2.100 2.100 0 1 0 0 4.200a2.100 2.100 0 0 0 0-4.200z"/><path d="M1 15.500h30V19H1zM7 22h18v9H7z"/>';
/** The mark at `k` of the shorter side, centred. `r` is the corner radius as a share of the side. */
const svg = (w, h, { bg, fg, k, r = 0 }) => { const s = Math.min(w, h) * k; return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${bg ? `<rect width="${w}" height="${h}" rx="${w * r}" fill="${bg}"/>` : ''}<g transform="translate(${(w - s) / 2} ${(h - s) / 2}) scale(${s / 32})" fill="${fg}">${MARK}</g></svg>`; };
const tile = { bg: GOLD, fg: INK, k: 0.62 };
writeFileSync('public/icon.svg', svg(512, 512, { ...tile, r: 0.22 }) + '\n');
const jobs = [['public/icon-192.png', 192, 192, { ...tile, r: 0.22 }], ['public/icon-512.png', 512, 512, { ...tile, r: 0.22 }], ['public/icon-maskable-512.png', 512, 512, { ...tile, k: 0.5 }], ['public/apple-touch-icon.png', 180, 180, tile]];
const res = 'android/app/src/main/res/';
for (const [d, m] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
  jobs.push([`${res}mipmap-${d}/ic_launcher.png`, 48 * m, 48 * m, { ...tile, r: 0.22 }], [`${res}mipmap-${d}/ic_launcher_round.png`, 48 * m, 48 * m, { ...tile, k: 0.54, r: 0.5 }], [`${res}mipmap-${d}/ic_launcher_foreground.png`, 108 * m, 108 * m, { fg: INK, k: 0.4 }]);
}
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage();
const size = async (f) => p.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, 'data:image/png;base64,' + (await import('node:fs')).readFileSync(f).toString('base64'));
for (const d of readdirSync(res).filter((x) => x.startsWith('drawable'))) for (const f of readdirSync(res + d).filter((x) => x === 'splash.png')) jobs.push([`${res}${d}/${f}`, ...(await size(`${res}${d}/${f}`)), { bg: DARK, fg: GOLD, k: 0.26 }]);
for (const [path, w, h, o] of jobs) { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>*{margin:0}svg{display:block}</style>${svg(w, h, o)}`); await p.screenshot({ path, omitBackground: true }); }
await b.close(); console.log(`${jobs.length} pictures drawn`);
