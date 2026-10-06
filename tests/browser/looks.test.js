// Character looks in the browser (flag looks): a new player makes their frog right after
// signing up (skin, eyes, cloak, with a preview), it's saved, the frog on the island wears it,
// and "Change your look" on the screen before the island opens it again. Needs Chromium like
// smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { startServer, INVITE } = require('../helpers/server');
const WG = require('../../server/shared/world-gen');

let server, browser, page;
const errors = [];
const L = WG.RULES.LOOKS;
before(async () => {
  server = await startServer({ env: { FEATURES: 'looks' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 900, height: 760 } });
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'low' })); } catch (e) {} });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await page.goto(server.base + '/?debug', { waitUntil: 'load' });
});
after(async () => {
  if (browser) await browser.close();
  if (server) await server.stop();
});

test('a new frog is made after signing up, saved, and worn on the island', async () => {
  await page.click('#tabSignup');
  await page.fill('#inName', 'look' + Date.now().toString(36).slice(-6));
  await page.fill('#inPass', 'password123');
  await page.fill('#inInvite', INVITE);
  await page.click('#fAuth button[type=submit]');
  await page.waitForSelector('#vLook.on', { timeout: 15000 });
  assert.equal(await page.locator('#lkSkin button[data-c]').count(), L.SKIN.length);
  assert.equal(await page.locator('#lkEyes button[data-c]').count(), L.EYES.length);
  assert.equal(await page.locator('#lkCloak button[data-c]').count(), L.CLOAK.length);
  // pick a blue frog with red eyes in a soot cloak
  await page.click(`#lkSkin button[aria-label="${L.SKIN[5][1]}"]`);
  await page.click(`#lkEyes button[aria-label="${L.EYES[2][1]}"]`);
  await page.click(`#lkCloak button[aria-label="${L.CLOAK[11][1]}"]`);
  const want = { skin: L.SKIN[5][0], eyes: L.EYES[2][0], cloak: L.CLOAK[11][0] };
  assert.deepEqual(await page.evaluate(() => window.UI.frogLook.pick), want);
  assert.equal(await page.locator('#lkSkin button[aria-checked="true"]').getAttribute('aria-label'), L.SKIN[5][1]);
  // a cloak of your own from the colour wheel: it opens under its row, a click on it colours the frog
  await page.click('#lkCloak button.own');
  await page.waitForSelector('#lookWheel:not([hidden])');
  const box = await page.locator('#lkWheel').boundingBox();
  await page.mouse.click(box.x + box.width * .8, box.y + box.height * .35);
  await page.locator('#lkLight').evaluate(el => { el.value = '0.4'; el.dispatchEvent(new Event('input')); });
  const own = (await page.evaluate(() => window.UI.frogLook.pick)).cloak;
  assert.ok(!L.CLOAK.some(([c]) => c === own), 'not one of the swatches');
  assert.ok(WG.wheelColourOk(own), 'but one the island takes');
  assert.equal(await page.locator('#lkCloak button.own').getAttribute('aria-checked'), 'true');
  assert.match(await page.textContent('#lookName'), /-ish cloak/);
  await page.click('#lkWheelDone');
  assert.ok(await page.isHidden('#lookWheel'));
  want.cloak = own;
  if (process.env.SHOT) { await page.click('#lkCloak button.own'); await page.waitForTimeout(800); await page.screenshot({ path: process.env.SHOT + '/wheel.png' }); await page.setViewportSize({ width: 390, height: 800 }); await page.waitForTimeout(800); await page.screenshot({ path: process.env.SHOT + '/wheel-phone.png' }); await page.setViewportSize({ width: 900, height: 760 }); await page.click('#lkWheelDone'); }
  await page.click('#lookDone');
  await page.waitForSelector('#vReady.on', { timeout: 5000 });
  assert.ok(await page.isVisible('#changeLook'), 'and a way to change it later');
  // on the island
  await page.click('#goIsland');
  await page.click('#cutSkip', { timeout: 90000 });
  await page.waitForSelector('#hud:not(.hidden)', { timeout: 90000 });
  assert.deepEqual(await page.evaluate(() => window.__dbg.hero().look), want, 'the frog on the island wears it');
  assert.deepEqual(errors, []);
});
