  // ================= The village (flag settlement, S1) =================
  // The site on the Landing's north-east cove (WG.SETTLEMENT) as it grows through its stages (the welcome's
  // `village`, then { t: 'village', stage } as the Landing's quest line is solved):
  //   campfire   a cold ring of stones and two driftwood logs: somebody was here once
  //   camp       its fire burns for good (that's the island's fire RULES.SETTLEMENT.FIRE_ID, drawn by
  //              140-fires.js), with log seats round it
  //   settlement more seats, a lean-to and a pile of driftwood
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
    if (village.group) { scene.remove(village.group); village.group = null; }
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
        village.lights.push({ mats: [glass], cols: [vLampGlow.color], halo: halos.length - 1, pool: village.lampSpots.length, spot: true });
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
        taperTube(g, [V(a.x, ya, a.z), V((a.x + b.x) / 2, (ya + yb) / 2 - span * .08, (a.z + b.z) / 2), V(b.x, yb, b.z)], .01, .01, M.black);
      }
      // the Tidewife's lantern eye, on a post by the fire: the village's trophy
      const T = VSITE.trophy, gy = y(T.x, T.z);
      taperTube(g, [V(T.x, gy, T.z), V(T.x, gy + 1.4, T.z)], .09, .07, M.wood2);
      const eye = M.glow.clone();
      lamps.push(add(g, def(.24, .24, .24, 7, 2), eye, [T.x, gy + 1.62, T.z]));
      halos.push([T.x, gy + 1.62, T.z]);
      village.lights.push({ mats: [eye], cols: [M.glow.color], halo: halos.length - 1 });
      for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; taperTube(g, [V(T.x + Math.sin(a) * .27, gy + 1.38, T.z + Math.cos(a) * .27), V(T.x + Math.sin(a) * .3, gy + 1.62, T.z + Math.cos(a) * .3), V(T.x, gy + 1.92, T.z)], .02, .015, M.black); }
      block(T.x, T.z, .3);
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    bake(g, lamps);
    lamps.forEach(q => { q.castShadow = false; noInk.add(q); });
    for (const [x, hy, z] of halos) {   // a soft glow round each lamp, stronger at night
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: carveGlowTex, color: 0xFFC66A, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5 }));
      h.position.set(x, hy, z); h.scale.set(2.6, 2.6, 1); noInk.add(h); g.add(h); village.halos.push(h);
    }
    for (const sp of village.lampSpots) {   // a warm pool of light on the ground under each lamp, at night
      const pool = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), new THREE.MeshBasicMaterial({ map: carveGlowTex, color: 0xFFB25A, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(sp.x, groundAt(sp.x, sp.z) + .06, sp.z); pool.renderOrder = 2;
      noInk.add(pool); g.add(pool); village.pools.push(pool);
    }
    if (villageHas('camp')) village.lights.push({ fire: true });   // the central fire flares up after dark too
    const dark = villageDark(), now = performance.now();
    for (const L of village.lights) { L.k = dark ? 1 : 0; L.on = dark; L.at = now; L.cols = L.cols || []; L.mats = L.mats || []; }   // (as it should be now: no waiting when it's just been built)
    village.dark = dark;
    scene.add(g); village.group = g;
    UI.blockers.push(...village.blockers);
  }

  // Seats: you can stand on one, and V beside one sits you on it, facing the fire (380-jumping.js asks).
  const seatNear = (x, z, r) => village.seats.find(s => Math.hypot(s.x - x, s.z - z) < r);
  // the lamps lend themselves to the fires' light pool at night (390-loop.js: the nearest lit things get a real light)
  UI.villageLamps = () => village.lights.filter(L => L.spot && L.k > .5).map(L => village.lampSpots[L.pool]);   // (only the lit ones)
  // How the central fire burns, 0.3 (low embers, by day) to 1 (after dark): 390-loop.js scales it.
  UI.villageFireLevel = () => { const L = village.lights.find(q => q.fire); return L ? .3 + .7 * L.k : 1; };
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
  // The village's lights (the lamp posts, the fairy lights, the trophy's eye and the fire) come on
  // when it's dark (night, rain, a fog storm) and go out by day, each at its own moment within
  // LIGHT_SPREAD s, catching with a little flicker, so the place lights up bit by bit.
  const LIGHT_SPREAD = 10, LIGHT_FADE = .7, LAMP_OFF = new THREE.Color(0x4A3B2C);
  function villageDark() { return WG.nightFactor(t) > .35 || !!(inGame() && (env.rain || env.fogStorm)); }
  UI.onFrame(dt => {
    if (!village.lights.length) return;
    const now = performance.now(), dark = villageDark();
    if (dark !== village.dark) {   // it's turned: each light gets its own moment to follow
      village.dark = dark;
      for (const L of village.lights) L.at = now + Math.random() * LIGHT_SPREAD * 1000;
    }
    const flick = 1 + Math.sin(now / 260) * .04, now2 = now / 1000;
    for (const L of village.lights) {
      if (L.on !== dark && now >= L.at) L.on = dark;
      L.k = Math.max(0, Math.min(1, L.k + (L.on ? 1 : -1) * dt / LIGHT_FADE));
      // catching: a few quick flickers on the way up
      const k = L.on && L.k < 1 ? L.k * (.55 + .45 * Math.abs(Math.sin(now2 * 31 + L.k * 9))) : L.k;
      if (L.fairy) vFairyMs.forEach((m, i) => m.color.copy(LAMP_OFF).lerp(vFairyCols[i], k * (.82 + .18 * Math.sin(now2 * 2.3 + i * 2.1))));   // twinkling, a little out of step
      else L.mats.forEach((m, i) => m.color.copy(LAMP_OFF).lerp(L.cols[i], k));
      if (L.halo != null && village.halos[L.halo]) village.halos[L.halo].material.opacity = k * .95 * flick;
      if (L.pool != null && village.pools[L.pool]) village.pools[L.pool].material.opacity = k * .55 * flick;
    }
  });
  if (window.__dbg) window.__dbg.villageLights = () => ({ dark: village.dark, list: village.lights.map(L => ({ k: +L.k.toFixed(2), on: L.on, fire: !!L.fire, fairy: !!L.fairy, spot: !!L.spot })) });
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
  // (WG.SETTLEMENT[spot]) as a site: stakes, a frame and a sign with its totals, live. E there gives
  // what you carry that it still needs. Built, it's the building, its sign carved with its givers.
  // The storehouse is a chest by the fire, there from the start: E opens it, to put in and take out.
  const PROJ = {   // what each project is called and where it stands (the server's content/projects.js has the rest)
    dock: { name: 'The Fishing Dock', spot: 'dock' },
    cookhouse: { name: 'The Cooking Shelter', spot: 'table' },
  };
  const projs = { group: null, builtKey: '', signs: new Map(), list: [], store: {} };
  const signTex = new Map();
  const itemName = k => (WG.ITEMS[k] || k);
  function signDraw(p) {   // the sign's face: the name, then each material, or who built it
    let t = signTex.get(p.id);
    if (!t) { const c = document.createElement('canvas'); c.width = 512; c.height = 320; t = new THREE.CanvasTexture(c); signTex.set(p.id, t); }
    const c = t.image, g = c.getContext('2d');
    g.fillStyle = '#C9A77A'; g.fillRect(0, 0, 512, 320);
    g.strokeStyle = '#5A4632'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 310);
    g.fillStyle = '#2B211F'; g.textAlign = 'center'; g.font = 'bold 44px Fredoka, sans-serif';
    g.fillText(PROJ[p.id] ? PROJ[p.id].name : p.id, 256, 62);
    g.font = '600 36px Fredoka, sans-serif';
    if (p.built) {
      g.fillText('Built by', 256, 124);
      const names = p.givers.join(', '); g.font = '600 28px Fredoka, sans-serif';
      const words = names.split(' '); let line = '', y = 170;
      for (const w of words) { if (g.measureText(line + w).width > 460) { g.fillText(line, 256, y); line = ''; y += 36; } line += w + ' '; }
      g.fillText(line, 256, y);
    } else {
      let y = 124;
      for (const [k, n] of Object.entries(p.need)) { g.fillText(`${itemName(k)}  ${p.have[k] || 0} / ${n}`, 256, y); y += 52; }
    }
    t.needsUpdate = true;
  }
  // ---- project models (the viewer page loads this part on its own: keep it to BK, THREE and K) ----
  // Each builds into K.g at `at`: K.y(x, z) is the ground's height, K.block(x, z, r) marks it solid,
  // K.sign(p, x, z, face) puts up a sign, K.fire is the village fire and K.sea the way to the water.
  const PROJ_MODELS = {
    // the storehouse: a chest with iron bands, facing the fire
    store(K, S2) {
      const { M, add } = BK, { g, y } = K, gy = y(S2.x, S2.z), f = Math.atan2(K.fire.x - S2.x, K.fire.z - S2.z);
      const box = add(g, new THREE.BoxGeometry(1.1, .6, .7), M.wood, [S2.x, gy + .3, S2.z]); box.rotation.y = f;
      const lid = add(g, new THREE.CylinderGeometry(.35, .35, 1.1, 10, 1, false, 0, Math.PI), M.wood2, [S2.x, gy + .6, S2.z]); lid.rotation.set(0, f, Math.PI / 2, 'YXZ');
      for (const o of [-.38, .38]) { const band = add(g, new THREE.BoxGeometry(.06, .64, .74), M.black, [S2.x + Math.cos(f) * o, gy + .31, S2.z - Math.sin(f) * o]); band.rotation.y = f; }
      K.block(S2.x, S2.z, .6);
    },
    // the Fishing Dock: stakes in the water and planks on the shore; built, a jetty out into the cove
    dock(K, at, built, p) {
      const { M, V, taperTube, plank } = BK, { g, y } = K;
      const f = K.sea, fx = Math.sin(f), fz = Math.cos(f), sx = Math.cos(f), sz = -Math.sin(f);
      const along = d => ({ x: at.x + fx * d, z: at.z + fz * d });   // d < 0 is on the shore, > 0 out over the water
      if (built) {   // (S6 makes it something to stand and fish on)
        const deck = .55;
        for (let d = -3; d <= 10; d += .55) { const q = along(d); plank(g, [q.x, Math.max(deck, y(q.x, q.z) + .2), q.z], [2.3, .09, .48], [0, f, 0], (Math.round(d / .55) % 3) ? M.wood : M.wood2); }
        for (let d = -1; d <= 10; d += 2.75) for (const s of [-1.05, 1.05]) { const q = along(d); taperTube(g, [V(q.x + sx * s, -1.5, q.z + sz * s), V(q.x + sx * s, deck + .5, q.z + sz * s)], .1, .09, M.wood2); }
      } else {
        for (let d = 0; d <= 8; d += 4) for (const s of [-1.05, 1.05]) { const q = along(d); taperTube(g, [V(q.x + sx * s, -.8, q.z + sz * s), V(q.x + sx * s, 1.1, q.z + sz * s)], .07, .05, M.wood2); }
        const q = along(-4.5); for (let i = 0; i < 4; i++) plank(g, [q.x + sx * .4, y(q.x, q.z) + .06 + i * .1, q.z + sz * .4], [2, .08, .3], [0, f + (i % 2) * .15, 0], M.wood);
        K.block(q.x + sx * .4, q.z + sz * .4, .8);
      }
      const s = along(-3.5); K.sign(p, s.x + sx * 1.9, s.z + sz * 1.9, f + Math.PI);
    },
    // the Cooking Shelter: corner stakes and a string; built, four posts, a pitched roof, a long table and benches
    cookhouse(K, at, built, p) {
      const { M, V, add, taperTube, plank } = BK, { g, y } = K;
      const f = Math.atan2(K.fire.x - at.x, K.fire.z - at.z), fx = Math.sin(f), fz = Math.cos(f), sx = Math.cos(f), sz = -Math.sin(f);
      const corner = (a, b) => ({ x: at.x + sx * a + fx * b, z: at.z + sz * a + fz * b });
      const cs = [corner(-2, -1.4), corner(2, -1.4), corner(2, 1.4), corner(-2, 1.4)];
      if (built) {
        for (const c of cs) taperTube(g, [V(c.x, y(c.x, c.z), c.z), V(c.x, y(c.x, c.z) + 2.3, c.z)], .09, .08, M.wood2);
        const ty = y(at.x, at.z) + 2.3;
        for (const side of [-1, 1]) { const r = add(g, new THREE.BoxGeometry(4.6, .07, 1.9), vClothM, [at.x + fx * side * .8, ty + .45, at.z + fz * side * .8]); r.rotation.set(side * .5, f, 0, 'YXZ'); }
        taperTube(g, [V(cs[0].x + (cs[3].x - cs[0].x) / 2, ty + .9, cs[0].z + (cs[3].z - cs[0].z) / 2), V(cs[1].x + (cs[2].x - cs[1].x) / 2, ty + .9, cs[1].z + (cs[2].z - cs[1].z) / 2)], .06, .06, M.wood2);
        plank(g, [at.x, y(at.x, at.z) + .75, at.z], [3.2, .08, .8], [0, f, 0], M.wood);
        for (const c of [corner(-1.2, 0), corner(1.2, 0)]) taperTube(g, [V(c.x, y(c.x, c.z), c.z), V(c.x, y(c.x, c.z) + .72, c.z)], .06, .06, M.wood2);
        for (const b of [-.8, .8]) { const q = { x: at.x + fx * b, z: at.z + fz * b }; plank(g, [q.x, y(q.x, q.z) + .42, q.z], [3, .07, .32], [0, f, 0], vDriftM); }
        K.block(at.x, at.z, 1.2);
      } else {
        for (const c of cs) taperTube(g, [V(c.x, y(c.x, c.z), c.z), V(c.x, y(c.x, c.z) + .9, c.z)], .05, .04, M.wood2);
        for (let i = 0; i < 4; i++) { const a = cs[i], b = cs[(i + 1) % 4]; taperTube(g, [V(a.x, y(a.x, a.z) + .8, a.z), V(b.x, y(b.x, b.z) + .8, b.z)], .01, .01, M.bone); }
      }
      const s = corner(-3, -.8); K.sign(p, s.x, s.z, f);
    },
  };
  // ---- end project models ----
  function projBuild() {
    if (projs.group) { scene.remove(projs.group); projs.group = null; }
    UI.blockers = UI.blockers.filter(o => o.type !== 'project');
    projs.signs.clear();
    if (!WG.feature('settlement') || village.stage == null || typeof BK === 'undefined') return;
    const { M, V, add, taperTube, plank } = BK, g = new THREE.Group(), y = (x, z) => groundAt(x, z);
    const block = (x, z, r) => UI.blockers.push({ type: 'project', state: {}, x, z, r });
    const signs = [];
    const sign = (p, x, z, face) => {   // a board on two legs, facing `face`
      const gy = y(x, z), sx = Math.cos(face) * .55, sz = -Math.sin(face) * .55;
      for (const s of [-1, 1]) taperTube(g, [V(x + sx * s, gy, z + sz * s), V(x + sx * s, gy + 1.5, z + sz * s)], .05, .04, M.wood2);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .94), new THREE.MeshBasicMaterial({ map: signTex.get(p.id), side: THREE.DoubleSide }));
      board.position.set(x, gy + 1.15, z); board.rotation.y = face; g.add(board); signs.push(board); noInk.add(board);
      block(x, z, .5);
    };
    const K = { g, y, block, sign, fire: VSITE.fire, sea: VSITE.sea };
    PROJ_MODELS.store(K, VSITE.store);   // the storehouse, from the start
    for (const p of projs.list) {
      const P = PROJ[p.id], at = P && VSITE[P.spot]; if (!at || !PROJ_MODELS[p.id]) continue;
      signDraw(p);
      PROJ_MODELS[p.id](K, at, p.built, p);
    }
    g.traverse(o => { if (o.isMesh && !signs.includes(o)) { o.castShadow = true; o.receiveShadow = true; } });
    bake(g, signs);
    scene.add(g); projs.group = g;
  }
  function projUpdate(m) {
    if (!m || !m.projects) return;
    projs.list = m.projects; projs.store = m.store || {};
    const key = village.stage + '|' + m.projects.map(p => p.id + (p.built ? 1 : 0)).join(',');
    if (key !== projs.builtKey || !projs.group) { projs.builtKey = key; layoutReady.then(projBuild); }
    else for (const p of m.projects) signDraw(p);
    if (UI.panels.isOpen('storehouse')) storeRender();
  }
  UI.net.on('welcome', m => { projs.builtKey = ''; projUpdate(m.village); });
  UI.net.on('village', projUpdate);

  // E: at a project's site, give to it; at the storehouse, open it.
  const projNear = () => {
    if (!WG.feature('settlement') || village.stage == null) return null;
    let best = null, bd = RULES.SETTLEMENT.PROJECT_REACH;
    for (const p of projs.list) { const at = PROJ[p.id] && VSITE[PROJ[p.id].spot]; if (!at || p.built) continue; const d = Math.hypot(at.x - px, at.z - pz); if (d < bd) { bd = d; best = p; } }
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
  if (window.__dbg) __dbg.projects = () => ({ list: projs.list.map(p => ({ id: p.id, built: p.built, have: p.have })), store: { ...projs.store }, built: !!projs.group, near: (projNear() || {}).id || null, store_near: storeNear() });
