// Creatures that fight back (flag mobfight): a Stilled close to you creeps on even while you
// watch it, winds up (a white cone), strikes for damage and stays to fight; a guard takes the
// blow on energy; every third attack is a red grab that knocks you down.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG, spotNear } = require('../helpers/world');

let server;
before(async () => { server = await startServer(); });
after(async () => { if (server) await server.stop(); });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIDNIGHT = 0, F = WG.RULES.MOBFIGHT.STILLED;
const until = async (fn, ms = 5000, what = 'condition') => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) { const v = await fn(); if (v) return v; }
  throw new Error(`timed out waiting for ${what}`);
};
// Thick night fog, well away from any light.
function foggySpot(welcome, from) {
  const lights = [...welcome.lanterns.filter(l => l.lit || l.clear > 0), ...welcome.fires];
  return spotNear(from, (h, x, z) => h > .6 && h < 4 && lights.every(l => Math.hypot(l.x - x, l.z - z) > 40)
    && [0, 1, 2, 3, 4, 5].every(i => { const a = i * Math.PI / 3, sx = x + Math.sin(a) * 14, sz = z + Math.cos(a) * 14, sh = WG.heightAt(sx, sz);
      return sh > .3 && WG.fogAt(sx, sz, sh, MIDNIGHT, [], {}) > .9; }), { step: 6, max: 160 });
}
const look = (c, at, a) => c.send({ t: 'pos', x: at.x, z: at.z, face: a, moving: false, sprint: false, cam: a });
const mobOf = async (c, id) => (await c.test('mobs')).mobs.find(m => m.id === id);

async function standOff(prefix, from) {
  const c = await server.join(prefix);
  const at = foggySpot(c.welcome, from);
  assert.ok(at, 'found fog to stand in');
  await c.test('place', { ...at, face: 0 });
  look(c, at, 0);   // facing +z, where it will be
  await c.test('set', { time: MIDNIGHT, weather: 'clear', health: 100, energy: 100 });
  await sleep(150);
  return { c, at };
}

test('watched, a Stilled close by still comes on, winds up, and strikes for damage', async () => {
  const { c, at } = await standOff('fightA', WG.SPAWN);
  const { mob } = await c.test('spawn', { kind: 'stilled', x: at.x, z: at.z + 5, opts: { face: Math.PI } });
  const tg = await c.next(m => m.t === 'telegraph' && m.id === mob.id, { timeout: 8000 });
  assert.equal(tg.tell, 'white');
  assert.equal(tg.shape, 'cone');
  const m = await mobOf(c, mob.id);
  assert.ok(m && Math.hypot(m.x - at.x, m.z - at.z) < F.RANGE + .2, 'it closed in although we watched it');
  // (health also ebbs a little out here at night: look for the blow itself)
  await until(async () => { await c.settle(); return c.me.health <= 100 - F.DMG + 3; }, 3000, 'the blow to land');
  assert.ok(await mobOf(c, mob.id), 'and it stays to fight');
  await c.test('set', { time: .5 });
  c.close();
});

test('guarded, its blow costs energy instead; the third attack is a red grab that knocks you down', async () => {
  const { c, at } = await standOff('fightB', { x: WG.SPAWN.x + 30, z: WG.SPAWN.z - 30 });
  await c.test('give', { inv: { sword_wood: 1 } });   // (the guard is raised with a weapon only, flag weaponguard)
  await c.settle();
  c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === 'sword_wood') });
  await sleep(100);
  const { mob } = await c.test('spawn', { kind: 'stilled', x: at.x, z: at.z + 1.5, opts: { face: Math.PI } });
  c.send({ t: 'guard', on: true });
  const tells = [];
  for (let i = 0; i < 2; i++) {
    const tg = await c.next(m => m.t === 'telegraph' && m.id === mob.id, { timeout: 8000 });
    tells.push(tg.tell);
    await c.next(m => m.t === 'cfx' && m.k === 'block' && m.p === c.id, { timeout: 3000 });
    await c.test('set', { energy: 100 });
  }
  await c.settle();
  assert.ok(c.me.health > 100 - F.DMG / 2, `not hurt while guarding (${c.me.health})`);
  const grab = await c.next(m => m.t === 'telegraph' && m.id === mob.id, { timeout: 8000 });
  tells.push(grab.tell);
  assert.deepEqual(tells, ['white', 'white', 'red']);
  const knocked = await c.next('knocked', { timeout: 4000 });
  assert.equal(knocked.id, c.id);
  c.send({ t: 'guard', on: false });
  await c.test('set', { time: .5 });
  c.close();
});

test('without the flag, a watched Stilled holds still', async () => {
  const s2 = await startServer({ env: { FEATURES: '-mobfight' } });
  try {
    const c = await s2.join('noflag');
    const at = foggySpot(c.welcome, WG.SPAWN);
    await c.test('place', { ...at, face: 0 });
    look(c, at, 0);
    await c.test('set', { time: MIDNIGHT, weather: 'clear' });
    const { mob } = await c.test('spawn', { kind: 'stilled', x: at.x, z: at.z + 5 });
    await sleep(1200);
    const m = await mobOf(c, mob.id);
    assert.ok(m && Math.hypot(m.x - at.x, m.z - at.z - 5) < .05, 'it did not move');
    c.close();
  } finally { await s2.stop(); }
});

test('(mobbars) the snapshot carries an ordinary creature’s health, for the bar over its head', async () => {
  const c = await server.join('bars');
  await c.test('set', { time: .5 });
  await c.test('place', { x: WG.SPAWN.x, z: WG.SPAWN.z });
  const { mob } = await c.test('spawn', { kind: 'dummy', x: WG.SPAWN.x + 30, z: WG.SPAWN.z });   // (out of its reach: it just stands)
  const row = () => (c.snap && c.snap.m || []).find(r => r[0] === mob.id);
  await until(() => row(), 3000, 'the dummy in the snapshot');
  assert.equal(row()[6], null, 'no extra of its own');
  assert.equal(row()[7], 1, 'full health');
  await c.test('mobHit', { mob: mob.id, amount: 15 });
  await until(() => row() && row()[7] === .5, 3000, 'half health in the snapshot');
  c.close();
});
