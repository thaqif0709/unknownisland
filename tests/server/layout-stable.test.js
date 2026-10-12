// The Landing's things keep their ids whatever ground is levelled for a building: they're scattered
// on the island's natural ground, so turning the settlement (and the Cooking Shelter's levelled
// ground) on or off moves none of them. Migration 0014 moves what was saved while they were
// scattered on the levelled ground (8 to 9 October 2026) onto their ids on the natural ground.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const WG = require('../../server/shared/world-gen');
const { up } = require('../../server/migrations/0014-objects-natural-ground');
const { up: up15 } = require('../../server/migrations/0015-objects-natural-ground-island2-only');

const where = o => `${o.type}@${o.x},${o.z}`;
const SEEDS = [11, 1000, 24757, 127704];
const withFeatures = async (f, fn) => { const was = WG.features(); try { WG.setFeatures({ ...was, ...f }); return await fn(); } finally { WG.setFeatures(was); } };

test('the levelled ground under the Cooking Shelter moves nothing: every object and lantern keeps its id', async () => {
  for (const seed of SEEDS) {
    const off = await withFeatures({ settlement: false }, () => [WG.generateObjects(seed).map(where), WG.generateLanterns(seed).map(where)]);
    const on = await withFeatures({ settlement: true }, () => [WG.generateObjects(seed).map(where), WG.generateLanterns(seed).map(where)]);
    assert.deepEqual(on[0], off[0], `seed ${seed}: objects`);
    assert.deepEqual(on[1], off[1], `seed ${seed}: lanterns`);
  }
});

// a pretend database holding just what the migration reads and writes
function fakeDb(islands) {
  const objs = [];
  const q = async (sql, p = []) => {
    if (/^SELECT id, seed FROM islands WHERE id <> \$1/.test(sql)) return { rows: islands.filter(i => i.id !== p[0]) };
    if (/^SELECT id, seed FROM islands/.test(sql)) return { rows: islands };
    if (/^SELECT obj_id, state(, chunk)? FROM world_objects/.test(sql)) return { rows: objs.filter(r => r.island_id === p[0] && r.obj_id < p[1]).map(r => ({ obj_id: r.obj_id, state: r.state, chunk: r.chunk })) };
    if (/^DELETE FROM world_objects/.test(sql)) { for (let i = objs.length - 1; i >= 0; i--) if (objs[i].island_id === p[0] && objs[i].obj_id < p[1]) objs.splice(i, 1); return { rows: [] }; }
    if (/^INSERT INTO world_objects/.test(sql)) {
      assert.ok(!objs.some(r => r.island_id === p[0] && r.obj_id === p[1]), `object ${p[1]} saved twice`);
      objs.push({ island_id: p[0], obj_id: p[1], state: p[2], chunk: p[3] }); return { rows: [] };
    }
    if (/lanterns/.test(sql)) throw new Error('the lanterns did not move on this seed: nothing to do');
    throw new Error('unexpected query: ' + sql);
  };
  return { q, objs };
}

test('migration 0014: what was saved on the levelled ground moves to the same thing on the natural ground', async () => {
  await withFeatures({ settlement: true }, async () => {
    const seed = 11, was = WG.generateObjects(seed, { levelled: true }), now = WG.generateObjects(seed);
    assert.notDeepEqual(was.map(where), now.map(where), 'the levelled ground did move things (or this test checks nothing)');
    const db = fakeDb([{ id: 2, seed }]);
    // things chopped, picked and dug while the server used the levelled layout, each remembering what it was
    const saved = was.filter((o, i) => i % 37 === 0);
    for (const o of saved) db.objs.push({ island_id: 2, obj_id: o.id, state: { gone: true, was: where(o) }, chunk: null });
    db.objs.push({ island_id: 2, obj_id: WG.CHUNK_ID_BASE + 5, state: { gone: true }, chunk: '9,9' });   // (a chunk's object: left alone)
    await up(db.q);
    const landing = db.objs.filter(r => r.obj_id < WG.CHUNK_ID_BASE);
    const nowAt = new Set(now.map(where));
    assert.equal(landing.length, saved.filter(o => nowAt.has(where(o))).length, 'everything that still grows keeps its state');
    for (const r of landing) {
      const o = now[r.obj_id];
      assert.equal(where(o), r.state.was, `id ${r.obj_id} is the same thing`);
      const c = WG.chunkOf(o.x, o.z);
      assert.equal(r.chunk, WG.chunkKey(c.cx, c.cz));
    }
    assert.ok(landing.some(r => r.obj_id !== WG.generateObjects(seed, { levelled: true }).findIndex(o => where(o) === r.state.was)), 'some did change id');
    assert.ok(db.objs.some(r => r.obj_id === WG.CHUNK_ID_BASE + 5), 'chunk objects untouched');
  });
});

test('migration 0014 moves nothing with the settlement off (the layouts were the same)', async () => {
  await withFeatures({ settlement: false }, async () => {
    const db = fakeDb([{ id: 2, seed: 11 }]);
    db.objs.push({ island_id: 2, obj_id: 40, state: { gone: true }, chunk: 'x' });
    await up(db.q);
    assert.deepEqual(db.objs, [{ island_id: 2, obj_id: 40, state: { gone: true }, chunk: 'x' }]);
  });
});

test('migration 0015: an island nobody played on the levelled layout (island 1) gets its rows back where they were', async () => {
  await withFeatures({ settlement: true }, async () => {
    const db = fakeDb([{ id: 1, seed: 7 }, { id: 2, seed: 11 }]);
    const old7 = WG.generateObjects(7, { levelled: true }), now7 = WG.generateObjects(7), now7At = new Set(now7.map(where));
    for (let id = 0; id < old7.length; id += 13) db.objs.push({ island_id: 1, obj_id: id, state: { gone: true, n: id }, chunk: 'c' + id });
    const lev11 = WG.generateObjects(11, { levelled: true });
    for (let id = 1990; id < lev11.length; id += 11) db.objs.push({ island_id: 2, obj_id: id, state: { picked: true, was: where(lev11[id]) }, chunk: null });
    const island1 = db.objs.filter(r => r.island_id === 1).map(r => ({ ...r }));
    await up(db.q);
    const island2 = db.objs.filter(r => r.island_id === 2).map(r => ({ ...r }));
    assert.ok(island1.some(r => !db.objs.some(q => q.island_id === 1 && q.obj_id === r.obj_id && q.state.n === r.obj_id)), '0014 did move island 1 (or this test checks nothing)');
    await up15(db.q);
    const back = db.objs.filter(r => r.island_id === 1).sort((a, b) => a.obj_id - b.obj_id);
    // every row is back on its own id, but those 0014 dropped (their thing isn't on the natural ground)
    assert.deepEqual(back.map(r => [r.obj_id, r.state.n]), island1.filter(r => now7At.has(where(old7[r.obj_id]))).map(r => [r.obj_id, r.state.n]));
    assert.deepEqual(db.objs.filter(r => r.island_id === 2), island2, 'island 2 untouched by 0015');
    for (const r of island2) assert.equal(where(WG.generateObjects(11)[r.obj_id]), r.state.was);
  });
});

test('the levelled layout of 8 to 9 October stays as it was, whatever the Cooking Shelter’s levelled ground is now', async () => {
  // (migrations 0014 and 0015 need it exactly: world-gen.js keeps that levelled ground's numbers apart
  // from RULES.SETTLEMENT.COOK, which the shelter's levelled ground today is made from)
  await withFeatures({ settlement: true, forage: true }, () => {
    const print = require('crypto').createHash('sha1').update(WG.generateObjects(11, { levelled: true }).map(where).join(';')).digest('hex');
    assert.equal(print, '563afe5ce412f7f6fa2790fc6f99d60af0f6ee1b');
  });
});
