// The leaf glider open overhead (flag leafglider, 386-leaf-glider.js): climb a palm and glide from
// it; the leaf opens over the frog's head, a friend sees the glide, and it folds away on landing.
// (The same climb as travel.test.js.)
// Needs Chromium like smoke.test.js. Headless rendering is slow, so the waits are long.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');

let server, browser, page, bot;
const errors = [];
const NAME = 'leaf' + Date.now().toString(36).slice(-6);

before(async () => {
  server = await startServer({ env: { FEATURES: 'travel,leafglider' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  // small and on Low graphics: climbing and gliding need real frames per second, and the
  // server spends energy by the clock, so a slow headless page would run out halfway up
  page = await browser.newPage({ viewport: { width: 480, height: 360 } });
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'low' })); } catch (e) {} });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  bot = await server.join('see');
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
  // something in hand (a held arm is the one the leaf has to give back afterwards)
  await page.evaluate(() => window.__dbg.send({ t: 'test', do: 'give', id: 9001, inv: { stone: 1 } }));
  await page.waitForFunction(() => (window.__dbg.stats.inv.stone || 0) > 0, null, { timeout: 10000 });
  await page.keyboard.press('Digit1');
  await page.waitForFunction(() => !!window.__dbg.hero().held, null, { timeout: 10000 });
});
after(async () => {
  if (browser) await browser.close();
  if (server) await server.stop();
});

const travel = () => page.evaluate(() => window.__dbg.travel());
const myRow = () => bot.snap && bot.snap.p.find(r => r[0] !== bot.id);   // the only other player: the browser

test('walk up to a tall palm, jump at it to climb, and a friend sees it', async () => {
  // the nearest climbable palm, and a spot just beside it
  const palm = await page.evaluate(() => {
    const p = window.__dbg.pos();
    return window.__dbg.objects().filter(o => o.climb && !o.state.gone && o.state.planted == null)
      .map(o => ({ x: o.x, z: o.z, r: o.r, d: Math.hypot(o.x - p.x, o.z - p.z) })).sort((a, b) => a.d - b.d)[0];
  });
  assert.ok(palm, 'a climbable palm');
  const spot = { x: palm.x + palm.r + 1.2, z: palm.z };
  for (let i = 0; i < 40; i++) {   // hop over in short steps (the server only allows so far at a time)
    const p = await page.evaluate(() => window.__dbg.pos());
    const dx = spot.x - p.x, dz = spot.z - p.z, d = Math.hypot(dx, dz);
    if (d < .3) break;
    const s = Math.min(d, 5);
    await page.evaluate(({ x, z }) => window.__dbg.teleport(x, z), { x: p.x + dx / d * s, z: p.z + dz / d * s });
    await page.waitForTimeout(1100);
  }
  await page.evaluate(({ x, z }) => window.__dbg.lookAt(x, z), palm);   // camera behind us, facing the palm
  await page.waitForTimeout(500);
  await page.keyboard.down('KeyW');
  // (flag jumpclimb) walking at it only stops you, with a hint; jumping at it catches hold
  await page.waitForFunction(() => /Jump at it to climb/.test(document.getElementById('toast').textContent), null, { timeout: 30000 });
  assert.equal((await page.evaluate(() => window.__dbg.travel())).climb, null, 'walking into it no longer grabs it');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__dbg.travel().climb === 'trunk', null, { timeout: 30000 });
  await page.waitForFunction(() => window.__dbg.travel().y > 3, null, { timeout: 60000 });
  await page.keyboard.up('KeyW');
  const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 200))) if (fn()) return true; return false; };
  assert.ok(await until(() => { const r = myRow(); return r && r[8] === 1 && r[6] > 1; }, 8000), 'the friend sees us climbing, up the trunk');
});

const leaf = () => page.evaluate(() => { const L = window.__dbg.hero()._leaf; return L ? { shown: L.G.g.visible, open: L.k } : null; });
test('glide: the leaf opens overhead, a friend sees it, and it folds away on landing', async () => {
  await page.keyboard.down('Space');
  await page.waitForFunction(() => window.__dbg.travel().glide, null, { timeout: 30000 });
  await page.waitForFunction(() => { const L = window.__dbg.hero()._leaf; return L && L.G.g.visible && L.k > .5; }, null, { timeout: 15000 });
  await page.waitForFunction(() => (window.__dbg.clips || []).includes('glider-open'), null, { timeout: 5000 });   // (the snap of it opening)
  await page.waitForFunction(() => { const l = window.__dbg.sound().loops.find(l => l.n === 'gliding'); return l && l.want > .1; }, null, { timeout: 5000 });   // (and the air, softly)
  const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 200))) if (fn()) return true; return false; };
  assert.ok(await until(() => { const r = myRow(); return r && r[8] === 2; }, 8000), 'the friend sees us gliding');
  await page.keyboard.up('Space');
  await page.waitForFunction(() => { const t = window.__dbg.travel(); return !t.glide && !t.climb && t.y < .05; }, null, { timeout: 60000 });
  await page.waitForFunction(() => { const L = window.__dbg.hero()._leaf; return L && !L.G.g.visible; }, null, { timeout: 10000 });
  assert.equal(await page.evaluate(() => window.__dbg.sound().loops.find(l => l.n === 'gliding').want), 0, 'the air goes quiet on landing');
  await page.waitForTimeout(300);
  const arms = await page.evaluate(() => { const h = window.__dbg.hero(); return [h.armL.rotation.z, h.armR.rotation.z]; });
  assert.ok(Math.abs(arms[0]) < .5 && Math.abs(arms[1]) < .5, `both arms back down after landing (${arms.map(a => a.toFixed(2))})`);
  assert.deepEqual(errors, []);
});
