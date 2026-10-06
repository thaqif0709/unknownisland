// The land bridge (flag landbridge): the Landing joined to the mainland by broad land to the north
// instead of an island in a round bay with a thin neck. The Landing's own ground doesn't move, its
// west, east and south shores stay coast, and the bridge has its own trees (not on the Landing).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const WG = require('../../server/shared/world-gen');

const withBridge = (on, fn) => { const before = WG.features(); WG.setFeatures({ ...before, bigworld: true, streaming: true, landbridge: on }); try { return fn(); } finally { WG.setFeatures(before); } };

test('the Landing’s own ground is the same with the bridge', () => {
  const pts = [];
  for (let x = -220; x <= 220; x += 9) for (let z = -220; z <= 220; z += 9) if (WG.landingHeightAt(x, z) >= .05) pts.push([x, z]);
  assert.ok(pts.length > 500);
  withBridge(true, () => { for (const [x, z] of pts) assert.equal(WG.heightAt(x, z), WG.landingHeightAt(x, z), `at ${x}, ${z}`); });
});

test('north of the Landing is land now, all the way to the Stairs; its other shores stay coast', () => {
  const land = (x, z) => WG.heightAt(x, z) > 0;
  withBridge(false, () => assert.ok(!land(-120, -260) && !land(120, -260), 'before: sea either side of the neck'));
  withBridge(true, () => {
    for (let z = -170; z >= -700; z -= 20) for (const x of [-100, 0, 100]) assert.ok(land(x, z), `land at ${x}, ${z}`);
    const T = WG.RULES.BOSSES.DORMANT.tidewife;
    assert.ok(land(T.x, T.z) && !land(T.x - 30, T.z), 'the Tidewife’s west shore: sand, then sea');
    assert.ok(!land(0, 230), 'the sea south of the spawn beach');
    assert.ok(!land(200, 20), 'the sea off the east shore (the sea cave)');
    assert.equal(WG.regionAt(0, -260), 'landing', 'the bridge is part of the Landing');
  });
});

test('the bridge has its own trees and bushes, never on the Landing’s own ground', () => {
  const tables = { landing: require('../../server/regions/landing').bridgeSpawn };
  withBridge(true, () => {
    let n = 0;
    for (let cx = -4; cx <= 3; cx++) for (let cz = -12; cz <= -6; cz++) for (const o of WG.generateChunk(11, cx, cz, tables)) {
      n++;
      assert.ok(WG.landingHeightAt(o.x, o.z) < .05, `${o.type} at ${o.x}, ${o.z} is off the Landing`);
    }
    assert.ok(n > 100, `things on the bridge (${n})`);
  });
});
