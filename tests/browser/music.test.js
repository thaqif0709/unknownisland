// Music in the browser (flag settlement, S9): with the Village Piano built, E by its bench sits
// you at it and opens the keyboard; the keys play notes (sent to the island, which passes them on)
// and Esc gets you up again. An instrument in your hand plays with a click. Needs Chromium like
// smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');
const WG = require('../../server/shared/world-gen');

let server, browser, page;
const errors = [];
const NAME = 'reed' + Date.now().toString(36).slice(-6);
const P = WG.SETTLEMENT.piano;
let tid = 9950;
const test_ = (k, m) => page.evaluate(m => window.__dbg.send(m), { t: 'test', id: tid++, do: k, ...m });
const mu = () => page.evaluate(() => window.__dbg.music());

before(async () => {
  server = await startServer({ env: { FEATURES: 'slots,settlement' } });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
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

async function goTo(at) {   // (a position sent just before can pull you back, so try until you stay: there, and still there a moment later)
  const there = () => page.evaluate(s => { const q = window.__dbg.pos(); return Math.hypot(q.x - s.x, q.z - s.z) < .5; }, at);
  for (let i = 0; i < 6; i++) {
    await test_('place', at); await page.waitForTimeout(700);
    if (await there()) { await page.waitForTimeout(1500); if (await there()) return; }
  }
  assert.fail('could not get there');
}

test('E by the piano bench sits you at the keyboard; keys play, Esc gets you up', async () => {
  await test_('village', { stage: 'village' });
  await test_('projectFill', { project: 'piano', build: true });
  await test_('set', { time: .3, weather: 'clear', health: 100, hunger: 100, thirst: 100, energy: 100 });
  await page.waitForFunction(() => window.__dbg.music() && window.__dbg.music().view && window.__dbg.music().view.piano, null, { timeout: 10000 });
  await goTo({ x: P.bench.x + Math.sin(P.face) * .8, z: P.bench.z + Math.cos(P.face) * .8 });   // (on the fire side of the bench: the way it faces is into the piano, which is solid)
  await page.waitForFunction(() => [...document.querySelectorAll('.revivetag')].some(t => !t.classList.contains('hidden') && /play the piano/.test(t.textContent)), null, { timeout: 5000 });
  for (let i = 0; i < 3 && !(await mu()).piano; i++) { await page.keyboard.press('KeyE'); await page.waitForTimeout(400); }
  assert.equal((await mu()).piano, true, 'the keyboard is open');
  assert.ok(await page.isVisible('#pianoPanel .pkeys'));
  assert.equal(await page.locator('#pianoPanel [data-n]').count(), 61, 'a 61-key keyboard');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('inv')).opacity < .5), true, 'the hotbar fades back');
  await page.waitForFunction(() => { const m = window.__dbg.music(); return m.view.pianist === m.me; }, null, { timeout: 5000 });
  // the music-app layout: two octaves on four rows, Z the C below middle C, Q middle C
  assert.equal(await page.textContent('#pianoPanel [data-n="12"] b'), 'Z');
  assert.equal(await page.textContent('#pianoPanel [data-n="24"] b'), 'Q');
  assert.equal(await page.textContent('#pianoPanel [data-n="25"] b'), '2');
  const before = (await mu()).played;
  for (const k of ['KeyZ', 'KeyS', 'KeyQ', 'Digit2']) { await page.keyboard.press(k); await page.waitForTimeout(60); }
  await page.click('#pianoPanel .pw[data-n="12"]');
  assert.equal((await mu()).played, before + 5, 'four keys and a click, five notes');
  // a note rings while its key is held, and stops (the damper) when it's let go
  await page.keyboard.down('KeyX'); await page.waitForTimeout(80);
  assert.deepEqual((await mu()).ringing.filter(n => n === 14), [14], 'held: ringing');
  await page.keyboard.up('KeyX'); await page.waitForTimeout(80);
  assert.equal((await mu()).ringing.includes(14), false, 'let go: damped');
  // the sustain pedal (Space): let go of, it rings on, until the pedal comes up
  await page.keyboard.down('Space'); await page.keyboard.down('KeyC'); await page.keyboard.up('KeyC'); await page.waitForTimeout(80);
  assert.equal((await mu()).pedal, true);
  assert.equal((await mu()).ringing.includes(16), true, 'with the pedal down it rings on');
  await page.keyboard.up('Space'); await page.waitForTimeout(80);
  assert.equal((await mu()).ringing.includes(16), false, 'pedal up: damped');
  // a chord with both hands, across the rows
  for (const k of ['KeyZ', 'KeyB', 'KeyQ', 'KeyE', 'Digit5']) await page.keyboard.down(k);
  await page.waitForTimeout(80);
  assert.deepEqual((await mu()).ringing, [12, 19, 24, 28, 30]);
  for (const k of ['KeyZ', 'KeyB', 'KeyQ', 'KeyE', 'Digit5']) await page.keyboard.up(k);
  await page.waitForTimeout(80);
  assert.deepEqual((await mu()).ringing, []);
  const pos = await page.evaluate(() => window.__dbg.pos());
  assert.ok(Math.hypot(pos.x - P.bench.x, pos.z - P.bench.z) < .3, 'the piano keys did not walk you off the bench');
  // a key let go while the game window wasn't looking (alt-tab): it isn't stuck, it plays again
  const b0 = (await mu()).played;
  await page.evaluate(() => { const k = type => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyD', key: 'd', bubbles: true })); k('keydown'); window.dispatchEvent(new Event('blur')); k('keydown'); k('keyup'); });
  assert.equal((await mu()).played, b0 + 2, 'the key plays again after the window lost focus');
  // the arrow keys up to the top: the letters reach C7 (I, the upper row's C)
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  assert.equal(await page.textContent('#pianoOct'), 'Letters: C5 to C7');
  assert.equal(await page.textContent('#pianoPanel [data-n="60"] b'), 'I');
  const b1 = (await mu()).played;
  await page.keyboard.press('KeyI');
  assert.equal((await mu()).played, b1 + 1, 'the top C plays');
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowLeft');
  // Tab: the virtual piano layout, every key one of the 61 (1 is the lowest C, Shift+1 the C sharp
  // above it), and V, a key now, doesn't get you up
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => /Virtual Piano/.test(document.getElementById('pianoLayout').textContent));
  assert.equal(await page.textContent('#pianoPanel [data-n="0"] b'), '1');
  assert.equal(await page.textContent('#pianoPanel [data-n="1"] b'), '!');
  assert.equal(await page.textContent('#pianoPanel [data-n="60"] b'), 'm');
  const b2 = (await mu()).played;
  for (const k of ['Digit1', 'Shift+Digit1', 'KeyV', 'KeyM']) { await page.keyboard.press(k); await page.waitForTimeout(60); }
  assert.equal((await mu()).played, b2 + 4);
  assert.equal((await mu()).piano, true, 'still at the piano');
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => /Music app/.test(document.getElementById('pianoLayout').textContent));
  // Esc held down (it repeats): the piano closes, and settings don't open behind it
  await page.keyboard.down('Escape'); await page.keyboard.down('Escape'); await page.keyboard.up('Escape');
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => !document.getElementById('settings').classList.contains('gone')), false, 'Esc on the piano doesn’t open settings');
  await page.waitForFunction(() => !document.body.classList.contains('pianoOn'), null, { timeout: 5000 });
  await page.waitForFunction(() => !window.__dbg.music().piano && !window.__dbg.music().view.pianist, null, { timeout: 5000 });
});

test('an instrument in your hand plays with a click', async () => {
  await goTo({ x: P.x + 4, z: P.z + 4 });
  await test_('give', { inv: { log_drum: 1 } });
  await page.waitForFunction(() => window.__dbg.stats.slots.some(s => s && s.k === 'log_drum'), null, { timeout: 5000 });
  const slot = await page.evaluate(() => window.__dbg.stats.slots.findIndex(s => s && s.k === 'log_drum'));
  await page.keyboard.press('Digit' + (slot + 1));
  await page.waitForFunction(() => window.__dbg.music().held === 'log_drum', null, { timeout: 5000 });
  const before = (await mu()).played;
  await page.mouse.click(500, 350);
  await page.mouse.click(500, 350, { button: 'right' });
  await page.waitForTimeout(200);
  assert.equal((await mu()).played, before + 2);
  assert.deepEqual(errors, []);
});
