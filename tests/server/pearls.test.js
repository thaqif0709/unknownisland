// Pearls (flag pearls, with caves): an oyster in each of the sea cave's rock pools. E beside one
// opens it for a pearl (or a black one) and a journal find; it's empty for the rest of the day,
// and everyone sees that; out of reach, nothing; by the next day it has
// grown another.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const Caves = require('../../server/shared/caves');

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'caves,pearls' } }); });
after(async () => { if (server) await server.stop(); });

const cave = Caves.generateCave({ region: 'landing', ...require('../../server/regions/landing').cave });
const T = Caves.CAVE.TIDE;
const pearls = inv => (inv.pearl || 0) + (inv.black_pearl || 0);
const quiet = (c, pred, ms = 400) => c.next(pred, { timeout: ms }).then(() => true, () => false);

test('an oyster gives one pearl a day, to whoever opens it first', async () => {
  const a = await server.join('diver'), b = await server.join('friend');
  try {
    assert.equal(cave.pools.length, 6, 'six rock pools: four in the chamber, two in the grotto');
    const spot = Caves.spotAt(cave, ...cave.pools[0]);
    await a.test('time', { at: T.PHASE + .5 });   // low tide
    await a.test('place', { x: spot.x + .4, z: spot.z, under: 'seacave' });
    // too far away: nothing
    const far = Caves.spotAt(cave, ...cave.pools[3]);
    a.send({ t: 'pearl', cave: 'seacave', pool: 3 });
    assert.equal(await quiet(a, m => m.t === 'pearls'), false, 'out of reach');
    assert.ok(Math.hypot(far.x - spot.x, far.z - spot.z) > 3);
    // opened: a pearl in the bag, a journal find, and the friend sees it's empty now
    const seen = b.next(m => m.t === 'pearls' && m.taken.some(([c, i]) => c === 'seacave' && i === 0), { timeout: 3000 });
    const found = a.next(m => m.t === 'journal' && /pearl$/.test(m.key), { timeout: 3000 });
    a.send({ t: 'pearl', cave: 'seacave', pool: 0 });
    await seen; await found;
    assert.equal(pearls((await a.test('state')).inv), 1);
    // again the same day: empty
    const empty = a.next(m => m.t === 'toast' && /empty/.test(m.msg), { timeout: 2000 });
    a.send({ t: 'pearl', cave: 'seacave', pool: 0 });
    await empty;
    assert.equal(pearls((await a.test('state')).inv), 1, 'still one');
    // the next day it has grown another
    await a.test('time', { at: T.PHASE + .5 });
    const day = (await a.test('state')).day;
    await a.test('set', { day: day + 1 });
    await a.test('place', { x: spot.x + .4, z: spot.z, under: 'seacave' });
    const again = a.next(m => m.t === 'pearls', { timeout: 3000 });
    a.send({ t: 'pearl', cave: 'seacave', pool: 0 });
    await again;
    assert.equal(pearls((await a.test('state')).inv), 2);
  } finally { a.close(); b.close(); }
});
