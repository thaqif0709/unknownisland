  // ================= Building with blocks (task B1, flag `building`) =================
  // Minecraft's way (docs/roadmap/DESIGN.md section 15): 1 m blocks on one grid over the whole
  // island. Hold a block (planks, log, stone, thatch; a block, a slab or stairs) and a see-through
  // ghost shows where it would go, green or red (with why); right click (Act on a phone) puts it
  // there, left click (the sword button) breaks the block you're aiming at, a few hits, fewer with
  // an axe or a pickaxe in hand. N turns stairs. The rules are server/shared/blocks.js's
  // (window.Blocks), the same the server checks; the server decides (server/systems/blocks.js).
  //
  // Blocks are drawn a 32 m chunk at a time, one mesh per chunk, faces between two full blocks left
  // out. You walk into their sides, stand on their tops, step up a slab without jumping, and bump
  // your head on a ceiling (390-loop.js, 380-jumping.js ask UI.blocks).
  const bOn = () => WG.feature('building') && typeof Blocks !== 'undefined';
  const blk = new Map();   // 'i,k,j' -> { m, s, r, u }
  const blkAt = (i, k, j) => blk.get(Blocks.key(i, k, j)) || null;
  const chunkMeshes = new Map(), chunkDirty = new Set();
  const blockMat = soft(0xffffff, { vertexColors: true });
  const BLOCK_TOOLS = { axe: ['axe', 'bronze_axe'], pick: ['pickaxe', 'ironpick', 'bronze_pick'], shovel: ['shovel'] };

  function setBlock(c) {
    const [i, k, j, m, s, r, u, o, pt, x] = c;
    blk.set(Blocks.key(i, k, j), { m, s, r: r | 0, u: u ? 1 : 0, o: o ? 1 : 0, p: pt || 0, cr: (x && x.cr) || null, sh: (x && x.sh) || null });
    markAround(i, j);
  }
  function delBlock(i, k, j) { blk.delete(Blocks.key(i, k, j)); markAround(i, j); }
  function markAround(i, j) {   // (a block on a chunk's edge changes which faces show next door too)
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) chunkDirty.add(Blocks.chunkKey(i + a, j + b));
  }
  const nbOf = (i, k, j) => (di, dj) => blkAt(i + di, k, j + dj);

  // How a block is drawn: boxes [x0, y0, z0, x1, y1, z1, colour, cull?] in its cell (cull: hide
  // faces on the cell's side against a full block), and panes of glass.
  const DOOR_COL = 0x9A6A3C, FRAME_COL = 0x8A5E36, DARK = 0x3E2E22;
  // a box drawn for r = 0 (against the cell's -z side), turned to face r
  function spin(bx, r) {
    let [x0, y0, z0, x1, y1, z1] = bx;
    for (let n = 0; n < r; n++) [x0, z0, x1, z1] = [1 - z1, x0, 1 - z0, x1];
    return [Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1)];
  }
  function drawBoxes(b, nb, at) {
    const mat = Blocks.MATS[b.m], r = ((b.r | 0) % 4 + 4) % 4, out = [], glass = [], glow = [];
    if (b.s === 'block' || b.s === 'slab' || b.s === 'stairs') for (const bx of Blocks.boxes(b)) out.push([...bx, mat.color, true]);
    else if (b.s === 'door') {
      for (const bx of Blocks.boxes(b)) out.push([...bx, DOOR_COL, false]);
      if (!b.u) { const p = Blocks.boxes(b)[0], mid = [(p[0] + p[3]) / 2, (p[2] + p[5]) / 2], thin = p[3] - p[0] < p[5] - p[2];   // a dark handle on both faces
        out.push(thin ? [p[0] - .04, .45, mid[1] + .25, p[3] + .04, .55, mid[1] + .35, DARK] : [mid[0] + .25, .45, p[2] - .04, mid[0] + .35, .55, p[5] + .04, DARK]); }
    } else if (b.s === 'window') {
      const across = r % 2 === 0;   // (the frame across x, thin in z; or across z)
      const f = (a0, a1, y0, y1) => (across ? [a0, y0, .42, a1, y1, .58] : [.42, y0, a0, .58, y1, a1]);
      out.push([...f(0, 1, 0, .12), FRAME_COL], [...f(0, 1, .88, 1), FRAME_COL], [...f(0, .12, .12, .88), FRAME_COL], [...f(.88, 1, .12, .88), FRAME_COL], [...f(.47, .53, .12, .88), FRAME_COL]);
      glass.push(across ? [.12, .12, .49, .88, .88, .51] : [.49, .12, .12, .51, .88, .88]);
    } else if (b.s === 'fence') {
      out.push([.4, 0, .4, .6, Blocks.FENCE_H, .6, mat.color]);
      for (const [di, dj, x0, z0, x1, z1] of [[1, 0, .6, .45, 1, .55], [-1, 0, 0, .45, .4, .55], [0, 1, .45, .6, .55, 1], [0, -1, .45, 0, .55, .4]]) {
        const n = nb(di, dj); if (!n || (n.s !== 'fence' && n.s !== 'block')) continue;
        out.push([x0, .45, z0, x1, .6, z1, mat.color], [x0, 1.05, z0, x1, 1.2, z1, mat.color]);
      }
    } else if (b.s === 'ladder') {
      for (const bx of [[.12, 0, 0, .2, 1, .1], [.8, 0, 0, .88, 1, .1], [.12, .15, .02, .88, .21, .09], [.12, .4, .02, .88, .46, .09], [.12, .65, .02, .88, .71, .09], [.12, .9, .02, .88, .96, .09]]) out.push([...spin(bx, r), mat.color]);
    } else if (b.s === 'bed') {
      out.push([0, 0, 0, 1, .3, 1, FRAME_COL], [.05, .3, .05, .95, .45, .95, 0xE8DCC4]);   // frame, mattress
      out.push([...spin([.12, .45, .06, .88, .56, .3], r), 0xF4ECD8], [...spin([.05, .45, .3, .95, .5, .95], r), 0x7A9AB8]);   // pillow at the head, a blanket
    } else if (b.s === 'chest') {
      out.push([.08, 0, .08, .92, .55, .92, DOOR_COL], [.06, .55, .06, .94, .8, .94, FRAME_COL], [.44, .45, .04, .56, .62, .1, DARK]);
    } else if (b.s === 'table') {
      out.push([.02, .75, .02, .98, .85, .98, mat.color]);
      for (const [x, z] of [[.08, .08], [.84, .08], [.08, .84], [.84, .84]]) out.push([x, 0, z, x + .08, .75, z + .08, FRAME_COL]);
    } else if (b.s === 'stool') {
      out.push([.25, .35, .25, .75, .45, .75, mat.color]);
      for (const [x, z] of [[.28, .28], [.64, .28], [.28, .64], [.64, .64]]) out.push([x, 0, z, x + .08, .35, z + .08, FRAME_COL]);
    } else if (b.s === 'shelf') {
      for (const y of [.35, .75]) out.push([...spin([.05, y, 0, .95, y + .06, .3], r), mat.color]);
      out.push([...spin([.05, .2, 0, .12, .85, .3], r), FRAME_COL], [...spin([.88, .2, 0, .95, .85, .3], r), FRAME_COL]);
    } else if (b.s === 'flower_pot') {
      out.push([.34, 0, .34, .66, .28, .66, 0xB8734E], [.47, .28, .47, .53, .48, .53, 0x5E8A45], [.42, .46, .42, .58, .56, .58, 0xE8A0B4], [.38, .36, .48, .5, .42, .52, 0x6E9A55]);
    } else if (b.s === 'rug') {
      out.push([0, 0, 0, 1, .03, 1, 0xA8553E], [.12, .03, .12, .88, .045, .88, 0xD9A066]);
    } else if (b.s === 'lamp') {
      out.push([.42, 0, .42, .58, .06, .58, DARK], [.47, .06, .47, .53, .62, .53, FRAME_COL]);
      glow.push([.4, .62, .4, .6, .86, .6]);
    }
    else if (b.s === 'planter') {
      out.push([0, 0, 0, 1, .55, 1, FRAME_COL], [.06, .55, .06, .94, .6, .94, 0x5A3E2A]);
    } else if (b.s === 'plot' && at) {
      const gy = groundAt(at.i + .5, at.j + .5) - at.k;
      out.push([.04, gy - .03, .04, .96, gy + .04, .96, 0x5A3E2A], [.04, gy + .04, .25, .96, gy + .07, .32, 0x6E4E36], [.04, gy + .04, .68, .96, gy + .07, .75, 0x6E4E36]);
    }
    if (b.cr && at) out.push(...cropBoxes(b.cr, b.s === 'planter' ? .6 : groundAt(at.i + .5, at.j + .5) - at.k + .05));
    if (b.p && Blocks.DYES[b.p] != null) for (const bx of out) if (bx[6] !== DARK) bx[6] = Blocks.DYES[b.p];   // (painted, B3)
    return { out, glass, glow };
  }

  // What grows in a plot or planter (farming, G1), from the soil at height y0: bigger as it grows,
  // with its fruit or flowers once ripe.
  const LEAF = 0x5E8A45, LEAF2 = 0x7FAE55;
  function cropBoxes(cr, y0) {
    const d = WG.RULES.FARM.CROPS[cr.c]; if (!d) return [];
    const t = Math.min(1, cr.g / d.days), ripe = cr.g >= d.days, out = [];
    const b = (x0, y, z0, x1, h, z1, col) => out.push([x0, y0 + y, z0, x1, y0 + y + h, z1, col]);
    if (cr.c === 'berries') { const w = .12 + .2 * t; b(.5 - w, 0, .5 - w, .5 + w, .15 + .4 * t, .5 + w, LEAF); if (ripe) for (const [x, z] of [[.36, .38], [.6, .42], [.46, .62], [.62, .6]]) b(x, .3, z, x + .07, .07, z + .07, 0xC0392B); }
    else if (cr.c === 'mint') for (const [x, z] of [[.3, .3], [.6, .35], [.4, .6], [.62, .62]]) b(x, 0, z, x + .1, .08 + .22 * t, z + .1, LEAF2);
    else if (cr.c === 'garlic') { for (const [x, z] of [[.35, .4], [.55, .45], [.45, .6]]) b(x, 0, z, x + .03, .1 + .35 * t, z + .03, LEAF2); if (ripe) b(.38, 0, .42, .58, .1, .62, 0xEDE6D6); }
    else if (cr.c === 'taro') { const s = .1 + .25 * t; b(.5 - s, .12 + .2 * t, .3, .5, .03, .7, LEAF); b(.5, .1 + .25 * t, .5 - s, .9, .03, .5 + s, LEAF); b(.47, 0, .47, .53, .12 + .25 * t, .53, LEAF2); }
    else if (cr.c === 'flax') for (const [x, z] of [[.3, .35], [.5, .3], [.65, .55], [.4, .65]]) { b(x, 0, z, x + .03, .15 + .55 * t, z + .03, LEAF2); if (ripe) b(x - .03, .7, z - .03, x + .06, .06, z + .06, 0x6A8FD8); }
    else if (cr.c === 'mushroom') for (const [x, z] of [[.3, .35], [.58, .4], [.42, .62]]) { const s = .04 + .08 * t; b(x, 0, z, x + .04, .06 + .08 * t, z + .04, 0xE8DCC4); b(x + .02 - s, .06 + .08 * t, z + .02 - s, x + .02 + s, .05, z + .02 + s, 0x8A5A3C); }
    else if (cr.c === 'tree') { const h = .25 + 1.1 * t, w = .1 + .3 * t; b(.46, 0, .46, .54, h, .54, 0x6E5040); b(.5 - w, h, .5 - w, .5 + w, w * 1.6, .5 + w, LEAF); }
    if (!ripe && !cr.w) for (const bx of out) { bx[6] = new THREE.Color(bx[6]).lerp(new THREE.Color(0x9A8A5A), .35).getHex(); }   // (thirsty: a bit dull)
    return out;
  }
  // What stands on a shelf: each thing's own icon, side by side on the top board.
  const iconTex = new Map();
  function shelfSprites(b, at) {
    const r = ((b.r | 0) % 4 + 4) % 4, out = [];
    (b.sh || []).forEach((key, n) => {
      if (!iconTex.has(key)) iconTex.set(key, new THREE.TextureLoader().load(itemIcon(key)));
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTex.get(key), transparent: true }));
      const [x0, , z0, x1, , z1] = spin([.14 + n * .19, 0, .05, .14 + n * .19 + .15, 0, .25], r);
      sp.position.set(at.i + (x0 + x1) / 2, at.k + .94, at.j + (z0 + z1) / 2); sp.scale.set(.24, .24, 1);
      out.push(sp);
    });
    return out;
  }

  // One chunk: a mesh of every block's boxes (faces against a full block left out), and one of glass.
  const FACES = [   // [normal, the 4 corners as [x?, y?, z?] picks of the box (0: min, 1: max)]
    [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]],
    [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
    [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]]], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]],
  ];
  const blkTint = new THREE.Color();
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xFFD27A });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xCFE6EE, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide });
  function geoOf(pos, nor, col) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere();
    return g;
  }
  function dropChunk(ck) {
    const old = chunkMeshes.get(ck);
    if (old) { scene.remove(old); old.children.forEach(m => { if (m.isSprite) m.material.dispose(); else m.geometry.dispose(); }); chunkMeshes.delete(ck); }
  }
  function buildChunk(ck) {
    dropChunk(ck);
    const pos = [], nor = [], col = [], gp = [], gn = [], lp = [], ln = [], sprites = [];
    const face = (i, k, j, bx, n, cs, out, colour) => {
      const v = cs.map(([x, y, z]) => [i + bx[x ? 3 : 0], k + bx[y ? 4 : 1], j + bx[z ? 5 : 2]]);
      for (const q of [0, 1, 2, 0, 2, 3]) { out[0].push(...v[q]); out[1].push(...n); if (out[2]) out[2].push(colour.r, colour.g, colour.b); }
    };
    blk.forEach((b, key) => {
      const [i, k, j] = key.split(',').map(Number);
      if (Blocks.chunkKey(i, j) !== ck) return;
      const jit = .94 + (((i * 73856093) ^ (k * 19349663) ^ (j * 83492791)) >>> 0) % 100 / 900;
      const { out, glass, glow } = drawBoxes(b, nbOf(i, k, j), { i, k, j });
      if (b.sh && b.sh.length) sprites.push(...shelfSprites(b, { i, k, j }));
      for (const bx of out) {
        for (const [n, cs] of FACES) {
          // a face on the cell's side, against a full block: hidden
          const a = n[0] ? 0 : n[1] ? 1 : 2, side = n[a] > 0 ? bx[a + 3] === 1 : bx[a] === 0;
          if (bx[7] && side && Blocks.full(blkAt(i + n[0], k + n[1], j + n[2]))) continue;
          const shade = n[1] > 0 ? 1.06 : n[1] < 0 ? .7 : (b.m === 'log' && b.s === 'block' ? .86 : .92);
          blkTint.setHex(n[1] !== 0 && b.m === 'log' && b.s !== 'fence' && b.s !== 'ladder' ? 0xB89470 : bx[6]).multiplyScalar(jit * shade);
          face(i, k, j, bx, n, cs, [pos, nor, col], blkTint);
        }
      }
      for (const bx of glass) for (const [n, cs] of FACES) face(i, k, j, bx, n, cs, [gp, gn, null]);
      for (const bx of glow) for (const [n, cs] of FACES) face(i, k, j, bx, n, cs, [lp, ln, null]);
    });
    if (!pos.length && !gp.length && !lp.length && !sprites.length) return;
    const grp = new THREE.Group(); grp.userData.chunk = ck;
    if (pos.length) { const mesh = new THREE.Mesh(geoOf(pos, nor, col), blockMat); mesh.castShadow = mesh.receiveShadow = true; grp.add(mesh); }
    if (gp.length) { const gl = new THREE.Mesh(geoOf(gp, gn), glassMat); grp.add(gl); if (typeof noInk !== 'undefined') noInk.add(gl); }
    if (lp.length) grp.add(new THREE.Mesh(geoOf(lp, ln), lampMat));   // (a lamp's flame: lit by itself)
    for (const sp of sprites) { grp.add(sp); if (typeof noInk !== 'undefined') noInk.add(sp); }
    scene.add(grp); chunkMeshes.set(ck, grp);
  }

  UI.net.on('welcome', m => {
    blk.clear(); [...chunkMeshes.keys()].forEach(dropChunk);
    for (const c of m.blocks || []) setBlock(c);
  });
  UI.net.on('block', m => {
    for (const c of m.set || []) setBlock(c);
    for (const d of m.dels || (m.del ? [m.del] : [])) delBlock(...d);
    if (m.door && me && m.by === me.id && typeof Sound !== 'undefined' && Sound.ctx && prefs.sounds !== false) Sound.burst(Sound.ctx.currentTime, .18, 'bandpass', m.door === 'open' ? 420 : 300, 3, .3, 0);   // (a creak)
  });
  UI.net.on('block-no', m => toast(m.why));
  UI.net.on('me', m => { stats.indoors = !!m.indoors; });   // (B4: no rain falls on you indoors, 390-loop.js)

  // ---- walking among blocks (asked by 390-loop.js and 380-jumping.js) ----
  // Every box near (x, z) as world coordinates: [x0, y0, z0, x1, y1, z1].
  function boxesNear(x, z, r = 1) {
    const out = [];
    for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) {
      for (const [key, b] of colCache(i, j)) { const k = key; for (const bx of Blocks.boxes(b, nbOf(i, k, j))) out.push([i + bx[0], k + bx[1], j + bx[2], i + bx[3], k + bx[4], j + bx[5]]); }
    }
    return out;
  }
  // the blocks in one column (i, j), by height: rebuilt when blocks change
  let colsAt = -1; const cols = new Map();
  function colCache(i, j) {
    if (colsAt !== blk.size + chunkStamp) { cols.clear(); colsAt = blk.size + chunkStamp; blk.forEach((b, key) => { const [a, k, c] = key.split(',').map(Number); const ck = a + ',' + c; if (!cols.has(ck)) cols.set(ck, []); cols.get(ck).push([k, b]); }); }
    return cols.get(i + ',' + j) || [];
  }
  let chunkStamp = 0;   // (bumped on every change, so the column cache is rebuilt)
  // A ladder in the cell you're in, at your feet or just under them.
  const ladderAt = (x, z, feet) => { const i = Math.floor(x), j = Math.floor(z); for (const k of [Math.floor(feet + .05), Math.floor(feet - .3)]) { const b = blkAt(i, k, j); if (b && b.s === 'ladder') return b; } return null; };
  const FROG_R = .3;   // a frog's radius
  UI.blocks = {
    held: () => !!(bOn() && heldBlock()),
    // How high (over the ground at x, z) the top under your feet is: what you stand on, or a slab
    // you step up onto. null for none.
    floor(x, z, y) {
      if (!bOn() || !blk.size) return null;
      const g = groundAt(x, z), feet = g + y;
      if (ladderAt(x, z, feet)) return y;   // (on a ladder: you stay where you are; 402's climbing moves you)
      let f = null;
      for (const b of boxesNear(x, z, .5)) {
        if (x < b[0] - .2 || x > b[3] + .2 || z < b[2] - .2 || z > b[5] + .2) continue;
        if (b[4] <= feet + Blocks.STEP && (f == null || b[4] > f)) f = b[4];
      }
      return f == null ? null : f - g;
    },
    // The lowest block bottom over a frog at (x, z) with its feet at y (over the ground): its head bumps there.
    ceil(x, z, y) {
      if (!bOn() || !blk.size) return Infinity;
      const g = groundAt(x, z), feet = g + y;
      let c = Infinity;
      for (const b of boxesNear(x, z, .5)) {
        if (x < b[0] - .2 || x > b[3] + .2 || z < b[2] - .2 || z > b[5] + .2) continue;
        if (b[1] >= feet + .3 && b[1] < c) c = b[1];
      }
      return c - g;
    },
    // Walking to (nx, nz) with your feet y over the ground: pushed out of any block side taller than a step.
    push(nx, nz, y) {
      if (!bOn() || !blk.size) return [nx, nz];
      const feet = groundAt(px, pz) + y;
      for (const b of boxesNear(nx, nz, 1)) {
        if (b[4] <= feet + Blocks.STEP || b[1] >= feet + Blocks.FROG - .1) continue;   // under your feet, or over your head
        const cx = Math.max(b[0], Math.min(b[3], nx)), cz = Math.max(b[2], Math.min(b[5], nz));
        const dx = nx - cx, dz = nz - cz, d = Math.hypot(dx, dz);
        if (d >= FROG_R) continue;
        if (d > 1e-6) { nx = cx + dx / d * FROG_R; nz = cz + dz / d * FROG_R; }
        else {   // (inside it: out the nearest side)
          const e = [[nx - b[0], -1, 0], [b[3] - nx, 1, 0], [nz - b[2], 0, -1], [b[5] - nz, 0, 1]].sort((p, q) => p[0] - q[0])[0];
          nx += e[1] * (e[0] + FROG_R); nz += e[2] * (e[0] + FROG_R);
        }
      }
      return [nx, nz];
    },
    at: (i, k, j) => blkAt(i, k, j),
    get count() { return blk.size; },
  };

  // ---- aiming: the ghost and the block you'd break ----
  const heldBlock = () => { const k = typeof heldKey === 'function' ? heldKey() : null; return k ? Blocks.parseItem(k) : null; };
  // a seed, or a bucket, in hand (farming, G1)
  const heldFarm = () => { if (!WG.feature('farming')) return null; const k = typeof heldKey === 'function' ? heldKey() : null; if (!k) return null; if (typeof heldBucket === 'function' && heldBucket()) return 'bucket'; return Object.values(WG.RULES.FARM.CROPS).some(d => d.seed === k) ? 'seed' : null; };
  const heldDye = () => { const k = typeof heldKey === 'function' ? heldKey() : null; return k && Blocks.DYES[k] != null ? k : null; };
  const blockTool = () => { const k = typeof heldKey === 'function' ? heldKey() : null; return Object.keys(BLOCK_TOOLS).find(t => BLOCK_TOOLS[t].includes(k)) || null; };
  const ghostOK = new THREE.MeshBasicMaterial({ color: 0x7FD68F, transparent: true, opacity: .38, depthWrite: false });
  const ghostNo = new THREE.MeshBasicMaterial({ color: 0xE0705E, transparent: true, opacity: .38, depthWrite: false });
  const ghost = new THREE.Group(); ghost.visible = false; scene.add(ghost);
  const ghostBox = new THREE.BoxGeometry(1, 1, 1); ghostBox.translate(.5, .5, .5);
  let ghostShape = '';
  const blkOutline = new THREE.LineSegments(new THREE.EdgesGeometry(ghostBox), new THREE.LineBasicMaterial({ color: 0x2B211F }));
  blkOutline.visible = false; scene.add(blkOutline);
  if (typeof noInk !== 'undefined') { noInk.add(ghost); noInk.add(blkOutline); }
  const aimDot = document.createElement('div'); aimDot.id = 'blockAim'; aimDot.className = 'hidden';
  const whyTag = document.createElement('div'); whyTag.id = 'blockWhy'; whyTag.className = 'hidden';
  const bCss = document.createElement('style');
  bCss.textContent = `#blockAim{position:fixed;left:50%;top:50%;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:#F4ECD8;box-shadow:0 0 0 2px #2B211F;pointer-events:none;z-index:20}
#blockWhy{position:fixed;left:50%;top:calc(50% + 18px);transform:translateX(-50%);background:rgba(43,33,31,.75);color:#F4ECD8;font:600 12px sans-serif;padding:3px 8px;border-radius:8px;pointer-events:none;z-index:20;white-space:nowrap}
#blockAim.hidden,#blockWhy.hidden{display:none}`;
  document.head.appendChild(bCss); document.body.appendChild(aimDot); document.body.appendChild(whyTag);
  let turn = -1;   // N turned the stairs to this (or -1: away from you)
  const aim = { place: null, brk: null, why: '' };   // what a click would do now
  const ray = new THREE.Vector3();

  function aimNow() {
    aim.place = aim.brk = null; aim.why = '';
    const it = heldBlock(), tool = blockTool() || heldDye() || heldFarm();
    if (!bOn() || state !== 'play' || panelOpen() || myCave || (!it && !tool)) return;
    // along where the camera looks, from your frog's head (so in third person too it's what's in
    // front of your frog, not something between it and the camera)
    camera.getWorldDirection(ray);
    const feet = { x: px, y: groundAt(px, pz) + hop.y, z: pz }, o = { x: px, y: feet.y + 1.55, z: pz };
    const far = Blocks.REACH + 1;
    const dir = { x: ray.x, y: ray.y, z: ray.z };
    const hit = Blocks.raycast(blkAt, { x: o.x, y: o.y, z: o.z }, dir, far);
    // the ground: march along the ray
    let gt = null;
    for (let t = .5; t < Math.min(far, hit ? hit.t : far); t += .1) {
      if (o.y + dir.y * t < groundAt(o.x + dir.x * t, o.z + dir.z * t)) { gt = t; break; }
    }
    const inReach = (i, k, j) => Math.hypot(i + .5 - feet.x, k + .5 - (feet.y + 1), j + .5 - feet.z) <= Blocks.REACH + .9;
    if (hit && gt == null && inReach(hit.i, hit.k, hit.j)) aim.brk = { i: hit.i, k: hit.k, j: hit.j };
    if (!it && blockTool() === 'shovel' && WG.feature('farming') && gt != null) {   // a shovel: dig a plot in the ground there (G1)
      const x = o.x + dir.x * gt, z = o.z + dir.z * gt, i = Math.floor(x), j = Math.floor(z), k = Blocks.groundLevel(heightAt, i, j);
      if (!inReach(i, k, j)) return;
      const cs = Blocks.corners(heightAt, i, j);
      aim.place = { i, k, j, r: 0, u: 0, s: 'plot', m: 'earth', gy: groundAt(i + .5, j + .5) - k };
      aim.why = Math.max(...cs) - Math.min(...cs) > WG.RULES.FARM.SLOPE ? 'Too steep to dig a plot here.' : Math.min(...cs) < .2 ? 'Too wet here.' : Blocks.canPlace(blockWorld(feet), i, k, j, 'plot');
      return;
    }
    if (!it) return;
    let c = null, u = 0;
    if (hit && gt == null) { c = { i: hit.i + hit.n[0], k: hit.k + hit.n[1], j: hit.j + hit.n[2] }; u = hit.n[1] < 0 ? 1 : hit.n[1] > 0 ? 0 : hit.y > .5 ? 1 : 0; }
    else if (gt != null) { const x = o.x + dir.x * gt, z = o.z + dir.z * gt, i = Math.floor(x), j = Math.floor(z); c = { i, k: Blocks.groundLevel(heightAt, i, j), j }; }
    if (!c || !inReach(c.i, c.k, c.j)) return;
    const turns = it.s !== 'block' && it.s !== 'slab' && it.s !== 'fence';
    const r = turns ? (turn >= 0 ? turn : Blocks.facing(px, pz, c.i, c.j)) : 0;
    aim.place = { ...c, r, u: it.s === 'slab' || it.s === 'stairs' ? u : 0, s: it.s, m: it.m };
    aim.why = Blocks.canPlace(blockWorld(feet), c.i, c.k, c.j, it.s);
  }
  function blockWorld(feet) {
    const things = [];
    nearbyObjects(px, pz, o => { const t = Blocks.IN_WAY[o.type]; if (t && !o.state.gone && !o.state.cleared) things.push({ x: o.x, z: o.z, r: t[0], h: t[1] }); });
    fires.forEach(f => things.push({ x: f.x, z: f.z, r: Blocks.IN_WAY.fire[0], h: Blocks.IN_WAY.fire[1] }));
    const frogs = [{ x: px, z: pz, y: feet.y }];
    remotes.forEach(rm => { if (!rm.dead && !rm.av.under) { const q = rm.remote.sample(); frogs.push({ x: q.x, z: q.z, y: groundAt(q.x, q.z) + (q.stand || 0) }); } });
    return {
      get: blkAt, heightAt, count: blk.size, from: feet, frogs, things,
      zones: { spawn: WG.SPAWN, carvings: [...carvings.values()], lanterns: [...lanterns.values()], board },
    };
  }
  function showAim() {
    const p = aim.place, it = heldBlock();
    aimDot.classList.toggle('hidden', !(firstPerson && bOn() && state === 'play' && !panelOpen() && (it || blockTool())));   // (in first person the middle of the screen is where you aim)
    if (p) {
      const shape = `${p.s}:${p.r}:${p.u}:${p.gy || 0}`;
      if (shape !== ghostShape) {
        ghostShape = shape; ghost.clear();
        const gb = p.s === 'plot' ? [[0, p.gy - .02, 0, 1, p.gy + .1, 1]] : p.s === 'door' ? [...Blocks.boxes(p), ...Blocks.boxes(p).map(b => [b[0], b[1] + 1, b[2], b[3], b[4] + 1, b[5]])] : Blocks.lookBoxes(p);
        for (const bx of gb) { const m = new THREE.Mesh(ghostBox, ghostOK); m.position.set(bx[0], bx[1], bx[2]); m.scale.set(bx[3] - bx[0], bx[4] - bx[1], bx[5] - bx[2]); ghost.add(m); }
      }
      ghost.children.forEach(m => { m.material = aim.why ? ghostNo : ghostOK; });
      ghost.position.set(p.i, p.k, p.j); ghost.visible = true;
    } else ghost.visible = false;
    const b = aim.brk;
    blkOutline.visible = !!b && !it; if (b) blkOutline.position.set(b.i, b.k, b.j);
    const hitsLeft = b && hits.at === Blocks.key(b.i, b.k, b.j) ? hits.need - hits.n : 0;
    const text = p && aim.why ? aim.why : hitsLeft > 0 && hits.n > 0 ? `${hitsLeft} more` : '';
    whyTag.textContent = text; whyTag.classList.toggle('hidden', !text);
  }
  UI.onFrame(() => {
    if (!bOn()) { ghost.visible = blkOutline.visible = false; aimDot.classList.add('hidden'); whyTag.classList.add('hidden'); return; }
    if (chunkDirty.size) { chunkStamp++; let n = 0; for (const ck of [...chunkDirty]) { chunkDirty.delete(ck); buildChunk(ck); if (++n >= 4) break; } }
    aimNow(); showAim();
  });

  // ---- clicks ----
  const hits = { at: '', n: 0, need: 0 };
  function placeIt() {
    const p = aim.place;
    if (!p || !net || !net.open) return false;
    if (aim.why) { toast(aim.why); return true; }
    net.send({ t: 'block-place', i: p.i, k: p.k, j: p.j, r: p.r, u: p.u });
    return true;
  }
  function hitIt() {
    const b = aim.brk;
    if (!b || !net || !net.open) return false;
    const bb = blkAt(b.i, b.k, b.j); if (!bb) return false;
    const mat = Blocks.MATS[bb.m], key = Blocks.key(b.i, b.k, b.j);
    const need = mat.tool && blockTool() === mat.tool ? 1 : Blocks.hitsFor(bb);
    if (hits.at !== key) { hits.at = key; hits.n = 0; }
    hits.need = need; hits.n++;
    if (typeof Sound !== 'undefined' && Sound.ctx && prefs.sounds !== false) Sound.burst(Sound.ctx.currentTime, .08, 'bandpass', bb.m === 'stone' ? 1800 : 700, 2, .25, 0);
    if (hits.n >= need) { hits.at = ''; hits.n = 0; net.send({ t: 'block-break', i: b.i, k: b.k, j: b.j }); }
    return true;
  }
  const clickOK = () => state === 'play' && !panelOpen();   // (with mouse-look, the click that locks the mouse places or hits too: you aim with the camera, not the pointer)
  stage.addEventListener('pointerdown', e => {
    if (!bOn() || e.pointerType !== 'mouse' || !clickOK(e)) return;
    if (e.button === 2 && heldBlock()) placeIt();
    else if (e.button === 2 && aim.place && aim.place.s === 'plot') { if (aim.why) toast(aim.why); else net.send({ t: 'plot-dig', i: aim.place.i, j: aim.place.j }); }
    else if (e.button === 0 && (heldBlock() || blockTool()) && !heldDye()) hitIt();
  });
  stage.addEventListener('contextmenu', e => { if (bOn() && heldBlock()) e.preventDefault(); });
  // on a phone: Act places what you hold, the sword button hits the block you aim at
  $('btnAct').addEventListener('pointerdown', e => { if (bOn() && heldBlock() && aim.place && placeIt()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  $('btnAttack').addEventListener('pointerdown', e => { if (bOn() && heldBlock() && aim.brk && hitIt()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  window.addEventListener('keydown', e => {
    if (!bOn() || e.repeat || e.code !== prefs.binds.turn || state !== 'play' || panelOpen() || chatOpen()) return;
    const it = heldBlock(); if (!it || it.s === 'block' || it.s === 'slab' || it.s === 'fence') return;
    turn = ((turn >= 0 ? turn : aim.place ? aim.place.r : 0) + 1) % 4;
  });

  // ---- doors: E (or Act) by one opens or shuts it ----
  function doorNear() {
    const feet = groundAt(px, pz) + hop.y;
    let best = null, bd = 1.9;
    for (let i = Math.floor(px) - 2; i <= Math.floor(px) + 2; i++) for (let j = Math.floor(pz) - 2; j <= Math.floor(pz) + 2; j++) {
      for (const k of [Math.floor(feet), Math.floor(feet) + 1, Math.floor(feet) - 1]) {
        const b = blkAt(i, k, j); if (!b || b.s !== 'door') continue;
        const d = Math.hypot(i + .5 - px, j + .5 - pz); if (d < bd) { bd = d; best = { i, k, j }; }
      }
    }
    return best;
  }
  function useDoor() {
    if (!bOn() || state !== 'play' || panelOpen() || !net || !net.open || heldBlock()) return false;
    const d = doorNear(); if (!d) return false;
    net.send({ t: 'block-use', i: d.i, k: d.k, j: d.j });
    return true;
  }
  // the nearest block of a kind within reach of your middle (a chest, a bed)
  function nearest(kind, reach) {
    const feet = groundAt(px, pz) + hop.y;
    let best = null, bd = reach;
    for (let i = Math.floor(px) - 2; i <= Math.floor(px) + 2; i++) for (let j = Math.floor(pz) - 2; j <= Math.floor(pz) + 2; j++) {
      for (let k = Math.floor(feet) - 1; k <= Math.floor(feet) + 1; k++) {
        const b = blkAt(i, k, j); if (!b || b.s !== kind) continue;
        const d = Math.hypot(i + .5 - px, j + .5 - pz); if (d < bd) { bd = d; best = { i, k, j }; }
      }
    }
    return best;
  }
  // E (or Act): a dye in hand paints what you aim at; else a door opens or shuts, a chest opens,
  // a bed takes you to sleep in it.
  function useE() {
    if (!bOn() || state !== 'play' || panelOpen() || !net || !net.open || heldBlock()) return false;
    const dye = heldDye();
    if (dye && aim.brk) { net.send({ t: 'block-paint', i: aim.brk.i, k: aim.brk.k, j: aim.brk.j }); return true; }
    if (dye) return false;
    if (useDoor()) return true;
    const c = nearest('chest', 1.9);
    if (c) { chest.at = c; net.send({ t: 'chest-open', i: c.i, k: c.k, j: c.j }); return true; }
    const shelf = nearest('shelf', 1.6);
    if (shelf && !heldFarm()) { net.send({ t: 'shelf-use', i: shelf.i, k: shelf.k, j: shelf.j }); return true; }
    if (WG.feature('farming')) {   // a plot or a planter: plant, water, harvest, or how it's doing (farming.js)
      const ab = aim.brk && blkAt(aim.brk.i, aim.brk.k, aim.brk.j), soil = ab && (ab.s === 'plot' || ab.s === 'planter') ? aim.brk : nearest('plot', 1.6) || nearest('planter', 1.6);
      if (soil) { net.send({ t: 'plot-use', i: soil.i, k: soil.k, j: soil.j }); return true; }
    }
    const bed = nearest('bed', 1.7);
    if (bed && !(hero && hero.sleeping)) {
      px = bed.i + .5; pz = bed.j + .5;   // (lie down in it)
      const top = UI.blocks.floor(px, pz, hop.y); if (top != null) hop.y = hop.floor = top;   // (the bed's top, a step up from where you stand: not the roof over it)
      hop.air = false; hop.v = 0;   // (on it, not falling: so you can lie down)
      setSitting(true);
      if (!sitting) return false;
      net.send({ t: 'pos', x: px, z: pz, face, moving: false, sprint: false, cam: 0, stand: .5 });
      net.send({ t: 'sleep', on: true, bed: [bed.i, bed.k, bed.j] });
      return true;
    }
    return false;
  }
  window.addEventListener('keydown', e => { if (!e.repeat && e.code === prefs.binds.act && !chatOpen() && useE()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  $('btnAct').addEventListener('pointerdown', e => { if (useE()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  // ---- a chest: what's in it, take things out, put what you hold in ----
  const chest = { at: null, items: {} };
  const chestEl = document.createElement('div');
  chestEl.className = 'panel gone'; chestEl.id = 'chestPanel'; chestEl.setAttribute('role', 'dialog'); chestEl.setAttribute('aria-label', 'Chest');
  chestEl.innerHTML = '<div class="sheet chestSheet"><header><h2>Chest</h2><button type="button" class="x" data-close aria-label="Close">&times;</button></header><div class="chestList" id="chestList"></div><div class="chestPut"><button type="button" id="chestPut1"></button><button type="button" id="chestPutAll"></button></div><p class="chestNote">Anyone can use a chest. Hold something to put it in.</p></div>';
  document.body.appendChild(chestEl);
  const chCss = document.createElement('style');
  chCss.textContent = `#chestPanel .chestSheet{width:min(420px,94vw);max-height:80vh;overflow:auto}
#chestPanel .chestList{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px;margin:10px 0}
#chestPanel .chestList button{display:flex;flex-direction:column;align-items:center;gap:2px;font:600 12px sans-serif;padding:6px 4px}
#chestPanel .chestList img{width:36px;height:36px}
#chestPanel .chestPut{display:flex;gap:8px;flex-wrap:wrap}
#chestPanel .chestNote{font-size:12px;opacity:.75;margin:8px 0 0}
#chestPanel .empty{grid-column:1/-1;opacity:.7;font-size:14px}`;
  document.head.appendChild(chCss);
  UI.panels.register('chestPanel', { el: chestEl, onClose() { chest.at = null; } });
  function renderChest() {
    const list = Object.entries(chest.items);
    $('chestList').innerHTML = list.length ? list.map(([k, n]) => `<button type="button" data-take="${k}" title="Take them out"><img alt="" src="${itemIcon(k)}">${WG.ITEMS[k] || k}<span>×${n}</span></button>`).join('') : '<p class="empty">Empty.</p>';
    const k = typeof heldKey === 'function' ? heldKey() : null, n = k && stats.inv ? stats.inv[k] || 0 : 0;
    $('chestPut1').textContent = k && n ? `Put in one ${WG.ITEMS[k] || k}` : 'Hold something to put it in';
    $('chestPut1').disabled = !(k && n);
    $('chestPutAll').textContent = `Put in all (${n})`; $('chestPutAll').hidden = !(k && n > 1);
  }
  UI.net.on('chest', m => {
    if (!chest.at || chest.at.i !== m.i || chest.at.k !== m.k || chest.at.j !== m.j) chest.at = { i: m.i, k: m.k, j: m.j };
    chest.items = m.items || {};
    if (chestEl.classList.contains('gone')) UI.panels.open('chestPanel');
    renderChest();
  });
  UI.net.on('me', () => { if (!chestEl.classList.contains('gone')) renderChest(); });
  const chestMsg = (t, extra) => chest.at && net && net.open && net.send({ t, ...chest.at, ...extra });
  chestEl.addEventListener('click', e => {
    const tk = e.target.closest('[data-take]');
    if (tk) chestMsg('chest-take', { key: tk.dataset.take });
    if (e.target.closest('#chestPut1')) chestMsg('chest-put', { n: 1 });
    if (e.target.closest('#chestPutAll')) chestMsg('chest-put', { n: 9999 });
  });

  // ---- ladders: walk into one to climb, walk back to climb down ----
  const CLIMB = 2.4;   // m/s
  UI.onFrame(dt => {
    if (!bOn() || state !== 'play' || myCave || flying || UI.ride) return;
    const feet = groundAt(px, pz) + hop.y;
    if (!ladderAt(px, pz, feet)) return;
    const up = held('forward') || (typeof joy !== 'undefined' && joy.y < -.3), down = held('back') || (typeof joy !== 'undefined' && joy.y > .3);
    if (!up && !down) return;
    hop.v = 0; hop.air = false;
    hop.y = Math.max(0, hop.y + (up ? 1 : -1) * CLIMB * Math.min(dt, .1));
  });

  // ---- how the blocks look in the bag and in the hand ----
  for (const key of Blocks.ITEMS) {
    if (Blocks.SPECIAL[key]) continue;   // (drawn below)
    const it = Blocks.parseItem(key), col = '#' + new THREE.Color(Blocks.MATS[it.m].color).getHexString();
    UI.itemIcons[key] = (g, fill) => {
      const top = '#' + new THREE.Color(Blocks.MATS[it.m].color).multiplyScalar(1.15).getHexString(), dark = '#' + new THREE.Color(Blocks.MATS[it.m].color).multiplyScalar(.75).getHexString();
      const h = it.s === 'slab' ? 12 : 24, y0 = 46 - h;
      if (it.s === 'stairs') {
        fill(col, () => { g.moveTo(12, 46); g.lineTo(12, 22); g.lineTo(32, 22); g.lineTo(32, 34); g.lineTo(52, 34); g.lineTo(52, 46); g.closePath(); });
        fill(top, () => { g.moveTo(12, 22); g.lineTo(22, 14); g.lineTo(42, 14); g.lineTo(32, 22); g.closePath(); });
        fill(dark, () => { g.moveTo(52, 46); g.lineTo(58, 40); g.lineTo(58, 28); g.lineTo(52, 34); g.closePath(); });
      } else {
        fill(col, () => g.rect(12, y0, 34, h));
        fill(top, () => { g.moveTo(12, y0); g.lineTo(22, y0 - 8); g.lineTo(56, y0 - 8); g.lineTo(46, y0); g.closePath(); });
        fill(dark, () => { g.moveTo(46, y0); g.lineTo(56, y0 - 8); g.lineTo(56, 38); g.lineTo(46, 46); g.closePath(); });
      }
    };
    UI.heldModels[key] = (g, add) => {
      const hgt = it.s === 'slab' ? .09 : .18;
      add(new THREE.BoxGeometry(.18, hgt, .18), softShared(Blocks.MATS[it.m].color), 0, -.12 + hgt / 2, .04);
    };
  }

  // the blocks with a job: their own icons and models in the hand
  Object.assign(UI.itemIcons, {
    door(g, fill) {
      fill('#9A6A3C', () => g.rect(20, 6, 24, 52));
      g.lineWidth = 2; g.strokeRect(24, 11, 16, 18); g.strokeRect(24, 34, 16, 18);
      fill('#3E2E22', () => g.arc(38, 32, 2.5, 0, 7));
    },
    window(g, fill) {
      fill('#8A5E36', () => g.rect(10, 10, 44, 44));
      fill('#CFE6EE', () => g.rect(16, 16, 32, 32));
      g.lineWidth = 3; g.beginPath(); g.moveTo(32, 16); g.lineTo(32, 48); g.stroke();
    },
    fence(g, fill) {
      fill('#C08A55', () => g.rect(12, 12, 8, 42)); fill('#C08A55', () => g.rect(44, 12, 8, 42));
      fill('#C08A55', () => g.rect(20, 22, 24, 6)); fill('#C08A55', () => g.rect(20, 38, 24, 6));
    },
    planter(g, fill) { fill('#8A5E36', () => g.rect(8, 28, 48, 24)); fill('#5A3E2A', () => g.rect(12, 24, 40, 6)); fill('#7FAE55', () => g.rect(28, 12, 4, 13)); fill('#7FAE55', () => g.ellipse(24, 14, 6, 3, -.5, 0, 7)); },
    berry_pip(g, fill) { for (const [x, y] of [[24, 28], [38, 24], [32, 40], [42, 38]]) fill('#7A3A2A', () => g.ellipse(x, y, 5, 4, .4, 0, 7)); },
    mint_cutting(g, fill) { fill('#5E8A45', () => g.rect(30, 22, 4, 32)); fill('#7FAE55', () => g.ellipse(24, 22, 8, 5, -.5, 0, 7)); fill('#7FAE55', () => g.ellipse(40, 18, 8, 5, .5, 0, 7)); },
    garlic_clove(g, fill) { fill('#EDE6D6', () => { g.moveTo(32, 10); g.quadraticCurveTo(50, 36, 40, 52); g.lineTo(24, 52); g.quadraticCurveTo(14, 36, 32, 10); g.closePath(); }); },
    taro_top(g, fill) { fill('#8A6A88', () => g.ellipse(32, 44, 14, 9, 0, 0, 7)); fill('#5E8A45', () => g.ellipse(24, 22, 10, 6, -.6, 0, 7)); fill('#5E8A45', () => g.ellipse(40, 20, 10, 6, .6, 0, 7)); },
    flax_seed(g, fill) { for (const [x, y] of [[22, 30], [32, 24], [42, 32], [28, 40], [38, 42]]) fill('#B08A5A', () => g.ellipse(x, y, 4, 6, .5, 0, 7)); },
    spores(g, fill) { fill('#E8DCC4', () => g.rect(28, 30, 8, 20)); fill('#8A5A3C', () => g.ellipse(32, 28, 16, 9, 0, Math.PI, 0)); },
    sapling(g, fill) { fill('#6E5040', () => g.rect(29, 28, 6, 26)); fill('#5E8A45', () => g.arc(32, 22, 13, 0, 7)); },
    bed(g, fill) { fill('#8A5E36', () => g.rect(6, 34, 52, 14)); fill('#E8DCC4', () => g.rect(8, 26, 48, 10)); fill('#7A9AB8', () => g.rect(24, 24, 32, 12)); fill('#F4ECD8', () => g.rect(9, 20, 13, 9)); },
    chest(g, fill) { fill('#9A6A3C', () => g.rect(10, 26, 44, 26)); fill('#8A5E36', () => g.rect(8, 16, 48, 12)); fill('#3E2E22', () => g.rect(29, 24, 6, 8)); },
    table(g, fill) { fill('#C08A55', () => g.rect(6, 20, 52, 8)); fill('#8A5E36', () => g.rect(10, 28, 6, 26)); fill('#8A5E36', () => g.rect(48, 28, 6, 26)); },
    stool(g, fill) { fill('#C08A55', () => g.rect(16, 26, 32, 7)); fill('#8A5E36', () => g.rect(19, 33, 5, 20)); fill('#8A5E36', () => g.rect(40, 33, 5, 20)); },
    shelf(g, fill) { fill('#8A5E36', () => g.rect(10, 12, 5, 40)); fill('#8A5E36', () => g.rect(49, 12, 5, 40)); fill('#C08A55', () => g.rect(8, 24, 48, 5)); fill('#C08A55', () => g.rect(8, 44, 48, 5)); },
    flower_pot(g, fill) { fill('#B8734E', () => { g.moveTo(18, 34); g.lineTo(46, 34); g.lineTo(42, 56); g.lineTo(22, 56); g.closePath(); }); fill('#5E8A45', () => g.rect(30, 16, 4, 18)); fill('#E8A0B4', () => g.arc(32, 14, 7, 0, 7)); },
    rug(g, fill) { fill('#A8553E', () => g.rect(6, 18, 52, 30)); fill('#D9A066', () => g.rect(14, 24, 36, 18)); },
    lamp(g, fill) { fill('#3E2E22', () => g.rect(22, 50, 20, 6)); fill('#8A5E36', () => g.rect(30, 26, 4, 24)); fill('#FFD27A', () => g.arc(32, 20, 9, 0, 7)); },
    ladder(g, fill) {
      fill('#C08A55', () => g.rect(16, 6, 7, 52)); fill('#C08A55', () => g.rect(41, 6, 7, 52));
      for (const y of [14, 26, 38, 50]) fill('#C08A55', () => g.rect(23, y - 3, 18, 5));
    },
  });
  Object.assign(UI.heldModels, {
    door: (g, add) => add(new THREE.BoxGeometry(.14, .3, .03), softShared(DOOR_COL), 0, -.05, .04),
    window: (g, add) => add(new THREE.BoxGeometry(.2, .2, .03), softShared(FRAME_COL), 0, -.05, .04),
    fence: (g, add) => add(new THREE.BoxGeometry(.05, .3, .05), softShared(Blocks.MATS.planks.color), 0, -.05, .04),
    planter: (g, add) => add(new THREE.BoxGeometry(.2, .1, .14), softShared(FRAME_COL), 0, -.07, .04),
    bed: (g, add) => add(new THREE.BoxGeometry(.24, .08, .14), softShared(0xE8DCC4), 0, -.08, .04),
    chest: (g, add) => add(new THREE.BoxGeometry(.18, .13, .14), softShared(DOOR_COL), 0, -.06, .04),
    table: (g, add) => add(new THREE.BoxGeometry(.2, .03, .16), softShared(Blocks.MATS.planks.color), 0, -.04, .04),
    stool: (g, add) => add(new THREE.BoxGeometry(.12, .1, .12), softShared(Blocks.MATS.planks.color), 0, -.06, .04),
    shelf: (g, add) => add(new THREE.BoxGeometry(.22, .03, .07), softShared(Blocks.MATS.planks.color), 0, -.04, .04),
    flower_pot: (g, add) => { add(new THREE.CylinderGeometry(.05, .04, .08, 8), softShared(0xB8734E), 0, -.08, .04); add(new THREE.SphereGeometry(.035, 6, 4), softShared(0xE8A0B4), 0, .0, .04); },
    rug: (g, add) => add(new THREE.BoxGeometry(.22, .02, .14), softShared(0xA8553E), 0, -.06, .04),
    lamp: (g, add) => { add(new THREE.BoxGeometry(.03, .16, .03), softShared(FRAME_COL), 0, -.08, .04); add(new THREE.BoxGeometry(.06, .06, .06), lampMat, 0, .02, .04); },
    ladder: (g, add) => { add(new THREE.BoxGeometry(.03, .32, .03), softShared(Blocks.MATS.planks.color), -.06, -.05, .04); add(new THREE.BoxGeometry(.03, .32, .03), softShared(Blocks.MATS.planks.color), .06, -.05, .04); },
  });

  if (window.__dbg) __dbg.blockLook = y => { yaw = y; };   // (tests: which way the camera looks)
  if (window.__dbg) __dbg.blocks = () => ({ n: blk.size, meshes: chunkMeshes.size, place: aim.place && { ...aim.place }, why: aim.why, brk: aim.brk && { ...aim.brk }, ghost: ghost.visible, door: doorNear(), chest: chest.at && { ...chest.at, items: { ...chest.items } } });
