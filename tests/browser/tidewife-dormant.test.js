// The Tidewife asleep in the browser (flag settlement, S0): a wreck on the west shore with her
// lanterns dark; E there looks at it, and with lamp oil on the Landing's last quest lights her
// lanterns and wakes her (her own model takes over, with her bar); beaten, her broken shell stays.
// Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');
const REST = require('../../server/shared/world-gen').RULES.BOSSES.DORMANT.tidewife;

let server, browser, page;
const errors = [];
const NAME = 'wreck' + Date.now().toString(36).slice(-6);
const send = m => page.evaluate(m => window.__dbg.send(m), m);
let tid = 9750;
const test_ = (what, args = {}) => send({ t: 'test', do: what, id: tid++, ...args });

before(async () => {
  server = await startServer({ env: { FEATURES: 'bosses,chains,settlement' } });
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
  if (browser) await browser.close();
  if (server) await server.stop();
});

// Put me at `at`. (A position the page sent just before can reach the server after the move and
// pull me part of the way back, so it tries again until I stay there.)
async function goTo(at) {
  const there = () => page.evaluate(s => { const q = window.__dbg.pos(); return Math.hypot(q.x - s.x, q.z - s.z) < .5; }, at);
  for (let i = 0; i < 5; i++) {
    await test_('place', { x: at.x, z: at.z });
    await page.waitForTimeout(700);
    if (await there()) return;
  }
  assert.fail(`could not get to ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`);
}

const shot = async name => { if (process.env.SHOT) { await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.SHOT}/${name}.png` }); } };
const dormant = () => page.evaluate(() => window.__dbg.dormant()[0]);

test('asleep on the west shore: dark lanterns, E looks; the last quest and lamp oil wake her; beaten, her shell stays', async () => {
  await page.waitForFunction(() => window.__dbg.dormant && window.__dbg.dormant()[0] && window.__dbg.dormant()[0].shown, null, { timeout: 10000 });
  assert.ok((await dormant()).debris > 0, 'the wreck’s debris round her');
  if (process.env.SHOT) {   // a step back, to see her lying in her mess
    await goTo({ x: REST.x + 2, z: REST.z - 18 });
    await test_('set', { time: .3, weather: 'clear' });
    await page.evaluate(() => window.__dbg.lookAt(-187, -12));
    await shot('wreck-wide');
  }
  await goTo({ x: REST.x + 5, z: REST.z + 1.5 });
  await test_('set', { time: .3, weather: 'clear', health: 100, hunger: 100, thirst: 100 });
  await page.evaluate(() => { const c = window.__dbg; c.lookAt && c.lookAt(-187, -12); });
  await shot('wreck-day');
  assert.equal((await dormant()).near, true, 'close enough to touch');
  const s0 = (await dormant()).sail;   // (slowly, in gusts: give it a few seconds)
  await page.waitForFunction(s => window.__dbg.dormant()[0].sail !== s, s0, { timeout: 4000 }).catch(() => {});
  assert.notEqual((await dormant()).sail, s0, 'her sail stirs in the wind');
  // she's solid: walking straight at her stops at her hull, still close enough to touch
  const hull = (await dormant()).hull;
  assert.ok(hull.length > 0, 'her hull is solid');
  await page.evaluate(() => window.__dbg.lookAt(-187, -12));
  await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW');
  const me = await page.evaluate(() => window.__dbg.pos());
  for (const [x, z, r] of hull) assert.ok(Math.hypot(me.x - x, me.z - z) > r, `kept out of her hull (${me.x.toFixed(1)}, ${me.z.toFixed(1)} vs ${x}, ${z} r ${r})`);
  assert.equal((await dormant()).near, true, 'against her hull, still close enough to touch');
  // and from every side: walking straight at her middle, you never end up inside her
  const mid = hull.reduce((a, [x, z]) => [a[0] + x / hull.length, a[1] + z / hull.length], [0, 0]);
  for (let i = 0; i < 8; i++) {
    const ang = i / 8 * Math.PI * 2;
    await goTo({ x: mid[0] + Math.sin(ang) * 7, z: mid[1] + Math.cos(ang) * 7 });
    await page.evaluate(([x, z]) => window.__dbg.lookAt(x, z), mid);
    await page.keyboard.down('KeyW'); await page.waitForTimeout(2200); await page.keyboard.up('KeyW');
    const q = await page.evaluate(() => window.__dbg.pos());
    assert.equal(await page.evaluate(q => window.__dbg.solidHere('wreck:tidewife', q.x, q.z), q), false, `from side ${i} you stop at her hull (${q.x.toFixed(1)}, ${q.z.toFixed(1)})`);
  }
  await goTo({ x: REST.x + 5, z: REST.z + 1.5 });
  if (process.env.SHOT) console.log('hull', JSON.stringify(hull), 'me', me.x.toFixed(1), me.z.toFixed(1));
  assert.match(await page.textContent('.revivetag:not(.hidden)'), /look at the old wreck/);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => /old wreck/.test(document.getElementById('toast') ? document.getElementById('toast').textContent : document.body.innerText), null, { timeout: 4000 });
  // the last quest, and lamp oil
  await test_('give', { inv: { oil: 1 } });
  await test_('chainAt', { region: 'landing', done: 4 });
  await page.waitForFunction(() => /light the old lanterns/.test(document.querySelector('.revivetag:not(.hidden)') ? document.querySelector('.revivetag:not(.hidden)').textContent : ''), null, { timeout: 4000 });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__dbg.bosses().list.some(b => b.id === 'tidewife' && b.state === 'fighting') && !window.__dbg.dormant()[0].shown, null, { timeout: 8000 });
  await page.waitForFunction(() => window.__dbg.bosses().bar, null, { timeout: 5000 });
  await shot('wreck-awake');
  // beaten: her broken shell stays where she fell
  const mob = await page.evaluate(() => { const m = [...window.UI.mobs.all().values()].find(x => x.kind === 'boss_tidewife'); return m && m.id; });
  await test_('mobHit', { mob, amount: 99999, source: ['fire'] });
  await page.waitForFunction(() => window.__dbg.bosses().list.some(b => b.id === 'tidewife' && b.state === 'beaten') && window.__dbg.dormant()[0].shown, null, { timeout: 8000 });
  assert.ok((await dormant()).y < -1.6, 'lower in the sand');
  await shot('wreck-beaten');
  assert.deepEqual(errors, []);
});

test('a new carving is heard all over the island; its stone glows (and rings on the map) until you read it', async () => {
  const toastSeen = page.waitForFunction(() => /Far off, down by the shore, stone scrapes on stone/.test(document.getElementById('toast').textContent), null, { timeout: 6000 });
  await test_('chainAt', { region: 'landing', done: 0 });   // the fires, on the shore stone
  await toastSeen;
  const glowing = () => page.evaluate(() => [...window.__dbg.carvings().values()].filter(c => c.glow && c.glow.visible).map(c => c.key));
  await page.waitForFunction(() => [...window.__dbg.carvings().values()].some(c => c.glow && c.glow.visible), null, { timeout: 4000 });
  assert.deepEqual(await glowing(), ['shore']);
  if (process.env.SHOT) {
    const shore = await page.evaluate(() => { const c = [...window.__dbg.carvings().values()].find(x => x.key === 'shore'); return { x: c.x, z: c.z }; });
    await goTo({ x: shore.x + 5, z: shore.z + 6 });
    await test_('set', { time: .85, weather: 'clear' });
    await page.evaluate(s => window.__dbg.lookAt(s.x, s.z), shore);
    await shot('carving-glow');
    await page.keyboard.press('KeyM');
    await shot('carving-map');
    await page.keyboard.press('KeyM');
  }
  const id = await page.evaluate(() => [...window.__dbg.carvings().values()].find(c => c.key === 'shore').id);
  await page.evaluate(i => window.__dbg.read(i), id);
  await page.waitForFunction(() => ![...window.__dbg.carvings().values()].some(c => c.glow && c.glow.visible), null, { timeout: 4000 });
  await page.keyboard.press('Escape');
  assert.deepEqual(errors, []);
});
