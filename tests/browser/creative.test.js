// Creative mode in the browser (admins, for testing): /creative, double-tap Space to fly,
// Space rises, W flies fast where the camera looks, Shift sinks you back down to land.
// Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');

const NAME = 'cre' + Date.now().toString(36).slice(-6);
let server, browser, page;
const FLYER = 'fly' + Date.now().toString(36).slice(-6);
const errors = [];

before(async () => {
  server = await startServer({ env: { ADMINS: `${NAME},${FLYER}` } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 480, height: 360 } });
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

const cr = () => page.evaluate(() => window.__dbg.creative());
const pos = () => page.evaluate(() => window.__dbg.pos());

// how far W takes you in `ms` (headless pages draw slowly, so compare walking with flying the same way)
async function run(ms) {
  const p0 = await pos();
  await page.keyboard.down('KeyW'); await page.waitForTimeout(ms); await page.keyboard.up('KeyW');
  const p1 = await pos();
  return Math.hypot(p1.x - p0.x, p1.z - p0.z);
}

test('/creative, then double-tap Space to fly: up, fast across, and back down to land', async () => {
  const walked = await run(2000);
  await page.keyboard.press('Enter');
  await page.keyboard.type('/creative');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__dbg.creative().creative, null, { timeout: 10000 });
  await page.waitForSelector('.creativetag:not(.hidden)');
  // the double tap, sent together: two separate key presses from here can land further apart than
  // the 320 ms a double tap allows when the machine is slow (that made this test flaky)
  await page.evaluate(() => { for (const type of ['keydown', 'keyup', 'keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ' })); });
  await page.waitForFunction(() => window.__dbg.creative().flying, null, { timeout: 5000 });
  await page.keyboard.down('Space');
  await page.waitForFunction(() => window.__dbg.creative().y > 8, null, { timeout: 20000 });
  await page.keyboard.up('Space');
  const flown = await run(2000);
  assert.ok(flown > walked * 3, `much faster than walking: ${flown.toFixed(1)} m against ${walked.toFixed(1)} m`);
  // down again (and keep flying over water until there's land under you)
  await page.keyboard.down('ShiftLeft');
  await page.waitForFunction(() => !window.__dbg.creative().flying || window.__dbg.creative().y < .5, null, { timeout: 30000 });
  await page.keyboard.up('ShiftLeft');
  assert.deepEqual(errors, []);
});

test('a friend flying has their name over them, not on the ground below (UI-7)', async () => {
  const bot = await server.join('x', { username: FLYER });
  await bot.request({ t: 'chat', text: '/creative' }, m => m.t === 'chat' && m.kind === 'system');
  const p = await pos(), at = { x: p.x + 3, z: p.z + 3 };
  const fly = stand => bot.send({ t: 'pos', x: at.x, z: at.z, face: 0, moving: false, sprint: false, cam: 0, stand, pose: 'fly' });
  // where the page draws the tag, against where the frog itself is on screen
  const where = () => page.evaluate(id => {
    const r = window.__dbg.remotes().get(id), v = r.av.root.position.clone().project(window.__dbg.camera);
    const box = r.tag.getBoundingClientRect();
    return { frogY: (-v.y * .5 + .5) * innerHeight, tagY: box.bottom, shown: r.tag.style.display !== 'none' };
  }, bot.welcome.you.id);
  await page.waitForFunction(id => window.__dbg.remotes().has(id), bot.welcome.you.id, { timeout: 10000 });
  await page.evaluate(a => window.__dbg.lookAt(a.x, a.z), at);
  for (let i = 0; i < 12; i++) { fly(10); await page.waitForTimeout(150); }
  const w = await where();
  assert.ok(w.shown, 'the tag shows');
  assert.ok(w.tagY < w.frogY, `the tag is above the flying frog (tag ${w.tagY.toFixed(0)}, frog ${w.frogY.toFixed(0)})`);
  bot.close();
});
