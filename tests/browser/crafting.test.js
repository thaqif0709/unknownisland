// Crafting (B): recipes as icons by kind, a page at a time; picking one shows what it needs
// and makes it. Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');

let server, browser, page;
const errors = [];
const SHOT = process.env.SHOT;   // a folder: screenshots for a look by hand
before(async () => {
  server = await startServer({ env: { FEATURES: 'slots,combat' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'low' })); } catch (e) {} });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await page.goto(server.base + '/?debug', { waitUntil: 'load' });
  await page.click('#tabSignup');
  await page.fill('#inName', 'craft' + Date.now().toString(36).slice(-6));
  await page.fill('#inPass', 'password123');
  await page.fill('#inInvite', INVITE);
  await page.click('#fAuth button[type=submit]');
  await readyAfterSignup(page);
  await page.click('#goIsland');
  await page.click('#cutSkip', { timeout: 90000 });
  await page.waitForSelector('#hud:not(.hidden)', { timeout: 90000 });
});
after(async () => {
  if (browser) await browser.close();
  if (server) await server.stop();
});
const send = m => page.evaluate(m => window.__dbg.send({ t: 'test', id: Math.floor(Math.random() * 1e6), ...m }), m);
const shot = async name => { if (SHOT) { await page.waitForTimeout(2500); await page.screenshot({ path: `${SHOT}/${name}.png` }); } };

test('B: pick a kind, pick a recipe, see what it needs, and make it', async () => {
  await send({ do: 'give', inv: { wood: 4 } });
  await page.waitForFunction(() => (window.__dbg.stats.inv.wood || 0) >= 4, null, { timeout: 10000 });
  await page.keyboard.press('KeyB');
  await page.waitForSelector('#book:not(.gone) .ctile', { timeout: 5000 });
  // a fixed page of icons, never more than 15, and the tabs filter it
  assert.ok(await page.locator('#recipes .ctile[data-recipe]').count() <= 15);
  await page.click('[data-cat="weapons"]');
  const ids = await page.$$eval('#recipes [data-recipe]', els => els.map(e => e.dataset.recipe));
  assert.ok(ids.includes('sword_wood') && !ids.includes('campfire'), `only weapons: ${ids}`);
  await page.click('[data-recipe="sword_wood"]');
  await page.waitForFunction(() => /Wooden sword/.test(document.getElementById('craftInfo').textContent), null, { timeout: 5000 });
  assert.match(await page.textContent('#craftInfo li'), /Wood\s*4 \/ 4/);
  await page.click('#craftInfo [data-build="sword_wood"]');
  await page.waitForFunction(() => (window.__dbg.stats.inv.sword_wood || 0) === 1, null, { timeout: 10000 });
  // what you carry shows it; and with nothing left to make, "only what I can make" empties the page
  await page.waitForFunction(() => document.querySelector('#craftBag img'), null, { timeout: 5000 });
  await page.check('#craftOnly');
  await page.waitForFunction(() => !document.querySelector('#recipes [data-recipe="sword_wood"]'), null, { timeout: 5000 });
  assert.deepEqual(errors, []);
});

test('I: point at a stack to see what it is and what it makes; a recipe there opens the book on it', async () => {
  await page.keyboard.press('Escape');
  await send({ do: 'give', inv: { wood: 3 } });
  await page.waitForFunction(() => (window.__dbg.stats.inv.wood || 0) >= 3, null, { timeout: 10000 });
  await page.keyboard.press('KeyI');
  await page.waitForSelector('#inventory:not(.gone) [data-bag]', { timeout: 5000 });
  const at = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'wood'));
  await page.hover(`#inventory [data-bag="${at}"]`);
  await page.waitForFunction(() => /Wood/.test(document.getElementById('bagInfo').textContent) && document.querySelector('#bagInfo [data-recipe="campfire"]'), null, { timeout: 5000 });
  assert.match(await page.textContent('#bagCount'), /of 30 slots/);
  await page.click('#bagInfo [data-recipe="campfire"]');
  await page.waitForFunction(() => window.UI.panels.isOpen('book') && document.querySelector('#recipes .ctile.sel[data-recipe="campfire"]'), null, { timeout: 5000 });
  assert.deepEqual(errors, []);
});

test('J: tabs by kind with how many found, a find\'s details, and the cloak tab', async () => {
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__dbg.previewJournal(['firefly', 'moon_moth']));
  await page.keyboard.press('KeyJ');
  await page.waitForSelector('#journal:not(.gone) .jtile', { timeout: 5000 });
  assert.ok(await page.locator('#journalBody .jtile[data-jkey]').count() <= 15, 'a page at a time');
  await page.click('[data-jtab="bugs"]');
  assert.match(await page.textContent('[data-jtab="bugs"]'), /\d+\/\d+/);
  await page.click('[data-jkey="firefly"]');
  await page.waitForFunction(() => /Firefly/.test(document.getElementById('jInfo').textContent) && /found/i.test(document.getElementById('jInfo').textContent), null, { timeout: 5000 });
  // the kinds are bookmarks out of the book's edge, the open one joined to its page
  const mark = await page.evaluate(() => { const b = document.querySelector('[data-jtab="bugs"]').getBoundingClientRect(), bk = document.querySelector('#journal .jrnl').getBoundingClientRect(); return { left: b.left - bk.right, sel: document.querySelector('[data-jtab="bugs"]').getAttribute('aria-selected') }; });
  assert.ok(mark.left < 0 && mark.left > -20, `the bookmark sticks out of the right edge (${mark.left})`);
  assert.equal(mark.sel, 'true');
  await shot('journal');
  // the cloak: a patch from a find you have can be stitched on
  await page.click('[data-jtab="cloak"]');
  await page.click('[data-jkey="patch:moon_wing"]');
  await page.waitForFunction(() => document.querySelector('#jInfo [data-patch="moon_wing"][data-on="1"]'), null, { timeout: 5000 });
  assert.match(await page.textContent('#jInfo'), /of 3/);
  await shot('journal-cloak');
  if (SHOT) { await page.setViewportSize({ width: 390, height: 800 }); await shot('journal-phone'); await page.setViewportSize({ width: 900, height: 700 }); }
  assert.deepEqual(errors, []);
});
