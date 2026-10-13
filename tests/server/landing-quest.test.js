// The Landing's quest line (flag settlement, S0, draft 5): steps you do rather than wait for.
// 1 two fires by the shore stone, defended while things come up out of the surf; 2 a shelter
// by the spring stone; 3 the humming stones at the watch stone, in the carving's order, too quick
// for one frog; 4 the bell dug up from under three stakes by the wreck, rung at any tide.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG } = require('../helpers/world');
const B = require('../../server/shared/blocks');

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'bosses,chains,settlement,building' } }); });
after(async () => { if (server) await server.stop(); });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const Q = WG.RULES.SLEEPER.QUEST;
const toast = (c, re, timeout = 4000) => c.next(m => m.t === 'toast' && re.test(m.msg), { timeout });
const stoneOf = async (c, key) => (await c.test('carvings')).list.find(s => s.key === key);
const hold = async (c, item, n = 1) => {
  await c.test('give', { inv: { [item]: n } });
  const has = () => c.me && c.me.slots && c.me.slots.some(s => s && s.k === item);
  if (!has()) await c.next(m => m.t === 'me' && has());
  c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === item) });
  await sleep(150);
};

test('step 1: two fires by the shore stone start it at once; they come for the fires; one goes out and it starts again; kept to the end, it is done', async () => {
  const a = await server.join('keeper');
  try {
    await a.test('set', { time: .35, weather: 'clear', health: 100, hunger: 100, thirst: 100 });   // (by day: no waiting for the dark)
    assert.equal((await a.test('chainAt', { region: 'landing', done: 0 })).key, 'landing_fires');
    const stone = await stoneOf(a, 'shore');
    const site = await a.test('openGround', { x: stone.x, z: stone.z, size: 4 });
    assert.ok(!site.none, 'dry ground by the shore stone');
    const cx = site.i + 2, cz = site.j + 2;
    assert.ok(Math.hypot(cx - stone.x, cz - stone.z) < Q.DEFEND.RADIUS - 2);
    await a.test('place', { x: cx, z: cz });
    await a.test('give', { inv: { wood: 20, stone: 20 } });
    const f1 = (await a.request({ t: 'build', recipe: 'campfire', x: cx - 1.5, z: cz }, 'fire')).fire;
    assert.equal((await a.test('sleeperReq')).ev, null, 'one fire is not enough');
    const started = toast(a, /Keep the fires burning/);
    const f2 = (await a.request({ t: 'build', recipe: 'campfire', x: cx + 1.5, z: cz }, 'fire')).fire;
    await started;
    let req = await a.test('sleeperReq');
    assert.deepEqual(req.ev.fires.sort(), [f1.id, f2.id].sort());
    const view = (await a.test('carvings')).list.find(s => s.key === 'shore');
    assert.equal(view.event, 'defend'); assert.ok(view.ends > 0 && view.ends <= Q.DEFEND.SECONDS * 1000);
    // they come up out of the surf, by day
    await sleep(3000);
    const quest = async () => (await a.test('mobs')).mobs.filter(m => m.kind === 'stilled');
    assert.ok((await quest()).length >= 1, 'something came up out of the water');
    // one that reaches a fire puts part of it out
    const before = (await a.test('fire', { fire: f2.id })).fuel;
    await a.test('spawn', { kind: 'stilled', x: f2.x + 1, z: f2.z, opts: { quest: true } });
    await sleep(1200);
    const after = (await a.test('fire', { fire: f2.id })).fuel;
    assert.ok(before - after >= Q.DEFEND.DOUSE - 1, `doused (${before} -> ${after})`);
    // a fire goes out: it's over, they go back, and it starts again when there are two lit
    const lost = toast(a, /went out/);
    await a.test('fire', { fire: f1.id, fuel: 0 });
    await lost;
    req = await a.test('sleeperReq');
    assert.equal(req.ev, null); assert.equal(req.status, 'active');
    await sleep(600);
    assert.equal((await quest()).length, 0, 'gone back into the sea');
    const again = toast(a, /Keep the fires burning/);
    await a.test('fire', { fire: f1.id, fuel: 150 });
    await again;
    // kept burning to the end
    await a.test('fire', { fire: f1.id, fuel: 200 }); await a.test('fire', { fire: f2.id, fuel: 200 });
    const won = toast(a, /sink back/);
    await a.test('sleeperReq', { evUntil: Date.now() });
    await won;
    assert.equal((await a.test('sleeperReq')).status, 'done');
  } finally { a.close(); }
});

test('step 2: a roof and walls near the spring stone, a frog inside', async () => {
  const a = await server.join('builder');
  try {
    assert.equal((await a.test('chainAt', { region: 'landing', done: 1 })).key, 'landing_shelter');
    const stone = await stoneOf(a, 'spring');
    const site = await a.test('openGround', { x: stone.x + 6, z: stone.z + 6, size: 3 });
    const ci = site.i + 1, cj = site.j + 1, g = B.groundLevel(WG.heightAt, ci, cj);
    assert.ok(Math.hypot(ci - stone.x, cj - stone.z) < Q.SHELTER, 'near the stone');
    await a.test('place', { x: ci + .5, z: cj + .5 });
    await sleep(1500);
    assert.equal((await a.test('sleeperReq')).status, 'active', 'out in the open');
    const cells = [];
    for (const [di, dj] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) for (const dk of [0, 1]) cells.push([ci + di, g + dk, cj + dj, 'planks', 'block']);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) cells.push([ci + di, g + 3, cj + dj, 'thatch', 'block']);
    const done = toast(a, /wind goes round you/);
    await a.test('blockSet', { cells });
    await done;
    assert.equal((await a.test('sleeperReq')).status, 'done');
  } finally { await a.test('blockSet', { clear: true }).catch(() => {}); a.close(); }
});

test('step 3: two frogs wake the humming stones; touched in the tune\'s order, each soon after the last', async () => {
  const a = await server.join('hummer'), b = await server.join('singer');
  try {
    await a.test('set', { time: .35 });   // (any time of day)
    assert.equal((await a.test('chainAt', { region: 'landing', done: 2 })).key, 'landing_hum');
    const stone = await stoneOf(a, 'ridge');
    await a.test('place', { x: stone.x + 2, z: stone.z });
    await sleep(1500);
    assert.equal((await a.test('sleeperReq')).hum, null, 'not alone');
    const woke = toast(a, /humming/);
    await b.test('place', { x: stone.x - 2, z: stone.z });
    await woke;
    const { hum } = await a.test('sleeperReq');
    assert.equal(hum.stones.length, 3); assert.equal(hum.seq.length, Q.HUM.NOTES);
    for (let i = 1; i < hum.seq.length; i++) assert.notEqual(hum.seq[i], hum.seq[i - 1], 'never the same stone twice running');
    const sides = [0, 1, 2].map(i => Math.hypot(hum.stones[i][0] - hum.stones[(i + 1) % 3][0], hum.stones[i][1] - hum.stones[(i + 1) % 3][1]));
    const run = WG.RULES.WALK_SPEED * WG.RULES.SPRINT_MULT * Q.HUM.WINDOW + 2 * (Q.HUM.REACH + WG.RULES.REACH);
    assert.ok(sides.every(d => d > run), `too far apart for one frog to run between in time (${sides.map(d => d.toFixed(1))} vs ${run.toFixed(1)})`);
    const touch = async (c, i) => { await c.test('place', { x: hum.stones[i][0], z: hum.stones[i][1] }); c.send({ t: 'hum-touch', i }); };
    // the wrong stone
    const wrong = [0, 1, 2].find(i => i !== hum.seq[0]);
    let said = toast(a, /Wrong stone/);
    await touch(a, wrong);
    await said;
    // too slow
    await touch(a, hum.seq[0]);
    await sleep(Q.HUM.WINDOW * 1000 + 400);
    said = toast(b, /Too slow/);
    await touch(b, hum.seq[1]);
    await said;
    assert.equal((await a.test('sleeperReq')).status, 'active');
    // in order, taking turns
    const done = toast(a, /All three hum together/);
    for (let n = 0; n < hum.seq.length; n++) { await touch(n % 2 ? b : a, hum.seq[n]); await sleep(150); }
    await done;
    assert.equal((await a.test('sleeperReq')).status, 'done');
  } finally { a.close(); b.close(); }
});

test('step 4: the bell dug up from under the stakes (a shovel in hand), rung at high tide, and the sea draws back', async () => {
  const a = await server.join('digger');
  try {
    assert.equal((await a.test('chainAt', { region: 'landing', done: 3 })).key, 'landing_dig');
    const { dig } = await a.test('sleeperReq'), REST = WG.RULES.BOSSES.DORMANT.tidewife;
    assert.ok(dig && !dig.dug && dig.stakes.length === 3);
    assert.ok(Math.hypot(dig.x - REST.x, dig.z - REST.z) < 45, 'by the wreck');
    assert.ok(WG.heightAt(dig.x, dig.z) > .5, 'on dry sand');
    assert.equal((await a.test('questFinds')).finds.length, 0, 'buried: nothing to see but the stakes');
    await a.test('place', { x: dig.x + 1, z: dig.z });
    let said = toast(a, /need a shovel/);
    a.send({ t: 'bell-dig' });
    await said;
    await hold(a, 'shovel');
    said = toast(a, /rings on metal/);
    a.send({ t: 'bell-dig' });
    await said;
    await sleep(300);
    const bell = (await a.test('questFinds')).finds[0];
    assert.equal(bell.key, 'ringing_bell');
    await a.test('set', { time: .35 });   // high tide: it rings anyway
    const ebb = a.next(m => m.t === 'ebb', { timeout: 4000 });
    a.send({ t: 'act', target: 'w' + bell.id });
    assert.equal((await ebb).s, Q.DIG.EBB);
    assert.equal((await a.test('sleeperReq')).status, 'done');
    // the next step comes a minute after (not at dawn)
    await sleep(1200);
    assert.equal((await a.test('sleeperReq')).key, 'landing_dig', 'not straight away');
    await a.test('sleeperReq', { resolvedAt: Date.now() - Q.NEXT * 1000 - 1 });
    await sleep(1500);
    const next = await a.test('sleeperReq');
    assert.deepEqual([next.key, next.status], ['landing_wake', 'active']);
  } finally { a.close(); }
});
