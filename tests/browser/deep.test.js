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
// A test hook's answer (it comes back as { t: 'test', id, ... }).
const ask = (what, args = {}) => page.evaluate(([what, args, id]) => new Promise(res => {
  window.UI.net.on('test', m => { if (m.id === id) res(m); });
  window.__dbg.send({ t: 'test', do: what, id, ...args });
}), [what, args, tid++]);
// Put your frog at x, z (in a cave, with under) and make sure it stays there. A position the page sent
// just before the server moved you can arrive after it, and the server, taking it for a step from
// where it put you, pulls you most of a metre back the way you came: so place again until you stay put.
async function placeAt(x, z, under) {
  for (let i = 0; i < 5; i++) {
    await test_('place', under === undefined ? { x, z } : { x, z, under });
    await page.waitForTimeout(700);
    const ok = await page.evaluate(([x, z]) => { const p = window.__dbg.pos(); return Math.hypot(p.x - x, p.z - z) < .1; }, [x, z]);
    if (ok) { await page.waitForTimeout(300); if (await page.evaluate(([x, z]) => { const p = window.__dbg.pos(); return Math.hypot(p.x - x, p.z - z) < .1; }, [x, z])) return; }
  }
  throw new Error(`couldn't place the frog at ${x}, ${z}`);
}
// One step, as the page takes it (past the cave's checks), and tell the server at once. The page only
// sends where you are once a frame, and drawn in software here a frame can take a second: the server
// would see you several steps further in at once, not through the mouth, and put you back outside.
const step = (x, z) => page.evaluate(([x, z]) => {
  const k = window.__dbg.cave().walk(x, z), c = window.__dbg.cave().in;
  if (k !== 'block') window.__dbg.send({ t: 'pos', x, z, face: 0, moving: true, sprint: false, cam: 0, under: c || undefined });
  return k;
}, [x, z]);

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
  // The Crawler lives in the sea cave (server/mobs/crawler.js): where it happens to be lurking, it can
  // hear the frog and knock it down, dragging it off the way these tests walk. Killed, it stays gone
  // until the next day, so the walks below go the same way every time.
  for (const m of (await ask('mobs')).mobs.filter(m => m.kind === 'crawler')) await ask('mobHit', { mob: m.id, amount: 99999, source: ['fire'] });
  assert.equal((await ask('mobs')).mobs.filter(m => m.kind === 'crawler' && m.hp > 0).length, 0, 'the Crawler is gone for now');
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
  // High tide, by day. (TIDE.PHASE itself is a low tide, and at night: the Stilled come out in the fog
  // then and can knock the frog down on its way to the mouth. The tide is high a quarter of a day on.)
  await test_('time', { at: Caves.CAVE.TIDE.PHASE + .25 });
  assert.ok(Caves.tideLevel(Caves.CAVE.TIDE.PHASE + .25) >= Caves.CAVE.TIDE.HIGH - .01, 'a high tide');
  const N = await page.evaluate(() => window.__dbg.cave().caves.find(c => c.id === 'seacave').nodes.slice(0, 12).map(n => ({ x: n.x, z: n.z })));
  // walk in at walking pace, as the next test does: a jump of metres at once would be too fast for the
  // server, which puts you back outside. Now and then (about one run in eight, drawn in software) the
  // server still holds the frog a few metres from where the test put it, and pulls it back there
  // before it reaches the mouth; so it's put at the mouth and walks in again, up to three times. (The
  // tide shutting the cave would block every try: the checks below still catch that.)
  let last = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    await placeAt(N[0].x, N[0].z);
    let at = N[0];
    for (const q of N.slice(1)) {
      for (let i = 1; i <= 6; i++) {
        last = await step(at.x + (q.x - at.x) * i / 6, at.z + (q.z - at.z) * i / 6);
        await page.waitForTimeout(110);
      }
      at = q;
    }
    if (await page.evaluate(() => window.__dbg.cave().in) === 'seacave') break;
  }
  assert.notEqual(last, 'block', 'nothing stops you on the way in');
  assert.equal(await page.evaluate(() => window.__dbg.cave().in), 'seacave');
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => window.__dbg.cave().in), 'seacave', 'and the server agreed');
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
  await placeAt(j.x, j.z, 'seacave');
  await page.waitForFunction(() => window.__dbg.cave().in === 'seacave', null, { timeout: 5000 });
  // walk along it at walking pace
  let at = { x: j.x, z: j.z };
  for (const q of deep.n.slice(1)) {
    for (let i = 1; i <= 6; i++) {
      const x = at.x + (q.x - at.x) * i / 6, z = at.z + (q.z - at.z) * i / 6;
      await step(x, z);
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
