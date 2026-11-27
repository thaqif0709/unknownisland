// Browser smoke tests: the game loads without errors, you can sign up, skip the intro,
// jump and sit. Needs Playwright's Chromium (`npx playwright install chromium`), or set
// CHROMIUM_PATH to a Chromium or Chrome that's already installed.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');

let server, browser, page, bot;
const errors = [];

before(async () => {
  server = await startServer({ env: { FEATURES: 'grass3,painted' } });   // (with the grass field and the painted style: the helper leaves them out otherwise)
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  // script errors count; a font or icon that fails to download doesn't
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  bot = await server.join('bot');   // another player, to see what the browser sends
});
after(async () => {
  if (browser) await browser.close();
  if (server) await server.stop();
});

const name = 'web' + Date.now().toString(36).slice(-6);

test('the page loads without errors', async () => {
  await page.goto(server.base + '/?debug', { waitUntil: 'load' });
  await page.waitForSelector('#fAuth');
  assert.deepEqual(errors, []);
});

test('signing up and skipping the intro reaches the island', async () => {
  const seen = bot.next(m => m.t === 'join' && m.player.name === name, { timeout: 240000 });
  await page.click('#tabSignup');
  await page.fill('#inName', name);
  await page.fill('#inPass', 'password123');
  await page.fill('#inInvite', INVITE);
  await page.click('#fAuth button[type=submit]');
  await readyAfterSignup(page);
  await page.click('#goIsland');
  await page.click('#cutSkip', { timeout: 90000 });
  await page.waitForSelector('#hud:not(.hidden)', { timeout: 90000 });
  await seen;
  const state = await page.evaluate(() => window.__dbg.why().state);
  assert.equal(state, 'play');
  assert.deepEqual(errors, []);
});

test('jumping: the other players see the hop', async () => {
  const seen = bot.next(m => m.t === 'jump', { timeout: 10000 });
  await page.keyboard.down('Space');
  await page.waitForTimeout(120);
  await page.keyboard.up('Space');
  await seen;
  assert.deepEqual(errors, []);
});

test('sitting down and getting up', async () => {
  await page.waitForFunction(() => !window.__dbg.hop().air, null, { timeout: 40000 });   // landed (slowly, where it's drawn in software)
  const sat = bot.next(m => m.t === 'sit' && m.on === true, { timeout: 10000 });
  await page.keyboard.press('KeyV');
  await sat;
  assert.equal(await page.evaluate(() => window.__dbg.hero().sitting), true);
  const stood = bot.next(m => m.t === 'sit' && m.on === false, { timeout: 10000 });
  await page.keyboard.press('KeyV');
  await stood;
  assert.equal(await page.evaluate(() => window.__dbg.hero().sitting), false);
  assert.deepEqual(errors, []);
});

test('the opening film plays through every scene and hands back to play', async () => {
  if (!await page.evaluate(() => window.WorldGen.feature('intro2'))) return;
  await page.evaluate(() => window.__dbg.startCut(true));
  await page.waitForFunction(() => window.__dbg.cut().on && window.__dbg.cut().cine, null, { timeout: 10000 });
  for (const T of [2, 12, 18, 26, 38, 48, 57]) {   // one moment in each scene
    await page.evaluate(T => window.__dbg.cutJump(T), T);
    await page.waitForTimeout(250);
    assert.ok(await page.evaluate(() => window.__dbg.cut().on), `still playing at ${T} s`);
  }
  await page.evaluate(() => window.__dbg.cutJump(59.8));
  await page.waitForFunction(() => !window.__dbg.cut().on, null, { timeout: 10000 });
  await page.waitForSelector('#hud:not(.hidden)', { timeout: 10000 });
  assert.equal(await page.evaluate(() => window.__dbg.hero().root.visible), true);
  assert.deepEqual(errors, []);
});

test('the painted style is on: its shading and its brushstroke filter compile and draw', async () => {
  if (!await page.evaluate(() => window.WorldGen.feature('painted'))) return;
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.UI.painted.on()), true);
  assert.deepEqual(errors, []);   // (a shader that fails to compile logs an error)
});

test('the grass is one field of blades round you (and the old clumps are gone)', async () => {
  if (!await page.evaluate(() => window.WorldGen.feature('grass3'))) return;
  await page.evaluate(() => window.UI.grassField.fill());
  await page.waitForTimeout(500);
  const g = await page.evaluate(() => ({ blades: window.UI.grassField.count(), cells: window.UI.grassField.live.size, old: window.UI.grass.meshes() }));
  assert.ok(g.cells > 50, `cells round you: ${g.cells}`);
  assert.ok(g.blades > 0, 'blades growing');
  assert.equal(g.old, 0, 'the old grass clumps are not drawn');
  assert.deepEqual(errors, []);
});

test('the grass field is drawn in tiles, and only the tiles in view', async () => {
  if (!await page.evaluate(() => window.WorldGen.feature('grass3'))) return;
  const g = await page.evaluate(() => ({ ...window.UI.grassField.tiles(), blades_all: window.UI.grassField.count() }));
  assert.ok(g.all > 1, `tiles: ${g.all}`);
  assert.ok(g.drawn <= g.all && g.blades <= g.blades_all, JSON.stringify(g));
});

test('wildlife: creatures have proper models, face the way they go, and a glow hides behind what stands in front', async () => {
  if (!await page.evaluate(() => window.WorldGen.feature('wildlife'))) return;
  const at = await page.evaluate(() => window.__dbg.pos());
  const keys = ['sunwing', 'stag_beetle', 'ghost_crab', 'sand_lizard', 'shore_gull', 'firefly', 'orb_spider'];
  for (const [i, key] of keys.entries()) await bot.test('bug', { key, x: at.x + 3 + i * .5, z: at.z - 3 });
  await page.waitForFunction(n => window.__dbg.wild().filter(w => w.parts >= 2 && w.x != null).length >= n, keys.length, { timeout: 60000 });
  const all = await page.evaluate(() => window.__dbg.wild());
  for (const key of keys) {   // (there may be others of its kind about: the one by its spot)
    const sx = at.x + 3 + keys.indexOf(key) * .5, sz = at.z - 3, d = q => Math.hypot(q.x - sx, q.z - sz);
    const w = all.filter(q => q.key === key).sort((p, q) => d(p) - d(q))[0];
    assert.ok(w && w.parts >= 2, `${key}: ${JSON.stringify(w)}`); assert.ok(d(w) < 1.25, `${key} stays by its spot (${d(w).toFixed(2)} m)`);
  }
  assert.ok(await page.evaluate(() => window.__dbg.glowBugs().some(g => g.key === 'firefly')), 'the firefly has its glow');
  await page.waitForTimeout(1500);
  assert.deepEqual(errors, []);   // (the models, their wing textures and the glow's depth check all compile and draw)
});

test('under the sea: the reef grows from the seed, and its creatures have models', async () => {
  if (!await page.evaluate(() => window.WorldGen.feature('seafloor'))) return;
  const r = await page.evaluate(() => {
    const W = window.WorldGen; let reef = null;
    for (let x = -300; x <= 300 && !reef; x += 8) for (let z = 100; z <= 500 && !reef; z += 8) if (W.heightAt(x, z) < -3 && W.seaShape(x, z).reef > .9) reef = { x, z };
    const a = window.UI.seaLife.cellAt(reef.x, reef.z), b = window.UI.seaLife.cellAt(reef.x, reef.z);
    return { reef, n: a.length, same: JSON.stringify(a) === JSON.stringify(b), kinds: [...new Set(a.map(i => i[0]))], looks: ['clownfish', 'sea_turtle', 'moon_jelly', 'anglerfish', 'manta_ray'].every(k => window.UI.wildLooks[k] && window.UI.wildLooks[k].sea) };
  });
  assert.ok(r.n >= 5 && r.same && r.looks, JSON.stringify(r));
  // sculpted skins face outward (inside-out, the near side is culled and you see through to the far eye)
  const inward = await page.evaluate(() => {
    const bad = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), cen = new THREE.Vector3();
    for (const k of ['clownfish', 'blue_tang', 'sea_turtle', 'anglerfish', 'shore_gull', 'sand_lizard']) {
      const g = new THREE.Group(); window.UI.wildLooks[k].make(g, window.UI.wildKit); g.updateMatrixWorld(true);
      g.traverse(o => {
        if (!o.isMesh || o.material.side !== THREE.FrontSide || !o.geometry.index || o.geometry.index.count < 150) return;
        const P = o.geometry.attributes.position, I = o.geometry.index, W = o.matrixWorld; new THREE.Box3().setFromObject(o).getCenter(cen);
        let out = 0, inn = 0;
        for (let t = 0; t < I.count; t += 3) { a.fromBufferAttribute(P, I.getX(t)).applyMatrix4(W); b.fromBufferAttribute(P, I.getX(t + 1)).applyMatrix4(W); c.fromBufferAttribute(P, I.getX(t + 2)).applyMatrix4(W); n.crossVectors(b.clone().sub(a), c.clone().sub(a)); if (n.dot(a.add(b).add(c).multiplyScalar(1 / 3).sub(cen)) >= 0) out++; else inn++; }
        if (inn > out) bad.push(k);
      });
    }
    return bad;
  });
  assert.deepEqual(inward, [], 'no skin is inside-out');
  assert.deepEqual(errors, []);
});

test('the night folk are drawn, their eyes shine, and each has a voice', async () => {
  if (!await page.evaluate(() => window.WorldGen.feature('nightfolk'))) return;
  const at = await page.evaluate(() => window.__dbg.pos());
  await bot.test('set', { time: .95, weather: 'clear' });   // (they're gone by day)
  const ids = [];
  for (const [i, kind] of ['leshy', 'shuck', 'draugr', 'fetch'].entries()) ids.push((await bot.test('spawn', { kind, x: at.x + 14 + i * 2, z: at.z - 10 - i * 2 })).mob.id);
  await page.waitForFunction(ids => ids.every(id => { const m = window.UI.mobs.all().get(id); return m && m.mesh.userData.nf && window.UI.nightfolk.halos.has(id); }), ids, { timeout: 60000 });
  await page.waitForFunction(() => ['leshy', 'shuck', 'draugr'].every(k => window.UI.nightfolk.heard.includes(k)), null, { timeout: 60000 });
  for (const id of ids) await bot.test('mobHit', { mob: id, amount: 999, source: ['sword'] });
  await page.waitForFunction(ids => ids.every(id => !window.UI.mobs.all().has(id) && !window.UI.nightfolk.halos.has(id)), ids, { timeout: 60000 });   // (gone, and their eye-glows with them)
  await bot.test('set', { time: .51, weather: 'clear', health: 100 });
  assert.deepEqual(errors, []);
});

test('life in the air: leaves and gulls by day, a shooting star at night; cloud shadows by day only', async () => {
  // by day
  await page.waitForFunction(() => { const a = window.__dbg.ambient(); return a.k > .9 && a.leaves && a.gulls && a.pollen; }, null, { timeout: 90000 });
  await page.waitForFunction(() => window.__dbg.post().cloudSh > .05, null, { timeout: 90000 });
  // at night: no gulls, no pollen, no cloud shadows; a shooting star can fall
  await bot.test('set', { time: .98, weather: 'clear' });
  await page.waitForFunction(() => { const a = window.__dbg.ambient(); return !a.gulls && !a.pollen && window.__dbg.post().cloudSh < .02; }, null, { timeout: 90000 });
  const before = await page.evaluate(() => window.__dbg.ambient().stars);
  await page.evaluate(() => window.__dbg.ambient().shoot(true));
  assert.equal(await page.evaluate(() => window.__dbg.ambient().stars), before + 1);
  await page.waitForFunction(() => !window.__dbg.ambient().star, null, { timeout: 90000 });   // (and it burns out)
  await bot.test('set', { time: .51, weather: 'clear' });
  await page.waitForFunction(() => window.__dbg.ambient().gulls, null, { timeout: 90000 });
  assert.deepEqual(errors, []);
});
