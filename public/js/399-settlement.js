  // ================= The village (flag settlement, S1) =================
  // The site on the Landing's north-east cove (WG.SETTLEMENT) as it grows through its stages (the welcome's
  // `village`, then { t: 'village', stage } as the Landing's quest line is solved):
  //   campfire   a cold ring of stones and two driftwood logs: somebody was here once
  //   camp       its fire burns for good (that's the island's fire RULES.SETTLEMENT.FIRE_ID, drawn by
  //              140-fires.js), with log seats round it
  //   settlement more seats, a lean-to and a pile of driftwood
  //   village    lantern posts about the place, lit for good (the whole village is clear of fog)
  //   home       strings of bunting between some of them, and the Tidewife's lantern eye on a post by the fire
  // Press V by a seat and you sit on it, facing the fire. The map marks the village once you've
  // been there.
  const village = { stage: null, group: null, seats: [], blockers: [], halos: [], seenKey: null, seen: false };
  const villageRules = () => RULES.SETTLEMENT, VSITE = WG.SETTLEMENT;
  const villageIx = s => villageRules().STAGES.indexOf(s);
  const villageHas = s => village.stage != null && villageIx(village.stage) >= villageIx(s);
  const vDriftM = softShared(0x77695C), vDriftDk = softShared(0x5A4E44), vAshM = softShared(0x3E3833), vClothM = softShared(0xB9A784);
  const vFlagMs = [0xC4574F, 0xE0A33A, 0x5F7FA8, 0x7C9A6B].map(c => softShared(c));
  const vLampGlow = new THREE.MeshBasicMaterial({ color: 0xFFD27A });

  function villageBuild() {
    if (village.group) { scene.remove(village.group); village.group = null; }
    UI.blockers = UI.blockers.filter(o => !village.blockers.includes(o));
    village.blockers = []; village.seats = []; village.halos = [];
    if (!WG.feature('settlement') || village.stage == null || typeof BK === 'undefined') return;
    const { M, V, add, def, taperTube, plank, rock } = BK, g = new THREE.Group();
    const y = (x, z) => groundAt(x, z);
    const block = (x, z, r) => village.blockers.push({ type: 'village', state: {}, x, z, r });
    const lamps = [], halos = [];   // (kept out of the bake, so they glow)
    // the lantern posts spread out as the village grows (RULES.SETTLEMENT.LANTERN_SPREAD)
    const spread = villageRules().LANTERN_SPREAD[village.stage] || 1;
    const posts = VSITE.lanterns.map(l => ({ x: VSITE.x + (l.x - VSITE.x) * spread, z: VSITE.z + (l.z - VSITE.z) * spread }));
    const log = (x, z, rotY, len, r, m, lift = 0) => {   // a log lying on the ground
      const q = add(g, new THREE.CylinderGeometry(r, r * 1.08, len, 9), m, [x, y(x, z) + r * .85 + lift, z]);
      q.rotation.set(0, rotY, Math.PI / 2, 'YXZ'); return q;
    };
    // the fire's ring: cold stones and ash until Camp (after that, the fire itself draws it)
    if (!villageHas('camp')) {
      const f = VSITE.fire;
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; rock(g, V(f.x + Math.sin(a) * .62, y(f.x, f.z) + .06, f.z + Math.cos(a) * .62), .42, i % 2 ? M.stone2 : M.stone, 30 + i); }
      add(g, new THREE.CylinderGeometry(.5, .52, .04, 14), vAshM, [f.x, y(f.x, f.z) + .02, f.z]);
      log(f.x, f.z, .6, .9, .07, vAshM, .02); log(f.x, f.z, -.7, .8, .06, vAshM, .05);
      block(f.x, f.z, .75);
      // two driftwood logs left lying where seats will be
      for (const s of VSITE.seats.slice(0, 2)) log(s.x, s.z, s.face + .5, 1.3, .17, vDriftM);
    }
    // log seats round the fire, tangent to it, so you sit facing in
    const n = villageHas('settlement') ? villageRules().SEATS.settlement : villageHas('camp') ? villageRules().SEATS.camp : 0;
    for (const s of VSITE.seats.slice(0, n)) {
      log(s.x, s.z, s.face, 1.5, .2, vDriftM);   // (lying across the line to the fire)
      village.seats.push(s);
    }
    if (villageHas('settlement')) {
      // a lean-to: two crossed poles at each end, a ridge, and a sloped roof of sail and planks
      const L = VSITE.leanto, f = L.face, fx = Math.sin(f), fz = Math.cos(f), sx = Math.cos(f), sz = -Math.sin(f), gy = y(L.x, L.z);
      const P = (side, fwd, h) => V(L.x + sx * side + fx * fwd, gy + h, L.z + sz * side + fz * fwd);
      for (const side of [-1.3, 1.3]) { taperTube(g, [P(side, -1, 0), P(side, .1, 1.7)], .07, .05, M.wood2); taperTube(g, [P(side, .9, 0), P(side, .1, 1.7)], .07, .05, M.wood2); }
      taperTube(g, [P(-1.5, .1, 1.72), P(1.5, .1, 1.72)], .06, .06, M.wood2);
      const roof = add(g, new THREE.BoxGeometry(2.9, .05, 2.2), vClothM, [L.x + fx * -.42, gy + 1.05, L.z + fz * -.42]);
      roof.rotation.set(-.9, f, 0, 'YXZ');
      for (let i = 0; i < 4; i++) plank(g, [L.x + sx * (i - 1.5) * .7 + fx * -.5, gy + .9, L.z + sz * (i - 1.5) * .7 + fz * -.5], [.24, .06, 1.9], [-.9, f, 0], i % 2 ? vDriftDk : vDriftM);
      block(L.x - fx * .3, L.z - fz * .3, 1.2);
      // a pile of driftwood, ready to burn
      const D = VSITE.pile;
      for (let i = 0; i < 6; i++) log(D.x + (i % 3 - 1) * .3, D.z + (i % 2) * .15, .4 + (i % 3) * .2, 1.3 + (i % 2) * .3, .13, i % 2 ? vDriftDk : vDriftM, Math.floor(i / 3) * .22);
      block(D.x, D.z, .9);
    }
    if (villageHas('village')) {
      // lantern posts about the place (not a ring), each with a lamp, lit for good
      for (const l of posts) {
        const gy = y(l.x, l.z);
        taperTube(g, [V(l.x, gy, l.z), V(l.x, gy + 1.9, l.z)], .08, .06, M.wood2);
        taperTube(g, [V(l.x, gy + 1.85, l.z), V(l.x + .35, gy + 1.85, l.z)], .04, .04, M.wood2);
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, new THREE.BoxGeometry(.03, .28, .03), M.wood, [l.x + .35 + dx * .11, gy + 1.62, l.z + dz * .11]);   // an open frame
        add(g, new THREE.BoxGeometry(.26, .03, .26), M.wood, [l.x + .35, gy + 1.48, l.z]);
        lamps.push(add(g, new THREE.BoxGeometry(.17, .2, .17), vLampGlow, [l.x + .35, gy + 1.62, l.z]));
        halos.push([l.x + .35, gy + 1.62, l.z]);
        add(g, new THREE.ConeGeometry(.2, .14, 4), M.wood2, [l.x + .35, gy + 1.83, l.z]).rotation.y = Math.PI / 4;
        block(l.x, l.z, .25);
      }
    }
    if (villageHas('home')) {
      // bunting in a few loose strings between posts (VSITE.bunting): a gateway down to the sea, and one by the lean-to
      const Ls = posts;
      for (const [i, j] of VSITE.bunting) {
        const a = Ls[i], b = Ls[j], ya = y(a.x, a.z) + 1.8, yb = y(b.x, b.z) + 1.8, span = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(4, Math.round(span / .9));
        for (let k = 1; k < n; k++) {
          const t = k / n, sag = Math.sin(t * Math.PI) * span * .07, px2 = a.x + (b.x - a.x) * t, pz2 = a.z + (b.z - a.z) * t, py2 = ya + (yb - ya) * t - sag;
          const flag = add(g, new THREE.ConeGeometry(.12, .3, 3), vFlagMs[(i + k) % 4], [px2, py2 - .14, pz2]);
          flag.rotation.set(Math.PI, Math.atan2(b.x - a.x, b.z - a.z), 0);
        }
        taperTube(g, [V(a.x, ya, a.z), V((a.x + b.x) / 2, (ya + yb) / 2 - span * .07, (a.z + b.z) / 2), V(b.x, yb, b.z)], .012, .012, M.bone);
      }
      // the Tidewife's lantern eye, on a post by the fire: the village's trophy
      const T = VSITE.trophy, gy = y(T.x, T.z);
      taperTube(g, [V(T.x, gy, T.z), V(T.x, gy + 1.4, T.z)], .09, .07, M.wood2);
      lamps.push(add(g, def(.24, .24, .24, 7, 2), M.glow, [T.x, gy + 1.62, T.z]));
      halos.push([T.x, gy + 1.62, T.z]);
      for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; taperTube(g, [V(T.x + Math.sin(a) * .27, gy + 1.38, T.z + Math.cos(a) * .27), V(T.x + Math.sin(a) * .3, gy + 1.62, T.z + Math.cos(a) * .3), V(T.x, gy + 1.92, T.z)], .02, .015, M.black); }
      block(T.x, T.z, .3);
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    bake(g, lamps);
    lamps.forEach(q => { q.castShadow = false; noInk.add(q); });
    for (const [x, hy, z] of halos) {   // a soft glow round each lamp, stronger at night
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: carveGlowTex, color: 0xFFC66A, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5 }));
      h.position.set(x, hy, z); h.scale.set(1.6, 1.6, 1); noInk.add(h); g.add(h); village.halos.push(h);
    }
    scene.add(g); village.group = g;
    UI.blockers.push(...village.blockers);
  }

  // Seats: you can stand on one, and V beside one sits you on it, facing the fire (380-jumping.js asks).
  const seatNear = (x, z, r) => village.seats.find(s => Math.hypot(s.x - x, s.z - z) < r);
  UI.floorAt = (x, z) => (seatNear(x, z, .55) ? villageRules().SEAT_TOP : null);
  UI.seatSnap = () => {
    const s = seatNear(px, pz, 1.4);
    if (!s) return;
    px = s.x; pz = s.z; face = s.face; hop.y = hop.floor = villageRules().SEAT_TOP;
  };

  UI.net.on('welcome', m => {
    village.stage = m.village ? m.village.stage : null;
    village.seenKey = `ui-village-seen-${m.island ? m.island.id : 0}`;
    try { village.seen = localStorage.getItem(village.seenKey) === '1'; } catch (e) { village.seen = false; }
    layoutReady.then(villageBuild);
  });
  UI.net.on('village', m => { village.stage = m.stage; villageBuild(); });
  UI.onFrame(() => {   // the lamps' halos: faint by day, full at night
    if (!village.halos.length) return;
    const k = .25 + .75 * WG.nightFactor(t);
    for (const h of village.halos) h.material.opacity = k * .75;
  });
  UI.onFrame(() => {   // been there: the map shows it from now on
    if (village.seen || village.stage == null || state !== 'play' || Math.hypot(px - VSITE.x, pz - VSITE.z) > villageRules().SIZE[village.stage][1] + 8) return;
    village.seen = true;
    try { localStorage.setItem(village.seenKey, '1'); } catch (e) {}
  });
  UI.mapLayers.push({
    draw(g, at, dotScale) {
      if (!village.seen || village.stage == null) return;
      const [cx, cy] = at(VSITE.x, VSITE.z);
      markerShape(g, 'village', cx + 9 * dotScale, cy - 8 * dotScale, dotScale * 1.3);
    },
  });
  if (window.__dbg) __dbg.village = () => ({ stage: village.stage, seats: village.seats.length, built: !!village.group, blockers: village.blockers.length, seen: village.seen });
