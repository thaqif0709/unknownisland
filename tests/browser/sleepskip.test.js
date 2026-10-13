// Sleeping through the night in the browser (Z1, flag sleepskip): hold V by a lit campfire at
// night, a note says who's asleep, and on your own the night passes to morning in a few seconds.
// Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');

let server, browser, page;
const errors = [];

before(async () => {
  server = await startServer({ env: { FEATURES: 'sleepskip,slots' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'low' })); } catch (e) {} });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await page.goto(server.base + '/?debug', { waitUntil: 'load' });
  await page.click('#tabSignup');
  await page.fill('#inName', 'zzz' + Date.now().toString(36).slice(-6));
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

const ns = () => page.evaluate(() => window.__dbg.nightSleep());

test('hold V by a campfire at night: asleep, the note, and morning comes in seconds', async () => {
  await page.evaluate(() => window.__dbg.send({ t: 'test', do: 'give', id: 1, inv: { wood: 10, stone: 10 } }));
  await page.waitForFunction(() => (window.__dbg.stats.inv.stone || 0) >= 10, null, { timeout: 10000 });
  const p = await page.evaluate(() => window.__dbg.pos());
  await page.evaluate(p => window.__dbg.send({ t: 'build', recipe: 'campfire', x: p.x + 1.6, z: p.z }), p);
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__dbg.send({ t: 'test', do: 'set', id: 2, time: .9 }));
  await page.keyboard.down('KeyV'); await page.waitForTimeout(1200); await page.keyboard.up('KeyV');
  await page.waitForFunction(() => window.__dbg.hero().sleeping, null, { timeout: 5000 });
  await page.waitForFunction(() => /asleep|night passes/.test(window.__dbg.nightSleep().note), null, { timeout: 5000 });
  await page.waitForFunction(() => window.__dbg.nightSleep().skip, null, { timeout: 8000 });
  await page.waitForFunction(() => /night passes. Morning/.test(document.getElementById('toast').textContent), null, { timeout: 15000 });
  await page.waitForFunction(() => !window.__dbg.hero().sleeping && window.__dbg.nightSleep().note === '', null, { timeout: 5000 });
  assert.deepEqual(errors, []);
});
