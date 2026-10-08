  // ================= How the caves look (flag cavelooks) =================
  // 135-caves.js draws each cave as a bare tunnel. Here they're dressed:
  //  - The mouth: the tunnel used to poke out of the ground as a smooth tube. Now a thick shell of
  //    craggy rock hugs it wherever it's above the ground, its front cut back to an arch with a
  //    jutting lip, banded in strata, with boulders heaped round it, rubble in front and moss or
  //    grass on top, so a cave opens out of a rocky outcrop. Every cave (not the Deep) gets one,
  //    in its region's colours.
  //  - The rock inside: strata in the walls, and in a sea cave the tide's marks: wet dark rock and
  //    weed below the high-water line, a pale band of barnacles along it (UI.caveTint, which
  //    135-caves.js asks for each corner of the tunnel).
  //  - The Landing's sea cave, inside: kelp and wrack left by the tide down the dipping way in,
  //    barnacles on the walls; in the chamber, stalactites, tide pools with anemones and
  //    starfish, shells and driftwood, and glow-worms speckling the roof (a faint green-blue light
  //    of their own); pale fungus glowing at the side passage, as it does all along the Deep it
  //    leads to; and at the chamber's far end the Crawler's lair: scored claw marks on the walls
  //    and roof, picked bones, fish skeletons and a torn net. In each rock pool an oyster: with
  //    the pearls flag, E beside one opens it (systems/pearls.js; the pools' spots are the cave's `pools`).
  // A torch also throws its light a little further and warmer underground.
  (() => {
  const on = () => WG.feature('cavelooks');
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const LOOK = {   // per region: the rock, its darker and paler strata, what grows on top
    landing: { rock: 0x978E80, dark: 0x6A6258, pale: 0xB8AE9C, top: 0x7A9A4A },
    stair: { rock: 0x8C8578, dark: 0x625B50, pale: 0xAAA191, top: 0x7E9650 },
    wood: { rock: 0x6F6A5C, dark: 0x4C493F, pale: 0x8C8674, top: 0x4F7A3A },
    teeth: { rock: 0x7E8590, dark: 0x5A616C, pale: 0xA3AAB4, top: 0xE8EEF2 },
  };
  const lookOf = cave => LOOK[cave.region] || LOOK.landing;
  const TIDE = Caves.CAVE.TIDE;
  const _c = new THREE.Color(), _w = new THREE.Color(0x4A4F44), _b = new THREE.Color(0xC9C2AE), _g = new THREE.Color(0x56664A);
  const strata = (x, y, z) => 1 + .09 * Math.sin(y * 4.6 + fbm(x * .05, z * .05) * 3) + .05 * Math.sin(y * 11.3 + x * .3);

  // The tunnel's own corners (135-caves.js asks): strata, and a sea cave's tide marks.
  UI.caveTint = (cave, x, y, z, floor, col) => {
    if (!on() || cave.deep) return;
    if (!floor) col.multiplyScalar(strata(x, y, z));
    if (!cave.sea) return;
    const hi = TIDE.HIGH, n = fbm(x * .7 + 3, z * .7);
    if (y < hi - .05) col.lerp(floor ? _g : _w, floor ? .18 + .2 * n : .45 + .2 * n);   // under the sea twice a day: wet, weedy
    else if (y < hi + .14 && !floor) col.lerp(_b, .45 + .35 * n);                      // the barnacle line
  };

  // ---- the mouth ----
  // Samples along the main way from the mouth, as far as the tunnel is out of the ground.
  function mouthSamples(cave) {
    const chain = caveChains(cave)[0], N = cave.nodes, S = [];
    for (let k = 0; k < chain.length - 1; k++) {
      const A = N[chain[k]], B = N[chain[k + 1]], L = Math.hypot(B.x - A.x, B.z - A.z), n = Math.max(1, Math.round(L / .5));
      for (let q = k === 0 ? 0 : 1; q <= n; q++) {
        const u = q / n, p = { x: A.x + (B.x - A.x) * u, z: A.z + (B.z - A.z) * u, y: A.y + (B.y - A.y) * u, w: A.w + (B.w - A.w) * u, h: A.h + (B.h - A.h) * u, s: A.s + (B.s - A.s) * u, dx: (B.x - A.x) / L, dz: (B.z - A.z) / L };
        S.push(p);
        if (p.y + p.h < heightAt(p.x, p.z) - 1.2 && p.s > 2) return S;   // well under the hill now
      }
    }
    return S;
  }
  // The rock shell over the mouth: one mesh. Each ring follows the tunnel's own section (straight
  // walls, then the arch), pushed outwards by a craggy thickness; the front ring is drawn in to
  // the tunnel's edge and pushed forward a little, so the rock overhangs the way in.
  function mouthShell(cave, look, rng) {
    const S = mouthSamples(cave); if (S.length < 2) return null;
    const ARCH = 21, W = [0, .2, .4, .6, .8, 1], pos = [], col = [], idx = [];
    const rock = new THREE.Color(look.dark), dark = new THREE.Color(look.dark).multiplyScalar(.8), pale = new THREE.Color(look.pale), top = new THREE.Color(look.top);
    // the section, from the right wall's buried foot round to the left's: [u (across, -1..1), y, nx, ny (outwards)]
    const section = p => {
      const out = [[1, p.y - 1.4, 1, 0]];
      for (const f of W) out.push([1, p.y + p.h * Caves.CAVE.WALL * f, 1, 0]);
      for (let k = 1; k < ARCH - 1; k++) { const a = k / (ARCH - 1) * Math.PI, u = Math.cos(a); out.push([u, Caves.roofAt(p.y, p.w, p.h, Math.abs(u) * p.w), Math.cos(a), Math.sin(a)]); }
      for (const f of [...W].reverse()) out.push([-1, p.y + p.h * Caves.CAVE.WALL * f, -1, 0]);
      out.push([-1, p.y - 1.4, -1, 0]);
      return out;
    };
    const ringLen = section(S[0]).length, seed = rng() * 100;
    const shade = (x, y, z, ny, edge) => {
      _c.copy(rock).multiplyScalar(.82 + .36 * fbm(x * .45 + seed, z * .45 + y * .3));
      const band = Math.sin(y * 3.1 + fbm(x * .08, z * .08) * 4);
      if (band > .55) _c.lerp(pale, .35); else if (band < -.6) _c.lerp(dark, .45);
      if (cave.sea && y < TIDE.HIGH + .1) _c.lerp(_w, .55);
      else if (cave.sea && y < TIDE.HIGH + .35) _c.lerp(_b, .4 * (.5 + fbm(x * 3, z * 3)));
      if (ny > .55 && !edge && fbm(x * .3 + 9, z * .3) > .38) _c.lerp(top, .75);   // moss, grass or snow on top
      col.push(_c.r, _c.g, _c.b);
    };
    const push = (p, sec, k, thick, fwd, jag = 0) => {
      const [u, y, nx, ny] = sec[k], rx = -p.dz, rz = p.dx;
      const j = jag * (rng() - .5), side = u * p.w + nx * (thick + j), x = p.x + rx * side + p.dx * (fwd + jag * (rng() - .5) * .6), z = p.z + rz * side + p.dz * (fwd + jag * (rng() - .5) * .6);
      pos.push(x, y + ny * (thick + j), z);
      shade(x, y + ny * (thick + j), z, ny, thick < .2);
    };
    // the outer surface
    const thickAt = (p, k, i) => {
      const a = k / (ringLen - 1), crown = Math.sin(a * Math.PI);
      return 1.0 + crown * .6 + .9 * fbm(p.s * .9 + seed, a * 9.5) + .45 * fbm(p.s * 2.3 + seed * 2, a * 21) + .25 * Math.min(1, p.s / 3) + (i === 0 ? -.25 : 0);
    };
    S.forEach((p, i) => { const sec = section(p); for (let k = 0; k < ringLen; k++) push(p, sec, k, thickAt(p, k, i), i === 0 ? -.35 : 0, k === 0 || k === ringLen - 1 ? 0 : .32); });
    for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < ringLen - 1; k++) {
      const a = i * ringLen + k, b = a + 1, c = a + ringLen, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    // the face round the opening: from the tunnel's edge (drawn in a touch, so no crack shows) out to the shell's front ring
    const base = pos.length / 3, p0 = S[0], sec0 = section(p0);
    for (let k = 0; k < ringLen; k++) push(p0, sec0, k, -.06, -.12);
    for (let k = 0; k < ringLen - 1; k++) { const a = base + k, b = a + 1, c = k, d = k + 1; idx.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, soft(0xffffff, { vertexColors: true, side: THREE.DoubleSide, flatShading: true }));
    mesh.castShadow = mesh.receiveShadow = true;
    return { mesh, S, thick: 1.3 };
  }
  // Boulders heaped round the shell, rubble in front, and (a sea cave) weed, barnacles, a tide pool.
  function mouthDressing(cave, look, sh, rng, g, blockers) {
    const { S } = sh, p0 = S[0], last = S[S.length - 1];
    const { rock: rk, taperTube } = BK;
    const rockM = [softShared(look.rock), softShared(look.dark), softShared(look.pale)], topM = softShared(look.top);
    const at = (p, side, fwd = 0) => ({ x: p.x - p.dz * side + p.dx * fwd, z: p.z + p.dx * side + p.dz * fwd });
    const sAt = s => S.reduce((b, q) => (Math.abs(q.s - s) < Math.abs(b.s - s) ? q : b), S[0]);
    // big boulders against the shell's flanks, half buried, and a few on its crown
    for (const side of [-1, 1]) for (let j = 0; j < 3; j++) {
      const p = sAt(.2 + j * Math.min(1.6, last.s / 3)), sc = 1.5 + rng() * .8 - j * .2, q = at(p, side * (p.w + 1.15 + sc * .25), j === 0 ? -.4 : 0);
      rk(g, V(q.x, groundAt(q.x, q.z) + sc * .12, q.z), sc, rockM[(j + (side > 0)) % 3], 200 + j * 7 + (side > 0 ? 3 : 0));
      if (j < 2) blockers.push({ x: q.x, z: q.z, r: .55 * sc });
    }
    // a heap of big boulders over the shell, so the mouth opens out of a pile of rock: each sits
    // on the shell's outside, pushed out along it, never into the tunnel (the shell is at least a
    // metre thick, and they're sized to it); a lintel stone juts over the arch
    const onShell = (p, a, out, fwd = 0) => {
      const u = Math.cos(a), side = u * p.w, y = Caves.roofAt(p.y, p.w, p.h, Math.abs(side)), q = at(p, side + Math.cos(a) * out, fwd);
      return V(q.x, y + Math.sin(a) * out, q.z);
    };
    const reach = Math.min(3.4, last.s);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) {
      const a = .12 + k * (Math.PI - .24) / 6 + (rng() - .5) * .18, crown = Math.sin(a), p = sAt(.2 + r * reach / 2.4 + (rng() - .5) * .4);
      const sc = (crown > .8 ? 2.1 : 1.6) + rng() * .5, at2 = onShell(p, a, 1.25 + .1 * rng(), r === 0 ? -.15 : 0);
      if (at2.y < groundAt(at2.x, at2.z) - sc * .3) continue;   // (buried: no need)
      const b = rk(g, at2, sc, rockM[(r * 7 + k) % 3], 230 + r * 7 + k);
      b.scale.multiplyScalar(crown > .8 ? 1 : .95); if (crown > .8) b.scale.y *= .75;
      if (crown > .9 && rng() < .7) for (let t = 0; t < 5; t++) {   // tufts on top
        const blade = new THREE.Mesh(new THREE.ConeGeometry(.07, .35 + rng() * .25, 4), topM);
        blade.position.set(at2.x + (rng() - .5) * sc * .6, at2.y + sc * .3, at2.z + (rng() - .5) * sc * .6); blade.rotation.set((rng() - .5) * .5, 0, (rng() - .5) * .5); g.add(blade);
      }
    }
    { const L = onShell(p0, Math.PI / 2, 1.35, -.55), b = rk(g, L, 2.5, rockM[2], 299); b.scale.y *= .6; b.rotation.set(.05, Math.atan2(p0.dx, p0.dz) + Math.PI / 2, .08); }
    // a sandy threshold over the ragged edge where the ground is cut away at the mouth
    { const pts = [], ix = [], tm = soft(cave.sea ? 0x8C8268 : look.dark, { side: THREE.DoubleSide }), R = 12, C = 9, hitAt = f => (f > 0 ? sAt(f) : null);   // (in front of the mouth: straight out from it; inside: along the tunnel)
      for (let i = 0; i <= R; i++) for (let k = 0; k <= C; k++) {
        const fwd = -1.6 + 4.6 * i / R, u = (k / C - .5) * 2, ins = hitAt(fwd), q = at(ins || p0, u * (ins ? ins.w * .99 : p0.w + .9), ins ? 0 : fwd), hit = Caves.caveHit(cave, q.x, q.z);
        const y = (ins || (hit && hit.d < hit.w + .05) ? (hit ? hit.floor : ins.y) : groundAt(q.x, q.z)) + .035 + (!ins && Math.abs(u) > .95 ? -.04 : 0);
        pts.push(q.x, y, q.z);
      }
      for (let i = 0; i < R; i++) for (let k = 0; k < C; k++) { const a = i * (C + 1) + k, b = a + 1, c = a + C + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
      const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); tg.setIndex(ix); tg.computeVertexNormals();
      g.add(new THREE.Mesh(tg, tm)); }
    // rubble scattered in front, clear of the way in
    for (let j = 0; j < 9; j++) {
      const side = (rng() < .5 ? -1 : 1) * (p0.w * .75 + .5 + rng() * 2.2), q = at(p0, side, -.8 - rng() * 3.5), sc = .25 + rng() * .45;
      rk(g, V(q.x, groundAt(q.x, q.z) + sc * .1, q.z), sc, rockM[j % 3], 260 + j);
    }
    // the shell itself is solid from outside (the way in stays open)
    for (const p of S.filter((q, i) => i % 3 === 0 && q.y + q.h > heightAt(q.x, q.z) - .2)) for (const side of [-1, 1]) {
      const q = at(p, side * (p.w + .75)); blockers.push({ x: q.x, z: q.z, r: .65 });
    }
    if (!cave.sea) return;
    const kelpM = [softShared(0x3F5A33), softShared(0x55703E), softShared(0x2F4A2C)], barnM = softShared(0xCFC7B0), wetM = softShared(0x4A4F44);
    // kelp and wrack hanging off the lip of the arch (left by the high tide)
    for (let j = 0; j < 16; j++) {
      const u = -.85 + 1.7 * j / 15 + (rng() - .5) * .06, side = u * p0.w, top = Caves.roofAt(p0.y, p0.w, p0.h, Math.abs(side)) + .05, len = .35 + rng() * .7;
      const a = at(p0, side, -.42), b = at(p0, side * 1.02, -.5);
      taperTube(g, [V(a.x, top + .02, a.z), V(b.x, top - len * .55, b.z), V(b.x, top - len, b.z)], .045, .02, kelpM[j % 3]);
    }
    // barnacles crusting the foot of the rock at the waterline
    for (let j = 0; j < 40; j++) {
      const side = (rng() < .5 ? -1 : 1), p = sAt(rng() * Math.min(2.5, last.s)), q = at(p, side * (p.w + .95 + rng() * .5), p === p0 ? -.3 : 0);
      const m = new THREE.Mesh(new THREE.ConeGeometry(.05 + rng() * .04, .07, 6), barnM); m.position.set(q.x, groundAt(q.x, q.z) + .1 + rng() * .5, q.z); m.rotation.set((rng() - .5), 0, (rng() - .5)); g.add(m);
    }
    // a rock pool off to one side of the mouth, with a starfish in it, and a driftwood log
    const side = (p0.w + 2.8) * (rng() < .5 ? -1 : 1), pc = at(p0, side, -2.4), py = groundAt(pc.x, pc.z);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(.75, 18), soft(0x6F98A4, { transparent: true, opacity: .85 })); pool.rotation.x = -Math.PI / 2; pool.position.set(pc.x, py + .05, pc.z); g.add(pool);
    for (let j = 0; j < 11; j++) { const a = j / 11 * Math.PI * 2; rk(g, V(pc.x + Math.cos(a) * .82, py + .05, pc.z + Math.sin(a) * .82), .32 + rng() * .14, j % 2 ? wetM : rockM[1], 300 + j); }
    starfish(g, V(pc.x + .2, py + .07, pc.z - .1), .16, 0xD9763A, rng);
    const lg = at(p0, -side * .9, -3.2), log = new THREE.Mesh(new THREE.CylinderGeometry(.13, .16, 2.1, 8), softShared(0x8A7A66));
    log.position.set(lg.x, groundAt(lg.x, lg.z) + .12, lg.z); log.rotation.set(0, Math.atan2(p0.dx, p0.dz) + .9, Math.PI / 2, 'YXZ'); g.add(log);
  }
  function starfish(g, at, r, colr, rng) {
    const m = softShared(colr), q = new THREE.Group(); q.position.copy(at); q.rotation.y = rng() * 6.28; g.add(q);
    for (let k = 0; k < 5; k++) { const arm = new THREE.Mesh(new THREE.ConeGeometry(r * .28, r, 4), m); const a = k / 5 * Math.PI * 2; arm.position.set(Math.cos(a) * r * .45, 0, Math.sin(a) * r * .45); arm.rotation.set(0, -a, -Math.PI / 2, 'YXZ'); arm.scale.set(1, 1, .45); q.add(arm); }
    const c = new THREE.Mesh(new THREE.SphereGeometry(r * .22, 6, 4), m); c.scale.y = .5; q.add(c);
  }

  // ---- inside the sea cave ----
  // A spot on the floor or under the roof at (s along a chain, side as a share of the half width).
  function insideAt(cave, chain, s, u) {
    const N = cave.nodes;
    for (let k = 0; k < chain.length - 1; k++) {
      const A = N[chain[k]], B = N[chain[k + 1]];
      if (s < Math.min(A.s, B.s) || s > Math.max(A.s, B.s)) continue;
      const t = (s - A.s) / ((B.s - A.s) || 1), L = Math.hypot(B.x - A.x, B.z - A.z) || 1, dx = (B.x - A.x) / L, dz = (B.z - A.z) / L, w = A.w + (B.w - A.w) * t;
      const x = A.x + (B.x - A.x) * t - dz * u * w, z = A.z + (B.z - A.z) * t + dx * u * w, hit = Caves.caveHit(cave, x, z);
      return hit ? { x, z, floor: hit.floor, roof: hit.roof, w, dx, dz, s } : null;
    }
    return null;
  }
  const glowMs = [0x9FE8E0, 0xB8F0D0, 0x8FD0F0].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .9 }));
  const fungusMs = [0xB8E8C8, 0x9FD0E8, 0xE6F2C8].map(c => new THREE.MeshBasicMaterial({ color: c }));
  function seaInside(cave, rng, g, glow, oysters) {
    const { taperTube, rock: rk } = BK, chains = caveChains(cave), main = chains[0], branch = chains[1];
    const N = cave.nodes, end = N[main[main.length - 1]].s;
    const chamberFrom = (N.find(n => n.w >= 3) || { s: end - 12 }).s - 1;
    const rockM = [softShared(0x6E675E), softShared(0x585249), softShared(0x8A8275)], kelpM = [softShared(0x3F5A33), softShared(0x55703E), softShared(0x2F4A2C), softShared(0x6B5A2E)];
    const barnM = softShared(0xCFC7B0), boneM = softShared(0xD8D0BC), boneDk = softShared(0xB0A690), scratchM = softShared(0x2A2622), shellMs = [0xE8DCC0, 0xD9A88A, 0xC9C2D8, 0xF0E6D0].map(c => softShared(c));
    // kelp and wrack lying down the dipping way in (where the tide fills it), and barnacles on its walls
    for (let j = 0; j < 46; j++) {
      const q = insideAt(cave, main, 5 + rng() * (chamberFrom - 4), (rng() - .5) * 1.5); if (!q) continue;
      const len = .5 + rng() * .9, a = rng() * 6.28, b = V(q.x + Math.cos(a) * len, q.floor + .03, q.z + Math.sin(a) * len);
      taperTube(g, [V(q.x, q.floor + .03, q.z), V((q.x + b.x) / 2 + (rng() - .5) * .3, q.floor + .05, (q.z + b.z) / 2 + (rng() - .5) * .3), b], .05, .025, kelpM[j % 4]);
    }
    for (let j = 0; j < 90; j++) {
      const q = insideAt(cave, main, 3 + rng() * (end - 4), (rng() < .5 ? -1 : 1) * .97); if (!q || q.floor > TIDE.HIGH + .2) continue;
      const m = new THREE.Mesh(new THREE.ConeGeometry(.045 + rng() * .035, .06, 6), barnM); m.position.set(q.x, Math.min(TIDE.HIGH + .1, q.floor + .15 + rng() * 1.6), q.z); m.rotation.set(Math.PI / 2 * (rng() - .5), 0, Math.PI / 2 * (rng() - .5)); g.add(m);
    }
    // stalactites from the chamber's roof (high enough to walk under), a few stalagmites by the walls
    const span = end - chamberFrom;   // (the chambers and what joins them: the dressing is spread by length)
    for (let j = 0; j < Math.round(span * 1.3); j++) {
      const q = insideAt(cave, main, chamberFrom + rng() * (end - chamberFrom), (rng() - .5) * 1.7); if (!q) continue;
      const room = q.roof - q.floor, len = Math.min(.25 + rng() * 1.1, room - 2.1); if (len < .2) continue;
      const c = new THREE.Mesh(new THREE.ConeGeometry(.06 + len * .14, len, 6), rockM[j % 3]); c.rotation.x = Math.PI; c.position.set(q.x, q.roof - len / 2 + .05, q.z); g.add(c);
    }
    for (let j = 0; j < Math.round(span * .45); j++) {
      const q = insideAt(cave, main, chamberFrom + rng() * (end - chamberFrom), (rng() < .5 ? -1 : 1) * (.8 + rng() * .15)); if (!q) continue;
      const len = .3 + rng() * .8, c = new THREE.Mesh(new THREE.ConeGeometry(.08 + len * .18, len, 6), rockM[(j + 1) % 3]); c.position.set(q.x, q.floor + len / 2 - .03, q.z); g.add(c);
    }
    // tide pools in the chamber floor, with anemones, starfish and shells
    const poolM = soft(0x5E8A98, { transparent: true, opacity: .8 }), anemM = [0xC9473F, 0xE0884A, 0x9A6AD0].map(c => softShared(c));
    // (where the cave's description puts them, `pools`, so the server knows where the oysters are: pearls)
    const spots = cave.pools && cave.pools.length ? cave.pools : [0, 1, 2, 3].map(j => [chamberFrom + 2 + j * (end - chamberFrom - 5) / 3, (j % 2 ? 1 : -1) * .55]);
    spots.forEach(([ps, pu], j) => {
      const sp = Caves.spotAt(cave, ps, pu), hit = sp && Caves.caveHit(cave, sp.x, sp.z); if (!hit) return;
      const q = { x: sp.x, z: sp.z, floor: hit.floor };
      const r = .6, pool = new THREE.Mesh(new THREE.CircleGeometry(r, 16), poolM); pool.rotation.x = -Math.PI / 2; pool.position.set(q.x, q.floor + .03, q.z); g.add(pool);
      for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; rk(g, V(q.x + Math.cos(a) * (r + .08), q.floor + .02, q.z + Math.sin(a) * (r + .08)), .2 + rng() * .12, rockM[k % 3], 400 + j * 10 + k); }
      for (let k = 0; k < 3; k++) {   // anemones: a stalk and a crown of fingers
        const a = rng() * 6.28, rr = rng() * r * .6, x = q.x + Math.cos(a) * rr, z = q.z + Math.sin(a) * rr, m = anemM[(j + k) % 3];
        const st = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, .1, 7), m); st.position.set(x, q.floor + .07, z); g.add(st);
        for (let f = 0; f < 7; f++) { const b = f / 7 * Math.PI * 2, fi = new THREE.Mesh(new THREE.ConeGeometry(.012, .09, 3), m); fi.position.set(x + Math.cos(b) * .04, q.floor + .15, z + Math.sin(b) * .04); fi.rotation.set(Math.sin(b) * .5, 0, -Math.cos(b) * .5); g.add(fi); }
      }
      starfish(g, V(q.x + (rng() - .5) * r, q.floor + .05, q.z + (rng() - .5) * r), .13 + rng() * .05, [0xD9763A, 0xC9473F, 0xE0B04A][j % 3], rng);
      if (oysters) oysters.list.push(oyster(oysters.g, q, rng(), j));
    });
    for (let j = 0; j < Math.round(span * .7); j++) {
      const q = insideAt(cave, main, chamberFrom + rng() * (end - chamberFrom), (rng() - .5) * 1.6); if (!q) continue;
      const m = new THREE.Mesh(new THREE.SphereGeometry(.06 + rng() * .04, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), shellMs[j % 4]); m.position.set(q.x, q.floor + .01, q.z); m.scale.set(1, .6, 1.2); m.rotation.y = rng() * 6; g.add(m);
    }
    for (let j = 0; j < 2; j++) {   // driftwood the tide carried in
      const q = insideAt(cave, main, chamberFrom + 1.5 + j * 4, j ? .6 : -.65); if (!q) continue;
      const log = new THREE.Mesh(new THREE.CylinderGeometry(.11, .14, 1.6 + rng(), 8), softShared(0x8A7A66)); log.position.set(q.x, q.floor + .12, q.z); log.rotation.set(0, rng() * 3, Math.PI / 2, 'YXZ'); g.add(log);
    }
    // glow-worms speckling the roof of the chamber and the side passage (kept apart: they glow)
    const dot = new THREE.SphereGeometry(.028, 5, 3);
    const roofDots = (chain, from, to, n, spread) => {
      for (let j = 0; j < n; j++) {
        const q = insideAt(cave, chain, from + rng() * (to - from), (rng() - .5) * spread); if (!q) continue;
        const m = new THREE.Mesh(dot, glowMs[j % 3]); m.position.set(q.x, q.roof - .06 - rng() * .05, q.z); glow.add(m);
        if (j % 9 === 0) { const th = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .25 + rng() * .3, 3), glowMs[1]); th.position.set(q.x, q.roof - .2, q.z); glow.add(th); }   // (a few hang a thread)
      }
    };
    roofDots(main, chamberFrom, end, Math.round(span * 15), 1.8);
    if (branch) roofDots(branch, N[branch[0]].s, N[branch[branch.length - 1]].s, 150, 1.6);
    // pale fungus at the side passage (the way to the Deep), as along the Deep itself
    if (branch) {
      const bs = N[branch[0]].s, be = N[branch[branch.length - 1]].s, stem = new THREE.CylinderGeometry(.04, .06, 1, 5), cap = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
      for (let t = 0; t < 7; t++) {
        const q = insideAt(cave, branch, bs + 1 + t * (be - bs - 1.5) / 6, (t % 2 ? 1 : -1) * .78); if (!q) continue;
        for (let k = 0; k < 3 + ((rng() * 4) | 0); k++) {
          const s = .1 + rng() * .16, m = fungusMs[(rng() * 3) | 0], x = q.x + (rng() - .5) * .5, z = q.z + (rng() - .5) * .5;
          const st = new THREE.Mesh(stem, m); st.scale.set(1, s * 1.6, 1); st.position.set(x, q.floor + s * .8, z); glow.add(st);
          const c = new THREE.Mesh(cap, m); c.scale.set(s, s * .6, s); c.position.set(x, q.floor + s * 1.6, z); glow.add(c);
        }
      }
    }
    // the Crawler's lair, at the far end of the chamber: claw marks scored into the walls and
    // roof, picked bones, fish skeletons and a torn net
    for (let j = 0; j < 9; j++) {
      const roofMark = j % 3 === 0, q = insideAt(cave, main, end - 1 - rng() * 7, roofMark ? (rng() - .5) * .8 : (j % 2 ? 1 : -1) * .985); if (!q) continue;
      const y = roofMark ? q.roof - .03 : q.floor + 1.2 + rng() * 1.6, yaw = Math.atan2(q.dx, q.dz);
      for (let k = 0; k < 3; k++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(.025, roofMark ? .02 : .9, roofMark ? .9 : .035), scratchM);
        const off = (k - 1) * .12;
        m.position.set(q.x + q.dx * off, y, q.z + q.dz * off); m.rotation.set(roofMark ? 0 : .35, yaw + (roofMark ? .6 : Math.PI / 2), 0, 'YXZ'); g.add(m);
      }
    }
    for (let j = 0; j < 22; j++) {   // bones
      const q = insideAt(cave, main, end - .6 - rng() * 3.5, (rng() - .5) * 1.1); if (!q) continue;
      const len = .2 + rng() * .35, b = new THREE.Mesh(new THREE.CylinderGeometry(.025, .03, len, 5), j % 3 ? boneM : boneDk); b.position.set(q.x, q.floor + .04 + (j % 4) * .03, q.z); b.rotation.set(Math.PI / 2, rng() * 6, 0, 'YXZ'); g.add(b);
      for (const e of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(.04, 5, 4), boneM); k.position.set(q.x + Math.sin(b.rotation.y) * e * len / 2, q.floor + .05 + (j % 4) * .03, q.z + Math.cos(b.rotation.y) * e * len / 2); g.add(k); }
    }
    for (let j = 0; j < 3; j++) {   // fish skeletons: a spine and ribs
      const q = insideAt(cave, main, end - 1.5 - j * 1.4, (j - 1) * .45); if (!q) continue;
      const yaw = rng() * 6, sk = new THREE.Group(); sk.position.set(q.x, q.floor + .03, q.z); sk.rotation.y = yaw; g.add(sk);
      const spine = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .5, 4), boneM); spine.rotation.z = Math.PI / 2; sk.add(spine);
      for (let k = 0; k < 6; k++) for (const e of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .12 - k * .012, 3), boneM); r.position.set(-.15 + k * .06, 0, e * .05); r.rotation.x = e * 1.2; sk.add(r); }
      const head = new THREE.Mesh(new THREE.ConeGeometry(.05, .12, 4), boneDk); head.position.set(.3, 0, 0); head.rotation.z = -Math.PI / 2; sk.add(head);
    }
    { const q = insideAt(cave, main, end - 2.6, .55); if (q) {   // a torn net, dragged in from somewhere
      const ropeM = softShared(0x9B815D), yaw = Math.atan2(q.dx, q.dz);
      for (let k = 0; k < 6; k++) for (const across of [0, 1]) {
        const o = (k - 2.5) * .16, a = across ? V(-.5, 0, o) : V(o, 0, -.5), b = across ? V(.5 - (k % 3) * .15, 0, o) : V(o, 0, .5 - (k % 2) * .2);
        const tr = v => { const c = Math.cos(yaw), s = Math.sin(yaw); return V(q.x + v.x * c + v.z * s, q.floor + .03 + .03 * Math.sin(v.x * 7 + v.z * 5), q.z - v.x * s + v.z * c); };
        taperTube(g, [tr(a), tr(a.clone().lerp(b, .5)), tr(b)], .008, .008, ropeM);
      }
    } }
    // the glow-worms' own faint light in the chamber
    // the grotto (a second wide chamber further in, if there is one): a still lake across most of
    // its floor, rimmed with stones, and columns where a stalactite has grown down to meet the floor
    const wide = N.filter((n, i) => i < main.length && n.w >= 4.5), grotto = wide.filter(n => n.s > chamberFrom + 20);
    if (grotto.length) {
      const g0 = grotto[0].s, g1 = grotto[grotto.length - 1].s, lake = insideAt(cave, main, (g0 + g1) / 2 - 1, -.2);
      if (lake) {
        const R = Math.min(3.2, lake.w * .5), m = new THREE.Mesh(new THREE.CircleGeometry(1, 28), soft(0x3E6A78, { transparent: true, opacity: .86 }));
        m.rotation.x = -Math.PI / 2; m.scale.set(R, R * 1.5, 1); m.rotation.z = Math.atan2(-lake.dx, -lake.dz); m.position.set(lake.x, lake.floor + .04, lake.z); g.add(m);
        for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2, c = Math.cos(a) * R + .15, sN = Math.sin(a) * R * 1.5 + .15 * Math.sign(Math.sin(a));
          const x = lake.x + (-lake.dz) * c + lake.dx * sN, z = lake.z + lake.dx * c + lake.dz * sN; rk(g, V(x, lake.floor + .03, z), .25 + rng() * .2, rockM[k % 3], 500 + k); }
      }
      for (const [s, u] of [[g0 + 1.5, .72], [g1 - 1.5, -.7]]) {
        const q = insideAt(cave, main, s, u); if (!q) continue;
        const h = q.roof - q.floor, col = new THREE.Mesh(new THREE.CylinderGeometry(.22, .42, h + .1, 9, 4), rockM[1]); col.position.set(q.x, q.floor + h / 2, q.z); g.add(col);
        for (const [y, r] of [[q.floor + .2, .55], [q.roof - .25, .45]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r * .5, r, .5, 9), rockM[2]); b.position.set(q.x, y, q.z); if (y > q.floor + 1) b.rotation.x = Math.PI; g.add(b); }
      }
    }
    // the glow-worms' own faint light: one over each wide chamber (the nearest one lights)
    return wide.filter((n, i, a) => !i || n.s - a[i - 1].s > 8).map(n => { const q = insideAt(cave, main, n.s, 0); return q ? { x: q.x, y: q.roof - .6, z: q.z } : null; }).filter(Boolean);
  }

  // An oyster in a rock pool: its rough lower shell, the upper one hinged open, and the pearl in it
  // (shown while there's one to take: pearls).
  const oysterM = softShared(0x8C8478), oysterIn = softShared(0xD8D2C8), pearlM = soft(0xF4EEE4, { emissive: 0x5A5650 });
  function oyster(g, q, k, pool) {
    const o = new THREE.Group(); o.position.set(q.x + .12, q.floor + .05, q.z - .08); o.rotation.y = k * 6.28; o.scale.setScalar(1.45); g.add(o);
    const low = new THREE.Mesh(new THREE.SphereGeometry(.17, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), oysterM); low.scale.set(1, .45, .8); o.add(low);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(.15, 12), oysterIn); inner.rotation.x = -Math.PI / 2; inner.scale.set(1, .78, 1); inner.position.y = .005; o.add(inner);
    const lid = new THREE.Group(); lid.position.set(-.16, .01, 0); lid.rotation.z = -.9; o.add(lid);
    const top = new THREE.Mesh(new THREE.SphereGeometry(.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), oysterM); top.scale.set(1, .35, .8); top.position.x = .16; lid.add(top);
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), pearlM); pearl.position.set(.02, .045, 0); o.add(pearl);
    return { o, lid, pearl, pool, x: q.x, z: q.z };
  }

  // ---- building and showing them ----
  let looks = [];   // { cave, shell, inside, glow, blockers, light }
  const fill = new THREE.PointLight(0x7FD8D0, 0, 15, 1.6); scene.add(fill);
  function clear() {
    for (const L of looks) for (const o of [L.shell, L.inside, L.glow, L.oysters && L.oysters.g]) if (o) { scene.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
    UI.blockers = UI.blockers.filter(b => b.type !== 'cavelook');
    looks = [];
  }
  function build() {
    clear();
    if (!on() || typeof BK === 'undefined') return;
    for (const cave of caveList) {
      if (cave.deep) continue;
      const rng = mulberry32(Array.from(cave.id).reduce((a, ch) => a * 31 + ch.charCodeAt(0) | 0, 7)), look = lookOf(cave), blockers = [];
      const shell = new THREE.Group(), sh = mouthShell(cave, look, rng);
      if (sh) { shell.add(sh.mesh); mouthDressing(cave, look, sh, rng, shell, blockers); }
      shell.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      bake(shell, sh ? [sh.mesh] : []); scene.add(shell);
      let inside = null, glow = null, light = null, oysters = null;
      if (cave.sea) {
        inside = new THREE.Group(); glow = new THREE.Group(); oysters = { g: new THREE.Group(), list: [] };
        light = seaInside(cave, rng, inside, glow, oysters);
        oysters.g.traverse(o => { if (o.isMesh) o.receiveShadow = true; }); scene.add(oysters.g);
        inside.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
        bake(inside); scene.add(inside);
        glow.traverse(o => { if (o.isMesh) noInk.add(o); }); scene.add(glow);
      }
      for (const b of blockers) UI.blockers.push({ type: 'cavelook', state: {}, x: b.x, z: b.z, r: b.r });
      looks.push({ cave, shell, inside, glow, light, oysters, cx: (cave.bbox[0] + cave.bbox[2]) / 2, cz: (cave.bbox[1] + cave.bbox[3]) / 2 });
    }
  }
  UI.net.on('welcome', () => build());   // (after 135-caves.js has the cave list)
  UI.onFrame(dt => {
    if (!looks.length) { fill.intensity = 0; return; }
    const now = performance.now() / 1000;
    let lit = null;
    for (const L of looks) {
      const near = Math.hypot(L.cx - camera.position.x, L.cz - camera.position.z) < 90;
      if (L.inside) L.inside.visible = near;
      if (L.glow) L.glow.visible = near;
      if (L.oysters) { L.oysters.g.visible = near; for (const y of L.oysters.list) { const full = pearlsOn() && !pearlTaken(L.cave.id, y.pool); y.pearl.visible = full; y.lid.rotation.z += ((full ? -.9 : -.35) - y.lid.rotation.z) * Math.min(1, dt * 4); } }
      if (L.light && L.light.length && myCave === L.cave) lit = L.light.reduce((a, b) => (Math.hypot(b.x - px, b.z - pz) < Math.hypot(a.x - px, a.z - pz) ? b : a));
    }
    glowMs.forEach((m, i) => { m.opacity = .6 + .35 * Math.sin(now * (.7 + i * .23) + i * 2.1); });   // (the glow-worms breathe)
    if (lit) { fill.position.set(lit.x, lit.y, lit.z); fill.intensity = .55 + .08 * Math.sin(now * .8); } else fill.intensity = 0;
  });
  // ---- pearls (flag pearls): E beside an oyster with a pearl in it opens it (systems/pearls.js) ----
  const pearlsOn = () => WG.feature('pearls') && WG.feature('caves');
  let pearlsGone = [];   // [cave id, pool] opened today
  const pearlTaken = (cave, pool) => pearlsGone.some(([c, i]) => c === cave && i === pool);
  UI.net.on('welcome', m => { pearlsGone = m.pearls || []; });
  UI.net.on('pearls', m => { pearlsGone = m.taken || []; });
  function oysterNear() {
    if (!pearlsOn() || !myCave || state !== 'play') return null;
    const L = looks.find(q => q.cave === myCave && q.oysters); if (!L) return null;
    let best = null, bd = RULES.PEARLS.REACH;
    for (const y of L.oysters.list) { const d = Math.hypot(y.x - px, y.z - pz); if (d < bd) { bd = d; best = y; } }
    return best && { cave: myCave.id, pool: best.pool, full: !pearlTaken(myCave.id, best.pool) };
  }
  UI.acts.unshift(() => { const o = oysterNear(); if (!o) return false; net.send({ t: 'pearl', cave: o.cave, pool: o.pool }); return true; });
  const pearlTag = document.createElement('div');
  pearlTag.className = 'revivetag hidden'; document.body.appendChild(pearlTag);
  UI.onFrame(() => {
    const o = !panelOpen() ? oysterNear() : null;
    pearlTag.classList.toggle('hidden', !o);
    if (o) pearlTag.textContent = o.full ? `Press ${keyLabel(prefs.binds.act)} to open the oyster` : 'An empty oyster. It grows another pearl by tomorrow.';
  });
  UI.caveLooks = () => looks.map(L => ({ id: L.cave.id, shell: !!(L.shell && L.shell.children.length), inside: L.inside ? L.inside.children.length : 0, glow: L.glow ? L.glow.children.length : 0 }));   // (for tests)
  })();
