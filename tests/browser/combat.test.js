// Fighting in the browser (P6, flag combat): R swings the sword in your hand at what you aim
// at, holding R throws a torch, a double-tap of Shift rolls, being down shows how long you have, and holding E beside
// a friend who's down picks them up. Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');
const { WG, landNear } = require('../helpers/world');

let server, browser, page, bot;
const errors = [];
const NAME = 'fight' + Date.now().toString(36).slice(-6);
const send = m => page.evaluate(m => window.__dbg.send(m), m);
let tid = 9300;
const test_ = (what, args = {}) => send({ t: 'test', do: what, id: tid++, ...args });

before(async () => {
  server = await startServer({ env: { FEATURES: 'combat' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 640, height: 480 } });
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'low' })); } catch (e) {} });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  bot = await server.join('see');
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

test('R swings the sword in your hand the way the frog faces, wherever the camera looks (UI-5)', async () => {
  await test_('give', { inv: { sword_wood: 1 } });
  await page.waitForFunction(() => (window.__dbg.stats.slots || []).some(s => s && s.k === 'sword_wood'), null, { timeout: 10000 });
  const slot = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'sword_wood'));
  await page.keyboard.press(`Digit${slot + 1}`);
  const p = await page.evaluate(() => window.__dbg.pos()), f = await page.evaluate(() => window.__dbg.face());
  const at = { x: p.x + Math.sin(f) * 1.5, z: p.z + Math.cos(f) * 1.5 };   // in front of the frog
  await test_('spawn', { kind: 'dummy', x: at.x, z: at.z });
  await page.evaluate(({ x, z }) => window.__dbg.lookAt(x, z), { x: p.x - Math.sin(f) * 5, z: p.z - Math.cos(f) * 5 });   // the camera looks the other way
  await page.waitForTimeout(400);
  const hit = bot.next(m => m.t === 'mobhit', { timeout: 10000 });
  await page.keyboard.press('KeyR');
  assert.ok((await hit).dmg >= 6, 'hit with the sword');
  await page.waitForFunction(() => ['sword-wood', 'sword-wood-hit'].every(n => (window.__dbg.clips || []).includes(n)), null, { timeout: 5000 });   // (its whoosh, and the ring of it landing)
  assert.ok(Math.abs((await page.evaluate(() => window.__dbg.face())) - f) < .01, 'the frog did not turn to the camera');
});

test('holding R with a torch in hand throws it, and it bursts into fire', async () => {
  await test_('give', { inv: { torch: 2 } });
  await page.waitForFunction(() => (window.__dbg.stats.slots || []).some(s => s && s.k === 'torch'), null, { timeout: 10000 });
  const slot = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'torch'));
  await page.keyboard.press(`Digit${slot + 1}`);
  await page.waitForTimeout(300);
  const burst = bot.next(m => m.t === 'burst', { timeout: 10000 });
  await page.keyboard.down('KeyR');
  await page.waitForTimeout(WG.RULES.COMBAT.HEAVY.HOLD * 1000 + 250);
  await page.keyboard.up('KeyR');
  await burst;
  await page.waitForFunction(() => window.__dbg.combat().bursts > 0, null, { timeout: 3000 });
  await page.waitForFunction(() => window.__dbg.stats.inv.torch === 1, null, { timeout: 5000 });
});

test('a double-tap of Shift rolls you a few metres', async () => {
  // inland, on solid ground all round (from the beach, a roll back could be into deep water, which it won't go)
  const spot = landNear({ x: WG.SPAWN.x + 30, z: WG.SPAWN.z - 30 });
  await test_('place', spot);
  await page.waitForFunction(s => { const q = window.__dbg.pos(); return Math.hypot(q.x - s.x, q.z - s.z) < .5; }, spot, { timeout: 10000 });
  await page.waitForTimeout(300);
  const p0 = await page.evaluate(() => window.__dbg.pos());
  // both taps from inside the page: a slow headless page can take longer than the double-tap window between two key presses
  await page.evaluate(() => { for (const type of ['keydown', 'keyup', 'keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'ShiftLeft', key: 'Shift' })); });
  await page.waitForFunction(p => { const q = window.__dbg.pos(); return Math.hypot(q.x - p.x, q.z - p.z) > 1.5; }, p0, { timeout: 5000 });
});

test('down: the countdown shows; a friend down nearby: hold E to pick them up', async () => {
  await test_('down', { ms: 2500 });
  await page.waitForSelector('.downtag:not(.hidden)', { timeout: 5000 });
  assert.match(await page.textContent('.downtag'), /You're down/);
  await page.waitForSelector('.downtag.hidden', { state: 'attached', timeout: 10000 });
  await page.waitForTimeout(500);
  const p = await page.evaluate(() => window.__dbg.pos());
  await bot.test('place', { x: p.x + 1, z: p.z });
  await bot.test('down', { ms: 20000 });
  await page.waitForSelector('.revivetag:not(.hidden)', { timeout: 10000 });
  const up = bot.next(m => m.t === 'revived' && m.id === bot.id, { timeout: 10000 });
  await page.keyboard.down('KeyE');
  await up;
  await page.keyboard.up('KeyE');
  assert.deepEqual(errors, []);
});

test('a friend nearby parries: you hear the clang (public/sfx/parry)', async () => {
  const p = await page.evaluate(() => window.__dbg.pos());
  await bot.test('place', { x: p.x + 4, z: p.z });
  bot.send({ t: 'pos', x: p.x + 4, z: p.z, face: 0, moving: false, sprint: false, cam: 0 });
  await bot.test('set', { health: 100, energy: 100 });
  await bot.test('give', { inv: { sword_wood: 1 } });   // (the guard is raised with a weapon only)
  await bot.settle();
  bot.send({ t: 'select', slot: bot.me.slots.findIndex(s => s && s.k === 'sword_wood') });
  await new Promise(r => setTimeout(r, 150));
  const d = (await bot.test('spawn', { kind: 'dummy', x: p.x + 4, z: p.z + 2 }));
  const id = d.mob.id;
  const tg = await bot.next(m => m.t === 'telegraph' && m.id === id, { timeout: 8000 });
  await new Promise(r => setTimeout(r, Math.max(0, tg.ms - 120)));
  const parried = bot.next(m => m.t === 'cfx' && m.k === 'parry', { timeout: 3000 });
  bot.send({ t: 'guard', on: true });
  await parried;
  bot.send({ t: 'guard', on: false });
  await page.waitForFunction(() => (window.__dbg.clips || []).includes('parry'), null, { timeout: 5000 });
});

test('spamming guard and swing on both mouse buttons never leaves the guard or a wind-up stuck', async () => {
  await test_('give', { inv: { sword_wood: 1 } });
  await page.waitForFunction(() => (window.__dbg.stats.slots || []).some(s => s && s.k === 'sword_wood'), null, { timeout: 10000 });
  const slot = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'sword_wood'));
  await page.keyboard.press(`Digit${slot + 1}`);
  // (headless: no real pointer lock, so pretend the game has it)
  await page.evaluate(() => Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => document.getElementById('stage') }));
  await page.mouse.move(320, 240);
  const state = () => page.evaluate(() => ({ guard: window.__dbg.combat2().guard, charge: UI.heavyCharge() }));
  try {
    // guard up, swing while it's up, let the guard go before the swing (and the other way round)
    await page.mouse.down({ button: 'right' });
    await page.waitForTimeout(80);
    assert.equal((await state()).guard, true, 'the guard is up');
    for (let i = 0; i < 3; i++) {
      await page.mouse.down({ button: 'left' }); await page.waitForTimeout(40);
      await page.mouse.up({ button: 'right' }); await page.waitForTimeout(40);
      await page.mouse.down({ button: 'right' }); await page.waitForTimeout(40);
      await page.mouse.up({ button: 'left' }); await page.waitForTimeout(40);
    }
    await page.mouse.up({ button: 'right' });
    await page.mouse.down({ button: 'left' }); await page.mouse.down({ button: 'right' });
    await page.mouse.up({ button: 'left' }); await page.mouse.up({ button: 'right' });
    await page.waitForTimeout(150);
    assert.deepEqual(await state(), { guard: false, charge: 0 }, 'both buttons up: no guard, no wind-up');
  } finally {
    await page.evaluate(() => delete document.pointerLockElement);
  }
});
