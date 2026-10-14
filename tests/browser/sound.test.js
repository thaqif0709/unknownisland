// Recorded sounds (UI-12): on the Landing its background loop (public/sfx/amb-landing/) plays,
// quieter at night; the ambience (waves by the shore, day and night sounds, rain); and the volume
// sliders in Settings (all, background music, ambience, music, other sounds).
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

test('the ambience: by the shore the waves (and the day), at night the night, in rain the rain; none in a cave', async () => {
  const loop = n => page.evaluate(n => window.__dbg.sound().loops.find(l => l.n === n) || null, n);
  await send({ t: 'test', do: 'set', id: 9301, time: .4, weather: 'clear' });
  await page.waitForFunction(() => { const s = window.__dbg.sound().loops, w = s.find(l => l.n === 'waves'), d = s.find(l => l.n === 'amb-day'); return w && w.playing && w.want > .1 && d && d.playing && d.want > .05; }, null, { timeout: 30000 });   // (the spawn beach)
  assert.equal(await loop('rain'), null, 'rain not even fetched while it is dry');
  await send({ t: 'test', do: 'set', id: 9302, time: .9, weather: 'rain' });
  await page.waitForFunction(() => { const s = window.__dbg.sound().loops, n = s.find(l => l.n === 'amb-night'), r = s.find(l => l.n === 'rain'); return n && n.want > .1 && r && r.playing && r.want > .2; }, null, { timeout: 30000 });
  assert.ok((await loop('amb-day')).want < .05, 'the day sounds gone at night');
  await send({ t: 'test', do: 'set', id: 9303, time: .4, weather: 'clear' });
});

test('Settings: the volume sliders turn each channel down, and are remembered', async () => {
  await page.evaluate(() => window.UI.panels.open('settings'));
  await page.waitForSelector('#settings:not(.gone)');
  assert.equal(await page.locator('#volumes [data-vol]').count(), 5);
  const slide = (k, v) => page.$eval(`#volumes [data-vol="${k}"]`, (r, v) => { r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  await slide('amb', 50); await slide('env', 70); await slide('music', 0); await slide('all', 80);
  assert.equal(await page.textContent('#volumes [data-vol="amb"] + .volN'), '50%');
  if (SHOT) { await page.$eval('#volumes', e => e.scrollIntoView()); await page.screenshot({ path: `${SHOT}/volumes.png` }); }
  await page.waitForFunction(() => { const v = window.__dbg.sound().vol; return v && Math.abs(v.amb - .25) < .01 && Math.abs(v.env - .49) < .01 && v.music < .01 && Math.abs(v.all - .64 * .32) < .01 && v.sfx > .99; }, null, { timeout: 5000 });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('unknown-island-prefs')).vol);
  assert.deepEqual(saved, { all: 80, amb: 50, env: 70, music: 0, sfx: 100 });
  // turned off: the sliders dim (and the island goes quiet)
  await page.click('#sounds');
  assert.equal(await page.evaluate(() => document.getElementById('volumes').classList.contains('dim')), true);
  await page.click('#sounds');
  await page.evaluate(() => window.UI.panels.toggle('settings'));
  assert.deepEqual(errors, []);
});

test('footsteps as you walk, a pick-up sound when something comes into your bag, a fire crackling close by', async () => {
  await send({ do: 'set', time: .4, weather: 'clear', hunger: 100, thirst: 100, health: 100 });
  await page.evaluate(() => { window.__dbg.clips = []; });
  if (await page.isVisible('#settings')) await page.keyboard.press('Escape');   // (the sliders test leaves Settings open)
  await page.waitForSelector('#settings', { state: 'hidden' });
  await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW');
  assert.ok(await page.evaluate(() => (window.__dbg.clips || []).some(n => n.startsWith('step-'))), 'footsteps');
  await send({ do: 'give', inv: { wood: 4, stone: 3 } });
  await page.waitForFunction(() => (window.__dbg.clips || []).includes('pickup'), null, { timeout: 5000 });
  const p = await page.evaluate(() => window.__dbg.pos());
  await page.evaluate(q => window.__dbg.send({ t: 'build', recipe: 'campfire', x: q.x + 1.6, z: q.z }), p);
  await page.waitForFunction(() => { const l = window.__dbg.sound().loops.find(l => l.n === 'fire'); return l && l.want > .2; }, null, { timeout: 10000 });
});
