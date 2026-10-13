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
    const [i, k, j, m, s, r, u, o] = c;
    blk.set(Blocks.key(i, k, j), { m, s, r: r | 0, u: u ? 1 : 0, o: o ? 1 : 0 });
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
  function drawBoxes(b, nb) {
    const mat = Blocks.MATS[b.m], r = ((b.r | 0) % 4 + 4) % 4, out = [], glass = [];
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
    }
    return { out, glass };
  }

  // One chunk: a mesh of every block's boxes (faces against a full block left out), and one of glass.
  const FACES = [   // [normal, the 4 corners as [x?, y?, z?] picks of the box (0: min, 1: max)]
    [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]],
    [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
    [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]]], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]],
  ];
  const blkTint = new THREE.Color();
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
    if (old) { scene.remove(old); old.children.forEach(m => m.geometry.dispose()); chunkMeshes.delete(ck); }
  }
  function buildChunk(ck) {
    dropChunk(ck);
    const pos = [], nor = [], col = [], gp = [], gn = [];
    const face = (i, k, j, bx, n, cs, out, colour) => {
      const v = cs.map(([x, y, z]) => [i + bx[x ? 3 : 0], k + bx[y ? 4 : 1], j + bx[z ? 5 : 2]]);
      for (const q of [0, 1, 2, 0, 2, 3]) { out[0].push(...v[q]); out[1].push(...n); if (out[2]) out[2].push(colour.r, colour.g, colour.b); }
    };
    blk.forEach((b, key) => {
      const [i, k, j] = key.split(',').map(Number);
      if (Blocks.chunkKey(i, j) !== ck) return;
      const jit = .94 + (((i * 73856093) ^ (k * 19349663) ^ (j * 83492791)) >>> 0) % 100 / 900;
      const { out, glass } = drawBoxes(b, nbOf(i, k, j));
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
    });
    if (!pos.length && !gp.length) return;
    const grp = new THREE.Group(); grp.userData.chunk = ck;
    if (pos.length) { const mesh = new THREE.Mesh(geoOf(pos, nor, col), blockMat); mesh.castShadow = mesh.receiveShadow = true; grp.add(mesh); }
    if (gp.length) { const gl = new THREE.Mesh(geoOf(gp, gn), glassMat); grp.add(gl); if (typeof noInk !== 'undefined') noInk.add(gl); }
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
    const it = heldBlock(), tool = blockTool();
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
      const shape = `${p.s}:${p.r}:${p.u}`;
      if (shape !== ghostShape) {
        ghostShape = shape; ghost.clear();
        const gb = p.s === 'door' ? [...Blocks.boxes(p), ...Blocks.boxes(p).map(b => [b[0], b[1] + 1, b[2], b[3], b[4] + 1, b[5]])] : Blocks.lookBoxes(p);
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
  const clickOK = e => state === 'play' && !panelOpen() && (e.pointerType !== 'mouse' || !mouseLookOn() || pointerLocked());
  stage.addEventListener('pointerdown', e => {
    if (!bOn() || e.pointerType !== 'mouse' || !clickOK(e)) return;
    if (e.button === 2 && heldBlock()) placeIt();
    else if (e.button === 0 && (heldBlock() || blockTool())) hitIt();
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
  window.addEventListener('keydown', e => { if (!e.repeat && e.code === prefs.binds.act && !chatOpen() && useDoor()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  $('btnAct').addEventListener('pointerdown', e => { if (useDoor()) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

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
    ladder(g, fill) {
      fill('#C08A55', () => g.rect(16, 6, 7, 52)); fill('#C08A55', () => g.rect(41, 6, 7, 52));
      for (const y of [14, 26, 38, 50]) fill('#C08A55', () => g.rect(23, y - 3, 18, 5));
    },
  });
  Object.assign(UI.heldModels, {
    door: (g, add) => add(new THREE.BoxGeometry(.14, .3, .03), softShared(DOOR_COL), 0, -.05, .04),
    window: (g, add) => add(new THREE.BoxGeometry(.2, .2, .03), softShared(FRAME_COL), 0, -.05, .04),
    fence: (g, add) => add(new THREE.BoxGeometry(.05, .3, .05), softShared(Blocks.MATS.planks.color), 0, -.05, .04),
    ladder: (g, add) => { add(new THREE.BoxGeometry(.03, .32, .03), softShared(Blocks.MATS.planks.color), -.06, -.05, .04); add(new THREE.BoxGeometry(.03, .32, .03), softShared(Blocks.MATS.planks.color), .06, -.05, .04); },
  });

  if (window.__dbg) __dbg.blockLook = y => { yaw = y; };   // (tests: which way the camera looks)
  if (window.__dbg) __dbg.blocks = () => ({ n: blk.size, meshes: chunkMeshes.size, place: aim.place && { ...aim.place }, why: aim.why, brk: aim.brk && { ...aim.brk }, ghost: ghost.visible, door: doorNear() });
