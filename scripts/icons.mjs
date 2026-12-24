// Renders the PNG icons from public/icon.svg with the installed Chrome.
import { chromium } from 'playwright-core';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
const svg = readFileSync('public/icon.svg', 'utf8');
const square = svg.replace(' rx="114"', '');
const maskable = square.replace('id="m"', 'transform="translate(56 56) scale(.78)"');
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage();
for (const [name, size, s] of [['icon-192', 192, svg], ['icon-512', 512, svg], ['icon-maskable-512', 512, maskable], ['apple-touch-icon', 180, square]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${s}`);
  await p.screenshot({ path: `public/${name}.png`, omitBackground: true });
}
// Android launcher icons and splash screens, drawn over the ones Capacitor created
const res = 'android/app/src/main/res';
const shot = async (path, w, h, html) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}body{background:transparent}</style>${html}`); await p.screenshot({ path, omitBackground: true }); };
if (existsSync(res)) {
  const mark = (k) => square.replace('<rect width="512" height="512" fill="#141519"/>', '').replace('id="m"', `transform="translate(${256 - 256 * k} ${256 - 256 * k}) scale(${k})"`);
  for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    await shot(`${res}/mipmap-${d}/ic_launcher.png`, 48 * k, 48 * k, svg);
    await shot(`${res}/mipmap-${d}/ic_launcher_round.png`, 48 * k, 48 * k, svg.replace('rx="114"', 'rx="256"'));
    await shot(`${res}/mipmap-${d}/ic_launcher_foreground.png`, 108 * k, 108 * k, mark(0.62));
  }
  for (const dir of readdirSync(res)) if (existsSync(`${res}/${dir}/splash.png`)) {
    const png = readFileSync(`${res}/${dir}/splash.png`), w = png.readUInt32BE(16), h = png.readUInt32BE(20), s = Math.round(Math.min(w, h) * 0.5);
    await shot(`${res}/${dir}/splash.png`, w, h, `<div style="background:#141519;width:100vw;height:100vh;display:grid;place-items:center"><div style="width:${s}px;height:${s}px;overflow:hidden">${mark(1).replace('<svg', `<svg style="width:${s}px;height:${s}px"`)}</div></div>`);
  }
}
await b.close();
