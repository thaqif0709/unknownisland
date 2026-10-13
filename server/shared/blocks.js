// Shared between the server (Node) and the browser: the rules of building with blocks (task B1,
// flag `building`; docs/roadmap/DESIGN.md section 15). In the browser this file sets
// `window.Blocks`; in Node it is `require`d. Minecraft's way: 1 m blocks on one grid fixed over the
// whole island, placed from the hotbar and broken back into the bag.
//
// A cell is (i, k, j): x from i to i + 1, height from k to k + 1, z from j to j + 1 (metres; k is
// height above sea level). What's in it: { m, s, r, u }: m the material (MATS), s the shape
// ('block' | 'slab' | 'stairs'), r which way stairs climb (0: their high side at -z, 1: +x,
// 2: +z, 3: -x), u 1 if a slab or stairs is upside down (in the top half of the cell).
// On the wire and in the database a cell is [i, k, j, m, s, r, u].
//
// The ground: a block put on the ground goes to the level just below the lowest ground under its
// cell (groundLevel), so it sinks into a slope's uphill side and never floats. The terrain is
// drawn on the same 1 m grid (040-terrain.js `groundAt`), so a cell's four corners are exactly the
// drawn ground's.
(function (root) {
  'use strict';
  const WG = typeof module !== 'undefined' && module.exports ? require('./world-gen') : root.WorldGen;
  const R = WG.RULES.BLOCKS;
  const MATS = R.MATS, SHAPES = ['block', 'slab', 'stairs'];
  const REACH = R.REACH, STEP = R.STEP, MAX = R.MAX, ZONES = R.ZONES;
  const FROG = WG.RULES.FROG_HEIGHT;
  // What stands in a block's way, by kind: [radius, height above the ground] (fires: 'fire').
  const IN_WAY = { tree: [.5, 4], palm: [.4, 4], rock: [.7, 1.2], ore: [.6, 1.1], bush: [.55, 1], fire: [.9, 1.2] };

  // Items: planks_block, planks_slab, planks_stairs, log_block ... (the item is what you hold)
  const itemOf = (m, s) => `${m}_${s}`;
  function parseItem(key) {
    const i = typeof key === 'string' ? key.lastIndexOf('_') : -1;
    if (i < 0) return null;
    const m = key.slice(0, i), s = key.slice(i + 1);
    return MATS[m] && SHAPES.includes(s) ? { m, s } : null;
  }
  const ITEMS = [];
  for (const m of Object.keys(MATS)) for (const s of SHAPES) ITEMS.push(itemOf(m, s));

  const key = (i, k, j) => `${i},${k},${j}`;
  const cellOf = (x, y, z) => ({ i: Math.floor(x), k: Math.floor(y), j: Math.floor(z) });
  const CHUNK = 32;
  const chunkKey = (i, j) => `${Math.floor(i / CHUNK)},${Math.floor(j / CHUNK)}`;

  // The solid boxes of a cell's block, in the cell's own 0..1 space: [x0, y0, z0, x1, y1, z1].
  const STAIR_TOP = [[0, .5, 0, 1, 1, .5], [.5, .5, 0, 1, 1, 1], [0, .5, .5, 1, 1, 1], [0, .5, 0, .5, 1, 1]];
  function boxes(b) {
    let out;
    if (b.s === 'slab') out = [[0, 0, 0, 1, .5, 1]];
    else if (b.s === 'stairs') out = [[0, 0, 0, 1, .5, 1], STAIR_TOP[((b.r | 0) % 4 + 4) % 4]];
    else return [[0, 0, 0, 1, 1, 1]];
    return b.u ? out.map(([x0, y0, z0, x1, y1, z1]) => [x0, 1 - y1, z0, x1, 1 - y0, z1]) : out;
  }
  const full = b => !!b && b.s === 'block';

  // The ground under a cell: its four corners on the drawn terrain.
  function corners(heightAt, i, j) { return [heightAt(i, j), heightAt(i + 1, j), heightAt(i, j + 1), heightAt(i + 1, j + 1)]; }
  const groundLevel = (heightAt, i, j) => Math.floor(Math.min(...corners(heightAt, i, j)));
  // Which way stairs placed from (px, pz) at cell (i, j) climb: away from you.
  function facing(px, pz, i, j) {
    const dx = i + .5 - px, dz = j + .5 - pz;
    return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 2 : 0);
  }

  // Can a block go in cell (i, k, j)? w: { get(i, k, j) -> block or null, heightAt, count, from:
  // { x, y, z } (your feet), zones: { spawn: {x, z}, carvings: [], lanterns: [], board, village:
  // { x, z, r } }, frogs: [{ x, y, z }], things: [{ x, z, r, h }] }. '' if it can, else why not.
  function canPlace(w, i, k, j) {
    if (w.get(i, k, j)) return 'Something is already there.';
    if (w.from && Math.hypot(i + .5 - w.from.x, k + .5 - (w.from.y + 1), j + .5 - w.from.z) > REACH + .9) return 'Too far away.';
    if (w.count != null && w.count >= MAX) return 'The island can’t hold any more blocks.';
    const c = corners(w.heightAt, i, j), lo = Math.min(...c), ground = Math.floor(lo);
    if (lo >= k + 1) return 'That’s in the ground.';
    const near = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, d]) => w.get(i + a, k + b, j + d));
    if (k !== ground && !near) return 'Put it against the ground or another block.';
    if (!near && w.heightAt(i + .5, j + .5) < ZONES.SEA) return 'Not out in the sea.';
    const why = zoneAt(w.zones || {}, i + .5, j + .5);
    if (why) return why;
    for (const f of w.frogs || []) {   // (a frog is .3 m round, FROG tall)
      const nx = Math.max(i, Math.min(i + 1, f.x)), nz = Math.max(j, Math.min(j + 1, f.z));
      if (Math.hypot(f.x - nx, f.z - nz) < .3 && f.y < k + 1 && f.y + FROG > k + .02) return 'Someone is in the way.';
    }
    for (const t of w.things || []) {   // trees, rocks, fires: as tall as h above the ground
      const nx = Math.max(i, Math.min(i + 1, t.x)), nz = Math.max(j, Math.min(j + 1, t.z));
      if (Math.hypot(t.x - nx, t.z - nz) < t.r && k < lo + t.h) return 'Something is in the way.';
    }
    return '';
  }
  function zoneAt(z, x, zz) {
    const d = p => p ? Math.hypot(p.x - x, p.z - zz) : Infinity;
    if (d(z.spawn) < ZONES.SPAWN) return 'Not on the beach where everyone arrives.';
    if ((z.carvings || []).some(c => d(c) < ZONES.CARVING)) return 'Not right by a carving stone.';
    if ((z.lanterns || []).some(l => d(l) < ZONES.LANTERN)) return 'Not right by a stone lantern.';
    if (d(z.board) < ZONES.BOARD) return 'Not right by the driftwood board.';
    if (z.village && z.village.r > 0 && d(z.village) < z.village.r) return 'Not in the village.';
    return '';
  }

  // A ray from (o) along unit (dir) up to `far` m: the first block face it hits, as
  // { i, k, j, n: [nx, ny, nz] (the face's outward normal), t, y (the hit's height in the cell, 0..1) }.
  function raycast(get, o, dir, far) {
    let i = Math.floor(o.x), k = Math.floor(o.y), j = Math.floor(o.z);
    const st = [Math.sign(dir.x), Math.sign(dir.y), Math.sign(dir.z)];
    const td = [Math.abs(1 / dir.x), Math.abs(1 / dir.y), Math.abs(1 / dir.z)];
    const next = (p, c, s, d) => (s > 0 ? c + 1 - p : p - c) * d;
    let tm = [next(o.x, i, st[0], td[0]), next(o.y, k, st[1], td[1]), next(o.z, j, st[2], td[2])];
    for (let n = 0; n < 400; n++) {
      const b = get(i, k, j);
      if (b) {
        let best = null;
        for (const bx of boxes(b)) {
          const h = rayBox(o, dir, [i + bx[0], k + bx[1], j + bx[2], i + bx[3], k + bx[4], j + bx[5]]);
          if (h && (!best || h.t < best.t)) best = h;
        }
        if (best && best.t <= far) return { i, k, j, n: best.n, t: best.t, y: o.y + dir.y * best.t - k };
      }
      const a = tm[0] < tm[1] ? (tm[0] < tm[2] ? 0 : 2) : (tm[1] < tm[2] ? 1 : 2);
      if (tm[a] > far) return null;
      if (a === 0) i += st[0]; else if (a === 1) k += st[1]; else j += st[2];
      tm[a] += td[a];
    }
    return null;
  }
  function rayBox(o, d, b) {
    let t0 = -Infinity, t1 = Infinity, n = null;
    const O = [o.x, o.y, o.z], D = [d.x, d.y, d.z];
    for (let a = 0; a < 3; a++) {
      if (Math.abs(D[a]) < 1e-9) { if (O[a] < b[a] || O[a] > b[a + 3]) return null; continue; }
      let ta = (b[a] - O[a]) / D[a], tb = (b[a + 3] - O[a]) / D[a], s = -1;
      if (ta > tb) { [ta, tb] = [tb, ta]; s = 1; }
      if (ta > t0) { t0 = ta; n = [0, 0, 0]; n[a] = s; }
      t1 = Math.min(t1, tb);
      if (t0 > t1) return null;
    }
    return t0 >= 0 && n ? { t: t0, n } : null;
  }

  const Blocks = { MATS, SHAPES, ITEMS, IN_WAY, REACH, STEP, FROG, MAX, ZONES, CHUNK, itemOf, parseItem, key, cellOf, chunkKey, boxes, full, corners, groundLevel, facing, canPlace, zoneAt, raycast };
  if (typeof module !== 'undefined' && module.exports) module.exports = Blocks;
  else root.Blocks = Blocks;
})(typeof globalThis !== 'undefined' ? globalThis : this);
