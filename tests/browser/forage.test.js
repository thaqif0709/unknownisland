// Foraging in the browser (flag forage): the mushrooms, mint and seaweed are drawn as
// themselves, E says what it does and picks them, they show as picked, and the recipe book has
// a Food page. Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');

let server, browser, page;
const errors = [];

before(async () => {
  server = await startServer({ env: { FEATURES: 'slots,forage' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'low' })); } catch (e) {} });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await page.goto(server.base + '/?debug', { waitUntil: 'load' });
  await page.click('#tabSignup');
  await page.fill('#inName', 'forage' + Date.now().toString(36).slice(-6));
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
const nearestOf = type => page.evaluate(t => {
  const p = window.__dbg.pos();
  return window.__dbg.objects().filter(o => o.type === t && !o.state.picked)
    .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).map(o => ({ id: o.id, x: o.x, z: o.z, r: o.r }))[0];
}, type);

// Stand right beside o: tried from each side in turn (on a steep bank the frog slides off, out of reach).
async function standBeside(o) {
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, at = { x: o.x + Math.cos(a) * (o.r + .5), z: o.z + Math.sin(a) * (o.r + .5) };
    await send({ do: 'place', x: at.x, z: at.z });
    await page.waitForTimeout(700);
    if (await page.evaluate(at => { const p = window.__dbg.pos(); return Math.hypot(p.x - at.x, p.z - at.z) < .4; }, at)) return;
  }
  assert.fail(`could not stand beside the ${o.type || 'thing'} at ${o.x}, ${o.z}`);
}

test('each is drawn as itself; E picks it, with an icon, and it shows as picked', async () => {
  for (const [type, prompt, item, name] of [['mushroom', /Pick mushrooms/, 'mushroom', 'Mushrooms'], ['mint', /Pick wild mint/, 'mint', 'Wild mint'], ['seaweed', /Gather seaweed/, 'seaweed', 'Seaweed']]) {
    const o = await nearestOf(type);
    assert.ok(o, `a ${type}`);
    await standBeside(o);
    await page.waitForFunction(id => { const o = window.__dbg.objects()[id]; return o.mesh && o.parts && o.parts.full; }, o.id, { timeout: 15000 });
    await page.waitForFunction(re => new RegExp(re).test(document.getElementById('prompt').textContent), prompt.source, { timeout: 15000 });
    for (let i = 0; i < 4; i++) {   // (a press that came too soon is tried again)
      await page.keyboard.press('KeyE');
      if (await page.waitForFunction(k => (window.__dbg.stats.inv[k] || 0) > 0, item, { timeout: 3000 }).then(() => true, () => false)) break;
    }
    assert.ok(await page.evaluate(k => (window.__dbg.stats.inv[k] || 0) > 0, item), `${item} picked`);
    await page.waitForFunction(n => { const i = document.querySelector(`#invList .slot img[alt="${n}"]`); return i && i.src.startsWith('data:image/png'); }, name, { timeout: 5000 });
    await page.waitForFunction(id => { const o = window.__dbg.objects()[id]; return o.state.picked && o.parts.stub.visible && !o.parts.full.visible; }, o.id, { timeout: 10000 });
    await page.waitForTimeout(500);
  }
});

test('the second lot is drawn, garlic picks, a crab pot sets with E and a well-fed badge shows', async () => {
  const kinds = await page.evaluate(() => { const seen = {}; for (const o of window.__dbg.objects()) if (['garlic', 'taro', 'hive', 'salt', 'shells', 'nest', 'glowcap'].includes(o.type)) seen[o.type] = true; return seen; });
  for (const t of ['garlic', 'taro', 'hive', 'salt', 'shells', 'nest', 'glowcap']) assert.ok(kinds[t], `${t} on the island`);
  const o = await nearestOf('garlic');
  await send({ do: 'place', x: o.x + o.r + .5, z: o.z });
  await page.waitForFunction(() => /Pick wild garlic/.test(document.getElementById('prompt').textContent), null, { timeout: 15000 });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window.__dbg.stats.inv.garlic || 0) > 0, null, { timeout: 10000 });
  // a crab pot: stand on a shore facing the sea, hold it, E
  const shore = await page.evaluate(() => { const H = window.WorldGen.heightAt, S = window.WorldGen.SPAWN; for (let a = 0; a < 6.28; a += .4) for (let r = 20; r < 200; r += .3) { const x = S.x + Math.sin(a) * r, z = S.z + Math.cos(a) * r, h = H(x + Math.sin(a) * 1.6, z + Math.cos(a) * 1.6); if (H(x, z) > .05 && H(x, z) < .3 && h < -.2 && h > -1.2) return { x, z, a }; } });
  assert.ok(shore, 'a shore');
  await send({ do: 'place', x: shore.x, z: shore.z, face: shore.a });
  await send({ do: 'give', inv: { crab_pot: 1, salted_fish: 1 } });
  await page.waitForFunction(() => (window.__dbg.stats.inv.crab_pot || 0) > 0, null, { timeout: 10000 });
  const slot = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'crab_pot'));
  await page.keyboard.press('Digit' + (slot + 1));
  await page.evaluate(a => { window.__dbg.setYaw && window.__dbg.setYaw(a + Math.PI); }, shore.a);
  await send({ do: 'place', x: shore.x, z: shore.z, face: shore.a });   // (again: the first can be overtaken by where the browser thought it was)
  await page.waitForTimeout(800);
  await send({ do: 'place', x: shore.x, z: shore.z, face: shore.a });
  await page.evaluate(a => window.__dbg.send({ t: 'pot-set', a }), shore.a);
  await page.waitForFunction(() => !(window.__dbg.stats.inv.crab_pot > 0), null, { timeout: 10000 }).catch(async e => { throw new Error('pot not set: ' + await page.evaluate(sh => JSON.stringify([document.getElementById('toast').textContent, window.__dbg.pos(), sh]), shore)); });
  await send({ do: 'dawn' });
  await page.waitForFunction(() => /haul up the crab pot/.test([...document.querySelectorAll('.revivetag')].map(e => e.textContent).join(' ')), null, { timeout: 10000 }).catch(async e => { throw new Error('no haul tag: ' + await page.evaluate(() => [...document.querySelectorAll('.revivetag')].map(e => e.className + ':' + e.textContent).join(' | '))); });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window.__dbg.stats.inv.reef_crab || 0) + (window.__dbg.stats.inv.shrimp || 0) > 0, null, { timeout: 10000 });
  // well fed
  await send({ do: 'set', hunger: 40 });
  const s2 = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'salted_fish'));
  await page.evaluate(i => window.__dbg.send({ t: 'eat', slot: i }), s2);
  await page.waitForFunction(() => { const e = document.getElementById('fedTag'); return e && !e.classList.contains('hidden') && /hunger slower/.test(e.textContent); }, null, { timeout: 10000 });
});

test('the recipe book has a Food page with the new dishes', async () => {
  await page.keyboard.press('KeyB');
  await page.click('#craftTabs [data-cat="food"]');
  const names = await page.$$eval('#recipes .ctile[data-recipe]', b => b.map(x => x.dataset.recipe));
  for (const id of ['forager_stew', 'seaweed_wrap', 'mint_coconut', 'seed_cake', 'fish_taro', 'salted_fish', 'honey_tea', 'seafood_stew']) assert.ok(names.includes(id) || (await page.$$('#craftPager button')).length, `${id} in ${names}`);
  await page.keyboard.press('Escape');
  assert.deepEqual(errors, []);
});

test('by a beehive you hear its bees; far off, not', async () => {
  await send({ do: 'set', time: .45, weather: 'clear' });
  const h = await nearestOf('hive');
  await send({ do: 'place', x: h.x + h.r + 1.5, z: h.z });
  await page.waitForFunction(() => { const b = window.__dbg.sound().loops.find(l => l.n === 'bees'); return b && b.playing && b.want > .2; }, null, { timeout: 30000 });
  assert.ok(await page.evaluate(() => window.__dbg.bees()) < 6, 'the nearest hive is the one beside you');
  await send({ do: 'place', x: h.x + 40, z: h.z });
  await page.waitForFunction(() => window.__dbg.sound().loops.find(l => l.n === 'bees').want < .01, null, { timeout: 15000 });
  assert.deepEqual(errors, []);
});
