// The village site (flag settlement, S1): on the north-east cove, cleared of the seed's growth; its
// stage starts at Campfire and moves on with the Landing's quest steps; from Camp on its central
// fire burns for good (never burns down, never doused, never saved); /questreset starts it over.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG } = require('../helpers/world');

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'chains,settlement,bosses' } }); });
after(async () => {
  if (!server) return;
  // (leave the island as other files expect it: the village back at Campfire, the quest line as it was)
  try { const c = await server.join('tidy'); await c.test('village', { stage: 'campfire' }); c.close(); } catch (e) {}
  await server.stop();
});

const SITE = WG.SETTLEMENT, S = WG.RULES.SETTLEMENT;
const fireIn = list => list.find(f => f.id === S.FIRE_ID);

test('the site is on the Landing by the sea, and nothing the seed grows stands on it', async () => {
  assert.ok(WG.heightAt(SITE.x, SITE.z) > 1.2, 'above the beach');
  for (const p of [...SITE.seats, ...SITE.lanterns, SITE.leanto, SITE.pile, SITE.trophy]) assert.ok(WG.heightAt(p.x, p.z) > .3, `on dry ground at ${p.x}, ${p.z}`);
  assert.ok(WG.heightAt(SITE.dock.x, SITE.dock.z) < 0, 'the dock’s spot is at the water');
  assert.equal(WG.worldRegionAt ? WG.worldRegionAt(SITE.x, SITE.z) : 'landing', 'landing');
  const a = await server.join('clearing');
  try {
    const gone = new Map(a.welcome.states.map(([id, s]) => [id, s]));
    const layout = WG.generateObjects(11);   // (the test island's seed)
    const inside = layout.filter(o => Math.hypot(o.x - SITE.x, o.z - SITE.z) < S.CLEAR && ['tree', 'palm', 'rock', 'bush', 'ore', 'dig'].includes(o.type));
    for (const o of inside) assert.ok(gone.get(o.id) && gone.get(o.id).gone, `${o.type} ${o.id} cleared from the site`);
    assert.deepEqual(a.welcome.village, { stage: 'campfire' }, 'it starts at Campfire');
    assert.equal(fireIn(a.welcome.fires), undefined, 'no fire yet: a cold ring');
  } finally { a.close(); }
});

test('quest steps move it on; from Camp its fire never goes out; /questreset starts it over', async () => {
  const a = await server.join('settler');
  try {
    // a step that doesn't open a stage changes nothing
    assert.equal((await a.test('village', { step: 'landing_together' })).stage, 'campfire');
    // the first step (fires to dawn): Camp, and the fire is lit for everyone
    const lit = a.next(m => m.t === 'fire' && m.fire.id === S.FIRE_ID, { timeout: 3000 });
    const moved = a.next(m => m.t === 'village' && m.stage === 'camp', { timeout: 3000 });
    assert.equal((await a.test('village', { step: 'landing_watch' })).stage, 'camp');
    await moved; const f = (await lit).fire;
    assert.ok(Math.hypot(f.x - SITE.x, f.z - SITE.z) < .01, 'in the middle of the village');
    // a whole night passes and the Sleeper douses fires: it still burns
    await a.test('set', { time: .9 });
    await a.test('set', { time: .3 });
    const v = await a.test('village', {});
    assert.equal(v.fire.length, 1);
    assert.equal(v.fire[0].fuel, WG.FIRES.campfire.max, 'never burns down');
    // later steps open later stages, never earlier ones
    assert.equal((await a.test('village', { step: 'landing_bell' })).stage, 'village');
    assert.equal((await a.test('village', { step: 'landing_glass' })).stage, 'village', 'never back');
    // the quest line starts over: so does the village, and its fire goes
    const out = a.next(m => m.t === 'unfire' && m.id === S.FIRE_ID, { timeout: 3000 });
    await a.test('questReset', {});
    await out;
    const v2 = await a.test('village', {});
    assert.equal(v2.stage, 'campfire');
    assert.deepEqual(v2.fire, []);
  } finally { a.close(); }
});

test('from Village on, the lantern ring keeps the whole village clear of fog', async () => {
  const a = await server.join('ring');
  try {
    await a.test('village', { stage: 'settlement' });
    const edge = { x: SITE.x + S.RING - 1, z: SITE.z };
    assert.equal((await a.test('village', { clearAt: edge })).clear, false, 'before: only the fire’s own circle');
    assert.equal((await a.test('village', { stage: 'village', clearAt: edge })).clear, true, 'the lantern ring reaches the edge');
  } finally { a.close(); }
});
