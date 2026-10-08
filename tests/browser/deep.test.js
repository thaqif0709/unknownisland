// The Deep in the browser (C8, flag deep): it comes in the welcome and is drawn only from
// inside it or a cave it opens into; you walk from the Landing's sea cave into it at low tide,
// are told where it leads, and the server agrees you're down there. Needs Chromium like
// smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');
const Caves = require('../../server/shared/caves');

let server, browser, page;
const errors = [];
const send = m => page.evaluate(m => window.__dbg.send(m), m);
let tid = 9950;
const test_ = (what, args = {}) => send({ t: 'test', do: what, id: tid++, ...args });

before(async () => {
  server = await startServer({ env: { FEATURES: 'streaming,bigworld,caves,slots,bosses,region-stair,region-wood,deep' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'low' })); } catch (e) {} });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await page.goto(server.base + '/?debug', { waitUntil: 'load' });
  await page.click('#tabSignup');
  await page.fill('#inName', 'deep' + Date.now().toString(36).slice(-6));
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


test('the caves are dressed (flag cavelooks): rock round every mouth, and the sea cave’s insides', async () => {
  const looks = await page.evaluate(() => window.UI.caveLooks());
  const caves = await page.evaluate(() => window.__dbg.cave().caves.filter(c => !c.deep).map(c => c.id));
  assert.deepEqual(looks.map(l => l.id).sort(), caves.sort(), 'one look per cave, none for the Deep');
  for (const l of looks) assert.ok(l.shell, `${l.id} has rock round its mouth`);
  const sea = looks.find(l => l.id === 'seacave');
  assert.ok(sea.inside > 0, 'the sea cave has its kelp, pools, stalactites and lair');
  assert.ok(sea.glow > 300, 'glow-worms on its roof, fungus at its side passage');
  assert.deepEqual(errors, []);
});

test('the tide doesn’t shut the sea cave (cavetide off): walk in at high tide, no water inside', async () => {
  await test_('time', { at: Caves.CAVE.TIDE.PHASE });   // high tide
  const N = await page.evaluate(() => window.__dbg.cave().caves.find(c => c.id === 'seacave').nodes.slice(0, 12).map(n => ({ x: n.x, z: n.z })));
  await test_('place', { x: N[0].x, z: N[0].z });
  await page.waitForTimeout(800);
  let last = null;
  for (const q of N) last = await page.evaluate(([x, z]) => window.__dbg.cave().walk(x, z), [q.x, q.z]);
  assert.notEqual(last, 'block', 'nothing stops you on the way in');
  assert.equal(await page.evaluate(() => window.__dbg.cave().in), 'seacave');
  assert.equal(await page.evaluate(() => window.__dbg.cave().level), null, 'no water in it');
  assert.deepEqual(errors, []);
});

test('from the sea cave into the Deep', async () => {
  const deep = await page.evaluate(() => { const d = window.__dbg.cave().caves.find(c => c.deep); return d && { joins: d.joins, n: d.nodes.filter(q => q.k === 0).slice(0, 10).map(q => ({ x: q.x, z: q.z })) }; });
  assert.ok(deep, 'the Deep is in the welcome');
  assert.ok(await page.evaluate(() => window.UI.deep.fungus()) > 10, 'glowing fungus along it');
  await test_('time', { at: Caves.CAVE.TIDE.PHASE + .5 });   // low tide
  await test_('set', { health: 100, hunger: 100, thirst: 100 });
  const j = deep.joins.find(q => q.cave === 'seacave');
  await test_('place', { x: j.x, z: j.z, under: 'seacave' });
  await page.waitForFunction(() => window.__dbg.cave().in === 'seacave', null, { timeout: 5000 });
  // walk along it at walking pace (the page sends where you are as you go)
  let at = { x: j.x, z: j.z };
  for (const q of deep.n.slice(1)) {
    for (let i = 1; i <= 6; i++) {
      const x = at.x + (q.x - at.x) * i / 6, z = at.z + (q.z - at.z) * i / 6;
      await page.evaluate(([x, z]) => window.__dbg.cave().walk(x, z), [x, z]);
      await page.waitForTimeout(110);
    }
    at = q;
  }
  await page.waitForFunction(() => window.__dbg.cave().in === 'deep', null, { timeout: 5000 });
  assert.match(await page.evaluate(() => document.getElementById('toast').textContent), /Deep.*Stairs/);
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => window.__dbg.cave().in), 'deep', 'the server agreed');
  assert.deepEqual(errors, []);
});
