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

test('each is drawn as itself; E picks it, with an icon, and it shows as picked', async () => {
  for (const [type, prompt, item, name] of [['mushroom', /Pick mushrooms/, 'mushroom', 'Mushrooms'], ['mint', /Pick wild mint/, 'mint', 'Wild mint'], ['seaweed', /Gather seaweed/, 'seaweed', 'Seaweed']]) {
    const o = await nearestOf(type);
    assert.ok(o, `a ${type}`);
    await send({ do: 'place', x: o.x + o.r + .5, z: o.z });
    await page.waitForFunction(id => { const o = window.__dbg.objects()[id]; return o.mesh && o.parts && o.parts.full; }, o.id, { timeout: 15000 });
    await page.waitForFunction(re => new RegExp(re).test(document.getElementById('prompt').textContent), prompt.source, { timeout: 15000 });
    await page.keyboard.press('KeyE');
    await page.waitForFunction(k => (window.__dbg.stats.inv[k] || 0) > 0, item, { timeout: 10000 });
    await page.waitForFunction(n => { const i = document.querySelector(`#invList .slot img[alt="${n}"]`); return i && i.src.startsWith('data:image/png'); }, name, { timeout: 5000 });
    await page.waitForFunction(id => { const o = window.__dbg.objects()[id]; return o.state.picked && o.parts.stub.visible && !o.parts.full.visible; }, o.id, { timeout: 10000 });
    await page.waitForTimeout(500);
  }
});

test('the recipe book has a Food page with the new dishes', async () => {
  await page.keyboard.press('KeyB');
  await page.click('#craftTabs [data-cat="food"]');
  const names = await page.$$eval('#recipes .ctile[data-recipe]', b => b.map(x => x.dataset.recipe));
  for (const id of ['forager_stew', 'seaweed_wrap', 'mint_coconut', 'seed_cake']) assert.ok(names.includes(id), `${id} in ${names}`);
  await page.keyboard.press('Escape');
  assert.deepEqual(errors, []);
});
