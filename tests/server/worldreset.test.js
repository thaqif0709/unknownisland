// /worldreset (admins): the whole island back to day 1 for a fresh playthrough. Everyone is sent
// back to the title; joining again, the day, bags, fires and the opening film are all as new,
// while accounts still log in.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { TestClient } = require('../helpers/client');
const { WG, landNear } = require('../helpers/world');

const ADMIN = 'rs' + Date.now().toString(36).slice(-6), ADMIN2 = 'rz' + Date.now().toString(36).slice(-6);
let server;
before(async () => { server = await startServer({ env: { ADMINS: `${ADMIN},${ADMIN2}` } }); });
after(async () => { if (server) await server.stop(); });

const say = (c, text) => c.request({ t: 'chat', text }, m => m.t === 'chat' && m.kind === 'system', { what: `the answer to ${text}` });
const rejoin = async c => { const n = new TestClient(`ws://127.0.0.1:${server.port}/ws`, c.account); await n.open(); await n.hello(); return n; };

test('only admins have /worldreset, and it asks first', async () => {
  const c = await server.join('nors');
  assert.doesNotMatch((await say(c, '/worldreset confirm')).text, /day 1/);
  const a = await server.join('rs', { username: ADMIN });
  assert.match((await say(a, '/worldreset')).text, /\/worldreset confirm/);
  c.close(); a.close();
});

test('/worldreset confirm sends everyone to the title and the island starts again', async () => {
  const a = await server.join('rz', { username: ADMIN2 }), b = await server.join('play');
  // b plays a while: a day goes by, a fire is built, wood in the bag, the opening film seen
  await b.test('set', { day: 4 });
  const at = landNear({ x: WG.SPAWN.x + 6, z: WG.SPAWN.z - 10 });
  await b.test('place', at);
  await b.test('give', { inv: { ...WG.recipeById('campfire').cost } });
  await b.request({ t: 'build', recipe: 'campfire', x: at.x + 1.6, z: at.z }, 'fire');
  await b.test('give', { inv: { wood: 3 } });
  b.send({ t: 'intro-seen' });
  await b.settle();
  const fires = (await rejoin(b)).welcome.fires.length;   // (a second connection: b's old one is replaced)
  assert.ok(fires >= 1);

  const kickA = a.next('kicked'), b2 = await rejoin(b), kickB = b2.next('kicked');
  a.send({ t: 'chat', text: '/worldreset confirm' });
  assert.match((await kickA).reason, /reset/);
  assert.match((await kickB).reason, /reset/);

  const fresh = await rejoin(b);
  assert.equal(fresh.welcome.island.day, 1);
  assert.equal(fresh.welcome.fires.filter(f => !f.eternal).length, 0, 'no fires');
  assert.equal(fresh.welcome.firstArrival, true, 'on the beach as if for the first time');
  assert.equal(fresh.welcome.seenIntro, false, 'the opening film again');
  assert.ok(!(fresh.me.inv && fresh.me.inv.wood), 'an empty bag');
  const a2 = await rejoin(a);   // (and accounts still log in)
  assert.equal(a2.welcome.island.day, 1);
});
