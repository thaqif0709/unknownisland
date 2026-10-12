// The chess table in the browser (flag settlement): built, its pieces stand on it; E by a stool sits
// you there and opens the board; on your own, a villager comes over to play; click a piece and where
// it goes; Esc gets you up. Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');
const WG = require('../../server/shared/world-gen');

let server, browser, page;
const errors = [];
const NAME = 'rook' + Date.now().toString(36).slice(-6);
const T = WG.SETTLEMENT.chess;
let tid = 9970;
const test_ = (k, m) => page.evaluate(m => window.__dbg.send(m), { t: 'test', id: tid++, do: k, ...m });
const ch = () => page.evaluate(() => window.__dbg.chess());

before(async () => {
  server = await startServer({ env: { FEATURES: 'slots,settlement' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'low' })); } catch (e) {} });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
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

async function goTo(at) {   // (a position sent just before can pull you back, so try until you stay: there, and still there a moment later)
  const there = () => page.evaluate(s => { const q = window.__dbg.pos(); return Math.hypot(q.x - s.x, q.z - s.z) < .5; }, at);
  for (let i = 0; i < 6; i++) {
    await test_('place', at); await page.waitForTimeout(700);
    if (await there()) { await page.waitForTimeout(1500); if (await there()) return; }
  }
  assert.fail('could not get there');
}

test('E by a stool sits you at the board; a villager comes over; click a piece and where it goes; Esc gets up', async () => {
  await test_('village', { stage: 'village' });
  await test_('projectFill', { project: 'chess', build: true });
  await test_('set', { time: .4, weather: 'clear', health: 100, hunger: 100, thirst: 100, energy: 100 });
  await test_('villagers', { come: 'all', steps: 300, celebrate: false });
  const S = T.seats[0];
  await goTo({ x: S.x - Math.sin(S.face) * .9, z: S.z - Math.cos(S.face) * .9 });
  await page.waitForFunction(() => window.__dbg.chess().pieces === 32, null, { timeout: 10000 });
  await page.waitForFunction(() => [...document.querySelectorAll('.revivetag')].some(t => !t.classList.contains('hidden') && /play chess/.test(t.textContent)), null, { timeout: 5000 });
  for (let i = 0; i < 3 && !(await ch()).open; i++) { await page.keyboard.press('KeyE'); await page.waitForTimeout(400); }
  assert.equal((await ch()).open, true, 'the board is open');
  await page.waitForFunction(() => { const c = window.__dbg.chess(); return c.view && c.view.seats[0] && c.view.seats[0].name; }, null, { timeout: 5000 });
  assert.equal(await page.isVisible('#chessAsk'), true, 'on your own you can ask a villager');
  await page.click('#chessAsk');
  await page.waitForFunction(() => { const c = window.__dbg.chess(); return c.view.seats[1] && c.view.seats[1].v; }, null, { timeout: 5000 });
  await test_('villagers', { steps: 300, celebrate: false });
  // e2, then e4: the dots show where it can go
  await page.click('#chessBoard [data-sq="12"]');
  assert.equal(await page.locator('#chessBoard .to').count(), 2, 'a pawn at home can go one or two');
  await page.click('#chessBoard [data-sq="28"]');
  await page.waitForFunction(() => window.__dbg.chess().view.moves >= 1, null, { timeout: 5000 });
  await page.waitForFunction(() => window.__dbg.chess().view.moves >= 2, null, { timeout: 10000 });   // the villager's reply
  assert.equal((await ch()).pieces >= 31, true);
  await page.keyboard.down('Escape'); await page.keyboard.down('Escape'); await page.keyboard.up('Escape');   // (held: it repeats)
  await page.waitForFunction(() => !window.__dbg.chess().open && !window.__dbg.chess().view.seats[0], null, { timeout: 5000 });
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => !document.getElementById('settings').classList.contains('gone')), false, 'Esc at the chess table doesn’t open settings');
  assert.deepEqual(errors, []);
});
