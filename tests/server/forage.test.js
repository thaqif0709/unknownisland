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
    for (const t of ['mushroom', 'mint', 'seaweed', 'garlic', 'taro', 'hive', 'shells', 'glowcap']) assert.ok(n(t) > WG.RULES.FORAGE[t === 'shells' ? 'SHELLS' : t.toUpperCase()] * .7, `${t}: ${n(t)}`);
    for (const t of ['salt', 'nest']) assert.ok(n(t) > 4, `${t}: ${n(t)}`);
    for (const o of b.slice(a.length)) {
      const h = WG.landingHeightAt(o.x, o.z), [lo, hi] = { seaweed: [.3, .75], shells: [-.2, .4], salt: [.8, 1.6] }[o.type] || [.3, 99];
      assert.ok(h > lo && h < hi, `${o.type} at ${h.toFixed(2)} m`);   // (seaweed and shellfish at the water's edge, salt above it, the rest on land)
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

const Caves = require('../../server/shared/caves');
const fishing = require('../../server/systems/fishing').methods;
const forage = require('../../server/systems/forage').methods;
// a time of day when the tide is out, and one when it's in
const tideAt = low => { for (let t = 0; t < 1; t += .005) if ((Caves.tideLevel(t) < WG.RULES.FORAGE.LOW_TIDE) === low && t > .3 && t < .7) return t; for (let t = 0; t < 1; t += .005) if ((Caves.tideLevel(t) < WG.RULES.FORAGE.LOW_TIDE) === low) return t; };
const used = new Set();   // (picked in an earlier step: the welcome's states don't know)
const nearOf = (c, type) => nearest(objectsWithState(layout, c.welcome), WG.SPAWN, x => x.type === type && !x.state.picked && !x.state.gone && !used.has(x.id));

test('the second lot: garlic, eggs, salt; taro needs a shovel; the hive stings without a torch', async () => {
  const c = await server.join('f2');
  const pickIt = async (type, re) => { const o = nearOf(c, type); assert.ok(o, type); used.add(o.id); await c.test('place', besideSpot(o)); await sleep(400); const t = await c.act('o' + o.id); assert.match(t.msg, re, `${type}: ${t.msg}`); return o; };
  await pickIt('garlic', /\+2 wild garlic/);
  await pickIt('nest', /\+1 bird egg/);
  await pickIt('salt', /\+1 sea salt/);
  await pickIt('taro', /need a shovel/);
  await c.test('give', { inv: { shovel: 1 } }); await c.settle();
  c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === 'shovel') }); await sleep(200);
  const taro = nearOf(c, 'taro'); used.add(taro.id); await c.test('place', besideSpot(taro)); await sleep(400);
  assert.match((await c.act('o' + taro.id)).msg, /\+2 taro root/);
  await c.test('set', { health: 100 });
  await pickIt('hive', /sting/);
  await c.settle();
  assert.ok(c.me.health <= 100 - WG.RULES.FORAGE.STING + .5, `stung: ${c.me.health}`);
  await c.test('give', { inv: { torch: 1 } }); await c.settle();
  c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === 'torch') }); await sleep(200);
  await pickIt('hive', /smoke of your torch/);
  await c.settle();
  assert.equal(c.me.inv.honey, 4);
  c.close();
});

test('shellfish only at low tide, glowcaps only at night', async () => {
  const c = await server.join('f3');
  const sh = nearOf(c, 'shells');
  await c.test('place', besideSpot(sh));
  await c.test('time', { at: tideAt(false) }); await sleep(400);
  assert.match((await c.act('o' + sh.id)).msg, /low tide/);
  await c.test('time', { at: tideAt(true) }); await sleep(400);
  assert.match((await c.act('o' + sh.id)).msg, /\+2 (mussels|limpets)/);
  const g = nearOf(c, 'glowcap');
  await c.test('place', besideSpot(g));
  await c.test('time', { at: .5 }); await sleep(400);
  assert.match((await c.act('o' + g.id)).msg, /comes out at night/);
  await c.test('time', { at: .02 }); await sleep(400);
  assert.match((await c.act('o' + g.id)).msg, /\+1 glowcap/);
  c.close();
});

test('the new fish bite only in their tide, depth and hour', () => {
  const was = WG.features();
  try {
    WG.setFeatures({ ...was, forage: true, fishing: true });
    const isl = { env: {}, ...fishing, ...forage };
    const keys = (water, x, z, time) => { isl.time = time; return isl.fishFor(water, x, z, false).map(f => f.f.key); };
    let deep = null, shallow = null;
    for (let r = 100; r < 200 && !(deep && shallow); r += .5) { const h = WG.heightAt(r, 0); if (!shallow && h < 0 && h > -.6) shallow = [r, 0]; if (!deep && h < WG.RULES.FORAGE.DEEP - .3) deep = [r, 0]; }
    assert.ok(keys('sea', ...shallow, tideAt(true)).includes('reef_crab'), 'crabs at low tide');
    assert.ok(!keys('sea', ...shallow, tideAt(false)).includes('reef_crab'), 'no crabs at high tide');
    assert.ok(keys('sea', ...shallow, .02).includes('squid') && !keys('sea', ...shallow, .5).includes('squid'), 'squid by night');
    assert.ok(keys('sea', ...deep, .5).includes('sea_eel') && !keys('sea', ...shallow, .5).includes('sea_eel'), 'eels in deep water');
    const sp = WG.SPRINGS[0];
    assert.ok(keys('spring', sp.x, sp.z, .25).includes('rainbow_trout') && !keys('spring', sp.x, sp.z, .6).includes('rainbow_trout'), 'trout at dawn');
    assert.ok(keys('spring', sp.x, sp.z, .6).includes('golden_koi'));
  } finally { WG.setFeatures(was); }
});

test('a crab pot: set in shallow sea, full after sunrise, emptied, then taken back', async () => {
  const c = await server.join('f4');
  let at = null;
  let face = 0;
  for (let a = 0; a < 6.28 && !at; a += .4) for (let r = 20; r < 200 && !at; r += .3) {
    const x = WG.SPAWN.x + Math.sin(a) * r, z = WG.SPAWN.z + Math.cos(a) * r, h = WG.heightAt(x + Math.sin(a) * 1.6, z + Math.cos(a) * 1.6);
    if (WG.heightAt(x, z) > 0 && WG.heightAt(x, z) < .3 && h < 0 && h > -1.2) { at = { x, z }; face = a; }
  }
  assert.ok(at, 'a shore');
  await c.test('place', { ...at, face });
  c.send({ t: 'pos', ...at, face, moving: false, sprint: false, cam: face });
  await c.test('give', { inv: { crab_pot: 1 } }); await c.settle();
  c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === 'crab_pot') }); await sleep(200);
  const set = c.next(m => m.t === 'pots' && m.list.length);
  c.send({ t: 'pot-set' });
  const pot = (await set).list[0];
  assert.equal(pot.n, 0);
  const full = c.next(m => m.t === 'pots' && m.list[0].n > 0);
  await c.test('dawn');
  const n = (await full).list[0].n;
  assert.ok(n >= WG.RULES.FORAGE.POT.CATCH[0] && n <= WG.RULES.FORAGE.POT.CATCH[1]);
  const took = c.next(m => m.t === 'toast' && /haul up the pot/.test(m.msg));
  c.send({ t: 'pot-take', id: pot.id }); await took; await c.settle();
  assert.equal((c.me.inv.reef_crab || 0) + (c.me.inv.shrimp || 0), n);
  const back = c.next(m => m.t === 'pots' && !m.list.length);
  c.send({ t: 'pot-take', id: pot.id }); await back; await c.settle();
  assert.equal(c.me.inv.crab_pot, 1);
  c.close();
});

test('recipes that need clean water and a fire (no village), and food that leaves you well fed', async () => {
  const c = await server.join('f5');
  const at = { x: WG.SPAWN.x + 12, z: WG.SPAWN.z - 30 };   // (away from the fire an earlier test built)
  await c.test('place', { x: at.x, z: at.z, face: 0 });
  await c.test('give', { inv: { mint: 1, honey: 1, cooked_puffer: 1, salt: 2, cooked_fish: 1 } });
  const no = c.next(m => m.t === 'toast' && /clean water/.test(m.msg));
  c.send({ t: 'build', recipe: 'honey_tea' }); await no;
  await c.test('give', { buckets: [{}] }); await c.settle();
  const drinks = c.me.buckets[0].drinks;
  const tea = c.next(m => m.t === 'toast' && /You made/.test(m.msg));
  c.send({ t: 'build', recipe: 'honey_tea' }); await tea; await c.settle();
  assert.equal(c.me.inv.honey_tea, 1); assert.equal(c.me.buckets[0].drinks, drinks - 1);
  const fireless = c.next(m => m.t === 'toast' && /lit fire/.test(m.msg));
  c.send({ t: 'build', recipe: 'puffer_sashimi' }); await fireless;
  // well fed: salted fish
  await c.test('set', { hunger: 30 });
  const salted = c.next(m => m.t === 'toast' && /You made/.test(m.msg));
  c.send({ t: 'build', recipe: 'salted_fish' }); await salted; await c.settle();
  const ate = c.next(m => m.t === 'toast' && /keep you going/.test(m.msg));
  c.send({ t: 'eat', slot: c.me.slots.findIndex(s => s && s.k === 'salted_fish') });
  await ate; await c.settle();
  assert.equal(c.me.fed.k, 'full');
  assert.ok(c.me.fed.left > 290);
  c.close();
});
