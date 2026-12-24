// Usage: node e2e/layout.mjs <group>. Checks every screen for overflow, small targets and clipped text.
import { check, finish, launch, open, seed, tab, teePhoto } from './lib.mjs';
const GROUPS = {
  phones: [['se1', 320, 568, 0], ['android', 360, 740, 0], ['iphone', 390, 844, 0], ['promax', 430, 932, 0]],
  wide: [['landscape', 740, 360, 0], ['tablet', 768, 1024, 0], ['ipadland', 1180, 820, 0], ['desktop', 1440, 900, 0]],
};
const b = await launch(), tee = await teePhoto(b);
await Promise.all((GROUPS[process.argv[2]] ?? Object.values(GROUPS).flat()).map(async ([name, width, height]) => {
  const { ctx, page, errors } = await open(b, { viewport: { width, height } });
  await page.goto((await import('./lib.mjs')).URL_); await page.getByText('Skip setup').waitFor();
  const audit = async (where) => {
    await page.waitForTimeout(320);
    await page.screenshot({ path: `e2e/shots/${name}-${where}.png` });
    const bad = await page.evaluate(() => {
      const out = [], W = innerWidth, root = document.querySelector('.sheet-wrap:not(.closing):last-of-type') ?? document.body;
      if (document.documentElement.scrollWidth > W + 1) out.push('page scrolls sideways');
      for (const s of document.querySelectorAll('#main,.sheet-body,.onb')) if (s.scrollWidth > s.clientWidth + 1) out.push(`${s.className || s.id} scrolls sideways by ${s.scrollWidth - s.clientWidth}`);
      for (const e of root.querySelectorAll('button,a,input,select,summary')) {
        const r = e.getBoundingClientRect(); if (!r.width || e.closest('.chips,.scroll') || e.classList.contains('src') || e.closest('svg') || e.classList.contains('sr')) continue;
        const t = e.closest('label')?.getBoundingClientRect() ?? r, n = (e.getAttribute('aria-label') || e.textContent || e.id).slice(0, 24);
        if (r.right > W + 1 || r.left < -1) out.push(`off screen: ${n}`);
        if (Math.max(r.height, t.height) < 41.5) out.push(`small target ${Math.round(r.height)}: ${n}`);
        if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 2) out.push(`clipped: ${n}`);
      }
      return [...new Set(out)];
    });
    check(`${name} ${where}`, !bad.length, bad);
  };
  await audit('onboard1'); await page.getByText('Continue').click(); await audit('onboard2'); await page.getByText('Save & Enter Aisle Scanner').click(); await page.getByRole('navigation').waitFor();
  await seed(page); await page.reload(); await page.getByRole('navigation').waitFor();
  const shut = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(260); };
  await audit('scan'); await page.getByRole('button', { name: 'Change', exact: true }).or(page.locator('.scan-act .shopline button').first()).first().click(); await audit('picker'); await shut();
  await tab(page, 'Rarity Rankings'); await audit('rankings'); await page.getByLabel('Search brands').fill('carhartt'); await page.waitForTimeout(400); await page.locator('.rank', { hasText: 'Carhartt' }).first().click(); await audit('reference'); await shut();
  await page.locator('button.tally').click(); await audit('daily'); await page.locator('.sheet-wrap .pc').first().click(); await audit('edit-sheet'); await shut(); await shut();
  await page.locator('.warn.tap').first().click(); await audit('pending'); await shut();
  await tab(page, 'Analytics & Map'); await audit('analytics'); await page.locator('#a-days').scrollIntoViewIfNeeded(); await audit('days'); await page.getByRole('button', { name: 'Map', exact: true }).click(); await audit('map'); await page.locator('.pin').last().click({ force: true }); await audit('map-shop'); await page.getByRole('button', { name: 'Add shop' }).click(); await audit('shop-form'); await shut();
  await tab(page, 'Fitting Room'); await audit('fit-empty'); await page.getByRole('button', { name: 'My Pieces' }).click(); await page.getByRole('button', { name: 'Add your first piece' }).click(); await page.getByLabel('Photo of the piece', { exact: true }).setInputFiles({ name: 't.png', mimeType: 'image/png', buffer: tee }); await page.locator('.shot img').waitFor(); await audit('photo-form');
  await page.getByLabel('Armpit to armpit (cm)').fill('54'); await page.getByRole('button', { name: 'Save and try on' }).click(); await page.locator('.avatar image').waitFor(); await audit('fit-photo'); await page.getByRole('button', { name: 'Outfit ideas' }).click(); await audit('fit-ideas'); await page.getByRole('button', { name: 'Edit body' }).click(); await audit('body'); await shut();
  await tab(page, 'Manual'); await audit('manual'); await tab(page, 'Settings'); await audit('settings'); await page.getByRole('button', { name: 'AI search key' }).click(); await audit('aikey'); await shut();
  check(`${name} no errors`, !errors.length, errors); await ctx.close();
}));
await finish(b);
