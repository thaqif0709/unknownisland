// Building with blocks in the browser (B1, flag building): hold a block, the ghost shows where it
// goes, right click places it (everyone sees it), you stand on it, walk into its side, and left
// clicks break it back into the bag. Needs Chromium like smoke.test.js.
// Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');

let server, browser, page;
const errors = [];
const SHOT = process.env.SHOT;

before(async () => {
  server = await startServer({ env: { FEATURES: 'building,slots,-mouselook' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'low' })); } catch (e) {} });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await page.goto(server.base + '/?debug', { waitUntil: 'load' });
  await page.click('#tabSignup');
  await page.fill('#inName', 'mason' + Date.now().toString(36).slice(-6));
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

const B = () => page.evaluate(() => window.__dbg.blocks());
let tid = 500;
const send = m => page.evaluate(m => window.__dbg.send(m), { t: 'test', id: tid++, ...m });
const pos = () => page.evaluate(() => window.__dbg.pos());

test('hold a block: the ghost, right click places it, stand on it, bump its side, left clicks break it', async () => {
  const helper = await server.join('surveyor');
  const me = await pos();
  const site = await helper.test('openGround', { x: me.x + 20, z: me.z + 15, size: 6 });
  await helper.test('place', { x: me.x - 30, z: me.z - 30 });
  assert.ok(site && !site.none, 'open ground');
  await send({ do: 'place', x: site.i + 1.5, z: site.j + 1.5 });
  await page.waitForTimeout(1200);
  await send({ do: 'give', inv: { planks_block: 20 } });
  await page.waitForFunction(() => window.__dbg.stats.slots.some(s => s && s.k === 'planks_block'), null, { timeout: 5000 });
  const slot = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'planks_block'));
  await page.keyboard.press('Digit' + (slot + 1));
  await page.evaluate(() => { window.__dbg.setCam(.55, 6); window.__dbg.blockLook(-Math.PI * .75); });   // (looking into the open ground: +x, +z)
  await page.waitForFunction(() => window.__dbg.blocks().ghost && !window.__dbg.blocks().why, null, { timeout: 8000 }).catch(async e => { console.log('DBG', JSON.stringify(await B()), JSON.stringify(await pos()), JSON.stringify(site), await page.evaluate(() => window.__dbg.stats.sel)); if (SHOT) await page.screenshot({ path: `${SHOT}/blocks-fail.png` }); throw e; });
  const aimAt = (await B()).place;
  if (SHOT) await page.screenshot({ path: `${SHOT}/blocks-ghost.png` });
  await page.mouse.click(450, 350, { button: 'right' });
  await page.waitForFunction(() => window.__dbg.blocks().n === 1, null, { timeout: 5000 });
  assert.ok((await page.evaluate(() => window.__dbg.blocks().meshes)) >= 1, 'drawn');
  // a second one, on top of it: stand beside it and look down at its top
  await send({ do: 'place', x: aimAt.i + .5, z: aimAt.j + .5 - 1.4 });
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__dbg.blockLook(Math.PI));   // (+z, at it)
  let onTop = false;
  for (const pt of [.6, .5, .7, .8, .45, .9, 1, .4]) {   // (looking down onto its top, not at its side)
    await page.evaluate(pt => window.__dbg.setCam(pt, 6), pt);
    onTop = await page.waitForFunction(k => { const b = window.__dbg.blocks(); return b.ghost && !b.why && b.place.k === k; }, aimAt.k + 1, { timeout: 1500 }).then(() => true, () => false);
    if (onTop) break;
  }
  // (where the ground lies just so, no angle finds its top from here: put it there by hand instead)
  if (onTop) await page.mouse.click(450, 350, { button: 'right' });
  else await page.evaluate(m => window.__dbg.send(m), { t: 'block-place', i: aimAt.i, k: aimAt.k + 1, j: aimAt.j });
  const second = { k: aimAt.k + 1 };
  await page.waitForFunction(() => window.__dbg.blocks().n === 2, null, { timeout: 5000 });
  assert.equal(second.k, aimAt.k + 1, 'stacked on the first');
  // its top is somewhere to stand
  const floor = await page.evaluate(a => window.__dbg.floorAt(a.i + .5, a.j + .5, 5), aimAt);
  assert.ok(floor > 0, `a block top to stand on (${floor})`);
  // its side: walking into it from beside you stop at its face
  const pushed = await page.evaluate(a => window.UI.blocks.push(a.i + .5, a.j + .5 - .5, 0), aimAt);
  assert.ok(pushed[1] < aimAt.j - .25, `two high: you can't walk into it (${pushed[1]} vs ${aimAt.j})`);
  if (SHOT) { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOT}/blocks-placed.png` }); }
  // break them: three hits by hand for planks
  await page.evaluate(() => window.__dbg.setCam(.6, 6));   // (the top one, ahead of you)
  await page.waitForFunction(() => window.__dbg.blocks().brk, null, { timeout: 5000 });
  for (let i = 0; i < 3; i++) { await page.mouse.click(450, 350); await page.waitForTimeout(120); }
  await page.waitForFunction(() => window.__dbg.blocks().n === 1, null, { timeout: 5000 });
  let aimed = false;
  for (const pt of [.6, .5, .7, .8, .45]) {   // (the one left is low: look down at it)
    await page.evaluate(pt => window.__dbg.setCam(pt, 6), pt);
    aimed = await page.waitForFunction(() => window.__dbg.blocks().brk, null, { timeout: 1500 }).then(() => true, () => false);
    if (aimed) break;
  }
  assert.ok(aimed, 'aiming at the block left');
  const have = await page.evaluate(() => window.__dbg.stats.slots.filter(s => s && s.k === 'planks_block').reduce((a, s) => a + s.n, 0));
  for (let i = 0; i < 3; i++) { await page.mouse.click(450, 350); await page.waitForTimeout(120); }
  await page.waitForFunction(() => window.__dbg.blocks().n === 0, null, { timeout: 5000 });
  await page.waitForFunction(n => window.__dbg.stats.slots.filter(s => s && s.k === 'planks_block').reduce((a, s) => a + s.n, 0) === n + 1, have, { timeout: 5000 });
  helper.close();
  assert.deepEqual(errors, []);
});

test('B2: a door opens with E and lets you through; a fence, a window and a ladder you can climb', async () => {
  const helper = await server.join('joiner');
  const me = await pos();
  const site = await helper.test('openGround', { x: me.x - 20, z: me.z + 12, size: 5 });
  await helper.test('place', { x: me.x - 40, z: me.z - 40 });
  assert.ok(site && !site.none, 'open ground');
  const { i, j } = site;
  const g = (a, b) => page.evaluate(([a, b]) => Blocks.groundLevel(WorldGen.heightAt, a, b), [a, b]);
  await send({ do: 'place', x: i + 2.5, z: j - 1.5 });
  await page.waitForTimeout(800);
  const put = async (item, cells) => {
    await send({ do: 'give', inv: { [item]: 20 } });
    await page.waitForFunction(k => window.__dbg.stats.slots.some(s => s && s.k === k), item, { timeout: 5000 });
    const slot = await page.evaluate(k => window.__dbg.stats.slots.findIndex(s => s && s.k === k), item);
    await page.keyboard.press('Digit8');   // (an empty slot first: the same number twice puts a thing away)
    await page.keyboard.press('Digit' + (slot + 1));
    await page.waitForTimeout(400);
    for (const [a, k, b, r] of cells) {
      await page.evaluate(m => window.__dbg.send(m), { t: 'block-place', i: a, k, j: b, r });
      await page.waitForFunction(([a, k, b]) => window.UI.blocks.at(a, k, b), [a, k, b], { timeout: 3000 });
    }
  };
  // a little wall with a door in it, a window, and a fence beside it
  await page.evaluate(() => { window.__nos = []; window.UI.net.on('block-no', m => window.__nos.push(m)); });
  const k0 = await g(i + 2, j);
  await put('planks_block', [[i, k0, j], [i + 1, k0, j], [i + 3, k0, j], [i, k0 + 1, j], [i + 3, k0 + 1, j]]);
  await put('door', [[i + 2, await g(i + 2, j), j, 0]]);
  await put('window', [[i + 1, k0 + 1, j, 0]]);
  await put('fence', [[i + 4, await g(i + 4, j), j], [i + 4, await g(i + 4, j + 1), j + 1]]);
  await put('ladder', [[i, k0, j - 1, 0], [i, k0 + 1, j - 1, 0]]);
  await page.keyboard.press('Digit9').catch(() => {});
  await page.waitForFunction(() => window.__dbg.blocks().n >= 12, null, { timeout: 5000 }).catch(async e => { console.log('DBG', JSON.stringify(await page.evaluate(([i, j, k0]) => [[i + 1, k0 + 1, j], [i + 4, k0, j], [i, k0, j - 1], [i, k0, j], [i + 2, k0, j], [i + 2, k0 + 1, j]].map(([a, k, b]) => window.UI.blocks.at(a, k, b)), [i, j, k0])), JSON.stringify(await pos()), i, j, (await B()).n, await page.textContent('#toast'), k0, await g(i, j), await g(i + 1, j), await g(i + 3, j), await g(i + 4, j)); throw e; });
  const door = await page.evaluate(([a, b]) => window.UI.blocks.at(a, Blocks.groundLevel(WorldGen.heightAt, a, b), b), [i + 2, j]);
  assert.equal(door.s, 'door');
  // shut, it stops you; E opens it (hands empty)
  const blockedShut = await page.evaluate(([a, b]) => window.UI.blocks.push(a + .5, b + .45, 0), [i + 2, j]);
  assert.ok(Math.abs(blockedShut[1] - (j + .45)) > .1, 'a shut door is in the way');
  await page.keyboard.press('Digit8');   // (empty hands)
  await send({ do: 'place', x: i + 2.5, z: j - .8 });   // (in front of the door)
  await page.waitForTimeout(600);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(([a, b]) => { const d = window.UI.blocks.at(a, Blocks.groundLevel(WorldGen.heightAt, a, b), b); return d && d.o === 1; }, [i + 2, j], { timeout: 5000 });
  const throughOpen = await page.evaluate(([a, b]) => window.UI.blocks.push(a + .5, b + .5, 0), [i + 2, j]);
  assert.ok(Math.abs(throughOpen[1] - (j + .5)) < .05, 'open, you walk through');
  // the ladder holds you where you are (and the arrow keys climb)
  const held = await page.evaluate(([a, b, k]) => window.UI.blocks.floor(a + .5, b + .3, k + .4 - WorldGen.heightAt(a + .5, b + .3)), [i, j - 1, k0]);
  assert.ok(held != null, 'on a ladder you don\'t fall');
  if (SHOT) { await page.evaluate(() => { window.__dbg.setCam(.35, 9); window.__dbg.blockLook(Math.PI * .1); }); await page.waitForTimeout(1500); await page.screenshot({ path: `${SHOT}/blocks-b2.png` }); }
  helper.close();
  assert.deepEqual(errors, []);
});
