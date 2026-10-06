  // ================= World objects, remade (flag world2) =================
  // Everything on the island you press E on, as in the "Unknown Island World Objects" studies, in
  // the toon-and-ink look of the items (114-item-looks.js, whose shape helpers this shares).
  // Each part that draws a thing asks UI.world2 first and keeps its old shapes when the flag is
  // off: bushes, rocks, ores and soft soil (100), fires and the boiling bucket (140), the
  // checkpoint pennant (145), lanterns (150), carving stones (180), the board and dropped sacks
  // (190), planted torches (138), tide finds (160), rafts and zip lines (394), boss echoes (396),
  // springs (040, swapped here on welcome); the regions' things are wrapped below (UI.things).
  // The pieces that change with use (berries, picked herbs, bricks taken...) stay in the same
  // `parts` the old models had, so the state code is untouched. Everything else is merged into
  // one mesh per material (bake, 100), so the extra detail costs no draw calls.
  (() => {
  const { V3, PI, rng, M, F, B, P, R, S, cyl, ball, torus, along, tubeGeo, stick, slab, rockGeo, lump, roundBox, wrap, leafShape, C, fish, bucket } = UI.looks;
  const on = () => WG.feature('world2');
  const VC = (o = {}) => M(0xffffff, Object.assign({ vertexColors: true }, o)), VCF = (o = {}) => F(0xffffff, Object.assign({ vertexColors: true }, o));
  const ss = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
  const seeder = r => () => (r() * 1e6) | 0;
  // Far-off copies (103-prop-batches.js) are grown with `low` set: the same shapes from the same
  // seeds, in fewer facets, and without the leaves too small to see from there.
  let low = false;
  // a faceted rock lit from above: faces turned up get the light colour
  function rockC(r, detail, seed, amt, st, top, side) {
    const geo = rockGeo(r, low ? 0 : detail, seed, amt, st), n = geo.attributes.normal, cols = [], ct = new THREE.Color(top), cs = new THREE.Color(side), c = new THREE.Color();
    for (let i = 0; i < n.count; i++) { c.copy(cs).lerp(ct, ss(n.getY(i), .1, .8)); cols.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); return geo;
  }
  // a soft lumpy crown, dark underneath and sunlit on top (bushes, moss, mounds, snow)
  function crown(r, seed, top, bot, st = [1, 1, 1], amt = .14, w = low ? 7 : 14, h = low ? 5 : 10) {
    const geo = lump(r, seed, amt, st, w, h), p = geo.attributes.position, cols = [], ct = new THREE.Color(top), cb = new THREE.Color(bot), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { c.copy(cb).lerp(ct, ss(p.getY(i) / (r * st[1]), -.6, .75)); cols.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); return geo;
  }
  function log(g, a, b, r, bark = F(C.bark), end = M(C.woodEnd)) {
    P(g, tubeGeo([a, b], r, r * .95, 2, 8), bark);
    const p0 = new V3(...a), p1 = new V3(...b), d = p1.clone().sub(p0).normalize();
    for (const [p, nrm] of [[p0, d.clone().negate()], [p1, d]]) { const c = P(g, new THREE.CircleGeometry(r, 8), end, p.x, p.y, p.z); c.quaternion.setFromUnitVectors(new V3(0, 0, 1), nrm); }
  }
  function stones(g, n, R0, seed, sz = .14, top = 0xb8b0a2, side = 0x857e73) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + r() * .25, s = sz * (.8 + r() * .45); P(g, rockC(s, 0, seed + i, .25, [1.2, .65, 1], top, side), VCF(), Math.cos(a) * R0, s * .3, Math.sin(a) * R0).rotation.y = r() * 6; }
  }
  const caster = new THREE.Raycaster();
  function onFace(mesh, x, y) {
    caster.set(new V3(x, y, 3), new V3(0, 0, -1));
    const h = caster.intersectObject(mesh, false)[0];
    return h ? { p: h.point, n: h.face.normal.clone().transformDirection(mesh.matrixWorld) } : null;
  }
  const leaf = (len, w) => slab(leafShape(len, w), .003, 0, 6);
  const done = (g, keep) => bake(g, keep);   // merge what doesn't change on its own

  // Animated bits (a flag in the wind, swaying vines, a fish under the ice, a boss echo): run
  // while the thing is in the scene and near the camera.
  const live = new Set(), wp = new V3();
  const animate = (obj, fn) => { obj.userData.animated = true; live.add({ obj, fn }); };   // (marked: never frozen, 010-renderer.js freezeParts)
  UI.onFrame(() => {
    if (!live.size) return;
    const t = performance.now() / 1000;
    for (const a of live) {
      let p = a.obj; while (p.parent) p = p.parent;
      if (p !== scene) { if (a.seen) live.delete(a); continue; }
      a.seen = true;
      a.obj.getWorldPosition(wp);
      if (wp.distanceToSquared(camera.position) < 3600) { try { a.fn(t); } catch (e) { live.delete(a); console.error('[world2 anim]', e); } }
    }
  });

  // ---------- gathering: bushes, rocks, ores, soft soil (100-plants-and-rocks.js) ----------
  function bush(r, o) {
    if (!on()) return null;
    const blue = o.species === 'blueberry', sd = seeder(r), g = new THREE.Group(), berries = new THREE.Group();
    const top = blue ? 0x86a68a : 0x8fae6a, bot = blue ? 0x3a5446 : 0x3f5a2c, sy = blue ? 1.15 : .82;
    const blobs = [[0, .46, 0, blue ? .5 : .58]];
    for (let i = 0; i < 4 + ((r() * 2) | 0); i++) { const a = r() * PI * 2; blobs.push([Math.cos(a) * .42, .3 + r() * .15, Math.sin(a) * .42, .32 + r() * .14]); }
    blobs.forEach(([x, y, z, s]) => P(g, crown(s, sd(), top, bot, [1, sy, 1], .16), VC(), x, y, z));
    const pick = () => { const [x, y, z, s] = blobs[(r() * blobs.length) | 0], a = r() * PI * 2, up = r() * .9 - .1, d = new V3(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)); return { p: new V3(x + d.x * s, y + d.y * s * sy, z + d.z * s), d }; };
    const lg = leaf(.12, .05);
    for (let i = 0; i < 18; i++) { const { p, d } = pick(); if (low) { r(); continue; } const m = P(g, lg.clone(), M(i % 2 ? top : (blue ? 0x6e8e74 : 0x789a58), { side: THREE.DoubleSide }), p.x, p.y, p.z); m.quaternion.setFromUnitVectors(new V3(0, 0, 1), d); m.rotateZ(r() * 6); m.translateZ(.01); }
    lg.dispose();
    for (let i = 0; i < 8; i++) { const { p, d } = pick(); for (let k = 0; k < 3; k++) { const q = p.clone().add(d.clone().multiplyScalar(.035)).add(new V3((r() - .5) * .06, (r() - .5) * .06, (r() - .5) * .06)); P(berries, ball(blue ? .038 : .045, 6, 5), M(blue ? 0x4f6aa8 : [0xc4374f, 0xa82a44, 0xd84a5a][k]), q.x, q.y, q.z); } }
    g.add(berries);
    g.rotation.y = r() * 6.28;
    return { g, berries };
  }
  function rock(r, s, species) {
    if (!on()) return null;
    const sd = seeder(r), g = new THREE.Group(), k = new THREE.Group(); k.scale.setScalar(s); g.add(k);
    if (species === 'pebble') {
      R(P(k, new THREE.CircleGeometry(.55, 14), M(0xc9b896), 0, .008, 0), -PI / 2, 0, 0);
      const cols = [0xd9c9a6, 0xc8c0b0, 0xe8e2d6, 0xa9a193, 0xb7aa92];
      for (let i = 0; i < 7; i++) { const a = r() * PI * 2, d = r() * .42; P(k, lump(.06 + r() * .05, sd(), .06, [1.3, .45, 1], 10, 6), M(cols[i % 5]), Math.cos(a) * d, .025, Math.sin(a) * d).rotation.y = r() * 3; }
    } else {
      const mossy = species === 'mossy';
      P(k, rockC(.62, 1, sd(), .2, [1 + r() * .3, .55 + r() * .3, .9 + r() * .2], mossy ? 0xb0a99a : 0xbab3a5, mossy ? 0x7e776d : 0x8a8378), VCF(), 0, .26, 0).rotation.y = r() * 6;
      stones(k, (r() * 3) | 0, .85, sd(), .14);
      if (mossy) {
        P(k, crown(.46, sd(), 0xa3bd72, 0x5d7a46, [1.15, .3, .95], .2), VC(), 0, .55, 0);
        for (let i = 0; i < 4; i++) { const a = r() * PI * 2; stick(k, [[Math.cos(a) * .5, .55, Math.sin(a) * .42], [Math.cos(a) * .66, .38, Math.sin(a) * .55], [Math.cos(a) * .68, .22 + r() * .1, Math.sin(a) * .57]], .03, .01, M(0x7c9a5a), 4, 4); }
      } else stick(k, [[-.2, .58, .15], [0, .62, .05], [.15, .56, .2]], .008, .006, M(0x5e574e), 4, 4);
    }
    return g;
  }
  function ore(r, s, kind) {
    if (!on()) return null;
    const g = new THREE.Group(), k = new THREE.Group(); k.scale.setScalar(s); g.add(k);
    const base = kind === 'iron' ? [0x8a6a5c, 0x5e4c46] : [0xa29ea6, 0x77737c], sd = seeder(r);
    P(k, rockC(.66, 1, sd(), .18, [1.1, .8, 1], ...base), VCF(), 0, .38, 0).rotation.y = r() * 6;
    for (let i = 0; i < 9; i++) {
      const a = r() * PI * 2, up = .05 + r() * .85, d = new V3(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up));
      const p = new V3(d.x * .66 * 1.1 * .9, .38 + d.y * .66 * .8 * .9, d.z * .66 * .9);
      if (kind === 'tin') { for (let j = 0; j < 3; j++) P(k, new THREE.BoxGeometry(.06, .06, .06), F(0xa9c2ce), p.x + (r() - .5) * .08, p.y + (r() - .5) * .06, p.z + (r() - .5) * .08).rotation.set(r() * 3, r() * 3, r() * 3); }
      else if (kind === 'silver') { P(k, rockGeo(.06 + r() * .04, 0, sd(), .3, [2.2, .5, .7]), F(0xf0f4f8, { emissive: 0x30363c }), p.x, p.y, p.z).lookAt(p.x * 2, p.y * 2 - .38, p.z * 2); }
      else { const col = kind === 'iron' ? (i % 3 === 2 ? 0xb0603a : 0x4e5560) : (i % 3 === 2 ? 0x5fa88a : 0xd9803a); P(k, rockGeo(.08 + r() * .05, 0, sd(), .3), F(col), p.x, p.y, p.z).rotation.set(r() * 3, r() * 3, 0); }
    }
    stones(k, 3, .95, sd(), .12, base[0], base[1]);
    return g;
  }
  function dig(r) {
    if (!on()) return null;
    const g = new THREE.Group(), mound = new THREE.Group(), hole = new THREE.Group(), sd = seeder(r);
    P(mound, crown(.48, sd(), 0x8a6244, 0x5e4230, [1, .3, 1], .12), VC(), 0, .02, 0);
    for (const z of [-.15, 0, .15]) S(P(mound, new THREE.TorusGeometry(.3 - Math.abs(z), .012, 4, 14, PI), M(0x5e4230), 0, .13 - Math.abs(z) * .25, z), 1, .2, 1).rotation.x = -PI / 2;
    stick(mound, [[.1, .12, 0], [.11, .26, .01]], .008, .006, M(0x6f9450), 2, 4);
    for (const s of [-1, 1]) R(P(mound, leaf(.08, .035), M(0x8fbf62, { side: THREE.DoubleSide }), .11, .26, .01), -.4, 0, s * 1.1);
    stick(mound, [[-.22, .1, .2], [-.19, .16, .21], [-.15, .12, .2]], .009, .008, M(0xd48a8a), 4, 4);
    S(R(P(hole, new THREE.TorusGeometry(.42, .12, 6, 16), M(0x8a6244), 0, .04, 0), PI / 2, 0, 0), 1, 1, .5);
    R(P(hole, new THREE.CircleGeometry(.4, 16), M(0x2e221a), 0, .03, 0), -PI / 2, 0, 0);
    for (let i = 0; i < 5; i++) { const a = r() * PI * 2; P(g, lump(.04, sd(), .2, [1, 1, 1], 8, 6), M(0x7a5638), Math.cos(a) * .58, .02, Math.sin(a) * .58); }
    g.add(mound, hole);
    return { g, mound, hole };
  }

  // ---------- the regions' things (108 the Stairs, 109 the Wood, 112 the Teeth) ----------
  // Same parts as before, so their state() calls still work.
  const THINGS = {
    flint(r) {
      const g = new THREE.Group(), second = new THREE.Group(), sd = seeder(r);
      P(g, crown(.5, sd(), 0x93a85e, 0x5d7a46, [1, .12, .9], .1), VC(), 0, 0, 0);
      const nod = (parent, x, z, s) => { P(parent, rockGeo(s, 1, sd(), .3, [1.1, .6, 1]), F(0x4e5866), x, s * .3, z); S(P(parent, lump(s * .55, sd(), .2, [1, 1, 1], 8, 6), M(0xe6dfcf), x + s * .35, s * .52, z - s * .2), 1, .45, 1); };
      nod(g, 0, 0, .22); nod(second, .28, .18, .16);
      for (let i = 0; i < 4; i++) R(P(g, slab(s => { s.moveTo(0, 0); s.lineTo(.04, .01); s.lineTo(.02, .05); s.lineTo(0, 0); }, .006, .002), F(0x4e5866), -.3 + r() * .2, .05, -.25 + r() * .5), -PI / 2 + .2, r() * 6, 0);
      done(second); g.add(second);
      return { g, parts: { second } };
    },
    herb(r) {
      const g = new THREE.Group(), full = new THREE.Group(), stub = new THREE.Group(), sd = seeder(r);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * PI * 2 + r() * .3, lf = new THREE.Group(); lf.rotation.y = a; full.add(lf);
        const geo = slab(leafShape(.24, .08), .004, 0, 6), p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setZ(k, p.getZ(k) - .5 * y * y); } geo.computeVertexNormals();
        R(P(lf, geo, M(i % 2 ? 0x6f9a55 : 0x587f47, { side: THREE.DoubleSide }), 0, .02, 0), -1.1, 0, 0);
        stick(lf, [[0, .025, .01], [0, .1, .1], [0, .13, .2]], .003, .002, M(0x9cc47e), 4, 3);
      }
      for (let i = 0; i < 3; i++) { const a = r() * PI * 2, d = .04 + r() * .05, h = .24 + r() * .08, x = Math.sin(a) * d, z = Math.cos(a) * d;
        stick(full, [[x, 0, z], [x * 1.4, h, z * 1.4]], .006, .005, M(0x587f47), 2, 4);
        for (let k = 0; k < 6; k++) P(full, ball(.014, 5, 4), M(0xf4efe2), x * 1.4 + (r() - .5) * .05, h + r() * .03, z * 1.4 + (r() - .5) * .05); }
      for (let i = 0; i < 4; i++) { const a = i * 1.6; S(P(stub, lump(.04, sd(), .2, [1, 1, 1], 8, 6), M(0x7d8f5e), Math.sin(a) * .06, .02, Math.cos(a) * .06), 1, .5, 1); }
      done(full); done(stub); g.add(full, stub);
      return { g, parts: { full, stub } };
    },
    flax(r) {
      const g = new THREE.Group(), full = new THREE.Group(), stub = new THREE.Group();
      for (let i = 0; i < 10; i++) {
        const a = r() * PI * 2, lean = .1 + r() * .3, h = .65 + r() * .2, top = [Math.cos(a) * Math.sin(lean) * h, Math.cos(lean) * h, Math.sin(a) * Math.sin(lean) * h];
        stick(full, [[0, 0, 0], [top[0] * .4, top[1] * .5, top[2] * .4], top], .006, .004, M(0x7e9a6a), 6, 4);
        if (i % 4 === 3) { P(full, ball(.012, 5, 4), M(0x8fae6a), ...top); continue; }
        for (let k = 0; k < 5; k++) { const b = k / 5 * PI * 2; R(S(P(full, new THREE.CircleGeometry(.022, 6), M(0x7fa6d8, { side: THREE.DoubleSide }), top[0] + Math.cos(b) * .02, top[1] + .01, top[2] + Math.sin(b) * .02), 1, 1.4, 1), -PI / 2 + .3, 0, -b + PI / 2); }
        P(full, ball(.007, 4, 3), M(0xf2d36a), top[0], top[1] + .015, top[2]);
      }
      for (let i = 0; i < 7; i++) { const a = r() * PI * 2, d = r() * .1; stick(stub, [[Math.cos(a) * d, 0, Math.sin(a) * d], [Math.cos(a) * d * 1.3, .1 + r() * .04, Math.sin(a) * d * 1.3]], .006, .005, M(0x9aa070), 2, 4); }
      done(full); done(stub); g.add(full, stub);
      return { g, parts: { full, stub } };
    },
    ruin(r) {
      const g = new THREE.Group(), rows = [new THREE.Group(), new THREE.Group(), new THREE.Group()], sd = seeder(r);
      const L = 1.9 + r() * .6, BW = .34, BH = .16;
      let y = 0;
      for (let row = 0; row < 7; row++) {
        const part = row < 3 ? g : rows[Math.min(2, row - 3)];
        const left = -L / 2 + (row > 2 ? r() * .5 * (row - 2) / 2 : 0), right = L / 2 - (row > 2 ? r() * .7 * (row - 2) / 2 : 0);
        for (let x = left + (row % 2 ? BW / 2 : 0); x < right - .05; x += BW + .02) {
          if (row > 3 && r() < .18) continue;
          const w = Math.min(BW, right - x);
          R(P(part, roundBox(w, BH, .4, .02, 2), M(r() < .5 ? 0xa65a3f : 0xb86c4e), x + w / 2, y + BH / 2, (r() - .5) * .04), 0, (r() - .5) * .06, 0);
        }
        y += BH + .015;
      }
      P(g, new THREE.BoxGeometry(L - .1, 3 * (BH + .015) - .02, .34), M(0xcfc6b2), 0, (3 * (BH + .015) - .02) / 2, 0);
      for (let i = 0; i < 3; i++) P(rows[2], crown(.22, sd(), 0x9ab56e, 0x5d7a46, [1.4, .4, .95], .2), VC(), (r() - .5) * L * .5, y - .02, 0);
      const lowY = 3 * (BH + .015);
      for (let i = 0; i < 2; i++) { const x = (r() - .5) * L * .7, pts = []; for (let k = 0; k <= 5; k++) pts.push([x + Math.sin(k * 1.3) * .06, lowY - k * (lowY / 5.5), .215]); P(g, tubeGeo(pts, .012, .008, 12, 4), M(0x587f47));
        for (let k = 1; k < 5; k++) R(P(g, leaf(.06, .03), M(0x6f9a55, { side: THREE.DoubleSide }), pts[k][0], pts[k][1], .23), 0, 0, (k % 2 ? 1 : -1) * .9); }
      for (let i = 0; i < 5; i++) { const side = r() < .5 ? -1 : 1; R(P(g, roundBox(BW, BH, .2, .02, 2), M(0xa65a3f), (r() - .5) * L, BH / 2, side * (.4 + r() * .4)), (r() - .5) * .6, r() * 6, (r() - .5) * .6); }
      rows.forEach(p => { done(p); g.add(p); });
      g.rotation.y = r() * 6.28;
      return { g, parts: { r1: rows[0], r2: rows[1], r3: rows[2] } };
    },
    standing(r) {
      const g = new THREE.Group(), sd = seeder(r), h = 2.3 + r() * .5;
      const m = P(g, rockGeo(1, 1, sd(), .12, [.44, h / 2, .28]), F(0x8e8a84), 0, h / 2 - .1, 0);
      g.updateMatrixWorld(true);
      const spiral = []; for (let a = 0; a < PI * 5; a += .25) { const rr = .16 * (1 - a / (PI * 5.4)), hh = onFace(m, Math.cos(a) * rr, h * .7 + Math.sin(a) * rr); if (hh) spiral.push(hh.p.clone().add(hh.n.multiplyScalar(.012)).toArray()); }
      if (spiral.length > 3) P(g, tubeGeo(spiral, .014, .014, 60, 4), M(0x4a4440));
      [[-.12, h * .45], [0, h * .43], [.12, h * .45]].forEach(([x, y]) => { const a = onFace(m, x, y), b = onFace(m, x, y - .18); if (a && b) P(g, tubeGeo([a.p.clone().add(a.n.clone().multiplyScalar(.012)).toArray(), b.p.clone().add(b.n.clone().multiplyScalar(.012)).toArray()], .013, .013, 2, 4), M(0x4a4440)); });
      for (let i = 0; i < 8; i++) { const hh = onFace(m, (r() - .5) * .6, .5 + r() * (h - .8)); if (hh) { const d = P(g, new THREE.CircleGeometry(.03 + r() * .05, 6), M(i % 3 ? 0xb7c27a : 0xd8d2a0), ...hh.p.clone().add(hh.n.clone().multiplyScalar(.006)).toArray()); d.lookAt(hh.p.clone().add(hh.n)); } }
      stones(g, 4, .6, sd(), .16, 0x9a958e, 0x77726c);
      P(g, crown(.7, sd(), 0x93a85e, 0x5d7a46, [1, .12, .8], .15), VC(), 0, 0, 0);
      g.rotation.set((r() - .5) * .1, r() * 6.28, (r() - .5) * .12);
      return { g };
    },
    resin(r) {
      const g = new THREE.Group(), drops = new THREE.Group();
      const geo = new THREE.CylinderGeometry(.35, .45, .7, 10, 3, true), p = geo.attributes.position, ph = r() * 6;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > .3) p.setY(i, p.getY(i) + (Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 5 + ph) * .5 + .5) * .16);
      geo.computeVertexNormals();
      P(g, geo, F(0x7a6048, { side: THREE.DoubleSide }), 0, .35, 0);
      R(P(g, new THREE.CircleGeometry(.34, 10), M(0xc9a77a), 0, .64, 0), -PI / 2, 0, 0);
      for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + ph; stick(g, [[Math.cos(a) * .4, .02, Math.sin(a) * .4], [Math.cos(a) * .62, -.02, Math.sin(a) * .62]], .07, .03, F(0x6b5240), 2, 5); }
      const amberM = M(0xe0a33a, { emissive: 0x4a2a00 });
      for (let i = 0; i < 4; i++) { const a = i * 1.7 + ph, y = .25 + r() * .3, x = Math.cos(a) * .41, z = Math.sin(a) * .41;
        stick(drops, [[x, y + .14, z], [x * 1.03, y, z * 1.03]], .012, .02, amberM, 2, 5);
        S(P(drops, ball(.04, 6, 5), amberM, x * 1.05, y - .03, z * 1.05), 1, 1.5, 1); }
      done(drops); g.add(drops);
      return { g, parts: { drops } };
    },
    vine(r) {
      const g = new THREE.Group(), long = new THREE.Group();
      for (const s of [-1, 1]) { stick(g, [[s * 1.1, 0, 0], [s * 1.08, 1.6, 0], [s * 1.05, 2.2, 0]], .1, .08, F(0x4a3a2f), 4, 6); stick(g, [[s * 1.06, 2.0, 0], [s * 1.25, 2.4, .05]], .05, .03, F(0x4a3a2f), 2, 5); }
      stick(g, [[-1.3, 2.24, 0], [0, 2.3, .03], [1.3, 2.2, 0]], .1, .09, F(0x4a3a2f), 6, 7);
      P(g, crown(.25, seeder(r)(), 0x9ab56e, 0x5d7a46, [2.6, .35, .6], .2), VC(), -.3, 2.36, 0);
      for (let i = 0; i < 7; i++) {
        const x = -.9 + i * .3, l = 1.5 + r() * .6, pts = []; for (let k = 0; k <= 5; k++) pts.push([x + Math.sin(k + i) * .04, 2.24 - k / 5 * l, Math.cos(k * 1.3 + i) * .04]);
        P(long, tubeGeo(pts, .02, .012, 12, 4), M(0x5f8a45));
        for (let k = 1; k < 5; k++) R(P(long, leaf(.09, .04), M(k % 2 ? 0x6f9a55 : 0x5f8a45, { side: THREE.DoubleSide }), ...pts[k]), .3, r() * 6, PI + (k % 2 ? .6 : -.6));
        stick(g, [[x, 2.22, 0], [x, 1.95, .02]], .02, .016, M(0x5f8a45), 2, 4);   // the cut ends left when it's picked
      }
      done(long); g.add(long);
      const ph = r() * 6; animate(long, t => { long.rotation.x = Math.sin(t * .9 + ph) * .015; });
      g.rotation.y = r() * 6.28;
      return { g, parts: { long } };
    },
    fruit(r) {
      const g = new THREE.Group(), fruits = new THREE.Group(), sd = seeder(r), blobs = [[0, .5, 0, .58]];
      for (let i = 0; i < 4; i++) { const a = r() * PI * 2; blobs.push([Math.cos(a) * .42, .35 + r() * .15, Math.sin(a) * .42, .32 + r() * .12]); }
      blobs.forEach(([x, y, z, s]) => P(g, crown(s, sd(), 0x5e8a6a, 0x2a4a3a, [1, .85, 1], .16), VC(), x, y, z));
      const prof = []; for (let k = 0; k <= 10; k++) { const t = k / 10; prof.push(new THREE.Vector2(.07 * Math.pow(Math.sin(PI * t), .8) * (1 - .35 * t) + .001, -.08 + t * .17)); }
      for (let i = 0; i < 6; i++) {
        const [x, y, z, s] = blobs[i % blobs.length], a = r() * PI * 2, up = r() * .6, d = new V3(Math.cos(a) * Math.cos(up), Math.sin(up) - .2, Math.sin(a) * Math.cos(up)).normalize();
        const f = P(fruits, new THREE.LatheGeometry(prof, 10), M(0x9a5fd4, { emissive: 0x3a1670 }), x + d.x * s * .95, y + d.y * s * .85 - .05, z + d.z * s * .95); f.scale.setScalar(.9); f.rotation.x = PI;
      }
      done(fruits); g.add(fruits);
      return { g, parts: { fruits } };
    },
    bigleaf(r) {
      const g = new THREE.Group(), big = new THREE.Group();
      const one = (parent, a, size, tilt) => {
        const lg = new THREE.Group(); lg.rotation.y = a; parent.add(lg);
        stick(lg, [[0, 0, 0], [0, size * .5, .05], [0, size * .8, size * .2]], .03 * size, .02 * size, M(0x5f8a45), 6, 5);
        const geo = slab(leafShape(size * .9, size * .3), .006, 0, 12), p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) / size; p.setZ(i, p.getZ(i) + 1.6 * x * x / size - .25 * size * (y - .4) * (y - .4)); }
        geo.computeVertexNormals();
        const m = P(lg, geo, M(C.leaf, { side: THREE.DoubleSide }), 0, size * .8, size * .2); m.rotation.x = tilt;
        P(m, tubeGeo([[0, 0, .01], [0, size * .45, .02], [0, size * .88, .0]], .012 * size, .004, 8, 4), M(0x9cc47e));
      };
      one(big, r() * 6.28, 1.6 + r() * .4, -1.1);
      for (let i = 0; i < 2; i++) one(g, r() * 6.28, .7 + r() * .3, -.9);
      done(big); g.add(big);
      return { g, parts: { big } };
    },
    amber(r) {
      const g = new THREE.Group(), lumps = new THREE.Group(), sd = seeder(r);
      for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + r(); stick(g, [[Math.cos(a) * .7, -.05, Math.sin(a) * .7], [Math.cos(a) * .35, .35, Math.sin(a) * .3], [-Math.cos(a) * .1, .25, -Math.sin(a) * .1], [-Math.cos(a) * .6, -.05, -Math.sin(a) * .5]], .12, .05, F(0x6b5240), 12, 6); }
      [[0, .38, 0], [.25, .22, .2], [-.25, .2, -.18]].forEach((p, i) => {
        const lg = new THREE.Group(); lg.position.set(...p); lumps.add(lg);
        if (i === 0) S(P(lg, ball(.018, 5, 4), M(0x3a2414)), 1.6, .8, 1);
        P(lg, rockGeo(.1 - i * .015, 1, sd(), .14, [1.2, .9, .9]), F(0xe8a03a, { transparent: true, opacity: .75, emissive: 0x3a1a00 }));
        done(lg);
      });
      g.add(lumps);
      return { g, parts: { lumps } };
    },
    ice(r) {
      const g = new THREE.Group(), slabs = new THREE.Group(), sd = seeder(r);
      P(g, crown(.7, sd(), 0xf4f8fa, 0xc9d8e2, [1, .3, .9], .15), VC(), 0, 0, 0);
      [[0, 0, 1.3, 0, 0], [.34, .12, .85, .25, .3], [-.32, -.06, 1.0, -.3, -.2]].forEach(([x, z, h, tx, tz], i) => {
        const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.set(tx * .5, r() * 3, tz * .5); slabs.add(s);
        P(s, rockGeo(.2, 0, sd(), .2, [1.1, h / .4, .7]), F(0xf4fbff), 0, h * .45, 0).scale.multiplyScalar(.6);
        P(s, rockGeo(.2, 0, sd(), .2, [1.1, h / .4, .7]), F(0xbfe3f0, { transparent: true, opacity: .72 }), 0, h * .45, 0);
        done(s);
      });
      g.add(slabs);
      return { g, parts: { slabs } };
    },
    crystal(r) {
      const g = new THREE.Group(), points = new THREE.Group(), sd = seeder(r);
      P(g, rockC(.5, 1, sd(), .2, [1.1, .6, 1], 0x9a95a4, 0x6f6a78), VCF(), 0, .2, 0);
      [[0, .02, .7, .07, 0, 0], [.18, .1, .5, .055, .2, .5], [-.16, .08, .45, .05, -.1, -.5], [.05, -.18, .4, .045, -.5, .1]].forEach(([x, z, h, rr, tx, tz]) => {
        const c = new THREE.Group(); c.position.set(x, .4, z); c.rotation.set(tx, 0, tz); points.add(c);
        P(c, cyl(rr, rr, h, 6), F(0xd6c8f2, { emissive: 0x2a1e4a }), 0, h / 2, 0);
        P(c, new THREE.ConeGeometry(rr, rr * 1.8, 6), F(0xece4fb, { emissive: 0x2a1e4a }), 0, h + rr * .9, 0);
        done(c);
      });
      g.add(points);
      return { g, parts: { points } };
    },
    pinesap(r) {
      const g = new THREE.Group(), drops = new THREE.Group(), sd = seeder(r);
      for (const s of [-1, 1]) {
        const m = P(g, new THREE.CylinderGeometry(.3, .4, .9, 8, 1, false, s > 0 ? 0 : PI, PI), F(0x6a5240), s * .04, .45, 0); m.rotation.z = s * .05;
        R(P(g, new THREE.PlaneGeometry(.6, .9), M(0xc9a77a, { side: THREE.DoubleSide }), s * .04, .45, 0), 0, PI / 2, s * .05);
        P(g, crown(.22, sd(), 0xf8fafc, 0xd2dee6, [1.3, .4, 1.3], .2), VC(), s * .14, .93, 0);
      }
      for (let i = 0; i < 4; i++) { const a = r() * PI * 2; S(P(drops, ball(.05, 6, 5), M(0xd9a441, { emissive: 0x3a2200 }), Math.cos(a) * .36, .3 + r() * .4, Math.sin(a) * .36), 1, 1.7, 1); }
      P(g, crown(.6, sd(), 0xf4f8fa, 0xc9d8e2, [1, .15, 1], .15), VC(), 0, 0, 0);
      done(drops); g.add(drops);
      return { g, parts: { drops } };
    },
    hare(r) {
      const g = new THREE.Group(), tufts = new THREE.Group(), sd = seeder(r);
      S(R(P(g, new THREE.TorusGeometry(.36, .14, 6, 14), M(0xf2f6f8), 0, .05, 0), PI / 2, 0, 0), 1, 1, .7);
      R(P(g, new THREE.CircleGeometry(.36, 14), M(0xd8e4ec), 0, .015, 0), -PI / 2, 0, 0);
      for (let i = 0; i < 5; i++) P(tufts, lump(.06 + r() * .03, sd(), .25, [1, 1, 1], 8, 6), M(i % 2 ? 0xede9e2 : 0xd8cfc0), (r() - .5) * .4, .05, (r() - .5) * .4);
      for (let i = 0; i < 4; i++) for (const [dx, dz, s] of [[0, 0, 1], [.06, -.08, .7], [-.06, -.08, .7]]) R(S(P(g, new THREE.CircleGeometry(.035 * s, 6), M(0xbfd0dc), .6 + i * .32 + dz, .006, (i % 2 ? .08 : -.08) + dx), 1, 1.6, 1), -PI / 2, 0, PI / 2);
      done(tufts); g.add(tufts);
      g.rotation.y = r() * 6.28;
      return { g, parts: { tufts } };
    },
    icehole(r) {
      const g = new THREE.Group(), sd = seeder(r);
      R(P(g, new THREE.CircleGeometry(1.6, 24), M(0xcfe6f0), 0, .02, 0), -PI / 2, 0, 0);
      R(P(g, new THREE.RingGeometry(1.5, 1.75, 24), M(0xf4f8fa), 0, .025, 0), -PI / 2, 0, 0);
      R(P(g, new THREE.CircleGeometry(.45, 16), M(0x1e3440), 0, .03, 0), -PI / 2, 0, 0);
      for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + r() * .3; P(g, rockGeo(.09 + r() * .06, 0, sd(), .25, [1.2, .5, 1]), F(0xe0f0f6), Math.cos(a) * .52, .05, Math.sin(a) * .52).rotation.y = r() * 6; }
      for (let i = 0; i < 5; i++) { const a = r() * PI * 2, pts = []; let d = .58; for (let k = 0; k < 4; k++) { pts.push([Math.cos(a + (r() - .5) * .3) * d, .028, Math.sin(a + (r() - .5) * .3) * d]); d += .2 + r() * .15; } P(g, tubeGeo(pts, .006, .003, 8, 3), M(0x9cc0d0)); }
      const fsh = new THREE.Group(); fsh.position.y = .033; g.add(fsh);
      S(P(fsh, ball(.06, 8, 5), B(0x2e4a58)), 1.6, .1, .6);
      animate(fsh, t => { fsh.position.x = Math.cos(t * .5) * .2; fsh.position.z = Math.sin(t * .5) * .2; fsh.rotation.y = -t * .5; });
      return { g, parts: { fish: fsh } };
    },
  };
  // A remade model that fails falls back to the old one (reported once per kind), never stalls the game.
  const failed = new Set();
  const safe = (name, fn) => (...a) => {
    if (failed.has(name)) return null;
    try { return fn(...a); } catch (e) { failed.add(name); console.error(`[world2 ${name}]`, e); return null; }
  };
  for (const [type, make] of Object.entries(THINGS)) {
    const th = UI.things[type]; if (!th) continue;
    const old = th.make, remade = safe(type, make);
    th.make = (r, o) => (on() && remade(r, o)) || old(r, o);
  }

  // ---------- fires (140-fires.js) ----------
  // The ring, the logs and the ash; the game's own layered flames go on top.
  function fireBase(g, kind) {
    if (!on()) return false;
    const b = new THREE.Group();
    R(P(b, new THREE.CircleGeometry(.48, 16), M(0x3e342e), 0, .012, 0), -PI / 2, 0, 0);
    if (kind === 'hearth') {
      stones(b, 11, .66, 21, .12, 0xa9a193, 0x7e776d);
      const geo = new THREE.TorusGeometry(.62, .2, 8, 28), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), k = 1 + .025 * Math.sin(a * 7) + .02 * Math.sin(a * 13 + 1); p.setX(i, x * k); p.setY(i, y * k); }
      geo.computeVertexNormals();
      R(P(b, geo, M(0xb8704f), 0, .18, 0), PI / 2, 0, 0);
      R(P(b, new THREE.TorusGeometry(.62, .06, 5, 28), M(0xd08a62), 0, .36, 0), PI / 2, 0, 0);
      for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; R(P(b, new THREE.TorusGeometry(.035, .008, 4, 8), M(0x8e4f36), Math.cos(a) * .82, .2, Math.sin(a) * .82), 0, -a + PI / 2, 0); }   // thumb-pressed rings
    } else stones(b, 9, .58, 11);
    const n = kind === 'hearth' ? 3 : 4;
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + .4; log(b, [Math.cos(a) * .4, .03, Math.sin(a) * .4], [Math.cos(a) * .06, .46, Math.sin(a) * .06], .055); }
    done(b); shadows(b); g.add(b);
    return true;
  }
  // a bucket boiling on a fire: two forked sticks and a crossbar, the bucket hanging from it
  function pot(mat, water) {
    if (!on()) return null;
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      stick(g, [[s * .62, 0, 0], [s * .61, .6, 0], [s * .6, .98, 0]], .03, .026, F(C.bark), 4, 5);
      stick(g, [[s * .6, .9, 0], [s * .66, 1.12, .04]], .018, .014, F(C.bark), 2, 4);
      stick(g, [[s * .6, .9, 0], [s * .54, 1.1, -.04]], .018, .014, F(C.bark), 2, 4);
    }
    stick(g, [[-.72, 1.06, 0], [.72, 1.06, 0]], .022, .022, F(C.handleDk), 2, 5);
    const b = new THREE.Group(); b.position.y = 1.06; b.scale.setScalar(1.3); g.add(b); bucket(b, mat === 'iron' ? 'iron' : 'wood', water);
    done(g); shadows(g);
    return g;
  }
  // the checkpoint pennant on a hearth, in its owner's colour
  function pennant(g, color) {
    if (!on()) return false;
    stick(g, [[0, 0, 0], [-.01, .7, 0], [0, 1.2, 0]], .02, .016, M(C.handle), 4, 5);
    P(g, ball(.03, 6, 5), M(C.handleDk), 0, 1.22, 0);
    const flag = new THREE.Group(); flag.position.set(.01, 1.16, 0); g.add(flag);
    P(flag, slab(s => { s.moveTo(0, 0); s.lineTo(.44, -.08); s.lineTo(.38, -.14); s.lineTo(.44, -.2); s.lineTo(0, -.28); s.lineTo(0, 0); }, .006, 0), M(color, { side: THREE.DoubleSide }));
    done(g, [flag]);
    const ph = Math.random() * 6; animate(flag, t => { flag.rotation.y = Math.sin(t * 1.7 + ph) * .35 - .3; });
    return true;
  }

  // ---------- lanterns (150-stone-lanterns.js) ----------
  function lantern(big, glowM) {
    if (!on()) return null;
    const g = new THREE.Group(), k = big ? 1.8 : 1, L = new THREE.Group(); L.scale.setScalar(k); g.add(L);
    const st = F(0xa59e92), dk = F(0x7e776d);
    P(L, cyl(.6, .66, .16, 6), dk, 0, .08, 0); P(L, cyl(.46, .5, .14, 6), st, 0, .23, 0);
    P(L, cyl(.15, .19, .85, 8), st, 0, .72, 0); R(P(L, new THREE.TorusGeometry(.172, .025, 5, 8), dk, 0, .56, 0), PI / 2, 0, 0);
    P(L, cyl(.4, .3, .12, 6), st, 0, 1.21, 0);
    P(L, new THREE.BoxGeometry(.5, .04, .5), st, 0, 1.29, 0);
    for (const [x, z] of [[-.21, -.21], [.21, -.21], [-.21, .21], [.21, .21]]) P(L, new THREE.BoxGeometry(.08, .36, .08), st, x, 1.49, z);
    P(L, new THREE.BoxGeometry(.5, .04, .5), st, 0, 1.69, 0);
    const core = P(L, new THREE.BoxGeometry(.28, .28, .28), glowM, 0, 1.49, 0);
    P(L, new THREE.ConeGeometry(.66, .34, 6), dk, 0, 1.88, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; R(P(L, new THREE.ConeGeometry(.035, .12, 5), dk, Math.sin(a) * .66, 1.75, Math.cos(a) * .66), Math.cos(a) * -.6, 0, Math.sin(a) * .6); }
    P(L, ball(.08, 8, 6), st, 0, 2.1, 0); P(L, new THREE.ConeGeometry(.05, .12, 6), st, 0, 2.2, 0);
    P(L, crown(.16, 3, 0x9ab56e, 0x5d7a46, [1, .35, 1], .2), VC(), .3, .19, .22);
    P(L, crown(.14, 4, 0x9ab56e, 0x5d7a46, [1.2, .3, 1], .2), VC(), -.2, 1.94, .28);
    if (big) {
      R(P(L, new THREE.TorusGeometry(.2, .028, 6, 14), M(C.cord), 0, .98, 0), PI / 2, 0, 0);
      for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + .4, z = new THREE.Group(); z.position.set(Math.sin(a) * .21, .96, Math.cos(a) * .21); z.rotation.y = a; L.add(z);
        P(z, slab(s => { s.moveTo(-.02, 0); s.lineTo(.02, 0); s.lineTo(.03, -.05); s.lineTo(-.01, -.06); s.lineTo(.01, -.11); s.lineTo(-.03, -.12); s.lineTo(-.01, -.06); s.lineTo(-.03, -.05); s.lineTo(-.02, 0); }, .002, 0), M(0xf8f4ea, { side: THREE.DoubleSide })); }
      P(L, cyl(.72, .78, .14, 6), dk, 0, -.06, 0); L.position.y = .13 * k;
    }
    done(g, [core]); shadows(g);
    return { g, glows: [core] };
  }

  // ---------- the Sleeper's carving stones (180) ----------
  // The stone around the carved face; returns how far out the face sits.
  function carvingStone(g) {
    if (!on()) return 0;
    const b = new THREE.Group();
    const geo = new THREE.CylinderGeometry(.6, .78, 2.1, 7, 4), p = geo.attributes.position, r = rng(9);
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) < 1.04) p.setXYZ(i, p.getX(i) * (1 + (r() - .5) * .08), p.getY(i), p.getZ(i) * (1 + (r() - .5) * .08));
    const body = P(b, geo.toNonIndexed(), F(0x8e877c), 0, 1.03, 0); body.geometry.computeVertexNormals(); body.scale.z = .55; geo.dispose();
    S(P(b, cyl(.3, .6, .4, 7), F(0x8e877c), 0, 2.27, 0), 1, 1, .55);
    stones(b, 7, .95, 51, .2, 0x8a8378, 0x6f685f);
    for (let i = 0; i < 9; i++) { const a = r() * PI * 2, y = .3 + r() * 1.8, m = P(b, new THREE.CircleGeometry(.03 + r() * .05, 6), M(i % 3 ? 0xb7c27a : 0xd8d2a0), Math.sin(a) * .64, y, Math.cos(a) * .37); m.lookAt(Math.sin(a) * 3, y, Math.cos(a) * 3); if (Math.abs(m.position.x) < .4 && m.position.z > 0) b.remove(m); }
    done(b); g.add(b);
    return .455;
  }

  // ---------- the driftwood board and dropped sacks (190) ----------
  function board(g) {
    if (!on()) return false;
    const b = new THREE.Group();
    const drift = [0xa59f92, 0x968f83, 0xb3ad9f];
    for (const s of [-1, 1]) { stick(b, [[s * .82, -.05, 0], [s * .84, 1, .01], [s * .81, 2.06, 0]], .075, .06, F(0x8f887c), 6, 6); for (let i = 0; i < 3; i++) P(b, rockC(.1, 0, 40 + s * 3 + i, .25, [1.2, .65, 1], 0xb8b0a2, 0x857e73), VCF(), s * .82 + (i - 1) * .14, .03, (i % 2 - .5) * .16); }
    [[1.55, 2.12, .02], [1.2, 1.92, -.03], [.85, 2.02, .015]].forEach(([y, w, rz], i) => {
      R(P(b, roundBox(w, .3, .07, .025, 3), M(drift[i]), 0, y, .02), 0, 0, rz);
      for (const s of [-1, 1]) P(b, ball(.014, 5, 4), M(0x3e3632), s * .82, y, .06);
    });
    R(P(b, roundBox(2.3, .05, .36, .02, 2), M(0x857c70), 0, 2.08, 0), .28, 0, 0);
    done(b); g.add(b);
    return true;
  }
  const noteTexs = [];
  function noteMat(id) {
    if (!on()) return null;
    const k = Math.abs(id | 0) % 4;
    if (!noteTexs[k]) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 96; const g = c.getContext('2d'), r = rng(k + 3);
      g.fillStyle = '#f3ead6'; g.fillRect(0, 0, 128, 96); g.strokeStyle = 'rgba(43,33,31,.75)'; g.lineWidth = 2.2; g.lineCap = 'round';
      for (let l = 0; l < 4; l++) { g.beginPath(); let x = 12; const y = 20 + l * 18; g.moveTo(x, y); while (x < 100 + r() * 14) { x += 4 + r() * 6; g.lineTo(x, y + (r() - .5) * 4); } g.stroke(); }
      noteTexs[k] = soft(0xffffff, { map: new THREE.CanvasTexture(c) });
    }
    return noteTexs[k];
  }
  // a dropped sack: a tool poking out of the top and stitches on its patch
  function sackExtras(g, id) {
    if (!on()) return;
    const b = new THREE.Group();
    stick(b, [[.04, .45, .02], [.1, .7, -.03], [.14, .88, -.06]], .016, .018, M(C.handle), 4, 5);
    R(P(b, slab(s => { s.moveTo(-.1, .02); s.quadraticCurveTo(0, -.03, .1, .02); s.lineTo(.1, -.005); s.quadraticCurveTo(0, -.05, -.1, -.005); s.lineTo(-.1, .02); }, .03, .006), F(C.stone), .145, .9, -.06), 0, PI / 2, -.4);
    stick(b, [[.08, .52, .06], [.13, .44, .09], [.12, .34, .1]], .013, .011, M(0x7a5a45), 4, 4);
    for (let i = 0; i < 4; i++) R(P(b, new THREE.BoxGeometry(.004, .016, .004), M(0x4a3628), -.06 + i * .04 + .015 * .15, .22 + .062, .348), -.08, 0, .15);
    done(b); g.add(b);
  }

  // ---------- planted torches (138) ----------
  function plantedTorch(t) {
    if (!on()) return null;
    const g = new THREE.Group(), r = rng(t.id * 7 + 3);
    P(g, crown(.17, t.id, 0x8a6a4c, 0x5a4434, [1, .32, 1]), VC());
    const tg = new THREE.Group(); tg.rotation.set((r() - .5) * .25, 0, (r() - .5) * .25); g.add(tg);
    stick(tg, [[0, 0, 0], [.01, .5, 0], [0, .9, 0]], .032, .026, M(C.handle), 4, 6);
    for (let i = 0; i < 3; i++) R(P(tg, new THREE.TorusGeometry(.045, .022, 5, 12), M(i % 2 ? 0x6e5240 : 0x8a6a52), 0, .86 + i * .04, 0), PI / 2, 0, 0);
    P(tg, ball(.05), M(0x4a3628), 0, .97, 0);
    const flame = new THREE.Group(); flame.position.set(0, .99, 0); tg.add(flame);
    P(flame, new THREE.ConeGeometry(.085, .3, 9), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: .85 }), 0, .13, 0);
    P(flame, new THREE.ConeGeometry(.047, .18, 8), B(0xffe9a0), 0, .08, 0);
    done(g, [flame]);
    return { g, flame };
  }

  // ---------- tide finds (160-tides.js) ----------
  function shell(g, k, col, band, knobs, lip) {
    const sh = new THREE.Group(); sh.rotation.z = 1.35; sh.position.y = .085 * k; g.add(sh);
    const pts = [], N = 50; for (let i = 0; i <= N; i++) { const t = i / N, a = t * PI * 2 * 4.2, Rr = .085 * k * Math.pow(1 - t, 1.1) + .004 * k; pts.push([Math.cos(a) * Rr, t * .3 * k, Math.sin(a) * Rr]); }
    const rf = u => .062 * k * Math.pow(1 - u, 1.05) + .004 * k;
    P(sh, tubeGeo(pts, rf, null, 160, 8), M(col));
    P(sh, tubeGeo(pts.map(([x, y, z], i) => [x * 1.06, y - rf(i / N) * .85, z * 1.06]), .004 * k, .002 * k, 160, 3), M(band));
    const ap = P(sh, new THREE.TorusGeometry(.062 * k, .014 * k, 5, 14), M(lip), pts[0][0], 0, pts[0][2]); ap.rotation.set(PI / 2, 0, 0); ap.scale.set(1, 1.4, 1);
    if (knobs) {
      R(P(sh, slab(s => { s.moveTo(0, 0); s.quadraticCurveTo(.12 * k, .05 * k, .1 * k, .18 * k); s.lineTo(0, .12 * k); s.lineTo(0, 0); }, .008, .004), M(lip, { side: THREE.DoubleSide }), pts[0][0], -.04 * k, pts[0][2]), 0, -.4, -.2);
      for (let i = 4; i < 30; i += 4) { const [x, y, z] = pts[i]; P(sh, new THREE.ConeGeometry(.012 * k, .04 * k, 5), M(col), x * 1.5, y + rf(i / N) * .6, z * 1.5); }
    }
  }
  const GLASS = { glass_green: 0x7FBF8A, glass_blue: 0x6FA3D0, glass_amber: 0xE0A33A, glass_violet: 0xA88BD8 };
  const WASH = {
    driftwood(g, r) {
      const pts = [[-.9, .12, .05], [-.4, .15, -.04], [.1, .13, .03], [.6, .12, -.03], [.95, .1, .02]];
      P(g, tubeGeo(pts, .16, .1, 16, 8), F(0xb8ad9c));
      P(g, ball(.16, 8, 6), F(0xb8ad9c), ...pts[0]); P(g, ball(.1, 7, 5), F(0xb8ad9c), ...pts[4]);
      stick(g, [[.3, .2, .05], [.45, .38, .15], [.5, .5, .32]], .05, .025, F(0xb0a594), 4, 5);
      for (const [x, z] of [[-.5, .12], [.2, -.11]]) S(P(g, ball(.035, 6, 5), M(0x6e6458), x, .2, z), 1, 1, .4);
      stick(g, [[-.3, .3, -.15], [-.25, .29, 0], [-.2, .28, .15], [-.15, .05, .24]], .02, .012, M(0x5e6a3c), 8, 4);
      g.rotation.y = r() * 3;
    },
    crate_seeds(g, r) {
      const c = new THREE.Group(); c.rotation.set(.1, r() * 3, .08); c.position.y = .25; g.add(c);
      const w = .7, h = .55, d = .6, pc = [0xa07a4a, 0x8a6640, 0xaa8656];
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
        P(c, new THREE.BoxGeometry(w - .02, .16, .03), M(pc[(i + (s > 0 ? 1 : 0)) % 3]), 0, -h / 2 + .09 + i * .185, s * d / 2);
        P(c, new THREE.BoxGeometry(.03, .16, d - .02), M(pc[(i + 2) % 3]), s * w / 2, -h / 2 + .09 + i * .185, 0);
      }
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P(c, new THREE.BoxGeometry(.05, h, .05), M(0x6e5034), x * w / 2, 0, z * d / 2);
      for (let i = 0; i < 3; i++) { const m = P(c, new THREE.BoxGeometry(i === 2 ? .45 : w, .03, .18), M(pc[i]), i === 2 ? -.1 : 0, h / 2 + .015, -.2 + i * .2); if (i === 2) m.rotation.z = -.15; }
      P(c, new THREE.BoxGeometry(w - .04, .02, d - .04), M(0x3a2c20), 0, h / 2 - .02, 0);
      for (let i = 0; i < 5; i++) S(P(c, ball(.035, 6, 5), M(0xd9c9a6), -.15 + (i % 3) * .08, h / 2 - .01, .18 + (i % 2) * .03), 1, .6, 1.3);
      for (let i = 0; i < 7; i++) P(g, new THREE.ConeGeometry(.02, .03, 5), M(0xeee8dc), (r() - .5) * .7, .02, (r() - .5) * .7);
      stick(g, [[-.3, .55, -.2], [.1, .58, -.25], [.4, .3, -.3], [.45, .02, -.28]], .015, .01, M(0x5e6a3c), 8, 4);
    },
    silverfin(g) { const f = new THREE.Group(); f.rotation.set(PI / 2, 0, .3); f.position.y = .06; g.add(f); fish(f, { L: .7, H: .2, W: .12, top: 0x8e9aa8, belly: 0xeef2f6, fin: 0xc9d6e2, dorsal: .16 }); },
    spiral_shell(g) { shell(g, 1, 0xefe0c8, 0xa8784a, false, 0xe8b0a0); },
    conch(g) { shell(g, 1.9, 0xf0c8b4, 0xd88a78, true, 0xf4a8a0); },
    cowrie(g, r) {
      const c = new THREE.Group(); c.rotation.z = .5; c.position.y = .06; g.add(c);
      S(P(c, ball(.12, 14, 10), M(0xe8d2b0)), 1.3, .62, .9);
      for (let i = 0; i < 10; i++) { const a = r() * PI * 2, b = r() * .9; S(P(c, ball(.014, 5, 4), M(0x8a5a3a), Math.cos(a) * .12 * Math.cos(b), .07 * Math.sin(b) + .01, Math.sin(a) * .09 * Math.cos(b)), 1, .4, 1); }
      P(c, new THREE.BoxGeometry(.24, .01, .016), M(0x3a2a20), 0, -.072, 0);
    },
    scallop(g) {
      const geo = slab(s => { s.moveTo(0, 0); s.absarc(0, 0, .2, PI * .16, PI * .84, false); s.lineTo(0, 0); }, .008, .004, 20), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), d = Math.hypot(x, y) / .2, a = Math.atan2(y, x); p.setZ(i, p.getZ(i) + .07 * (1 - d * d) + .006 * Math.cos(a * 22) * d); }
      geo.computeVertexNormals(); geo.rotateX(-PI / 2);
      P(g, geo, [M(0xe8a28a), M(0xd27a62)], 0, .02, .08).rotation.y = .4;
    },
    sand_dollar(g) {
      P(g, cyl(.16, .16, .025, 20), M(0xe9dcc0), 0, .013, 0);
      for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; R(S(P(g, new THREE.CircleGeometry(.03, 8), M(0xc9b896), Math.cos(a) * .07, .027, Math.sin(a) * .07), 1, 2.2, 1), -PI / 2, 0, -a + PI / 2); }
    },
    door_in_sand(g, r) {
      const D = new THREE.Group(); D.rotation.set(.04, r() * 3, -.05); g.add(D);
      for (const s of [-1, 1]) P(D, roundBox(.14, 2.32, .16, .02, 2), M(0x5e4a3c), s * .66, 1.08, 0);
      P(D, roundBox(1.52, .14, .2, .02, 2), M(0x5e4a3c), 0, 2.28, 0);
      [-.37, 0, .37].forEach((x, i) => P(D, roundBox(.36, 2.04, .08, .015, 2), M(i % 2 ? 0x7a604e : 0x6e5646), x, 1.04, 0));
      for (const y of [.5, 1.6]) { P(D, new THREE.BoxGeometry(1.08, .1, .04), M(0x5a4636), 0, y, .06); P(D, new THREE.BoxGeometry(.2, .05, .02), M(0x3a3230), -.47, y, .09); }
      R(P(D, new THREE.BoxGeometry(.08, 1.25, .04), M(0x5a4636), 0, 1.05, .06), 0, 0, .78);
      P(D, new THREE.TorusGeometry(.05, .01, 5, 12), M(C.ironDk), .38, 1.0, .1);
      P(D, new THREE.BoxGeometry(.012, .03, .01), B(0x0e0a08), .38, .9, .088);
      P(g, crown(1.0, 3, 0xe6d3a8, 0xc8b089, [1, .22, .6], .12), VC(), 0, .02, 0);
      stick(D, [[-.5, 2.36, .1], [0, 2.38, .12], [.4, 2.3, .11], [.48, 1.9, .14]], .016, .01, M(0x5e6a3c), 8, 4);
    },
    ringing_bell(g) {
      R(P(g, roundBox(1.6, .1, .4, .02, 2), M(0x8a6a52), 0, .04, 0), 0, .2, .03);
      stick(g, [[0, .06, 0], [0, 1.02, 0]], .035, .03, M(0x8a6a52), 2, 5);
      stick(g, [[0, .96, 0], [.38, 1.0, 0]], .025, .02, M(0x8a6a52), 2, 5);
      const b = new THREE.Group(); b.position.set(.34, .98, 0); g.add(b);
      stick(b, [[0, 0, 0], [0, -.1, 0]], .006, .006, M(C.cord), 2, 4);
      const prof = [[.001, 0], [.045, 0], [.06, -.03], [.07, -.12], [.095, -.2], [.13, -.25], [.12, -.26], [.001, -.24]].map(([x, y]) => new THREE.Vector2(x, y));
      P(b, new THREE.LatheGeometry(prof, 16), M(0xc9a04a, { side: THREE.DoubleSide }), 0, -.1, 0).scale.setScalar(1.4);
      P(b, ball(.035, 6, 5), M(0x5a4636), 0, -.42, 0);
      g.userData.bell = b;   // (390-loop.js swings it)
      return [b];
    },
    your_cloak(g) {
      P(g, lump(.5, 7, .18, [1.3, .16, .9]), M(me ? colorFor(me.id) : 0x8A6A52), 0, .06, 0);
      S(P(g, new THREE.SphereGeometry(.3, 12, 8, 0, PI * 2, 0, PI * .5), M(0x7a5c46, { side: THREE.DoubleSide }), -.5, .05, .1), 1, .35, 1);
      stick(g, [[-.4, .13, -.3], [0, .15, -.1], [.3, .14, .15], [.45, .08, .45]], .018, .018, M(0xcdb68a), 8, 5);
    },
    carved_mask(g) {
      const m = new THREE.Group(); m.rotation.set(-.25, .4, 0); m.position.y = .04; g.add(m);
      S(P(m, new THREE.SphereGeometry(.3, 14, 8, 0, PI * 2, 0, PI / 2), M(0x8a6a52, { side: THREE.DoubleSide })), .8, .26, 1.05);
      for (const s of [-1, 1]) {
        S(P(m, ball(.05, 8, 6), B(0x1d1714), s * .1, .068, -.06), 1.2, .2, .8);
        stick(m, [[s * .02, .074, -.13], [s * .1, .078, -.15], [s * .18, .06, -.12]], .012, .01, M(0x6e5240), 6, 4);
        for (let i = 0; i < 2; i++) P(m, new THREE.BoxGeometry(.07, .006, .014), M(0xf4ecdc), s * .14, .05 - i * .006, .04 + i * .04).rotation.y = s * .4;
        P(m, ball(.014, 5, 4), M(0xc9473f), s * .17, .03, .14);
      }
      stick(m, [[0, .078, -.05], [0, .085, .05]], .016, .02, M(0x7a5c46), 2, 5);
      P(m, new THREE.BoxGeometry(.14, .01, .03), B(0x1d1714), 0, .06, .15);
    },
    eye_stone(g) {
      P(g, lump(.18, 8, .05, [1, .82, 1]), M(0x6f6a64), 0, .14, 0);
      const ring = P(g, new THREE.TorusGeometry(.1, .024, 6, 18), M(0xf0ece4), 0, .17, .145); ring.scale.z = .5; ring.rotation.x = -.15;
      P(g, new THREE.CircleGeometry(.08, 14), M(0x8fb0c4), 0, .17, .152).rotation.x = -.15;
      P(g, new THREE.CircleGeometry(.035, 10), B(0x1d1714), 0, .17, .156).rotation.x = -.15;
    },
    old_tooth(g) {
      P(g, crown(.45, 5, 0xe6d3a8, 0xc8b089, [1, .25, .8], .15), VC(), -.5, .02, 0);
      P(g, tubeGeo([[-.62, -.02, 0], [-.25, .14, 0], [.15, .26, .02], [.55, .45, .06]], u => .17 * Math.pow(1 - u, .7) + .006, null, 20, 8), M(0xece2c8));
      P(g, tubeGeo([[-.75, -.05, 0], [-.55, .02, 0]], .15, .17, 2, 8), M(0x9a7a5a));
      stick(g, [[-.2, .3, .08], [0, .3, .1], [.15, .36, .08]], .004, .003, M(0x8a7a62), 4, 3);
    },
    sleeper_gift(g, r) {
      const prof = [[.001, 0], [.15, 0], [.26, .12], [.28, .26], [.2, .42], [.12, .5], [.14, .56], [.001, .56]].map(([x, y]) => new THREE.Vector2(x, y));
      P(g, new THREE.LatheGeometry(prof, 16), M(0xb8704f));
      R(P(g, new THREE.TorusGeometry(.282, .012, 4, 20), M(0x8e4f36), 0, .26, 0), PI / 2, 0, 0);
      S(P(g, lump(.15, 6, .12), M(0xd9c9a6), 0, .58, 0), 1, .45, 1);
      R(P(g, new THREE.TorusGeometry(.13, .012, 4, 14), M(C.cord), 0, .53, 0), PI / 2, 0, 0);
      for (let i = 0; i < 7; i++) S(P(g, ball(.018, 5, 4), M(0xc8a860), .32 + r() * .2, .012, (r() - .5) * .3), .8, .6, 1.3);
    },
  };
  // the footprints: webbed prints (a palm and three toes) from the sea to where they stop
  function footprints(g, w, printM) {
    const tx = w.data.tx, tz = w.data.tz, len = Math.hypot(tx - w.x, tz - w.z), n = Math.min(80, Math.floor(len / .7)), a = Math.atan2(tx - w.x, tz - w.z);
    const parts = [], palm = new THREE.CircleGeometry(.07, 8), toe = new THREE.CircleGeometry(.03, 6), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < n; i++) {
      const k = i / n, side = i % 2 ? .16 : -.16, x = w.x + (tx - w.x) * k + Math.cos(a) * side, z = w.z + (tz - w.z) * k - Math.sin(a) * side, y = groundAt(x, z) - groundAt(w.x, w.z) + .04;
      e.set(-PI / 2, 0, a + PI); q.setFromEuler(e);
      parts.push(palm.clone().applyMatrix4(m4.compose(new V3(x - w.x, y, z - w.z), q, new V3(1, 1.3, 1))));
      for (const t of [-.5, 0, .5]) parts.push(toe.clone().applyMatrix4(m4.compose(new V3(x - w.x + Math.sin(a + t) * .11, y, z - w.z + Math.cos(a + t) * .11), q, new V3(1, 1, 1))));
    }
    if (!parts.length) return;
    const geo = mergeGeos(parts.map(p => (p.index ? p.toNonIndexed() : p)));
    g.add(new THREE.Mesh(geo, printM));
  }
  function washup(w, printM) {
    if (!on()) return null;
    const g = new THREE.Group(), r = mulberry32(w.id * 31 + 7);
    let keep = [];
    if (w.key === 'footprints') { footprints(g, w, printM); return g; }
    if (WASH[w.key]) keep = WASH[w.key](g, r) || [];
    else if (GLASS[w.key]) P(g, lump(.075, w.id, .25, [1.3, .55, 1], 10, 6), M(GLASS[w.key], { transparent: true, opacity: .8 }), 0, .035, 0);
    else if (w.key === 'crate_oil') WASH.crate_seeds(g, r);
    else return null;
    done(g, keep);
    return g;
  }

  // ---------- rafts and zip lines (394-rafts.js) ----------
  function raft() {
    if (!on()) return null;
    const g = new THREE.Group();
    for (let i = -2; i <= 2; i++) log(g, [i * .27, 0, -1.1 + (i % 2 ? .06 : 0)], [i * .27, 0, 1.1 - (i % 3 ? .05 : 0)], .13, F(i % 2 ? 0x7a5a45 : 0x9a7055));
    for (const z of [-.7, .7]) { log(g, [-.75, .15, z], [.75, .15, z], .055, F(0x6a4e3a)); for (let i = -2; i <= 2; i++) P(g, new THREE.TorusGeometry(.135, .014, 4, 12), M(C.cord), i * .27, 0, z + .09); }
    stick(g, [[-.3, .21, -.5], [.35, .21, .55]], .02, .02, M(C.handle), 2, 5);
    R(P(g, slab(leafShape(.34, .11), .02, .006), [M(C.handle), M(C.handleDk)], .35, .2, .55), -PI / 2, 0, -Math.atan2(.65, 1.05));
    done(g); shadows(g);
    return g;
  }
  function zip(z) {
    if (!on()) return null;
    const g = new THREE.Group(), A = new V3(z.ax, z.ay, z.az), Bp = new V3(z.bx, z.by, z.bz);
    const flat = new V3(Bp.x - A.x, 0, Bp.z - A.z).normalize(), side = new V3(-flat.z, 0, flat.x);
    const ga = groundAt(A.x, A.z), gb = groundAt(Bp.x, Bp.z);
    log(g, [A.x, ga - .05, A.z], [A.x, A.y + .3, A.z], .1);
    log(g, [A.x - side.x * .3, A.y + .05, A.z - side.z * .3], [A.x + side.x * .3, A.y + .05, A.z + side.z * .3], .05);
    const wheel = P(g, cyl(.08, .08, .04, 14), M(C.handleDk), A.x + flat.x * .12, A.y - .02, A.z + flat.z * .12); wheel.quaternion.setFromUnitVectors(new V3(0, 1, 0), side);
    for (const s of [-1, 1]) {   // two guy ropes back from the top, pegged into the ground
      const px = A.x - flat.x * 1.1 + side.x * s * .7, pz = A.z - flat.z * 1.1 + side.z * s * .7, gp = groundAt(px, pz);
      stick(g, [[A.x, A.y + .1, A.z], [px, gp + .05, pz]], .008, .008, M(C.cord), 2, 3);
      stick(g, [[px, gp - .05, pz], [px, gp + .22, pz]], .025, .015, M(C.handle), 2, 4);
    }
    log(g, [Bp.x, gb - .05, Bp.z], [Bp.x, Bp.y + .2, Bp.z], .09);
    const pts = [], sag = Math.min(.3, z.len * .02); for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([A.x + (Bp.x - A.x) * t, A.y + (Bp.y - A.y) * t - Math.sin(PI * t) * sag, A.z + (Bp.z - A.z) * t]); }
    P(g, tubeGeo(pts, .013, .013, 32, 5), M(0x5a4632));
    done(g); shadows(g);
    return g;
  }

  // ---------- a beaten boss's echo (396-bosses.js): pale flame shells twisting, motes rising ----------
  function echo() {
    if (!on()) return null;
    const g = new THREE.Group();
    const shellM = [0xc8bcef, 0xb8a8f0, 0xffffff].map((c, i) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .3 + i * .12, depthWrite: false, side: THREE.DoubleSide }));
    const cones = [0, 1, 2].map(i => P(g, new THREE.ConeGeometry(.45 - i * .12, 1.7 - i * .25, 9, 1, true), shellM[i], 0, -i * .05, 0));
    const motes = []; for (let i = 0; i < 8; i++) motes.push({ m: P(g, ball(.018, 5, 4), B(0xf4f0ff)), ph: i / 8 });
    animate(g, t => {
      cones.forEach((c, i) => { c.rotation.y = t * (.4 + i * .3) * (i % 2 ? -1 : 1); const s = 1 + .05 * Math.sin(t * 2 + i); c.scale.set(s, 1 + .04 * Math.sin(t * 1.5 + i), s); });
      motes.forEach(o => { const q = (t * .18 + o.ph) % 1, a = o.ph * 20 + t * .8; o.m.position.set(Math.cos(a) * (.55 - q * .3), q * 2.1 - .9, Math.sin(a) * (.55 - q * .3)); o.m.visible = q < .9; });
    });
    return g;
  }

  // ---------- springs (040-terrain.js builds them at load; swapped here once the flags are known) ----------
  let springsDone = false;
  function springs() {
    if (springsDone || !on() || typeof springMeshes === 'undefined') return;
    springsDone = true;
    springMeshes.forEach(m => { scene.remove(m); m.geometry.dispose(); });
    WG.SPRINGS.forEach((sp, n) => {
      const g = new THREE.Group(), r = rng(n * 13 + 5), sd = seeder(r), y0 = 1.72;
      R(P(g, new THREE.CircleGeometry(2.3, 40), M(0x7fb0c0), 0, y0, 0), -PI / 2, 0, 0).receiveShadow = true;
      R(P(g, new THREE.RingGeometry(1.8, 2.3, 40), M(0x9fcad2), 0, y0 + .003, 0), -PI / 2, 0, 0);
      for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + .2, s = .35 + (i % 3) * .1, x = Math.cos(a) * 2.45, z = Math.sin(a) * 2.45, gy = groundAt(sp.x + x, sp.z + z);
        P(g, rockC(s, 1, sd(), .2, [1.1, .7, 1], 0xc4bdae, 0x8d867a), VCF(), x, gy + s * .25, z).rotation.y = r() * 6;
        if (i % 3 === 0) P(g, crown(s * .7, sd(), 0xa3bd72, 0x5d7a46, [1, .3, 1], .2), VC(), x, gy + s * .65, z); }
      for (const [x, z] of [[-1.9, -.9], [1.5, 1.4], [-.6, 2.0]]) { const gy = Math.max(groundAt(sp.x + x, sp.z + z), y0 - .3); for (let i = 0; i < 6; i++) { const a = r() * PI * 2, d = r() * .15, h = .7 + r() * .5, tx = x + Math.cos(a) * (d + .08), tz = z + Math.sin(a) * (d + .08);
        stick(g, [[x + Math.cos(a) * d, gy, z + Math.sin(a) * d], [tx, gy + h, tz]], .012, .004, M(0x7e9a5a), 2, 3);
        if (i % 2) P(g, cyl(.022, .022, .14, 6), M(0x6e4f3a), tx, gy + h * .82, tz); } }
      for (let i = 0; i < 4; i++) { const a = r() * PI * 2, d = .6 + r() * .9; R(P(g, slab(s => { s.absarc(0, 0, .16, .4, PI * 2 - .1, false); s.lineTo(0, 0); }, .006, 0, 12), M(0x6f9a50), Math.cos(a) * d, y0 + .01, Math.sin(a) * d), -PI / 2, 0, r() * 6); }
      done(g); g.position.set(sp.x, 0, sp.z); shadows(g); scene.add(g);
    });
  }
  UI.net.on('welcome', safe('springs', springs));

  UI.world2 = { low: (on, fn) => { low = on; try { return fn(); } finally { low = false; } } };   // (grow something in fewer facets: above)
  for (const [name, fn] of Object.entries({ bush, rock, ore, dig, fireBase, pot, pennant, lantern, carvingStone, board, noteMat, sackExtras, plantedTorch, washup, raft, zip, echo })) UI.world2[name] = safe(name, fn);
  })();
