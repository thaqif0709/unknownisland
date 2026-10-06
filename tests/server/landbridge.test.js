// The land bridge (flag landbridge): the Landing joined to the mainland by broad land to the north
// instead of an island in a round bay with a thin neck. The Landing's own ground doesn't move, its
// west, east and south shores stay coast, and the bridge has its own trees (not on the Landing).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const WG = require('../../server/shared/world-gen');

const withBridge = (on, fn) => { const before = WG.features(); WG.setFeatures({ ...before, bigworld: true, streaming: true, landbridge: on }); try { return fn(); } finally { WG.setFeatures(before); } };

test('the Landing’s own ground is the same with the bridge (but for its old north beach, raised to meet it)', () => {
  const pts = [];
  for (let x = -220; x <= 220; x += 9) for (let z = -220; z <= 220; z += 9) { const L = WG.landingHeightAt(x, z); if (L >= .05 && !(z < -90 && L < 1.2)) pts.push([x, z]); }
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

test('no low dips inland that the sea’s waves would show through', () => {
  withBridge(true, () => {
    for (let x = -300; x <= 300; x += 4) for (let z = -460; z <= -40; z += 4) {
      const h = WG.heightAt(x, z);
      if (h <= -.05 || h >= .25) continue;
      let sea = false;
      for (let a = 0; a < 6.3 && !sea; a += .3) for (let d = 3; d <= 24; d += 3) if (WG.heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d) < -.3) { sea = true; break; }
      assert.ok(sea, `ground at ${h.toFixed(2)} m at ${x}, ${z}, away from the sea`);
    }
  });
});

test('the bridge ends at the Stairs: further north the mainland is as it was', () => {
  const pts = [];
  for (let x = -600; x <= 600; x += 40) for (let z = -900; z >= -3400; z -= 60) pts.push([x, z]);
  const before = withBridge(false, () => pts.map(([x, z]) => WG.heightAt(x, z)));
  withBridge(true, () => pts.forEach(([x, z], i) => assert.equal(WG.heightAt(x, z), before[i], `at ${x}, ${z}`)));
});

test('everything else in the world stays where it was (the bridge\'s things are placed last)', () => {
  const objs = require('../../server/systems/objects');
  const before = withBridge(false, () => { const t = objs.methods.spawnTables(); const out = []; for (let cx = -30; cx <= 30; cx += 6) for (let cz = -100; cz <= -20; cz += 8) out.push(JSON.stringify(WG.generateChunk(11, cx, cz, t))); return out; });
  withBridge(true, () => { const t = objs.methods.spawnTables(); let i = 0;
    for (let cx = -30; cx <= 30; cx += 6) for (let cz = -100; cz <= -20; cz += 8) { const now = WG.generateChunk(11, cx, cz, t), was = JSON.parse(before[i++]); assert.deepEqual(now.slice(0, was.length), was, `chunk ${cx}, ${cz}`); } });
});

test('the bridge has its own trees and bushes, never on the Landing’s own ground', () => {
  const tables = { bridge: require('../../server/regions/landing').bridgeSpawn.map(r => ({ ...r, region: 'landing' })) };
  withBridge(true, () => {
    let n = 0;
    for (let cx = -4; cx <= 3; cx++) for (let cz = -12; cz <= -6; cz++) for (const o of WG.generateChunk(11, cx, cz, tables)) {
      n++;
      assert.ok(WG.landingHeightAt(o.x, o.z) < .05, `${o.type} at ${o.x}, ${o.z} is off the Landing`);
    }
    assert.ok(n > 100, `things on the bridge (${n})`);
  });
});
