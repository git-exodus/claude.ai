/* Drives the built page in Chromium at phone size: tabs, ticking steps, counter, form, saving.
 * Run: node tests/test-ui.js [screenshot-dir]  (needs a prior `python3 build.py`) */
'use strict';
const path = require('path');
const { chromium } = require('playwright');

const PAGE = 'file://' + path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'assets', 'index.html');
const SHOTS = process.argv[2] || null;
let checks = 0, fails = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('FAIL: ' + m); } };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(PAGE);
  const shot = async name => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: false }); };

  // Pattern tab
  ok(await page.locator('#summary .facts').count() === 1, 'summary shown');
  ok((await page.textContent('#summary')).includes('84 M'), 'collar cast-on 84 M in summary');
  ok(await page.locator('details.sec').count() === 13, 'basics + 10 sections + round map + round plan');
  ok(await page.locator('#summary svg.schema').count() === 1, 'schematic drawn');
  await shot('1-anleitung');
  await page.click('details[data-sec="herring"] > summary');
  ok(await page.locator('details[data-sec="herring"] .chart rect').count() === 37 * 8, 'chart has 37 x 8 cells');
  ok(await page.locator('details[data-sec="herring"] .chart line').count() === 4 * 4 * 8, 'half of the strip cells are purl (dash), separators knit');
  ok(await page.locator('details[data-sec="setup"] svg.band').count() === 1, 'round division drawn');
  ok(await page.locator('details[data-sec="round"] svg.round').count() === 1, 'rounding drawn');
  await page.locator('details[data-sec="herring"]').scrollIntoViewIfNeeded();
  await shot('2-fischgraet');
  await page.click('details[data-sec="herring"] .step >> nth=0');
  ok(await page.locator('details[data-sec="herring"] .step.done').count() === 1, 'step ticked');
  ok((await page.textContent('details[data-sec="herring"] .count')) === '1/' + (await page.locator('details[data-sec="herring"] .step').count()), 'tick count');

  // Counter tab
  await page.click('.tabs button[data-tab="counter"]');
  ok((await page.textContent('#c-label')).startsWith('Kragen Rd 1 von 46'), 'counter starts at collar');
  for (let i = 0; i < 46; i++) await page.click('#c-next');
  ok((await page.textContent('#c-label')) === 'Rd 1', 'after collar: body round 1');
  ok((await page.textContent('#c-text')).includes('Einteilungsrunde'), 'set-up round text');
  await page.click('#c-prev');
  ok((await page.textContent('#c-label')).startsWith('Kragen Rd 46'), 'counter back');
  await page.click('#c-next');
  await page.selectOption('#c-jump', { label: 'Beinlöcher (Schritt 89)' });
  ok((await page.textContent('#c-text')).includes('19 M abketten'), 'jump to leg holes');
  ok(await page.locator('#c-pics svg.band').count() === 1 && await page.locator('#c-pics svg.map').count() === 1, 'counter shows band and map');
  ok(await page.locator('#c-pics .chart').count() === 1, 'counter shows chart in a panel round');
  await shot('3-zaehler');

  // Form tab
  await page.click('.tabs button[data-tab="size"]');
  ok(await page.locator('#form input').count() === 11, 'eleven inputs');
  await shot('4-masse');
  await page.fill('input[name="neck"]', '36');
  await page.click('.tabs button[data-tab="guide"]');
  ok((await page.textContent('#summary')).includes('100 M'), 'neck 36 cm -> 100 M cast-on');
  await page.click('.tabs button[data-tab="size"]');
  await page.fill('input[name="chest"]', '20');
  ok(await page.isVisible('#errors'), 'bad value shows an error');
  ok(await page.locator('svg.schema, svg.map, svg.band').count() === 0, 'no drawings with bad values');
  await page.fill('input[name="chest"]', '47');
  ok(!(await page.isVisible('#errors')), 'error gone again');

  // Saved across reloads
  await page.reload();
  ok((await page.inputValue('input[name="neck"]')) === '36', 'measurement saved');
  ok(await page.locator('details[data-sec="herring"] .step.done').count() === 1, 'tick saved');
  await page.click('.tabs button[data-tab="counter"]');
  ok((await page.textContent('#c-label')).includes('Rd'), 'counter position saved');

  // Back button hook
  ok(await page.evaluate(() => window.__back()) === true, 'back goes to pattern tab');
  ok(await page.evaluate(() => window.__back()) === false, 'back on pattern tab closes');
  await page.click('.tabs button[data-tab="size"]');
  await page.click('#reset');
  ok((await page.inputValue('input[name="neck"]')) === '30', 'reset to start values');

  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await browser.close();
  console.log('UI: ' + checks + ' checks, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
