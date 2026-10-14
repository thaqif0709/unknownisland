  // ================= Dormant bosses (flag settlement, the Landing's quests S0) =================
  // A boss that lies in the world from the start (RULES.BOSSES.DORMANT; the welcome's `dormant`
  // says where): the Tidewife on the west shore, a wreck half sunk in the sand with her lanterns
  // dark, her legs and claws buried, so she reads as a wreck and nothing more. Drawn with her own model in a still pose while she isn't
  // fighting; once beaten, her broken shell stays there, darker and lower, without kelp or sail.
  // E beside her ('boss-wake') looks at the wreck, or, with lamp oil, lights her lanterns: the
  // server decides whether that wakes her (only the Landing's last quest, or after she settled
  // back down). Now and then at night one lantern flickers.
  const dormant = new Map();   // id -> { id, x, z, face, mesh, flickerAt }
  const DORM_SINK = -1.55, BEATEN_SINK = -1.8;   // m her body sits below her feet's usual height: deep enough that her legs are under the sand

  function stillPose(d, beaten) {
    const u = d.mesh.userData;
    if (!u.body) return;
    u.body.position.y = beaten ? BEATEN_SINK : DORM_SINK;
    u.body.rotation.set(beaten ? .1 : .04, 0, beaten ? .22 : .1);   // settled crooked in the sand
    u.light.intensity = 0;
    u.glow.emissiveIntensity = 0;
    u.glow.color.setHex(0x4a3f33);   // (cold glass; this model's glow is its own)
    u.eyes.forEach(e => { e.flame.visible = false; e.halo.visible = false; e.stalk.scale.y = .55; e.lamp.position.set(e.tip.x, e.tip.y * .55, e.tip.z); });   // eyestalks drawn in
    u.arms.forEach(a => { a.visible = false; });   // claws buried: nothing says crab, only wreck
    u.kelp.visible = !beaten;
    u.sail.visible = !beaten;
  }
  // The wreck's debris round her, so she lies in her own mess like any old wreck: planks half in
  // the sand, ribs arching out of it, a barrel and crates, a rope coil, a broken spar and heaps
  // of kelp, on the sand only (none in the sea). Seeded by where she lies, so everyone sees the
  // same; it stays whatever she does. One baked mesh per material.
  function debrisAround(d) {
    const { M, V, add, def, taperTube, plank } = BK, g = new THREE.Group();
    let seed = Math.abs(Math.round(d.x * 31 + d.z * 17)) || 1;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const spot = (rMin, rMax) => {   // somewhere on the sand round her, in her own frame
      for (let i = 0; i < 12; i++) {
        const a = rnd() * Math.PI * 2, r = rMin + rnd() * (rMax - rMin), x = Math.sin(a) * r, z = Math.cos(a) * r;
        const wx = d.x + x * Math.cos(d.face) + z * Math.sin(d.face), wz = d.z - x * Math.sin(d.face) + z * Math.cos(d.face), y = groundAt(wx, wz);
        if (y > -.15) return { x: wx, z: wz, y };
      }
      return null;
    };
    const at = (q, p, sink) => { q.position.set(p.x, p.y - sink, p.z); return q; };
    for (let i = 0; i < 14; i++) {   // loose planks, flat or propped, half buried
      const p = spot(3.5, 15); if (!p) continue;
      const L = 1.2 + rnd() * 2.2, q = plank(g, [0, 0, 0], [.32 + rnd() * .2, .1, L], [(rnd() - .5) * .35, rnd() * Math.PI, (rnd() - .5) * .3], rnd() < .5 ? M.wood : M.wood2);
      at(q, p, .03);
    }
    for (let i = 0; i < 4; i++) {   // ribs of the hull arching out of the sand
      const p = spot(5, 12); if (!p) continue;
      // (each rises from the sand and curls over, leaning towards her, like a hull's rib left behind)
      const a = Math.atan2(d.x - p.x, d.z - p.z) + (rnd() - .5) * .8, dx = Math.sin(a), dz = Math.cos(a), h = 1.2 + rnd() * 1.2, w = .9 + rnd() * .5;
      taperTube(g, [V(p.x, p.y - .4, p.z), V(p.x + dx * w * .15, p.y + h * .55, p.z + dz * w * .15), V(p.x + dx * w * .55, p.y + h * .95, p.z + dz * w * .55), V(p.x + dx * w * 1.1, p.y + h, p.z + dz * w * 1.1)], .15, .05, M.wood2);
    }
    { const p = spot(4, 9); if (p) { const q = add(g, new THREE.CylinderGeometry(.34, .34, .9, 10), M.wood, [0, 0, 0]); q.rotation.set(Math.PI / 2, rnd() * Math.PI, .2); at(q, p, -.12);   // a barrel on its side
        for (const o of [-.3, .3]) { const r = add(g, new THREE.TorusGeometry(.35, .03, 5, 14), M.black, [0, 0, 0]); r.rotation.copy(q.rotation); r.rotateX(Math.PI / 2); r.position.copy(q.position).add(V(0, 0, 0)); r.translateZ(o); } } }
    for (let i = 0; i < 2; i++) {   // crates, tilted into the sand
      const p = spot(4, 12); if (!p) continue;
      const s = .6 + rnd() * .3, q = add(g, new THREE.BoxGeometry(s, s, s), i ? M.wood2 : M.wood, [0, 0, 0]);
      q.rotation.set((rnd() - .5) * .5, rnd() * Math.PI, (rnd() - .5) * .5); at(q, p, s * .25);
    }
    { const p = spot(3.5, 8); if (p) { const q = add(g, new THREE.TorusGeometry(.32, .07, 6, 16), M.wood2, [0, 0, 0]); q.rotation.x = Math.PI / 2; at(q, p, -.05);   // a coil of rope
        const q2 = add(g, new THREE.TorusGeometry(.22, .06, 6, 14), M.wood2, [0, 0, 0]); q2.rotation.x = Math.PI / 2; at(q2, p, -.15); } }
    { const p = spot(6, 13); if (p) { const a = rnd() * Math.PI, L = 4.5; taperTube(g, [V(p.x - Math.cos(a) * L / 2, p.y + .05, p.z - Math.sin(a) * L / 2), V(p.x + Math.cos(a) * L / 2, p.y + .25, p.z + Math.sin(a) * L / 2)], .2, .13, M.wood); } }   // a broken spar
    for (let i = 0; i < 9; i++) {   // heaps of kelp, mostly towards the sea
      const p = spot(2.5, 14); if (!p) continue;
      at(add(g, def(.5 + rnd() * .5, .14, .35 + rnd() * .3, 900 + i, 1), M.kelp, [0, 0, 0]), p, .02).rotation.y = rnd() * Math.PI;
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    bake(g);
    scene.add(g);
    return g;
  }
  // Her torn sail stirs in the wind while she sleeps: the top stays on the yard, the cloth lower
  // down sways, slowly and in gusts, a little more in rain and storms (a softer version of her
  // fighting sway in mobs/tidewife.js; only while someone's near enough to see it).
  function sailInWind(d, t) {
    const sail = d.mesh.userData.sail;
    if (!sail || !sail.visible) return;
    const a = sail.geometry.attributes.position.array, b = sail.userData.base;
    const gust = .55 + .45 * Math.sin(t * .23 + d.x) * Math.sin(t * .61 + d.z), k = gust * (env.weather === 'storm' || env.weather === 'fogstorm' ? 1.6 : env.weather === 'rain' ? 1.25 : 1);
    for (let i = 0; i < a.length; i += 3) {
      const u = (i / 3) % 15 / 14, v = Math.floor((i / 3) / 15) / 10;
      a[i] = b[i] + Math.sin(t * .9 + v * 3.2 + u * 4.5) * .05 * v * k;
      a[i + 2] = b[i + 2] + (Math.sin(t * 1.1 + u * 3.6 + v * 2) * .07 + .05) * v * k;   // (and bellies out a little downwind)
    }
    sail.geometry.attributes.position.needsUpdate = true; sail.geometry.computeVertexNormals();
  }
  // She's solid while she lies there (asleep, or her broken shell): a row of circles along her
  // hull, measured from her model, that you walk round like a rock (390-loop.js pushes you out of
  // UI.blockers). Too tall to jump onto. Gone while she's up and fighting.
  // Her solid footprint follows her model: every point of her (not the sail) that stands out of the
  // sand, up to head height, marks the 1 m cell it's over; each marked cell is a small circle you
  // walk round. So the hull, the stern and the eyestalks block you where they are, and the open sand
  // beside them doesn't.
  function hullBlockers(d) {
    const m = d.mesh, v = new THREE.Vector3(), cells = new Map(), C = 1;
    m.updateMatrixWorld(true);
    m.userData.body.traverse(o => {
      if (!o.isMesh || !o.visible || o === m.userData.sail || !o.geometry || !o.geometry.attributes.position) return;
      for (let q = o; q && q !== m; q = q.parent) if (!q.visible) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 2) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        const gy = groundAt(v.x, v.z);
        if (v.y < gy + .15 || v.y > gy + 2.2) continue;   // under the sand, or high overhead
        const k = Math.floor(v.x / C) + ',' + Math.floor(v.z / C), c = cells.get(k) || { n: 0, x: 0, z: 0 };
        c.n++; c.x += v.x; c.z += v.z; cells.set(k, c);
      }
    });
    return [...cells.values()].filter(c => c.n >= 3).map(c => ({ type: 'wreck', state: {}, r: .7, x: c.x / c.n, z: c.z / c.n }));
  }
  function setSolid(d, on) {
    UI.blockers = UI.blockers.filter(o => !(d.hull || []).includes(o));
    if (on) d.hull = hullBlockers(d);   // (again each time: asleep and beaten she lies differently)
    if (on) UI.blockers.push(...d.hull);
    const pose = on ? (d.beatenPose ? 'beaten' : 'asleep') : 'gone';   // (measured again only when she lies differently: it's slow)
    if (d._topsPose !== pose) { d._topsPose = pose; UI.solidTops.set('wreck:' + (d.id || 'tidewife'), on ? d.mesh.userData.body : null); }   // (her hull's height: glide over, land on her: 381)
  }
  function dormantShow(d) {
    if (!d.debris && typeof BK !== 'undefined') d.debris = debrisAround(d);
    const b = UI.bosses.get(d.id), st = b ? b.state : 'dormant';
    const want = st !== 'fighting';
    if (want && !d.mesh) {
      const def = MOB_KINDS['boss_' + d.id];
      if (!def) return;
      d.mesh = def.make(0);
      if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
      d.mesh.position.set(d.x, groundAt(d.x, d.z), d.z);
      d.mesh.rotation.y = d.face;
      scene.add(d.mesh);
    }
    if (d.mesh) { d.mesh.visible = want; if (want) stillPose(d, st === 'beaten'); d.beatenPose = st === 'beaten'; setSolid(d, want); }
  }
  UI.net.on('welcome', m => {
    dormant.forEach(d => { if (d.mesh) scene.remove(d.mesh); if (d.debris) scene.remove(d.debris); setSolid(d, false); });
    dormant.clear();
    for (const r of m.dormant || []) dormant.set(r.id, { ...r, mesh: null, debris: null, flickerAt: 0 });
    layoutReady.then(() => dormant.forEach(dormantShow));
  });
  UI.net.on('boss', v => { const d = dormant.get(v.id); if (d) dormantShow(d); });
  // the bell rung at the lowest tide: she answers in her sleep, one lantern flaring for a moment
  UI.net.on('bossfx', m => { if (m.k !== 'stir') return; const d = dormant.get(m.boss); if (d) { d.flickerAt = performance.now(); d.flickerLong = true; } });

  // E beside her (asked by 230-actions act() through UI.bosses.act, before a beaten boss's echo)
  const nearDormant = () => {
    let best = null;
    dormant.forEach(d => {
      const b = UI.bosses.get(d.id), r = RULES.BOSSES.DORMANT[d.id];
      if (b && (b.state === 'fighting' || b.state === 'beaten')) return;
      if (r && Math.hypot(d.x - px, d.z - pz) < r.REACH) best = d;
    });
    return best;
  };
  const echoAct = UI.bosses.act;
  UI.bosses.act = () => {
    if (WG.feature('settlement') && state === 'play' && net) {
      const d = nearDormant();
      if (d) { net.send({ t: 'boss-wake', id: d.id }); return true; }
    }
    return echoAct();
  };

  const wreckTag = document.createElement('div');
  wreckTag.className = 'revivetag hidden';
  document.body.appendChild(wreckTag);
  UI.onFrame(() => {
    const d = state === 'play' ? nearDormant() : null;
    wreckTag.classList.toggle('hidden', !d);
    if (d) {
      const r = RULES.BOSSES.DORMANT[d.id], oil = (stats.inv[r.WAKE_ITEM] || 0) > 0;
      wreckTag.textContent = `Press ${keyLabel(prefs.binds.act)} to ${oil ? 'light the old lanterns' : 'look at the old wreck'}`;
    }
    // now and then, at night, one of her lanterns flickers in its sleep
    const now = performance.now();
    dormant.forEach(dd => { if (dd.mesh && dd.mesh.visible && Math.hypot(dd.x - px, dd.z - pz) < 160) sailInWind(dd, now / 1000); });
    dormant.forEach(dd => {
      const u = dd.mesh && dd.mesh.visible && dd.mesh.userData, b = UI.bosses.get(dd.id);
      if (!u || !u.glow || (b && b.state === 'beaten')) return;
      if (!dd.flickerAt) dd.flickerAt = now + 20000 + Math.random() * 40000;
      const len = dd.flickerLong ? 1600 : 350, on = (dd.flickerLong || WG.nightFactor(t) > .5) && now > dd.flickerAt && now < dd.flickerAt + len;
      u.glow.emissiveIntensity = on ? (dd.flickerLong ? 1.2 : .5) : 0;
      if (now > dd.flickerAt + len) { dd.flickerAt = now + 30000 + Math.random() * 60000; dd.flickerLong = false; }
    });
  });
  if (window.__dbg) __dbg.dormant = () => [...dormant.values()].map(d => ({ id: d.id, shown: !!(d.mesh && d.mesh.visible), debris: d.debris ? d.debris.children.length : 0, y: d.mesh ? +d.mesh.userData.body.position.y.toFixed(2) : null, near: nearDormant() === d, hull: (d.hull || []).map(o => [+o.x.toFixed(1), +o.z.toFixed(1), +o.r.toFixed(1)]), sail: d.mesh && d.mesh.userData.sail ? +d.mesh.userData.sail.geometry.attributes.position.array[d.mesh.userData.sail.geometry.attributes.position.array.length - 1].toFixed(5) : null }));
