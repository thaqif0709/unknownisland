  // ================= Bugs =================
  // Server decides where; here they flit, hover, hop or crawl around that spot.
  let bugs = new Map();
  const bugMats = { firefly: new THREE.MeshBasicMaterial({ color: 0xE8F27A }), moon_moth: new THREE.MeshBasicMaterial({ color: 0xF3EAD6 }),
    cricket: soft(0x6F8F4A), bark_beetle: soft(0x3E3430), dragonfly: soft(0x5F7FA8), wing: new THREE.MeshBasicMaterial({ color: 0xE9F1F3, transparent: true, opacity: .55 }),
    snailShell: new THREE.MeshBasicMaterial({ color: 0xCFE6EA, transparent: true, opacity: .6 }), snail: soft(0xE7DCC8), heart: new THREE.MeshBasicMaterial({ color: 0xD9605A }),
    rain_beetle: soft(0x3F5F6A), shroomCap: new THREE.MeshBasicMaterial({ color: 0x9FE3C8 }), shroomStem: new THREE.MeshBasicMaterial({ color: 0xE9F1DA }),
    lanternFish: soft(0x3E4A5A), lure: new THREE.MeshBasicMaterial({ color: 0xF3D27A }) };
  const GLOW_BUGS = new Set(['firefly', 'moon_moth', 'glow_mushroom', 'lantern_fish', 'glow_worm', 'lantern_beetle', 'moon_jelly', 'anglerfish']);
  // The glowing ones shine: a soft halo round each, drawn on top of the night's fog (050's glowLayer,
  // after the ink pass; hidden behind hills and in caves), the
  // firefly's pulsing as it blinks, and a firefly lights the grass under it a little (a small light,
  // in the light budget with the fires: 390).
  const GLOW = { firefly: [0xE8F27A, 1.9], moon_moth: [0xEDE6FF, 1], glow_mushroom: [0x9FE3C8, 1.1], lantern_fish: [0xF3D27A, 1.1], glow_worm: [0xB6FF7A, .7], lantern_beetle: [0xF2A04A, .9], moon_jelly: [0xBFE8FF, 1.3], anglerfish: [0xFFE08A, .8] };
  const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.75)'); r.addColorStop(.5, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  function addGlow(b) {
    const [col, size] = GLOW[b.key] || [0xFFFFFF, .8];
    b.halo = new THREE.Sprite(glowLayer.behind(new THREE.SpriteMaterial({ map: haloTex, color: col, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false })));
    b.halo.scale.set(size, size, 1); b.haloSize = size; glowLayer.scene.add(b.halo);
    if (b.key === 'firefly') { b.light = new THREE.PointLight(col, 0, 4.5, 1.8); b.mesh.add(b.light); }
  }
  // (flag wildlife: each kind's proper model and its own way of moving, 171-wildlife.js)
  UI.wildLooks = {};
  const wildLook = key => (WG.feature('wildlife') && UI.wildLooks[key]) || null;
  function makeBug(key) {
    if (wildLook(key)) { const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.userData.body = body; wildLook(key).make(body, UI.wildKit); body.userData.wild = true; shadows(body); return g; }
    const g = new THREE.Group(), add = (geo, m, x, y, z) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); g.add(mesh); return mesh; };
    if (key === 'firefly') { add(new THREE.SphereGeometry(.07, 8, 6), bugMats.firefly, 0, 0, 0); add(new THREE.SphereGeometry(.05, 6, 4), bugMats.bark_beetle, 0, .02, .06); }
    else if (key === 'moon_moth') { add(new THREE.SphereGeometry(.04, 6, 4), bugMats.moon_moth, 0, 0, 0);
      for (const sx of [-1, 1]) { const w = add(new THREE.CircleGeometry(.16, 8), bugMats.moon_moth, sx * .13, 0, 0); w.rotation.x = -Math.PI / 2; g.userData['wing' + sx] = w; } }
    else if (key === 'dragonfly') { const b = add(new THREE.CylinderGeometry(.02, .015, .4, 6), bugMats.dragonfly, 0, 0, 0); b.rotation.x = Math.PI / 2;
      for (const sx of [-1, 1]) for (const dz of [-.04, .06]) { const w = add(new THREE.PlaneGeometry(.26, .06), bugMats.wing, sx * .14, .01, dz); w.rotation.x = -Math.PI / 2; } }
    else if (key === 'cricket') { add(new THREE.SphereGeometry(.07, 8, 6), bugMats.cricket, 0, 0, 0).scale.set(.7, .7, 1.5); }
    else if (key === 'glass_snail') { add(new THREE.SphereGeometry(.05, 8, 6), bugMats.snail, 0, .03, .08).scale.set(1, .6, 2.2);
      add(new THREE.SphereGeometry(.03, 6, 4), bugMats.heart, 0, .1, 0); add(new THREE.SphereGeometry(.09, 10, 8), bugMats.snailShell, 0, .1, 0); }
    else if (key === 'rain_beetle') { add(new THREE.SphereGeometry(.08, 8, 6), bugMats.rain_beetle, 0, 0, 0).scale.set(1, .6, 1.2); }
    else if (key === 'glow_mushroom') { for (const [x, z, k] of [[0, 0, 1], [.14, .08, .7], [-.1, .12, .55]]) {
        add(new THREE.CylinderGeometry(.025 * k, .035 * k, .22 * k, 6), bugMats.shroomStem, x, .11 * k, z);
        add(new THREE.SphereGeometry(.09 * k, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), bugMats.shroomCap, x, .2 * k, z); } }
    else if (key === 'lantern_fish') { add(new THREE.SphereGeometry(.14, 10, 8), bugMats.lanternFish, 0, 0, 0).scale.set(1.6, .8, .8);
      const st = add(new THREE.CylinderGeometry(.008, .008, .2, 4), bugMats.lanternFish, .16, .14, 0); st.rotation.z = -.6;
      add(new THREE.SphereGeometry(.045, 8, 6), bugMats.lure, .24, .22, 0); }
    else if (UI.bugLooks[key]) UI.bugLooks[key].make(g, add);   // a region's own (C3 ...)
    else { add(new THREE.SphereGeometry(.08, 8, 6), bugMats.bark_beetle, 0, 0, 0).scale.set(1, .55, 1.3); }
    return g;
  }
  function syncBugs(list) {
    const seen = new Set();
    for (const [id, key, x, z] of list) {
      seen.add(id);
      if (!bugs.has(id)) { const mesh = makeBug(key); scene.add(mesh); if (GLOW_BUGS.has(key)) noInk.add(mesh);
        const b = { id, key, x, z, type: 'bug', r: (wildLook(key) && wildLook(key).r) || .3, mesh, state: {}, ph: Math.random() * 6.28 };
        if (GLOW_BUGS.has(key)) addGlow(b);
        bugs.set(id, b); }
    }
    for (const [id, b] of bugs) if (!seen.has(id)) { scene.remove(b.mesh); noInk.delete(b.mesh); if (b.halo) { glowLayer.scene.remove(b.halo); b.halo.material.dispose(); } bugs.delete(id); }
  }
  function animateBugs(elapsed) {
    bugs.forEach(b => {
      const e = elapsed + b.ph, gy = groundAt(b.x, b.z);
      let x = b.x, z = b.z, y = gy;
      const W = wildLook(b.key);
      if (W) {
        // round its spot, its own way; an animal backs off from you a little (and a bird goes up)
        const dt = Math.min(.1, Math.max(0, elapsed - (b.at ?? elapsed))); b.at = elapsed;
        const [dx, dy, dz] = W.path(b, e);
        b.sx = b.sx || 0; b.sz = b.sz || 0; b.up = b.up || 0;
        let wx = 0, wz = 0, wantUp = 0;
        if (W.shy && state === 'play') {
          const ax = b.x + dx + b.sx - px, az = b.z + dz + b.sz - pz, d = Math.hypot(ax, az);
          if (d < W.shy) { const k = (1 - d / W.shy) * 1.3 / Math.max(d, .01); wx = ax * k; wz = az * k; wantUp = W.lift || 0; }
        }
        const ease = Math.min(1, dt * (wx || wz ? 6 : 1.2));
        b.sx += (wx - b.sx) * ease; b.sz += (wz - b.sz) * ease; b.up += (wantUp - b.up) * Math.min(1, dt * (wantUp ? 4 : 1.5));
        const lim = Math.hypot(dx + b.sx, dz + b.sz), k = lim > 1.1 ? 1.1 / lim : 1;   // (never further from its spot than you can reach it from)
        x = b.x + (dx + b.sx) * k; z = b.z + (dz + b.sz) * k;
        const gh = groundAt(x, z); y = Math.max(gh, b.key === 'water_strider' ? 0 : -99) + dy + b.up;
        if (W.sea) y = Math.min(y, -1.2);   // (a sea creature stays under the surface, however shallow its spot)
        const mvx = x - (b.cx ?? x), mvz = z - (b.cz ?? z), sp = Math.hypot(mvx, mvz) / Math.max(dt, .001), moving = sp > .15;
        if (!W.still && Math.hypot(mvx, mvz) > .0015) { const want = Math.atan2(mvx, mvz) + (W.side ? Math.PI / 2 : 0); let d = want - (b.head ?? want); d = Math.atan2(Math.sin(d), Math.cos(d)); b.head = (b.head ?? want) + d * Math.min(1, dt * 9); }
        b.mesh.position.set(x, y, z); b.mesh.rotation.y = b.head || 0;
        const u = b.mesh.userData.body.userData;
        if (u.flap) for (const f of u.flap) f.m.rotation.z = f.sign * (f.off + Math.sin(e * f.sp) * f.amp);
        if (W.anim) W.anim({ mesh: b.mesh.userData.body, key: b.key }, e, moving, b.up);
      }
      else if (b.key === 'firefly' || b.key === 'moon_moth') { x += Math.sin(e * .7) * .8; z += Math.cos(e * .5) * .8; y += 1 + Math.sin(e * 1.3) * .3; }
      else if (b.key === 'dragonfly') { x += Math.sin(e * .9) * 1.2; z += Math.sin(e * .6) * 1.2; y += .9 + Math.sin(e * 5) * .05; }
      else if (b.key === 'cricket') { y += .07 + Math.max(0, Math.sin(e * 2.2)) * .35; x += Math.sin(e * .3) * .6; }
      else if (b.key === 'glow_mushroom') { y = gy; }
      else if (b.key === 'lantern_fish') { x += Math.sin(e * .4) * 1.4; z += Math.cos(e * .33) * 1.4; y = Math.max(gy, -.5) + .05 + Math.sin(e * 1.5) * .04; }
      else if (b.key === 'glass_snail') { x += Math.sin(e * .08) * .3; y += .01; }
      else if (UI.bugLooks[b.key] && UI.bugLooks[b.key].move) [x, y, z] = UI.bugLooks[b.key].move(b, e, gy);
      else { x += Math.sin(e * .25) * .5; z += Math.cos(e * .2) * .5; y += .05; }
      if (!W) { b.mesh.position.set(x, y, z); if (b.key !== 'glow_mushroom') b.mesh.rotation.y = e * .5; }
      b.cx = x; b.cz = z;   // where it actually is, for catching
      if (b.halo) {
        const pulse = b.key === 'firefly' ? .35 + .65 * Math.pow(Math.max(0, Math.sin(e * 2.1)), 2) : .8 + .2 * Math.sin(e * 1.3);
        const look = (b.seenAt == null || elapsed - b.seenAt > .25); if (look) { b.seenAt = elapsed; b.seen = !myCave && !(Cut.on && Cut.under > .5) && !glowLayer.hidden(x, y, z); }
        b.halo.visible = b.seen; b.halo.position.set(x, y + (b.key === 'glow_mushroom' ? .15 : 0), z);
        b.halo.material.opacity = pulse; const s = b.haloSize * (.85 + .3 * pulse); b.halo.scale.set(s, s, 1);
        if (b.light) b.light.intensity = 1.3 * pulse;
      }
      if (b.mesh.userData['wing-1']) { const f = Math.sin(e * 14) * .6; b.mesh.userData['wing-1'].rotation.y = f; b.mesh.userData.wing1.rotation.y = -f; }
    });
  }

  setTimeout(() => { if (window.__dbg) __dbg.wild = () => [...bugs.values()].map(b => ({ id: b.id, key: b.key, x: b.cx, z: b.cz, y: b.mesh.position.y, head: b.head, up: b.up, parts: b.mesh.userData.body ? b.mesh.userData.body.children.length : 0 })); if (window.__dbg) __dbg.glowBugs = () => [...bugs.values()].filter(b => b.halo).map(b => ({ key: b.key, seen: !!b.seen, vis: b.halo.visible, x: b.cx, z: b.cz })); });   // debug only
