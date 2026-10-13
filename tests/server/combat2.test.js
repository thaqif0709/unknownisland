// "Read the Tide" (flag combat2): white blows can be guarded (energy instead of health) and
// parried (guard raised just before: the creature reels, your next blow is a riposte); red ones
// break the guard and land; a roll just before a blow is a perfect roll; poise fills and cracks
// a creature, and a heavy blow on it then is a finisher; Glow lights the lantern burst.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG, landNear } = require('../helpers/world');

let server, spot = 0;
before(async () => { server = await startServer(); });
after(async () => { if (server) await server.stop(); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const C2 = WG.RULES.COMBAT2;

async function fighter(prefix) {
  const c = await server.join(prefix);
  const at = landNear({ x: WG.SPAWN.x + 14 * (spot % 4) - 20, z: WG.SPAWN.z - 12 - 14 * Math.floor(spot / 4) });
  spot++;
  await c.test('place', { ...at, face: 0 });
  c.send({ t: 'pos', x: at.x, z: at.z, face: 0, moving: false, sprint: false, cam: 0 });
  await sleep(150);
  await c.test('set', { health: 100, energy: 100 });
  await swordInHand(c);
  return { c, at };
}
// (a sword in hand: the guard is raised with a weapon only, flag weaponguard)
async function swordInHand(c) {
  await c.test('give', { inv: { sword_wood: 1 } });
  await c.settle();
  c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === 'sword_wood') });
  await sleep(100);
}
const spawn = async (c, kind, x, z) => (await c.test('spawn', { kind, x, z })).mob;
// the next blow a dummy telegraphs at you, and how long until it lands
const nextBlow = (c, d) => c.next(m => m.t === 'telegraph' && m.id === d.id, { timeout: 5000 });

test('a white blow: guarded it costs energy, not health; parried, it reels and you gain Glow', async () => {
  const { c, at } = await fighter('guard');
  await c.settle();
  const d = await spawn(c, 'dummy', at.x, at.z + 2);
  // guard up early: a block
  let tg = await nextBlow(c, d);
  assert.equal(tg.tell, 'white');
  c.send({ t: 'guard', on: true });
  const blocked = c.next(m => m.t === 'cfx' && m.k === 'block' && m.p === c.id, { timeout: 3000 });
  await blocked;
  await c.settle();
  assert.equal(c.me.health, 100, 'not hurt');
  assert.ok(c.me.energy < 100, 'energy spent');
  c.send({ t: 'guard', on: false });
  // guard up just before it lands: a parry
  tg = await nextBlow(c, d);
  await sleep(Math.max(0, tg.ms - 120));
  const parried = c.next(m => m.t === 'cfx' && m.k === 'parry' && m.p === c.id, { timeout: 3000 });
  const glow = c.next(m => m.t === 'glow' && m.v >= C2.PARRY.GLOW, { timeout: 3000 });
  c.send({ t: 'guard', on: true });
  await parried; await glow;
  c.send({ t: 'guard', on: false });
  await c.settle();
  assert.equal(c.me.health, 100, 'not hurt');
});

test('a red blow breaks the guard and lands', async () => {
  const { c, at } = await fighter('red');
  await c.settle();
  const d = await spawn(c, 'dummy', at.x, at.z + 2);
  await nextBlow(c, d);
  await c.test('mobTell', { mob: d.id, tell: 'red' });
  c.send({ t: 'guard', on: true });
  const broke = c.next(m => m.t === 'cfx' && m.k === 'break' && m.p === c.id, { timeout: 3000 });
  await broke;
  await c.settle();
  assert.ok(c.me.health < 100, 'hurt');
});

test('a roll just before a blow is a perfect roll', async () => {
  const { c, at } = await fighter('perfect');
  await c.settle();
  const d = await spawn(c, 'dummy', at.x, at.z + 2);
  const tg = await nextBlow(c, d);
  await sleep(Math.max(0, tg.ms - 120));
  const perfect = c.next(m => m.t === 'cfx' && m.k === 'perfect' && m.p === c.id, { timeout: 3000 });
  c.send({ t: 'dodge' });
  await perfect;
});

test('poise: blows crack a creature, and a heavy blow on it is a finisher', async () => {
  const { c, at } = await fighter('crack');
  const d = await spawn(c, 'dummy', at.x, at.z + 1.6);
  const cracked = c.next(m => m.t === 'cfx' && m.k === 'crack' && m.id === d.id, { timeout: 4000 });
  for (let i = 0; i < 12; i++) { await c.test('mobHit', { mob: d.id, amount: 1, source: ['heavy'] }); }
  await cracked;
  await c.test('set', { energy: 100 });
  const finish = c.next(m => m.t === 'cfx' && m.k === 'finish' && m.id === d.id, { timeout: 3000 });
  c.send({ t: 'attack', heavy: true, a: 0 });
  await finish;
});

test('the lantern burst: half your Glow, everything round you reels', async () => {
  const { c, at } = await fighter('lantern');
  const d = await spawn(c, 'dummy', at.x + 1, at.z + 1.5);
  await c.test('glow', { v: 60 });
  const burst = c.next(m => m.t === 'burst' && m.k === 'lantern', { timeout: 3000 });
  const hit = c.next(m => m.t === 'mobhit' && m.id === d.id, { timeout: 3000 });
  c.send({ t: 'lantern' });
  await burst; await hit;
  const g = (await c.next(m => m.t === 'glow', { timeout: 1000 }).catch(() => null)) || null;
  assert.ok(!g || g.v <= 60 - C2.GLOW.BURST + .01);
  // not enough Glow: nothing
  const n = c.messages.length;
  c.send({ t: 'lantern' });
  await sleep(300);
  assert.ok(!c.messages.slice(n).some(m => m.t === 'burst'), 'no second burst');
});
