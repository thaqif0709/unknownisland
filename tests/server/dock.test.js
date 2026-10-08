// The Fishing Dock (S6, flag settlement): built, you walk out on it; fishing from it bites sooner and
// brings its own fish (the red snapper, the ocean sunfish); and a raft can be set afloat off its end.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { resetVillage } = require('../helpers/village');
const { WG } = require('../helpers/world');
const CONTENT = require('../../server/content');

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'chains,settlement,bosses,slots,tools,fishing,rafts' } }); });
after(async () => {
  if (!server) return;
  try { await resetVillage(server); } catch (e) {}   // (the village back as it was: with Postgres it carries over to the next file)
  await server.stop();
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const D = WG.SETTLEMENT.dock, R = WG.RULES.SETTLEMENT.DOCK_DECK;
const onDeck = d => ({ x: D.x + Math.sin(D.face) * d, z: D.z + Math.cos(D.face) * d });

test('the dock’s own fish only bite when you cast from the built dock, and sooner', () => {
  const { Island } = require('../../server/world');
  const was = WG.features();
  try {
    WG.setFeatures({ ...was, settlement: true, fishing: true });
    const isl = { time: .5, env: {}, lowTide: () => false }, end = onDeck(R.TO + 4);
    const keys = fromDock => Island.prototype.fishFor.call(isl, 'sea', end.x, end.z, false, fromDock).map(c => c.f.key);
    assert.ok(keys(true).includes('red_snapper') && keys(true).includes('sunfish'));
    assert.ok(!keys(false).includes('red_snapper') && !keys(false).includes('sunfish'));
    for (const k of ['red_snapper', 'sunfish']) assert.ok(WG.itemInfo(k).cooks && CONTENT.JOURNAL.some(e => e.key === k), k);
    const rnd = Math.random; Math.random = () => .5;   // (the same draw both ways)
    try { assert.ok(Math.abs(Island.prototype.biteWait.call(isl, false, true) / Island.prototype.biteWait.call(isl, false, false) - WG.RULES.FISHING.BITE.DOCK) < 1e-9, 'bites come sooner off the dock'); }
    finally { Math.random = rnd; }
  } finally { WG.setFeatures(was); }
});

test('built, you can stand out on it, cast from its end, and set a raft afloat off it', async () => {
  const c = await server.join('docker');
  try {
    await c.test('village', { stage: 'settlement' });
    await c.test('projectFill', { project: 'dock', build: true });
    const end = onDeck(R.TO - .4);
    await c.test('place', { x: end.x, z: end.z, face: D.face });
    c.send({ t: 'pos', x: end.x, z: end.z, face: D.face, moving: false, sprint: false, cam: D.face });
    await sleep(200);
    await c.test('give', { inv: { rod: 1, raft: 1 } }); await c.settle();
    c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === 'rod') }); await sleep(150);
    const cast = c.next(m => m.t === 'fishing' && m.id === c.id && m.s === 'wait');
    c.send({ t: 'cast', power: .5, a: D.face });
    const m = await cast;
    assert.ok(WG.heightAt(m.x, m.z) < WG.RULES.FORAGE.DEEP, 'the line lands in deep water');
    c.send({ t: 'hook' }); await sleep(200);   // (reel in)
    c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === 'raft') }); await sleep(150);
    const fl = { x: end.x + Math.sin(D.face) * 2.5, z: end.z + Math.cos(D.face) * 2.5 };
    const afloat = c.next(mm => mm.t === 'toast' && /raft floats/.test(mm.msg));
    c.send({ t: 'raft-place', x: fl.x, z: fl.z });
    await afloat;
  } finally { c.close(); }
});
