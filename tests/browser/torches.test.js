// Torches above ground in the browser (flag torchlight): a torch in hand at night lights the
// ground; G plants it, E on it takes it back. Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');

let server, browser, page;
const errors = [];
const SHOT = process.env.SHOT;   // a folder: screenshots for a look by hand
before(async () => {
  server = await startServer({ env: { FEATURES: 'torchlight,slots' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'low' })); } catch (e) {} });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await page.goto(server.base + '/?debug', { waitUntil: 'load' });
  await page.click('#tabSignup');
  await page.fill('#inName', 'torch' + Date.now().toString(36).slice(-6));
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
// Put me at `at` (the server moves me, and the page follows); try again until I stay there.
async function goTo(at) {
  for (let i = 0; i < 5; i++) {
    await send({ do: 'place', x: at.x, z: at.z });
    await page.waitForTimeout(700);
    if (await page.evaluate(s => { const q = window.__dbg.pos(); return Math.hypot(q.x - s.x, q.z - s.z) < .3; }, at)) return;
  }
  assert.fail(`could not get to ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`);
}
const shot = async name => { if (SHOT) { await page.waitForTimeout(2500); await page.screenshot({ path: `${SHOT}/${name}.png` }); } };

test('a torch at night lights the way; G plants it; E takes it back', async () => {
  await send({ do: 'time', at: .9 });
  await send({ do: 'give', inv: { torch: 2 } });
  await page.waitForFunction(() => (window.__dbg.stats.inv.torch || 0) >= 2, null, { timeout: 10000 });
  const at = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'torch'));
  await page.keyboard.press(`Digit${at + 1}`);
  await page.waitForFunction(() => window.UI && document.getElementById('toast').textContent.includes('plants it'), null, { timeout: 5000 });
  await shot('t1-in-hand');
  // plant it
  const before = await page.evaluate(() => window.__dbg.stats.inv.torch);
  for (let i = 0; i < 4 && !(await page.evaluate(() => window.UI.torches.planted().length)); i++) { await page.keyboard.press('KeyG'); await page.waitForTimeout(1500); }
  assert.equal(await page.evaluate(() => window.UI.torches.planted().length), 1, 'planted');
  assert.equal(await page.evaluate(() => window.__dbg.stats.inv.torch), before - 1);
  await shot('t2-planted');
  // step back to look at it, then take it back with E. (Moved by the server: a jump the page
  // makes itself is too fast for the server, which pulls you back out of reach. And the prompt
  // keeps its last words when it's hidden, so it must be showing.)
  const tp = await page.evaluate(() => { const t = window.UI.torches.planted()[0]; return { x: t.x, z: t.z }; });
  await goTo({ x: tp.x + 3, z: tp.z + 3 });
  await shot('t3-planted-away');
  await goTo({ x: tp.x + 1, z: tp.z });
  await page.waitForFunction(() => { const p = document.getElementById('prompt'); return !p.classList.contains('hidden') && /Take the torch/.test(p.textContent); }, null, { timeout: 10000 });
  for (let i = 0; i < 4 && (await page.evaluate(() => window.UI.torches.planted().length)); i++) { await page.keyboard.press('KeyE'); await page.waitForTimeout(1500); }
  assert.equal(await page.evaluate(() => window.UI.torches.planted().length), 0, 'taken back');
  assert.deepEqual(errors, []);
});
