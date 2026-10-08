// Foraging (flag forage): mushrooms, wild mint and seaweed grow on the Landing after (and
// without moving) everything that was there; E picks them; mushrooms roast at a fire; the
// recipes make food from them, and what you eat can calm you and warm you.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG, objectsWithState, nearest, besideSpot } = require('../helpers/world');

let server, layout;
before(async () => { server = await startServer({ env: { FEATURES: 'forage' } }); layout = await server.world(); });
after(async () => { if (server) await server.stop(); });
const sleep = ms => new Promise(r => setTimeout(r, ms));

test('they grow after everything else, which keeps its ids and places', () => {
  const was = WG.features();
  try {
    WG.setFeatures({ ...was, forage: false });
    const a = WG.generateObjects(77);
    WG.setFeatures({ ...was, forage: true });
    const b = WG.generateObjects(77);
    assert.deepEqual(b.slice(0, a.length).map(o => [o.id, o.type, o.x, o.z]), a.map(o => [o.id, o.type, o.x, o.z]));
    const n = t => b.filter(o => o.type === t).length;
    for (const t of ['mushroom', 'mint', 'seaweed']) assert.ok(n(t) > WG.RULES.FORAGE[t.toUpperCase()] * .8, `${t}: ${n(t)}`);
    for (const o of b.slice(a.length)) {
      const h = WG.landingHeightAt(o.x, o.z);
      assert.ok(o.type === 'seaweed' ? h > .3 && h < .75 : h > .3, `${o.type} at ${h.toFixed(2)} m`);   // (seaweed at the water's edge, the rest on land)
    }
  } finally { WG.setFeatures(was); }
});

test('picking each, and they are gone until morning', async () => {
  const c = await server.join('fg');
  const all = objectsWithState(layout, c.welcome);
  for (const [type, item] of [['mushroom', 'mushroom'], ['mint', 'mint'], ['seaweed', 'seaweed']]) {
    const o = nearest(all, WG.SPAWN, x => x.type === type && !x.state.picked);
    assert.ok(o, `a ${type}`);
    await c.test('place', besideSpot(o));
    const t = await c.act('o' + o.id);
    assert.match(t.msg, new RegExp(`\\+${WG.RULES.FORAGE.PICK} ${WG.ITEMS[item].toLowerCase()}`), t.msg);
    await c.settle();
    assert.equal(c.me.inv[item], WG.RULES.FORAGE.PICK);
    await sleep(WG.RULES.ACT_COOLDOWN || 300);
    assert.match((await c.act('o' + o.id)).msg, /morning/);
    assert.equal(WG.THINGS[type].regrow, 1);
  }
  c.close();
});

test('mushrooms roast at a fire, and the recipes make food that calms and warms', async () => {
  const c = await server.join('fc');
  const at = WG.SPAWN;
  await c.test('place', { x: at.x, z: at.z, face: 0 });
  c.send({ t: 'pos', x: at.x, z: at.z, face: 0, moving: false, sprint: false, cam: 0 });
  await c.test('give', { inv: { ...WG.recipeById('campfire').cost, mushroom: 3, seaweed: 3, mint: 3, cooked_fish: 1, coconut: 1, berries: 2, seeds: 2 } });
  const f = (await c.request({ t: 'build', recipe: 'campfire', x: at.x, z: at.z - 1.6 }, 'fire')).fire;
  await c.settle();
  for (let i = 0; i < 2; i++) {
    c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === 'mushroom') });
    await sleep(350);
    assert.match((await c.act('f' + f.id)).msg, /cook the mushrooms/);
  }
  await c.settle();
  assert.equal(c.me.inv.roast_mushroom, 2);
  for (const id of ['forager_stew', 'seaweed_wrap', 'mint_coconut', 'seed_cake', 'mush_bait']) {
    const t = c.next(m => m.t === 'toast' && /You made/.test(m.msg));
    c.send({ t: 'build', recipe: id });
    await t;
  }
  await c.settle();
  for (const k of ['forager_stew', 'seaweed_wrap', 'mint_coconut', 'seed_cake']) assert.equal(c.me.inv[k], 1, k);
  assert.equal(c.me.inv.bait, 2);
  assert.equal(c.me.inv.mushroom || 0, 0);
  // the stew: filling, calming and warming
  await c.test('set', { hunger: 20, dread: 50, warmth: 40 });
  await c.settle();
  const ate = c.next(m => m.t === 'toast' && /eat the forager/i.test(m.msg));
  c.send({ t: 'eat', slot: c.me.slots.findIndex(s => s && s.k === 'forager_stew') });
  await ate; await c.settle();
  const S = WG.itemInfo('forager_stew');
  assert.ok(c.me.hunger >= 20 + S.food - 1, `hunger ${c.me.hunger}`);
  assert.ok(c.me.dread <= 50 + WG.RULES.DREAD.EAT - S.calm + 1, `dread ${c.me.dread}`);
  c.close();
});
