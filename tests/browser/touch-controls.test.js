// Phone controls: on a touch screen every button is on the screen and none sits on another, held
// sideways or upright; the stick rests in the corner, pushed past its ring it runs, and let go in
// the Auto-run box it keeps you going until the left side is touched again.
// Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');

let server, browser, page, cdp;
const errors = [];
const NAME = 'thumb' + Date.now().toString(36).slice(-6);

before(async () => {
  server = await startServer({ env: { FEATURES: 'slots,combat' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  page = await ctx.newPage();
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
  cdp = await ctx.newCDPSession(page);
});
after(async () => {
  if (browser) await browser.close();
  if (server) await server.stop();
});

const BUTTONS = ['btnAct', 'btnAttack', 'btnJump', 'btnDrop', 'btnSit', 'btnBag', 'btnBook', 'btnJournal', 'btnMap', 'btnChat', 'btnCall', 'btnHood', 'btnSettings'];
const boxes = () => page.evaluate(ids => ids.map(id => { const r = document.getElementById(id).getBoundingClientRect(); return { id, x: r.left, y: r.top, w: r.width, h: r.height }; }), BUTTONS);
async function laidOut(label) {
  await page.waitForTimeout(600);
  const W = page.viewportSize().width, H = page.viewportSize().height, bs = await boxes();
  for (const b of bs) {
    assert.ok(b.w >= 38 && b.h >= 38, `${label}: ${b.id} big enough to tap (${b.w}x${b.h})`);
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H, `${label}: ${b.id} on the screen (${JSON.stringify(b)})`);
  }
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i], b = bs[j], over = a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
    assert.ok(!over, `${label}: ${a.id} and ${b.id} don't overlap`);
  }
}

test('every button on the screen and apart, sideways and upright', async () => {
  await laidOut('sideways');
  await page.setViewportSize({ width: 390, height: 844 });
  await laidOut('upright');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(400);
});

test('Sit: a tap sits you down, another stands you up', async () => {
  await page.waitForFunction(() => !window.__dbg.hop().air, null, { timeout: 10000 });
  await page.tap('#btnSit');
  await page.waitForFunction(() => window.__dbg.hero().sitting, null, { timeout: 5000 });
  assert.equal(await page.getAttribute('#btnSit', 'aria-pressed'), 'true');
  await page.tap('#btnSit');
  await page.waitForFunction(() => !window.__dbg.hero().sitting, null, { timeout: 5000 });
  assert.deepEqual(errors, []);
});

const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
const pos = () => page.evaluate(() => window.__dbg.pos());
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('the stick: run past the ring, Auto-run when let go in the box, a touch stops it', async () => {
  assert.ok(await page.evaluate(() => getComputedStyle(document.getElementById('joy')).display !== 'none'), 'the stick rests in the corner');
  await touch('touchStart', [{ x: 150, y: 300, id: 1 }]);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: 150, y: 300 - i * 12, id: 1 }]); await page.waitForTimeout(30); }
  assert.equal(await page.evaluate(() => window.__dbg.joy().run), true, 'pushed past its ring: running');
  for (let i = 7; i <= 12; i++) { await touch('touchMove', [{ x: 150, y: 300 - i * 12, id: 1 }]); await page.waitForTimeout(30); }
  assert.match(await page.getAttribute('#runLock', 'class'), /hot/, 'in the Auto-run box');
  await touch('touchEnd', []);
  await page.waitForTimeout(300);
  const a = await pos(); await page.waitForTimeout(800); const b = await pos();
  assert.ok(dist(a, b) > .5, `Auto-run keeps going with no thumb on the stick (${dist(a, b).toFixed(2)} m)`);
  await touch('touchStart', [{ x: 150, y: 300, id: 2 }]); await touch('touchEnd', []);
  await page.waitForTimeout(400);
  const c = await pos(); await page.waitForTimeout(600); const d = await pos();
  assert.ok(dist(c, d) < .05, 'a touch on the left side stops it');
  assert.deepEqual(errors, []);
});

test('every dialog fits on the screen, sideways and upright, and the game buttons step aside', async () => {
  for (const [W, H] of [[844, 390], [390, 844]]) {
    await page.setViewportSize({ width: W, height: H }); await page.waitForTimeout(500);
    for (const [name, btn] of [['settings', '#btnSettings'], ['map', '#btnMap'], ['inventory', '#btnBag'], ['book', '#btnBook'], ['journal', '#btnJournal']]) {
      await page.tap(btn);
      await page.waitForSelector(`#${name}:not(.gone)`, { timeout: 3000 });
      await page.waitForTimeout(300);
      const r = await page.evaluate(n => { const s = document.querySelector(`#${n} .sheet`).getBoundingClientRect(); return { l: s.left, t: s.top, r: s.right, b: s.bottom }; }, name);
      assert.ok(r.l >= 0 && r.t >= 0 && r.r <= W + .5 && r.b <= H + .5, `${W}x${H}: the ${name} fits (${JSON.stringify(r)})`);
      assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('touchUi')).display), 'none', `${W}x${H}: buttons hidden under the ${name}`);
      await page.tap(`#${name} .x`);
      await page.waitForSelector(`#${name}.gone`, { state: 'attached', timeout: 3000 });
    }
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(300);
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.getElementById('touchUi')).display), 'none', 'buttons back once it closes');
  assert.deepEqual(errors, []);
});

test('full screen: the Settings switch fills the screen and leaves it; the home-screen app manifest is served', async () => {
  const man = await page.evaluate(async () => { const r = await fetch('/manifest.webmanifest'); return { type: r.headers.get('content-type'), body: await r.json() }; });
  assert.match(man.type, /manifest\+json/);
  assert.equal(man.body.display, 'fullscreen');
  for (const ic of man.body.icons) assert.equal(await page.evaluate(async s => (await fetch(s)).status, ic.src), 200, ic.src);
  await page.tap('#btnSettings');
  await page.waitForSelector('#settings:not(.gone)');
  assert.equal(await page.isVisible('#fsRow'), true, 'the switch shows where the browser can do it');
  await page.tap('#fullscreen');
  await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 4000 });
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('unknown-island-prefs')).fullscreen), true, 'remembered');
  await page.tap('#fullscreen');
  await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 4000 });
  await page.tap('#settings .x');
  assert.deepEqual(errors, []);
});
