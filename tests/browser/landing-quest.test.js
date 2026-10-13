// The Landing's quest steps in the browser (flag settlement, S0 draft 5): the note while the shore
// stone's fires are defended; the humming stones (three of them, E touches one); the stakes over the
// bell (E with a shovel digs it up) and the sea drawing back when it's rung.
// Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');

let server, browser, page, b;
const errors = [];
const NAME = 'quester' + Date.now().toString(36).slice(-6);
const send = m => page.evaluate(m => window.__dbg.send(m), m);
let tid = 9850;
const test_ = (what, args = {}) => send({ t: 'test', do: what, id: tid++, ...args });
const lq = () => page.evaluate(() => window.__dbg.landingQuest());
const shot = async name => { if (process.env.SHOT) { await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.SHOT}/${name}.png` }); } };

before(async () => {
  server = await startServer({ env: { FEATURES: 'bosses,chains,settlement,building' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 900, height: 700 } });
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
  b = await server.join('helper');
  await test_('set', { time: .35, weather: 'clear', health: 100, hunger: 100, thirst: 100 });
});
after(async () => {
  if (b) b.close();
  if (browser) await browser.close();
  if (server) await server.stop();
});

// Put me at `at` (again until I stay there: a position sent just before can pull me back).
async function goTo(at) {
  const there = () => page.evaluate(s => { const q = window.__dbg.pos(); return Math.hypot(q.x - s.x, q.z - s.z) < .5; }, at);
  for (let i = 0; i < 5; i++) {
    await test_('place', { x: at.x, z: at.z });
    await page.waitForTimeout(700);
    if (await there()) return;
  }
  assert.fail(`could not get to ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`);
}
const tag = () => page.evaluate(() => { const t = [...document.querySelectorAll('.revivetag:not(.hidden)')]; return t.map(x => x.textContent).join(' | '); });

test('step 1: while the fires are defended, a note shows the time left', async () => {
  await b.test('chainAt', { region: 'landing', done: 0 });
  const stone = (await b.test('carvings')).list.find(s => s.key === 'shore');
  const site = await b.test('openGround', { x: stone.x, z: stone.z, size: 4 });
  const cx = site.i + 2, cz = site.j + 2;
  await goTo({ x: cx, z: cz + 3 });
  await b.test('place', { x: cx, z: cz });
  await b.test('give', { inv: { wood: 20, stone: 20 } });
  await b.request({ t: 'build', recipe: 'campfire', x: cx - 1.5, z: cz }, 'fire');
  await b.request({ t: 'build', recipe: 'campfire', x: cx + 1.5, z: cz }, 'fire');
  await page.waitForFunction(() => /Keep both fires burning: \d:\d\d/.test(window.__dbg.landingQuest().note), null, { timeout: 12000 });
  await shot('quest-defend');
  await b.test('sleeperReq', { evUntil: Date.now() });
  await page.waitForFunction(() => !window.__dbg.landingQuest().note, null, { timeout: 6000 });
});

test('step 3: three humming stones; E by one touches it', async () => {
  await b.test('chainAt', { region: 'landing', done: 2 });
  const stone = (await b.test('carvings')).list.find(s => s.key === 'ridge');
  await b.test('place', { x: stone.x - 2, z: stone.z });
  await goTo({ x: stone.x + 2, z: stone.z });
  await page.waitForFunction(() => { const h = window.__dbg.landingQuest().hum; return h && h.stones.length === 3; }, null, { timeout: 6000 });
  const { hum } = await lq();
  await goTo({ x: hum.stones[hum.seq[0]][0] + 1, z: hum.stones[hum.seq[0]][1] });
  assert.match(await tag(), /touch the humming stone/);
  await shot('quest-hum');
  const touched = b.next(m => m.t === 'hum' && m.ok && m.i === hum.seq[0], { timeout: 4000 });
  await page.keyboard.press('KeyE');
  await touched;
});

test('step 4: the stakes; E with a shovel digs up the bell; rung, the sea draws back', async () => {
  await test_('chainAt', { region: 'landing', done: 3 });
  await page.waitForFunction(() => { const d = window.__dbg.landingQuest().dig; return d && !d.dug; }, null, { timeout: 6000 });
  const { dig } = await lq();
  await goTo({ x: dig.x + 1.2, z: dig.z });
  assert.match(await tag(), /buried here/);
  await shot('quest-stakes');
  await test_('give', { inv: { shovel: 1 } });
  await page.waitForFunction(() => window.__dbg.stats.slots && window.__dbg.stats.slots.some(s => s && s.k === 'shovel'), null, { timeout: 5000 });
  const slot = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'shovel'));
  for (let i = 0; i < 4 && !/dig under the stakes/.test(await tag()); i++) {   // (take it in hand; a press that came too soon is tried again)
    if (/hold a shovel/.test(await tag())) await page.keyboard.press(`Digit${slot + 1}`);
    await page.waitForTimeout(800);
  }
  assert.match(await tag(), /dig under the stakes/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__dbg.landingQuest().dig && window.__dbg.landingQuest().dig.dug, null, { timeout: 5000 });
  await page.keyboard.press(`Digit${slot + 1}`);   // (put the shovel away)
  const bell = (await b.test('questFinds')).finds.find(f => f.key === 'ringing_bell');
  assert.ok(bell, 'the bell, dug up');
  for (let i = 0; i < 4 && !(await lq()).ebb; i++) {   // (until the bell is in reach on the page: it comes up just after the dig)
    await page.waitForTimeout(800);
    await page.keyboard.press('KeyE');
  }
  await page.waitForFunction(() => window.__dbg.landingQuest().ebb && window.__dbg.landingQuest().seaY < -.3, null, { timeout: 8000 });
  await shot('quest-ebb');
  assert.deepEqual(errors, []);
});
