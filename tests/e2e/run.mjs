#!/usr/bin/env node
// Browser tests for the Observatory: the 15 QA checks, at desktop and mobile sizes.
// Needs a standalone build (npm run test:e2e does it) and the playwright package with Chromium.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { start } from '../../scripts/serve.mjs';

const PORT = 4199, ORIGIN = `http://localhost:${PORT}`;
// SERVE_ROOT=/path/to/NolaDrift.com/dist tests the Observatory inside the integrated site.
const DIST = process.env.SERVE_ROOT ? new URL(`file://${process.env.SERVE_ROOT.replace(/\/?$/, '/')}`) : new URL('../../dist/', import.meta.url);
const routes = JSON.parse(readFileSync(new URL('observatory/data/routes.json', DIST)));
const data = JSON.parse(readFileSync(new URL('observatory/data/observatory.json', DIST)));
const server = await start(PORT);
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const results = [];
let consoleErrors = [];

async function check(name, fn) {
  try { await fn(); results.push(['pass', name]); console.log(`  ✓ ${name}`); }
  catch (err) { results.push(['FAIL', name, err.message]); console.log(`  ✗ ${name}\n      ${err.message.split('\n')[0]}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
async function open(viewport, path, opts = {}) {
  const ctx = await browser.newContext({ viewport, isMobile: viewport.width < 600, hasTouch: viewport.width < 600, reducedMotion: opts.reducedMotion || 'no-preference', javaScriptEnabled: opts.js !== false });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ViewTransition|Transition was aborted/.test(m.text())) consoleErrors.push(`${path}: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400 && !/favicon|does-not-exist/.test(r.url())) consoleErrors.push(`${path}: ${r.status()} ${r.url()}`); });
  page.on('pageerror', (e) => consoleErrors.push(`${path}: ${e.message}`));
  await page.goto(ORIGIN + path);
  if (opts.js !== false && path.startsWith('/observatory/') && path.split('/').length <= 3 + (path.includes('?') ? 1 : 0)) {
    await page.waitForSelector('.obs-stage[data-ready]', { timeout: 5000 }).catch(() => {});
  }
  return { page, ctx };
}
const DESK = { width: 1440, height: 900 }, TAB = { width: 820, height: 1180 }, MOB = { width: 390, height: 844 };

console.log('\nDesktop');
await check('1. homepage navigation: Explore the Drift lists The Observatory and opens', async () => {
  const { page, ctx } = await open(DESK, '/observatory/');
  if (await page.locator('.menu-btn').isVisible()) { await page.click('.menu-btn'); await page.waitForTimeout(400); }
  if (!(await page.evaluate(() => document.querySelector('.nav-d').open))) await page.click('.nav-sum');
  const link = page.locator('.nav-sub a[href="/observatory/"]');
  ok(await link.isVisible(), 'Observatory link not visible in the Explore the Drift menu');
  ok((await page.locator('.nav-sub a').allTextContents()).some((t) => t.includes('The Field Guide')), 'Field Guide missing from the menu');
  await ctx.close();
});
await check('2. landing page renders the constellation and every entry in the index', async () => {
  const { page, ctx } = await open(DESK, '/observatory/');
  ok((await page.title()).includes('The Observatory'), 'title');
  ok(await page.locator('.obs-canvas').isVisible(), 'canvas hidden');
  const ids = await page.evaluate(() => window.__observatory.visibleIds().length);
  ok(ids === data.entries.length, `map shows ${ids} of ${data.entries.length}`);
  ok(await page.locator('.obs-ix-item').count() === data.entries.length, 'index count');
  await ctx.close();
});
await check('3. every category filter updates both the map and the list', async () => {
  const { page, ctx } = await open(DESK, '/observatory/');
  for (const c of data.categories) {
    await page.click(`[data-filter="${c.id}"]`);
    const vis = await page.evaluate(() => window.__observatory.visibleIds());
    const expected = data.entries.filter((e) => e.category === c.id).map((e) => e.id);
    ok(vis.length === expected.length && vis.every((id) => expected.includes(id)), `${c.id}: map shows ${vis.length}, expected ${expected.length}`);
    const listed = await page.locator('.obs-ix-item:not([hidden])').count();
    ok(listed === expected.length, `${c.id}: list shows ${listed}`);
    ok(page.url().includes(`cat=${c.id}`), 'filter not in URL');
    await page.click(`[data-filter="${c.id}"]`); // back to all
    ok((await page.evaluate(() => window.__observatory.visibleIds().length)) === data.entries.length, 'did not return to all');
  }
  await ctx.close();
});
await check('4. search finds entries by title, tag and description and opens them', async () => {
  const { page, ctx } = await open(DESK, '/observatory/');
  await page.fill('#obs-q', 'hurdy');
  const titles = await page.locator('#obs-results [data-id]').allTextContents();
  ok(titles.some((t) => t.includes('Hollow Saint')) && titles.some((t) => t.includes('Hurdy Gurdy')), `results: ${titles.join(' | ')}`);
  ok(titles.every((t) => /Instrument|Experiment|Idea|Archive/.test(t)), 'results do not show their type');
  await page.fill('#obs-q', 'granular'); // a word only in a description/tag
  ok((await page.locator('#obs-results [data-id]').allTextContents()).some((t) => t.includes('P-6')), 'tag search');
  await page.keyboard.press('Enter');
  ok(await page.evaluate(() => window.__observatory.selected()) === 'roland-p6', 'Enter did not select');
  ok(await page.locator('[data-panel]').isVisible(), 'panel not open');
  await ctx.close();
});
await check('5. Random discovery opens a real entry', async () => {
  const { page, ctx } = await open(DESK, '/observatory/');
  await Promise.all([page.waitForURL(/\/observatory\/(instruments|experiments|ideas|archives)\/[a-z0-9-]+\/$/), page.click('[data-random]')]);
  ok(await page.locator('h1').count() === 1, 'no entry heading');
  await ctx.close();
});
await check('6. Follow a connection goes to a documented relationship', async () => {
  const { page, ctx } = await open(DESK, '/observatory/instruments/op-1/');
  const op1 = data.entries.find((e) => e.id === 'op-1');
  const allowed = op1.threads.map((t) => data.entries.find((e) => e.id === t.id).url);
  await Promise.all([page.waitForURL((u) => allowed.includes(new URL(u).pathname)), page.click('[data-follow]')]);
  await ctx.close();
});
await check(`7. all ${routes.length} routes load with a heading`, async () => {
  const { page, ctx } = await open(DESK, '/observatory/');
  for (const r of routes) {
    const res = await page.goto(ORIGIN + r);
    ok(res.status() === 200, `${r} → ${res.status()}`);
    ok((await page.locator('h1').count()) === 1, `${r} has no single h1`);
  }
  await ctx.close();
});
await check('8. related-entry navigation: panel threads and entry thread links', async () => {
  const { page, ctx } = await open(DESK, '/observatory/?focus=daath');
  ok(await page.evaluate(() => window.__observatory.selected()) === 'daath', 'focus param');
  await page.click('[data-go="op-xy"]');
  ok(await page.evaluate(() => window.__observatory.selected()) === 'op-xy', 'thread button did not move');
  await Promise.all([page.waitForURL('**/instruments/op-xy/'), page.click('[data-p-link]')]);
  await Promise.all([page.waitForURL('**/experiments/daath/'), page.click('.obs-threadlist a[href$="/daath/"]')]);
  await ctx.close();
});
await check('9. zoom (wheel, buttons) and pan (drag) move the camera', async () => {
  const { page, ctx } = await open(DESK, '/observatory/');
  await page.locator('.obs-canvas').scrollIntoViewIfNeeded();
  const box = await page.locator('.obs-canvas').boundingBox();
  const k0 = (await page.evaluate(() => window.__observatory.camera())).k;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -400);
  const k1 = (await page.evaluate(() => window.__observatory.camera())).k;
  ok(k1 > k0 * 1.3, `wheel zoom ${k0} → ${k1}`);
  await page.click('[data-zoom="out"]');
  ok((await page.evaluate(() => window.__observatory.camera())).k < k1, 'zoom-out button');
  const c0 = await page.evaluate(() => window.__observatory.camera());
  await page.mouse.move(box.x + 300, box.y + 300); await page.mouse.down();
  await page.mouse.move(box.x + 420, box.y + 360, { steps: 6 }); await page.mouse.up();
  const c1 = await page.evaluate(() => window.__observatory.camera());
  ok(Math.abs(c1.x - c0.x) > 10 && Math.abs(c1.y - c0.y) > 5, 'drag did not pan');
  await page.click('[data-reset]');
  ok(await page.evaluate(() => window.__observatory.selected()) === null, 'reset');
  await ctx.close();
});

console.log('\nMobile and tablet');
await check('10. mobile: tap a star opens the bottom sheet; pinch zooms; no sideways scroll', async () => {
  const { page, ctx } = await open(MOB, '/observatory/');
  await page.locator('#map').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const pos = await page.evaluate(() => window.__observatory.screen('ep-2350'));
  await page.touchscreen.tap(pos.x, pos.y);
  await page.waitForTimeout(500);
  ok(new URL(page.url()).pathname === '/observatory/', 'the tap fell through and opened a page');
  ok(await page.evaluate(() => window.__observatory.selected()) === 'ep-2350', 'tap did not select');
  const sheet = await page.locator('[data-panel]').boundingBox();
  ok(sheet && sheet.x >= 0 && sheet.x + sheet.width <= MOB.width + 1 && sheet.y + sheet.height <= MOB.height + 1, 'sheet outside the screen');
  const btn = await page.locator('[data-panel] .obs-threads button').first().boundingBox();
  ok(btn.height >= 44, `thread button only ${btn.height}px tall`);
  const k0 = (await page.evaluate(() => window.__observatory.camera())).k;
  await page.evaluate(() => {
    const c = document.querySelector('.obs-canvas'), r = c.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + 120;
    const ev = (type, id, x) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: cy, bubbles: true, isPrimary: id === 1 }));
    ev('pointerdown', 1, cx - 30); ev('pointerdown', 2, cx + 30);
    for (let i = 1; i <= 8; i++) { ev('pointermove', 1, cx - 30 - i * 10); ev('pointermove', 2, cx + 30 + i * 10); }
    ev('pointerup', 1, cx - 110); ev('pointerup', 2, cx + 110);
  });
  ok((await page.evaluate(() => window.__observatory.camera())).k > k0 * 1.5, 'pinch did not zoom');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'page scrolls sideways');
  await page.click('[data-close]');
  ok(!(await page.locator('[data-panel]').isVisible()), 'sheet did not close');
  await page.click('[data-view-btn="list"]');
  ok(await page.locator('.obs-ix-item').first().isVisible() && !(await page.locator('.obs-canvas').isVisible()), 'list view');
  await page.locator('.menu-btn').scrollIntoViewIfNeeded();
  await page.click('.menu-btn');
  await page.locator('#site-nav a[href="/drift/"]').waitFor({ state: 'visible', timeout: 2000 }).catch(() => {});
  ok(await page.locator('#site-nav a[href="/drift/"]').isVisible(), 'mobile menu did not open');
  ok(await page.locator('#site-nav a[href="/observatory/"]').count() === 1, 'Observatory missing from the mobile menu');
  await page.keyboard.press('Escape');
  await ctx.close();
});
await check('10b. tablet: map, filters and panel fit', async () => {
  const { page, ctx } = await open(TAB, '/observatory/?focus=the-low-way');
  ok(await page.locator('[data-panel]').isVisible(), 'panel');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sideways scroll');
  await ctx.close();
});

console.log('\nAccessibility and edge cases');
await check('11. keyboard: arrows move between stars and threads, Enter opens, Esc clears', async () => {
  const { page, ctx } = await open(DESK, '/observatory/');
  await page.focus('.obs-canvas');
  await page.keyboard.press('ArrowRight');
  const first = await page.evaluate(() => window.__observatory.selected());
  ok(first, 'ArrowRight selected nothing');
  ok((await page.locator('[data-live]').textContent()).length >= 0, 'live region');
  await page.keyboard.press('ArrowDown');
  const second = await page.evaluate(() => window.__observatory.selected());
  ok(second && second !== first, 'ArrowDown did not follow a thread');
  await page.keyboard.press('Escape');
  ok(await page.evaluate(() => window.__observatory.selected()) === null, 'Esc');
  await page.keyboard.press('ArrowRight');
  const target = await page.evaluate(() => window.__observatory.selected());
  await Promise.all([page.waitForURL(`**/${target}/`), page.keyboard.press('Enter')]);
  // the skip link and focus ring
  await page.goto(ORIGIN + '/observatory/'); await page.keyboard.press('Tab');
  ok(await page.evaluate(() => /(^|\s)(obs-skip|skip)(\s|$)/.test(document.activeElement.className)), 'skip link is not first');
  await ctx.close();
});
await check('11b. without JavaScript every entry is still listed and linked', async () => {
  const { page, ctx } = await open(DESK, '/observatory/', { js: false });
  ok(await page.locator('.obs-ix-item a').first().isVisible(), 'index hidden without JS');
  ok(await page.locator('.obs-ix-item').count() === data.entries.length, 'index incomplete');
  ok(!(await page.locator('.obs-canvas').isVisible()), 'empty canvas shown without JS');
  await ctx.close();
});
await check('12. refreshing an entry URL keeps the page', async () => {
  const { page, ctx } = await open(DESK, '/observatory/ideas/the-low-way/');
  const res = await page.reload();
  ok(res.status() === 200 && (await page.locator('h1').textContent()).includes('The Low Way'), 'reload');
  const res2 = await page.goto(ORIGIN + '/observatory/?focus=daath&cat=experiments'); ok(res2.status() === 200, 'state URL');
  await page.waitForSelector('.obs-stage[data-ready]');
  await page.reload(); await page.waitForSelector('.obs-stage[data-ready]');
  ok(await page.evaluate(() => window.__observatory.selected()) === 'daath', 'state lost on refresh');
  await ctx.close();
});
await check('13. a missing star in the URL falls back to the whole map', async () => {
  const { page, ctx } = await open(DESK, '/observatory/?focus=does-not-exist');
  ok(await page.evaluate(() => window.__observatory.selected()) === null, 'selected something');
  ok(!(await page.locator('[data-panel]').isVisible()), 'panel open');
  const res = await page.goto(ORIGIN + '/observatory/ideas/does-not-exist/'); ok(res.status() === 404, 'unknown entry should 404');
  await ctx.close();
});
await check('14. empty search results are explained on the map and in the list', async () => {
  const { page, ctx } = await open(DESK, '/observatory/');
  await page.fill('#obs-q', 'zzqqxx');
  ok((await page.locator('#obs-results').textContent()).includes('No stars match'), 'dropdown message');
  ok(await page.locator('[data-map-empty]').isVisible(), 'map message');
  await page.click('[data-view-btn="list"]');
  ok(await page.locator('[data-list-empty]').isVisible(), 'list message');
  await page.fill('#obs-q', '');
  ok(await page.locator('.obs-ix-item:not([hidden])').count() === data.entries.length, 'clearing search');
  await ctx.close();
});
await check('15. reduced motion: the camera jumps instead of gliding', async () => {
  const { page, ctx } = await open(DESK, '/observatory/', { reducedMotion: 'reduce' });
  await page.fill('#obs-q', 'daath'); await page.keyboard.press('Enter');
  ok(!(await page.evaluate(() => window.__observatory.camera().moving)), 'camera still animating');
  await ctx.close();
});

await check('no console errors on any page visited', async () => {
  ok(consoleErrors.length === 0, consoleErrors.slice(0, 5).join('\n'));
});

await browser.close(); server.close();
const failed = results.filter((r) => r[0] === 'FAIL');
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
