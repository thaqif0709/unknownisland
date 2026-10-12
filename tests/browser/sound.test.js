// Recorded sounds (UI-12): on the Landing its background loop (public/sfx/amb-landing/) plays,
// quieter at night; and the volume sliders in Settings (all, background, music, other sounds).
// Needs Chromium like smoke.test.js.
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

test('Settings: the volume sliders turn each channel down, and are remembered', async () => {
  await page.evaluate(() => window.UI.panels.open('settings'));
  await page.waitForSelector('#settings:not(.gone)');
  assert.equal(await page.locator('#volumes [data-vol]').count(), 4);
  const slide = (k, v) => page.$eval(`#volumes [data-vol="${k}"]`, (r, v) => { r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  await slide('amb', 50); await slide('music', 0); await slide('all', 80);
  assert.equal(await page.textContent('#volumes [data-vol="amb"] + .volN'), '50%');
  if (SHOT) { await page.$eval('#volumes', e => e.scrollIntoView()); await page.screenshot({ path: `${SHOT}/volumes.png` }); }
  await page.waitForFunction(() => { const v = window.__dbg.sound().vol; return v && Math.abs(v.amb - .25) < .01 && v.music < .01 && Math.abs(v.all - .64) < .01 && v.sfx > .99; }, null, { timeout: 5000 });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('unknown-island-prefs')).vol);
  assert.deepEqual(saved, { all: 80, amb: 50, music: 0, sfx: 100 });
  // turned off: the sliders dim (and the island goes quiet)
  await page.click('#sounds');
  assert.equal(await page.evaluate(() => document.getElementById('volumes').classList.contains('dim')), true);
  await page.click('#sounds');
  await page.evaluate(() => window.UI.panels.toggle('settings'));
  assert.deepEqual(errors, []);
});
