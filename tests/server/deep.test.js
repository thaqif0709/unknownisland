// The Deep (C8, flag deep): tunnels far underground joining the Landing's sea cave, the Stairs'
// old mine and the Wood's root hollow. Rock over the roof all the way, a floor you can walk;
// you step into it only where it joins a cave (never from the surface), you can't leave it
// for the surface, and the Veil turns you around under a land that isn't open yet.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG } = require('../helpers/world');
const Caves = require('../../server/shared/caves');

const FEATURES = 'caves,streaming,bigworld,region-stair,region-wood,deep';
let server;
before(async () => { server = await startServer({ env: { FEATURES } }); });
after(async () => { if (server) await server.stop(); });

const sleep = ms => new Promise(r => setTimeout(r, ms));
WG.setFeatures(WG.resolveFeatures(FEATURES));
const region = id => Caves.generateCave({ region: id, ...require(`../../server/regions/${id}`).cave });
const CAVES = ['landing', 'stair', 'wood'].map(region), [SEA, MINE] = CAVES;
const DEEP = Caves.generateDeep(require('../../server/regions/deep'), CAVES, WG.heightAt);
const route = k => DEEP.nodes.filter(n => n.k === k);
const T = Caves.CAVE.TIDE;

// Walk at walking pace through these points, in cave `under` (a function of where you are).
async function walk(c, from, points, under) {
  let at = from;
  for (const to of points) {
    const d = Math.hypot(to.x - at.x, to.z - at.z), k = Math.max(1, Math.ceil(d / .4));
    for (let i = 1; i <= k; i++) {
      const x = at.x + (to.x - at.x) * i / k, z = at.z + (to.z - at.z) * i / k;
      c.send({ t: 'pos', x, z, face: 0, moving: true, sprint: false, cam: 0, under: under(x, z) });
      await sleep(100);
    }
    at = to;
  }
  return at;
}
const corrected = c => c.messages.filter(m => m.t === 'correct');

test('the Deep: two routes, rock over the roof all the way, a floor you can walk, level with the caves it joins', () => {
  assert.deepEqual(DEEP.routes, [{ a: 'seacave', b: 'oldmine' }, { a: 'oldmine', b: 'roothollow' }]);
  for (const n of DEEP.nodes) {
    const hit = Caves.caveHit(DEEP, n.x, n.z);
    assert.ok(WG.heightAt(n.x, n.z) - hit.roof >= Caves.CAVE.DEEP.COVER - .3, `rock over the roof at ${n.x}, ${n.z}`);
    assert.ok(n.s >= Caves.CAVE.DEEP.S0, 'dark all the way');
  }
  for (const k of [0, 1]) {
    const r = route(k);
    for (let i = 1; i < r.length; i++) assert.ok(Math.abs(r[i].y - r[i - 1].y) / Math.hypot(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z) < .3, 'never too steep');
    assert.ok(r.length * Caves.CAVE.STEP > 700, `a long way (${r.length * Caves.CAVE.STEP} m)`);
  }
  for (const j of DEEP.joins) {
    const c = CAVES.find(q => q.id === j.cave), hit = Caves.caveHit(c, j.x, j.z);
    assert.ok(hit && Math.abs(hit.floor - j.y) < .3, `level with ${j.cave} where it joins`);
  }
  // it never cuts the ground (no mouth)
  assert.equal(Caves.caveAt([DEEP], route(1)[200].x, route(1)[200].z), null);
});

test('from the sea cave into the Deep at low tide, never up to the surface, and never in from it', async () => {
  const a = await server.join('dp');
  assert.ok(a.welcome.caves.some(c => c.id === 'deep' && c.deep), 'the Deep is in the welcome');
  await a.test('time', { at: T.PHASE + .5 });   // low tide
  const j = DEEP.joins.find(q => q.cave === 'seacave'), r = route(0);
  await a.test('place', { x: j.x, z: j.z, under: 'seacave' });
  await sleep(300);
  const n0 = corrected(a).length;
  const at = await walk(a, { x: j.x, z: j.z }, r.slice(1, 12), (x, z) => (Caves.caveHit(SEA, x, z) ? 'seacave' : 'deep'));
  await sleep(300);
  assert.equal(corrected(a).length, n0, 'walked into the Deep without being turned back');
  assert.equal(a.snap.p.find(q => q[0] === a.id)[7], 'deep');
  // up to the surface from down here: no
  a.send({ t: 'pos', x: at.x + .3, z: at.z, face: 0, moving: true, sprint: false, cam: 0 });
  await sleep(300);
  assert.equal(corrected(a).pop().under, 'deep', 'no way up out of the Deep');
  // in from the surface, over the middle of it: no
  const b = await server.join('dps'), mid = route(1)[200];
  await b.test('place', { x: mid.x + 1, z: mid.z });
  await sleep(200);
  b.send({ t: 'pos', x: mid.x, z: mid.z, face: 0, moving: true, sprint: false, cam: 0, under: 'deep' });
  await sleep(300);
  assert.ok(corrected(b).some(m => !m.under), 'no way down into it from the surface');
});

test('the Veil turns you around under the Stairs until they are open; then on into the old mine', async () => {
  const a = await server.join('dpv');
  await a.test('set', { health: 100, hunger: 100, thirst: 100 });
  const r = route(0), border = r.findIndex((n, i) => i > 125 && WG.regionAt(n.x, n.z) === 'stair');
  const before0 = r[border - 3];
  await a.test('place', { x: before0.x, z: before0.z, under: 'deep' });
  await walk(a, before0, [r[border + 2]], () => 'deep');
  await sleep(300);
  assert.ok(a.messages.some(m => m.t === 'veil'), 'turned around by the Veil underground');
  await a.test('open', { region: 'stair' });
  const last = r[r.length - 4], j = DEEP.joins.find(q => q.cave === 'oldmine' && Math.hypot(q.x - last.x, q.z - last.z) < 20);
  await a.test('place', { x: last.x, z: last.z, under: 'deep' });
  await sleep(300);
  const n0 = corrected(a).length;
  // to where it joins the mine, then a few steps along the mine's passage
  const along = MINE.nodes.find(n => n.s > 10 && n.s < 14);
  await walk(a, last, [r[r.length - 1], { x: j.x, z: j.z }, along], (x, z) => (Caves.caveHit(DEEP, x, z) ? 'deep' : 'oldmine'));
  await sleep(300);
  assert.equal(corrected(a).length, n0, 'walked out of the Deep into the old mine');
  assert.equal(a.snap.p.find(q => q[0] === a.id)[7], 'oldmine');
});
