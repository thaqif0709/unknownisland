// Fishing in the browser (P7, flag fishing): with a rod in hand on the shore, holding E casts
// (a friend sees the line), a bite shows, E hooks it into a minigame, and once it's decided
// the line comes in. Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');
const { WG, shoreSpot } = require('../helpers/world');

let server, browser, page, bot;
const errors = [];
const NAME = 'fish' + Date.now().toString(36).slice(-6);
const send = m => page.evaluate(m => window.__dbg.send(m), m);
let tid = 9600;
const test_ = (what, args = {}) => send({ t: 'test', do: what, id: tid++, ...args });

before(async () => {
  server = await startServer({ env: { FEATURES: 'fishing,mouselook' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'low' })); } catch (e) {} });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  bot = await server.join('watcher');
  await page.goto(server.base + '/?debug', { waitUntil: 'load' });
  await page.click('#tabSignup');
  await page.fill('#inName', NAME);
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

test('hold E with a rod to cast; a bite, E, a game; then the line comes in', async () => {
  const at = shoreSpot(0);
  // (a position the page sent just before can reach the server after the move and pull me
  // part of the way back, so try again until I stay there)
  const there = () => page.evaluate(s => { const q = window.__dbg.pos(); return Math.hypot(q.x - s.x, q.z - s.z) < .5; }, at);
  for (let i = 0; i < 5 && !(i && await there()); i++) { await test_('place', { x: at.x, z: at.z }); await page.waitForTimeout(700); }
  assert.ok(await there(), 'on the shore');
  await test_('give', { inv: { rod: 1 } });
  await page.waitForFunction(() => (window.__dbg.stats.slots || []).some(s => s && s.k === 'rod'), null, { timeout: 10000 });
  const slot = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'rod'));
  await page.keyboard.press(`Digit${slot + 1}`);
  await page.evaluate(({ x, z }) => window.__dbg.lookAt(x, z), { x: at.x + Math.sin(at.face) * 8, z: at.z + Math.cos(at.face) * 8 });
  await page.waitForTimeout(300);
  // in hand, not cast: a little line and bobber hang from the tip (UI-3)
  await page.waitForFunction(() => window.__dbg.fishing().dangles === 1, null, { timeout: 5000 });
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/rod-in-hand.png` });
  // hold E, let go: the cast (a friend sees the line go out)
  const seen = bot.next(m => m.t === 'fishing' && m.s === 'wait', { timeout: 10000 });
  await page.keyboard.down('KeyE');
  await page.waitForTimeout(WG.RULES.FISHING.CAST.CHARGE * 500);
  await page.keyboard.up('KeyE');
  const out = await seen;
  assert.ok(Math.hypot(out.x - at.x, out.z - at.z) > WG.RULES.FISHING.CAST.MIN - .1, 'out in the water');
  await page.waitForFunction(() => window.__dbg.fishing().lines.length === 1, null, { timeout: 5000 });
  // a bite, and E hooks it into a game
  await test_('bite', { fish: 'silverfin', game: 'trivia' });
  await page.waitForFunction(() => window.__dbg.fishing().biting, null, { timeout: 5000 });
  // a bite you can't miss: a splash, and the tag pulsing (UI-3); the hanging line is gone while cast
  assert.ok(await page.evaluate(() => window.__dbg.fishing().splashes > 0 && document.querySelector('.revivetag.bite:not(.hidden)') && window.__dbg.fishing().dangles === 0));
  if (process.env.SHOT) { await page.waitForTimeout(250); await page.screenshot({ path: `${process.env.SHOT}/bite.png` }); }
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => { const el = document.getElementById('minigame'); return !el.classList.contains('gone') && el.dataset.type === 'trivia'; }, null, { timeout: 5000 });
  await page.locator('#mgBody .mgbtn').first().click();
  await page.waitForFunction(() => /won|lost/.test(document.getElementById('mgRes').className), null, { timeout: 10000 });
  // landed or snapped, the line comes back in
  await page.waitForFunction(() => window.__dbg.fishing().lines.length === 0, null, { timeout: 5000 });
  assert.deepEqual(errors, []);
});

test('with a rod in hand the left mouse button fishes, not attacks (UI-2)', async () => {
  const at = shoreSpot(0);
  const there = () => page.evaluate(s => { const q = window.__dbg.pos(); return Math.hypot(q.x - s.x, q.z - s.z) < .5; }, at);
  for (let i = 0; i < 5 && !(i && await there()); i++) { await test_('place', { x: at.x, z: at.z }); await page.waitForTimeout(700); }
  if (!(await page.evaluate(() => (window.__dbg.stats.slots || []).some(s => s && s.k === 'rod')))) await test_('give', { inv: { rod: 1 } });
  await page.waitForFunction(() => (window.__dbg.stats.slots || []).some(s => s && s.k === 'rod'), null, { timeout: 10000 });
  const slot = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'rod'));
  if (!(await page.evaluate(() => window.UI.fishing.rod()))) await page.keyboard.press(`Digit${slot + 1}`);   // (the key toggles)
  await page.waitForFunction(() => window.UI.fishing.rod(), null, { timeout: 5000 });
  await page.mouse.click(450, 300);   // lock the pointer
  await page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 5000 });
  await page.evaluate(({ x, z }) => window.__dbg.lookAt(x, z), { x: at.x + Math.sin(at.face) * 8, z: at.z + Math.cos(at.face) * 8 });
  await page.waitForTimeout(500);
  const from = bot.messages.length;
  const seen = bot.next(m => m.t === 'fishing' && m.s === 'wait', { timeout: 10000 });
  await page.mouse.down();
  await page.waitForTimeout(WG.RULES.FISHING.CAST.CHARGE * 500);
  await page.mouse.up();
  await seen;
  await page.waitForFunction(() => window.__dbg.fishing().lines.length === 1, null, { timeout: 5000 });
  // a click while nothing bites reels it in
  await page.waitForTimeout(600);
  await page.mouse.click(450, 300);
  await page.waitForFunction(() => window.__dbg.fishing().lines.length === 0, null, { timeout: 5000 });
  assert.ok(!bot.messages.slice(from).some(m => m.t === 'fx' && /attack|heavy/.test(m.k)), 'no attack swung');
  assert.deepEqual(errors, []);
});

test('a raw fish in hand by a lit fire: E says cook, not add wood, and cooks it (UI-1)', async () => {
  const cost = WG.recipeById('campfire').cost;
  await test_('give', { inv: { ...cost, wood: cost.wood + 3, silverfin: 2 } });
  await page.waitForFunction(() => (window.__dbg.stats.inv.silverfin || 0) >= 2, null, { timeout: 10000 });
  // a fire on dry ground a step inland from the shore
  const at = shoreSpot(0), fx = at.x - Math.sin(at.face) * 3, fz = at.z - Math.cos(at.face) * 3;
  await test_('place', { x: fx - Math.sin(at.face) * 1.6, z: fz - Math.cos(at.face) * 1.6 });
  await page.waitForTimeout(700);
  await send({ t: 'build', recipe: 'campfire', x: fx, z: fz });
  await page.waitForFunction(() => window.__dbg.stats.inv.wood === 3, null, { timeout: 10000 });
  const slot = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'silverfin'));
  await page.keyboard.press(`Digit${slot + 1}`);
  await page.waitForFunction(() => /Cook the silverfin over the fire/.test(document.getElementById('prompt').textContent), null, { timeout: 10000 });
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/cook-prompt.png` });
  const raw = await page.evaluate(() => window.__dbg.stats.inv.silverfin);   // (the first test may have landed one)
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__dbg.stats.inv.cooked_fish === 1, null, { timeout: 10000 });
  await page.waitForTimeout(1500);   // (and no bite of the raw one from holding E)
  assert.equal(await page.evaluate(() => window.__dbg.stats.inv.silverfin), raw - 1, 'one cooked, none eaten raw');
  assert.equal(await page.evaluate(() => window.__dbg.stats.inv.wood), 3, 'no wood went on the fire');
  assert.deepEqual(errors, []);
});
