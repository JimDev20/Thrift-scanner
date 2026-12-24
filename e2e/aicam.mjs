// AI search from a live camera with a slow answer: one photo is taken and the phone can be lowered.
import { check, finish, launch, open, skip, tab, URL_ } from './lib.mjs';
const b = await launch(['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']), { ctx, page } = await open(b, { permissions: ['camera'] });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, sent = []; let wait = 2500;
await ctx.route((u) => u.origin !== new URL(URL_).origin && u.protocol.startsWith('http'), async (r) => {
  if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors });
  if (!r.request().url().includes('generativelanguage')) return r.fulfill({ headers: cors, json: {} });
  sent.push(r.request().postData()); await new Promise((ok) => setTimeout(ok, wait));
  await r.fulfill({ headers: cors, json: { candidates: [{ content: { parts: [{ text: JSON.stringify({ brand: 'Carhartt', item: 'Detroit jacket', category: 'outer', confidence: 'High' }) }] } }] } }).catch(() => {});
});
const btn = (n) => page.getByRole('button', { name: n }), up = (l, t = 6000) => l.waitFor({ timeout: t }).then(() => true, () => false);
const live = () => page.waitForFunction(() => { const v = document.querySelector('.finder video'); return v?.srcObject?.active && v.videoWidth > 0 && !v.paused && getComputedStyle(v).opacity === '1'; }, null, { timeout: 8000 }).then(() => true, () => false);
const off = () => page.evaluate(() => !document.querySelector('.finder video')?.srcObject), ask = btn('AI Search (online)'), told = page.getByText('You can lower your phone');
await skip(page); check('camera is on', await live());
await ask.click(); await up(page.getByLabel('Your Gemini API key')); await page.getByLabel('Your Gemini API key').fill('test-key-not-real-000000000000'); await btn('Save key').click();
check('photo taken before the key was typed is used', await up(told)); check('camera is off while waiting', await off()); check('the photo stays on screen', await page.getByAltText('The photo being searched').evaluate((i) => i.naturalWidth > 100));
await page.screenshot({ path: 'e2e/shots/iphone-aiwait.png' }); check('wait is counted', await up(page.locator('.ai-wait i', { hasText: '1 s' }))); check('answer opens by itself', await up(page.getByText('AI Search Result')));
check('only one photo was sent', sent.length === 1 && (sent[0].match(/inlineData/g) ?? []).length === 1); await page.keyboard.press('Escape'); check('camera comes back after closing the answer', await live());
wait = 6000; await ask.click(); await up(told); await btn('Cancel').click(); check('cancel is confirmed', await up(page.getByText('Search cancelled.'))); check('camera comes back after cancel', await live()); await page.waitForTimeout(500); check('no answer opens after cancel', !(await page.getByText('AI Search Result').count()));
wait = 2000; await ask.click(); await up(told); await tab(page, 'Rarity Rankings'); check('leaving is safe, the answer waits', await up(page.getByText('Your AI answer is ready')) && !(await page.getByText('AI Search Result').count())); await btn('Show').last().click(); check('and opens on tap', await up(page.getByText('AI Search Result')));
await page.keyboard.press('Escape'); await tab(page, 'Scan'); await live(); await page.setViewportSize({ width: 320, height: 568 }); await ask.click(); await up(told);
check('waiting view fits a 320 px phone', await page.evaluate(() => { const w = document.querySelector('.ai-wait').getBoundingClientRect(), f = document.querySelector('.finder').getBoundingClientRect(); return w.left >= 0 && w.right <= innerWidth && w.top >= f.top && document.documentElement.scrollWidth <= innerWidth; })); await page.screenshot({ path: 'e2e/shots/small-aiwait.png' });
await finish(b);
