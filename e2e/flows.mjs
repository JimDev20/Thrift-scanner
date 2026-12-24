import { check, finish, launch, open, seed, skip, tab, teePhoto } from './lib.mjs';
import { readFileSync } from 'node:fs';
const b = await launch();
const { ctx, page, errors } = await open(b, { acceptDownloads: true, geolocation: { latitude: 14.629, longitude: 121.04, accuracy: 12 }, permissions: ['geolocation'] });
const btn = (n, o = {}) => page.getByRole('button', { name: n, ...o });
const sheets = () => page.locator('.sheet-wrap:not(.closing)');
const top = () => sheets().last();
const settle = () => page.waitForTimeout(280);
const daily = async () => { await tab(page, 'Rarity Rankings'); await page.locator('button.tally').click(); await top().locator('.daynav').waitFor(); await settle(); };
const pieces = async () => (await top().locator('.tally').innerText()).split(' ')[0];
const seen = async (t) => { try { await page.getByText(t).first().waitFor({ timeout: 5000 }); return true; } catch { return false; } };
const buy = async (q, brand, paid, cat) => {
  await tab(page, 'Scan'); await page.locator('.scan-act').getByRole('button', { name: 'Manual search' }).click();
  await top().getByRole('searchbox').fill(q); await top().locator('.item', { hasText: brand }).first().click();
  if (cat) await top().getByRole('button', { name: cat, exact: true }).click();
  await top().getByLabel('Price paid (₱)').fill(paid);
  await top().getByRole('button', { name: 'Sure Buy' }).dblclick();
};
if (process.argv[2] !== 'fit') {
await page.goto((await import('./lib.mjs')).URL_);
await btn('Continue').click(); await btn('Back').click(); await btn('Continue').click(); await btn('Girl').click(); await btn('More height').click();
await btn('Save & Enter Aisle Scanner').click();
check('onboarding ends on Scan', await page.locator('.scan-act').waitFor().then(() => true, () => false));
await daily(); check('empty day explains itself', await seen('No finds yet today')); await page.keyboard.press('Escape'); await settle();

await buy('levi', 'Levi’s'.replace('’', "'"), 'abc'); check('bad price is refused', await seen('Enter a number, like 150.'));
await top().getByLabel('Price paid (₱)').fill('250'); await btn('Sure Buy').click();
check('first buy asks for the shop', await seen('Add the shop you are in'));
await top().getByRole('button', { name: 'Add shop' }).click(); check('shop needs a name', await seen('Enter a name so you can find'));
await top().getByLabel('Shop name').fill('Kamuning Hub');
await top().getByLabel('Map pin (optional)').fill('https://maps.app.goo.gl/x'); check('short link explained', await seen('Short links hide the location'));
await top().getByRole('button', { name: 'Use my location' }).click(); check('location fills the pin', await seen('Pin found.'));
await top().getByRole('button', { name: 'Add shop' }).click(); check('buy joins the new shop', await seen('Saved to Kamuning Hub'));
await settle(); check('sheets are all closed', (await sheets().count()) === 0);

await buy('uniqlo', 'Uniqlo', '80'); check('next buy joins by itself', await seen('Saved to Kamuning Hub'));
await btn('Change').click(); await top().getByRole('button', { name: 'Quick add shop' }).click();
await top().getByLabel('Shop name').fill('Stall B'); await top().getByRole('button', { name: 'Add shop' }).click(); check('Change moves only that buy', await seen('Saved to Stall B'));
await settle(); await tab(page, 'Rarity Rankings');
await page.getByText(/2\s+items/i).waitFor().catch(() => {}); const stats = await page.locator('.three').innerText();
check('double tap saved one piece each', /2\s+items/i.test(stats), stats); check('top and bottom make one outfit', /1\s+complete/i.test(stats), stats); check('spending adds up', stats.includes('₱330'), stats);
await tab(page, 'Analytics & Map'); await page.locator('.g-row').first().waitFor().catch(() => {}); check('timeline has both shops', (await page.locator('.g-row').count()) === 2); check('matrix lists shops', (await page.locator('.matrix tbody tr').count()) === 2); check('early signal is labelled', await seen('Early signal, 2 visits') || await seen('Your best day appears'));

// Leave the shop: the next buy must find Kamuning by GPS
await tab(page, 'Scan'); await btn('Leave').click(); await buy('carhartt', 'Carhartt', '500'); check('GPS attaches the near shop', await seen('Saved to Kamuning Hub'));
await settle(); await tab(page, 'Scan'); await btn('Leave').click(); await ctx.setGeolocation({ latitude: 15.5, longitude: 121, accuracy: 10 });await page.waitForTimeout(5200);
await buy('nike', 'Nike', '120'); check('far away asks', await seen('No saved shop is near you'));
await btn('Save as pending pin').click(); check('pending pin works', await seen('Shop is pending'));
await settle(); await daily(); check('pending buy still counts', (await pieces()) === '4', await pieces()); await page.keyboard.press('Escape'); await settle();
await btn('1 find needs a shop').click(); await top().getByLabel('Shop for Nike').selectOption({ label: 'Stall B' }); await btn('Pin to Stall B').click(); check('pending pin attaches', await seen('1 piece attached')); check('queue is empty', await seen('Nothing is pending'));
await page.keyboard.press('Escape'); await settle(); check('pending banner is gone', !(await page.getByText('needs a shop').count())); await daily();

// Edit, delete, undo
await top().locator('.pc', { hasText: 'Nike' }).first().click(); await top().getByRole('button', { name: 'Mythic', exact: true }).click(); await top().getByLabel('Low resale (₱)').fill('9000'); check('price order is checked', await seen('This should be higher'));
await top().getByLabel('High resale (₱)').fill('12000'); await btn('Save changes').click(); await settle();
check('edit re-ranks to the top', (await top().locator('.pc .grow b').first().innerText()) === 'Nike');
await top().locator('.pc', { hasText: 'Nike' }).first().click(); await btn('Delete this piece').click(); await seen('Nike deleted'); await settle(); await daily();
check('delete removes it', (await pieces()) === '3'); await btn('Undo').click(); await settle(); check('undo restores it', (await pieces()) === '4');

// Outfit builder
await btn('Build').click(); check('needs two pieces', await btn('Pick at least 2 pieces').isDisabled());
await top().getByLabel('Outfit name').fill('Friday'); for (const i of [0, 1]) await top().getByRole('checkbox').nth(i).check(); await btn('Save outfit').click(); await settle(); check('saved outfit shows', await seen('Friday'));
await page.getByRole('button', { name: /Friday.*Tap to try on/ }).click(); await page.locator('.avatar').waitFor(); check('tapping an outfit opens it in the fitting room', (await page.locator('.tryl li').count()) === 2 && (await seen('Friday')));
await btn('Take off').click(); check('take off returns to outfit ideas', (await page.locator('.looks button').count()) >= 2); await daily();

// Back button and history
await page.keyboard.press('Escape'); await settle(); await page.locator('.rank').first().click(); await settle(); await page.goBack(); await settle();
check('Back closes the page, not the tab', (await sheets().count()) === 0 && page.url().endsWith('#rankings')); await page.goForward(); await settle(); check('Forward does not break it', (await sheets().count()) === 0);
await page.locator('.rank').first().click(); await settle(); await top().getByRole('button', { name: 'Back', exact: true }).first().dblclick(); await settle(); check('double tap on Back goes back once', page.url().endsWith('#rankings'), page.url());
await page.getByLabel('Search brands').fill('nike'); await page.waitForTimeout(400); await page.locator('.rank').first().click(); await settle(); check('founding year has a source', await top().locator('a.src').first().isVisible()); check('live price links are there', (await top().locator('a[href*="LH_Sold=1"], a[href*="carousell.ph"]').count()) === 2); await page.keyboard.press('Escape'); await settle();
await page.getByLabel('Search brands').fill(''); await btn('Wider brand list').click(); await page.waitForTimeout(400); check('wider list never invents a price', (await page.locator('.rank').first().innerText()).includes('No price yet') && !(await page.locator('.ranks').innerText()).includes('₱')); await btn('All rarity').click();
await page.getByLabel('Search brands').fill('zzzzqq'); check('no result offers adding', await seen('No brands match'));
await page.locator('.empty').getByRole('button', { name: 'Add a brand' }).click(); await btn('Add brand').click(); check('brand form checks prices', await seen('Enter a price.'));
await top().getByLabel('Low resale (₱)').fill('100'); await top().getByLabel('High resale (₱)').fill('900'); await btn('Add brand').click(); check('own brand opens', await seen('zzzzqq added')); await settle(); await page.keyboard.press('Escape'); await settle(); check('Escape closes', (await sheets().count()) === 0);
}
if (process.argv[2] !== 'finds') {
// Starts from stored records, so this half does not depend on the first one
await skip(page); await seed(page); await page.reload(); await page.getByRole('navigation').waitFor();
await tab(page, 'Rarity Rankings'); await page.getByLabel('Search brands').fill('zzzzqq'); await page.locator('.empty').getByRole('button', { name: 'Add a brand' }).click();
await top().getByLabel('Low resale (₱)').fill('100'); await top().getByLabel('High resale (₱)').fill('900'); await btn('Add brand').click(); await seen('zzzzqq added'); await settle(); await page.keyboard.press('Escape'); await settle();
await daily(); const today = await pieces(); await btn('Build').click(); await top().getByLabel('Outfit name').fill('Friday'); for (const i of [0, 1]) await top().getByRole('checkbox').nth(i).check(); await btn('Save outfit').click(); await settle(); await page.keyboard.press('Escape'); await settle();
const had = await page.evaluate(async () => { const db = await new Promise((ok) => { const r = indexedDB.open('ukay-scout'); r.onsuccess = () => ok(r.result); }); const n = (s) => new Promise((ok) => { const r = db.transaction(s).objectStore(s).count(); r.onsuccess = () => ok(r.result); }); const o = { buys: await n('buys'), stores: await n('stores') }; db.close(); return o; });
// Map and fitting room
await tab(page, 'Analytics & Map'); await btn('Map', { exact: true }).click(); await page.locator('.pin').last().click(); check('map pin opens the shop', await seen('I am here now')); await btn('I am here now').click(); await seen('You are at'); await settle();
await tab(page, 'Fitting Room'); await btn('My Pieces').click(); await btn('Add your first piece').click(); await btn('Save and try on').click(); check('photo is asked for', await seen('Add a photo of the piece.'));
await page.getByLabel('Photo of the piece', { exact: true }).setInputFiles({ name: 't.png', mimeType: 'image/png', buffer: await teePhoto(b) }); await top().locator('.shot img').waitFor();
await top().getByLabel('Armpit to armpit (cm)').fill('54'); await top().getByLabel('Collar to hem (cm)').fill('70'); await top().getByLabel('Name (optional)').fill('Blue tee'); await btn('Save and try on').click(); await seen('Ready in the fitting room'); await settle();
const im = () => page.locator('.avatar image').evaluate((e) => ['x', 'y', 'width', 'height'].map((k) => Number(e.getAttribute(k))));
const [x1, , w1, h1] = await im(); check('photo is cut out and to scale', Math.abs(h1 - 70) < 0.2 && Math.abs(w1 * (200 / 300) - 54 * 2 * 0.356) < 1.5 && Math.abs(x1 + w1 / 2 - 60) < 1.5, [x1, w1, h1]); const v1 = await page.locator('.fitres b').innerText();
await page.locator('.specs').getByRole('button', { name: 'Edit body' }).click(); await top().getByLabel('Chest in cm').fill('999'); await page.keyboard.press('Enter'); await settle(); check('measurements are limited', (await top().getByLabel('Chest in cm').inputValue()) === '150'); await btn('Done').click(); await settle();
check('verdict follows the body', (await page.locator('.fitres b').innerText()) === 'Too small' && v1 !== 'Too small', v1); await btn('Blue tee', { exact: true }).click(); check('a piece can be taken off', (await page.locator('.avatar image').count()) === 0);
await btn('Outfit Ideas').click(); for (const s of ['Hot and dry', 'Rainy', 'Cool amihan', 'Cold trip']) { await btn(s).click(); check(`looks for ${s}`, (await page.locator('.looks button').count()) >= 2); }
await btn('Check a fit').click(); await page.getByLabel('Armpit to armpit laid flat (cm)').fill('80'); check('fit gives a verdict', (await page.locator('.fitres b').innerText()).length > 2); await page.getByLabel('Armpit to armpit laid flat (cm)').fill('5'); check('silly size explained', await seen('Enter centimetres between'));
await tab(page, 'Manual'); await page.getByLabel('Search the manual').fill('pending'); check('manual search works', (await page.locator('.topic').count()) >= 1 && (await page.locator('.topic').count()) < 6);

// Backup round trip
await tab(page, 'Settings'); const [dl] = await Promise.all([page.waitForEvent('download'), btn('Export backup').click()]); const path = await dl.path(); const j = JSON.parse(readFileSync(path, 'utf8')); check('backup has the data', j.buys.length === had.buys && j.stores.length === had.stores && j.brands.length === 1 && j.photos.length === 1 && j.outfits.length === 1, [had, j.buys.length, j.stores.length, j.brands.length, j.photos.length]);
await btn('Delete all data').click(); await top().getByRole('button', { name: 'Delete all data' }).click(); check('delete all restarts onboarding', await seen('Know what you are holding')); await btn('Skip setup').click(); await settle();
await daily(); check('nothing is left', await seen('No finds yet today')); await page.keyboard.press('Escape'); await settle(); await tab(page, 'Settings');
await page.getByLabel('Backup file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') }); check('wrong file explained', await seen('not a ThriftScan backup'));
await page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: readFileSync(path) }); await btn('Import', { exact: true }).click(); await seen('Backup imported'); await settle(); await daily(); check('import restores it', (await pieces()) === today, [today, await pieces()]); await page.keyboard.press('Escape'); await settle();
await page.reload(); await page.getByRole('navigation').waitFor(); await daily(); check('data survives a reload', await seen('Friday')); await page.keyboard.press('Escape'); await settle(); await tab(page, 'Fitting Room'); await page.locator('.avatar').waitFor(); check('photo comes back too, with no flash of an example outfit', (await page.locator('.avatar image').count()) === 1);
}
check('no console errors or outside requests', !errors.length, errors);
await finish(b);
