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
  for (const pt of [.6, .5, .7, .8, .45]) {   // (looking down onto its top, not at its side)
    await page.evaluate(pt => window.__dbg.setCam(pt, 6), pt);
    onTop = await page.waitForFunction(k => { const b = window.__dbg.blocks(); return b.ghost && !b.why && b.place.k === k; }, aimAt.k + 1, { timeout: 1500 }).then(() => true, () => false);
    if (onTop) break;
  }
  assert.ok(onTop, 'the ghost goes on top of the block you look down at');
  const second = (await B()).place;
  await page.mouse.click(450, 350, { button: 'right' });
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
