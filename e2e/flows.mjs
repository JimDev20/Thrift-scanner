import { check, finish, launch, open, skip, tab } from './lib.mjs';
import { readFileSync } from 'node:fs';
const b = await launch();
const { ctx, page, errors } = await open(b, { acceptDownloads: true, geolocation: { latitude: 14.629, longitude: 121.04, accuracy: 12 }, permissions: ['geolocation'] });
const btn = (n, o = {}) => page.getByRole('button', { name: n, ...o });
const sheets = () => page.locator('.sheet-wrap:not(.closing)');
const top = () => sheets().last();
const settle = () => page.waitForTimeout(280);
const seen = async (t) => { try { await page.getByText(t).first().waitFor({ timeout: 5000 }); return true; } catch { return false; } };
const buy = async (q, brand, paid, cat) => {
  await tab(page, 'Scan'); await page.locator('.scan-act').getByRole('button', { name: 'Search' }).click();
  await top().getByRole('searchbox').fill(q); await top().locator('.item', { hasText: brand }).first().click();
  if (cat) await top().getByRole('button', { name: cat, exact: true }).click();
  await top().getByLabel('Price paid (₱)').fill(paid);
  await top().getByRole('button', { name: 'Sure Buy' }).dblclick();
};
await page.goto((await import('./lib.mjs')).URL_);
for (const n of ['Continue', 'Continue']) await btn(n).click();
await btn('Back').click(); await btn('Girl').click(); await btn('More height').click();
await btn('Continue').click(); await btn('Start scanning').click();
check('onboarding ends on Scan', await page.locator('.scan-act').isVisible());
await tab(page, 'Haul'); check('empty haul explains itself', await seen('No finds yet today'));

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
await btn('Change').click(); await top().getByRole('button', { name: 'Add a new shop' }).click();
await top().getByLabel('Shop name').fill('Stall B'); await top().getByRole('button', { name: 'Add shop' }).click(); check('Change moves only that buy', await seen('Saved to Stall B'));
await settle(); await tab(page, 'Haul');
const big = () => page.locator('.sum .big b').innerText();
check('double tap saved one piece each', (await page.locator('.sum dd').first().innerText()) === '2', await page.locator('.sum dd').first().innerText());
check('top and bottom make one outfit', (await big()) === '1', await big());
check('spending adds up', (await page.locator('.sum').innerText()).includes('₱330'));
check('timeline has both shops', (await page.locator('.g-row').count()) === 2);

// Leave the shop: the next buy must find Kamuning by GPS
await tab(page, 'Scan'); await btn('Leave').click(); await buy('carhartt', 'Carhartt', '500'); check('GPS attaches the near shop', await seen('Saved to Kamuning Hub'));
await settle(); await tab(page, 'Scan'); await btn('Leave').click(); await ctx.setGeolocation({ latitude: 15.5, longitude: 121, accuracy: 10 });await page.waitForTimeout(5200);
await buy('nike', 'Nike', '120'); check('far away asks', await seen('No saved shop is near you'));
await btn('Save as pending pin').click(); check('pending pin works', await seen('Shop is pending'));
await settle(); await tab(page, 'Haul'); check('pending buy still counts', (await page.locator('.sum dd').first().innerText()) === '4');
await btn('Attach shop').click(); await top().locator('.item', { hasText: 'Stall B' }).click(); check('pending pin attaches', await seen('Added to Stall B'));
await settle(); check('pending list is gone', !(await page.getByText('Pending pins').count()));

// Edit, delete, undo
await page.locator('.item', { hasText: 'Nike' }).first().click(); await top().getByRole('button', { name: 'Mythic', exact: true }).click(); await top().getByLabel('Low resale (₱)').fill('9000'); check('price order is checked', await seen('This should be higher'));
await top().getByLabel('High resale (₱)').fill('12000'); await btn('Save changes').click(); await settle();
check('edit re-ranks to the top', (await page.locator('.item .grow b').first().innerText()) === 'Nike');
await page.locator('.item', { hasText: 'Nike' }).first().click(); await btn('Delete this piece').click(); await seen('Nike deleted'); await settle();
check('delete removes it', (await page.locator('.sum dd').first().innerText()) === '3'); await btn('Undo').click(); await settle(); check('undo restores it', (await page.locator('.sum dd').first().innerText()) === '4');

// Outfit builder
await btn('Build').click(); check('needs two pieces', await btn('Pick at least 2 pieces').isDisabled());
await top().getByLabel('Outfit name').fill('Friday'); for (const i of [0, 1]) await top().getByRole('checkbox').nth(i).check(); await btn('Save outfit').click(); await settle(); check('saved outfit shows', await seen('Friday'));

// Back button and history
await tab(page, 'Brands'); await page.locator('.item').first().click(); await settle(); await page.goBack(); await settle();
check('Back closes the sheet, not the tab', (await sheets().count()) === 0 && page.url().endsWith('#brands')); await page.goForward(); await settle(); check('Forward does not break it', (await sheets().count()) === 0);
await page.locator('.item').first().click(); await settle(); await page.getByRole('button', { name: 'Close' }).dblclick(); await settle(); check('double tap on Close goes back once', page.url().endsWith('#brands'), page.url());
await page.getByLabel('Search brands').fill('zzzzqq'); check('no result offers adding', await seen('No brands match'));
await page.locator('.empty').getByRole('button', { name: 'Add a brand' }).click(); await btn('Add brand').click(); check('brand form checks prices', await seen('Enter a price.'));
await top().getByLabel('Low resale (₱)').fill('100'); await top().getByLabel('High resale (₱)').fill('900'); await btn('Add brand').click(); check('own brand opens', await seen('zzzzqq added')); await settle(); await page.keyboard.press('Escape'); await settle(); check('Escape closes', (await sheets().count()) === 0);

// Patterns, shops, fit
await tab(page, 'Haul'); await btn('Patterns').click(); check('early signal is labelled', await seen('Early signal, 2 visits')); check('matrix lists shops', (await page.locator('.matrix tbody tr').count()) === 2);
await tab(page, 'Shops'); await page.locator('.pin').first().click(); check('map pin opens the shop', await seen('I am here now')); await btn('I am here now').click(); await seen('You are at'); await settle();
await tab(page, 'Fit'); for (const s of ['Hot and dry', 'Rainy', 'Cool amihan', 'Cold trip']) { await btn(s).click(); check(`looks for ${s}`, (await page.locator('.looks button').count()) >= 2); }
await btn('Check a fit').click(); await page.getByLabel('Armpit to armpit laid flat (cm)').fill('51'); check('fit gives a verdict', (await page.locator('.fitres b').innerText()).length > 2); await page.getByLabel('Armpit to armpit laid flat (cm)').fill('5'); check('silly size explained', await seen('Enter centimetres between'));
await btn('My body').click(); await page.getByLabel('Chest in cm').fill('999'); await page.keyboard.press('Enter'); await settle(); check('measurements are limited', (await page.getByLabel('Chest in cm').inputValue()) === '150');

// Backup round trip
await tab(page, 'Settings'); const [dl] = await Promise.all([page.waitForEvent('download'), btn('Export backup').click()]); const path = await dl.path(); const j = JSON.parse(readFileSync(path, 'utf8')); check('backup has the data', j.buys.length === 4 && j.stores.length === 2 && j.brands.length === 1, [j.buys.length, j.stores.length, j.brands.length]);
await btn('Delete all data').click(); await top().getByRole('button', { name: 'Delete all data' }).click(); check('delete all restarts onboarding', await seen('Know what you are holding')); await btn('Skip setup').click(); await settle();
await tab(page, 'Haul'); check('nothing is left', await seen('No finds yet today')); await tab(page, 'Settings');
await page.getByLabel('Backup file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('nope') }); check('wrong file explained', await seen('not a Ukay Scout backup'));
await page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: readFileSync(path) }); await btn('Import', { exact: true }).click(); await seen('Backup imported'); await settle(); await tab(page, 'Haul'); check('import restores it', (await page.locator('.sum dd').first().innerText()) === '4');
await page.reload(); check('data survives a reload', await seen('Friday'));
await tab(page, 'Settings'); await btn('Dark').click(); await settle(); check('dark theme applies', (await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(13, 19, 34)');
check('no console errors or outside requests', !errors.length, errors);
await finish(b);
