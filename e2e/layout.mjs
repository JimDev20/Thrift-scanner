// Usage: node e2e/layout.mjs <group>. Checks every screen for overflow, small targets and clipped text.
import { check, finish, launch, open, seed, skip, tab } from './lib.mjs';
const GROUPS = {
  phones: [['se1', 320, 568, 'light'], ['android', 360, 740, 'dark'], ['iphone', 390, 844, 'light'], ['promax', 430, 932, 'dark']],
  wide: [['landscape', 740, 360, 'dark'], ['tablet', 768, 1024, 'light'], ['ipadland', 1180, 820, 'light'], ['desktop', 1440, 900, 'dark']],
};
const b = await launch();
await Promise.all((GROUPS[process.argv[2]] ?? Object.values(GROUPS).flat()).map(async ([name, width, height, theme]) => {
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
        const r = e.getBoundingClientRect(); if (!r.width || e.closest('.chips,.scroll') || e.closest('svg') || e.classList.contains('sr')) continue;
        const t = e.closest('label')?.getBoundingClientRect() ?? r, n = (e.getAttribute('aria-label') || e.textContent || e.id).slice(0, 24);
        if (r.right > W + 1 || r.left < -1) out.push(`off screen: ${n}`);
        if (Math.max(r.height, t.height) < 41.5) out.push(`small target ${Math.round(r.height)}: ${n}`);
        if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 2) out.push(`clipped: ${n}`);
      }
      return [...new Set(out)];
    });
    check(`${name} ${where}`, !bad.length, bad);
  };
  await audit('onboard1'); await page.getByText('Continue').click(); await audit('onboard2'); await page.getByText('Continue').click(); await audit('onboard3'); await page.getByText('Start scanning').click(); await page.getByRole('navigation').waitFor();
  await seed(page, theme); await page.reload(); await page.getByRole('navigation').waitFor();
  await audit('scan');
  await tab(page, 'Brands'); await audit('brands'); await page.locator('.item', { hasText: 'Carhartt' }).first().click(); await audit('brand-sheet'); await page.keyboard.press('Escape'); await page.waitForTimeout(260);
  await tab(page, 'Haul'); await audit('haul'); await page.locator('.item').first().click(); await audit('edit-sheet'); await page.keyboard.press('Escape'); await page.waitForTimeout(260); await page.getByText('Patterns').click(); await audit('patterns');
  await tab(page, 'Shops'); await audit('shops'); await page.getByRole('button', { name: 'Add a shop' }).click(); await audit('shop-form'); await page.keyboard.press('Escape'); await page.waitForTimeout(260);
  await tab(page, 'Fit'); await audit('fit'); await page.getByText('My body').click(); await audit('body');
  await tab(page, 'Guide'); await audit('guide'); await tab(page, 'Settings'); await audit('settings');
  check(`${name} no errors`, !errors.length, errors); await ctx.close();
}));
await finish(b);
