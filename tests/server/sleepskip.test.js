// Sleeping through the night (Z1, flag sleepskip): sleep by any lit fire; once everyone active is
// asleep at night the clock runs on to sunrise in a few seconds, and it costs nothing.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG, landNear } = require('../helpers/world');

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'sleepskip' } }); });
after(async () => { if (server) await server.stop(); });

const S = WG.RULES.SLEEP;
const dayOf = c => c.snap.day;
async function buildFire(c) {
  const at = landNear({ x: WG.SPAWN.x - 14, z: WG.SPAWN.z - 26 }, c.welcome.fires);
  await c.test('place', at);
  await c.test('give', { inv: WG.recipeById('campfire').cost });
  const made = c.next(m => m.t === 'fire');
  c.send({ t: 'build', recipe: 'campfire', x: at.x + 1.6, z: at.z });
  return { fire: (await made).fire, at };
}
async function sleepBy(c, fire, at) {
  await c.test('place', at);
  c.send({ t: 'sit', on: true });
  const slept = c.next(m => m.t === 'sleep' && m.id === c.id && m.on);
  c.send({ t: 'sleep', on: true, fire: fire.id });
  await slept;
}

test('one asleep, one awake: the night goes on; both asleep: morning in a few seconds, for free', async () => {
  const a = await server.join('sleepy'), b = await server.join('nightowl');
  try {
    const { fire, at } = await buildFire(a), built = Date.now();
    await a.test('set', { time: .9, hunger: 60, thirst: 60 });
    const day0 = dayOf(a);
    await sleepBy(a, fire, at);
    const half = await a.next(m => m.t === 'nightsleep' && m.asleep === 1 && m.of === 2);
    assert.equal(half.skip, false);
    await new Promise(r => setTimeout(r, (S.WAIT + 1) * 1000));
    assert.equal(a.messages.some(m => m.t === 'dawn'), false, 'someone is still up: no skip');
    // the second sleeper: after WAIT s the night runs out over SKIP s
    const t0 = Date.now();
    const dawn = a.next(m => m.t === 'dawn', { timeout: (S.WAIT + S.SKIP + 6) * 1000 });
    const morning = b.next(m => m.t === 'toast' && /night passes/.test(m.msg), { timeout: (S.WAIT + S.SKIP + 8) * 1000 });
    await sleepBy(b, { id: fire.id }, { x: at.x + .6, z: at.z + .6 });
    assert.equal((await dawn).day, day0 + 1, 'a new day');
    await morning;
    const took = (Date.now() - t0) / 1000;
    assert.ok(took < S.WAIT + S.SKIP + 4, `quick: ${took.toFixed(1)} s`);
    const now = await a.test('set', {});
    assert.ok(now.time >= .25 && now.time < .3, `just after sunrise: ${now.time}`);
    // free: standing still costs no hunger, and the skipped hours cost none either
    const me = a.me;
    assert.ok(me.hunger >= 59, `hunger ${me.hunger}`);
    const fires = a.messages.filter(m => m.t === 'fires').pop();
    const f = fires && fires.list.find(x => x[0] === fire.id);
    if (f) assert.ok(f[1] > fire.fuel - ((Date.now() - built) / 1000 + 2) * WG.FIRES.campfire.burn, `the fire didn't burn the night: ${f[1]} of ${fire.fuel}`);
    // the sleepers are up again
    const r = a.messages.filter(m => m.t === 'sleep' && !m.on).map(m => m.id);
    assert.ok(r.includes(a.id) && r.includes(b.id), 'both wake');
  } finally { a.close(); b.close(); }
});

test('someone idle (not moved in a while) does not hold the night up; by day nothing happens', async () => {
  const a = await server.join('dozer'), c = await server.join('afk');
  try {
    const { fire, at } = await buildFire(a);
    await c.test('set', { idle: S.IDLE + 5 });
    await a.test('set', { time: .5 });
    await sleepBy(a, fire, at);
    await a.next(m => m.t === 'nightsleep' && m.asleep === 1 && m.of === 1);
    await new Promise(r => setTimeout(r, (S.WAIT + 1) * 1000));
    assert.equal(a.messages.some(m => m.t === 'dawn'), false, 'by day, sleeping is only a rest');
    await a.test('set', { time: .85 });
    const day = dayOf(a);
    const dawn = await a.next(m => m.t === 'dawn', { timeout: (S.WAIT + S.SKIP + 6) * 1000 });
    assert.ok(dawn.day > day, 'at night the one awake-but-away player does not count');
  } finally { a.close(); c.close(); }
});
