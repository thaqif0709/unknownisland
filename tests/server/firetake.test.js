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
  assert.match((await b.request({ t: 'takefire', id: fire.id }, 'toast')).msg, /Someone else built this campfire/);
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
