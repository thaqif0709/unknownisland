// Swimming and diving (flag swim): deep water isn't a wall any more. You swim in it (others see
// you swimming, or under), and under water your breath runs down; out of it you drown.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG } = require('../helpers/world');

let server;
before(async () => { server = await startServer(); });
after(async () => { if (server) await server.stop(); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const S = WG.RULES.SWIM;

// deep water near the Landing's beach, and a step further out in it
function deepSpot() {
  for (let r = 20; r < 400; r += 4) for (let a = 0; a < 6.28; a += .05) {
    const x = WG.SPAWN.x + Math.cos(a) * r, z = WG.SPAWN.z + Math.sin(a) * r;
    if (WG.heightAt(x, z) < -4 && WG.heightAt(x + 1.5, z) < -4) return { x, z };
  }
  throw new Error('no deep water near the beach');
}
const swimTo = (c, x, z, pose, stand) => c.send({ t: 'pos', x, z, face: 0, moving: true, sprint: false, cam: 0, stand, pose });
const corrected = (c, from) => c.messages.slice(from).some(m => m.t === 'correct');

test('deep water is swum in, and the others see you swimming and under', async () => {
  const a = await server.join('swim'), b = await server.join('see');
  const at = deepSpot();
  await a.test('place', at); await sleep(300);
  const seen = a.messages.length;
  for (let i = 1; i <= 3; i++) { swimTo(a, at.x + i * .4, at.z, 'swim', S.SURFACE); await sleep(200); }
  await sleep(200);
  assert.equal(corrected(a, seen), false, 'not pulled back out of deep water');
  const row = () => b.snap && b.snap.p.find(q => q[0] === a.id);
  assert.equal(row()[8], 4, 'swimming');
  swimTo(a, at.x + 1.3, at.z, 'dive', -3); await sleep(300);
  assert.equal(row()[8], 5, 'under water');
  assert.ok(row()[6] < -2.5, 'and how deep');
  // walking on dry land, a frog can't claim to be swimming
  await a.test('place', WG.SPAWN); await sleep(300);
  swimTo(a, WG.SPAWN.x + .3, WG.SPAWN.z, 'swim', 0); await sleep(300);
  assert.equal(row()[8], 0);
  a.close(); b.close();
});

test('under water your breath runs down, and comes back at the surface', async () => {
  const c = await server.join('breath');
  const at = deepSpot();
  await c.test('place', at); await sleep(300);
  const low = c.next(m => m.t === 'breath' && m.v <= S.BREATH - 1, { timeout: 4000 });
  for (let i = 0; i < 12; i++) { swimTo(c, at.x, at.z, 'dive', -2); await sleep(150); }
  assert.ok((await low).v < S.BREATH);
  const back = c.next(m => m.t === 'breath' && m.v === S.BREATH, { timeout: 4000 });
  swimTo(c, at.x, at.z, 'swim', S.SURFACE);
  await back;
  c.close();
});

test('out of breath under water, you drown', async () => {
  const c = await server.join('drown');
  const at = deepSpot();
  await c.test('place', at); await sleep(300);
  await c.test('set', { health: 3 });
  await c.test('breath', { v: 0 });
  const died = c.next('died', { timeout: 5000 });
  for (let i = 0; i < 20; i++) { swimTo(c, at.x, at.z, 'dive', -2); await sleep(100); }
  assert.equal((await died).cause, 'drown');
  c.close();
});
