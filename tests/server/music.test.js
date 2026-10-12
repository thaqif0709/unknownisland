// Music (S9, flag settlement): Reed has no lute until Rivet makes one and you give it to him; the
// village piano is a project anyone can sit at and play, one at a time, every note heard by those
// near; music calms; a celebration sets out a feast.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { resetVillage } = require('../helpers/village');
const { WG } = require('../helpers/world');

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'chains,settlement,bosses,slots,dance' } }); });
after(async () => {
  if (!server) return;
  try { await resetVillage(server); } catch (e) {}   // (the village back as it was: with Postgres it carries over to the next file)
  await server.stop();
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const find = (r, id) => r.list.find(v => v.id === id);
const talk = (c, id) => { const said = c.next(m => m.t === 'villager-say' && m.id === id, { timeout: 3000 }); c.send({ t: 'villager-talk', id }); return said; };
const P = WG.SETTLEMENT.piano, MU = WG.RULES.SETTLEMENT.MUSIC;

test('Reed’s lute: he misses it, Rivet makes one, you give it to him', async () => {
  const c = await server.join('luthier');
  try {
    await c.test('village', { stage: 'settlement' });
    await c.test('set', { time: .35, weather: 'clear' });
    let r = await c.test('villagers', { come: 'all', steps: 300, celebrate: false });
    const reed = find(r, 'reed'), rivet = find(r, 'rivet');
    await c.test('place', { x: reed.x + 1, z: reed.z });
    assert.match((await talk(c, 'reed')).text, /lute/i, 'he talks about his lost lute');
    await c.test('place', { x: rivet.x + 1, z: rivet.z });
    await c.test('give', { inv: { coconut: 1, rope: 2, wood: 2, scrap: 1 } }); await c.settle();
    const made = c.next(m => m.t === 'toast' && /You made/.test(m.msg));
    c.send({ t: 'build', recipe: 'lute' }); await made; await c.settle();
    assert.equal(c.me.inv.lute, 1);
    await c.test('place', { x: reed.x + 1, z: reed.z });
    c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === 'lute') }); await sleep(150);
    const music = c.next(m => m.t === 'village' && m.music && m.music.lute);
    assert.match((await talk(c, 'reed')).text, /for me/);
    await music; await c.settle();
    assert.equal(c.me.inv.lute || 0, 0);
  } finally { c.close(); }
});

test('the piano: one at a time on its bench, every note heard nearby, Reed steps aside; music calms', async () => {
  const a = await server.join('pianist'), b = await server.join('listener');
  try {
    await a.test('village', { stage: 'settlement' });
    await a.test('projectFill', { project: 'piano', build: true });
    await a.test('set', { time: .76, weather: 'clear' });   // evening: Reed would be at the piano
    let r = await a.test('villagers', { come: 'reed', steps: 300, celebrate: false });
    assert.ok(Math.hypot(find(r, 'reed').x - P.bench.x, find(r, 'reed').z - P.bench.z) < .1, 'Reed plays it of an evening');
    await a.test('place', { x: P.bench.x, z: P.bench.z });
    await b.test('place', { x: P.bench.x + 3, z: P.bench.z + 1 });
    const sat = a.next(m => m.t === 'village' && m.music && m.music.pianist === a.id);
    a.send({ t: 'piano', on: true }); await sat;
    // the other can't take the bench
    await b.test('place', { x: P.bench.x + .3, z: P.bench.z });
    const taken = b.next(m => m.t === 'toast' && /already at the piano/.test(m.msg));
    b.send({ t: 'piano', on: true }); await taken;
    await b.test('place', { x: P.bench.x + 3, z: P.bench.z + 1 });
    // a note is heard by the listener
    const heard = b.next(m => m.t === 'note' && m.id === a.id && m.i === 'piano' && m.n === 12);
    a.send({ t: 'note', i: 'piano', n: 12 }); await heard;
    // Reed has stepped off the bench
    r = await a.test('villagers', { steps: 120, celebrate: false });
    assert.ok(Math.hypot(find(r, 'reed').x - P.bench.x, find(r, 'reed').z - P.bench.z) > 1, 'Reed gives up the bench');
    // music calms the listener
    await b.test('set', { dread: 50, time: .5 });
    a.send({ t: 'note', i: 'piano', n: 14 });
    await sleep(1600); await b.settle();
    assert.ok(b.me.dread < 50 + MU.CALM * .5, `calmer: ${b.me.dread}`);
    // no instrument, no notes
    const none = a.next(m => m.t === 'note', { timeout: 600 }).then(() => true, () => false);
    b.send({ t: 'note', i: 'log_drum', n: 1 });
    assert.equal(await none, false);
    a.send({ t: 'piano', on: false });
  } finally { a.close(); b.close(); }
});

test('a celebration: Reed plays and Hob sets out a free feast', async () => {
  const c = await server.join('reveller');
  try {
    await c.test('village', { stage: 'settlement' });
    await c.test('set', { time: .45, weather: 'clear' });
    await c.test('villagers', { come: 'all', steps: 10, celebrate: false });
    const feast = c.next(m => m.t === 'village' && m.meal && m.meal.portions > 0);
    const r = await c.test('villagers', { steps: 200, celebrate: true });
    await feast;
    assert.equal(find(r, 'reed').pose, 'play');
    assert.ok(r.list.filter(v => v.id !== 'reed').every(v => v.pose === 'dance'));
    await c.test('villagers', { celebrate: false });
  } finally { c.close(); }
});

test('a pianist playing fast is heard note for note; leaving the island frees the bench', async () => {
  const a = await server.join('fastfingers'), b = await server.join('earwitness');
  try {
    await a.test('village', { stage: 'settlement' });
    await a.test('projectFill', { project: 'piano', build: true });
    await a.test('set', { time: .5, weather: 'clear' });
    await a.test('place', { x: P.bench.x, z: P.bench.z });
    await b.test('place', { x: P.bench.x + 3, z: P.bench.z + 1 });
    const sat = a.next(m => m.t === 'village' && m.music && m.music.pianist === a.id);
    a.send({ t: 'piano', on: true }); await sat;
    // a fast run with chords: 30 notes inside a second, all of them passed on
    let heard = 0;
    const counting = b.next(m => { if (m.t === 'note' && m.id === a.id) heard++; return heard >= 30; }, { timeout: 3000 }).then(() => true, () => false);
    for (let i = 0; i < 30; i++) a.send({ t: 'note', i: 'piano', n: 20 + (i % 12) });
    assert.equal(await counting, true, `heard ${heard} of 30`);
    // but not a flood: past MUSIC.RATE in a second, the rest are dropped
    await sleep(1100); heard = 0;
    b.next(m => { if (m.t === 'note' && m.id === a.id) heard++; return false; }, { timeout: 1500 }).catch(() => {});
    for (let i = 0; i < MU.RATE + 20; i++) a.send({ t: 'note', i: 'piano', n: 24 });
    await sleep(800);
    assert.equal(heard, MU.RATE, 'no more than RATE a second');
    // the pianist goes: the bench is free for someone else
    const freed = b.next(m => m.t === 'village' && m.music && !m.music.pianist, { timeout: 6000 });
    a.close(); await freed;
  } finally { a.close(); b.close(); }
});

test('letting go of a piano key is passed on too (the damper), so everyone near hears the note stop', async () => {
  const a = await server.join('damper'), b = await server.join('nearear');
  try {
    await a.test('village', { stage: 'settlement' });
    await a.test('projectFill', { project: 'piano', build: true });
    await a.test('place', { x: P.bench.x, z: P.bench.z });
    await b.test('place', { x: P.bench.x + 3, z: P.bench.z + 1 });
    const sat = a.next(m => m.t === 'village' && m.music && m.music.pianist === a.id);
    a.send({ t: 'piano', on: true }); await sat;
    const on = b.next(m => m.t === 'note' && m.id === a.id && m.n === 30 && !m.off);
    a.send({ t: 'note', i: 'piano', n: 30 }); await on;
    const off = b.next(m => m.t === 'note' && m.id === a.id && m.n === 30 && m.off === 1);
    a.send({ t: 'note', i: 'piano', n: 30, off: 1 }); await off;
  } finally { a.close(); b.close(); }
});
