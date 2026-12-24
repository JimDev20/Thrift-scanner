// AI search with Google and Openverse replaced by stand-ins. No real key or service is used.
import { readFileSync } from 'node:fs';
import { check, finish, launch, open, skip, tab, URL_ } from './lib.mjs';
const KEY = 'test-key-not-real-000000000000', b = await launch(), { ctx, page } = await open(b);
const btn = (n, o = {}) => page.getByRole('button', { name: n, ...o }), seen = async (t) => page.getByText(t).first().waitFor({ timeout: 6000 }).then(() => true, () => false);
const calls = [], logs = []; let mode = 'good'; page.on('console', (m) => logs.push(m.text()));
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const find = { brand: 'Carhartt', item: 'Detroit jacket', category: 'outer', confidence: 'High', era: '1990s', made_in: 'USA', material: 'Cotton duck', color: 'Brown', size: 'L', clues: ['Square woven label', '<img src=x onerror=alert(1)>'], checks: ['Zip brand'], resale_low_php: 5000, resale_high_php: 15000 };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
await ctx.route((u) => u.origin !== new URL(URL_).origin && u.protocol.startsWith('http'), async (r) => {
  const q = r.request(), u = new URL(q.url()); calls.push({ url: q.url(), host: u.host, key: q.headers()['x-goog-api-key'], body: q.postData() ?? '' });
  if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors });
  if (u.host === 'generativelanguage.googleapis.com') return mode === 'badkey' ? r.fulfill({ status: 400, headers: cors, json: { error: { details: [{ reason: 'API_KEY_INVALID' }] } } }) : mode === 'full' ? r.fulfill({ status: 429, headers: cors, json: {} })
    : r.fulfill({ headers: cors, json: { candidates: [{ content: { parts: [{ text: JSON.stringify(mode === 'new' ? { ...find, brand: 'Zzyqx Goods' } : mode === 'nophotos' ? { ...find, brand: 'Nike' } : find) }] } }] } });
  if (u.host === 'api.openverse.org') return u.pathname.endsWith('/thumb/') ? r.fulfill({ contentType: 'image/png', body: png }) : mode === 'nophotos' ? r.fulfill({ status: 429, headers: cors, json: {} })
    : r.fulfill({ headers: cors, json: { results: [{ id: '1', title: 'Carhartt work jacket', creator: 'Ana', license: 'by-sa', license_version: '4.0', thumbnail: 'https://api.openverse.org/v1/images/1/thumb/', foreign_landing_url: 'https://www.flickr.com/a' }] } });
  if (u.host === 'commons.wikimedia.org') return r.fulfill(mode === 'nophotos' ? { status: 503, headers: cors, json: {} } : { headers: cors, json: {} });
  return r.abort();
});
const photo = () => page.getByLabel('Photo for AI search').setInputFiles({ name: 't.png', mimeType: 'image/png', buffer: png });
await skip(page); check('nothing is sent before the user asks', calls.length === 0, calls);
await photo(); check('asks for a key first', await seen('Your Gemini API key')); check('no key is built in', calls.length === 0);
check('privacy is explained', await seen('Each photo you search goes to Google'));
const field = page.getByLabel('Your Gemini API key'); check('key is hidden while typing', (await field.getAttribute('type')) === 'password');
await field.fill('not a key'); await btn('Save key').click(); check('wrong paste is caught', await seen('does not look like a key'));
await field.fill(KEY); await btn('Save key').click(); check('result opens after saving the key', await seen('AI Search Result'));
check('details are shown', (await seen('1990s')) && (await seen('Cotton duck')) && (await seen('high confidence'))); check('answer is shown as text, never run', await seen('<img src=x onerror=alert(1)>'));
await page.locator('.freep img').first().waitFor(); check('photos show with credit', await page.locator('.freep img').evaluate((i) => i.decode().then(() => i.naturalWidth > 0)) && await seen('Ana, CC BY-SA 4.0'));
check('image links are for this piece', (await page.getByRole('link', { name: 'Google Images' }).getAttribute('href')).includes('Carhartt%20Detroit%20jacket'));
check('page fits the screen', await page.evaluate(() => [...document.querySelectorAll('.sheet-body')].every((e) => e.scrollWidth <= e.clientWidth + 1)));
await page.screenshot({ path: 'e2e/shots/iphone-ai.png' }); await page.locator('.freep').scrollIntoViewIfNeeded(); await page.screenshot({ path: 'e2e/shots/iphone-ai2.png' });
const size = page.viewportSize(); await page.setViewportSize({ width: 320, height: 568 }); await page.waitForTimeout(300);
const tight = await page.locator('.sheet-wrap').last().evaluate((w) => [...w.querySelectorAll('button,a')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 41.5 || r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2); }).map((e) => e.textContent));
check('result fits a 320 px phone', !tight.length && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.sheet-body')].every((e) => e.scrollWidth <= e.clientWidth + 1)), tight);
await page.screenshot({ path: 'e2e/shots/small-ai.png' }); await page.setViewportSize(size); await page.waitForTimeout(300);
const google = calls.filter((c) => c.host.startsWith('generative')), rest = calls.filter((c) => !c.host.startsWith('generative'));
check('key goes to Google only, in a header', google.some((c) => c.key === KEY) && rest.every((c) => !c.key) && calls.every((c) => !c.url.includes(KEY) && !c.body.includes(KEY)));
check('key is not on the page or in the console', !(await page.content()).includes(KEY) && !logs.some((l) => l.includes(KEY)));
check('other addresses are blocked', await page.evaluate(() => fetch('https://example.com/steal').then(() => false, () => true)) && !calls.some((c) => c.host === 'example.com'));
await btn('Open Carhartt').click(); check('brand page opens with rarity', await seen('Legit & Era Reference: Carhartt')); await btn('Will it fit?').last().click(); check('fit check opens with the type set', await page.getByRole('button', { name: 'Jacket', exact: true }).last().getAttribute('aria-pressed') === 'true'); await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await tab(page, 'Scan'); mode = 'new'; await photo(); check('a brand not in the list can be added', await btn('Add Zzyqx Goods to my brands').waitFor().then(() => true, () => false)); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
mode = 'nophotos'; await photo(); check('busy photo site is explained', await page.getByText('The photo site may be busy').waitFor({ timeout: 12000 }).then(() => true, () => false)); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
mode = 'full'; await photo(); check('used-up free searches are explained', await seen('free searches are used up')); mode = 'badkey'; await photo(); check('a refused key is explained', await seen('did not accept this key')); mode = 'good';
await ctx.setOffline(true); await photo(); check('offline is explained', await seen('AI search needs internet')); await ctx.setOffline(false);
await tab(page, 'Settings'); const [dl] = await Promise.all([page.waitForEvent('download'), btn('Export backup').click()]); check('key is not in the backup', !readFileSync(await dl.path(), 'utf8').includes(KEY));
await btn('Delete all data').click(); await btn('Delete all data').last().click(); await seen('All data deleted'); check('delete all data also removes the key', await page.evaluate((k) => !JSON.stringify(localStorage).includes(k), KEY));
await finish(b);
