// The Tidewife asleep (flag settlement, S0): she lies on the west shore as a wreck from the start.
// Before the Landing's last quest her lanterns won't light; the last quest asks for them to be
// lit, and lamp oil wakes her there, whatever the tide; she fights inside her arena to the end,
// and if everyone leaves she settles back where she lay, to be woken again.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG } = require('../helpers/world');

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'bosses,chains,settlement' } }); });
after(async () => {
  if (server) await server.stop();
  // With a database (TEST_DATABASE_URL, as in CI) the island outlives this file: leave the Tidewife
  // never met and the Stairs not opened by her, as tidewife.test.js expects to find them.
  if (process.env.TEST_DATABASE_URL) {
    const { Client } = require('pg'), db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
    await db.connect();
    try {
      await db.query(`DELETE FROM bosses WHERE boss_id = 'tidewife'`);
      await db.query(`DELETE FROM regions_open WHERE region = 'stair'`);
    } finally { await db.end(); }
  }
});

const sleep = ms => new Promise(r => setTimeout(r, ms));
const REST = WG.RULES.BOSSES.DORMANT.tidewife, HIGH = .35;
const toast = (c, re) => c.next(m => m.t === 'toast' && re.test(m.msg), { timeout: 3000 });
const tw = (c, fn) => c.next(m => m.t === 'boss' && m.id === 'tidewife' && fn(m), { timeout: 5000 });

test('asleep on the west shore: cold until the last quest, then lamp oil wakes her, whatever the tide; left, she settles back', async () => {
  const a = await server.join('wreck');
  try {
    assert.deepEqual(a.welcome.dormant, [{ id: 'tidewife', x: REST.x, z: REST.z, face: REST.face }], 'everyone is told where she lies');
    await a.test('place', { x: REST.x + 3, z: REST.z });
    await a.test('set', { time: HIGH, weather: 'clear', health: 100, hunger: 100, thirst: 100 });
    // before her time: her lanterns won't take
    await a.test('give', { inv: { oil: 2 } });
    let said = toast(a, /will not take/);
    a.send({ t: 'boss-wake', id: 'tidewife' });
    await said;
    assert.equal((await a.test('state')).inv.oil, 2, 'no oil spent');
    // the last quest of the Landing's line asks for them
    const step = await a.test('chainAt', { region: 'landing', done: 4 });
    assert.equal(step.key, 'landing_wake');
    const fighting = tw(a, m => m.state === 'fighting');
    said = toast(a, /flare/);
    a.send({ t: 'boss-wake', id: 'tidewife' });
    await said;
    const m = await fighting;
    assert.ok(Math.hypot(m.x - REST.x, m.z - REST.z) < .01, 'where she lay');
    assert.equal(m.dormant, true);
    assert.equal((await a.test('state')).inv.oil, 1, 'one oil spent');
    // she gets up out of the sand first, then comes for you
    const mob = () => a.test('mobs').then(r => r.mobs.find(x => x.kind === 'boss_tidewife'));
    assert.equal((await mob()).state, 'wake');
    await sleep(require('../../server/bosses/tidewife').tune.WAKE_S * 1000 + 400);
    assert.notEqual((await mob()).state, 'wake');
    // the tide doesn't send her away
    await a.test('set', { time: HIGH + .02 });
    await sleep(600);
    assert.ok((await a.test('mobs')).mobs.some(x => x.kind === 'boss_tidewife'), 'still here at high tide');
    // everyone leaves the arena: she settles back down
    const asleep = tw(a, x => x.state === 'waiting');
    await a.test('place', { x: REST.x + WG.RULES.BOSSES.ARENA + 20, z: REST.z });
    const w = await asleep;
    assert.ok(Math.hypot(w.x - REST.x, w.z - REST.z) < .01, 'back where she lay');
    await sleep(300);
    assert.ok(!(await a.test('mobs')).mobs.some(x => x.kind === 'boss_tidewife'), 'asleep again');
    // and has to be woken again
    await a.test('place', { x: REST.x + 3, z: REST.z });
    await sleep(1500);
    assert.ok(!(await a.test('mobs')).mobs.some(x => x.kind === 'boss_tidewife'), 'not without being woken');
    const again = tw(a, x => x.state === 'fighting');
    a.send({ t: 'boss-wake', id: 'tidewife' });
    await again;
  } finally { a.close(); }
});

// (The quest line's own steps: landing-quest.test.js.)

test('with the quest line the ridge stone stands up the shore from the sleeping Tidewife, outside her arena', async () => {
  const a = await server.join('ridge');
  try {
    const list = (await a.test('carvings')).list, ridge = list.find(c => c.key === 'ridge'), spring = list.find(c => c.key === 'spring');
    assert.deepEqual([ridge.x, ridge.z, ridge.name], [WG.RULES.SLEEPER.QUEST.RIDGE.x, WG.RULES.SLEEPER.QUEST.RIDGE.z, 'watch'], 'called the watch stone there');
    assert.ok(Math.hypot(ridge.x - spring.x, ridge.z - spring.z) > 40);
    const dt = Math.hypot(ridge.x - REST.x, ridge.z - REST.z);
    assert.ok(dt > WG.RULES.BOSSES.ARENA && dt < 60, `near her, outside the arena (${dt.toFixed(0)} m)`);
  } finally { a.close(); }
});

test('/questreset (an admin): the quest from step 1 again, and the beaten Tidewife asleep on the shore again', async () => {
  const a = await server.join('reset');
  try {
    await a.test('chainAt', { region: 'landing', done: 3 });
    await a.test('boss', { boss: 'tidewife', now: true });
    const mob = (await a.test('mobs')).mobs.find(m => m.kind === 'boss_tidewife');
    await a.test('mobHit', { mob: mob.id, amount: 99999, source: ['fire'] });
    await sleep(300);
    const asleep = tw(a, m => m.state === 'dormant');
    const r = await a.test('questReset');
    await asleep;
    assert.equal(r.key, 'landing_fires', 'step 1 carved again');
    assert.equal((await a.test('sleeperReq')).status, 'active');
    // and she can be woken again at the end
    await a.test('give', { inv: { oil: 1 } });
    await a.test('chainAt', { region: 'landing', done: 4 });
    await a.test('place', { x: REST.x + 3, z: REST.z });
    await sleep(300);
    const woke = tw(a, m => m.state === 'fighting');
    a.send({ t: 'boss-wake', id: 'tidewife' });
    await woke;
  } finally { a.close(); }
});
