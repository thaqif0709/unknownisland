// Caves (task W9, flag `caves`). Shared between the server (Node) and the browser
// (`window.Caves`), so both agree exactly on where a cave's floor, walls and roof are.
//
// A cave is walked into, with no loading: a tunnel under the ground made of nodes
// { x, z, y (floor height), w (half width), h (height to the top of the arch), s (metres
// from the mouth) }, joined by segments. Node 0 is the mouth, where the floor meets the
// ground; the tunnel is open at that end and closed everywhere else. Each region describes
// its cave in server/regions/<id>.js (`cave:`), and generateCave turns that description
// into nodes, using the cave's own seed for the wandering, so the same cave comes out on
// every island. See docs/roadmap/CONTRACTS.md section 18.
(function (root) {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  // piecewise-linear lookup in [[s, value], ...]
  const pw = (pts, s) => {
    if (s <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (s <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (s - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
    return pts[pts.length - 1][1];
  };

  const CAVE = {
    STEP: 2.5,         // metres between nodes
    WALL: .55,         // the walls stand straight up to this share of the height, then arch over
    MOUTH: 4,          // within this many metres of the mouth you can step in or out
    STEP_UP: .8,       // the biggest height difference you can step between cave floor and ground
    DARK_FROM: 3, DARK_TO: 14,   // metres from the mouth: daylight fades out between these
    WADE: .3,          // water deeper than this slows you down
    PUSH: .9,          // water deeper than this pushes you out of the cave (and you can't walk into it)
    // The tide (only sea caves feel it): twice a day, from LOW to HIGH metres.
    TIDE: { LOW: -3, HIGH: .3, PER_DAY: 2, PHASE: .1 },
    // The Deep (C8): at least COVER m of rock over its roof everywhere, never steeper than
    // GRADE, and every node counted at least S0 m from daylight (so it's dark all the way).
    DEEP: { COVER: 2.5, GRADE: .22, S0: 60, WIDTH: 1.7, HEIGHT: 2.8, CHAMBER: { W: 4.5, H: 5, LEN: 14 } },
  };

  // The tide's height at time of day t (0-1). Lowest at t = PHASE and half a tide later.
  function tideLevel(t) {
    const T = CAVE.TIDE, k = Math.cos((t - T.PHASE) * Math.PI * 2 * T.PER_DAY);
    return lerp(T.HIGH, T.LOW, (k + 1) / 2);
  }
  // Water in a cave: sea caves fill with the tide; others are dry (null). A sea cave only floods
  // with the cavetide flag on (the server sets `floods` on each cave it sends): off, you walk in
  // and out whatever the tide.
  const waterLevel = (cave, t) => (cave.sea && cave.floods !== false ? tideLevel(t) : null);

  // spec (plain data, from the region file):
  //   { id, region, sea?, x, z (the mouth), dir (radians, the way in: 0 = north, π/2 = east),
  //     length (metres), floor: [[s, y], ...] (floor height along the way; s = 0 is the mouth),
  //     width: [[s, w], ...], height: [[s, h], ...], wander (metres the tunnel drifts sideways),
  //     branch?: { at (s), dir (+1 right, -1 left), length, floor: [[s, y]], width, height } }
  // `flag`: a feature flag it waits for (a region pack's), besides `caves`.
  // `lair`: the kinds of creature that live in it (e.g. ['crawler']; see server/mobs/).
  // `pools`: rock pools in its floor, [[s, u], ...] (u across the main way, -1 left to 1 right; see spotAt).
  // Returns { id, region, sea, lair, nodes, segs, out, bbox }. `out` is a safe spot just outside
  // the mouth (where the tide leaves you).
  function generateCave(spec) {
    const rng = mulberry32(hashStr(spec.id));
    const nodes = [], segs = [];
    const wig = () => { const a = rng() * 6.283, b = rng() * 6.283, f = .05 + rng() * .05; return s => Math.sin(s * f + a) * .6 + Math.sin(s * f * 2.3 + b) * .4; };
    // one path: nodes every STEP metres, drifting sideways a little (never at the mouth)
    // (A branch starts with a node of its own in the middle of the passage it leaves, with its
    // own width, so it doesn't take the shape of the chamber it leaves from.)
    function path(x0, z0, dir, s0, len, floor, width, height, wander) {
      const drift = wig(), n = Math.max(1, Math.round(len / CAVE.STEP)), fx = Math.sin(dir), fz = -Math.cos(dir), rx = Math.cos(dir), rz = Math.sin(dir);
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const s = len * i / n, side = wander * drift(s) * smooth(0, 8, s);
        const node = { x: +(x0 + fx * s + rx * side).toFixed(2), z: +(z0 + fz * s + rz * side).toFixed(2), y: +pw(floor, s).toFixed(2), w: +pw(width, s).toFixed(2), h: +pw(height, s).toFixed(2), s: +(s0 + s).toFixed(2) };
        nodes.push(node);
        if (prev != null) segs.push([prev, nodes.length - 1]);
        prev = nodes.length - 1;
      }
      return prev;
    }
    path(spec.x, spec.z, spec.dir, 0, spec.length, spec.floor, spec.width, spec.height, spec.wander || 0);
    if (spec.branch) {
      const B = spec.branch;
      let at = 0; for (let i = 0; i < nodes.length; i++) if (Math.abs(nodes[i].s - B.at) < Math.abs(nodes[at].s - B.at)) at = i;
      const a = nodes[at];
      path(a.x, a.z, spec.dir + B.dir * Math.PI / 2, a.s, B.length, B.floor, B.width, B.height, B.wander || 0);
    }
    const n0 = nodes[0], n1 = nodes[1], d = Math.hypot(n1.x - n0.x, n1.z - n0.z);
    const out = { x: +(n0.x - (n1.x - n0.x) / d * 2.5).toFixed(2), z: +(n0.z - (n1.z - n0.z) / d * 2.5).toFixed(2) };
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const q of nodes) { x0 = Math.min(x0, q.x - q.w - 1); z0 = Math.min(z0, q.z - q.w - 1); x1 = Math.max(x1, q.x + q.w + 1); z1 = Math.max(z1, q.z + q.w + 1); }
    return { id: spec.id, region: spec.region || 'landing', sea: !!spec.sea, lair: spec.lair || [], flag: spec.flag || null, pools: spec.pools || [], nodes, segs, out, bbox: [x0, z0, x1, z1] };
  }

  // The Deep (C8): long tunnels joining region caves to one another, far underground. spec:
  //   { id, routes: [{ from: { cave, at, side }, to: { cave, at, side }, via: [[x, z], ...],
  //     chambers: [k, ...] (where along it, 0-1, the tunnel opens into a wider chamber) }] }
  // A route leaves its `from` cave's main passage sideways, from a node in the middle of it at
  // `at` m from that cave's mouth (side +1 right, -1 left, as a branch does), runs by way of
  // `via`, and comes into its `to` cave the same way. Its floor starts and ends level with
  // theirs and in between follows the ground far overhead: at least DEEP.COVER m of rock over
  // the roof, never steeper than DEEP.GRADE. A route whose cave isn't there (its region pack is
  // off) is left out. `caves` are the generated caves it may join; `heightAt` the ground.
  // Returns a cave like generateCave's with deep: true (no mouth: you only walk into it from
  // the caves it joins), joins: [{ cave, x, z, y, r }] (step between it and that cave within
  // r m of x, z), exits: [{ x, z, out }] (the way out to the surface nearest each join) and
  // routes: [{ a, b }] (the caves at each end, in order; each node has `k`, its route).
  function generateDeep(spec, caves, heightAt) {
    const D = CAVE.DEEP, rng = mulberry32(hashStr(spec.id)), nodes = [], segs = [], joins = [], exits = [], routes = [];
    const byId = id => (caves || []).find(c => c.id === id && !c.deep);
    // where a route meets a cave: the middle of its main passage at `at`, and the way out sideways
    function junction(c, end) {
      let last = 0; while (last + 1 < c.nodes.length && c.nodes[last + 1].s > c.nodes[last].s) last++;   // the main passage: nodes until s goes back
      let k = 1; for (let i = 1; i < last; i++) if (Math.abs(c.nodes[i].s - end.at) < Math.abs(c.nodes[k].s - end.at)) k = i;
      const n = c.nodes[k], a = c.nodes[k - 1], b = c.nodes[Math.min(last, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const fx = (b.x - a.x) / l, fz = (b.z - a.z) / l, side = end.side || 1;
      return { c, n, ox: -fz * side, oz: fx * side, reach: n.w + 3 };
    }
    spec.routes.forEach(route => {
      const A = byId(route.from.cave), B = byId(route.to.cave);
      if (!A || !B) return;
      const ja = junction(A, route.from), jb = junction(B, route.to), k = routes.length;
      routes.push({ a: A.id, b: B.id });
      // the line it follows, and points along it every STEP m
      const line = [[ja.n.x, ja.n.z], [ja.n.x + ja.ox * ja.reach, ja.n.z + ja.oz * ja.reach], ...(route.via || []), [jb.n.x + jb.ox * jb.reach, jb.n.z + jb.oz * jb.reach], [jb.n.x, jb.n.z]];
      const at = [0]; for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
      const L = at[at.length - 1], n = Math.max(2, Math.round(L / CAVE.STEP)), drift = (() => { const a = rng() * 6.283, b = rng() * 6.283; return s => Math.sin(s * .031 + a) * .6 + Math.sin(s * .083 + b) * .4; })();
      const pts = [];
      for (let i = 0, seg = 1; i <= n; i++) {
        const d = L * i / n;
        while (seg < line.length - 1 && at[seg] < d) seg++;
        const u = (d - at[seg - 1]) / ((at[seg] - at[seg - 1]) || 1), p0 = line[seg - 1], p1 = line[seg];
        const dx = (p1[0] - p0[0]) / ((at[seg] - at[seg - 1]) || 1), dz = (p1[1] - p0[1]) / ((at[seg] - at[seg - 1]) || 1);
        const ends = Math.min(d - ja.reach, L - d - jb.reach), side = 4 * drift(d) * smooth(0, 20, ends);   // (straight where it meets a cave)
        const ch = (route.chambers || []).reduce((m, c) => Math.max(m, 1 - smooth(0, D.CHAMBER.LEN / 2, Math.abs(d - c * L))), 0);
        const w = (D.WIDTH + .35 * Math.sin(d * .05 + k)) * (1 - ch) + D.CHAMBER.W * ch, h = (D.HEIGHT + .3 * Math.sin(d * .037 + k * 2)) * (1 - ch) + D.CHAMBER.H * ch;
        const fixed = d <= ja.reach ? ja.n.y : d >= L - jb.reach ? jb.n.y : null;
        const host = fixed == null ? null : (d <= ja.reach ? ja : jb).n;   // (where it meets a cave: narrower and lower than that cave, so its roof covers the opening)
        pts.push({ x: p0[0] + (p1[0] - p0[0]) * u - dz * side, z: p0[1] + (p1[1] - p0[1]) * u + dx * side, w: host ? Math.min(w, host.w * .8) : w, h: host ? Math.min(h, host.h * .8) : h, d, fixed, nx: -dz, nz: dx });
      }
      // the floor: level with the caves at its ends, under the ground with COVER to spare, no steeper than GRADE
      const lin = d => ja.n.y + (jb.n.y - ja.n.y) * d / L;
      for (const p of pts) {
        let g = Infinity; for (const o of [-1, 0, 1]) g = Math.min(g, heightAt(p.x + p.nx * p.w * o, p.z + p.nz * p.w * o));
        p.y = p.fixed != null ? p.fixed : Math.min(lin(p.d), g - p.h - D.COVER);
      }
      const ds = L / n;
      for (let i = 1; i < pts.length; i++) if (pts[i].fixed == null) pts[i].y = Math.min(pts[i].y, pts[i - 1].y + D.GRADE * ds);
      for (let i = pts.length - 2; i >= 0; i--) if (pts[i].fixed == null) pts[i].y = Math.min(pts[i].y, pts[i + 1].y + D.GRADE * ds);
      let prev = null;
      for (const p of pts) {
        nodes.push({ x: +p.x.toFixed(2), z: +p.z.toFixed(2), y: +p.y.toFixed(2), w: +p.w.toFixed(2), h: +p.h.toFixed(2), s: +(D.S0 + p.d).toFixed(2), k });
        if (prev != null) segs.push([prev, nodes.length - 1]);
        prev = nodes.length - 1;
      }
      for (const j of [ja, jb]) {
        joins.push({ cave: j.c.id, x: j.n.x, z: j.n.z, y: j.n.y, r: +(j.reach + 2).toFixed(2) });
        exits.push({ x: j.n.x, z: j.n.z, out: j.c.out });
      }
    });
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const q of nodes) { x0 = Math.min(x0, q.x - q.w - 1); z0 = Math.min(z0, q.z - q.w - 1); x1 = Math.max(x1, q.x + q.w + 1); z1 = Math.max(z1, q.z + q.w + 1); }
    return { id: spec.id, region: 'deep', deep: true, sea: false, lair: spec.lair || [], flag: spec.flag || null, nodes, segs,
      out: exits.length ? exits[0].out : { x: 0, z: 0 }, bbox: [x0, z0, x1, z1], joins, exits, routes };
  }
  // Where two caves join (one of them the Deep), if (x, z) is close enough to step across there.
  function joinAt(a, b, x, z) {
    const [deep, other] = a && a.deep ? [a, b] : [b, a];
    if (!deep || !deep.deep || !other || other.deep) return null;
    return deep.joins.find(j => j.cave === other.id && Math.hypot(x - j.x, z - j.z) < j.r) || null;
  }
  // The way out to the surface from (x, z) in a cave: its mouth, or for the Deep the mouth of
  // the cave it joins nearest there.
  function outNear(cave, x, z) {
    if (!cave.exits || !cave.exits.length) return cave.out;
    let best = cave.exits[0], bd = Infinity;
    for (const e of cave.exits) { const d = Math.hypot(e.x - x, e.z - z); if (d < bd) { bd = d; best = e; } }
    return best.out;
  }
  // The segments near each 16 m square of a cave (built the first time it's asked, and kept
  // out of JSON), so a long cave is as quick to ask as a short one.
  const GRID = 16;
  function segGrid(cave) {
    if (cave._grid) return cave._grid;
    const grid = new Map();
    cave.segs.forEach(([i, j], si) => {
      const A = cave.nodes[i], B = cave.nodes[j], r = Math.max(A.w, B.w) + 1;
      const gx0 = Math.floor((Math.min(A.x, B.x) - r) / GRID), gx1 = Math.floor((Math.max(A.x, B.x) + r) / GRID);
      const gz0 = Math.floor((Math.min(A.z, B.z) - r) / GRID), gz1 = Math.floor((Math.max(A.z, B.z) + r) / GRID);
      for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) { const key = gx * 65536 + gz; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(si); }
    });
    Object.defineProperty(cave, '_grid', { value: grid, enumerable: false, configurable: true });
    return grid;
  }

  // The roof above a spot `d` metres from the middle of a tunnel that is `w` wide (half) and `h` high.
  const roofAt = (floor, w, h, d) => floor + h * (CAVE.WALL + (1 - CAVE.WALL) * Math.sqrt(Math.max(0, 1 - (d / w) ** 2)));

  // Where in this cave (x, z) is, or null if it's outside it:
  // { cave, floor, roof, w, h, d (metres from the middle), s (metres from the mouth), seg, t }.
  function caveHit(cave, x, z) {
    const b = cave.bbox;
    if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) return null;
    let best = null, bk = 1;
    const near = segGrid(cave).get(Math.floor(x / GRID) * 65536 + Math.floor(z / GRID));
    if (!near) return null;
    near.forEach(si => {
      const [i, j] = cave.segs[si], A = cave.nodes[i], B = cave.nodes[j], dx = B.x - A.x, dz = B.z - A.z, L2 = dx * dx + dz * dz;
      let t = ((x - A.x) * dx + (z - A.z) * dz) / L2;
      if (i === 0 && t < 0) return;   // the mouth end is open
      t = clamp(t, 0, 1);
      const d = Math.hypot(x - A.x - dx * t, z - A.z - dz * t), w = lerp(A.w, B.w, t), k = d / w;
      if (k < bk) { bk = k; best = { si, t, d, w, A, B }; }
    });
    if (!best) return null;
    const { t, d, w, A, B } = best, floor = lerp(A.y, B.y, t), h = lerp(A.h, B.h, t);
    return { cave, floor, roof: roofAt(floor, w, h, d), w, h, d, s: lerp(A.s, B.s, t), seg: best.si, t };
  }
  // A spot on the main way: s metres in from the mouth, u across it (a share of the half width,
  // -1 left to 1 right, looking in). { x, z, floor, w, dx, dz } (dx, dz: the way in), or null.
  function spotAt(cave, s, u = 0) {
    const N = cave.nodes;
    for (let i = 0; i + 1 < N.length && N[i + 1].s > N[i].s; i++) {
      const A = N[i], B = N[i + 1];
      if (s > B.s) continue;
      const t = clamp((s - A.s) / (B.s - A.s), 0, 1), L = Math.hypot(B.x - A.x, B.z - A.z) || 1, dx = (B.x - A.x) / L, dz = (B.z - A.z) / L, w = lerp(A.w, B.w, t);
      return { x: lerp(A.x, B.x, t) - dz * u * w, z: lerp(A.z, B.z, t) + dx * u * w, floor: lerp(A.y, B.y, t), w, dx, dz };
    }
    return null;
  }
  // The first cave that (x, z) is inside, or null. (Not the Deep: nothing reaches it from the
  // surface, so it never cuts the ground.)
  function caveAt(caves, x, z) {
    for (const c of caves || []) { if (c.deep) continue; const hit = caveHit(c, x, z); if (hit) return hit; }
    return null;
  }
  // Is the ground at (x, z), height H, cut away here? (Where the tunnel comes up through it,
  // at the mouth. Deeper in, the ground stays whole over the roof.)
  function groundCut(caves, x, z, H) {
    const hit = caveAt(caves, x, z);
    return !!hit && H > hit.floor - .25 && H < hit.roof + .4;
  }
  // How dark it is here (0 at the mouth, 1 deep inside).
  const darkness = hit => (hit ? smooth(CAVE.DARK_FROM, CAVE.DARK_TO, hit.s) : 0);

  const Caves = { CAVE, generateCave, generateDeep, joinAt, outNear, caveHit, caveAt, groundCut, roofAt, darkness, tideLevel, waterLevel, spotAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = Caves;
  else root.Caves = Caves;
})(typeof globalThis !== 'undefined' ? globalThis : this);
