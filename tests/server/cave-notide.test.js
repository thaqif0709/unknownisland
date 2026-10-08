// The sea cave without the tide (flag cavetide off, the default): you walk in at high tide and
// stay; the sea doesn't drag you out, and the welcome says the cave doesn't flood.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const Caves = require('../../server/shared/caves');

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'caves' } }); });
after(async () => { if (server) await server.stop(); });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const cave = Caves.generateCave({ region: 'landing', ...require('../../server/regions/landing').cave }), N = cave.nodes;
const T = Caves.CAVE.TIDE;

test('at high tide you still walk into the sea cave, and the sea leaves you be', async () => {
  const a = await server.join('notide');
  try {
    assert.equal(a.welcome.caves.find(c => c.id === 'seacave').floods, false, 'it doesn’t flood');
    await a.test('time', { at: T.PHASE });   // high tide
    await a.test('place', cave.out);
    let at = { x: cave.out.x, z: cave.out.z };
    for (const n of N.slice(0, 13)) {   // down through the dip, which the tide used to fill
      const d = Math.hypot(n.x - at.x, n.z - at.z), k = Math.max(1, Math.ceil(d / .4));
      for (let i = 1; i <= k; i++) {
        const x = at.x + (n.x - at.x) * i / k, z = at.z + (n.z - at.z) * i / k, hit = Caves.caveHit(cave, x, z);
        a.send({ t: 'pos', x, z, face: 0, moving: true, sprint: false, cam: 0, under: hit ? cave.id : undefined });
        await sleep(100);
      }
      at = n;
    }
    await sleep(3000);   // a few ticks at high tide, deep in the dip
    assert.ok(!a.messages.some(m => m.t === 'correct' && m.under === 0), 'never turned back or dragged out');
    assert.ok(!a.messages.some(m => m.t === 'toast' && /sea pours in/.test(m.msg)), 'the sea doesn’t pour in');
  } finally { a.close(); }
});
