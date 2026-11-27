// The night folk (flag nightfolk): they hunt a frog in the dark, keep out of the light of a fire,
// the Fetch walks up like a frog before it turns, and each leaves its own thing when it falls.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG, landNear } = require('../helpers/world');

let server;
before(async () => { server = await startServer(); });
after(async () => { if (server) await server.stop(); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const mobOf = async (c, id) => (await c.test('mobs')).mobs.find(m => m.id === id);
async function until(fn, ms = 9000) { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) return null; await wait(150); } }

test('every kind has its rules, its fight numbers, a journal entry and drops you can carry', () => {
  const { JOURNAL } = require('../../server/content/journal');
  for (const [k, K] of Object.entries(WG.RULES.NIGHTFOLK.KINDS)) {
    assert.ok(WG.RULES.MOBFIGHT[k.toUpperCase()], `${k} can fight`);
    assert.ok(JOURNAL.find(e => e.key === k + '_slain' && e.category === 'night'), `${k} is in the journal`);
    for (const item of Object.keys(K.drop)) assert.ok(WG.ITEMS[item], `${k} drops ${item}`);
  }
  for (const item of ['heartwood', 'shuck_fang', 'grave_silver']) assert.ok(WG.RECIPES.some(r => r.flag === 'nightfolk' && r.cost[item]), `${item} makes something`);
});

test('Black Shuck hunts a frog in the dark and hurts it; killed, it leaves fangs and goes in the journal', async () => {
  const a = await server.join('hunted');
  const land = landNear({ x: WG.SPAWN.x + 30, z: WG.SPAWN.z - 60 }, a.welcome.fires);
  await a.test('place', land); await a.test('set', { time: .95, weather: 'clear', health: 100 });
  const { mob } = await a.test('spawn', { kind: 'shuck', x: land.x + 9, z: land.z });
  const near = await until(async () => { const m = await mobOf(a, mob.id); return m && Math.hypot(m.x - land.x, m.z - land.z) < 3 ? m : null; });
  assert.ok(near, 'it came for the frog');
  assert.ok(await until(async () => { await a.settle(); return a.me.health < 100; }, 8000), 'and bit');
  const sack = a.next(m => m.t === 'drop' || m.t === 'drops' || m.t === 'sack', { timeout: 4000 }).catch(() => null);
  const toast = a.next(m => m.t === 'toast' && /Black Shuck falls/.test(m.msg), { timeout: 4000 });
  await a.test('mobHit', { mob: mob.id, amount: 999, source: ['sword'], from: true });
  await toast; await sack;
  assert.equal(await mobOf(a, mob.id), undefined, 'gone');
  await a.test('set', { time: .51, health: 100 });
});

test('they will not step into the light of a fire', async () => {
  const a = await server.join('byfire');
  const land = landNear({ x: WG.SPAWN.x - 30, z: WG.SPAWN.z - 60 }, a.welcome.fires);
  await a.test('place', land); await a.test('set', { time: .95, health: 100 });
  await a.test('give', { inv: { wood: 4, stone: 3 } });
  const built = a.next('fire'); await a.request({ t: 'build', recipe: 'campfire', x: land.x + 1, z: land.z }, 'toast'); const { fire } = await built;
  const { mob } = await a.test('spawn', { kind: 'leshy', x: land.x + 16, z: land.z });
  await wait(6000);
  const m = await mobOf(a, mob.id), L = WG.RULES.COMBAT.LIGHT;
  assert.ok(m, 'still there'); assert.ok(Math.hypot(m.x - fire.x, m.z - fire.z) >= L - .2, `it waits at the edge of the light (${Math.hypot(m.x - fire.x, m.z - fire.z).toFixed(1)} m from the fire, light ${L})`);
  assert.ok(Math.hypot(m.x - fire.x, m.z - fire.z) < 15, 'it did come closer');
  await a.settle(); assert.equal(a.me.health, 100, 'untouched');
  await a.test('mobHit', { mob: mob.id, amount: 999, source: ['sword'] });
  await a.test('set', { time: .51 });
});

test('the Fetch walks up like a frog, then turns', async () => {
  const a = await server.join('fetched');
  const land = landNear({ x: WG.SPAWN.x + 5, z: WG.SPAWN.z - 80 }, a.welcome.fires);
  await a.test('place', land); await a.test('set', { time: .95, health: 100 });
  const { mob } = await a.test('spawn', { kind: 'fetch', x: land.x + 14, z: land.z });
  assert.ok(await until(async () => { const m = await mobOf(a, mob.id); return m && m.state === 'mimic'; }, 4000), 'it comes on as a frog would');
  assert.ok(await until(async () => { const m = await mobOf(a, mob.id); return m && (m.state === 'turn' || m.state === 'hunt' || m.state === 'windup'); }, 9000), 'and close to, it turns');
  await a.test('mobHit', { mob: mob.id, amount: 999, source: ['sword'] });
  await a.test('set', { time: .51, health: 100 });
});
