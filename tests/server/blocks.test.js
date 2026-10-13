// Building with blocks (B1, flag building): the rules (server/shared/blocks.js), and placing and
// breaking on a running island: the ground rule, what's in the way, reach, the zones, the items
// going and coming back, everyone told, and the blocks still there after a restart.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG } = require('../helpers/world');
const B = require('../../server/shared/blocks');

test('the rules: shapes, the ground level, stairs facing away, rays', () => {
  assert.deepEqual(B.boxes({ s: 'block' }), [[0, 0, 0, 1, 1, 1]]);
  assert.deepEqual(B.boxes({ s: 'slab', u: 1 }), [[0, .5, 0, 1, 1, 1]]);
  assert.equal(B.boxes({ s: 'stairs', r: 2 }).length, 2);
  const slope = (x, z) => x * .6;   // a slope rising to +x
  assert.equal(B.groundLevel(slope, 3, 0), 1, 'the lowest corner, rounded down: it sinks into the slope');
  assert.equal(B.facing(0, 0, 3, 0), 1, 'stairs climb away from you');
  const cells = new Map([[B.key(2, 0, 0), { m: 'stone', s: 'block' }]]);
  const get = (i, k, j) => cells.get(B.key(i, k, j)) || null;
  const hit = B.raycast(get, { x: .5, y: .5, z: .5 }, { x: 1, y: 0, z: 0 }, 6);
  assert.deepEqual([hit.i, hit.k, hit.j, hit.n], [2, 0, 0, [-1, 0, 0]], 'the face you look at, and which way it faces');
  const w = { get, heightAt: () => .2, zones: {} };
  assert.equal(B.canPlace(w, 1, 0, 0), '', 'beside a block, on the ground');
  assert.match(B.canPlace(w, 5, 3, 5), /against the ground or another block/);
  assert.match(B.canPlace(w, 2, 0, 0), /already/);
  assert.match(B.canPlace({ ...w, heightAt: () => 3.5 }, 7, 1, 7), /in the ground/);
  assert.match(B.canPlace({ ...w, zones: { spawn: { x: 7, z: 7 } } }, 7, 0, 7), /beach/);
});

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'building,slots' } }); });
after(async () => { if (server) await server.stop(); });

const hold = async (c, item, n = 10) => {
  await c.test('give', { inv: { [item]: n } });
  const has = () => c.me && c.me.slots && c.me.slots.some(s => s && s.k === item);
  if (!has()) await c.next(m => m.t === 'me' && has());
  c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === item) });
  await new Promise(r => setTimeout(r, 150));
};
const count = (c, item) => c.me.slots.filter(s => s && s.k === item).reduce((a, s) => a + s.n, 0);
const counted = async (c, item, n) => { if (count(c, item) !== n) await c.next(m => m.t === 'me' && count(c, item) === n); };   // (the 'me' may already be in)

test('place on the ground and against blocks; refused when too far, in the way or already taken; break gives it back', async () => {
  const a = await server.join('builder'), b = await server.join('watcher');
  try {
    const site = await a.test('openGround', { x: WG.SPAWN.x + 22, z: WG.SPAWN.z + 18, size: 3 });
    assert.ok(!site.none, 'somewhere open to build');
    const g = (i, j) => B.groundLevel(WG.heightAt, i, j);
    const { i, j } = site;
    await a.test('place', { x: i - 1.5, z: j + .5 });
    await b.test('place', { x: i - 1.5, z: j + 2.5 });
    await hold(a, 'planks_block');
    const before = count(a, 'planks_block');
    // on the ground: the level below the lowest ground under it
    let told = b.next(m => m.t === 'block' && m.set);
    a.send({ t: 'block-place', i, k: g(i, j), j });
    assert.deepEqual((await told).set[0].slice(0, 5), [i, g(i, j), j, 'planks', 'block'], 'everyone sees it');
    await counted(a, 'planks_block', before - 1);
    // on top of it, against it
    told = b.next(m => m.t === 'block' && m.set);
    a.send({ t: 'block-place', i, k: g(i, j) + 1, j });
    await told;
    // floating in the air, or where one already is: no
    let no = a.next(m => m.t === 'block-no');
    a.send({ t: 'block-place', i: i + 2, k: g(i + 2, j) + 3, j });
    assert.match((await no).why, /against the ground or another block/);
    no = a.next(m => m.t === 'block-no');
    a.send({ t: 'block-place', i, k: g(i, j), j });
    assert.match((await no).why, /already/);
    // too far
    no = a.next(m => m.t === 'block-no');
    a.send({ t: 'block-place', i: i + 30, k: g(i + 30, j), j });
    assert.match((await no).why, /far/);
    // the other frog standing in a cell
    await b.test('place', { x: i + 1.5, z: j + .5 });
    no = a.next(m => m.t === 'block-no');
    a.send({ t: 'block-place', i: i + 1, k: g(i + 1, j), j });
    assert.match((await no).why, /in the way/);
    // stairs: which way, and up top
    await hold(a, 'stone_stairs');
    told = b.next(m => m.t === 'block' && m.set);
    a.send({ t: 'block-place', i, k: g(i, j) + 2, j, r: 3, u: 1 });
    assert.deepEqual((await told).set[0].slice(3, 7), ['stone', 'stairs', 3, 1]);
    // break: gone for everyone, and back in the bag
    await counted(a, 'stone_stairs', 9);   // (one placed)
    const gone = b.next(m => m.t === 'block' && m.del);
    const stairs = 9;
    a.send({ t: 'block-break', i, k: g(i, j) + 2, j });
    assert.deepEqual((await gone).del, [i, g(i, j) + 2, j]);
    await counted(a, 'stone_stairs', stairs + 1);
    // a newcomer gets what's built
    const c = await server.join('newcomer');
    assert.equal(c.welcome.blocks.length, 2);
    c.close();
  } finally { a.close(); b.close(); }
});

test('not in the zones: the arrival beach, by a carving stone or a lantern', async () => {
  const a = await server.join('zoner');
  try {
    await hold(a, 'planks_block');
    const sx = Math.floor(WG.SPAWN.x), sz = Math.floor(WG.SPAWN.z);
    await a.test('place', { x: WG.SPAWN.x + 1, z: WG.SPAWN.z + 1 });
    const no = a.next(m => m.t === 'block-no');
    a.send({ t: 'block-place', i: sx, k: B.groundLevel(WG.heightAt, sx, sz), j: sz });
    assert.match((await no).why, /beach/);
  } finally { a.close(); }
});

test('saved: blocks come back when the island is loaded again', async () => {
  const { createStore } = require('../../server/store');
  const { Island } = require('../../server/world');
  const store = createStore();   // (no DATABASE_URL in the tests: the memory store)
  const isl = await Island.load(store, 2);
  isl.blocks.set(B.key(5, 1, 7), { m: 'log', s: 'stairs', r: 2, u: 1 });
  isl.blockChanged({ i: 5, k: 1, j: 7 }, 'place', { m: 'log', s: 'stairs', r: 2, u: 1 }, null);
  await isl.blocksSave();
  const again = await Island.load(store, 2);
  assert.deepEqual(again.blockAt(5, 1, 7), { m: 'log', s: 'stairs', r: 2, u: 1, o: 0, p: 0 });
  // a chest keeps what's in it, and paint stays
  again.blocks.set(B.key(6, 1, 7), { m: 'planks', s: 'chest', r: 0, u: 0, o: 0, p: 'mint', c: { stone: 4 } });
  again.blockChanged({ i: 6, k: 1, j: 7 }, 'place', again.blockAt(6, 1, 7), null);
  await again.blocksSave();
  const third = await Island.load(store, 2);
  assert.deepEqual(third.blockAt(6, 1, 7).c, { stone: 4 });
  assert.equal(third.blockAt(6, 1, 7).p, 'mint');
  // and gone again once broken
  again.blocks.delete(B.key(5, 1, 7)); again.blockChanged({ i: 5, k: 1, j: 7 }, 'break', { m: 'log', s: 'stairs' }, null);
  await again.blocksSave();
  assert.equal((await Island.load(store, 2)).blockAt(5, 1, 7), null);
});

test('B2: a door is two blocks high, opens for anyone, and breaks as one; fences join up', async () => {
  const a = await server.join('carpenter'), b = await server.join('neighbour');
  try {
    const site = await a.test('openGround', { x: WG.SPAWN.x - 24, z: WG.SPAWN.z + 20, size: 3 });
    assert.ok(!site.none);
    const { i, j } = site, g = B.groundLevel(WG.heightAt, i, j);
    await a.test('place', { x: i - 1.5, z: j + .5 });
    await b.test('place', { x: i + .5, z: j - 1.5 });
    await hold(a, 'door');
    let told = b.next(m => m.t === 'block' && m.set);
    a.send({ t: 'block-place', i, k: g, j, r: 1 });
    const two = (await told).set;
    assert.deepEqual(two.map(c => c.slice(1, 2).concat(c.slice(4, 7))), [[g, 'door', 1, 0], [g + 1, 'door', 1, 1]], 'the bottom and the top');
    // the other player opens it, and shuts it
    told = a.next(m => m.t === 'block' && m.door === 'open');
    b.send({ t: 'block-use', i, k: g + 1, j });
    assert.ok((await told).set.every(c => c[7] === 1), 'both halves open');
    told = a.next(m => m.t === 'block' && m.door === 'shut');
    b.send({ t: 'block-use', i, k: g, j });
    await told;
    // broken from its top: both halves go, one door back
    await counted(a, 'door', 9);
    told = b.next(m => m.t === 'block' && m.dels);
    a.send({ t: 'block-break', i, k: g + 1, j });
    assert.equal((await told).dels.length, 2);
    await counted(a, 'door', 10);
    assert.deepEqual(B.boxes({ s: 'fence' }, (di) => (di === 1 ? { s: 'fence' } : null)).length, 2, 'a fence joins the fence beside it');
  } finally { a.close(); b.close(); }
});

test('B2: /rollback undoes what one player built and broke', async () => {
  const BOSS = 'rb' + Date.now().toString(36).slice(-6);
  const s2 = await startServer({ env: { FEATURES: 'building,slots', ADMINS: BOSS } });
  const boss = await s2.join('rb', { username: BOSS }), vandal = await s2.join('vandal');
  try {
    const site = await vandal.test('openGround', { x: WG.SPAWN.x + 30, z: WG.SPAWN.z - 20, size: 3 });
    const { i, j } = site, g = B.groundLevel(WG.heightAt, i, j);
    await vandal.test('place', { x: i - 1.5, z: j + .5 });
    await hold(vandal, 'stone_block');
    for (const k of [g, g + 1]) { const t = vandal.next(m => (m.t === 'block' && m.set) || m.t === 'block-no'); vandal.send({ t: 'block-place', i, k, j }); const r = await t; assert.ok(r.set, r.why); }
    const undone = boss.next(m => m.t === 'block' && m.dels && m.dels.length === 2);
    const said = boss.next(m => m.t === 'chat' && /Undid 2 blocks/.test(m.text));
    boss.send({ t: 'chat', text: `/rollback ${vandal.name} 10m` });
    await undone; await said;
    const c = await s2.join('later');
    assert.equal(c.welcome.blocks.length, 0, 'gone for good');
    c.close();
  } finally { boss.close(); vandal.close(); await s2.stop(); }
});

test('B4: indoors (a roof and walls round you): dry, warm, and dread doesn\'t build', async () => {
  const a = await server.join('homebody');
  try {
    const site = await a.test('openGround', { x: WG.SPAWN.x - 30, z: WG.SPAWN.z - 24, size: 3 });
    const { i, j } = site, ci = i + 1, cj = j + 1, g = B.groundLevel(WG.heightAt, ci, cj);
    await a.test('place', { x: ci + .5, z: cj + .5 });
    await a.test('set', { time: .9, dread: 30, weather: 'rain' });
    await new Promise(r => setTimeout(r, 2500));
    assert.equal(a.me.indoors, false, 'out in the open');
    assert.ok(a.me.dread > 30, `outside at night, alone: dread builds (${a.me.dread})`);
    // a hut: walls round you two high, a roof over you
    const cells = [];
    for (const [di, dj] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) for (const dk of [0, 1]) cells.push([ci + di, g + dk, cj + dj, 'planks', 'block']);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) cells.push([ci + di, g + 3, cj + dj, 'thatch', 'block']);
    await a.test('blockSet', { cells });
    await a.next(m => m.t === 'toast' && /Indoors/.test(m.msg), { timeout: 4000 });
    await a.test('set', { dread: 30 });
    await new Promise(r => setTimeout(r, 2500));
    assert.equal(a.me.indoors, true);
    assert.equal(a.me.warm, true, 'warm indoors');
    assert.ok(a.me.dread <= 30, `no dread builds indoors (${a.me.dread})`);
  } finally { await a.test('blockSet', { clear: true }).catch(() => {}); a.close(); }
});

test('B3: a chest holds things for anyone and drops them in a sack when broken; paint; a bed is where you wake', async () => {
  const a = await server.join('settler'), b = await server.join('lodger');
  try {
    const site = await a.test('openGround', { x: WG.SPAWN.x + 26, z: WG.SPAWN.z - 30, size: 3 });
    const { i, j } = site, g = (x, z) => B.groundLevel(WG.heightAt, x, z);
    await a.test('place', { x: i - 1, z: j + .5 }); await b.test('place', { x: i - 1, z: j + 2.5 });
    // a chest: a puts berries in, b takes them out
    await hold(a, 'chest');
    let t = a.next(m => m.t === 'block' && m.set); a.send({ t: 'block-place', i, k: g(i, j), j }); await t;
    await a.test('give', { inv: { berries: 6 } }); await new Promise(r => setTimeout(r, 200));
    a.send({ t: 'select', slot: a.me.slots.findIndex(s => s && s.k === 'berries') }); await new Promise(r => setTimeout(r, 200));
    t = a.next(m => m.t === 'chest' && m.items.berries === 6);
    a.send({ t: 'chest-put', i, k: g(i, j), j, n: 99 }); await t;
    t = b.next(m => m.t === 'chest' && !m.items.berries);
    b.send({ t: 'chest-take', i, k: g(i, j), j, key: 'berries' }); await t;
    await b.next(m => m.t === 'me' && b.me.slots.some(s => s && s.k === 'berries' && s.n === 6), { timeout: 3000 }).catch(() => {});
    assert.ok(b.me.slots.some(s => s && s.k === 'berries' && s.n === 6), 'the other player took them');
    // put something back, break the chest: it's in a sack there
    await hold(a, 'stone');
    t = a.next(m => m.t === 'chest' && m.items.stone);
    a.send({ t: 'chest-put', i, k: g(i, j), j, n: 3 }); await t;
    const sack = a.next(m => m.t === 'drop' || m.t === 'drops' || (m.t === 'sack'), { timeout: 3000 }).catch(() => null);
    a.send({ t: 'block-break', i, k: g(i, j), j });
    assert.ok(await sack, 'a sack where the chest stood');
    // paint a plank block with berries: red
    await hold(a, 'planks_block');
    t = a.next(m => m.t === 'block' && m.set); a.send({ t: 'block-place', i: i + 1, k: g(i + 1, j), j }); await t;
    await hold(a, 'berries');
    t = b.next(m => m.t === 'block' && m.set && m.set[0][8] === 'berries');
    a.send({ t: 'block-paint', i: i + 1, k: g(i + 1, j), j }); await t;
    // a bed: sleep in it, then knocked down far away, you wake there
    await hold(a, 'bed');
    t = a.next(m => m.t === 'block' && m.set); a.send({ t: 'block-place', i, k: g(i, j + 1), j: j + 1, r: 0 }); await t;
    await a.test('place', { x: i + .5, z: j + 1.5 });
    a.send({ t: 'select', slot: -1 });
    a.send({ t: 'sit', on: true });
    const here = a.next(m => m.t === 'toast' && /wake here/.test(m.msg));
    a.send({ t: 'sleep', on: true, bed: [i, g(i, j + 1), j + 1] });
    await here;
    a.send({ t: 'sit', on: false });
    await a.test('place', { x: i + 40, z: j + 40 });
    const at = await a.test('respawnAt', {});
    assert.ok(Math.hypot(at.x - (i + .5), at.z - (j + 1.5)) < .1, `you wake at your bed (${at.x}, ${at.z})`);
    assert.match(at.say, /bed/);
  } finally { a.close(); b.close(); }
});

test('G1: dig a plot, plant, water, it grows a day each watered sunrise, harvest; mushrooms want a roof', async () => {
  const a = await server.join('gardener');
  try {
    const site = await a.test('openGround', { x: WG.SPAWN.x - 18, z: WG.SPAWN.z - 34, size: 3 });
    const { i, j } = site, cs = B.corners(WG.heightAt, i + 1, j + 1);
    assert.ok(Math.max(...cs) - Math.min(...cs) <= WG.RULES.FARM.SLOPE, 'gentle ground');
    const g = B.groundLevel(WG.heightAt, i + 1, j + 1), cell = { i: i + 1, k: g, j: j + 1 };
    await a.test('place', { x: i - .5, z: j + 1.5 });
    await a.test('set', { weather: 'clear' });
    await hold(a, 'shovel', 1);
    let t = a.next(m => m.t === 'block' && m.set && m.set[0][4] === 'plot');
    a.send({ t: 'plot-dig', i: cell.i, j: cell.j }); await t;
    // mushrooms: not out in the open
    await hold(a, 'spores');
    t = a.next(m => m.t === 'toast' && /shade/.test(m.msg));
    a.send({ t: 'plot-use', ...cell }); await t;
    // mint: two days
    await hold(a, 'mint_cutting');
    t = a.next(m => m.t === 'block' && m.set && m.set[0][9] && m.set[0][9].cr);
    a.send({ t: 'plot-use', ...cell });
    assert.deepEqual((await t).set[0][9].cr, { c: 'mint', g: 0, w: 0 });
    const water = async () => {
      await a.test('give', { buckets: [{ mat: 'wood', water: 'sea' }] });
      await new Promise(r => setTimeout(r, 200));
      a.send({ t: 'select', slot: a.me.slots.findIndex(s => s && s.b != null && (a.me.buckets || []).some(b => b.id === s.b && b.water === 'sea')) });
      await new Promise(r => setTimeout(r, 200));
      const w = a.next(m => m.t === 'block' && m.set && m.set[0][9] && m.set[0][9].cr && m.set[0][9].cr.w === 1);
      a.send({ t: 'plot-use', ...cell }); await w;
    };
    const dawn = async () => { const d = a.next(m => m.t === 'dawn', { timeout: 8000 }); await a.test('set', { time: .2495, weather: 'clear' }); await d; await a.test('set', { weather: 'clear' }); await new Promise(r => setTimeout(r, 200)); };
    const grown = () => a.messages.filter(m => m.t === 'block' && m.set).map(m => m.set.find(c => c[0] === cell.i && c[1] === cell.k && c[2] === cell.j)).filter(Boolean).pop()[9].cr;
    await water(); await dawn();
    assert.equal(grown().g, 1, 'watered: a day grown');
    await dawn();
    assert.equal(grown().g, 1, 'not watered: it waits (and doesn\'t die)');
    await water(); await dawn();
    assert.equal(grown().g, 2, 'ripe');
    // harvest: the mint and a cutting back; the plot stays, empty
    a.send({ t: 'select', slot: -1 }); await new Promise(r => setTimeout(r, 150));
    const before = count(a, 'mint');
    t = a.next(m => m.t === 'toast' && /harvest/.test(m.msg));
    a.send({ t: 'plot-use', ...cell }); await t;
    await counted(a, 'mint', before + 3);
    assert.ok(count(a, 'mint_cutting') >= 10, 'a cutting back');
  } finally { await a.test('blockSet', { clear: true }).catch(() => {}); a.close(); }
});

test('B3: a shelf holds up to four things for show; empty-handed, E takes the last back', async () => {
  const a = await server.join('collector');
  try {
    const site = await a.test('openGround', { x: WG.SPAWN.x + 34, z: WG.SPAWN.z + 26, size: 3 });
    const { i, j } = site, g = B.groundLevel(WG.heightAt, i, j);
    await a.test('blockSet', { cells: [[i, g, j, 'planks', 'shelf', 0]] });
    await a.test('place', { x: i + .5, z: j + 1.5 });
    await hold(a, 'pearl');
    let t = a.next(m => m.t === 'block' && m.set && m.set[0][9] && m.set[0][9].sh);
    a.send({ t: 'shelf-use', i, k: g, j });
    assert.deepEqual((await t).set[0][9].sh, ['pearl']);
    await counted(a, 'pearl', 9);
    a.send({ t: 'select', slot: -1 }); await new Promise(r => setTimeout(r, 150));
    t = a.next(m => m.t === 'block' && m.set && m.set[0][9] === 0);
    a.send({ t: 'shelf-use', i, k: g, j }); await t;
    await counted(a, 'pearl', 10);
  } finally { await a.test('blockSet', { clear: true }).catch(() => {}); a.close(); }
});
