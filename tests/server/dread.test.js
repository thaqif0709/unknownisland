// Dread at night (RULES.DREAD): the night's own fog, dark and loneliness only unsettle you, up to
// UNEASE and no further, so you can explore in the dark; past it, only something real (a Stilled
// close, the cave Dark, a find, an event) takes it higher.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG } = require('../helpers/world');

const D = WG.RULES.DREAD;
let server;
before(async () => { server = await startServer(); });
after(async () => { if (server) await server.stop(); });
const sleep = ms => new Promise(r => setTimeout(r, ms));

test('alone in the night fog, dread rises to UNEASE and stops there', async () => {
  const a = await server.join('night');
  try {
    await a.test('place', { x: WG.SPAWN.x, z: WG.SPAWN.z });
    await a.test('set', { time: .9, weather: 'clear', day: 2, health: 100, hunger: 100, thirst: 100, dread: D.UNEASE - 8 });
    for (const m of (await a.test('mobs')).mobs) await a.test('mobHit', { mob: m.id, amount: 9999 });
    await sleep(2500);
    let s = await a.test('state');
    assert.ok(s.dread > D.UNEASE - 8, `it builds (${s.dread})`);
    assert.ok(s.dread <= D.UNEASE + .01, `but not past ${D.UNEASE} (${s.dread})`);
    const clear = async () => { for (const m of (await a.test('mobs')).mobs) await a.test('mobHit', { mob: m.id, amount: 9999 }); };   // (a Stilled close is real dread: not this test's)
    await clear();
    await a.test('set', { dread: D.UNEASE + 20 });
    await sleep(1500);
    s = await a.test('state');
    const mobs = (await a.test('mobs')).mobs.map(m => `${m.kind} ${Math.hypot(m.x - WG.SPAWN.x, m.z - WG.SPAWN.z).toFixed(1)}`);
    assert.ok(s.dread <= D.UNEASE + 20.01, `already past it: the night adds nothing (${s.dread}; ${mobs})`);
  } finally { a.close(); }
});
