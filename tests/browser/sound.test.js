// Recorded sounds (UI-12): on the Landing its background loop (public/sfx/amb-landing/) plays,
// quieter at night. Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');

let server, browser, page;
const errors = [];
const SHOT = process.env.SHOT;   // a folder: screenshots for a look by hand
before(async () => {
  server = await startServer({ env: { FEATURES: '' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'low' })); } catch (e) {} });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await page.goto(server.base + '/?debug', { waitUntil: 'load' });
  await page.click('#tabSignup');
  await page.fill('#inName', 'snd' + Date.now().toString(36).slice(-6));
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

const sound = () => page.evaluate(() => window.__dbg.sound().loops.find(l => l.n === 'amb-landing'));

test('on the Landing its background sound plays, and softer at night', async () => {
  await send({ do: 'time', at: .5 });
  await page.waitForFunction(() => { const l = window.__dbg.sound().loops.find(l => l.n === 'amb-landing'); return l && l.playing && l.gain > .3; }, null, { timeout: 30000 });
  const day = (await sound()).want;
  await send({ do: 'time', at: .95 });
  await page.waitForFunction(d => { const l = window.__dbg.sound().loops.find(l => l.n === 'amb-landing'); return l.want < d * .7; }, day, { timeout: 15000 });
  assert.ok((await sound()).want > 0, 'still there at night, just softer');
  assert.deepEqual(errors, []);
});
