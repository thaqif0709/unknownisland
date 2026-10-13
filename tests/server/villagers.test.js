// The villagers (flag settlement, S3): a quest step brings one up from the shore; they keep a day
// (asleep in the lean-to at night, at work by day, round the fire in the evening), bend to the
// weather and to celebrations, talk when you press E beside them, are sent only to players near the
// village, and are kept with the village.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG } = require('../helpers/world');

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'chains,settlement,bosses,dance' } }); });
after(async () => {
  if (!server) return;
  try { const c = await server.join('tidy'); await c.test('villagers', { come: 'none', celebrate: false }); await c.test('village', { stage: 'campfire' }); await c.test('set', { time: .51, weather: 'clear' }); c.close(); } catch (e) {}
  await server.stop();
});

const SITE = WG.SETTLEMENT, S = WG.RULES.SETTLEMENT, V = WG.RULES.VILLAGERS;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const find = (r, id) => r.list.find(v => v.id === id);

test('a quest step brings its villager up from the shore, and they keep a day', async () => {
  const a = await server.join('neighbour');
  try {
    await a.test('village', { stage: 'settlement' });
    await a.test('set', { time: .35, weather: 'clear' });
    let r = await a.test('villagers', {});
    assert.equal(find(r, 'hob'), undefined, 'nobody yet');
    const roster = a.next(m => m.t === 'villager-roster' && m.list.some(v => v.id === 'hob'), { timeout: 3000 });
    await a.test('village', { step: 'landing_fires' });
    const hob = (await roster).list.find(v => v.id === 'hob');
    assert.equal(hob.name, 'Hob'); assert.ok(hob.look && hob.tag, 'a look and a name-tag colour');
    r = await a.test('villagers', {});
    assert.ok(dist(find(r, 'hob'), SITE) > 6, 'arrives down by the shore');
    // he walks to his work by the fire
    r = await a.test('villagers', { steps: 120 });
    let h = find(r, 'hob');
    assert.ok(dist(h, h.goal) < .1, 'got there'); assert.ok(dist(h, SITE.fire) < 2.5, 'by the fire'); assert.equal(h.pose, 'work', 'tending it');
    // evening: on a seat by the fire; night: asleep under the lean-to
    await a.test('set', { time: .75 });
    h = find(await a.test('villagers', { steps: 80 }), 'hob');
    assert.equal(h.pose, 'sit'); assert.ok(Math.abs(dist(h, SITE.fire) - S.SEAT_R) < .1, 'on a seat');
    await a.test('set', { time: .9 });
    h = find(await a.test('villagers', { steps: 80 }), 'hob');
    assert.equal(h.pose, 'sleep'); assert.ok(dist(h, SITE.leanto) < 2, 'in the lean-to');
    // a storm by day: under the roof
    await a.test('set', { time: .35, weather: 'storm' });
    h = find(await a.test('villagers', { steps: 80 }), 'hob');
    assert.ok(dist(h, SITE.leanto) < 2 && h.pose === 'stand', 'sheltering');
    // something to celebrate: round the fire
    await a.test('set', { weather: 'clear' });
    h = find(await a.test('villagers', { celebrate: true, steps: 100 }), 'hob');   // (up to NOTICE s before setting off, then the walk from the lean-to's far end)
    assert.equal(h.pose, 'dance');
    await a.test('villagers', { celebrate: false });
    // kept with the village
    const saved = await a.test('villageReload');
    assert.ok(saved);
    assert.deepEqual((await a.test('villagers', {})).arrived, ['hob']);
  } finally { a.close(); }
});

test('E beside a villager: a line for everyone near; too far, nothing', async () => {
  const a = await server.join('chatty'), b = await server.join('farfrog');
  try {
    await a.test('set', { time: .35, weather: 'clear' });
    const h = find(await a.test('villagers', { come: 'hob', steps: 120 }), 'hob');
    await a.test('place', { x: h.x + 1, z: h.z });
    await b.test('place', { x: SITE.x + 300, z: SITE.z });
    const said = a.next(m => m.t === 'villager-say' && m.id === 'hob', { timeout: 3000 });
    a.send({ t: 'villager-talk', id: 'hob' });
    const first = await said;
    assert.match(first.text, /Hob/, 'the first time, he says who he is');
    const again = a.next(m => m.t === 'villager-say' && m.id === 'hob', { timeout: 3000 });
    a.send({ t: 'villager-talk', id: 'hob' });
    assert.notEqual((await again).text, first.text, 'not the same line twice');
    // only players near the village are sent the villagers
    const sent = a.next(m => m.t === 'villagers' && m.list.some(v => v[0] === 'hob'), { timeout: 3000 });
    await sent;
    const heard = await b.next(m => m.t === 'villagers', { timeout: 1200 }).then(() => true, () => false);
    assert.equal(heard, false, 'not sent to someone far away');
    // too far to talk
    await a.test('place', { x: h.x + V.REACH + 3, z: h.z });
    const none = a.next(m => m.t === 'villager-say', { timeout: 800 }).then(() => true, () => false);
    a.send({ t: 'villager-talk', id: 'hob' });
    assert.equal(await none, false);
  } finally { a.close(); b.close(); }
});

test('/questreset sends them away; an admin can bring them', async () => {
  const a = await server.join('resetter');
  try {
    await a.test('villagers', { come: 'all' });
    assert.equal((await a.test('villagers', {})).arrived.length, 5);
    await a.test('questReset', {});
    assert.deepEqual((await a.test('villagers', {})).arrived, []);
  } finally { a.close(); }
});
