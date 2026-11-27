// The Weeping Wood's canopy walkways (C4): which giants are linked, and the deck you stand on.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const WG = require('../../server/shared/world-gen');
const W = WG.RULES.WOOD.WALKWAY;
WG.setFeatures(WG.resolveFeatures('-seafloor'));   // (these giants stand on the old flat sea floor, so every platform is at one height: the test's sums assume level ground)

const giants = [{ id: 10, x: 1400, z: -1350 }, { id: 11, x: 1430, z: -1340 }, { id: 12, x: 1520, z: -1300 }, { id: 13, x: 1405, z: -1355 }];

test('giants within LINK of each other get platforms and a bridge; lone ones and ones too close do not', () => {
  const w = WG.walkways(giants);
  assert.deepEqual(w.bridges.map(b => b.id).sort(), ['10-11', '11-13']);   // (10 and 13 are too close to bridge; 12 is too far)
  assert.deepEqual(w.platforms.map(p => p.id).sort(), [10, 11, 13]);
  for (const p of w.platforms) assert.ok(Math.abs(p.h - (WG.heightAt(p.x, p.z) + W.HEIGHT)) < 1e-9, 'HEIGHT up its trunk');
});

test('the same pairs whatever order the giants come in (every client builds the same)', () => {
  const a = WG.walkways(giants), b = WG.walkways([...giants].reverse());
  assert.deepEqual(a.bridges.map(x => x.id), b.bridges.map(x => x.id));
});

test('the deck: on a platform ring, along a bridge (sagging in the middle), and nothing off it', () => {
  const w = WG.walkways(giants), br = w.bridges.find(b => b.id === '10-11'), p = w.platforms.find(q => q.id === 10);
  assert.equal(WG.walkwayAt(w, p.x + (W.INNER + W.PLATFORM) / 2, p.z), p.h);
  assert.equal(WG.walkwayAt(w, p.x + W.INNER / 2, p.z), null, 'inside the trunk');
  const mx = (br.ax + br.bx) / 2, mz = (br.az + br.bz) / 2, mid = WG.walkwayAt(w, mx, mz);
  assert.ok(Math.abs(mid - ((br.ha + br.hb) / 2 - br.sag)) < 1e-6, 'sags in the middle');
  const off = WG.walkwayAt(w, mx + (br.bz - br.az) / br.len * (W.WIDTH * .6 + .5), mz - (br.bx - br.ax) / br.len * (W.WIDTH * .6 + .5));
  assert.equal(off, null, 'beside the bridge');
});
