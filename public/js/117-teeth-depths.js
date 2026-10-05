  // ================= The Teeth, second half (task C6, flag `region-teeth`) =================
  // Crystal lamps (a cold light in your hand: its own lights, and the fog pulled back round it;
  // the server agrees in teeth.js lampLights), frozen waterfalls hanging down cliffs
  // (RULES.TEETH.FROZEN_FALLS), crystals growing in the ice cave's deep caverns (its `branch`,
  // server/regions/teeth.js), and avalanches ('avalanche' from server/systems/teeth.js): a
  // rumble and a crack up the slope, then a wall of snow rolling down its corridor.
  (() => {
  const on = () => WG.feature('region-teeth') && WG.feature('bigworld');
  const cold = 0x9FD8FF;

  // ---- the crystal lamp ----
  UI.itemIcons.crystal_lamp = (g, fill) => {
    g.lineWidth = 3; g.beginPath(); g.arc(32, 9, 5, 0, 7); g.stroke();
    fill('#DDE3EA', () => g.rect(20, 14, 24, 6));
    fill('#CFEEFA', () => g.rect(22, 20, 20, 26));
    fill('#BFEEFC', () => { g.moveTo(32, 22); g.lineTo(38, 34); g.lineTo(32, 44); g.lineTo(26, 34); g.closePath(); });
    fill('#DDE3EA', () => g.rect(18, 46, 28, 7));
    g.lineWidth = 2; g.beginPath(); g.moveTo(22, 20); g.lineTo(22, 46); g.moveTo(42, 20); g.lineTo(42, 46); g.stroke();
  };
  // (the old look, with items2 off: a little cage with a glowing crystal in it)
  UI.heldModels.crystal_lamp = (g, add) => {
    add(new THREE.CylinderGeometry(.05, .05, .02, 8), softShared(0xDDE3EA), 0, -.1, 0);
    add(new THREE.CylinderGeometry(.05, .05, .02, 8), softShared(0xDDE3EA), 0, -.26, 0);
    const f = add(new THREE.OctahedronGeometry(.045, 0), new THREE.MeshBasicMaterial({ color: 0xBFEEFC }), 0, -.18, 0);
    f.scale.set(.8, 1.4, .8); g.userData.flame = f; g.userData.cold = true;
  };
  const lampOf = av => (av && av.heldKey === 'crystal_lamp' && av.held && av.held.userData.flame) || null;
  // Two cold lights: on your lamp, and on the nearest friend's.
  const lampLights = [0, 1].map(() => { const l = new THREE.PointLight(cold, 0, 14, 1.4); scene.add(l); return l; });
  const lv = new THREE.Vector3();
  // Lights for the fog (390-loop.js): lamps in hand, yours and friends' (above ground).
  UI.lampLights = list => {
    if (!on() || !inGame()) return;
    const R = RULES.TEETH.LAMP.LIGHT;
    if (lampOf(hero) && !myCave) list.push({ x: px, z: pz, r: R });
    remotes.forEach(r => { if (lampOf(r.av) && !r.dead && !r.av.under) { const q = r.remote.sample(); list.push({ x: q.x, z: q.z, r: R }); } });
  };

  // ---- frozen waterfalls: ice hanging down a cliff from its lip, icicles along the edges ----
  const iceTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), r = mulberry32(262);
    g.fillStyle = '#bfe2ef'; g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${.3 + r() * .5})`; g.fillRect(r() * 64, r() * 256, 1 + r() * 4, 30 + r() * 120); }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(90,150,180,${.15 + r() * .25})`; g.fillRect(r() * 64, r() * 256, 1 + r() * 3, 20 + r() * 80); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const iceFallM = new THREE.MeshBasicMaterial({ map: iceTex, color: 0xeaf6fb, side: THREE.DoubleSide });   // (unlit: ice glows pale whichever way the cliff faces)
  const icicleM = soft(0xD8F0F8), poolM = soft(0xBFE3F0);
  const frozen = [];
  // The way down from (x, z): step downhill until the ground levels out (or 40 m).
  function fallPath(x, z) {
    const pts = [];
    let cx = x, cz = z;
    for (let i = 0; i < 160; i++) {
      const s = WG.slopeAt(cx, cz), y = groundAt(cx, cz);
      pts.push([cx, y, cz, s]);
      if (i > 8 && s.g < .45) break;
      if (s.g < .01) break;
      cx -= s.gx / s.g * .25; cz -= s.gz / s.g * .25;
      if (pts.length > 1 && Math.hypot(cx - x, cz - z) > 40) break;
    }
    return pts;
  }
  function buildFrozen() {
    if (frozen.length || !on()) return;
    const rng = mulberry32(2604);
    for (const [x, z, w] of RULES.TEETH.FROZEN_FALLS) {
      const path = fallPath(x, z);
      if (path.length < 4) continue;
      const g = new THREE.Group(), pos = [], uv = [], idx = [], lip = path[0][1];
      let v = 0;
      path.forEach(([px0, gy, pz0, s], i) => {
        const dx = -s.gx / (s.g || 1), dz = -s.gz / (s.g || 1), sx = -dz, sz = dx;
        const below = Math.max(0, lip - gy), out = .35 + Math.min(1.2, below * .03), cx = px0 + dx * out, cz = pz0 + dz * out, y = gy + .1;
        const ww = w * (1 - Math.min(.35, below * .006)) * (.9 + Math.sin(i * .7) * .1);   // narrowing as it froze, a little wavy
        if (i) { const p = path[i - 1]; v += Math.hypot(px0 - p[0], gy - p[1], pz0 - p[2]); }
        pos.push(cx - sx * ww / 2, y, cz - sz * ww / 2, cx + sx * ww / 2, y, cz + sz * ww / 2);
        uv.push(0, v / 8, 1, v / 8);
        if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        // icicles along the edges, and lumps of ice where it bulged
        if (i % 6 === 3) for (const e of [-1, 1]) {
          const ic = new THREE.Mesh(new THREE.ConeGeometry(.12 + rng() * .1, 1 + rng() * 1.6, 6), icicleM);
          ic.rotation.x = Math.PI; ic.position.set(cx + sx * e * ww * .5, y - .4, cz + sz * e * ww * .5); g.add(ic);
        }
        if (i % 9 === 5) { const b = new THREE.Mesh(new THREE.SphereGeometry(.7 + rng() * .5, 8, 6), icicleM); b.scale.set(w * .18, 1.4, .5); b.position.set(cx + dx * .2, y, cz + dz * .2); b.lookAt(cx + dx * 3, y, cz + dz * 3); g.add(b); }
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const ribbon = new THREE.Mesh(geo, iceFallM); g.add(ribbon); noInk.add(ribbon);
      // a fringe of icicles hanging off the lip
      const [lx, ly, lz, ls] = path[1], ldx = -ls.gx / (ls.g || 1), ldz = -ls.gz / (ls.g || 1);
      for (let k = 0; k < 7; k++) {
        const u = (k / 6 - .5) * w * .9, ic = new THREE.Mesh(new THREE.ConeGeometry(.1 + rng() * .08, .6 + rng() * 1.2, 6), icicleM);
        ic.rotation.x = Math.PI; ic.position.set(lx + ldz * -u + ldx * .4, ly - .2, lz + ldx * u + ldz * .4); g.add(ic);
      }
      // the frozen pool at the foot
      const [fx, fy, fz] = path[path.length - 1], pool = new THREE.Mesh(new THREE.CircleGeometry(w * .8, 20), poolM);
      pool.rotation.x = -Math.PI / 2; pool.position.set(fx, fy + .05, fz); g.add(pool);
      shadows(g); scene.add(g);
      frozen.push({ g, x, z, len: path.length });
    }
  }

  // ---- the deep caverns: crystals growing from the floor and roof of the ice cave's branch ----
  const crystalM = [new THREE.MeshBasicMaterial({ color: 0xBFEEFC }), new THREE.MeshBasicMaterial({ color: 0xD6C8F2 }), new THREE.MeshBasicMaterial({ color: 0xEAFAFF })];
  let depths = null;
  const hallLight = new THREE.PointLight(cold, 0, 18, 1.6); scene.add(hallLight);
  function cluster(rng, n, size) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const h = size * (.5 + rng()), r = size * (.09 + rng() * .06), m = crystalM[(rng() * 3) | 0], c = new THREE.Group();
      c.rotation.set((rng() - .5) * 1.1, rng() * 6.28, (rng() - .5) * 1.1); g.add(c);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, h, 6), m); body.position.y = h / 2; c.add(body);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(r, r * 2.2, 6), m); tip.position.y = h + r * 1.1; c.add(tip);
    }
    return g;
  }
  function buildDepths(caves) {
    if (depths) { scene.remove(depths.g); depths = null; }
    const cave = on() && (caves || []).find(c => c.id === 'icecave');
    if (!cave) return;
    let first = cave.nodes.findIndex((n, i) => i > 0 && n.s < cave.nodes[i - 1].s);   // the branch starts where s goes back
    if (first < 0) return;
    const nodes = cave.nodes.slice(first + 1), s0 = cave.nodes[first].s, g = new THREE.Group(), rng = mulberry32(2605);
    nodes.forEach((n, i) => {
      const far = n.s - s0, b = nodes[Math.min(nodes.length - 1, i + 1)], a = nodes[Math.max(0, i - 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, rx = -(b.z - a.z) / l, rz = (b.x - a.x) / l;
      const count = far < 8 ? 1 : far < 18 ? 2 : 4;
      for (let k = 0; k < count; k++) {
        const side = (rng() < .5 ? -1 : 1) * (.45 + rng() * .4), x = n.x + rx * side * n.w, z = n.z + rz * side * n.w, hit = Caves.caveHit(cave, x, z);
        if (!hit) continue;
        const size = .4 + far / 34 * 1.2 * rng() + .3, onRoof = far > 12 && rng() < .35, c = cluster(rng, 3 + ((rng() * 4) | 0), size);
        if (onRoof) { c.rotation.x = Math.PI; c.position.set(x, hit.roof - .05, z); } else c.position.set(x, hit.floor - .05, z);
        g.add(c);
      }
    });
    const end = nodes[nodes.length - 1], mid = nodes[Math.max(0, nodes.length - 4)];
    hallLight.position.set((end.x + mid.x) / 2, (end.y + mid.y) / 2 + 2.5, (end.z + mid.z) / 2);
    scene.add(g);
    depths = { g, n: g.children.length, cave };
  }

  // ---- avalanches ----
  const slides = new Map();   // id -> { ...message, born, start (s), g, balls, dust, toldInside }
  const snowM = soft(0xF4F7FA), crackM = new THREE.MeshBasicMaterial({ color: 0x5A7A90 });
  const dustTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, 'rgba(255,255,255,.95)'); grd.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grd; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const DUST = 160;
  function newSlide(m) {
    const g = new THREE.Group(), sx = -m.dz, sz = m.dx, rng = mulberry32(m.id * 31 + 7);
    // the crack where the slab breaks away, across the top of its corridor
    const crack = new THREE.Mesh(new THREE.BoxGeometry(m.w, .12, .25), crackM);
    crack.position.set(m.x, groundAt(m.x, m.z) + .08, m.z); crack.rotation.y = Math.atan2(sx, sz) + Math.PI / 2; g.add(crack);
    // the snow: boulders of it, rolling and tumbling in a wall across the corridor
    const balls = [];
    for (let i = 0; i < 16; i++) {
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), snowM), r = 1 + rng() * 1.6;
      b.scale.setScalar(r); b.visible = false; g.add(b);
      balls.push({ b, r, side: (i / 15 - .5) * m.w * .95, lag: rng() * 5, spin: .5 + rng() * 2 });
    }
    // a cloud of powder over and behind it
    const geo = new THREE.BufferGeometry(), p = new Float32Array(DUST * 3), seed = [];
    for (let i = 0; i < DUST; i++) seed.push([(rng() - .5) * m.w * 1.2, rng() * 14, rng() * 5, rng() * 6.28]);
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, map: dustTex, transparent: true, opacity: .8, depthWrite: false }));
    dust.frustumCulled = false; dust.visible = false; g.add(dust); noInk.add(dust); noInk.add(crack);
    scene.add(g);
    return { ...m, born: performance.now() / 1000, g, crack, balls, dust, seed, sx, sz };
  }
  // Is (x, z) in its corridor: how far along, and how far to the side.
  const inSlide = (s, x, z) => { const rx = x - s.x, rz = z - s.z; return { along: rx * s.dx + rz * s.dz, side: Math.abs(rx * s.sx + rz * s.sz) }; };
  UI.net.on('avalanche', m => {
    if (!on()) return;
    const s = newSlide(m); slides.set(m.id, s);
    const me = inSlide(s, px, pz), close = Math.hypot(m.x - px, m.z - pz) < m.len + 60;
    if (!close || !inGame()) return;
    toast(me.side < m.w / 2 + 2 && me.along > -5 && me.along < m.len + 5 ? 'A crack like a shot, high above you: the snow is coming down! Get out of its path, or behind a boulder.' : 'Somewhere up the slope, the snow breaks loose with a roar.');
  });
  let shake = 0;
  UI.onFrame(dt => {
    const now = performance.now() / 1000;
    // the lamps' light (cold and steady, the faintest pulse)
    const mine = on() && inGame() ? lampOf(hero) : null;
    let other = null, od = 1e9;
    if (on()) remotes.forEach(r => { const f = lampOf(r.av); if (!f || r.dead) return; f.getWorldPosition(lv); const d = lv.distanceTo(camera.position); if (d < od) { od = d; other = f; } });
    const dark = Math.max(myCave ? 1 : 0, WG.nightFactor(t) * .9 + .3);
    [mine, other].forEach((f, i) => {
      const l = lampLights[i];
      if (!f) { l.intensity = 0; return; }
      f.getWorldPosition(lv); l.position.copy(lv); l.intensity = (1.6 + Math.sin(now * 2.2 + i) * .08) * dark;
      f.rotation.y += dt * .6;
    });
    // the hall's crystals glow faintly when you're down there
    hallLight.intensity = depths && myCave && myCave.id === 'icecave' ? .9 + Math.sin(now * .8) * .15 : 0;
    // avalanches: the rumble, then the snow running down
    let quake = 0;
    for (const [id, s] of slides) {
      const run = now - s.born - s.warn, front = run * s.speed, d = Math.hypot(s.x + s.dx * Math.max(0, front) - px, s.z + s.dz * Math.max(0, front) - pz);
      if (run < 0) { quake = Math.max(quake, (1 + run / s.warn) * .25 * Math.max(0, 1 - Math.hypot(s.x - px, s.z - pz) / (s.len + 60))); s.crack.scale.x = Math.min(1, (s.warn + run) / s.warn * 1.5); continue; }
      if (front > s.len + 30) { scene.remove(s.g); s.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); slides.delete(id); continue; }
      quake = Math.max(quake, Math.max(0, 1 - d / 50) * .9);
      const fade = Math.max(0, 1 - Math.max(0, front - s.len) / 30);
      for (const q of s.balls) {
        const a = Math.min(s.len + 8, Math.max(0, front - q.lag)), x = s.x + s.dx * a + s.sx * q.side, z = s.z + s.dz * a + s.sz * q.side;
        q.b.visible = fade > 0; q.b.position.set(x, groundAt(x, z) + q.r * .55, z);
        q.b.rotation.set(run * q.spin * 2, 0, run * q.spin); q.b.scale.setScalar(q.r * (.4 + .6 * fade));
      }
      s.dust.visible = true; s.dust.material.opacity = .8 * fade;
      const p = s.dust.geometry.attributes.position.array;
      s.seed.forEach(([side, up, back, ph], i) => {
        const a = Math.max(0, front - back - 2), x = s.x + s.dx * a + s.sx * (side + Math.sin(now + ph) * 1.5), z = s.z + s.dz * a + s.sz * side;
        p[i * 3] = x; p[i * 3 + 1] = groundAt(x, z) + 1 + (up * (.3 + .7 * ((now * .5 + ph) % 1))); p[i * 3 + 2] = z;
      });
      s.dust.geometry.attributes.position.needsUpdate = true;
    }
    shake = quake;
    if (shake > .01 && !Cut.on) { camera.position.x += (Math.random() - .5) * shake * .5; camera.position.y += (Math.random() - .5) * shake * .5; camera.position.z += (Math.random() - .5) * shake * .5; }
  });

  UI.net.on('welcome', m => { buildFrozen(); buildDepths(m.caves); });
  UI.teethDepths = {   // (for tests and the console)
    frozen: () => frozen.map(f => ({ x: f.x, z: f.z, len: f.len })),
    crystals: () => (depths ? depths.n : 0),
    slides: () => [...slides.values()].map(s => ({ id: s.id, x: s.x, z: s.z, len: s.len })),
    lamp: () => lampLights[0].intensity,
    get shaking() { return shake; },
  };
  })();
