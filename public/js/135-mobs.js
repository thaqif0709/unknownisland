  // ================= Mobs (P5) =================
  // Every creature the server runs (server/mobs/): the Stilled, the test dummy, and later
  // the Crawler and bosses. Each kind draws itself from public/js/mobs/<kind>.js (joined
  // right after this part):
  //   UI.mobs.register('stilled', { make(id) -> Object3D, pose(mob, dt, now) })
  // mob = { id, kind, mesh, state, stateAt, extra, hitAt } is played back from the snapshot
  // ('m': [id, kind, x, z, face, state, extra, health?]). Telegraphs (the warning before an attack)
  // are drawn here as ink shapes on the ground.
  const MOB_KINDS = {};
  UI.mobs = { register(kind, def) { MOB_KINDS[kind] = def; }, all: () => mobs };
  const mobs = new Map();   // id -> mob
  function makeUnknownMob() {   // a kind with no drawing yet: a plain grey peg, so it's at least visible
    const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(.25, .3, 1.4, 8), softShared(0x9A948A));
    m.position.y = .7; g.add(m); return g;
  }
  function syncMobs(list) {
    const seen = new Set(), now = performance.now();
    for (const [id, kind, x, z, f, st, extra, health] of list || []) {
      seen.add(id);
      let m = mobs.get(id);
      if (!m) {
        const def = MOB_KINDS[kind];
        m = { id, kind, remote: new Net.Remote(x, z, f), mesh: def ? def.make(id) : makeUnknownMob(), state: st, stateAt: now, hitAt: 0 };
        if (!m.mesh.parent) scene.add(m.mesh);
        mobs.set(id, m);
      } else m.remote.push(x, z, f, 0, 0);
      if (m.state !== st) { m.state = st; m.stateAt = now; }
      m.extra = extra;
      m.health = health;   // (0-1, ordinary creatures only, flag mobbars: 136-mob-bars.js)
    }
    for (const [id, m] of mobs) if (!seen.has(id)) { scene.remove(m.mesh); mobs.delete(id); }
  }
  function clearMobs() { mobs.forEach(m => scene.remove(m.mesh)); mobs.clear(); clearTelegraphs(); }

  // ---- telegraphs: a ring (or strip, or wedge) inked on the ground that darkens until the blow lands.
  // The shapes are draped over the terrain vertex by vertex, so hills don't swallow half of them.
  const telegraphs = [];
  const tgInk = new THREE.MeshBasicMaterial({ color: 0x2B211F, side: THREE.DoubleSide, depthWrite: false });
  const tgFillMat = tell => new THREE.MeshBasicMaterial({ color: tell === 'white' ? 0xFBF8EF : 0xC4574F, transparent: true, opacity: .15, side: THREE.DoubleSide, depthWrite: false });
  const tgRedInk = new THREE.MeshBasicMaterial({ color: 0xB3392A, side: THREE.DoubleSide, depthWrite: false });
  // (flag combat2: a white tell can be guarded and parried, a red one only rolled through. In the
  // last moments before it lands a glint flashes over the creature, white or red: the cue to answer.)
  const glintTex = tell => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.translate(32, 32); g.fillStyle = tell === 'white' ? '#FFFDF6' : '#D2432F'; g.strokeStyle = '#2B211F'; g.lineWidth = 4;
    g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 9 : 28; g.lineTo(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r); } g.closePath(); g.stroke(); g.fill();
    return new THREE.CanvasTexture(c);
  };
  const glintMats = { white: new THREE.SpriteMaterial({ map: glintTex('white'), depthTest: false, transparent: true }), red: new THREE.SpriteMaterial({ map: glintTex('red'), depthTest: false, transparent: true }) };
  // A shape built in its own plane (x across, y forward) laid on the ground at (cx, cz), turned by a.
  function drape(geo, cx, cz, a, lift) {
    const pos = geo.attributes.position, ca = Math.cos(a), sa = Math.sin(a);
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i), v = pos.getY(i), wx = cx + u * ca + v * sa, wz = cz - u * sa + v * ca;
      pos.setXYZ(i, wx, groundAt(wx, wz) + lift, wz);
    }
    pos.needsUpdate = true; geo.computeBoundingSphere();
    return geo;
  }
  function addTelegraph(m) {
    const c2 = WG.feature('combat2') && WG.feature('combat'), tell = c2 ? (m.tell || 'white') : 'red';
    const g = new THREE.Group(), fill = new THREE.Mesh(undefined, tgFillMat(tell)), a = m.a || 0, edgeInk = tell === 'red' && c2 ? tgRedInk : tgInk;
    const put = (geo, mat, lift) => { const mesh = new THREE.Mesh(drape(geo, m.x, m.z, a, lift), mat); mesh.renderOrder = 5; g.add(mesh); return mesh; };
    if (m.shape === 'line') {
      const len = m.len || 4, w = m.w || 1;
      fill.geometry = drape(new THREE.PlaneGeometry(w, len, 2, Math.ceil(len * 2)).translate(0, len / 2, 0), m.x, m.z, a, .1);
      const edge = t => new THREE.PlaneGeometry(t === 'side' ? .09 : w, t === 'side' ? len : .09, 1, t === 'side' ? Math.ceil(len * 2) : 1);
      put(edge('side').translate(-w / 2, len / 2, 0), edgeInk, .12); put(edge('side').translate(w / 2, len / 2, 0), edgeInk, .12);
      put(edge('end').translate(0, 0, 0), edgeInk, .12); put(edge('end').translate(0, len, 0), edgeInk, .12);
    } else {
      const r = m.r || 2, cone = m.shape === 'cone', half = cone ? (m.w || .6) : Math.PI;
      const start = cone ? Math.PI / 2 - half : 0, arc = cone ? half * 2 : Math.PI * 2;   // a wedge centred on +y: forward
      fill.geometry = drape(new THREE.RingGeometry(.01, r, 48, 6, start, arc), m.x, m.z, a, .1);
      put(new THREE.RingGeometry(r - .09, r, 48, 1, start, arc), edgeInk, .12);
    }
    fill.renderOrder = 5;
    g.add(fill);
    scene.add(g);
    let glint = null;
    if (c2) { glint = new THREE.Sprite(glintMats[tell]); glint.visible = false; glint.renderOrder = 8; scene.add(glint); }
    telegraphs.push({ g, fill, start: performance.now(), ms: m.ms || 800, glint, mob: m.id });
  }
  function clearTelegraphs() { telegraphs.forEach(t => { scene.remove(t.g); if (t.glint) scene.remove(t.glint); }); telegraphs.length = 0; }
  UI.net.on('telegraph', addTelegraph);
  UI.net.on('mobhit', m => { const mob = mobs.get(m.id); if (mob) mob.hitAt = performance.now(); });

  UI.onFrame(dt => {
    const now = performance.now();
    mobs.forEach(m => {
      const p = m.remote.sample();
      m.mesh.position.set(p.x, groundAt(p.x, p.z), p.z);
      m.mesh.rotation.y = p.face;
      const def = MOB_KINDS[m.kind];
      if (def && def.pose) def.pose(m, dt, now);
      const since = now - m.hitAt;   // a shudder when hit
      if (since < 300) m.mesh.rotation.z = Math.sin(since * .06) * .12 * (1 - since / 300); else if (m.hitAt) { m.mesh.rotation.z = 0; m.hitAt = 0; }
    });
    for (let i = telegraphs.length - 1; i >= 0; i--) {
      const t = telegraphs[i], k = (now - t.start) / t.ms;
      if (k >= 1.25) { scene.remove(t.g); if (t.glint) scene.remove(t.glint); telegraphs.splice(i, 1); continue; }
      t.fill.material.opacity = k < 1 ? .15 + k * .4 : .55 * (1.25 - k) * 4;   // darkens to the moment it lands, then fades
      if (t.glint) {   // the glint over the creature: the last moments before it lands
        const mob = mobs.get(t.mob), on = mob && k > .55 && k < 1.02;
        t.glint.visible = !!on;
        if (on) {
          if (!mob.top) { const b = new THREE.Box3().setFromObject(mob.mesh); mob.top = Math.min(8, b.max.y - mob.mesh.position.y); }
          const q = (k - .55) / .45, s = .5 + q * .9 + Math.sin(now / 40) * .06;
          t.glint.position.set(mob.mesh.position.x, mob.mesh.position.y + mob.top + .6, mob.mesh.position.z); t.glint.scale.set(s, s, 1);
          t.glint.material.rotation = q * 2;
        }
      }
    }
  });
