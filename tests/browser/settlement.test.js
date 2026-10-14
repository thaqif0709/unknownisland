// The village in the browser (flag settlement, S1): it's drawn for its stage and rebuilt as the
// stage moves on; V by a seat sits you on it, facing the fire; its buildings are solid; the map
// marks it once you've been there. Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');
const WG = require('../../server/shared/world-gen');

let server, browser, page;
const errors = [];
const NAME = 'hob' + Date.now().toString(36).slice(-6);
const SITE = WG.SETTLEMENT, S = WG.RULES.SETTLEMENT;
let tid = 9850;
const test_ = (k, m) => page.evaluate(m => window.__dbg.send(m), { t: 'test', id: tid++, do: k, ...m });

before(async () => {
  server = await startServer({ env: { FEATURES: 'chains,settlement,bosses' } });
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
});
after(async () => {
  try { await test_('village', { stage: 'campfire' }); await test_('projectFill', { project: 'cookhouse', reset: true }); } catch (e) {}
  if (browser) await browser.close();
  if (server) await server.stop();
});

const v = () => page.evaluate(() => window.__dbg.village());
async function goTo(at) {   // (a position sent just before can pull you back, so try until you stay)
  for (let i = 0; i < 5; i++) {
    await test_('place', at); await page.waitForTimeout(700);
    if (await page.evaluate(s => { const q = window.__dbg.pos(); return Math.hypot(q.x - s.x, q.z - s.z) < .5; }, at)) return;
  }
  assert.fail('could not get there');
}

test('drawn for its stage, rebuilt as it grows; the map marks it once you have been there', async () => {
  await page.waitForFunction(() => window.__dbg.village && window.__dbg.village().built, null, { timeout: 10000 });
  let s = await v();
  assert.equal(s.stage, 'campfire'); assert.equal(s.seats, 0, 'a cold ring, no seats yet');
  assert.equal(s.seen, false, 'not on the map before you go there');
  await test_('set', { time: .3, weather: 'clear', health: 100, hunger: 100, thirst: 100, energy: 100 });
  await goTo({ x: SITE.x, z: SITE.z + 9 });
  await page.waitForFunction(() => window.__dbg.village().seen, null, { timeout: 5000 });
  await test_('village', { stage: 'camp' });
  await page.waitForFunction(n => window.__dbg.village().seats === n, S.SEATS.camp, { timeout: 5000 });
  await test_('village', { stage: 'home' });
  await page.waitForFunction(n => window.__dbg.village().seats === n && window.__dbg.village().blockers > 8, S.SEATS.settlement, { timeout: 5000 });
  // its buildings stand as high as they're built (381): glide over them, land on top
  const st = await page.evaluate(() => window.__dbg.solidTops());
  const tall = st.tops.filter(t => t != null && t > .5 && t < 12);
  assert.ok(tall.length > 8, `the village's blockers have heights (${JSON.stringify(st.tops.slice(0, 12))})`);
  assert.ok(st.took.village < 1500, `measured quickly enough (${st.took.village} ms)`);
});

test('V by a seat sits you on it, facing the fire', async () => {
  const seat = SITE.seats[0];
  await goTo({ x: seat.x + .7, z: seat.z + .7 });
  await page.waitForFunction(() => !window.__dbg.hop().air, null, { timeout: 5000 });   // (you can't sit in the air)
  await page.waitForTimeout(300);
  await goTo({ x: seat.x + .7, z: seat.z + .7 });   // (still there: a late position can pull you back)
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(400);
  const p = await page.evaluate(() => ({ ...window.__dbg.pos(), y: window.__dbg.hop().y }));
  assert.ok(Math.hypot(p.x - seat.x, p.z - seat.z) < .05, `on the seat (${JSON.stringify(p)} ${JSON.stringify(await page.evaluate(() => window.__dbg.why()))})`);
  assert.ok(Math.abs(p.y - S.SEAT_TOP) < .02, 'up on the log');
  await page.keyboard.press('KeyV');
  assert.deepEqual(errors, []);
});

test('E at a project site gives to it; E at the storehouse opens it, to put things in (S2)', async () => {
  await page.waitForFunction(() => window.__dbg.projects && window.__dbg.projects().built, null, { timeout: 5000 });
  // the Cooking Shelter's site: E gives what you carry that it needs, and its totals change
  await test_('villagers', { come: 'hob' });   // (Hob stakes out the Cooking Shelter's site)
  await test_('give', { inv: { wood: 7, clay: 2 } });
  await goTo({ x: SITE.table.x + 1.5, z: SITE.table.z + 1.5 });
  await page.waitForFunction(() => window.__dbg.projects().near === 'cookhouse', null, { timeout: 5000 });
  assert.match(await page.textContent('.revivetag:not(.hidden)'), /give to The Cooking Shelter/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => { const c = window.__dbg.projects().list.find(p => p.id === 'cookhouse'); return c.have.wood === 7 && c.have.clay === 2; }, null, { timeout: 5000 });
  // the storehouse: E opens it, Put 1 puts one stone in
  await test_('give', { inv: { stone: 3 } });
  await goTo({ x: SITE.store.x + 1.2, z: SITE.store.z });
  await page.waitForFunction(() => window.__dbg.projects().store_near, null, { timeout: 5000 });
  await page.keyboard.press('KeyE');
  await page.waitForSelector('#storehouse:not(.gone)', { timeout: 3000 });
  await page.click('#storeMine [data-k="stone"][data-n="1"]');
  await page.waitForFunction(() => window.__dbg.projects().store.stone === 1, null, { timeout: 5000 });
  await page.waitForSelector('#storeIn [data-k="stone"]', { timeout: 3000 });
  await page.click('#storehouse .x');
  await page.waitForSelector('#storehouse.gone', { state: 'attached', timeout: 3000 });   // (the × closes it)
  await test_('projectFill', { project: 'cookhouse', reset: true });
  assert.deepEqual(errors, []);
});

test('villagers (S3): drawn with their name tag, and E beside one makes them talk', async () => {
  await test_('set', { time: .35, weather: 'clear' });
  await test_('village', { stage: 'settlement' });
  await test_('villagers', { come: 'hob', steps: 120 });
  await goTo({ x: SITE.x, z: SITE.z + 9 });   // (they're only sent near the village)
  await page.waitForFunction(() => { const h = window.__dbg.villagers().find(v => v.id === 'hob'); return h && h.shown; }, null, { timeout: 8000 });
  const h = (await page.evaluate(() => window.__dbg.villagers())).find(v => v.id === 'hob');
  await goTo({ x: h.x + 1.2, z: h.z });
  await page.waitForFunction(() => window.__dbg.villagers().find(v => v.id === 'hob').near, null, { timeout: 5000 });
  assert.match(await page.textContent('.revivetag:not(.hidden)'), /talk to Hob/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__dbg.villagers().find(v => v.id === 'hob').bubble, null, { timeout: 5000 });
  assert.match(await page.textContent('.villtag'), /Hob/);
  await test_('villagers', { come: 'none' });
  await page.waitForFunction(() => !window.__dbg.villagers().length, null, { timeout: 5000 });
  assert.deepEqual(errors, []);
});

test('the village lights itself when it gets dark, one light after another, and goes dark by day', async () => {
  await test_('village', { stage: 'home' });
  await test_('set', { time: .45, weather: 'clear' });
  await page.waitForFunction(() => { const L = window.__dbg.villageLights(); return L.list.length > 5 && L.list.every(l => l.k === 0); }, null, { timeout: 60000 });
  await test_('set', { time: .9 });
  // a moment after dark, some are lit and some not yet
  await page.waitForFunction(() => window.__dbg.villageLights().list.some(l => l.k > 0), null, { timeout: 12000 });
  const early = (await page.evaluate(() => window.__dbg.villageLights())).list;
  assert.ok(early.some(l => l.k === 0), 'not all at once: ' + JSON.stringify(early));
  // (the fade runs on frame time, and a headless browser draws few frames: give it a while)
  await page.waitForFunction(() => window.__dbg.villageLights().list.every(l => l.k === 1), null, { timeout: 60000 });
  await test_('set', { time: .45 });
  await test_('village', { stage: 'campfire' });
  assert.deepEqual(errors, []);
});
