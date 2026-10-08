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
    const layout = await server.world();   // (the island's own layout, as the server grew it with its own flags)
    const inside = layout.filter(o => Math.hypot(o.x - SITE.x, o.z - SITE.z) < S.SIZE.campfire[1] && ['tree', 'palm', 'rock', 'bush', 'ore', 'dig'].includes(o.type));
    for (const o of inside) assert.ok(gone.get(o.id) && gone.get(o.id).gone, `${o.type} ${o.id} cleared from the site`);
    assert.equal(a.welcome.village.stage, 'campfire', 'it starts at Campfire');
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

test('it grows with its stage: the fog-free village and the cleared ground widen, and come back in on a reset', async () => {
  const a = await server.join('grower');
  try {
    const at = r => ({ x: SITE.x + r, z: SITE.z });
    // the edge of the village at Village: not yet at Settlement, fog-free at Village
    await a.test('village', { stage: 'settlement' });
    assert.equal((await a.test('village', { clearAt: at(S.SIZE.village[0] - 1) })).clear, false, 'outside the Settlement');
    // something the seed grows between the two cleared edges: there at Settlement, cleared at Home, back on a reset
    const layout = WG.generateObjects(11), d = o => Math.hypot(o.x - SITE.x, o.z - SITE.z);
    const tree = layout.find(o => (o.type === 'tree' || o.type === 'rock' || o.type === 'bush') && d(o) > S.SIZE.settlement[1] + .5 && d(o) < S.SIZE.home[1] - .5);
    assert.ok(tree, 'something grows there to clear');
    const cleared = a.next(m => m.t === 'objs' && m.list.some(([id, s]) => id === tree.id && s.gone), { timeout: 3000 });
    assert.equal((await a.test('village', { stage: 'village', clearAt: at(S.SIZE.village[0] - 1) })).clear, true, 'the Village is fog-free to its edge');
    await a.test('village', { stage: 'home' });
    await cleared;
    const back = a.next(m => m.t === 'objs' && m.list.some(([id, s]) => id === tree.id && !s.gone), { timeout: 3000 });
    await a.test('village', { stage: 'campfire' });
    await back;
    assert.equal((await a.test('village', { clearAt: at(3) })).clear, false, 'a cold ring keeps no fog away');
  } finally { a.close(); }
});

test('in the village, dread only goes down and you keep warm, even alone at night', async () => {
  const a = await server.join('calm');
  try {
    await a.test('village', { stage: 'camp' });
    await a.test('place', { x: SITE.x + 7, z: SITE.z + 2 });   // inside, away from the fire's own warmth
    await a.test('set', { time: .9, weather: 'clear', health: 100, hunger: 100, thirst: 100, dread: 40 });
    await new Promise(r => setTimeout(r, 1500));
    const s = await a.test('state');
    assert.ok(s.dread < 40, `dread went down (${s.dread})`);
    assert.equal(s.warm, true, 'warm, away from the fire');
    await a.test('place', { x: SITE.x + S.SIZE.camp[0] + 6, z: SITE.z });   // (outside it: cold)
    await new Promise(r => setTimeout(r, 400));
    assert.equal((await a.test('state')).warm, false, 'cold outside it');
    await a.test('village', { stage: 'campfire' });
  } finally { a.close(); }
});
