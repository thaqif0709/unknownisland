// The island's creatures (flag wildlife): each kind gives its own loot when caught, the loot makes
// things, and some kinds only turn up at their own hour or in their own weather.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG, landNear } = require('../helpers/world');
const { BUGS, BUG_LOOT } = require('../../server/content/bugs');
const { JOURNAL } = require('../../server/content/journal');

let server;
before(async () => { server = await startServer(); });
after(async () => { if (server) await server.stop(); });

test('every creature has a journal entry and its loot is something you can carry; every loot item is used by a recipe or eaten', () => {
  for (const b of BUGS) {
    assert.ok(JOURNAL.find(e => e.key === b.key), `${b.key} is in the journal`);
    const loot = BUG_LOOT[b.key];
    assert.ok(loot, `${b.key} gives something`);
    for (const k of Object.keys(loot)) if (k !== 'rare') assert.ok(WG.ITEMS[k], `${b.key}: ${k} is an item`);
    if (loot.rare) assert.ok(WG.ITEMS[loot.rare[0]], `${b.key}: its rare ${loot.rare[0]} is an item`);
    if (b.animal) assert.equal(JOURNAL.find(e => e.key === b.key).category, 'animals');
  }
  for (const k of ['glow_dust', 'chitin', 'wing_scales', 'silk', 'feather', 'venom', 'glass_shell'])
    assert.ok(WG.RECIPES.some(r => r.flag === 'wildlife' && r.cost[k]), `${k} makes something`);
  for (const r of WG.RECIPES.filter(r => r.flag === 'wildlife')) for (const k of [...Object.keys(r.cost), ...Object.keys(r.gives)]) assert.ok(WG.ITEMS[k], `${r.id}: ${k}`);
});

test('catching gives each kind’s own loot, and the loot makes a tonic', async () => {
  const a = await server.join('wild');
  const land = landNear({ x: WG.SPAWN.x + 20, z: WG.SPAWN.z - 30 }, a.welcome.fires);
  await a.test('place', land);
  for (const [key, item, n] of [['firefly', 'glow_dust', 1], ['sunwing', 'wing_scales', 1], ['stag_beetle', 'chitin', 2], ['silk_moth', 'silk', 2], ['night_owl', 'feather', 3], ['sand_lizard', 'lizard_tail', 1]]) {
    await a.settle();
    const had = a.me.inv[item] || 0;
    const { bug } = await a.test('bug', { key });
    const t = await a.act('b' + bug);
    assert.match(t.msg, new RegExp(`\\+${n} ${WG.ITEMS[item].toLowerCase()}`), `${key}: ${t.msg}`);
    await a.settle();
    assert.equal((a.me.inv[item] || 0) - had, n, `${key} gave ${n} ${item}`);
  }
  // a second firefly, some mint: a glow tonic
  const { bug } = await a.test('bug', { key: 'firefly' });
  await a.act('b' + bug);
  await a.test('give', { inv: { mint: 1 } });
  assert.match((await a.request({ t: 'build', recipe: 'glow_tonic' }, 'toast')).msg, /You made glow tonic/);
  await a.settle();
  assert.equal(a.me.inv.glow_tonic, 1);
  assert.equal(a.me.inv.glow_dust || 0, 0);
});

test('some only come at their hour or in their weather: mayflies at dawn, ghost crabs at night, petrels in a storm', async () => {
  const a = await server.join('hour');
  // a beach spot by the water
  let spot = null;
  for (let r = 0; r < 80 && !spot; r += 2) for (let k = 0; k < 16 && !spot; k++) {
    const x = WG.SPAWN.x + Math.cos(k * .39) * r, z = WG.SPAWN.z + Math.sin(k * .39) * r, h = WG.heightAt(x, z);
    if (h > .3 && h < 1.1 && WG.biomeAt(x, z, h) === 'beach') spot = { x, z };
  }
  assert.ok(spot, 'a beach');
  const kinds = async set => { await a.test('set', set); return (await a.test('bugKinds', spot)).kinds; };
  const noon = await kinds({ time: .5, weather: 'clear' });
  assert.ok(noon.includes('hermit_crab') && noon.includes('shore_gull'), noon.join());
  assert.ok(!noon.includes('dawn_mayfly') && !noon.includes('ghost_crab') && !noon.includes('storm_petrel'), noon.join());
  assert.ok((await kinds({ time: .27 })).includes('dawn_mayfly'), 'mayflies at dawn');
  const night = await kinds({ time: .95 });
  assert.ok(night.includes('ghost_crab') && !night.includes('hermit_crab'), night.join());
  assert.ok((await kinds({ time: .5, weather: 'storm' })).includes('storm_petrel'), 'petrels in a storm');
  await a.test('set', { time: .51, weather: 'clear' });
});

// ---- under the sea (flag seafloor) ----
test('the sea floor has reefs and trenches, and no shore or shallow has moved', () => {
  const was = WG.features ? { ...WG.features() } : null;
  const at = on => { WG.setFeatures(WG.resolveFeatures('streaming,bigworld,' + (on ? 'seafloor' : '-seafloor'))); const o = []; for (let x = -600; x <= 600; x += 24) for (let z = -300; z <= 700; z += 24) o.push(WG.heightAt(x, z)); return o; };
  const flat = at(false), shaped = at(true);
  let reefs = 0, deep = 0;
  flat.forEach((h, i) => {
    if (h > -5.2) assert.equal(shaped[i], h, 'land, beaches and shallows are exactly as they were');
    else { assert.ok(shaped[i] <= -1.5, `deep water stays deep (${shaped[i]})`); assert.ok(shaped[i] >= -14.5); if (shaped[i] > -4.5) reefs++; if (shaped[i] < -10) deep++; }
  });
  assert.ok(reefs > 20 && deep > 20, `reef banks ${reefs}, trench ${deep}`);
  if (was) WG.setFeatures(was);
});

test('sea creatures live at their depths: reef fish on the reefs by day, jellies at night, anglerfish in the trenches', async () => {
  const a = await server.join('sea');
  const find = ok => { for (let r = 40; r < 700; r += 6) for (let k = 0; k < 40; k++) { const x = WG.SPAWN.x + Math.cos(k * .157) * r, z = WG.SPAWN.z + Math.sin(k * .157) * r, h = WG.heightAt(x, z); if (ok(h, WG.seaShape(x, z))) return { x, z }; } return null; };
  const reef = find((h, s) => h < -2.5 && h > -5.5 && s.reef > .9), trench = find((h, s) => h < -10.5 && s.trench > .9);
  assert.ok(reef && trench, 'a reef and a trench near the Landing');
  const kinds = async (set, spot) => { await a.test('set', set); return (await a.test('bugKinds', spot)).kinds; };
  const day = await kinds({ time: .5, weather: 'clear' }, reef);
  assert.ok(day.includes('clownfish') && day.includes('blue_tang') && !day.includes('moon_jelly') && !day.includes('anglerfish') && !day.includes('sunwing'), day.join());
  assert.ok((await kinds({ time: .95 }, reef)).includes('spiny_lobster'), 'lobsters at night');
  const down = await kinds({ time: .95 }, trench);
  assert.ok(down.includes('anglerfish') && down.includes('moon_jelly') && !down.includes('clownfish'), down.join());
  await a.test('set', { time: .51, weather: 'clear' });
  // catching one gives its loot, and the deep scale makes a diver's draught
  await a.test('place', reef);
  const { bug } = await a.test('bug', { key: 'manta_ray', x: reef.x + .5, z: reef.z });
  assert.match((await a.act('b' + bug)).msg, /\+1 deep scale/);
  await a.test('give', { inv: { seaweed: 2, mint: 1 } });
  assert.match((await a.request({ t: 'build', recipe: 'diver_draught' }, 'toast')).msg, /You made diver’s draught/);
  await a.settle();
  assert.equal(a.me.inv.diver_draught, 2);
});
