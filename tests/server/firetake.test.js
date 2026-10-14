// Taking a fire apart (flag firetake): only the frog who built it, never the village's fire; its
// stones come back, and everyone is told it's gone.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG, landNear } = require('../helpers/world');

let server;
before(async () => { server = await startServer(); });
after(async () => { if (server) await server.stop(); });

test('the frog who built a campfire can take it apart and get its stones back; nobody else can', async () => {
  const a = await server.join('firea'), b = await server.join('fireb');
  const land = landNear({ x: WG.SPAWN.x + 24, z: WG.SPAWN.z - 24 }, a.welcome.fires);
  await a.test('place', land); await b.test('place', { x: land.x + 1, z: land.z });
  await a.test('give', { inv: { wood: 4, stone: 3 } });
  const built = a.next('fire');
  await a.request({ t: 'build', recipe: 'campfire', x: land.x + 1.6, z: land.z }, 'toast');
  const { fire } = await built;
  assert.equal(fire.by, a.id, 'the fire knows who built it');
  await a.settle();
  const stone0 = a.me.inv.stone || 0;
  // someone else can't
  assert.match((await b.request({ t: 'takefire', id: fire.id }, 'toast')).msg, /Someone else built this campfire\. Only they can take it apart while it burns/);
  // its builder can
  const gone = b.next(m => m.t === 'unfire' && m.id === fire.id);
  assert.match((await a.request({ t: 'takefire', id: fire.id }, 'toast')).msg, /take the campfire apart and get back 3 stone/);
  await gone;
  await a.settle();
  assert.equal((a.me.inv.stone || 0) - stone0, WG.FIRES.campfire.back.stone, 'its stones back');
  a.close(); b.close();
});

test('the village fire stays', async () => {
  const a = await server.join('firev');
  const v = a.welcome.fires.find(f => f.eternal);
  if (!v) return;   // (no village on this island yet)
  await a.test('place', { x: v.x + 1.2, z: v.z });
  assert.match((await a.request({ t: 'takefire', id: v.id }, 'toast')).msg, /village fire stays/);
  a.close();
});

test('a burnt-out campfire: anyone can take it apart; left cold, it crumbles by itself', async () => {
  const a = await server.join('firec'), b = await server.join('fired');
  const land = landNear({ x: WG.SPAWN.x - 24, z: WG.SPAWN.z - 30 }, a.welcome.fires);
  await a.test('place', land); await b.test('place', { x: land.x + 1, z: land.z });
  await a.test('give', { inv: { wood: 8, stone: 6 } });
  let built = a.next('fire');
  await a.request({ t: 'build', recipe: 'campfire', x: land.x + 1.6, z: land.z }, 'toast');
  const one = (await built).fire;
  await a.test('fire', { fire: one.id, fuel: 0 });
  await b.settle();
  const stone0 = b.me.inv.stone || 0;
  const gone = a.next(m => m.t === 'unfire' && m.id === one.id);
  assert.match((await b.request({ t: 'takefire', id: one.id }, 'toast')).msg, /take the campfire apart and get back 3 stone/);
  await gone; await b.settle();
  assert.equal((b.me.inv.stone || 0) - stone0, WG.FIRES.campfire.back.stone, 'the stones to whoever cleared it');
  // another, left cold: it falls apart
  built = a.next('fire');
  await a.request({ t: 'build', recipe: 'campfire', x: land.x - 1.6, z: land.z }, 'toast');
  const two = (await built).fire;
  const crumbled = a.next(m => m.t === 'unfire' && m.id === two.id, { timeout: 5000 });
  await a.test('fire', { fire: two.id, fuel: 0, coldFor: WG.FIRES.campfire.crumble - .5 });
  await crumbled;
  a.close(); b.close();
});
