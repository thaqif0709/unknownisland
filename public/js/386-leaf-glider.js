  // ================= The leaf glider, open overhead (flag leafglider) =================
  // As in the "Leaf Glider Study": whenever a frog glides (jump, then hold Space), a giant leaf
  // swings up from its back and opens over its head: a giant heart-shaped leaf, tip
  // forward, arched like a canopy, its stem curling up at the back, a hardwood bar lashed under it
  // with vine, and a vine line from each end of the bar down to a loop in each hand. The frog
  // hangs from the lines, legs dangling and kicking slowly; in a turn the leaf banks into it and
  // the frog leans with it; the leaf's edges ripple in the wind. Landing, it folds away again.
  // Everyone's glide opens it: you, and friends gliding (snapshot pose 2). Posed from finishPose
  // (120), after everything else.
  (() => {
  const LEAF = { RINGS: 12, SEG: 60, ARCH: .3, Y: 2.28, COLOUR: 0x6FA055 };
  const on = () => WG.feature('leafglider');
  const top = soft(LEAF.COLOUR), under = soft(new THREE.Color(LEAF.COLOUR).multiplyScalar(.86).getHex());
  const veinM = soft(new THREE.Color(LEAF.COLOUR).lerp(new THREE.Color(0xF4F1CF), .45).getHex()), woodM = softShared(0x8C6B4A), vineM = softShared(0x5F7A3A);
  under.side = THREE.BackSide;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  function outline(th) {   // the leaf's edge, by angle from the tip
    const c = Math.cos(th);
    const r = 1.25 * (1 - .12 * c) + .25 * Math.pow(Math.max(0, c), 8);
    return r * (1 - .45 * Math.pow(Math.max(0, -c), 14));   // (the notch where the stem joins)
  }
  const bend = (x, z) => -LEAF.ARCH * x * x - .07 * z * z + .05 * z;
  const tube = (pts, r, m) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 4, r, 5), m);
  function make() {
    const g = new THREE.Group(), pos = [0, bend(0, 0), 0], idx = [], edge = [0];
    for (let i = 1; i <= LEAF.RINGS; i++) {
      const f = i / LEAF.RINGS;
      for (let j = 0; j < LEAF.SEG; j++) { const th = j / LEAF.SEG * Math.PI * 2, r = outline(th) * f, x = r * Math.sin(th), z = r * Math.cos(th); pos.push(x, bend(x, z), z); edge.push(f); }
    }
    const at = (i, j) => 1 + (i - 1) * LEAF.SEG + (j % LEAF.SEG);
    for (let j = 0; j < LEAF.SEG; j++) idx.push(0, at(1, j), at(1, j + 1));
    for (let i = 1; i < LEAF.RINGS; i++) for (let j = 0; j < LEAF.SEG; j++) idx.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    if (geo.attributes.normal.getY(0) < 0) { const a = geo.index.array; for (let k = 0; k < a.length; k += 3) { const t = a[k + 1]; a[k + 1] = a[k + 2]; a[k + 2] = t; } geo.computeVertexNormals(); }
    const leafTop = new THREE.Mesh(geo, top), leafUnder = new THREE.Mesh(geo, under);
    g.add(leafTop, leafUnder);
    // the midrib, the veins, the curled stem (one mesh: they never move on their own)
    const onLeaf = (x, z, up = .012) => V(x, bend(x, z) + up, z), parts = [];
    parts.push(tube([-.74, -.4, 0, .5, 1.0, 1.42].map(z => onLeaf(0, z)), .016, veinM));
    for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) {
      const z0 = -.55 + k * .36, th = sx * (.55 + (5 - k) * .32), r1 = outline(th) * .88, ex = r1 * Math.sin(th), ez = r1 * Math.cos(th), pts = [];
      for (let q = 0; q <= 6; q++) { const u = q / 6; pts.push(onLeaf(ex * u, z0 + (ez - z0) * u + Math.sin(u * Math.PI) * .1, .01)); }
      parts.push(tube(pts, .008, veinM));
    }
    parts.push(tube([V(0, bend(0, -.76) + .01, -.76), V(0, .02, -.98), V(0, .2, -1.1), V(0, .34, -1.0), V(0, .3, -.86), V(0, .24, -.9)], .03, vineM));
    // the hardwood bar under it, lashed on with vine
    const barY = -.26, bar = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1.56, 8), woodM); bar.rotation.z = Math.PI / 2; bar.position.set(0, barY, .12); parts.push(bar);
    for (const x of [-.62, 0, .62]) {
      parts.push(tube([V(x, barY, .12), V(x, (barY + bend(x, .12)) / 2, .12), V(x, bend(x, .12) - .004, .12)], .012, vineM));
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(.045, .012, 5, 12), vineM); wrap.position.set(x, barY, .12); wrap.rotation.y = Math.PI / 2; parts.push(wrap);
    }
    for (const m of parts) g.add(m);
    mergeJoint(g, parts);
    // the lines down to the hands, and the loops they hold (posed each frame)
    const lines = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.011, .011, 1, 5), vineM); g.add(m); return m; });
    const loops = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(.05, .013, 5, 12), vineM); g.add(m); return m; });
    shadows(g);
    g.visible = false;
    return { g, geo, base: Float32Array.from(pos), edge, lines, loops, barEnds: [V(-.76, barY, .12), V(.76, barY, .12)] };
  }
  // the leaf's edges ripple in the wind (the outer part only; the ribs stay put)
  function ripple(G, t, gust) {
    const p = G.geo.attributes.position;
    for (let i = 1; i < p.count; i++) {
      const k = Math.max(0, (G.edge[i] - .78) / .22) ** 1.6; if (!k) continue;
      const x = G.base[i * 3], z = G.base[i * 3 + 2];
      p.setY(i, G.base[i * 3 + 1] + k * (.035 + .03 * gust) * Math.sin(t * 9 + x * 3.1 - z * 2.3) + k * .02 * Math.sin(t * 15 + z * 5));
    }
    p.needsUpdate = true; G.geo.computeVertexNormals();
  }
  const smooth = x => x * x * (3 - 2 * x), pop = x => 1 + 2.6 * (x - 1) ** 3 + 1.6 * (x - 1) ** 2;   // (opens with a little overshoot)
  const _h = V(0, 0, 0), _d = V(0, 0, 0), _inv = new THREE.Matrix4(), UP = V(0, 1, 0);
  function pose(av, dt, t) {
    let L = av._leaf;
    if (!L) { if (!av.leafGlide) return; L = av._leaf = { G: make(), k: 0, yaw: av.root.rotation.y, bank: 0, bankV: 0 }; av.root.add(L.G.g); }
    if (L.G.g.parent !== av.root) av.root.add(L.G.g);   // (back on the frog, posed afresh: see the end)
    if (av.leafGlide && L.k === 0 && UI.gliderSound) UI.gliderSound(av);   // (the snap of it opening: 355)
    L.k = Math.max(0, Math.min(1, L.k + dt * (av.leafGlide ? 2.4 : -2.2)));   // (opens in about 0.4 s, with the sound)
    const G = L.G, k = L.k;
    G.g.visible = k > .01;
    if (av.held) { if (k > .3 && av.held.visible) { av.held.visible = false; L.hidHeld = true; } else if (k <= .3 && L.hidHeld) { av.held.visible = !av.swingTool; L.hidHeld = false; } }
    if (!G.g.visible) { L.yaw = av.root.rotation.y; return; }
    // banking into turns (from how fast the frog turns), springy, and the frog leaning with it
    let dy = av.root.rotation.y - L.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); L.yaw = av.root.rotation.y;
    const want = Math.max(-.5, Math.min(.5, -dy / Math.max(dt, 1e-3) * .22)) * k;
    L.bankV += ((want - L.bank) * 7 - L.bankV * 3.4) * dt; L.bank += L.bankV * dt;
    av.root.rotation.z = -L.bank * .3;
    // the leaf: folded on the back, then swung up over the head and spread
    const open = smooth(k), p = pop(k);
    G.g.position.set(0, LEAF.Y - (1 - open) * 1.15, -(1 - open) * .55);
    if (av === hero && fpHid) { G.g.position.y -= .3 * open; G.g.position.z += .25 * open; }   // (in first person: a little lower and ahead, so its edge shows over your view, not only straight up)
    G.g.rotation.set(-1.9 * (1 - open) - av.body.rotation.x * .5, 0, L.bank * 1.3);
    G.g.scale.setScalar(.35 + .65 * Math.max(0, p));
    ripple(G, t, Math.abs(L.bankV) + (1 - open));
    // the frog: arms up to the lines, the body hanging straight, legs dangling and kicking slowly
    const lerp = (a, b) => a + (b - a) * open;
    // (the sideways angle eases from the arms' resting one, not their last: nothing else puts a held arm's back)
    av.armL.rotation.set(lerp(av.armL.rotation.x, -.12), 0, -.18 + (-2.55 + .18) * open);
    av.armR.rotation.set(lerp(av.armR.rotation.x, -.12), 0, .18 + (2.55 - .18) * open);
    av.body.rotation.x = lerp(av.body.rotation.x, .05);
    av.legL.rotation.x = lerp(av.legL.rotation.x, .18 + .14 * Math.sin(t * 1.6)); av.legR.rotation.x = lerp(av.legR.rotation.x, .12 + .14 * Math.sin(t * 1.6 + 2.2));
    if (av.limbs) {
      for (const a of [av.armL, av.armR]) a.userData.elbow.rotation.x = lerp(a.userData.elbow.rotation.x, -.3);
      for (const [l, ph] of [[av.legL, 0], [av.legR, 2.2]]) {
        const u = l.userData, s = Math.sin(t * 1.6 + ph) * .5 + .5;
        u.thigh.rotation.x = lerp(u.thigh.rotation.x, -.1); u.bend.rotation.x = lerp(u.bend.rotation.x, .35 + .18 * s);
        u.ankle.rotation.x = lerp(u.ankle.rotation.x, .55 + .12 * s);   // (toes pointed)
      }
      av.limbs.poncho.rotation.x = lerp(av.limbs.poncho.rotation.x, -.22 - .05 * Math.sin(t * 7));   // blown back
      av.limbs.bagPivot.rotation.x = lerp(av.limbs.bagPivot.rotation.x, -.5 - .1 * Math.sin(t * 3.1));
    }
    // the lines: from each end of the bar down to the hand, in the glider's own space
    av.root.updateMatrixWorld(true);
    _inv.copy(G.g.matrixWorld).invert();
    (av.flip ? [av.armR, av.armL] : [av.armL, av.armR]).forEach((arm, i) => {   // (left end to left hand: a right-handed frog is drawn mirrored, 120)
      lineTo(G, i, _h.set(0, -.42, .01).applyMatrix4((arm.userData.hand || arm).matrixWorld).applyMatrix4(_inv));
      G.lines[i].visible = G.loops[i].visible = k > .6;
    });
    // In first person your own frog is hidden (390), and the leaf with it: so it's lifted off into the
    // world just where it is, and you see it open over your head, its lines coming down to your hands
    if (av === hero && fpHid) scene.attach(G.g);
  }
  // a line from the bar's end i down to h (in the glider's own space), with its loop there
  function lineTo(G, i, h) {
    _d.copy(G.barEnds[i]).sub(h);
    const len = _d.length(), line = G.lines[i];
    line.position.copy(h).addScaledVector(_d, .5); line.scale.set(1, len, 1); line.quaternion.setFromUnitVectors(UP, _d.normalize());
    G.loops[i].position.copy(h); G.loops[i].quaternion.copy(line.quaternion); G.loops[i].rotateX(Math.PI / 2);
  }
  // In first person (391-first-person-hands2.js): the lines down to your own fists instead, [left, right] in the world
  function handsAt(av, pts) {
    const L = av && av._leaf; if (!L || !L.G.g.visible) return;
    const G = L.G; G.g.updateWorldMatrix(true, false); _inv.copy(G.g.matrixWorld).invert();
    pts.forEach((p, i) => lineTo(G, i, _h.copy(p).applyMatrix4(_inv)));
  }
  UI.leafGlider = { on, pose, handsAt };
  })();
