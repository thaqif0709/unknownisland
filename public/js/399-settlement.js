  // ================= The village (flag settlement, S1) =================
  // The site on the Landing's north-east cove (WG.SETTLEMENT) as it grows through its stages (the welcome's
  // `village`, then { t: 'village', stage } as the Landing's quest line is solved):
  //   campfire   a cold ring of stones and two driftwood logs: somebody was here once
  //   camp       its fire burns for good (that's the island's fire RULES.SETTLEMENT.FIRE_ID, drawn by
  //              140-fires.js), with log seats round it
  //   settlement more seats and a lean-to
  //   village    lantern posts about the place, lit for good (the whole village is clear of fog)
  //   home       a string of fairy lights between two of them, and the Tidewife's lantern eye on a post by the fire
  // Press V by a seat and you sit on it, facing the fire. The map marks the village once you've
  // been there.
  const village = { stage: null, group: null, seats: [], blockers: [], halos: [], pools: [], lampSpots: [], lights: [], seenKey: null, seen: false };
  const villageRules = () => RULES.SETTLEMENT, VSITE = WG.SETTLEMENT;
  // inside the village (as the server's atVillage): warm, and no dread, from Camp on
  UI.inVillage = (x, z) => { if (!WG.feature('settlement') || !village.stage) return false; const r = (villageRules().SIZE[village.stage] || [0])[0]; return r > 0 && Math.hypot(x - VSITE.x, z - VSITE.z) < r; };
  const villageIx = s => villageRules().STAGES.indexOf(s);
  const villageHas = s => village.stage != null && villageIx(village.stage) >= villageIx(s);
  const vDriftM = softShared(0x77695C), vDriftDk = softShared(0x5A4E44), vAshM = softShared(0x3E3833), vClothM = softShared(0xB9A784);
  const vFairyCols = [0xFFD98A, 0xFFB86B, 0xFFE9B8].map(c => new THREE.Color(c));
  const vFairyMs = vFairyCols.map(c => new THREE.MeshBasicMaterial({ color: c.clone() }));   // (their colour is set each frame: dim by day, bright at night)
  const vLampGlow = new THREE.MeshBasicMaterial({ color: 0xFFC46B });

  function villageBuild() {
    if (village.group) { scene.remove(village.group); village.group = null; UI.solidTops.set('village', null); }
    UI.blockers = UI.blockers.filter(o => !village.blockers.includes(o));
    village.blockers = []; village.seats = []; village.halos = []; village.pools = []; village.lampSpots = []; village.lights = [];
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
      // the lean-to: big enough for the whole village to sleep under. Crossed poles at each end,
      // lashed with rope, carry a ridge; rafters run from it down to the ground behind, with two
      // purlins across, under a patched sailcloth weighed down with driftwood planks and a few palm
      // fronds; stones hold its foot. A woven wattle wall closes the windward end, guy ropes run to
      // stakes, and inside are a reed mat with a bed for each villager, a lantern and a pot hung from the
      // ridge, a water gourd on a pole; firewood stacked outside the wall, a crate and a barrel by the door.
      const L = VSITE.leanto, f = L.face, fx = Math.sin(f), fz = Math.cos(f), sx = Math.cos(f), sz = -Math.sin(f), gy = y(L.x, L.z);
      const xz = (side, fwd) => [L.x + sx * side + fx * fwd, L.z + sz * side + fz * fwd];
      const P = (side, fwd, h) => { const [x, z] = xz(side, fwd); return V(x, gy + h, z); };   // (from the middle's ground)
      const Pg = (side, fwd, h) => { const [x, z] = xz(side, fwd); return V(x, y(x, z) + h, z); };   // (from the ground right there)
      const W = 2.75, R = .15, H = 2.8, B = -2.25;   // half its width (room for five asleep side by side: villagerLeanto); the ridge (forward, up); where the roof meets the ground behind
      const slope = Math.atan2(H, R - B), roofLen = Math.hypot(H, R - B), nF = -Math.sin(slope), nH = Math.cos(slope);
      const onRoof = (side, t, lift = 0) => P(side, R + (B - R) * t + nF * lift, H * (1 - t) + .04 + nH * lift);   // t: 0 at the ridge, 1 at the ground
      const roofH = fwd => H * (fwd - B) / (R - B);   // how high the roof is over a spot inside
      const ropeM = softShared(0x9B815D), patchM = softShared(0x8E7A5C), seamM = softShared(0x6E5E48), frondM = softShared(0x6E8A4A), frondDk = softShared(0x55703A);
      const matM = softShared(0xA48A5E), matDk = softShared(0x7D6646), potM = softShared(0x3B3532), gourdM = softShared(0xC2A15A);
      const lash = (p, r = .1) => { for (let k = 0; k < 3; k++) { const t = add(g, new THREE.TorusGeometry(r + k * .006, .016, 5, 12), ropeM, [p.x, p.y - .05 + k * .05, p.z]); t.rotation.set(Math.PI / 2 + (k - 1) * .5, f + k * .7, 0, 'YXZ'); } };
      // the end frames: two poles crossed over the ridge, lashed where they cross
      for (const side of [-W, W]) {
        const top = P(side, R, H), back = Pg(side, B - .1, 0), front = Pg(side, 1.35, 0);
        taperTube(g, [back, top, top.clone().lerp(back, -.14)], .085, .06, M.wood2);
        taperTube(g, [front, top, top.clone().lerp(front, -.14)], .085, .06, M.wood2);
        lash(top, .11);
      }
      // the ridge, the rafters down to the ground behind, and two purlins across them
      taperTube(g, [P(-W - .45, R, H + .03), P(W + .45, R, H + .03)], .08, .07, M.wood2);
      for (const side of [-1.05, 0, 1.05]) { taperTube(g, [P(side, R, H), Pg(side, B, 0)], .06, .055, M.wood2); lash(P(side, R, H + .02), .09); }
      for (const t of [.36, .7]) taperTube(g, [onRoof(-W - .2, t, .07), onRoof(W + .2, t, .07)], .045, .045, vDriftDk);
      // the sailcloth, its patches and seams, and the planks and fronds weighing it down
      const sheet = (side, t, w, len, m, lift) => { const c = onRoof(side, t, lift), q = add(g, new THREE.BoxGeometry(w, .035, len), m, [c.x, c.y, c.z]); q.rotation.set(-slope, f, 0, 'YXZ'); return q; };
      sheet(0, .5, 2 * W + .5, roofLen + .15, vClothM, .13);
      for (const [side, t, w, len] of [[-1.3, .3, .8, .6], [.85, .62, 1.0, .7], [1.75, .2, .55, .45], [-.3, .82, .7, .4]]) sheet(side, t, w, len, patchM, .155);
      for (const side of [-.75, .8]) sheet(side, .5, .025, roofLen + .1, seamM, .152);
      for (let i = 0; i < 6; i++) {
        const side = -W + .35 + i * (2 * W - .7) / 5 + .08 * Math.sin(i * 2.3), c = onRoof(side, .48 + .04 * Math.sin(i * 1.7), .2);
        const q = add(g, new THREE.BoxGeometry(.24 + (i % 3) * .03, .055, roofLen * (.82 + .06 * Math.sin(i)), 2, 1, 3), i % 2 ? vDriftDk : vDriftM, [c.x, c.y, c.z]);
        q.rotation.set(-slope, f + .05 * Math.sin(i * 3.1), .04 * Math.sin(i * 1.3), 'YXZ');
      }
      for (const [side, t, turn] of [[-1.55, .42, .3], [.3, .34, -.25], [1.4, .5, .15]]) {   // palm fronds thrown over the top
        const c = onRoof(side, t, .26), q = add(g, def(.3, .03, .95, 11 + Math.round(side * 10), 1), frondM, [c.x, c.y, c.z]); q.rotation.set(-slope, f + turn, 0, 'YXZ');
        for (const k of [-1, 1]) { const e = add(g, new THREE.BoxGeometry(.5, .012, .07), frondDk, [c.x, c.y + .02, c.z]); e.rotation.set(-slope, f + turn + k * .5, 0, 'YXZ'); }
      }
      // a flap of cloth hanging off the ridge at the front, tied at each end
      const flap = add(g, new THREE.BoxGeometry(2 * W + .3, .32, .03), vClothM, [P(0, R + .1, H - .12).x, gy + H - .12, P(0, R + .1, H - .12).z]); flap.rotation.set(.12, f, 0, 'YXZ');
      for (const side of [-W + .2, 0, W - .2]) { const c = P(side, R + .12, H - .27); add(g, new THREE.SphereGeometry(.04, 6, 4), ropeM, [c.x, c.y, c.z]); }
      // stones along its foot behind, holding the cloth down
      for (let i = 0; i < 7; i++) { const side = -W + i * (2 * W) / 6, c = Pg(side, B - .05, .08); rock(g, c, .38 + (i % 3) * .07, i % 2 ? M.stone2 : M.stone, 60 + i); }
      // guy ropes from the ridge's ends to stakes
      for (const k of [-1, 1]) {
        const stake = Pg(k * (W + 1.05), R + .5, 0);
        taperTube(g, [stake.clone().setY(stake.y - .05), stake.clone().setY(stake.y + .32)], .035, .025, M.wood2);
        taperTube(g, [P(k * (W + .4), R, H + .03), stake.clone().setY(stake.y + .28)], .013, .013, ropeM);
      }
      // the woven wattle wall at the windward end: upright sticks and withies through them
      for (let fwd = B + .3; fwd <= R - .05; fwd += .26) { const h = roofH(fwd) - .1; if (h > .15) taperTube(g, [Pg(-W + .06, fwd, 0), P(-W + .06, fwd, h)], .026, .02, vDriftDk); }
      for (const h of [.3, .75, 1.2, 1.65]) { const from = B + h * (R - B) / H + .12; if (from < R - .1) taperTube(g, [P(-W + .03, from, h), P(-W + .1, (from + R) / 2, h + .03), P(-W + .03, R - .05, h)], .022, .022, M.wood2); }
      // inside: a reed mat with a border, and a bed for each villager on it: a blanket laid out, its
      // end turned back, and a rolled pillow at the back (they sleep side by side, heads to the back)
      const mat = add(g, new THREE.BoxGeometry(2 * W - .3, .03, 2.1), matM, [P(0, -.6, .02).x, gy + .02, P(0, -.6, .02).z]); mat.rotation.y = f;
      for (const fwd of [-1.62, .42]) { const c = P(0, fwd, .04); plank(g, [c.x, c.y, c.z], [2 * W - .3, .015, .07], [0, f, 0], matDk); }
      for (let i = -8; i <= 8; i++) { const c = P(i * .3, -.6, .04); plank(g, [c.x, c.y, c.z], [.02, .012, 2.0], [0, f, 0], matDk); }   // (the weave)
      [0x8A4B3C, 0x5C6E7A, 0xB08A3E, 0x6E7F4E, 0x7A5A78].forEach((col, i) => {
        const side = (i - 2) * .9, m = softShared(col), c = P(side, -.75, .06);
        plank(g, [c.x, c.y, c.z], [.74, .04, 1.3], [0, f, 0], m);
        const fold = P(side, -.18, .09); plank(g, [fold.x, fold.y, fold.z], [.74, .05, .22], [0, f, 0], m);   // (turned back at the foot)
        const pl = P(side, -1.45, .15), pillow = add(g, new THREE.CylinderGeometry(.12, .12, .62, 10), matDk, [pl.x, pl.y, pl.z]); pillow.rotation.set(0, f, Math.PI / 2, 'YXZ');
        for (const k of [-.2, .2]) { const b = P(side + k, -1.45, .15), t = add(g, new THREE.TorusGeometry(.125, .013, 5, 12), ropeM, [b.x, b.y, b.z]); t.rotation.set(0, f + Math.PI / 2, 0, 'YXZ'); }
      });
      // a lantern and a pot hung from the ridge, a gourd on the front pole
      const hang = (side, drop) => { const a = P(side, R, H - .05), b = P(side, R, H - drop); taperTube(g, [a, b], .01, .01, ropeM); return b; };
      { const c = hang(.95, .55); add(g, new THREE.BoxGeometry(.18, .24, .18), M.black, [c.x, c.y - .12, c.z]); add(g, new THREE.BoxGeometry(.13, .18, .13), softShared(0xD9B26A), [c.x, c.y - .12, c.z]); add(g, new THREE.ConeGeometry(.15, .1, 4), M.black, [c.x, c.y + .02, c.z]).rotation.y = f + Math.PI / 4; }
      { const c = hang(-.95, .7); add(g, new THREE.CylinderGeometry(.16, .12, .22, 10), potM, [c.x, c.y - .14, c.z]); add(g, new THREE.TorusGeometry(.16, .015, 5, 12), potM, [c.x, c.y - .03, c.z]).rotation.x = Math.PI / 2; }
      { const c = Pg(W, 1.1, .95); add(g, def(.11, .15, .11, 5, 1), gourdM, [c.x + sx * .1, c.y, c.z + sz * .1]); add(g, new THREE.SphereGeometry(.08, 7, 5), gourdM, [c.x + sx * .1, c.y + .17, c.z + sz * .1]); }
      // firewood stacked outside the wattle wall, and a crate and a barrel by the door
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
        const c = Pg(-W - .45 + (i - (3 - row) / 2) * .19, -1.0, .1 + row * .17), q = add(g, new THREE.CylinderGeometry(.09, .1, 1.15 - row * .1, 7), (i + row) % 2 ? vDriftDk : vDriftM, [c.x, c.y, c.z]);
        q.rotation.set(Math.PI / 2, f, 0, 'YXZ');
      }
      { const c = Pg(-W + .6, 1.05, .2); add(g, new THREE.BoxGeometry(.55, .4, .45), M.wood, [c.x, c.y, c.z]).rotation.y = f + .2; plank(g, [c.x, c.y + .21, c.z], [.6, .04, .5], [0, f + .2, 0], M.wood2); }
      { const c = Pg(W - .6, 1.0, .3); add(g, new THREE.CylinderGeometry(.24, .22, .6, 12), vDriftM, [c.x, c.y, c.z]); for (const h of [-.18, .18]) add(g, new THREE.TorusGeometry(.24, .02, 5, 14), M.black, [c.x, c.y + h, c.z]).rotation.x = Math.PI / 2; }
      // solid where it meets the ground (the inside under the ridge stays open to walk into)
      for (let i = 0; i < 5; i++) { const [x, z] = xz((i - 2) * (W - .5) / 2, B + .25); block(x, z, .6); }
      for (const fwd of [-1.5, -.6]) { const [x, z] = xz(-W, fwd); block(x, z, .45); }
      for (const side of [-W, W]) { const [x, z] = xz(side, 1.3); block(x, z, .15); }
      { const [x, z] = xz(-W - .45, -1.0); block(x, z, .55); }
    }
    if (villageHas('village')) {
      // lantern posts about the place (not a ring), each a tall post with a crooked arm and a warm
      // lamp hanging from it, lit for good (and lending light to the ground round it at night)
      for (const l of posts) {
        const gy = y(l.x, l.z), H = 2.8, ax = l.x + .5, top = gy + H;
        taperTube(g, [V(l.x, gy, l.z), V(l.x, gy + H * .55, l.z), V(l.x - .02, top, l.z)], .1, .065, M.wood2);
        taperTube(g, [V(l.x - .02, top - .1, l.z), V(l.x + .25, top + .08, l.z), V(ax, top - .04, l.z)], .045, .035, M.wood2);   // the crooked arm
        taperTube(g, [V(ax, top - .04, l.z), V(ax, top - .22, l.z)], .012, .012, M.black);   // the hook
        const ly = top - .5;
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, new THREE.BoxGeometry(.035, .36, .035), M.black, [ax + dx * .14, ly, l.z + dz * .14]);   // an iron frame
        add(g, new THREE.BoxGeometry(.33, .04, .33), M.black, [ax, ly - .19, l.z]);
        const glass = vLampGlow.clone();   // (its own, so each lamp can be lit at its own moment)
        lamps.push(add(g, new THREE.BoxGeometry(.24, .3, .24), glass, [ax, ly, l.z]));
        halos.push([ax, ly, l.z]);
        village.lights.push({ mats: [glass], cols: [vLampGlow.color], halo: halos.length - 1, pool: village.lampSpots.length, spotPos: { x: ax, z: l.z, y: ly } });
        add(g, new THREE.ConeGeometry(.26, .18, 4), M.wood2, [ax, ly + .27, l.z]).rotation.y = Math.PI / 4;
        village.lampSpots.push({ x: ax, z: l.z, y: ly });
        block(l.x, l.z, .25);
      }
    }
    if (villageHas('home')) {
      // strings of fairy lights between posts (VSITE.bunting): small warm bulbs on a sagging wire,
      // dim by day, glowing and twinkling at night (kept out of the bake, like the lamps)
      const Ls = posts;
      village.lights.push({ mats: vFairyMs, fairy: true });
      for (const [i, j] of VSITE.bunting) {
        const a = Ls[i], b = Ls[j], ya = y(a.x, a.z) + 2.25, yb = y(b.x, b.z) + 2.25, span = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(6, Math.round(span / .42));
        for (let k = 1; k < n; k++) {
          const t = k / n, sag = Math.sin(t * Math.PI) * span * .08;
          const bulb = add(g, new THREE.SphereGeometry(.055, 8, 6), vFairyMs[k % vFairyMs.length], [a.x + (b.x - a.x) * t, ya + (yb - ya) * t - sag - .06, a.z + (b.z - a.z) * t]);
          lamps.push(bulb);
        }
        const wire = []; for (let k = 0; k <= 16; k++) { const t = k / 16; wire.push(V(a.x + (b.x - a.x) * t, ya + (yb - ya) * t - Math.sin(t * Math.PI) * span * .08, a.z + (b.z - a.z) * t)); }
        taperTube(g, wire, .01, .01, M.black);   // (the wire hangs in the same smooth curve as its bulbs)
      }
      if (WG.feature('trophy')) {   // the Tidewife's lantern eye, on a post by the fire: the village's trophy (flag trophy: off until it's redrawn)
        const T = VSITE.trophy, gy = y(T.x, T.z);
        taperTube(g, [V(T.x, gy, T.z), V(T.x, gy + 1.4, T.z)], .09, .07, M.wood2);
        const eye = M.glow.clone();
        lamps.push(add(g, def(.24, .24, .24, 7, 2), eye, [T.x, gy + 1.62, T.z]));
        halos.push([T.x, gy + 1.62, T.z]);
        village.lights.push({ mats: [eye], cols: [M.glow.color], emis: [M.glow.emissiveIntensity], halo: halos.length - 1 });
        for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; taperTube(g, [V(T.x + Math.sin(a) * .27, gy + 1.38, T.z + Math.cos(a) * .27), V(T.x + Math.sin(a) * .3, gy + 1.62, T.z + Math.cos(a) * .3), V(T.x, gy + 1.92, T.z)], .02, .015, M.black); }
        block(T.x, T.z, .3);
      }
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    bake(g, lamps);
    lamps.forEach(q => { q.castShadow = false; noInk.add(q); });
    for (const [x, hy, z] of halos) {   // a soft glow round each lamp, stronger at night
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: carveGlowTex, color: 0xFFC66A, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5 }));
      h.position.set(x, hy, z); h.scale.set(2.6, 2.6, 1); h.userData.base = 2.6; noInk.add(h); g.add(h); village.halos.push(h);
    }
    for (const sp of village.lampSpots) {   // a warm pool of light on the ground under each lamp, at night
      const pool = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), new THREE.MeshBasicMaterial({ map: carveGlowTex, color: 0xFFB25A, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(sp.x, groundAt(sp.x, sp.z) + .06, sp.z); pool.renderOrder = 2;
      noInk.add(pool); g.add(pool); village.pools.push(pool);
    }
    if (villageHas('camp')) village.lights.push({ fire: true });   // the central fire flares up after dark too
    const dark = villageDark(), now = performance.now();
    for (const L of village.lights) { L.k = villageLevel(); L.on = L.want = dark; L.at = now; L.cols = L.cols || []; L.mats = L.mats || []; }   // (as it should be now: no waiting when it's just been built)
    village.dark = dark;
    scene.add(g); village.group = g; UI.solidTops.set('village', g);   // (how high it stands, to glide over and land on: 381)
    UI.blockers.push(...village.blockers);
  }

  // Seats: you can stand on one, and V beside one sits you on it, facing the fire (380-jumping.js asks).
  const seatNear = (x, z, r) => { let best = null, bd = r; for (const s of village.seats.concat(projs.seats || [])) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } } return best; };   // (the village's log seats and the Cooking Shelter's stools)
  const seatTop = s => (s.top != null ? s.top : villageRules().SEAT_TOP);
  // the lamps lend themselves to the fires' light pool at night (390-loop.js: the nearest lit things get a real light)
  const allLights = () => projs.lights.length ? village.lights.concat(projs.lights) : village.lights;   // (the village's, and the lanterns on its buildings)
  UI.villageLamps = () => allLights().filter(L => L.spotPos && L.k > .5).map(L => L.spotPos);   // (only the lit ones)
  // How the central fire burns, 0.3 (low embers, by day) to 1 (after dark): 390-loop.js scales it.
  UI.villageFireLevel = () => { const L = village.lights.find(q => q.fire); return L ? .3 + .7 * L.k : 1; };
  UI.floorAt = (x, z) => { const s = seatNear(x, z, .55); return s && Math.hypot(s.x - x, s.z - z) < (s.top != null ? .3 : .55) ? seatTop(s) : null; };   // (a stool is smaller than a log)
  // One to a seat: a seat someone's sitting on (a friend, or a villager) is taken.
  const seatTaken = s => {
    let taken = false;
    remotes.forEach(r => { if (r.av.sitting && Math.hypot(r.av.root.position.x - s.x, r.av.root.position.z - s.z) < .4) taken = true; });
    const bench = VSITE.piano && Math.hypot(VSITE.piano.bench.x - s.x, VSITE.piano.bench.z - s.z) < .1;   // (the piano's bench: Reed gets up for you, S9)
    if (!taken && !bench && UI.villagersSeated) for (const [x, z] of UI.villagersSeated()) if (Math.hypot(x - s.x, z - s.z) < .4) { taken = true; break; }
    return taken;
  };
  UI.seatSnap = () => {
    let best = null, bd = 1.4, any = false;
    for (const q of village.seats.concat(projs.seats || [])) { const d = Math.hypot(q.x - px, q.z - pz); if (d >= bd) continue; if (seatTaken(q)) { any = true; continue; } bd = d; best = q; }
    if (!best) { if (any) toast('Someone’s already sitting there.'); return; }   // (you sit down where you are)
    px = best.x; pz = best.z; face = best.face; hop.y = hop.floor = seatTop(best);
  };

  UI.net.on('welcome', m => {
    village.stage = m.village ? m.village.stage : null;
    village.seenKey = `ui-village-seen-${m.island ? m.island.id : 0}`;
    try { village.seen = localStorage.getItem(village.seenKey) === '1'; } catch (e) { village.seen = false; }
    layoutReady.then(villageBuild);
  });
  UI.net.on('village', m => { village.stage = m.stage; villageBuild(); });
  // The village's lights (the lamp posts, the fairy lights, the trophy's eye and the fire) come on
  // when it's dark (night, rain, a fog storm) and go out by day, each at its own moment within
  // LIGHT_SPREAD s, catching with a little flicker, so the place lights up bit by bit.
  const LIGHT_SPREAD = 10, LIGHT_FADE = .7, LAMP_OFF = new THREE.Color(0x4A3B2C);
  // How lit the village's lights should be: 1 after dark; in rain or a fog storm by day only a little
  // (DAY_GLOW: you can see they're on, but they don't light the ground round them up like at night);
  // 0 in fair daylight.
  const DAY_GLOW = .3;
  function villageLevel() { return WG.nightFactor(t) > .35 ? 1 : inGame() && (env.rain || env.fogStorm) ? DAY_GLOW : 0; }
  function villageDark() { return villageLevel() > 0; }
  UI.onFrame(dt => {
    if (!village.lights.length && !projs.lights.length) return;
    const now = performance.now(), level = villageLevel(), dark = level > 0;
    village.dark = dark;
    const flick = 1 + Math.sin(now / 260) * .04, now2 = now / 1000;
    for (const L of allLights()) {
      if (L.want !== dark) { L.want = dark; L.at = now + Math.random() * LIGHT_SPREAD * 1000; }   // it's turned: this light gets its own moment to follow
      if (L.on !== L.want && now >= L.at) L.on = L.want;
      const goal = L.on ? level : 0, step = dt / LIGHT_FADE;   // (towards how lit it should be now)
      L.k = L.k < goal ? Math.min(goal, L.k + step) : Math.max(goal, L.k - step);
      // catching: a few quick flickers on the way up
      const k = L.on && L.k < level ? L.k * (.55 + .45 * Math.abs(Math.sin(now2 * 31 + L.k * 9))) : L.k;
      if (L.fairy) vFairyMs.forEach((m, i) => m.color.copy(LAMP_OFF).lerp(vFairyCols[i], k * (.82 + .18 * Math.sin(now2 * 2.3 + i * 2.1))));   // twinkling, a little out of step
      else L.mats.forEach((m, i) => m.color.copy(LAMP_OFF).lerp(L.cols[i], k));
      if (L.emis) L.mats.forEach((m, i) => { m.emissiveIntensity = L.emis[i] * k; });   // (a glowing glass stops glowing by day)
      if (L.flame) L.flame.visible = k > .08;
      if (L.haloMesh) L.haloMesh.material.opacity = .11 * k * flick;
      if (L.glow) L.glow.material.opacity = k * .8 * flick;
      if (L.halo != null && village.halos[L.halo]) village.halos[L.halo].material.opacity = k * .95 * flick;
      if (L.pool != null && village.pools[L.pool]) village.pools[L.pool].material.opacity = k * .55 * flick;
    }
  });
  // A lit lamp's glow shrinks with distance like anything else, so far off it would vanish to a dot:
  // past GLOW_NEAR m it grows back a little, so the village twinkles from across the island at night.
  const GLOW_NEAR = 14, glowAt = new THREE.Vector3();
  UI.onFrame(() => {
    if (!village.dark && !allLights().some(L => L.k > 0)) return;
    const size = h => { h.getWorldPosition(glowAt); const d = glowAt.distanceTo(camera.position), k = Math.min(3.2, Math.max(1, Math.pow(d / GLOW_NEAR, .75))); h.scale.setScalar(h.userData.base * k); };
    for (const h of village.halos) size(h);
    for (const L of projs.lights) if (L.glow) size(L.glow);
  });
  if (window.__dbg) window.__dbg.villageLights = () => ({ dark: village.dark, list: allLights().map(L => ({ k: +L.k.toFixed(2), on: L.on, fire: !!L.fire, fairy: !!L.fairy, spot: !!L.spotPos, flame: !!L.flame })) });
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

  // ================= Build projects and the storehouse (flag settlement, S2) =================
  // Each project (village.projects, from the welcome and every `village` message) stands at its spot
  // (WG.SETTLEMENT[spot]) as a site: stakes and a frame (what it still needs shows in the prompt
  // beside it). E there gives what you carry that it still needs. Built, it's the building.
  // The storehouse is a chest by the fire, there from the start: E opens it, to put in and take out.
  const PROJ = {   // what each project is called and where it stands (the server's content/projects.js has the rest)
    dock: { name: 'The Fishing Dock', spot: 'dock' },
    cookhouse: { name: 'The Cooking Shelter', spot: 'table' },
    piano: { name: 'The Village Piano', spot: 'piano' },   // (S9)
    chess: { name: 'The Chess Table', spot: 'chess' },
  };
  const projs = { group: null, builtKey: '', list: [], store: {}, lights: [] };
  const itemName = k => (WG.ITEMS[k] || k);
  // ---- project models (the viewer page loads this part on its own: keep it to BK, THREE and K) ----
  // Each builds into K.g at `at`: K.y(x, z) is the ground's height, K.block(x, z, r, top, base) marks it
  // solid (from `base` up to `top`, heights over the sea, if they're given: you can jump over it, or
  // wade under it; or all the way up),
  // K.fire is the village fire and K.sea the way to the water. (No signs: what a site still needs
  // shows in the prompt by it, and who built it in the toast when it's done.)
  const PROJ_MODELS = {
    // the storehouse: a little storage hut on stilts, open to the fire, under a thatched roof. Plank
    // walls on three sides with battens, shelves along the back full of jars, pots, bowls, oil bottles,
    // bundles of herbs, rope and folded cloth; sacks, a barrel, crates and a basket on its floor; tools
    // against a wall, a net hung outside, a lantern under the eave and a sign on ropes. Out in front, up
    // two steps from the ground, the village's chest (iron-bound, its lid domed): E there opens it.
    store(K, S2) {
      const { M, V, add, def, taperTube, plank, rock } = BK, { g, y } = K;
      const f = Math.atan2(K.fire.x - S2.x, K.fire.z - S2.z), fx = Math.sin(f), fz = Math.cos(f), sx = Math.cos(f), sz = -Math.sin(f), gy = y(S2.x, S2.z);
      const xz = (s, d) => [S2.x + sx * s + fx * d, S2.z + sz * s + fz * d];
      const P = (s, d, h) => { const [x, z] = xz(s, d); return V(x, gy + h, z); };   // (from the ground at the chest)
      const Pg = (s, d, h) => { const [x, z] = xz(s, d); return V(x, y(x, z) + h, z); };   // (from the ground right there)
      const box = (s, d, h, size, m, yaw = 0, pitch = 0, roll = 0) => { const c = P(s, d, h), q = add(g, new THREE.BoxGeometry(...size), m, [c.x, c.y, c.z]); q.rotation.set(pitch, f + yaw, roll, 'YXZ'); return q; };
      const lying = (s, d, h, r, len, m, yaw = 0) => { const c = P(s, d, h), q = add(g, new THREE.CylinderGeometry(r, r, len, 10), m, [c.x, c.y, c.z]); q.rotation.set(0, f + yaw, Math.PI / 2, 'YXZ'); return q; };
      const up = (s, d, h, r0, r1, len, m) => { const c = P(s, d, h + len / 2); return add(g, new THREE.CylinderGeometry(r1, r0, len, 10), m, [c.x, c.y, c.z]); };
      const sh = c => softShared(c);
      const woodA = sh(0x8A6A4A), woodB = sh(0x6F543B), woodC = sh(0x9C7B55), straw = [sh(0xC9A55A), sh(0xB08F48), sh(0xD8B86A)];
      const clay = sh(0xA8613C), clayDk = sh(0x7E4630), burlap = sh(0xA88B5E), ropeM = sh(0x9B815D), herb = sh(0x6E8A4A), glass = sh(0x5E7F6A), cloth = [sh(0x8A4B3C), sh(0x5C6E7A), sh(0xD9C9A0)];
      const W2 = 1.6, D0 = -.5, D1 = -2.5, FH = .45, FRONT = 2.6, BACK = 2.1;   // half its width; its front and back; the floor; the walls' tops at the front and the back
      const wallTop = d => BACK + (d - D1) / (D0 - D1) * (FRONT - BACK);
      // stilts on flat stones, the joists, and the floor's planks
      for (const st of [-1.5, 0, 1.5]) for (const d of [D0 + .1, D1 + .1]) {
        rock(g, Pg(st, d, .04), .5, (st + d) % 2 ? M.stone2 : M.stone, 70 + Math.round(st * 3 + d));
        taperTube(g, [Pg(st, d, 0), P(st, d, FH - .06)], .09, .08, woodB);
      }
      for (const d of [D0 + .1, D1 + .1]) lying(0, d, FH - .1, .07, 2 * W2 + .1, woodB);
      for (let i = 0, st = -W2 + .13; st < W2; st += .26, i++) box(st, (D0 + D1) / 2, FH - .02, [.24, .05, D0 - D1 + .1], [woodA, woodC, woodB][i % 3], .01 * Math.sin(i * 2.1));
      // the frame: corner posts, a lintel and a back plate, side rails sloping between them
      for (const st of [-W2, W2]) {
        taperTube(g, [P(st, D0 + .08, FH), P(st, D0 + .08, FRONT + .08)], .075, .065, M.wood2);
        taperTube(g, [P(st, D1 + .08, FH), P(st, D1 + .08, BACK + .08)], .075, .065, M.wood2);
        taperTube(g, [P(st, D0 + .08, FRONT + .02), P(st, D1 + .08, BACK + .02)], .055, .055, M.wood2);
      }
      taperTube(g, [P(0, D1 + .08, FH), P(0, D1 + .08, BACK + .08)], .07, .06, M.wood2);
      taperTube(g, [P(-W2 - .15, D0 + .08, FRONT), P(W2 + .15, D0 + .08, FRONT)], .07, .07, M.wood2);
      taperTube(g, [P(-W2 - .15, D1 + .08, BACK), P(W2 + .15, D1 + .08, BACK)], .06, .06, M.wood2);
      // the walls: upright planks, each its own shade and height, and battens across them
      for (let i = 0, st = -W2 + .12; st < W2 - .05; st += .2, i++) {
        const h = BACK - FH + .02 * Math.sin(i * 1.7);
        box(st, D1 + .03, FH + h / 2, [.19, h, .04], [woodA, woodB, woodC][i % 3], 0, 0, .01 * Math.sin(i * 2.9));
      }
      for (const side of [-1, 1]) for (let i = 0, d = D1 + .14; d < D0 + .02; d += .2, i++) {
        const h = wallTop(d) - FH - .04;
        box(side * (W2 + .02), d, FH + h / 2, [.04, h, .19], [woodC, woodA, woodB][(i + (side > 0)) % 3]);
      }
      for (const h of [1.0, 1.75]) {
        box(0, D1 - .01, h, [2 * W2, .07, .03], woodB);
        for (const side of [-1, 1]) box(side * (W2 + .05), (D0 + D1) / 2, h + .12, [.03, .07, D0 - D1], woodB);
      }
      // the roof: rafters out past the walls, rows of thatch bundles overlapping down them, a fascia board
      const rFront = [D0 + .55, FRONT + .14], rBack = [D1 - .4, BACK - .02], rafter = t => [rBack[0] + (rFront[0] - rBack[0]) * t, rBack[1] + (rFront[1] - rBack[1]) * t];
      for (const st of [-W2 - .1, -W2 / 2, 0, W2 / 2, W2 + .1]) taperTube(g, [P(st, rFront[0], rFront[1]), P(st, rBack[0], rBack[1])], .05, .045, woodB);
      for (let r = 0; r < 8; r++) {
        const [d, h] = rafter(r / 7);
        lying(.03 * Math.sin(r * 1.9), d, h + .1, .17, 2 * W2 + .55 + .06 * Math.sin(r * 2.3), straw[r % 3], .015 * Math.sin(r * 3.1)).scale.set(.42, 1, 1.25);   // (flattened bundles, overlapping)
      }
      box(0, rFront[0] + .06, rFront[1] + .02, [2 * W2 + .6, .2, .04], woodB, 0, -.1);
      for (let i = 0; i < 26; i++) { const st = -W2 - .25 + i * (2 * W2 + .5) / 25; box(st, rFront[0] + .1, rFront[1] - .12 - .03 * (i % 3), [.05, .18 + .05 * (i % 2), .03], straw[i % 3], 0, .2); }   // (the straw's ragged edge)
      // shelves along the back wall, on brackets, full of the village's things
      for (const [h, n] of [[1.2, 0], [1.72, 1]]) {
        box(0, D1 + .26, h, [2 * W2 - .2, .045, .42], woodC);
        for (const st of [-1.2, 0, 1.2]) box(st, D1 + .2, h - .14, [.05, .24, .05], woodB, 0, -.6);
        for (let i = 0; i < 9; i++) {
          const st = -1.3 + i * .325 + .04 * Math.sin(i * 3.3 + n), d = D1 + .26, k = (i * 7 + n * 3) % 6;
          if (k === 0) { up(st, d, h + .02, .1, .08, .26, clay); up(st, d, h + .28, .06, .06, .04, clayDk); }   // a jar with a lid
          else if (k === 1) { up(st, d, h + .02, .12, .09, .14, clayDk); up(st, d, h + .14, .09, .12, .06, clayDk); }   // a pot
          else if (k === 2) { for (let j = 0; j < 3; j++) up(st, d, h + .02 + j * .04, .07, .11, .04, clay); }   // bowls, stacked
          else if (k === 3) { up(st - .06, d, h + .02, .045, .045, .18, glass); up(st + .06, d, h + .02, .045, .045, .14, glass); }   // oil bottles
          else if (k === 4) { const c = P(st, d, h + .1); add(g, def(.12, .08, .1, 30 + i, 1), herb, [c.x, c.y, c.z]); }   // a bundle of herbs
          else { for (let j = 0; j < 3; j++) box(st, d, h + .04 + j * .05, [.26, .045, .3], cloth[(i + j) % 3], .1 * j); }   // folded cloth
        }
      }
      { const c = P(1.35, D1 + .26, 2.0); for (let j = 0; j < 4; j++) add(g, new THREE.TorusGeometry(.13 - j * .008, .02, 5, 14), ropeM, [c.x, c.y - j * .02, c.z]).rotation.x = Math.PI / 2; }   // rope, coiled on top
      // on the floor: sacks, a barrel, crates, a basket of shells; tools against the wall
      for (const [st, d, sc] of [[-1.2, D0 - .45, 1], [-.85, D0 - .38, .85], [-1.15, D0 - .95, .9]]) {
        const c = P(st, d, FH + .26 * sc); add(g, def(.24 * sc, .28 * sc, .21 * sc, 40 + Math.round(st * 10), 1), burlap, [c.x, c.y, c.z]);
        const t = P(st, d, FH + .52 * sc); add(g, new THREE.CylinderGeometry(.05, .08, .1, 7), burlap, [t.x, t.y, t.z]);
        add(g, new THREE.TorusGeometry(.06, .012, 4, 10), ropeM, [t.x, t.y - .02, t.z]).rotation.x = Math.PI / 2;
      }
      { up(1.05, D1 + .75, FH, .26, .26, .62, woodB); for (const h of [.1, .5]) { const c = P(1.05, D1 + .75, FH + h); add(g, new THREE.TorusGeometry(.265, .02, 5, 14), M.black, [c.x, c.y, c.z]).rotation.x = Math.PI / 2; } }
      box(.2, D1 + .65, FH + .2, [.6, .4, .45], woodA, .1); box(.25, D1 + .62, FH + .58, [.48, .34, .38], woodC, -.15);
      box(.2, D1 + .65, FH + .42, [.64, .05, .49], woodB, .1);   // (the bottom crate's lid)
      { up(.95, D0 - .55, FH, .2, .24, .24, burlap); for (let i = 0; i < 6; i++) { const c = P(.95 + .07 * Math.sin(i * 2), D0 - .55 + .07 * Math.cos(i * 2), FH + .27); add(g, new THREE.ConeGeometry(.04, .07, 5), sh(0xE8DCC0), [c.x, c.y, c.z]); } }   // a basket of shells
      { taperTube(g, [P(W2 - .1, D0 - .3, FH), P(W2 - .16, D0 - .5, FH + 1.3)], .025, .022, woodC); box(W2 - .1, D0 - .28, FH + .12, [.04, .26, .2], M.black, 0, -.15); }   // a spade
      { taperTube(g, [P(W2 - .1, D0 - .75, FH), P(W2 - .16, D0 - .95, FH + 1.1)], .025, .022, woodC); box(W2 - .16, D0 - .93, FH + 1.05, [.05, .08, .32], M.black); }   // a pick
      // a net hung on the outside of the left wall, the lantern under the eave, a sign on ropes
      for (let i = 0; i < 6; i++) { const d = D1 + .4 + i * .25; taperTube(g, [P(-W2 - .07, d, 1.9), P(-W2 - .09, d + .05, 1.0 + .1 * Math.sin(i))], .008, .008, ropeM); }
      for (let i = 0; i < 4; i++) taperTube(g, [P(-W2 - .08, D1 + .35, 1.75 - i * .22), P(-W2 - .08, D1 + 1.75, 1.7 - i * .22 - .06)], .008, .008, ropeM);
      { const a = P(1.25, D0 + .35, FRONT + .05), b = P(1.25, D0 + .35, FRONT - .3); taperTube(g, [a, b], .01, .01, M.black); box(1.25, D0 + .35, FRONT - .45, [.17, .22, .17], M.black); box(1.25, D0 + .35, FRONT - .45, [.12, .16, .12], sh(0xD9B26A)); }
      { for (const st of [-.75, -.15]) taperTube(g, [P(st, D0 + .1, FRONT - .02), P(st, D0 + .12, FRONT - .32)], .01, .01, ropeM);
        box(-.45, D0 + .13, FRONT - .45, [.85, .3, .04], woodC); box(-.45, D0 + .155, FRONT - .45, [.34, .14, .01], M.wood); box(-.45, D0 + .155, FRONT - .37, [.34, .04, .01], M.black); }   // (a chest burnt into it)
      // two steps up to the floor, and the chest out in front
      box(1.0, D0 + .22, .3, [.8, .06, .3], woodA); box(1.0, D0 + .5, .15, [.8, .06, .3], woodC);
      for (const st of [.65, 1.35]) taperTube(g, [Pg(st, D0 + .5, 0), P(st, D0 + .22, .3)], .03, .03, woodB);
      const C = [0, .3], cy = y(...xz(C[0], C[1]));
      { const [x, z] = xz(...C); const q = add(g, new THREE.BoxGeometry(1.1, .55, .7), M.wood, [x, cy + .3, z]); q.rotation.y = f;
        const lid = add(g, new THREE.CylinderGeometry(.35, .35, 1.1, 12, 1, false, 0, Math.PI), M.wood2, [x, cy + .575, z]); lid.rotation.set(0, f, Math.PI / 2, 'YXZ');
        for (const o of [-.38, .38]) { const b = add(g, new THREE.BoxGeometry(.07, .6, .74), M.black, [x + sx * o, cy + .3, z + sz * o]); b.rotation.y = f; const t = add(g, new THREE.CylinderGeometry(.365, .365, .07, 12, 1, false, 0, Math.PI), M.black, [x + sx * o, cy + .575, z + sz * o]); t.rotation.set(0, f, Math.PI / 2, 'YXZ'); }
        for (const o of [-1, 1]) { const h = add(g, new THREE.TorusGeometry(.07, .015, 5, 10), M.black, [x + sx * o * .57, cy + .38, z + sz * o * .57]); h.rotation.y = f + Math.PI / 2; }   // handles
        const lk = P(0, C[1] + .36, 0); add(g, new THREE.BoxGeometry(.14, .17, .03), M.black, [lk.x, cy + .52, lk.z]).rotation.y = f; add(g, new THREE.BoxGeometry(.03, .06, .02), M.bone, [lk.x + fx * .01, cy + .5, lk.z + fz * .01]).rotation.y = f;
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = P(a * .53, C[1] + b * .33, 0); add(g, new THREE.BoxGeometry(.08, .08, .08), M.black, [c.x, cy + .04, c.z]).rotation.y = f; }   // iron feet
      }
      // solid: the hut, and the chest
      for (const st of [-1, 0, 1]) { const [x, z] = xz(st, (D0 + D1) / 2); K.block(x, z, .95); }
      { const [x, z] = xz(...C); K.block(x, z, .55); }
    },
    // the Fishing Dock: V5.0 — fishing boat rebuilt with Tidewife sail rig and exact lantern-eye parts
    dock(K, at, built, p) {
      const { M, V, add, taperTube, plank } = BK, { g, y } = K;
      const f = K.sea, fx = Math.sin(f), fz = Math.cos(f), sx = Math.cos(f), sz = -Math.sin(f);
      const along = d => ({ x: at.x + fx * d, z: at.z + fz * d });
      const local = (side, d) => ({ x: at.x + sx * side + fx * d, z: at.z + sz * side + fz * d });
      const deck = .58;
      const tideWreckWood=softShared(BK.C.wood), tideWreckWood2=softShared(BK.C.wood2),
        tideWreckWet=softShared(0x2b2722), tideKelp=softShared(BK.C.kelp), tideBarnacle=softShared(BK.C.bone);
      const woodLight=softShared(0x806346), woodDark=softShared(0x4f3929), wetWood=softShared(0x40352d),
        fishM=softShared(0x6f8990), fishDark=softShared(0x455d62), fishBelly=softShared(0xb7b6a4),
        ropeM=softShared(0x9b815d), ropeDark=softShared(0x5e503c), baitM=softShared(0x8a5944),
        rustM=softShared(0x6b3c2c), algaeM=softShared(0x40533a), barnacleM=softShared(0xc0b69b);
      const boardMarkM=softShared(0x3c2c23);
      const seaweedM=softShared(0x304b35), seaweedLightM=softShared(0x526545), seaweedWetM=softShared(0x263d31);
      function seaweedClump(pos,scale=1,rot=0){
        const q=new THREE.Group(); q.position.set(pos.x,deck+.008,pos.z); q.rotation.y=f+rot; q.scale.setScalar(scale); g.add(q);
        const mats=[seaweedM,seaweedLightM,seaweedWetM];
        for(let i=0;i<7;i++){ const x=(i-3)*.045,h=.22+(i%4)*.07; const blade=add(q,new THREE.BoxGeometry(.045,.012,h),mats[i%3],[x,.010,0]); blade.rotation.x=Math.PI/2; blade.rotation.y=(i-3)*.10; blade.rotation.z=.10*Math.sin(i*1.7); }
        add(q,BK.def(.15,.025,.11,170+Math.round(scale*10),1),seaweedWetM,[0,-.005,0]); return q;
      }
      function boxAt(pos, size, mat, yy=deck){ const q=add(g,new THREE.BoxGeometry(...size),mat,[pos.x,yy,pos.z]); q.rotation.y=f; return q; }
      function ropeTube(points,r=.018,mat=ropeM){ taperTube(g,points,r,r*.86,mat); }
      function fish(pos,rot=0,scale=1){
        const q=new THREE.Group(); q.position.set(pos.x,deck+.060,pos.z); q.rotation.y=f+rot; q.scale.setScalar(scale); g.add(q);
        const body=add(q,BK.def(.27,.075,.105,41+Math.round(scale*10),2),fishM);
        add(q,new THREE.SphereGeometry(.018,7,5),M.black,[.225,.028,.072]);
        const belly=add(q,new THREE.SphereGeometry(.19,8,5),fishBelly,[.015,-.045,0],[1.05,.23,.58]);
        const tail=add(q,new THREE.ConeGeometry(.115,.23,3),fishDark,[-.33,0,0]); tail.rotation.z=Math.PI/2;
        const fin=add(q,new THREE.ConeGeometry(.055,.15,3),fishDark,[-.01,.07,0]); fin.rotation.z=Math.PI;
        const sideFin=add(q,new THREE.ConeGeometry(.045,.12,3),fishDark,[.04,-.005,.09]); sideFin.rotation.x=Math.PI/2;
        return q;
      }
      function crate(pos,w=.72,d=.55,h=.38){
        const q=new THREE.Group(); q.position.set(pos.x,deck+h/2+.02,pos.z); q.rotation.y=f; g.add(q);
        add(q,new THREE.BoxGeometry(w,h,d),woodDark);
        for(const yy of[-h*.38,h*.38]) add(q,new THREE.BoxGeometry(w+.04,.045,d+.04),woodLight,[0,yy,0]);
        for(const xx of[-w*.43,w*.43]) add(q,new THREE.BoxGeometry(.045,h+.04,d+.04),woodLight,[xx,0,0]);
        return q;
      }
      function fishBucket(pos,scale=1){
        const q=new THREE.Group(); q.position.set(pos.x,deck,pos.z); q.rotation.y=f; q.scale.setScalar(scale); g.add(q);
        add(q,new THREE.CylinderGeometry(.28,.24,.38,10),wetWood,[0,.19,0]);
        for(let j=0;j<3;j++){const band=add(q,new THREE.TorusGeometry(.255,.018,5,12),rustM,[0,.08+j*.13,0]);band.rotation.x=Math.PI/2;}
        add(q,new THREE.CylinderGeometry(.235,.235,.018,10),fishDark,[0,.385,0]);
        for(let i=0;i<5;i++){
          const fq=new THREE.Group(); fq.position.set((i%3-1)*.10,.42+Math.floor(i/3)*.035,(i%2-.5)*.10); fq.rotation.y=i*.72; q.add(fq);
          add(fq,BK.def(.16,.045,.065,80+i,1),fishM);
          const tail=add(fq,new THREE.ConeGeometry(.065,.13,3),fishDark,[-.19,0,0]);tail.rotation.z=Math.PI/2;
        }
        const handle=add(q,new THREE.TorusGeometry(.30,.014,5,16,Math.PI),M.black,[0,.36,0]);handle.rotation.z=Math.PI/2;
        return q;
      }
      function groundRod(pos,rot=0,scale=1){
        const q=new THREE.Group(); q.position.set(pos.x,deck+.018,pos.z); q.rotation.y=f+rot; q.scale.setScalar(scale); g.add(q);
        const rod=add(q,new THREE.CylinderGeometry(.012,.022,1.65,7),woodDark,[0,0,0]); rod.rotation.z=Math.PI/2;
        add(q,new THREE.CylinderGeometry(.028,.035,.30,7),ropeDark,[-.68,0,0]).rotation.z=Math.PI/2;
        const reel=add(q,new THREE.TorusGeometry(.075,.015,5,12),rustM,[-.43,.055,0]); reel.rotation.y=Math.PI/2;
        return q;
      }
      function netPatch(pos,scale=1){
        // Net is built directly in world space. taperTube() does not return a mesh,
        // so do not try to reposition its return value.
        const ca=Math.cos(f+.12), sa=Math.sin(f+.12);
        const wp=(lx,lz)=>V(
          pos.x + ca*lx + sa*lz,
          deck+.025,
          pos.z - sa*lx + ca*lz
        );
        for(let i=-3;i<=3;i++){
          const x=i*.10*scale;
          ropeTube([wp(x,-.34*scale),wp(x,.34*scale)],.009,ropeM);
        }
        for(let i=-3;i<=3;i++){
          const z=i*.10*scale;
          ropeTube([wp(-.34*scale,z),wp(.34*scale,z)],.009,ropeM);
        }
        // visible rope coils sell the net even at game camera distance
        for(let i=0;i<3;i++){
          const ring=add(g,new THREE.TorusGeometry((.18+i*.035)*scale,.014,5,18),ropeM,[pos.x,deck+.032+i*.006,pos.z]);
          ring.rotation.x=Math.PI/2; ring.rotation.z=f+i*.22;
        }
      }
      if (built) {
        // Wider 3.5 m working deck, deliberately uneven and individually weathered.
        for (let d=-3; d<=10; d+=.48) {
          const idx=Math.round((d+3)/.48), mat=idx%5===0?woodDark:idx%3===0?woodLight:M.wood;
          // Hand-built dock: every board sits a little differently instead of forming a perfect grid.
          const sideShift=.055*Math.sin(idx*1.73)+.025*Math.sin(idx*.61);
          const depthShift=.025*Math.sin(idx*2.41);
          const lift=.018*Math.sin(idx*1.19)+.010*Math.cos(idx*2.7);
          const yaw=.018*Math.sin(idx*2.13)+.010*Math.cos(idx*.83);
          const roll=.020*Math.sin(idx*1.37);
          const length=3.55-(idx%6===0?.12:0)+(idx%9===0?.08:0);
          const c=local(sideShift,d+depthShift);

          // Some boards are split, shortened or missing completely.
          if([8,19].includes(idx)){
            for(const side of[-1,1]){
              const cc=local(side*.92+sideShift,d+depthShift);
              plank(g,[cc.x,deck-.025+lift,cc.z],[1.40+(idx%2)*.10,.09,.42],
                [roll*side,f+side*.035+yaw,side*.045],mat);
            }
          } else if([4,13,24].includes(idx)){
            const off=idx%2?-.28:.32, cc=local(off+sideShift,d+depthShift);
            plank(g,[cc.x,deck-.015+lift,cc.z],[2.58+(idx%3)*.08,.09,.42],
              [roll,f+(idx%2?.035:-.04)+yaw,(idx%2?.055:-.045)],mat);
            // crooked broken fragment left near the snapped end
            const spl=local(off+(idx%2?1.28:-1.28)+sideShift,d+depthShift+.03);
            plank(g,[spl.x,deck-.045+lift,spl.z],[.34+(idx%2)*.08,.065,.26],
              [roll*.6,f+(idx%2?.18:-.14),(idx%2?.18:-.15)],woodDark);
          } else {
            plank(g,[c.x,deck+lift,c.z],[length,.095,.42],
              [roll,f+yaw,(idx%3-1)*.012+.012*Math.sin(idx*.9)],mat);
          }

          // Grain marks follow the same imperfect placement.
          if(idx%2===0){
            const m=local(sideShift+(idx%3-1)*.52,d+depthShift);
            plank(g,[m.x,deck+.052+lift,m.z],[.55+(idx%4)*.05,.008,.025],
              [roll,f+yaw+.01,0],boardMarkM);
          }
          if(idx%7===0){
            const m=local(sideShift-.9,d+depthShift);
            plank(g,[m.x,deck+.054+lift,m.z],[.24+(idx%3)*.04,.009,.018],
              [roll,f+yaw+.16,0],boardMarkM);
          }
        }
        // Heavy edge beams and posts.
        for(const side of[-1.68,1.68]){
          for(let d=-1;d<=10;d+=2.35){const c=local(side,d);taperTube(g,[V(c.x,-1.55,c.z),V(c.x,deck+.48,c.z)],.115,.09,woodDark);}
        }
        // Boss-grade dock weathering: split grain, nail heads, wet staining and chipped edges.
        for(let d=-2.7, n=0; d<=9.8; d+=.72,n++){
          const c=along(d);
          for(const side of[-1.32,-.55,.32,1.18]){
            if((n+Math.round(side*10))%3===0) continue;
            const p=local(side,d+.05*Math.sin(n*2.1+side));
            const grain=plank(g,[p.x,deck+.055,p.z],[.018,.006,.20+(n%3)*.08],[0,f+.03*Math.sin(n),0],boardMarkM);
          }
          for(const side of[-1.48,1.48]){
            const p=local(side,d);
            add(g,new THREE.CylinderGeometry(.022,.026,.012,7),M.black,[p.x,deck+.059,p.z]).rotation.x=Math.PI/2;
          }
        }
        // Barnacles attached directly to the actual dock pilings.
        // No separate green cylinders in the water.
        for(const side of[-1.68,1.68]) for(let d=-1,pi=0;d<=10;d+=2.35,pi++){
          const c=local(side,d);
          for(let j=0;j<4;j++){
            const ang=j*2.399+pi, rr=.112;
            const bn=add(g,new THREE.ConeGeometry(.022+(j%2)*.010,.050,6),barnacleM,
              [c.x+Math.cos(ang)*rr,.02+(j%3)*.085,c.z+Math.sin(ang)*rr]);
            bn.rotation.z=.35*Math.cos(ang);
          }
        }
        // Seaweed washed onto the planks and caught around damp dock edges.
        seaweedClump(local(-1.40,.55),.95,.18); seaweedClump(local(1.32,3.35),.72,-.30); seaweedClump(local(-1.18,6.72),.82,.42); seaweedClump(local(.92,9.10),.62,-.12);
        // Flat damp stains visually anchor washed-up seaweed to the timber.
        for(const [side,d,sc] of[[-1.40,.55,.95],[1.32,3.35,.72],[-1.18,6.72,.82],[.92,9.10,.62]]){
          const c=local(side,d);
          const stain=add(g,new THREE.CircleGeometry(.19*sc,10),seaweedWetM,[c.x,deck+.052,c.z]);
          stain.rotation.x=-Math.PI/2;
        }

        // Edge rope lashings around selected posts.
        for(const side of[-1.68,1.68]) for(const d of[1.35,6.05,8.4]){
          const c=local(side,d);
          for(let j=0;j<4;j++){
            const ring=add(g,new THREE.TorusGeometry(.125+j*.004,.012,5,14),ropeDark,[c.x,deck+.20+j*.035,c.z]);
            ring.rotation.x=Math.PI/2; ring.rotation.z=f+j*.16;
          }
        }
        // Fish crates: one open-ish display crate and stacked working crates.
        crate(local(-1.15,1.0),.78,.58,.38); crate(local(-1.12,1.65),.66,.52,.34); crate(local(1.15,5.8),.78,.58,.38);
        for(let i=0;i<3;i++){const c=local(-1.15+(i%2)*.23,1.0+(i%2)*.10); fish(c,(i%2?.2:-.15),.75);}
        // Loose catch concentrated around the working areas — active, but not overloaded.
        const looseFish=[
          [.30,3.15,.35,1.0],[.65,3.45,-.25,.82],[.05,3.62,.08,.72],
          [-.72,4.65,.48,.88],
          [.62,7.25,-.35,.90],[-.45,8.65,-.28,.82]
        ];
        looseFish.forEach(v=>fish(local(v[0],v[1]),v[2],v[3]));
        // Two overflowing fish buckets anchor the catch without overcrowding the dock.
        fishBucket(local(-1.02,2.55),1.0);
        fishBucket(local(.82,8.75),.92);
        // Extra stacked crates and tackle boxes.
        crate(local(-1.05,5.65),.72,.56,.36); crate(local(-.92,6.15),.62,.48,.31);
        crate(local(1.03,7.75),.82,.60,.40); crate(local(.92,8.30),.58,.45,.30);
        // The crates, buckets, barrels, baskets, the gutting table and the lamp post on the deck are solid (each with its height over the
        // sea, so you can still jump over one): walk round them.
        for (const [side, d, r, h] of [
          [-1.15, 1.0, .29, .4], [-1.12, 1.65, .25, .36], [1.15, 5.8, .29, .4], [-1.05, 5.65, .27, .38], [-.92, 6.15, .23, .33], [1.03, 7.75, .3, .42], [.92, 8.30, .22, .32],   // crates
          [-1.02, 2.55, .28, .45], [.82, 8.75, .26, .42], [1.18, 2.15, .24, .36],   // fish buckets and the bait bucket
          [-1.15, -.15, .26, .5], [1.10, 6.65, .24, .45], [-1.12, 9.15, .22, .42],   // barrels
          [-1.12, 7.9, .22, .3], [1.10, .25, .22, .3],   // baskets
          [.55, -1.5, .34, .8], [1.15, -1.5, .34, .8],   // the gutting table by the shore end (two along its length)
          [-1.45, -1.25, .12, 1.8],   // the lamp post at the dock's entrance
        ]) { const c = local(side, d); K.block(c.x, c.z, r, deck + h, deck); }
        // Rods actually lying across the planks.
        groundRod(local(.15,2.25),.18,1.0);
        groundRod(local(-.25,5.65),-.28,.95);
        groundRod(local(.10,8.05),.42,1.05);
        // Bait bucket + bait chunks.
        const bp=local(1.18,2.15); add(g,new THREE.CylinderGeometry(.24,.20,.34,10),M.black,[bp.x,deck+.17,bp.z]);
        add(g,new THREE.CylinderGeometry(.20,.20,.02,10),baitM,[bp.x,deck+.35,bp.z]);
        for(let i=0;i<6;i++){const b=local(.90+(i%3)*.12,2.38+Math.floor(i/3)*.12);add(g,new THREE.SphereGeometry(.035+(i%2)*.012,6,4),baitM,[b.x,deck+.038,b.z]);}
        // Nets, rope and floats scattered along one edge.
        const np=local(1.08,4.1); netPatch(np,.9);
        for(let i=0;i<5;i++){const c=local(1.45,3.55+i*.23);add(g,new THREE.SphereGeometry(.055,7,5),i%2?M.bone:softShared(0xb75b42),[c.x,deck+.060,c.z]);}
        // Fishing rods leaning against the rail.
        for(let i=0;i<2;i++){const a=local(-1.48,4.3+i*.48),b=local(-1.32,4.3+i*.48);ropeTube([V(a.x,deck-.005,a.z),V(b.x,deck+1.48,b.z)],.018,woodDark);}
        // Proper traditional wooden working fishing boat.
        // Long plank-built hull, pointed/raked ends, internal ribs, gunwales and an open working deck.
        // the boat is solid, hull and mast: a chain of circles along it, widest amidships (no top: you can't jump in)
        for (const [d, r] of [[-2.3, .45], [-1.4, .85], [-.45, 1.05], [.5, 1.05], [1.4, .85], [2.3, .45]]) { const c = local(3.45, 6.15 + d); K.block(c.x, c.z, r); }
        const boat=local(3.45,6.15),boatG=new THREE.Group();
        boatG.position.set(boat.x,.08,boat.z);boatG.rotation.y=f;boatG.scale.set(1.48,1.28,1.55);g.add(boatG);

        const hullStations=[
          {z:-1.78,w:.10,y:.42},{z:-1.52,w:.40,y:.22},{z:-1.08,w:.61,y:.09},
          {z:-.45,w:.72,y:0},{z:.35,w:.70,y:0},{z:1.05,w:.55,y:.11},
          {z:1.52,w:.29,y:.30},{z:1.78,w:.08,y:.50}
        ];
        function hullStrake(side,level,mat){
          const fullness=level===0?.94:level===1?1:.91;
          const pts=hullStations.map(st=>V(side*st.w*fullness,st.y+(level-.72)*.25,st.z));
          taperTube(boatG,pts,level===1?.115:.095,level===1?.082:.064,mat);
        }
        // Visible longitudinal hull planking.
        hullStrake(-1,0,tideWreckWet); hullStrake(1,0,tideWreckWet);
        hullStrake(-1,1,tideWreckWood); hullStrake(1,1,tideWreckWood);
        hullStrake(-1,2,tideWreckWood2); hullStrake(1,2,tideWreckWood2);

        // Keel and strongly raked bow/stern posts.
        taperTube(boatG,[V(0,-.25,-1.57),V(0,-.32,-.72),V(0,-.34,.38),V(0,-.20,1.52)],.105,.070,tideWreckWet);
        taperTube(boatG,[V(0,-.18,-1.56),V(0,.22,-1.76),V(0,.73,-1.90)],.105,.068,tideWreckWood2);
        taperTube(boatG,[V(0,-.14,1.50),V(0,.30,1.72),V(0,.66,1.84)],.095,.060,tideWreckWood2);

        // Upper gunwales following the sheer of the hull.
        for(const side of[-1,1]){
          const rail=hullStations.slice(1,-1).map(st=>V(side*st.w,st.y+.34,st.z));
          taperTube(boatG,rail,.070,.052,tideWreckWood2);
        }

        // Curved transverse frames/ribs visibly tie both sides together.
        [-1.18,-.78,-.36,.08,.50,.90,1.26].forEach((zz,i)=>{
          const ww=.70-Math.abs(zz)*.22;
          taperTube(boatG,[V(-ww,.06,zz),V(-ww*.82,-.15,zz),V(0,-.29,zz),V(ww*.82,-.15,zz),V(ww,.06,zz)],
            .045,.032,i%2?tideWreckWood:tideWreckWood2);
        });

        // Open working floorboards.
        for(let zz=-1.15;zz<=1.10;zz+=.26){
          const ww=.47-Math.abs(zz)*.075;
          plank(boatG,[0,-.015,zz],[ww*2,.052,.19],[0,0,0],Math.round((zz+1.2)*10)%2?tideWreckWood:tideWreckWood2);
        }

        // Proper cross-thwarts / fisherman benches.
        [-.92,-.38,.48,1.02].forEach((zz,i)=>{
          const ww=.57-Math.abs(zz)*.08;
          plank(boatG,[0,.25+(i%2)*.012,zz],[ww*2,.075,.21],[0,(i%2?-.012:.012),0],i%2?tideWreckWood:tideWreckWood2);
        });

        // Small raised foredeck and stern platform, still leaving the center open for fishing.
        for(const [zz,ww] of[[-1.48,.30],[-1.31,.45],[1.27,.41],[1.43,.29]])
          plank(boatG,[0,.34,zz],[ww*2,.07,.18],[0,0,0],tideWreckWood2);

        // Crossing oars/oarlocks removed to keep the water gap and working deck clean.

        // Tidewife wreckage language applied to the real hull surfaces.
        for(const [xx,yy,zz,rr] of[
          [-.57,.03,-.92,.030],[.60,.05,-.35,.027],[-.53,.08,.72,.028],[.43,.14,1.22,.024]
        ]) for(let j=0;j<3;j++)
          add(boatG,new THREE.ConeGeometry(rr,.075+j*.012,6),j%2?tideBarnacle:BK.M.bone,[xx,yy+j*.055,zz+j*.035]);

        for(const [side,zz,ang] of[[-1,-.62,.12],[1,.42,-.10],[-1,1.00,.18]]){
          const ww=.62-Math.abs(zz)*.13;
          const kelp=add(boatG,new THREE.BoxGeometry(.045,.012,.42),tideKelp,[side*ww,.04,zz]);
          kelp.rotation.y=ang;kelp.rotation.x=.14;
        }

        // Practical gear sits inside the open hull.
        function boatCrate(px,py,pz,w=.36,d=.29,h=.23){
          const q=new THREE.Group();q.position.set(px,py,pz);boatG.add(q);
          add(q,new THREE.BoxGeometry(w,h,d),tideWreckWood);
          for(const yy of[-h*.38,h*.38])add(q,new THREE.BoxGeometry(w+.025,.035,d+.025),tideWreckWood2,[0,yy,0]);
          for(const xx of[-w*.42,w*.42])add(q,new THREE.BoxGeometry(.035,h+.025,d+.025),tideWreckWood2,[xx,0,0]);
          return q;
        }
        function boatRopeCoil(px,py,pz,scale=.18){
          const q=new THREE.Group();q.position.set(px,py,pz);boatG.add(q);
          for(let j=0;j<5;j++){
            const rr=scale*(.55+j*.13);
            const ring=add(q,new THREE.TorusGeometry(rr,.010,5,18),ropeDark,[0,j*.006,0]);
            ring.rotation.x=Math.PI/2;
          }
          return q;
        }
        boatCrate(-.25,.33,.67,.37,.29,.23);
        boatCrate(.27,.32,.88,.31,.26,.20);
        boatRopeCoil(.27,.35,-.58,.18);
        const netBundle=new THREE.Group();netBundle.position.set(-.28,.33,.30);boatG.add(netBundle);
        for(let j=0;j<5;j++){
          const rr=.15+j*.018;
          taperTube(netBundle,[V(-rr,0,0),V(0,.025,rr*.45),V(rr,0,0)],.008,.005,j%2?ropeDark:ropeM);
        }

        // Tidewife surviving sail rig, scaled for the fishing boat.
        // Same construction language: mast + yard + snapped tip + bone/rope rigging + torn procedural sail.
        const mastBase=V(.05,.30,.28), mastTop=V(.12,2.55,.25);
        taperTube(boatG,[mastBase,mastTop],.070,.042,tideWreckWood2);
        const yardL=V(-.72,2.16,.25), yardR=V(.92,2.16,.25);
        taperTube(boatG,[yardL,yardR],.052,.034,tideWreckWood2);
        taperTube(boatG,[mastTop,V(.15,2.72,.24),V(.09,2.88,.23)],.038,.008,tideWreckWood2);

        const sailGeo=new THREE.BufferGeometry(), sailCols=15,sailRows=11,sailPos=[],sailUV=[],sailIdx=[];
        for(let yy=0;yy<sailRows;yy++)for(let xx=0;xx<sailCols;xx++){
          const u=xx/(sailCols-1),v=yy/(sailRows-1);
          const topX=yardL.x+(yardR.x-yardL.x)*u;
          const lowerCenter=.10, lowerHalf=.50;
          const bottomX=lowerCenter+(u-.5)*lowerHalf*2;
          const px=THREE.MathUtils.lerp(topX,bottomX,v);
          const py=2.145-v*1.36;
          const pz=.25+Math.sin(u*Math.PI*2+v*2.4)*.018;
          sailPos.push(px,py,pz); sailUV.push(u,v);
        }
        for(let yy=0;yy<sailRows-1;yy++)for(let xx=0;xx<sailCols-1;xx++){
          // Same Tidewife ragged-hole logic, reduced to boat scale.
          if(((xx*7+yy*11)%23)<3 || (yy>7 && ((xx+yy)%4===0 || xx<2 || xx>sailCols-4)))continue;
          const q=yy*sailCols+xx,r=q+1,c=q+sailCols,d=c+1;
          sailIdx.push(q,c,r,r,c,d);
        }
        sailGeo.setAttribute('position',new THREE.Float32BufferAttribute(sailPos,3));
        sailGeo.setAttribute('uv',new THREE.Float32BufferAttribute(sailUV,2));
        sailGeo.setIndex(sailIdx); sailGeo.computeVertexNormals();
        const tideSailMat=new THREE.MeshStandardMaterial({color:0x817967,roughness:1,metalness:0,side:THREE.DoubleSide,transparent:true,opacity:.9});
        const tideSail=new THREE.Mesh(sailGeo,tideSailMat); tideSail.name='boatTidewifeTornSail'; boatG.add(tideSail);

        // Rigging ropes removed for a cleaner fishing-boat silhouette.
        // low weathered work cabin / storage box gives the enlarged boat more believable mass
        add(boatG,new THREE.BoxGeometry(.88,.55,.82),tideWreckWood,[.05,.53,-.50]);
        add(boatG,new THREE.BoxGeometry(.98,.08,.92),tideWreckWood2,[.05,.84,-.50]);
        // Exact Tidewife lantern-eye construction, scaled down and mounted to the cabin.
        function boatTideLantern(px,py,pz,scale=1,seed=1){
          const L=new THREE.Group(); L.position.set(px,py,pz); L.scale.setScalar(scale); boatG.add(L);
          add(L,new THREE.CylinderGeometry(.22,.27,.13,8),BK.M.black,[0,.32,0]);
          add(L,new THREE.CylinderGeometry(.25,.20,.13,8),BK.M.black,[0,-.31,0]);
          const glass=add(L,new THREE.CylinderGeometry(.18,.18,.52,10),M.glow,[0,0,0]);
          glass.name='boatTideLanternGlass'; glass.userData.flickerSeed=seed+1.7;
          const flame=add(L,new THREE.SphereGeometry(.075,10,7),new THREE.MeshBasicMaterial({color:0xffc35a}),[0,-.055,0],[1,1.45,1]);
          flame.name='boatTideLanternFlame'; flame.userData.flickerSeed=seed+2.2;
          const lampLight=new THREE.PointLight(0xffad45,2.8,7.5,2);
          lampLight.position.set(0,0,0); lampLight.name='boatTideLanternLight'; lampLight.userData.flickerSeed=seed+1.3; L.add(lampLight);
          const halo=add(L,new THREE.SphereGeometry(.28,10,8),new THREE.MeshBasicMaterial({color:0xffa63d,transparent:true,opacity:.11,blending:THREE.AdditiveBlending,depthWrite:false}),[0,0,0],[1,1.15,1]);
          halo.name='boatTideLanternHalo'; halo.userData.flickerSeed=seed+3.1;
          for(let c=0;c<6;c++){
            const aa=c/6*Math.PI*2,xx=Math.cos(aa)*.205,zz=Math.sin(aa)*.205;
            taperTube(L,[V(xx,-.27,zz),V(xx,.27,zz)],.018,.018,BK.M.black);
          }
          const ring=add(L,new THREE.TorusGeometry(.16,.025,6,14),BK.M.black,[0,.50,0]); ring.rotation.x=Math.PI/2;
          return L;
        }
        // Same single Tidewife lamp, now mounted to a proper stern lantern bracket.
        taperTube(boatG,[V(-.34,.35,1.26),V(-.34,1.05,1.26)],.040,.028,tideWreckWood2);
        taperTube(boatG,[V(-.34,1.03,1.26),V(-.12,1.03,1.26)],.032,.022,tideWreckWood2);
        boatTideLantern(-.12,.89,1.26,.48,1.2);

        add(boatG,new THREE.BoxGeometry(.55,.28,.45),tideWreckWood,[.12,.36,.62]);
        const coil=add(boatG,new THREE.TorusGeometry(.25,.022,6,20),ropeDark,[-.10,.42,.70]);coil.rotation.x=Math.PI/2;
        // mooring ropes from boat to dock posts
        const tie1=local(1.65,5.15),tie2=local(1.65,7.0);
                // Tidewife wreckage language: kelp strips, barnacles and mismatched repair planks.
        for(const [xx,zz,rr] of[[-.63,-.82,.035],[.63,-.28,.030],[-.62,.62,.032],[.62,1.02,.028]]){
          for(let j=0;j<3;j++) add(boatG,new THREE.ConeGeometry(rr,.09+j*.015,6),j%2?tideBarnacle:BK.M.bone,[xx,.02+j*.07,zz+j*.05]);
        }
        for(const [xx,zz,ang] of[[-.64,-.55,.12],[.64,.30,-.10],[-.62,.92,.18]]){
          const kelp=add(boatG,new THREE.BoxGeometry(.045,.012,.52),tideKelp,[xx,.08,zz]);
          kelp.rotation.y=ang; kelp.rotation.x=.12;
        }
        // Legacy pre-rebuild boat ribs/keel/oars removed.
        // The V5 hull above now owns all structural geometry.
        // A second bundled net and cork floats inside the boat.
        for(let j=0;j<4;j++){
          const rr=add(boatG,new THREE.TorusGeometry(.17+j*.025,.012,5,15),ropeDark,[.12,.43,.66]);
          rr.rotation.x=Math.PI/2; rr.rotation.z=j*.25;
        }
        for(let j=0;j<5;j++) add(boatG,new THREE.SphereGeometry(.04+(j%2)*.01,6,4),j%2?M.bone:softShared(0xa84f38),[-.28+j*.13,.47,.52+(j%2)*.08]);

        // Working clutter: knife, chopping board, fish scales/blood stains, baskets and hooks.
        const cb=local(.82,-1.48);
        const board=boxAt(cb,[.72,.035,.42],woodLight,deck+.79);
        const knifeP=local(.78,-1.47);
        // Proper fishing/fillet knife: thin tapered metal blade with pointed tip and wooden handle.
        const knifeG=new THREE.Group();knifeG.position.set(knifeP.x,deck+.826,knifeP.z);knifeG.rotation.y=f+.22;g.add(knifeG);
        const bladeGeo=new THREE.BufferGeometry();
        bladeGeo.setAttribute('position',new THREE.Float32BufferAttribute([
          -.20,0,-.035,  .13,0,-.030,  .25,0,0,
          -.20,0,.035,   .13,0,.030,   .25,0,0
        ],3));
        bladeGeo.setIndex([0,1,3, 1,4,3, 1,2,4, 2,5,4]);
        bladeGeo.computeVertexNormals();
        const bladeMat=new THREE.MeshStandardMaterial({color:0x777873,roughness:.42,metalness:.38,side:THREE.DoubleSide});
        const blade=new THREE.Mesh(bladeGeo,bladeMat);blade.rotation.x=-Math.PI/2;knifeG.add(blade);
        // short dark tang/guard and worn wooden grip
        add(knifeG,new THREE.BoxGeometry(.035,.028,.080),BK.M.black,[-.215,.010,0]);
        const handle=add(knifeG,new THREE.BoxGeometry(.20,.045,.072),woodDark,[-.315,.012,0]);
        handle.rotation.z=.015;
        // two small handle pins
        for(const xx of[-.35,-.28])add(knifeG,new THREE.CylinderGeometry(.009,.009,.048,6),rustM,[xx,.034,0]).rotation.x=Math.PI/2;
        for(let i=0;i<10;i++){
          const sc=local(.55+(i%5)*.12,-1.18+Math.floor(i/5)*.10);
          add(g,new THREE.SphereGeometry(.012+(i%3)*.004,5,3),fishBelly,[sc.x,deck+.065,sc.z]);
        }
        // Wicker baskets suggested by layered rope rings.
        for(const [side,d] of[[-1.12,7.9],[1.10,.25]]){
          const c=local(side,d);
          for(let j=0;j<5;j++){
            const ring=add(g,new THREE.TorusGeometry(.22-j*.012,.014,6,18),ropeM,[c.x,deck+.020+j*.055,c.z]);
            ring.rotation.x=Math.PI/2;
          }
        }
        // More wharf storytelling: barrels, hanging catch and spare rope.
        for(const [side,d,sc] of[[-1.15,-.15,.85],[1.10,6.65,.78],[-1.12,9.15,.72]]){
          const c=local(side,d);
          add(g,new THREE.CylinderGeometry(.28*sc,.31*sc,.58*sc,9),woodDark,[c.x,deck+.29*sc,c.z]);
          for(const yy of[deck+.08*sc,deck+.48*sc]){const ring=add(g,new THREE.TorusGeometry(.30*sc,.016,5,12),rustM,[c.x,yy,c.z]);ring.rotation.x=Math.PI/2;}
        }
        // Supported fish drying/display rack.
        {
          const rd=3.48;
          const left=local(-1.34,rd-.62), right=local(-1.34,rd+.62);
          const postTop=deck+1.72;

          // Two posts planted into/through the dock.
          taperTube(g,[V(left.x,deck-.12,left.z),V(left.x,postTop,left.z)],.060,.045,woodDark);
          taperTube(g,[V(right.x,deck-.12,right.z),V(right.x,postTop,right.z)],.060,.045,woodDark);

          // Crossbeam physically supported by both posts.
          taperTube(g,[V(left.x,postTop,left.z),V(right.x,postTop,right.z)],.052,.045,woodDark);

          // Small diagonal braces so the rack reads as constructed, not floating.
          const lb=local(-1.34,rd-.43), rb=local(-1.34,rd+.43);
          taperTube(g,[V(left.x,deck+.42,left.z),V(lb.x,deck+.82,lb.z)],.030,.024,woodDark);
          taperTube(g,[V(right.x,deck+.42,right.z),V(rb.x,deck+.82,rb.z)],.030,.024,woodDark);

          // Three fish hanging from the beam.
          [-.36,0,.36].forEach((off,i)=>{
            const hp=local(-1.34,rd+off);
            ropeTube([V(hp.x,postTop-.02,hp.z),V(hp.x,deck+1.12,hp.z)],.008,ropeDark);
            const fq=new THREE.Group();
            fq.position.set(hp.x,deck+.96,hp.z);
            fq.rotation.z=Math.PI/2;
            fq.rotation.y=f;
            g.add(fq);
            add(fq,BK.def(.18,.05,.07,120+i,1),i===1?fishM:fishDark);
            const ft=add(fq,new THREE.ConeGeometry(.07,.14,3),fishDark,[-.21,0,0]);
            ft.rotation.z=Math.PI/2;
          });
        }
        // Lantern and gutting/work table near shore end.
        const wt=local(.85,-1.5);boxAt(wt,[1.28,.11,.68],woodLight,deck+.72);
        // scarred cutting-table grain
        for(let j=-3;j<=3;j++){const gp=local(.85+j*.15,-1.5);const scar=add(g,new THREE.BoxGeometry(.012,.006,.40),boardMarkM,[gp.x,deck+.781,gp.z]);scar.rotation.y=f;}
        // Four proper table legs, inset beneath all four corners.
        for(const side of[-.47,.47])for(const depth of[-.22,.22]){
          const c=local(.85+side,-1.5+depth);
          taperTube(g,[V(c.x,deck,c.z),V(c.x,deck+.68,c.z)],.050,.043,woodDark);
        }
        // Lower side stretchers make the gutting table structurally believable.
        for(const depth of[-.22,.22]){
          const a=local(.85-.47,-1.5+depth),b=local(.85+.47,-1.5+depth);
          taperTube(g,[V(a.x,deck+.23,a.z),V(b.x,deck+.23,b.z)],.032,.028,woodDark);
        }
        // Dock entrance lamp — exact same Tidewife lantern component used on the boat.
        {
          const lp=local(-1.45,-1.25);
          taperTube(g,[V(lp.x,deck-.06,lp.z),V(lp.x+.025,deck+1.72,lp.z)],.060,.043,tideWreckWood);

          function dockTideLantern(px,py,pz,scale=1,seed=1){
            const L=new THREE.Group(); L.position.set(px,py,pz); L.scale.setScalar(scale); g.add(L);
            add(L,new THREE.CylinderGeometry(.22,.27,.13,8),BK.M.black,[0,.32,0]);
            add(L,new THREE.CylinderGeometry(.25,.20,.13,8),BK.M.black,[0,-.31,0]);
            const glass=add(L,new THREE.CylinderGeometry(.18,.18,.52,10),M.glow,[0,0,0]);
            glass.name='dockTideLanternGlass'; glass.userData.flickerSeed=seed+1.7;
            const flame=add(L,new THREE.SphereGeometry(.075,10,7),new THREE.MeshBasicMaterial({color:0xffc35a}),[0,-.055,0],[1,1.45,1]);
            flame.name='dockTideLanternFlame'; flame.userData.flickerSeed=seed+2.2;
            const lampLight=new THREE.PointLight(0xffad45,2.8,7.5,2);
            lampLight.position.set(0,0,0); lampLight.name='dockTideLanternLight'; lampLight.userData.flickerSeed=seed+1.3; L.add(lampLight);
            const halo=add(L,new THREE.SphereGeometry(.28,10,8),new THREE.MeshBasicMaterial({color:0xffa63d,transparent:true,opacity:.11,blending:THREE.AdditiveBlending,depthWrite:false}),[0,0,0],[1,1.15,1]);
            halo.name='dockTideLanternHalo'; halo.userData.flickerSeed=seed+3.1;
            for(let c=0;c<6;c++){
              const aa=c/6*Math.PI*2,xx=Math.cos(aa)*.205,zz=Math.sin(aa)*.205;
              taperTube(L,[V(xx,-.27,zz),V(xx,.27,zz)],.018,.018,BK.M.black);
            }
            const ring=add(L,new THREE.TorusGeometry(.16,.025,6,14),BK.M.black,[0,.50,0]);
            ring.rotation.x=Math.PI/2;
            return L;
          }
          dockTideLantern(lp.x+.025,deck+1.52,lp.z,.62,7.1);
        }
      } else {
        for (let d = 0; d <= 8; d += 4) for (const s of [-1.05, 1.05]) { const q = along(d); taperTube(g, [V(q.x + sx * s, -.8, q.z + sz * s), V(q.x + sx * s, 1.1, q.z + sz * s)], .07, .05, M.wood2); }
        const q = along(-4.5); for (let i = 0; i < 4; i++) plank(g, [q.x + sx * .4, y(q.x, q.z) + .06 + i * .1, q.z + sz * .4], [2, .08, .3], [0, f + (i % 2) * .15, 0], M.wood);
        K.block(q.x + sx * .4, q.z + sz * .4, .8);
      }
    },
    // the Cooking Shelter (Thaqif's ramen-stall model, v6.8): corner stakes and a string; built, a cook's stall
    // under a roof of coconut leaves laid in overlapping rows, plank-built stools and trestle tables beside it
    // drawn 1.35 times its modelled size, so a frog fits at the counter and under the roof: built in a
    // group of its own at the spot, scaled, the ground still followed
    cookhouse(K, at, built, p) {
      // It faces the camp fire, and sits SHIFT (model units) along its length from the spot, so its side
      // seating stays clear of the lantern post on that side.
      const S = RULES.SETTLEMENT.COOK.SCALE, SHIFT = RULES.SETTLEMENT.COOK.SHIFT, away = Math.atan2(at.x - K.fire.x, at.z - K.fire.z);   // (the ground under it is levelled to match: world-gen.js)
      const ox = at.x + Math.cos(away) * SHIFT * S, oz = at.z - Math.sin(away) * SHIFT * S, gy = K.y(ox, oz), G = new THREE.Group();
      G.position.set(ox, gy, oz); G.scale.setScalar(S); K.g.add(G);
      const w = (x, z) => [ox + x * S, oz + z * S];
      // (the model builds its back wall toward `fire`: point that away, so its counter and seats face the camp fire)
      // (exactly `away`, as WG.COOK_SEATS and the levelled ground have it: measured from the shifted
      // origin instead, it came out a few degrees off, and the end stools' seats missed their stools)
      PROJ_MODELS.cookhouseAt({ ...K, g: G, fire: { x: Math.sin(away) * 10, z: Math.cos(away) * 10 },
        y: (x, z) => (K.y(...w(x, z)) - gy) / S,
        block: (x, z, r) => K.block(...w(x, z), r * S),
        seat: K.seat && ((x, z, face, top) => K.seat(...w(x, z), face, top * S)) }, { x: 0, z: 0 }, built, p);
    },
    // the Village Piano (S9): an upright piano knocked together from wreck wood and scrap wire, on a
    // plank floor under a little roof of leaves, its keys toward the camp fire, a bench in front; a
    // lantern on its top (lit after dark with the village's own). Unbuilt: stakes, a string, a crate.
    piano(K, at, built, p) {
      const { M, V, add, taperTube } = BK, { g, y } = K, f = at.face;
      const G = new THREE.Group(), gy = y(at.x, at.z); G.position.set(at.x, gy, at.z); G.rotation.y = f; g.add(G);
      const L = (x, z) => ({ x: at.x + Math.cos(f) * x + Math.sin(f) * z, z: at.z - Math.sin(f) * x + Math.cos(f) * z });   // local (x along the keys, z toward the fire) to the world
      const ly = (x, z) => { const q = L(x, z); return y(q.x, q.z) - gy; };
      const W1 = softShared(0x6b442b), W2 = softShared(0x8a5b36), W3 = softShared(0xa97a4f), dark = softShared(0x2e2420), ivory = softShared(0xf2ead8), ebony = softShared(0x1c1a19), brass = softShared(0xc9a24a), paper = softShared(0xefe6cf), rope = softShared(0x9b815d);
      const box = (w, h, d, m, x, yy, z) => add(G, new THREE.BoxGeometry(w, h, d), m, [x, yy, z]);
      if (!built) {
        for (const [x, z] of [[-1.2, -.8], [1.2, -.8], [1.2, 1.6], [-1.2, 1.6]]) taperTube(G, [V(x, ly(x, z), z), V(x, ly(x, z) + .9, z)], .05, .04, M.wood2);
        const c = [[-1.2, -.8], [1.2, -.8], [1.2, 1.6], [-1.2, 1.6]];
        for (let i = 0; i < 4; i++) { const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4]; taperTube(G, [V(ax, ly(ax, az) + .8, az), V(bx, ly(bx, bz) + .8, bz)], .01, .01, M.bone); }
        box(.6, .45, .5, W1, -.3, .23, 0); box(.5, .03, .55, W2, -.3, .47, 0);   // a crate of salvaged boards to start it
      } else if (WG.feature('naturalcraft')) {
        // made of what the island gives (flag naturalcraft): grey driftwood planks with their bark
        // left on, lashed with vine instead of nailed; keys of bleached bone and charred wood; river
        // stones for pedals, scallop shells for sconces, a woven reed stand with songs on leaf paper,
        // a split-log lid and bench, a floor of split logs. (The same sizes as the old one: the
        // bench and keys sit where they did, the seat and solid spots are unchanged.)
        const dw = [softShared(0x8f8270), softShared(0x7d705f), softShared(0xa39581), softShared(0x6e6253)], barkM = softShared(0x4a3628), vine = softShared(0x5b6a3a), vineD = softShared(0x46552d);
        const bone = softShared(0xefe7d4), boneD = softShared(0xd9cfb6), char = softShared(0x2a2420), reed = softShared(0xb79e6a), reedD = softShared(0x957d50), leafP = softShared(0xc9c48c), stoneM = softShared(0x8a857c), shell = softShared(0xead7c0), wax = softShared(0xf3ecd6), clay = softShared(0xa9643f);
        const R = mulberry32(919), jit = a => (R() - .5) * a;
        const log = (r, len, m, x, yy, z, rx = 0, ry = 0, rz = 0, half = false) => { const q = add(G, new THREE.CylinderGeometry(r, r * 1.04, len, 9, 1, false, 0, half ? Math.PI : Math.PI * 2), m, [x, yy, z]); q.rotation.set(rx, ry, rz); return q; };
        const lash = (x, yy, z, r, ax = 'y') => { for (let k = 0; k < 3; k++) { const t = add(G, new THREE.TorusGeometry(r + k * .004, .012, 5, 12), k % 2 ? vineD : vine, [x, yy - .03 + k * .03, z]); if (ax === 'y') t.rotation.x = Math.PI / 2; else if (ax === 'x') t.rotation.y = Math.PI / 2; } };
        // the floor: split logs, flat side up, bark below
        const top = Math.max(ly(-1.3, -.9), ly(1.3, -.9), ly(1.3, 1.7), ly(-1.3, 1.7)) + .06;
        for (let i = 0; i < 9; i++) { const z = -.85 + i * .3; log(.15, 2.75, i % 2 ? dw[0] : dw[1], jit(.04), top - .05, z, Math.PI / 2, 0, Math.PI / 2, true).rotation.set(0, 0, Math.PI / 2); log(.15, 2.75, barkM, jit(.04), top - .06, z, 0, 0, -Math.PI / 2, true); }
        for (const [x, z] of [[-1.25, -.85], [1.25, -.85], [1.25, 1.55], [-1.25, 1.55]]) log(.08, top + .1, barkM, x, top / 2 - .06, z);
        const y0 = top + .03;
        // the case: driftwood boards, each its own grey, a strip of bark along some of their tops, a little gap between them
        for (let i = 0; i < 6; i++) {
          const b = box(1.52 + jit(.05), .2, .48, dw[i % 4], jit(.02), y0 + .11 + i * .22, -.32); b.rotation.z = jit(.015);
          if (i % 2 === 0) box(1.5, .035, .05, barkM, jit(.02), y0 + .2 + i * .22, -.08);
        }
        for (const sx of [-.8, .8]) { box(.09, 1.4, .6, dw[3], sx, y0 + .7, -.3); log(.07, .64, barkM, sx, y0 + .76, -.03, Math.PI / 2); lash(sx, y0 + .45, -.3, .09); lash(sx, y0 + 1.15, -.3, .09); }   // its sides: thick boards, the keyboard's cheeks are round branches
        for (const yy of [y0 + .36, y0 + 1.16]) { const pts = [V(-.85, yy, .0), V(-.2, yy + .01, -.05), V(.2, yy - .01, -.05), V(.85, yy, .0)]; taperTube(G, pts, .013, .013, vine); }   // vine bound round the case
        log(.2, 1.72, dw[2], 0, y0 + 1.38, -.3, 0, 0, Math.PI / 2, true).scale.set(1, 1, 1.6);   // the lid: a split log, flat side down
        log(.2, 1.74, barkM, 0, y0 + 1.39, -.3, 0, 0, -Math.PI / 2, true).scale.set(1.02, 1.02, 1.62);
        for (let i = 0; i < 18; i++) box(.05, .48, .025, i % 2 ? reed : reedD, -.72 + i * .085, y0 + .25, -.05);   // the kick board: woven reed
        for (const yy of [y0 + .12, y0 + .38]) box(1.52, .04, .03, reedD, 0, yy, -.035);
        const ky = y0 + .74;
        box(1.52, .07, .34, dw[1], 0, ky - .02, .06);   // the key bed
        for (let i = 0; i < 21; i++) box(.064, .03 + jit(.006), .28, i % 3 ? bone : boneD, -.7 + i * .07, ky + .03, .08 + jit(.01));   // white keys of bleached bone, none quite the same
        for (let i = 0; i < 21; i++) { if ([2, 6].includes(i % 7)) continue; box(.04, .035, .17, char, -.7 + i * .07 + .035, ky + .06, .02); }   // black keys of charred wood
        log(.035, 1.55, barkM, 0, ky + .1, -.1, 0, 0, Math.PI / 2);   // the fallboard: a smooth branch
        { // the music stand: a frame of twigs with a reed mat woven across it, and a song on two leaves of pressed paper
          const st = new THREE.Group(); st.position.set(0, ky + .38, -.12); st.rotation.x = -.18; G.add(st);
          for (let i = 0; i < 9; i++) add(st, new THREE.BoxGeometry(.7, .03, .012), i % 2 ? reed : reedD, [0, -.17 + i * .042, 0]);
          for (let i = 0; i < 12; i++) add(st, new THREE.BoxGeometry(.018, .4, .016), i % 2 ? reedD : reed, [-.33 + i * .06, 0, .004]);
          for (const sx of [-.16, .16]) { const lf = add(st, new THREE.CircleGeometry(.17, 10), leafP, [sx, 0, .016]); lf.scale.set(.9, 1.2, 1); }
          for (const sx of [-.36, .36]) taperTube(st, [V(sx, -.22, .01), V(sx, .24, .01)], .012, .01, barkM);
        }
        for (const sx of [-.35, .35]) { const pd = add(G, BK.def(.07, .025, .09, sx > 0 ? 31 : 37, 1), stoneM, [sx * .3, y0 + .04, .05]); pd.rotation.x = -.2; }   // pedals: two flat river stones
        for (const sx of [-.62, .62]) {   // sconces: a scallop shell holding a candle stub
          const sh = add(G, new THREE.SphereGeometry(.07, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), shell, [sx, ky + .18, .05]); sh.scale.set(1, .5, 1);
          for (let r = 0; r < 5; r++) { const rib = add(G, new THREE.BoxGeometry(.006, .012, .07), boneD, [sx + (r - 2) * .025, ky + .175, .05]); rib.rotation.y = (r - 2) * .3; }
          add(G, new THREE.CylinderGeometry(.018, .02, .07, 8), wax, [sx, ky + .22, .05]);
        }
        // on its top: the lantern in a cage of twigs, wild flowers in a clay pot, songs on curls of bark
        const lan = new THREE.Group(); lan.position.set(-.5, y0 + 1.49, -.3); G.add(lan);
        add(lan, BK.def(.11, .03, .11, 41, 1), stoneM, [0, .015, 0]);
        add(lan, new THREE.CylinderGeometry(.08, .08, .2, 8), M.glow, [0, .13, 0]).name = 'pianoLanternGlass';
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; taperTube(lan, [V(Math.cos(a) * .1, .02, Math.sin(a) * .1), V(Math.cos(a) * .095, .14, Math.sin(a) * .095), V(Math.cos(a) * .03, .27, Math.sin(a) * .03)], .008, .006, barkM); }
        lash(0, .27, 0, .03); add(lan, new THREE.TorusGeometry(.05, .008, 4, 10), vine, [0, .33, 0]);
        add(G, new THREE.CylinderGeometry(.06, .045, .14, 9), clay, [.45, y0 + 1.53, -.3]); add(G, new THREE.TorusGeometry(.06, .012, 5, 12), clay, [.45, y0 + 1.6, -.3]).rotation.x = Math.PI / 2;
        for (let i = 0; i < 5; i++) { const a = i * 1.3; taperTube(G, [V(.45, y0 + 1.58, -.3), V(.45 + Math.cos(a) * .05, y0 + 1.7, -.3 + Math.sin(a) * .05)], .005, .005, vine); add(G, new THREE.SphereGeometry(.033, 6, 4), softShared([0xd8456a, 0xf2c14e, 0xf4efe2, 0xb9a2d8, 0xe8894a][i]), [.45 + Math.cos(a) * .05, y0 + 1.71, -.3 + Math.sin(a) * .05]); }
        for (let i = 0; i < 3; i++) { const c = log(.05, .3, i % 2 ? dw[2] : barkM, .05, y0 + 1.5 + i * .05, -.32 + jit(.04), 0, i * .3, Math.PI / 2, true); c.scale.set(1, 1, .5); }
        // the bench: a split log, flat side up, on two short stumps
        const bz = .95;
        log(.15, .96, barkM, 0, y0 + .33, bz, 0, 0, Math.PI / 2);
        box(.92, .03, .24, dw[2], 0, y0 + .465, bz);   // (its top cut flat to sit on, at the seat's height)
        for (const ex of [-.48, .48]) { const e = add(G, new THREE.CircleGeometry(.15, 12), dw[0], [ex, y0 + .33, bz]); e.rotation.y = Math.sign(ex) * Math.PI / 2; for (let k = 0; k < 2; k++) { const rg = add(G, new THREE.TorusGeometry(.1 - k * .05, .004, 4, 14), barkM, [ex + Math.sign(ex) * .002, y0 + .33, bz]); rg.rotation.y = Math.PI / 2; } }   // its cut ends, with their rings
        for (const x of [-.32, .32]) log(.1, .22, barkM, x, y0 + .11, bz);
        // the roof: four crooked branches, lashed, two slopes of leaves, a ridge pole
        const posts = [[-1.25, -.85], [1.25, -.85], [1.25, 1.55], [-1.25, 1.55]], ph = [2.35, 2.35, 1.95, 1.95];
        posts.forEach(([x, z], i) => { taperTube(G, [V(x, y0, z), V(x + .04 * (i % 2 ? 1 : -1), y0 + ph[i] * .5, z + .03), V(x, y0 + ph[i], z)], .07, .05, barkM); lash(x, y0 + ph[i] - .12, z, .06); });
        taperTube(G, [V(-1.45, y0 + 2.42, -.95), V(0, y0 + 2.45, -.94), V(1.45, y0 + 2.42, -.95)], .055, .05, barkM);
        taperTube(G, [V(-1.45, y0 + 2.0, 1.65), V(0, y0 + 2.03, 1.66), V(1.45, y0 + 2.0, 1.65)], .055, .05, barkM);
        const leafA = softShared(0x3f6a3a), leafB = softShared(0x4e7a44), leafC = softShared(0x7a8a4a);
        for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) {
          const t = r / 4, z = -1.05 + t * 2.85, yy = y0 + 2.46 - t * .5 + .02 * (r % 2), x = -1.4 + i * .35 + (r % 2) * .17;
          const lf = add(G, new THREE.SphereGeometry(1, 6, 4), [leafA, leafB, leafC][(r + i) % 3], [x, yy, z]); lf.scale.set(.2, .03, .42); lf.rotation.x = .17; lf.rotation.y = ((r * 7 + i * 3) % 5 - 2) * .06;
        }
        for (const [x, z] of [[-1.25, 1.55], [1.25, 1.55]]) add(G, new THREE.TorusGeometry(.07, .015, 5, 10), rope, [x, y0 + 1.85, z]).rotation.x = Math.PI / 2;
        for (const x of [-.45, .45]) { const q = L(x, -.3); K.block(q.x, q.z, .48); }
        posts.forEach(([x, z]) => { const q = L(x, z); K.block(q.x, q.z, .1); });
        if (K.seat) { const B = VSITE.piano.bench; K.seat(B.x, B.z, B.face, top + .51); }
      } else {
        // the plank floor, raised a little so it sits level on the slope
        const top = Math.max(ly(-1.3, -.9), ly(1.3, -.9), ly(1.3, 1.7), ly(-1.3, 1.7)) + .06;
        for (let i = 0; i < 9; i++) { const z = -.85 + i * .3; box(2.7, .06, .28, i % 2 ? W2 : W1, (i % 3 - 1) * .02, top, z); }
        for (const [x, z] of [[-1.25, -.85], [1.25, -.85], [1.25, 1.55], [-1.25, 1.55]]) box(.12, top + .1, .12, dark, x, top / 2 - .04, z);
        const y0 = top + .03;
        // the piano: a tall case of planks, its sides, lid and the keyboard shelf
        for (let i = 0; i < 6; i++) box(1.52, .22, .5, [W1, W2, W1, W3, W1, W2][i], 0, y0 + .11 + i * .22, -.32);
        for (const sx of [-.8, .8]) { box(.08, 1.38, .58, W1, sx, y0 + .69, -.3); box(.1, .1, .62, dark, sx, y0 + .76, -.02); }
        box(1.66, .06, .66, W3, 0, y0 + 1.4, -.3);   // the lid
        box(1.52, .5, .06, dark, 0, y0 + .25, -.05);   // the kick board
        const ky = y0 + .74;
        box(1.52, .07, .34, W2, 0, ky - .02, .06);   // the key bed
        for (let i = 0; i < 21; i++) box(.066, .03, .28, ivory, -.7 + i * .07, ky + .03, .08);   // three octaves of white keys
        for (let i = 0; i < 21; i++) { if ([2, 6].includes(i % 7)) continue; box(.04, .035, .17, ebony, -.7 + i * .07 + .035, ky + .06, .02); }   // and the black ones between
        box(1.52, .1, .04, dark, 0, ky + .1, -.1);   // the fallboard, folded back
        { const st = box(.7, .4, .03, W3, 0, ky + .38, -.12); st.rotation.x = -.18; const sh = add(G, new THREE.PlaneGeometry(.3, .38), paper, [-.16, ky + .38, -.1]); sh.rotation.x = -.18; const sh2 = add(G, new THREE.PlaneGeometry(.3, .38), paper, [.16, ky + .38, -.1]); sh2.rotation.x = -.18; }   // the music stand and a song
        for (const sx of [-.35, .35]) { const pd = box(.08, .02, .14, brass, sx * .3, y0 + .05, .03); pd.rotation.x = -.2; }   // the pedals
        for (const sx of [-.62, .62]) box(.07, .07, .07, brass, sx, ky + .2, .05);   // candle sconces
        // on its top: a lantern (lit after dark), a jar of wild flowers, a stack of songs
        const lan = new THREE.Group(); lan.position.set(-.5, y0 + 1.43, -.3); G.add(lan);
        add(lan, new THREE.CylinderGeometry(.09, .1, .03, 8), BK.M.black, [0, .015, 0]);
        add(lan, new THREE.CylinderGeometry(.08, .08, .2, 8), M.glow, [0, .13, 0]).name = 'pianoLanternGlass';
        add(lan, new THREE.ConeGeometry(.1, .09, 8), BK.M.black, [0, .27, 0]);
        add(G, new THREE.CylinderGeometry(.06, .05, .16, 8), softShared(0x7fa6a0), [.45, y0 + 1.51, -.3]);
        for (let i = 0; i < 5; i++) { const a = i * 1.3; add(G, new THREE.SphereGeometry(.035, 6, 4), softShared([0xd8456a, 0xf2c14e, 0xf4efe2, 0xb9a2d8, 0xe8894a][i]), [.45 + Math.cos(a) * .05, y0 + 1.63, -.3 + Math.sin(a) * .05]); }
        for (let i = 0; i < 3; i++) box(.24, .02, .32, paper, .05, y0 + 1.44 + i * .022, -.32).rotation.y = i * .12;
        // the bench
        const bz = .95;
        box(.9, .06, .32, W2, 0, y0 + .48, bz); box(.9, .04, .05, dark, 0, y0 + .44, bz - .12); box(.9, .04, .05, dark, 0, y0 + .44, bz + .12);
        for (const x of [-.38, .38]) for (const z of [-.11, .11]) box(.06, .46, .06, dark, x, y0 + .23, bz + z);
        // the roof: four posts, two slopes of leaves over the piano, a ridge pole
        const posts = [[-1.25, -.85], [1.25, -.85], [1.25, 1.55], [-1.25, 1.55]], ph = [2.35, 2.35, 1.95, 1.95];
        posts.forEach(([x, z], i) => taperTube(G, [V(x, y0, z), V(x, y0 + ph[i], z)], .06, .05, W1));
        taperTube(G, [V(-1.45, y0 + 2.42, -.95), V(1.45, y0 + 2.42, -.95)], .05, .05, dark);
        taperTube(G, [V(-1.45, y0 + 2.0, 1.65), V(1.45, y0 + 2.0, 1.65)], .05, .05, dark);
        const leafA = softShared(0x3f6a3a), leafB = softShared(0x4e7a44), leafC = softShared(0x7a8a4a);
        for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) {   // rows of long leaves laid down the slope, each row over the last
          const t = r / 4, z = -1.05 + t * 2.85, yy = y0 + 2.46 - t * .5 + .02 * (r % 2), x = -1.4 + i * .35 + (r % 2) * .17;
          const lf = add(G, new THREE.SphereGeometry(1, 6, 4), [leafA, leafB, leafC][(r + i) % 3], [x, yy, z]); lf.scale.set(.2, .03, .42); lf.rotation.x = .17; lf.rotation.y = ((r * 7 + i * 3) % 5 - 2) * .06;
        }
        for (const [x, z] of [[-1.25, 1.55], [1.25, 1.55]]) add(G, new THREE.TorusGeometry(.07, .015, 5, 10), rope, [x, y0 + 1.85, z]).rotation.x = Math.PI / 2;
        // solid: the piano and the posts; the bench is a seat (stand on it, or V to sit facing the keys)
        for (const x of [-.45, .45]) { const q = L(x, -.3); K.block(q.x, q.z, .48); }
        posts.forEach(([x, z]) => { const q = L(x, z); K.block(q.x, q.z, .1); });
        if (K.seat) { const B = VSITE.piano.bench; K.seat(B.x, B.z, B.face, top + .51); }
      }
    },
    // the Chess Table: a slab of pale stone on a stone pedestal, a board inlaid in its top, a log stool
    // either side (white's on the left looking from the fire). The pieces on it are the game being
    // played (401-chess.js draws them from UI.chessTable). Unbuilt: stakes, a string and a stone.
    chess(K, at, built, p) {
      const { M, V, add, taperTube } = BK, { g, y } = K, f = at.face;
      const G = new THREE.Group(), gy = y(at.x, at.z); G.position.set(at.x, gy, at.z); G.rotation.y = f; g.add(G);
      const L = (x, z) => ({ x: at.x + Math.cos(f) * x + Math.sin(f) * z, z: at.z - Math.sin(f) * x + Math.cos(f) * z });   // local (x from white's stool to black's, z toward the fire) to the world
      const ly = (x, z) => { const q = L(x, z); return y(q.x, q.z) - gy; };
      const stone = softShared(0x9a9184), stoneD = softShared(0x7d766c), light = softShared(0xe6d3a8), dark = softShared(0x6b4a30), bark = softShared(0x5a3f2a), ring = softShared(0xb08a5e), moss = softShared(0x5f7d45);
      const box = (w, h, d, m, x, yy, z) => add(G, new THREE.BoxGeometry(w, h, d), m, [x, yy, z]);
      if (!built) {
        const c = [[-1.3, -.8], [1.3, -.8], [1.3, .8], [-1.3, .8]];
        for (const [x, z] of c) taperTube(G, [V(x, ly(x, z), z), V(x, ly(x, z) + .8, z)], .05, .04, M.wood2);
        for (let i = 0; i < 4; i++) { const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4]; taperTube(G, [V(ax, ly(ax, az) + .7, az), V(bx, ly(bx, bz) + .7, bz)], .01, .01, M.bone); }
        box(.5, .35, .45, stone, 0, ly(0, 0) + .17, 0).rotation.y = .3;   // the stone it starts from
      } else if (WG.feature('naturalcraft')) {
        // made of what the island gives (flag naturalcraft): a thick round cut from a great log, its
        // rings and bark showing, on a rooted stump with moss and mushrooms at its foot; the board
        // burnt into it (pale wood and charred squares) inside a frame of twisted vine; log-round
        // stools with moss cushions. (The same heights, seats and solid spot as before.)
        const barkM = softShared(0x4a3628), barkL = softShared(0x6b4e36), wood = softShared(0xc79d6a), ringD = softShared(0xa77c4f), pale = softShared(0xe3cc9c), charM = softShared(0x2e231d), vine = softShared(0x5b6a3a), vineD = softShared(0x46552d), mossM = softShared(0x5f7d45), mossD = softShared(0x4a6838), cap = softShared(0xc9894f), stem = softShared(0xefe3c8);
        const base = Math.min(ly(-.4, -.4), ly(.4, -.4), ly(.4, .4), ly(-.4, .4)) - .05, top = ly(0, 0) + .78;
        // the stump, flaring at its foot, and its roots running off into the ground
        add(G, new THREE.CylinderGeometry(.24, .34, top - .1 - base, 11, 3), barkM, [0, (top - .1 + base) / 2, 0]);
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .3, l = .55 + (i % 3) * .12; taperTube(G, [V(Math.cos(a) * .25, base + .2, Math.sin(a) * .25), V(Math.cos(a) * .45, base + .07, Math.sin(a) * .45), V(Math.cos(a) * l, ly(Math.cos(a) * l, Math.sin(a) * l) - .02, Math.sin(a) * l)], .08, .025, barkM); }
        for (let i = 0; i < 7; i++) { const a = i * 1.1 + .2; add(G, new THREE.SphereGeometry(.07, 6, 4), i % 2 ? mossM : mossD, [Math.cos(a) * .33, base + .14, Math.sin(a) * .33]).scale.set(1.2, .4, 1.2); }
        for (const [a, h] of [[2.3, .1], [2.6, .07], [4.6, .09]]) { const q = [Math.cos(a) * .42, Math.sin(a) * .42], gy2 = ly(q[0], q[1]); add(G, new THREE.CylinderGeometry(.012, .016, h, 6), stem, [q[0], gy2 + h / 2, q[1]]); add(G, new THREE.SphereGeometry(.04, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), cap, [q[0], gy2 + h, q[1]]).scale.set(1, .6, 1); }
        // the round: bark round its edge, its rings on the face round the board
        add(G, new THREE.CylinderGeometry(.6, .6, .12, 24), barkM, [0, top - .06, 0]);
        add(G, new THREE.CylinderGeometry(.56, .56, .125, 24), wood, [0, top - .055, 0]);
        for (let k = 0; k < 4; k++) add(G, new THREE.TorusGeometry(.5 - k * .035, .006, 4, 32), ringD, [0, top + .004, 0]).rotation.x = Math.PI / 2;
        for (let k = 0; k < 3; k++) { const c = add(G, new THREE.BoxGeometry(.004, .004, .1 + k * .04), ringD, [.42 + k * .03, top + .004, -.2 + k * .2]); c.rotation.y = .4 + k; }   // a few checks in the wood
        // the board: burnt in, pale and charred squares, a frame of twisted vine round it
        box(.84, .012, .84, charM, 0, top + .006, 0);
        const S = .1;
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2) box(S, .006, S, pale, (r - 3.5) * S, top + .015, (c - 3.5) * S);
        for (const [ax, az, bx, bz] of [[-.43, -.43, .43, -.43], [.43, -.43, .43, .43], [.43, .43, -.43, .43], [-.43, .43, -.43, -.43]]) {
          for (let w = 0; w < 2; w++) { const pts = []; for (let k = 0; k <= 10; k++) { const t = k / 10, a = t * Math.PI * 4 + w * Math.PI; pts.push(V(ax + (bx - ax) * t + (az === bz ? 0 : Math.cos(a) * .008), top + .02 + Math.sin(a) * .006, az + (bz - az) * t + (ax === bx ? 0 : Math.cos(a) * .008))); } taperTube(G, pts, .008, .008, w ? vine : vineD); }
        }
        // the stools: log rounds with their bark on, rings on top, and a cushion of moss
        VSITE.chess.seats.forEach(s => {
          const lx = Math.cos(f) * (s.x - at.x) - Math.sin(f) * (s.z - at.z), lz = Math.sin(f) * (s.x - at.x) + Math.cos(f) * (s.z - at.z), sy = ly(lx, lz);
          add(G, new THREE.CylinderGeometry(.21, .24, top - .3 - sy + .05, 11), barkM, [lx, (top - .3 + sy - .05) / 2, lz]);
          add(G, new THREE.CylinderGeometry(.195, .195, .02, 12), wood, [lx, top - .3, lz]);
          for (let k = 0; k < 2; k++) add(G, new THREE.TorusGeometry(.14 - k * .06, .005, 4, 18), ringD, [lx, top - .288, lz]).rotation.x = Math.PI / 2;
          const ms = add(G, new THREE.SphereGeometry(.15, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), mossM, [lx, top - .29, lz]); ms.scale.set(1, .18, 1);
          for (let k = 0; k < 3; k++) { const a = k * 2.1; add(G, new THREE.SphereGeometry(.04, 6, 4), barkL, [lx + Math.cos(a) * .2, sy + .04, lz + Math.sin(a) * .2]).scale.set(1, .5, 1); }   // (roots peeking out)
        });
        const pieces = new THREE.Group(); pieces.position.y = top + .02; G.add(pieces);
        UI.chessTable = { pieces, S };
        if (UI.chessRedraw) UI.chessRedraw();
        K.block(at.x, at.z, .6);
        if (K.seat) for (const s of VSITE.chess.seats) K.seat(s.x, s.z, s.face, top - .29 - (y(s.x, s.z) - gy));
      } else {
        const base = Math.min(ly(-.4, -.4), ly(.4, -.4), ly(.4, .4), ly(-.4, .4)) - .05, top = ly(0, 0) + .78;
        // the pedestal: a squat round of stone, a little moss on its foot
        add(G, new THREE.CylinderGeometry(.2, .3, top - .06 - base, 10), stoneD, [0, (top - .06 + base) / 2, 0]);
        add(G, new THREE.CylinderGeometry(.36, .4, .1, 10), stone, [0, base + .07, 0]);
        for (let i = 0; i < 5; i++) { const a = i * 1.4 + .3; add(G, new THREE.SphereGeometry(.06, 6, 4), moss, [Math.cos(a) * .33, base + .12, Math.sin(a) * .33]).scale.set(1, .4, 1); }
        // the slab, its edge, and the board: 8 by 8 inlaid squares (a1, dark, in white's left corner)
        box(1.02, .07, .98, stone, 0, top - .03, 0);
        box(.92, .012, .92, dark, 0, top + .006, 0);
        const S = .1;
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2) box(S, .006, S, light, (r - 3.5) * S, top + .015, (c - 3.5) * S);
        // the stools: log rounds, their cut tops showing the rings
        VSITE.chess.seats.forEach(s => {
          const lx = Math.cos(f) * (s.x - at.x) - Math.sin(f) * (s.z - at.z), lz = Math.sin(f) * (s.x - at.x) + Math.cos(f) * (s.z - at.z), sy = ly(lx, lz);
          add(G, new THREE.CylinderGeometry(.21, .24, top - .3 - sy + .05, 10), bark, [lx, (top - .3 + sy - .05) / 2, lz]);
          add(G, new THREE.CylinderGeometry(.205, .205, .02, 10), ring, [lx, top - .3, lz]);
        });
        // the pieces' home: a group on the board, square (rank r, file c) at ((r - 3.5) * S, top, (c - 3.5) * S)
        const pieces = new THREE.Group(); pieces.position.y = top + .02; G.add(pieces);
        UI.chessTable = { pieces, S };
        if (UI.chessRedraw) UI.chessRedraw();
        // solid: the table; the stools are seats
        K.block(at.x, at.z, .55);
        if (K.seat) for (const s of VSITE.chess.seats) K.seat(s.x, s.z, s.face, top - .29 - (y(s.x, s.z) - gy));   // (how high the stool's top is above the ground there)
      }
    },
    cookhouseAt(K, at, built, p) {
      const { M, V, add, taperTube, plank } = BK, { g, y } = K;
      const f=Math.atan2(K.fire.x-at.x,K.fire.z-at.z), fx=Math.sin(f),fz=Math.cos(f),sx=Math.cos(f),sz=-Math.sin(f);
      const local=(a,b)=>({x:at.x+sx*a+fx*b,z:at.z+sz*a+fz*b});
      const baseY=y(at.x,at.z);
      const stallWood=softShared(0x6b442b), stallDark=softShared(0x3b281d), counterM=softShared(0x8a5b36), cookWoodLight=softShared(0xa97a4f), cookRope=softShared(0x6f5840), cookRopeDark=softShared(0x49392c);
      const awningM=new THREE.MeshStandardMaterial({color:0xb85f3e,roughness:.92,side:THREE.DoubleSide});
      const awningLight=new THREE.MeshStandardMaterial({color:0xd8b07b,roughness:.95,side:THREE.DoubleSide});
      const metalM=softShared(0x343332), ceramicM=softShared(0xd5c9ad), brothM=softShared(0x8a4c27);

      function post(a,b,h=2.25,r=.075,mat=stallWood){
        const q=local(a,b),gy=y(q.x,q.z);taperTube(g,[V(q.x,gy,q.z),V(q.x,gy+h,q.z)],r,r*.78,mat);return q;
      }
      function boxLocal(a,b,yy,size,mat,ry=0){
        const q=local(a,b),m=add(g,new THREE.BoxGeometry(...size),mat,[q.x,baseY+yy,q.z]);m.rotation.y=f+ry;return m;
      }
      // a stool knocked together from planks: three seat boards on two cleats, four square legs, a rail
      function stool(a,b,rot=0,ta=a,tb=b+1){
        if(K.seat){const q0=local(a,b),t0=local(ta,tb);K.seat(q0.x,q0.z,Math.atan2(t0.x-q0.x,t0.z-q0.z),.51);}   // (you can sit on it, facing the counter or its table)
        const q=local(a,b),gy=y(q.x,q.z),S=new THREE.Group();S.position.set(q.x,gy,q.z);S.rotation.y=f+rot+((a*7+b*3)%1-.5)*.12;g.add(S);
        for(let i=0;i<3;i++){const pl=add(S,new THREE.BoxGeometry(.44,.04,.13),i%2?cookWoodLight:counterM,[0,.49+(i%2)*.006,(i-1)*.14]);pl.rotation.y=(i-1)*.03;}
        for(const z of[-.15,.15])add(S,new THREE.BoxGeometry(.40,.05,.05),stallDark,[0,.445,z]);
        for(const x of[-.16,.16])for(const z of[-.13,.13]){const l=add(S,new THREE.BoxGeometry(.055,.44,.055),stallDark,[x,.22,z]);l.rotation.z=x>0?-.05:.05;}
        for(const x of[-.16,.16])add(S,new THREE.BoxGeometry(.04,.04,.30),stallWood,[x,.14,0]);
      }
      // a trestle table: a top of boards with gaps between, crossed legs at each end, a stretcher and pegs
      function trestle(a,b,w,d,h){
        const q=local(a,b),gy=y(q.x,q.z),T=new THREE.Group();T.position.set(q.x,gy,q.z);T.rotation.y=f;g.add(T);
        const n=Math.max(3,Math.round(d/.17));
        for(let i=0;i<n;i++){const z=(i-(n-1)/2)*(d/n),pl=add(T,new THREE.BoxGeometry(w+(i%2?.04:-.02),.055,d/n-.018),i%3===1?cookWoodLight:counterM,[(i%2?.02:-.01),h,z]);pl.rotation.y=(i%2?.012:-.01);}
        for(const x of[-w/2+.12,w/2-.12]){
          add(T,new THREE.BoxGeometry(.07,.06,d-.02),stallDark,[x,h-.06,0]);   // the cleat under the boards
          for(const s of[-1,1])taperTube(T,[V(x,.02,-s*d*.36),V(x,h-.08,s*d*.30)],.035,.032,stallDark);   // crossed legs
          add(T,new THREE.TorusGeometry(.05,.012,5,10),cookRope,[x,h*.47,0]).rotation.y=Math.PI/2;   // lashed where they cross
        }
        taperTube(T,[V(-w/2+.12,h*.47,0),V(w/2-.12,h*.47,0)],.03,.03,stallWood);   // the stretcher
      }
      function bowl(a,b,yy=.96){
        const q=local(a,b);
        add(g,new THREE.CylinderGeometry(.13,.095,.075,12),ceramicM,[q.x,baseY+yy,q.z]);
        add(g,new THREE.CylinderGeometry(.108,.108,.012,12),brothM,[q.x,baseY+yy+.041,q.z]);
        // chopsticks resting across bowl
        for(const o of[-.018,.018]){
          const c=add(g,new THREE.CylinderGeometry(.006,.006,.34,6),stallDark,[q.x+sx*o,baseY+yy+.085,q.z+sz*o]);
          c.rotation.z=Math.PI/2;c.rotation.y=f+.12;
        }
      }
      function lantern(a,b,yy,scale=.7){
        const q=local(a,b),L=new THREE.Group();L.position.set(q.x,baseY+yy,q.z);L.scale.setScalar(scale);g.add(L);
        add(L,new THREE.CylinderGeometry(.16,.19,.09,8),BK.M.black,[0,.22,0]);
        add(L,new THREE.CylinderGeometry(.18,.15,.09,8),BK.M.black,[0,-.22,0]);
        add(L,new THREE.CylinderGeometry(.13,.13,.36,10),M.glow).name='cookLanternGlass';
        for(let c=0;c<6;c++){const aa=c/6*Math.PI*2,xx=Math.cos(aa)*.145,zz=Math.sin(aa)*.145;taperTube(L,[V(xx,-.19,zz),V(xx,.19,zz)],.012,.012,BK.M.black);}
      }

      const corners=[local(-2.25,-1.28),local(2.25,-1.28),local(2.25,1.18),local(-2.25,1.18)];
      if(built){
        // Main ramen-bar frame: chunky, handmade timber posts and beams.
        post(-2.25,-1.28,2.45,.09);post(2.25,-1.28,2.45,.09);post(-2.25,1.18,2.35,.09);post(2.25,1.18,2.35,.09);
        for(const b of[-1.28,1.18]){
          const a=local(-2.25,b),c=local(2.25,b);
          taperTube(g,[V(a.x,baseY+2.28,a.z),V(c.x,baseY+2.28,c.z)],.085,.075,stallDark);
        }

        // Roof of coconut leaves, the way palm thatch is made: fronds split along the rib and laid in
        // rows on the rafters from the eaves up, each row hanging over the one below, the ridge capped
        // with leaves folded over it. A few browner, drier leaves among the green.
        const palmGreen=[softShared(0x2f5a30),softShared(0x3b6835),softShared(0x47733d),softShared(0x3f6a37),softShared(0x587d45),softShared(0x6c8248),softShared(0x7d7740)];
        const thatchMat=[softShared(0x2a4a2a),softShared(0x33542f),softShared(0x3a5a31)];   // the packed layer under each row's leaves
        const thatchRib=softShared(0x5a5634);
        const leafGeos=[];   // a few leaflet shapes, lying flat, pointing +z (down the slope)
        for(const [len,wid] of[[.66,.15],[.58,.13],[.72,.16],[.52,.12]]){
          const sh=new THREE.Shape();sh.moveTo(0,0);sh.bezierCurveTo(len*.22,wid*.75,len*.66,wid*.45,len,0);sh.bezierCurveTo(len*.64,-wid*.32,len*.2,-wid*.45,0,0);
          const lg=new THREE.ShapeGeometry(sh,5);lg.rotateX(-Math.PI/2);lg.rotateY(-Math.PI/2);leafGeos.push(lg);
        }
        const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler();
        // one roof face: `top` is the middle of its top edge (world), `along` the way the edge runs,
        // `down` the way down the slope (both unit vectors); w wide, len long down the slope
        function thatch(top,along,down,w,len,seed,rows){
          const up=new THREE.Vector3().crossVectors(down,along).normalize();
          if(up.y<0){along=along.clone().negate();up.negate();}   // (keeps the basis right-handed, facing up)
          _m.makeBasis(along,up,down);_q.setFromRotationMatrix(_m);
          const step=len/rows;
          for(let r=rows-1;r>=0;r--){   // from the eaves up, so each row lies over the one below
            const s=r*step, lift=.03+(rows-1-r)*.012;
            // the split rib the leaflets hang from, tied across the rafters
            const ra=top.clone().addScaledVector(down,s).addScaledVector(along,-w/2).addScaledVector(up,lift+.012),rb=ra.clone().addScaledVector(along,w);
            taperTube(g,[ra,rb],.012,.011,thatchRib);   // (mostly hidden under the leaves)
            // the packed leaves: a solid layer the length of the row, so no daylight shows through
            const mat=add(g,new THREE.BoxGeometry(w+.12,.06,step*1.4),thatchMat[(r+seed)%thatchMat.length]);
            mat.position.copy(top).addScaledVector(down,s+step*.62).addScaledVector(up,lift-.03);
            mat.quaternion.copy(_q);
            // and the leaf tips on top, overlapping, hanging a little over the row below
            for(let x=-w/2+.03,i=0;x<=w/2;x+=.065+((i*37+seed)%5)*.005,i++){
              const k=(i*13+r*7+seed)%97,lf=add(g,leafGeos[k%leafGeos.length],palmGreen[(k+r)%palmGreen.length]);
              lf.position.copy(top).addScaledVector(down,s+((k%3)-1)*.02).addScaledVector(along,x).addScaledVector(up,lift+.008+(k%2)*.004);
              lf.quaternion.copy(_q).multiply(_q.clone().setFromEuler(_e.set(.04+(k%3)*.015,((k%7)-3)*.035,0)));
              lf.scale.set(1,1,1+((k%5)-2)*.05+(r===0?.15:0));   // the bottom row a little longer: the eave's ragged fringe
              // a second, looser layer over the first, half a leaf along and curling up a little: the roof's bulk
              const k2=(k*7+5)%97,l2=add(g,leafGeos[k2%leafGeos.length],palmGreen[(k2+r+2)%palmGreen.length]);
              l2.position.copy(top).addScaledVector(down,s-.05+((k2%3)-1)*.03).addScaledVector(along,x+.032).addScaledVector(up,lift+.045+(k2%3)*.012);
              l2.quaternion.copy(_q).multiply(_q.clone().setFromEuler(_e.set(-.06-(k2%3)*.04,((k2%7)-3)*.06,((k2%5)-2)*.05)));
              l2.scale.set(1.1,1,1.12+((k2%4)-1.5)*.06);
            }
            for(const side of[-1,1]){   // over the gable ends: leaves bent down over the edge
              for(let j=0;j<3;j++){
                const k=(r*5+j*3+seed+(side>0?11:0))%97,lf=add(g,leafGeos[k%leafGeos.length],palmGreen[(k+j)%palmGreen.length]);
                lf.position.copy(top).addScaledVector(down,s+j*step*.33).addScaledVector(along,side*(w/2+.02)).addScaledVector(up,lift+.02);
                lf.quaternion.copy(_q).multiply(_q.clone().setFromEuler(_e.set(0,side*(1.25+((k%3)-1)*.15),0))).multiply(_q.clone().setFromEuler(_e.set(.75+(k%3)*.12,0,0)));
                lf.scale.set(1,1,.8);
              }
            }
          }
          // the eave: a thick fringe of leaf ends hanging down off the bottom row
          for(let x=-w/2+.04,i=0;x<=w/2;x+=.07,i++){
            const k=(i*17+seed)%97,lf=add(g,leafGeos[k%leafGeos.length],palmGreen[(k+1)%palmGreen.length]);
            lf.position.copy(top).addScaledVector(down,len-.06).addScaledVector(along,x).addScaledVector(up,.04);
            lf.quaternion.copy(_q).multiply(_q.clone().setFromEuler(_e.set(.85+(k%4)*.1,((k%7)-3)*.05,0)));
            lf.scale.set(1,1,.62+(k%3)*.08);
          }
        }
        // rafters from the ridge beam out past the eaves on both sides
        const ridgeY=2.88, eaveY=2.18, eaveB=1.62;
        for(const a of[-2.45,-1.45,-.48,.48,1.45,2.45])for(const side of[-1,1]){
          const t0=local(a,0),t1=local(a,side*eaveB);
          taperTube(g,[V(t0.x,baseY+ridgeY-.06,t0.z),V(t1.x,baseY+eaveY-.06,t1.z)],.045,.04,stallDark);
        }
        {
          const along=V(sx,0,sz).normalize(),W=5.3;
          for(const side of[-1,1]){
            const top=V(at.x,baseY+ridgeY,at.z),dn=V(fx*side*eaveB,eaveY-ridgeY,fz*side*eaveB),L=dn.length();
            thatch(top,along,dn.normalize(),W,L,side>0?11:29,9);
          }
          // the ridge cap: leaves folded over the top, both ways
          for(let x=-W/2+.05,i=0;x<=W/2;x+=.11,i++)for(const side of[-1,1]){
            const q=local(x,0),lf=add(g,leafGeos[i%leafGeos.length],palmGreen[(i+(side>0?3:0))%palmGreen.length],[q.x,baseY+ridgeY+.2,q.z]);
            lf.rotation.set(0,f+(side>0?0:Math.PI),0);lf.rotateX(.5);lf.scale.set(1.15,1,.9);
          }
        }
        // Timber ridge underneath, holding the roof up.
        const ra=local(-2.6,0),rb=local(2.6,0);
        taperTube(g,[V(ra.x,baseY+ridgeY-.06,ra.z),V(rb.x,baseY+ridgeY-.06,rb.z)],.075,.065,stallDark);

        // Rear cooking wall / stall body.
        boxLocal(0,1.08,1.18,[4.15,1.72,.12],stallWood);
        // Small service shelves on back wall.
        boxLocal(-1.25,.96,1.45,[1.15,.055,.28],counterM);
        boxLocal(1.22,.96,1.45,[1.15,.055,.28],counterM);

        // Long ramen counter facing customers.
        boxLocal(0,-.82,.94,[4.15,.13,.50],counterM);
        // Four sturdy counter legs.
        for(const a of[-1.75,-.58,.58,1.75]){
          const q=local(a,-.82);taperTube(g,[V(q.x,baseY+.03,q.z),V(q.x,baseY+.88,q.z)],.055,.048,stallDark);
        }
        // Front apron under counter.
        boxLocal(0,-.68,.69,[3.85,.30,.07],stallDark);

        // Cooking line behind counter: stove, stock pot, prep board and ingredient boxes.
        boxLocal(-1.28,.54,.63,[.72,.76,.62],metalM);
        const pot=local(-1.28,.54);
        add(g,new THREE.CylinderGeometry(.27,.25,.32,12),metalM,[pot.x,baseY+1.14,pot.z]);
        add(g,new THREE.TorusGeometry(.20,.018,6,18),BK.M.black,[pot.x,baseY+1.31,pot.z]).rotation.x=Math.PI/2;
        boxLocal(-.35,.54,1.04,[.85,.07,.50],cookWoodLight);
        for(const [a,b] of[[.62,.52],[1.12,.52],[1.62,.52]]) boxLocal(a,b,.88,[.38,.30,.42],stallDark);

        // Hanging utensil rail and hooks.
        const ua=local(-.72,.88),ub=local(.88,.88);
        taperTube(g,[V(ua.x,baseY+1.82,ua.z),V(ub.x,baseY+1.82,ub.z)],.025,.022,BK.M.black);
        for(const a of[-.55,-.20,.15,.50,.78]){
          const q=local(a,.88);taperTube(g,[V(q.x,baseY+1.80,q.z),V(q.x,baseY+1.54,q.z)],.009,.007,BK.M.black);
          add(g,new THREE.TorusGeometry(.045,.009,5,10),BK.M.black,[q.x,baseY+1.49,q.z]).rotation.x=Math.PI/2;
        }

        // Bowls and little condiment jars give the bar life.
        for(const a of[-1.55,-.65,.28,1.18]) bowl(a,-.66,1.04);
        for(const a of[-1.82,1.72]){
          const q=local(a,-.58);
          add(g,new THREE.CylinderGeometry(.055,.065,.13,8),softShared(0x9b4c32),[q.x,baseY+1.08,q.z]);
          add(g,new THREE.CylinderGeometry(.045,.045,.025,8),stallDark,[q.x,baseY+1.16,q.z]);
        }

        // --- Hand-built tropical ramen-bar aesthetic ---
        // Rope lashings around structural joints make the stall feel assembled by hand.
        function lashing(a,b,yy,r=.085){
          const q=local(a,b);
          for(let j=0;j<4;j++){
            const ring=add(g,new THREE.TorusGeometry(r+j*.004,.012,5,14),cookRope,
              [q.x,baseY+yy+j*.032,q.z]);
            ring.rotation.x=Math.PI/2; ring.rotation.z=f+j*.11;
          }
        }
        for(const a of[-2.05,2.05]){
          lashing(a,-.72,2.18,.082); lashing(a,.72,2.18,.082);
        }

        // Rough layered fascia under the palm roof.
        for(let i=0;i<7;i++){
          const a=-1.78+i*.59,q=local(a,-.78);
          const fascia=add(g,new THREE.BoxGeometry(.54,.18,.10),
            i%3===0?counterM:stallWood,[q.x,baseY+2.30+(i%2)*.025,q.z]);
          fascia.rotation.y=f+(i%2?.025:-.018);
        }

        // Weathered cloth shop banner tucked safely inside the stall.
        {
          const q=local(-1.62,.82);
          const cloth=new THREE.MeshStandardMaterial({color:0x8f3f2f,roughness:1,side:THREE.DoubleSide});
          const banner=add(g,new THREE.PlaneGeometry(.58,.72),cloth,[q.x,baseY+1.82,q.z]);
          banner.rotation.y=f;
          // Simple pale circular emblem, intentionally abstract/no text.
          const emblem=add(g,new THREE.CircleGeometry(.16,18),softShared(0xd6c6a0),
            [q.x-fx*.008,baseY+1.82,q.z-fz*.008]);
          emblem.rotation.y=f;
        }

        // Darker heat-stained cooking backsplash.
        boxLocal(-.58,.91,1.10,[2.58,.78,.055],softShared(0x3a2c22));

        // Chunky serving ledge with visibly uneven front blocks.
        for(let i=0;i<8;i++){
          const a=-1.78+i*.51,q=local(a,-.90);
          const edge=add(g,new THREE.BoxGeometry(.47,.13,.16),
            i%3===0?counterM:stallWood,[q.x,baseY+.98+(i%2)*.012,q.z]);
          edge.rotation.y=f+(i%2?.012:-.014);
        }

        // Extra crockery cluster on the customer-facing counter.
        for(const a of[-1.25,-.25,.88]){
          bowl(a,-.84,1.11);
        }

        // Low under-counter storage shelf, kept away from the cook aisle.
        boxLocal(0,-.62,.34,[3.45,.08,.42],stallDark);
        for(const a of[-1.28,-.76,.88,1.34]){
          const q=local(a,-.62);
          add(g,new THREE.BoxGeometry(.34,.27,.31),iSafeMat(a),[q.x,baseY+.50,q.z]);
        }
        function iSafeMat(a){ return a<0?stallWood:counterM; }

        // Clear cook workspace between the front counter and rear cooking line.
        // This central aisle is intentionally kept free of props so an NPC cook can stand,
        // turn, prep and move along the full length of the stall.
        {
          const q=local(0,-.02);
          const mat=add(g,new THREE.BoxGeometry(2.75,.018,.62),cookRopeDark,[q.x,baseY+.025,q.z]);
          mat.rotation.y=f;
        }

        // Four ramen-bar stools; center-front remains a little more open for serving.
        for(const a of[-1.55,-.55,.55,1.55]) stool(a,-1.34,0,a,-.82);

        // Side seating extension: two communal tables, with room to walk between them; a stool at each
        // end of a table and two along its outer side, none of them sharing a spot or near a post
        // (WG.COOK_SEATS lays the same seats out for the server)
        for(const [b,out] of[[-.40,-1],[1.45,1]]){
          trestle(3.95,b,1.30,.70,.74);
          stool(3.0,b,Math.PI/2,3.95,b);stool(4.9,b,Math.PI/2,3.95,b);
          stool(3.6,b+out*.64,0,3.6,b);stool(4.3,b+out*.64,0,4.3,b);
        }

        // Side seating canopy: the same full coconut fronds laid over a simple timber lean-to.
        const awningInnerA=local(2.30,-1.15),awningInnerB=local(2.30,2.15);
        const awningOuterA=local(5.60,-1.15),awningOuterB=local(5.60,2.15);
        taperTube(g,[V(awningInnerA.x,baseY+2.18,awningInnerA.z),V(awningInnerB.x,baseY+2.18,awningInnerB.z)],.055,.046,stallDark);
        taperTube(g,[V(awningOuterA.x,baseY+1.90,awningOuterA.z),V(awningOuterB.x,baseY+1.90,awningOuterB.z)],.055,.046,stallDark);
        post(5.60,-1.15,1.90,.060,stallDark); post(5.60,2.15,1.90,.060,stallDark);
        for(const bb of[-1.1,-.6,-.1,.4,.9,1.4,1.85,2.1]){
          const ri=local(2.30,bb),ro=local(5.60,bb);
          taperTube(g,[V(ri.x,baseY+2.15,ri.z),V(ro.x,baseY+1.91,ro.z)],.030,.024,stallWood);
        }

        {   // the side canopy: the same coconut-leaf thatch, one face sloping away from the stall
          const inner=local(2.30,.5),outer=local(5.72,.5);
          const top=V(inner.x,baseY+2.22,inner.z),dn=V(outer.x-inner.x,(baseY+1.86)-(baseY+2.22),outer.z-inner.z),L=dn.length();
          thatch(top,V(fx,0,fz),dn.normalize(),3.50,L,57,6);
        }
        // Warm lanterns under the eaves.
        lantern(-1.75,-.96,2.02,.55);lantern(1.75,-.96,2.02,.55);

        // --- HIGH-VISIBILITY DETAIL PASS ---
        // Large back-bar shelving unit with clearly visible contents.
        for(const yy of[1.18,1.52,1.86]){
          boxLocal(0,.54,yy,[3.55,.075,.34],counterM);
        }
        for(const a of[-1.55,-1.05,-.55,-.05,.45,.95,1.45]){
          const q=local(a,.48);
          taperTube(g,[V(q.x,baseY+1.03,q.z),V(q.x,baseY+2.03,q.z)],.032,.028,stallDark);
        }
        // Big visible bowls, jars and bottles across the shelving.
        for(let row=0;row<3;row++)for(let i=0;i<7;i++){
          const a=-1.45+i*.48,q=local(a,.38);
          if(row===0){
            add(g,new THREE.CylinderGeometry(.115,.085,.09,10),i%2?ceramicM:softShared(0xa9b39a),
                [q.x,baseY+1.27,q.z]);
          }else{
            const h=.16+(i%3)*.04;
            add(g,new THREE.CylinderGeometry(.055,.065,h,8),softShared([0x8b4c32,0x66784c,0xb58442][i%3]),
                [q.x,baseY+(row===1?1.61:1.94),q.z]);
          }
        }

        // Large hanging pots/pans so the cooking area reads from outside.
        for(let i=0;i<5;i++){
          const q=local(-1.15+i*.58,.20);
          taperTube(g,[V(q.x,baseY+2.18,q.z),V(q.x,baseY+1.72,q.z)],.012,.009,BK.M.black);
          const pan=add(g,new THREE.CylinderGeometry(.15,.19,.055,10),metalM,[q.x,baseY+1.64,q.z]);
          pan.rotation.x=Math.PI/2;
        }

        // Strong exterior lantern row under the front eave.
        for(const a of[-1.35,-.68,0,.68,1.35]) lantern(a,-1.02,2.18,.42);

        // Side service cart beneath the awning, along its open end (out of the way between the tables).
        boxLocal(5.22,.52,.67,[.56,.10,.92],counterM);
        for(const da of[-.21,.21])for(const db of[-.36,.36]){
          const q=local(5.22+da,.52+db);
          taperTube(g,[V(q.x,baseY+.03,q.z),V(q.x,baseY+.62,q.z)],.045,.038,stallDark);
        }
        // Large baskets and bowls on cart.
        for(const b of[.24,.52,.80]){
          const q=local(5.22,b);
          add(g,new THREE.CylinderGeometry(.14,.10,.10,10),ceramicM,[q.x,baseY+.78,q.z]);
        }

        // Large storage crates and rice sacks clustered beside the kitchen.
        for(const [a,b,sc] of[[-2.55,.35,1],[-2.52,.88,.82],[2.48,.95,.88]]){
          const q=local(a,b);
          const cr=add(g,new THREE.BoxGeometry(.52*sc,.42*sc,.48*sc),stallDark,[q.x,baseY+.22*sc,q.z]);
          cr.rotation.y=f+(a<0?.08:-.06);
          for(const yy of[-.13,.13]){
            const band=add(g,new THREE.BoxGeometry(.56*sc,.045,.52*sc),counterM,[q.x,baseY+.22*sc+yy*sc,q.z]);
            band.rotation.y=cr.rotation.y;
          }
        }

        // Awning-side string of small warm lamps.
        {
          const aa=local(2.42,1.60),bb=local(4.16,1.60);
          taperTube(g,[V(aa.x,baseY+1.84,aa.z),V(bb.x,baseY+1.84,bb.z)],.009,.007,BK.M.black);
          for(let i=0;i<5;i++){
            const q=local(2.55+i*.36,1.60);
            add(g,new THREE.SphereGeometry(.055,8,6),M.glow,[q.x,baseY+1.78,q.z]).name='cookBulbGlass';
          }
        }


        // --- Dense lived-in ramen stall detail pass ---

        // Stacked ramen bowls and cups on the rear shelves.
        for(const [aa,bb] of[[-1.58,.49],[-1.25,.49],[1.05,.49],[1.38,.49]]){
          const q=local(aa,bb);
          for(let j=0;j<4;j++)add(g,new THREE.CylinderGeometry(.105-j*.006,.085,.045,12),ceramicM,[q.x,baseY+1.51+j*.042,q.z]);
        }
        for(const aa of[-.92,.78]){
          const q=local(aa,.49);
          for(let j=0;j<3;j++)add(g,new THREE.CylinderGeometry(.055,.050,.095,10),j%2?ceramicM:softShared(0xa7b3a1),[q.x+sx*j*.13,baseY+1.51,q.z+sz*j*.13]);
        }

        // Second stock pot, kettle and wok/pan on the cooking line.
        {
          const q=local(-1.78,.55);
          add(g,new THREE.CylinderGeometry(.20,.18,.26,12),metalM,[q.x,baseY+1.08,q.z]);
          add(g,new THREE.CylinderGeometry(.15,.15,.025,12),BK.M.black,[q.x,baseY+1.225,q.z]);
        }
        {
          const q=local(-.84,.55);
          add(g,new THREE.SphereGeometry(.16,10,7),metalM,[q.x,baseY+1.10,q.z],[1,.72,1]);
          const sp=taperTube(g,[V(q.x+sx*.12,baseY+1.12,q.z+sz*.12),V(q.x+sx*.31,baseY+1.18,q.z+sz*.31)],.028,.014,metalM);
        }
        {
          const q=local(.08,.55);
          const wok=add(g,new THREE.SphereGeometry(.24,12,7,0,Math.PI*2,0,Math.PI/2),metalM,[q.x,baseY+1.05,q.z],[1,.34,1]);
          taperTube(g,[V(q.x+sx*.18,baseY+1.08,q.z+sz*.18),V(q.x+sx*.55,baseY+1.12,q.z+sz*.55)],.025,.018,stallDark);
        }

        // Ingredient jars, sauce bottles and spice containers across the prep area.
        const jarCols=[0x8e3e2b,0x4d6d43,0xb98543,0x6c4930,0xc2a56f];
        for(let i=0;i<9;i++){
          const q=local(.50+i*.17,.55);
          const jm=softShared(jarCols[i%jarCols.length]);
          add(g,new THREE.CylinderGeometry(.045,.050,.13+(i%3)*.025,8),jm,[q.x,baseY+1.07,q.z]);
          add(g,new THREE.CylinderGeometry(.048,.048,.018,8),stallDark,[q.x,baseY+1.145+(i%3)*.012,q.z]);
        }

        // Hanging ladles, strainers and pans — silhouettes under the roof.
        for(let i=0;i<6;i++){
          const a=-1.12+i*.43,q=local(a,.86);
          taperTube(g,[V(q.x,baseY+1.80,q.z),V(q.x,baseY+1.47-(i%2)*.06,q.z)],.010,.007,metalM);
          if(i%2===0){
            const pan=add(g,new THREE.TorusGeometry(.085,.012,6,14),metalM,[q.x,baseY+1.40,q.z]);pan.rotation.x=Math.PI/2;
          }else add(g,new THREE.SphereGeometry(.065,8,5),metalM,[q.x,baseY+1.40,q.z],[1,.25,1]);
        }

        // Wooden serving trays and chopstick cups on counter.
        for(const a of[-1.20,.48,1.32]){
          const q=local(a,-.66);
          const tray=add(g,new THREE.BoxGeometry(.42,.025,.25),stallDark,[q.x,baseY+1.035,q.z]);tray.rotation.y=f;
        }
        for(const a of[-1.92,1.92]){
          const q=local(a,-.62);
          add(g,new THREE.CylinderGeometry(.065,.075,.18,9),counterM,[q.x,baseY+1.10,q.z]);
          for(let j=0;j<5;j++){
            const dx=(j-2)*.012;
            const stick=taperTube(g,[V(q.x+sx*dx,baseY+1.14,q.z+sz*dx),V(q.x+sx*(dx+.02),baseY+1.48,q.z+sz*(dx+.02))],.006,.004,stallDark);
          }
        }

        // Towel, chopping board, knife and food-prep clutter.
        {
          const q=local(-.34,.55);
          const chop=add(g,new THREE.BoxGeometry(.50,.035,.35),cookWoodLight,[q.x,baseY+1.095,q.z]);chop.rotation.y=f;
          const kn=add(g,new THREE.BoxGeometry(.27,.015,.035),metalM,[q.x+sx*.10,baseY+1.125,q.z+sz*.10]);kn.rotation.y=f+.25;
          const kh=add(g,new THREE.BoxGeometry(.12,.028,.045),stallDark,[q.x-sx*.10,baseY+1.13,q.z-sz*.10]);kh.rotation.y=f+.25;
        }
        {
          const q=local(1.72,-.52);
          const towel=add(g,new THREE.BoxGeometry(.34,.42,.018),awningLight,[q.x,baseY+.72,q.z]);towel.rotation.y=f;towel.rotation.z=.05;
        }

        // Produce baskets / sacks beside the stall.
        for(const [a,b,sc] of[[-2.38,.58,.85],[-2.52,.10,.70],[2.45,.66,.76]]){
          const q=local(a,b);
          for(let j=0;j<4;j++){const rr=add(g,new THREE.TorusGeometry(.20*sc-j*.008,.014,6,16),cookRope,[q.x,baseY+.05+j*.045,q.z]);rr.rotation.x=Math.PI/2;}
          for(let j=0;j<5;j++)add(g,new THREE.SphereGeometry(.045*sc,7,5),j%2?softShared(0x63844d):softShared(0xb36b38),
            [q.x+sx*((j%3)-1)*.07,q.y||baseY+.22,q.z+sz*((j%3)-1)*.07]);
        }
        for(const [a,b] of[[-2.48,1.04],[2.52,1.08]]){
          const q=local(a,b);
          const sack=add(g,BK.def(.24,.35,.20,260+Math.round(a*10),2),softShared(0x9d8565),[q.x,baseY+.30,q.z]);
          sack.rotation.y=f+.15;
        }

        // Small water bucket and wash basin near prep side.
        {
          const q=local(-2.42,-.38);
          add(g,new THREE.CylinderGeometry(.20,.17,.30,10),metalM,[q.x,baseY+.17,q.z]);
          add(g,new THREE.TorusGeometry(.20,.012,6,16),BK.M.black,[q.x,baseY+.32,q.z]).rotation.x=Math.PI/2;
        }
        {
          const q=local(-2.05,.18);
          const basin=add(g,new THREE.CylinderGeometry(.25,.18,.10,12),metalM,[q.x,baseY+.86,q.z]);
        }

        // Solid where it stands (in its own units; the stools aren't: you stand or sit on them): the
        // counter, the cooking line and back wall, the posts, the side tables, the cart and the crates.
        // The aisle behind the counter stays open from both ends, so the cook (and you) can walk in.
        const solid=(a,b,r)=>{const q=local(a,b);K.block(q.x,q.z,r);};
        for(let a=-1.9;a<=1.91;a+=.38)solid(a,-.82,.26);
        for(const [a,r] of[[-1.28,.4],[-.35,.36],[.62,.24],[1.12,.24],[1.62,.24]])solid(a,.54,r);
        for(let a=-1.9;a<=1.91;a+=.38)solid(a,1.08,.16);
        for(const [a,b] of[[-2.25,-1.28],[2.25,-1.28],[-2.25,1.18],[2.25,1.18]])solid(a,b,.13);
        for(const [a,b] of[[5.60,-1.15],[5.60,2.15]])solid(a,b,.09);
        for(const b of[-.40,1.45])for(const a of[3.59,3.95,4.31])solid(a,b,.34);
        for(const b of[.24,.52,.80])solid(5.22,b,.2);
        for(const [a,b,sc] of[[-2.55,.35,1],[-2.52,.88,.82],[2.48,.95,.88]])solid(a,b,.3*sc);
        solid(-2.42,-.38,.22);solid(-2.05,.18,.27);
      }else{
        // Construction site remains readable as the future stall footprint.
        for(const c of corners)taperTube(g,[V(c.x,y(c.x,c.z),c.z),V(c.x,y(c.x,c.z)+.9,c.z)],.05,.04,M.wood2);
        for(let i=0;i<4;i++){const a=corners[i],b=corners[(i+1)%4];taperTube(g,[V(a.x,y(a.x,a.z)+.8,a.z),V(b.x,y(b.x,b.z)+.8,b.z)],.01,.01,M.bone);}
      }
    },
  };
  // ---- end project models ----
  function projBuild() {
    if (projs.group) { scene.remove(projs.group); projs.group = null; UI.solidTops.set('projects', null); }
    UI.blockers = UI.blockers.filter(o => o.type !== 'project');
    projs.seats = [];
    if (!WG.feature('settlement') || village.stage == null || typeof BK === 'undefined') return;
    const { M, V, add, taperTube, plank } = BK, g = new THREE.Group(), y = (x, z) => groundAt(x, z);
    const block = (x, z, r, top, base) => UI.blockers.push({ type: 'project', state: {}, x, z, r, top, base });
    projs.seats = [];
    const seat = (x, z, face, top) => projs.seats.push({ x, z, face, top });   // a stool you can sit on (a project's: the Cooking Shelter's)
    const K = { g, y, block, seat, fire: VSITE.fire, sea: VSITE.sea };
    PROJ_MODELS.store(K, VSITE.store);   // the storehouse, from the start
    for (const p of projs.list) {
      const P = PROJ[p.id], at = P && VSITE[P.spot]; if (!at || !PROJ_MODELS[p.id] || p.open === false) continue;   // (not staked out until its villager has come)
      PROJ_MODELS[p.id](K, at, p.built, p);
    }
    // The Fishing Dock, built (S6): places to sit on its edge, legs over the water, facing out, and at
    // its end facing the sea (only where none of its crates and barrels stand)
    if (projs.list.some(p => p.id === 'dock' && p.built)) {
      const D = VSITE.dock, R = RULES.SETTLEMENT.DOCK_DECK, fx = Math.sin(D.face), fz = Math.cos(D.face), sx = Math.cos(D.face), sz = -Math.sin(D.face);
      const spots = [[1.45, 4.2, 1], [-1.45, 4.2, -1], [1.45, 7.6, 1], [-1.45, 7.6, -1], [.7, R.TO - .35, 0], [-.7, R.TO - .35, 0]];
      for (const [side, d, out] of spots) {
        const x = D.x + sx * side + fx * d, z = D.z + sz * side + fz * d;
        if (UI.blockers.some(b => b.type === 'project' && Math.hypot(b.x - x, b.z - z) < b.r + .35)) continue;
        const face = out ? Math.atan2(sx * out, sz * out) : D.face;
        seat(x, z, face, R.TOP - Math.max(groundAt(x, z), -.75));
      }
    }
    // A model's own Tidewife lanterns (the dock's): no lights of their own (each one costs every
    // pixel; the game lights them from its pool, UI.villageLamps), kept out of the bake and lit after
    // dark with the village's own lights.
    const keep = [], own = [];
    g.updateMatrixWorld(true);
    g.traverse(o => { if (o.isLight) own.push(o); });
    own.forEach(o => o.parent.remove(o));
    projs.lights = [];
    g.traverse(o => {
      if (!/(LanternGlass|BulbGlass)$/.test(o.name)) return;
      const box = o.parent, flame = box.children.find(c => /LanternFlame$/.test(c.name)), halo = box.children.find(c => /LanternHalo$/.test(c.name));
      // the glass shines by itself once lit, so a lantern reads as lit from across the village, not
      // only when it's near enough to borrow one of the game's few real lights (390-loop.js)
      o.material = new THREE.MeshBasicMaterial({ color: /Bulb/.test(o.name) ? 0xFFD98A : 0xFFC46B });
      const w = o.getWorldPosition(new THREE.Vector3());
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: carveGlowTex, color: 0xFFC66A, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      glow.position.copy(w); glow.userData.base = /Bulb/.test(o.name) ? 1.1 : 1.8; glow.scale.setScalar(glow.userData.base); noInk.add(glow); g.add(glow); keep.push(glow);
      projs.lights.push({ mats: [o.material], cols: [o.material.color.clone()], flame, haloMesh: halo, glow, spotPos: /Lantern/.test(o.name) ? { x: w.x, z: w.z, y: w.y } : null });
      for (const m of [o, flame, halo]) if (m) { keep.push(m); noInk.add(m); }
    });
    const dark = villageDark(), now = performance.now();
    for (const L of projs.lights) { L.k = villageLevel(); L.on = L.want = dark; L.at = now; }
    g.traverse(o => { if (o.isMesh && !keep.includes(o)) { o.castShadow = true; o.receiveShadow = true; } });
    bake(g, keep);
    scene.add(g); projs.group = g; UI.solidTops.set('projects', g);
  }
  function projUpdate(m) {
    if (!m || !m.projects) return;
    projs.list = m.projects; projs.store = m.store || {};
    const key = village.stage + '|' + m.projects.map(p => p.id + (p.built ? 1 : 0) + (p.open === false ? 'x' : '')).join(',');
    if (key !== projs.builtKey || !projs.group) { projs.builtKey = key; layoutReady.then(projBuild); }
    if (UI.panels.isOpen('storehouse')) storeRender();
  }
  // The Fishing Dock's deck, once it's built: the height of its top over (x, z) (WG.dockDeckAt),
  // or null. You can walk out along it over the sea (380-jumping.js, 390-loop.js; the server agrees).
  UI.dockAt = (x, z) => (WG.feature('settlement') && village.stage != null && projs.list.some(p => p.id === 'dock' && p.built) ? WG.dockDeckAt(x, z) : null);
  UI.villageProjects = () => projs.list;   // (the Cooking Shelter's recipes ask whether it's built: 393-crab-pots-and-meals.js)
  UI.net.on('welcome', m => { projs.builtKey = ''; projUpdate(m.village); });
  UI.net.on('village', projUpdate);

  // E: at a project's site, give to it; at the storehouse, open it.
  const projNear = () => {
    if (!WG.feature('settlement') || village.stage == null) return null;
    let best = null, bd = RULES.SETTLEMENT.PROJECT_REACH;
    for (const p of projs.list) { const at = PROJ[p.id] && VSITE[PROJ[p.id].spot]; if (!at || p.built || p.open === false) continue; const d = Math.hypot(at.x - px, at.z - pz); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  const storeNear = () => WG.feature('settlement') && village.stage != null && Math.hypot(VSITE.store.x - px, VSITE.store.z - pz) < RULES.SETTLEMENT.STORE_REACH;
  UI.acts.push(() => {
    if (storeNear()) { UI.panels.open('storehouse'); return true; }
    const p = projNear(); if (!p) return false;
    net.send({ t: 'project-give', id: p.id }); return true;
  });
  const projTag = document.createElement('div');
  projTag.className = 'revivetag hidden'; projTag.style.whiteSpace = 'pre-line'; projTag.style.textAlign = 'center';
  document.body.appendChild(projTag);
  UI.onFrame(() => {
    const p = state === 'play' && !panelOpen() ? projNear() : null, st = !p && state === 'play' && !panelOpen() && storeNear();
    projTag.classList.toggle('hidden', !p && !st);
    if (p) projTag.textContent = `Press ${keyLabel(prefs.binds.act)} to give to ${PROJ[p.id].name}\n` + Object.entries(p.need).map(([k, n]) => `${itemName(k)} ${p.have[k] || 0}/${n}`).join(' · ');
    else if (st) projTag.textContent = `Press ${keyLabel(prefs.binds.act)} to open the storehouse`;
  });

  // The storehouse panel: what's in it (take one, or all), and what's in your bag (put one, or all).
  const storeEl = document.createElement('div');
  storeEl.className = 'panel gone'; storeEl.id = 'storehouse';
  storeEl.setAttribute('role', 'dialog'); storeEl.setAttribute('aria-modal', 'true'); storeEl.setAttribute('aria-labelledby', 'storeTitle');
  storeEl.innerHTML = `<div class="sheet storex"><header><h2 id="storeTitle">The storehouse</h2><button type="button" class="x" data-close aria-label="Close">&times;</button></header>
    <p class="note">One chest for the whole village. Anyone can put things in, and anyone can take them out.</p>
    <h3>In the storehouse</h3><div class="storeList" id="storeIn"></div>
    <h3>In your bag</h3><div class="storeList" id="storeMine"></div></div>`;
  document.body.appendChild(storeEl);
  const storeRow = (k, n, put) => `<div class="storeRow"><img src="${itemIcon(k)}" alt=""><span>${esc(itemName(k))}</span><b>${n}</b>`
    + `<button type="button" data-k="${k}" data-n="1" data-put="${put ? 1 : ''}">${put ? 'Put 1' : 'Take 1'}</button>`
    + (n > 1 ? `<button type="button" data-k="${k}" data-n="${n}" data-put="${put ? 1 : ''}">${put ? 'Put all' : 'Take all'}</button>` : '') + '</div>';
  const storeHtml = { in: null, mine: null };
  function storeRender() {
    const inStore = Object.entries(projs.store).filter(([, n]) => n > 0), mine = Object.entries(stats.inv || {}).filter(([k, n]) => n > 0 && WG.ITEMS[k]);
    const a = inStore.length ? inStore.map(([k, n]) => storeRow(k, n, false)).join('') : '<p class="note">Empty.</p>';
    const b = mine.length ? mine.map(([k, n]) => storeRow(k, n, true)).join('') : '<p class="note">Nothing to put in.</p>';
    if (a !== storeHtml.in) $('storeIn').innerHTML = storeHtml.in = a;   // (only when it changed: `me` comes several times a second)
    if (b !== storeHtml.mine) $('storeMine').innerHTML = storeHtml.mine = b;
  }
  storeEl.addEventListener('click', e => {
    const b = e.target.closest('[data-k]'); if (!b || !net) return;
    net.send({ t: 'store', item: b.dataset.k, n: +b.dataset.n, put: !!b.dataset.put });
  });
  UI.panels.register('storehouse', { el: storeEl, onOpen() { storeHtml.in = storeHtml.mine = null; storeRender(); } });
  UI.net.on('me', () => { if (UI.panels.isOpen('storehouse')) storeRender(); });
  if (window.__dbg) __dbg.projects = () => ({ list: projs.list.map(p => ({ id: p.id, built: p.built, have: p.have })), store: { ...projs.store }, built: !!projs.group, near: (projNear() || {}).id || null, store_near: storeNear(), seats: (projs.seats || []).map(q => ({ x: +q.x.toFixed(2), z: +q.z.toFixed(2), top: q.top })) });
