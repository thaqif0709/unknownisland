  // ================= The opening cinematic (flag intro2) =================
  // "The Unknown Island: Opening Cinematic", 60 seconds, no words: in place of the old intro
  // (360's beats), started and ended by 360's startCutscene and endCutscene. Six scenes:
  //  1  Awakening at sea (0-10 s), through your own eyes: eyes open on a broken raft, your hands
  //     on the wet wood, nothing but ocean; a bell far off, and you turn to it: nothing.
  //  2  Something beneath (10-22 s): wide, and pulling away, a tiny frog on a raft in an enormous sea,
  //     an enormous dark shape passing under it; then your eyes again, the water darkening, you lean
  //     over the edge, and something throws you into the sea.
  //  3  The Veil (22-34 s), underwater: your hands reach up for the fading light, bubbles rise; you
  //     turn, and far off a wall of pale fog stands in the sea with something vast moving behind it;
  //     your sight blurs and goes dark.
  //  4  The island awakens (34-43 s): waves, birds; your eyes open on sand and water, your hands push
  //     you up off the beach; you stand, and the view moves behind you: the shore, the jungle, the hills.
  //  5  The grand reveal (43-55 s): from behind you the camera climbs, and climbs, over the island,
  //     the far mountains with snow on them, the wall of fog round the horizon; a deep sound below.
  //  6  The first clue (55-60 s): back on the beach, closer; webbed footprints from the sea into the
  //     forest; the bell again, you turn to it, and the camera settles behind you to play.
  // The camera is set here every frame (cutCam, cutLook, Cut.roll; Cut.fogNear, fogFar and far for
  // its own haze, read by 390); your first-person hands are 391-first-person-hands2.js's
  // (UI.fpHandsCut); the frog seen from outside is 360's actor.
  (() => {
  const on = () => WG.feature('intro2');
  const LEN = 60;
  const lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), seg = (T, a, b) => clamp((T - a) / (b - a), 0, 1);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---- the props, made when it starts and thrown away at the end ----
  function brokenRaft() {   // four lashed logs, one snapped short, a frayed rope
    const g = new THREE.Group(), logA = soft(0x8A6A52), logB = soft(0x9A7A5E), rope = soft(0xB9A27A);
    [[-.42, 2.1, 0], [-.14, 2.3, .05], [.14, 1.4, -.45], [.42, 2.0, .1]].forEach(([x, len, dz], i) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, len, 8), i % 2 ? logA : logB);
      m.rotation.x = Math.PI / 2; m.rotation.y = (i - 1.5) * .03; m.position.set(x, 0, dz); g.add(m);
    });
    for (const z of [-.55, .5]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.5, .03, 6, 18), rope); r.rotation.y = Math.PI / 2; r.scale.set(1, .45, 1.1); r.position.set(0, .02, z); g.add(r); }
    const loose = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .8, 5), rope); loose.position.set(.6, -.05, .7); loose.rotation.set(.9, 0, .6); g.add(loose);
    shadows(g); scene.add(g);
    return g;
  }
  function fadeTex(vertical) {   // white, fading out at the edges (for fog walls and the dark shape)
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = vertical ? g.createLinearGradient(0, 0, 0, 128) : g.createRadialGradient(64, 64, 4, 64, 64, 64);
    if (vertical) { gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.35, 'rgba(255,255,255,1)'); gr.addColorStop(.75, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    else { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.6, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  function shadowBeneath() {   // the enormous dark shape, seen through the water from above: a long soft darkness (lying just over the waves' crests, .18 m, so none poke through it)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x0A1214, transparent: true, opacity: 0, alphaMap: fadeTex(false), depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.scale.set(90, 26, 1); m.renderOrder = 2; scene.add(m); noInk.add(m);
    return m;
  }
  function fogWall(w, h) {   // the Veil: pale fog standing in the sea
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xDCE6E2, transparent: true, opacity: .8, alphaMap: fadeTex(true), depthWrite: false, side: THREE.DoubleSide, fog: false }));
    scene.add(m); noInk.add(m); return m;
  }
  function fogRing(r, h) {   // the wall of fog all round the horizon (the reveal)
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0xE4EAE6, transparent: true, opacity: .85, alphaMap: fadeTex(true), depthWrite: false, side: THREE.DoubleSide, fog: false }));
    scene.add(m); noInk.add(m); return m;
  }
  function farMountains(cx, cz, away) {   // far beyond the island, more land: peaks with snow, through the haze
    const g = new THREE.Group(), rock = soft(0x6E7C86), snow = soft(0xF2F4F6), rnd = mulberry32(31);
    for (let i = 0; i < 26; i++) {
      const a = away + Math.PI + (rnd() - .5) * 3.6, r = 900 + rnd() * 700, h = 160 + rnd() * 260, w = h * (.7 + rnd() * .5);
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const base = new THREE.Mesh(new THREE.ConeGeometry(w, h, 7), rock); base.position.set(x, h / 2 - 20, z); base.rotation.y = rnd() * 3; g.add(base);
      if (h > 260) { const cap = new THREE.Mesh(new THREE.ConeGeometry(w * .32, h * .32, 7), snow); cap.position.set(x, h - 20 - h * .16 + 1, z); cap.rotation.y = base.rotation.y; g.add(cap); }
    }
    scene.add(g); return g;
  }
  function footprints(from, dir, n) {   // webbed prints, three long toes each, from the sea up the beach into the trees
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x8C7A5C, transparent: true, opacity: .75, depthWrite: false });
    const side = { x: -dir.z, z: dir.x };
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1, x = from.x + dir.x * i * .9 + side.x * s * .22, z = from.z + dir.z * i * .9 + side.z * s * .22;
      const p = new THREE.Group(); p.position.set(x, groundAt(x, z) + .03, z); p.rotation.y = Math.atan2(dir.x, dir.z);
      for (const a of [-.45, 0, .45]) { const toe = new THREE.Mesh(new THREE.CircleGeometry(.05, 8), m); toe.rotation.x = -Math.PI / 2; toe.scale.set(.8, 3.2, 1); toe.position.set(Math.sin(a) * .12, 0, Math.cos(a) * .12); toe.rotation.z = -a; p.add(toe); }
      const heel = new THREE.Mesh(new THREE.CircleGeometry(.06, 10), m); heel.rotation.x = -Math.PI / 2; heel.position.z = -.04; p.add(heel);
      g.add(p);
    }
    scene.add(g); return g;
  }
  function wideSea() {   // the sea out to the horizon (the real one is a 560 m square round the camera), just under it
    const m = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), soft(0x6F8FA3));
    m.rotation.x = -Math.PI / 2; m.position.y = -.35; scene.add(m); noInk.add(m);
    return m;
  }
  function bubbles() {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xE8F6F8, transparent: true, opacity: .7 });
    for (let i = 0; i < 40; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.02 + Math.random() * .04, 6, 4), m); b.userData = { s: Math.random() * 4, x: (Math.random() - .5) * 1.6, z: (Math.random() - .5) * 1.6, v: .5 + Math.random() * .8 }; g.add(b); }
    scene.add(g); return g;
  }

  // ---- sounds (the island's own little synths, 350): waves, creaking wood, the bell, birds ----
  const S = () => Sound.ctx && prefs.sounds !== false ? Sound.ctx : null;
  function bell(vol) {
    const c = S(); if (!c) return; if (c.state === 'suspended') c.resume();
    const t0 = c.currentTime;
    for (const [f, g] of [[392, 1], [988, .35], [1568, .18]]) {
      const o = c.createOscillator(), gn = c.createGain(); o.type = 'sine'; o.frequency.value = f;
      gn.gain.setValueAtTime(vol * g, t0); gn.gain.exponentialRampToValueAtTime(.0001, t0 + 4.5);
      o.connect(gn); gn.connect(Sound.out('sfx')); o.start(t0); o.stop(t0 + 4.6);
    }
  }
  function chirp() {
    const c = S(); if (!c) return;
    const t0 = c.currentTime, o = c.createOscillator(), g = c.createGain(), f = 2400 + Math.random() * 1600;
    o.type = 'sine'; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * (1.2 + Math.random() * .4), t0 + .09);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.05, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .14);
    o.connect(g); g.connect(Sound.out('sfx')); o.start(t0); o.stop(t0 + .16);
  }
  function creak() { const c = S(); if (c) Sound.burst(c.currentTime, .5, 'bandpass', 500 + Math.random() * 300, 12, .12, (Math.random() - .5) * .6); }
  function wave(strength) { const c = S(); if (c) Sound.burst(c.currentTime, 3, 'lowpass', 450 + strength * 250, .6, .14 + strength * .1, (Math.random() - .5) * .6); }
  function boom() { const c = S(); if (!c) return; Sound.rumble(); Sound.burst(c.currentTime, 1.2, 'lowpass', 900, .5, .5, 0); }

  // ---- your hands, in first person (camera space: wrist, forearm way, thumb way, how closed) ----
  const HANDS = {
    deck: [[[.2, -.24, -.52], [-.15, .3, -1], [-1, 0, 0], .35], [[-.2, -.24, -.52], [.15, .3, -1], [1, 0, 0], .35]],
    hidden: [[[.25, -.9, -.5], [-.15, .3, -1], [-1, 0, 0], .4], [[-.25, -.9, -.5], [.15, .3, -1], [1, 0, 0], .4]],
    edge: [[[.2, -.3, -.6], [-.1, .1, -1], [-1, 0, 0], .55], [[-.2, -.3, -.6], [.1, .1, -1], [1, 0, 0], .55]],
    reach: [[[.2, .1, -.55], [-.1, 1, -.35], [-1, 0, .1], .15], [[-.2, .1, -.55], [.1, 1, -.35], [1, 0, .1], .15]],
    push: [[[.24, -.3, -.5], [-.2, .25, -1], [-1, 0, 0], .5], [[-.24, -.3, -.5], [.2, .25, -1], [1, 0, 0], .5]],
  };
  const mixPose = (A, B, k) => A.map((h, i) => [0, 1, 2].map(j => h[j].map((v, n) => lerp(v, B[i][j][n], k))).concat([lerp(h[3], B[i][3], k)]));
  function hands(A, B, k, wob) {
    if (!UI.fpHandsCut) return;
    let P = B ? mixPose(A, B, k) : A;
    if (wob) P = P.map(h => [h[0].map((v, n) => v + (n === 1 ? wob[0] : n === 0 ? wob[1] : 0)), h[1], h[2], h[3]]);
    UI.fpHandsCut(P[0], P[1]);
  }

  // ---- set up, every frame, tear down ----
  function start(C) {
    const sp = C.spot, d = Math.hypot(sp.x, sp.z) || 1;
    C.cine = true; C.len = LEN;
    C.inX = -sp.x / d; C.inZ = -sp.z / d;   // inland: towards the island's middle
    C.seaX = sp.x - C.inX * 260; C.seaZ = sp.z - C.inZ * 260;   // far out at sea, the island lost in the haze
    C.raft = brokenRaft(); C.dark = shadowBeneath(); C.veilWall = fogWall(420, 60); C.ring = fogRing(700, 160);
    C.mounts = farMountains(0, 0, Math.atan2(sp.z, sp.x)); C.prints = footprints({ x: sp.x - C.inX * 4, z: sp.z - C.inZ * 4 }, { x: C.inX, z: C.inZ }, 26);
    C.bub = bubbles(); C.shape2 = makeSleeperShape(); C.wide = wideSea();
    C.ring.visible = C.mounts.visible = C.prints.visible = C.veilWall.visible = C.bub.visible = C.shape2.visible = false;
    for (const k of ['raft', 'dark', 'veilWall', 'ring', 'mounts', 'prints', 'bub', 'shape2', 'wide']) C[k].userData.noCull = true;   // (shown and hidden here, never culled in the fog by 389: made at the world's middle, it would be)
    C.ev = {};
    setEnv({ phase: 4, weather: 'clear', lightMul: .9 });
    cutEl.chart.style.display = 'none'; cutEl.veil.style.transition = 'none'; cutEl.veil.style.opacity = 1;
    C.actor.root.visible = false;
  }
  const once = (C, k) => (C.ev[k] ? false : (C.ev[k] = true));
  function update(C, dt) {
    const T = C.T, sp = C.spot, inX = C.inX, inZ = C.inZ, outA = Math.atan2(-inX, -inZ);   // (facing out to sea)
    const sx = C.seaX, sz = C.seaZ;
    const bob = (x, z) => Math.sin(x * .25 + elapsed * 1.1) * .09 + Math.cos(z * .3 + elapsed * .9) * .09;   // (the sea's own swell, 390)
    C.under = 0; C.light = null; C.grey = .15; C.roll = 0; C.tod = .3; C.blend = 0; C.fogNear = C.fogFar = C.far = null;
    inkMat.uniforms.farFog.value = 0;
    C.raft.visible = T < 22; C.dark.visible = T > 10 && T < 22; C.veilWall.visible = T > 22 && T < 34; C.bub.visible = T > 22 && T < 34;
    C.shape2.visible = T > 22 && T < 34; C.ring.visible = C.mounts.visible = T > 34 && T < 56; C.prints.visible = T > 34;
    C.wide.visible = T < 22 || (T > 43 && T < 55); C.wide.position.x = camera.position.x; C.wide.position.z = camera.position.z;
    C.view = T > 40 && T < 55 ? 7 : null; C.propView = 6;   // (the whole island built for the view from the air: 110)
    renderer.domElement.style.filter = '';
    // the raft, rocking on the swell
    const ry = bob(sx, sz);
    C.raft.position.set(sx, ry + .05, sz); C.raft.rotation.set(Math.sin(elapsed * 1.3) * .06, outA + .3, Math.sin(elapsed * 1.7) * .05);
    if (T < 34 && (C.waves = (C.waves || 0) - dt) <= 0) { C.waves = 3.4; wave(T > 15 && T < 22 ? 1 : .4); if (T < 22 && Math.random() < .7) setTimeout(creak, 600); }
    C.focus = { x: sx, z: sz };
    if (T < 22) C.light = { x: sx, z: sz, r: 40 };   // the open sea: clear round the raft, sea mist further out
    C.inkFade = T < 34 ? [5, 10] : null;   // (eyes this close over flat water: lines further off would ink the sea under the horizon into a dark band, 020)
    const head = (z = -.85) => V(0, .66, z).applyEuler(C.raft.rotation).add(C.raft.position);   // (sitting at the back of the raft, looking along it)
    const look = (yawA, pitchA, from) => cutLook.set(from.x + Math.sin(yawA) * Math.cos(pitchA), from.y + Math.sin(pitchA), from.z + Math.cos(yawA) * Math.cos(pitchA));
    // ===== 1: awakening at sea (0-10) =====
    if (T < 10) {
      C.actor.root.visible = false;
      const e = head(); cutCam.copy(e);
      const up = ease(seg(T, 2.6, 5.5)), turn = ease(seg(T, 6.6, 9.2)) * 1.25;
      look(outA + .2 + turn, lerp(-1.05, -.05, up) + Math.sin(elapsed * .7) * .03, e);
      C.roll = Math.sin(elapsed * 1.3) * .06;
      // the eyes opening: dark, a flicker, open
      const o = T < 1.2 ? 1 : T < 1.8 ? lerp(1, .55, seg(T, 1.2, 1.8)) : T < 2.1 ? lerp(.55, .9, seg(T, 1.8, 2.1)) : lerp(.9, 0, ease(seg(T, 2.1, 3.4)));
      cutEl.veil.style.transition = 'none'; cutEl.veil.style.opacity = o;
      hands(HANDS.deck, HANDS.hidden, ease(seg(T, 3.6, 5.2)), [Math.sin(elapsed * 1.3) * .01, 0]);
      if (T > 6.2 && once(C, 'bell1')) bell(.12);
      return;
    }
    // ===== 2: something beneath (10-22) =====
    if (T < 22) {
      if (T < 20.8) { cutEl.veil.style.transition = 'none'; cutEl.veil.style.opacity = 0; }
      C.dark.position.set(sx + lerp(-70, 30, ease(seg(T, 10, 21))) * Math.cos(outA), .22, sz + lerp(-70, 30, ease(seg(T, 10, 21))) * -Math.sin(outA));
      C.dark.rotation.z = outA; C.dark.scale.set(90, 26, 1); C.dark.material.opacity = lerp(0, .7, ease(seg(T, 10.5, 14)));
      if (T > 12.5 && once(C, 'breath')) Sound.breath();
      if (T < 15.5) {   // wide: a tiny frog on a raft in an enormous sea, the camera drawing away and up
        C.actor.root.visible = true; C.actor.sitting = true;
        poseCastaway(C.actor, sx, sz, outA + .3, 0, false, dt, elapsed);
        C.actor.root.position.set(sx, ry + .2, sz);
        const w = ease(seg(T, 10, 15.5)), a = outA + 1.9 + w * .5, r = lerp(9, 70, w), h = lerp(3.5, 38, w);
        cutCam.set(sx + Math.sin(a) * r, h, sz + Math.cos(a) * r); cutLook.set(sx, lerp(.6, -2, w), sz);
        hands(HANDS.hidden);
        return;
      }
      // your own eyes again: the water darkens; you lean over the edge; the blow
      C.actor.root.visible = false;
      const lean = ease(seg(T, 16.5, 19.5)), e = head(lerp(-.85, .95, lean));   // (crawling forward, to the raft's front edge)
      cutCam.set(e.x, e.y - lean * .3, e.z);
      look(outA + .3, lerp(-.15, -1.15, lean), cutCam);
      C.roll = Math.sin(elapsed * 1.3) * .05 + lean * .08;
      const dA = outA + .3, dd = lerp(16, 5, ease(seg(T, 15.5, 20.5)));   // (out ahead of the raft where you look, sliding in under its front edge: not over the raft itself)
      C.dark.position.set(sx + Math.sin(dA) * dd, .22, sz + Math.cos(dA) * dd); C.dark.rotation.z = dA + Math.PI / 2; C.dark.scale.set(lerp(30, 22, seg(T, 15.5, 20.5)), 12, 1);
      C.dark.material.opacity = lerp(.5, .78, seg(T, 15.5, 20.5));
      hands(HANDS.hidden, HANDS.edge, ease(seg(T, 16.2, 18)));
      if (T > 20.8) {   // the impact: thrown, white, over and into the water
        if (once(C, 'hit')) { boom(); cutEl.flash.style.transition = 'none'; cutEl.flash.style.opacity = .95; requestAnimationFrame(() => { cutEl.flash.style.transition = 'opacity .5s'; cutEl.flash.style.opacity = 0; }); tremor = 1; }
        const f = ease(seg(T, 20.8, 22));
        C.roll = f * 2.2; cutCam.y += f * .8 - f * f * 2.2; look(outA + f * 2, lerp(-1, .6, f), cutCam);
        cutEl.veil.style.opacity = seg(T, 21.6, 22);
      }
      return;
    }
    // ===== 3: the Veil (22-34), under the sea =====
    if (T < 34) {
      if (once(C, 'under')) { seaMat.side = THREE.DoubleSide; cutEl.veil.style.transition = 'opacity .8s'; cutEl.veil.style.opacity = 0; }
      C.under = 1; C.light = { x: sx, z: sz, r: 160 }; C.fogNear = 10; C.fogFar = 110; C.far = 140;
      inkMat.uniforms.farFog.value = 1; inkMat.uniforms.fogFrontU.value = -40;
      const e = V(sx, -3.5 - seg(T, 22, 34) * 1.5, sz);
      cutCam.copy(e);
      const turn = ease(seg(T, 26, 30));
      look(outA + turn * Math.PI * .85, lerp(1.2, .08, turn), e);
      C.roll = Math.sin(elapsed * .6) * .05;
      const reachK = 1 - ease(seg(T, 27, 29.5));
      hands(HANDS.hidden, HANDS.reach, reachK, [Math.sin(elapsed * 1.4) * .04, Math.sin(elapsed * .9) * .02]);
      // bubbles rising past
      C.bub.children.forEach(b => { const u = b.userData; u.s = (u.s + dt * u.v) % 4; b.position.set(e.x + u.x, e.y - 1 + u.s, e.z + u.z); });
      // far off the way you turn: the wall of fog in the sea, and something vast behind it
      const wa = outA + Math.PI * .85, wx = sx + Math.sin(wa) * 70, wz = sz + Math.cos(wa) * 70;
      C.veilWall.position.set(wx, -16, wz); C.veilWall.rotation.set(0, wa, 0);
      C.shape2.position.set(wx + Math.sin(wa) * 25 + Math.cos(wa) * lerp(-60, 60, seg(T, 27, 34)), -14, wz + Math.cos(wa) * 25 - Math.sin(wa) * lerp(-60, 60, seg(T, 27, 34)));
      C.shape2.rotation.y = wa + Math.PI / 2;
      // sight blurs, goes dark
      const blur = seg(T, 30.5, 33.5);
      if (blur > 0) renderer.domElement.style.filter = `blur(${(blur * 6).toFixed(1)}px)`;
      cutEl.veil.style.transition = 'none'; cutEl.veil.style.opacity = seg(T, 32, 33.8);
      sea.visible = true;
      return;
    }
    // ===== 4-6: the island =====
    if (once(C, 'beach')) { seaMat.side = THREE.FrontSide; setEnv({ phase: 4, weather: 'clear', lightMul: 1 }); }
    const lx = sp.x, lz = sp.z, gy = groundAt(lx, lz), inA = Math.atan2(inX, inZ);
    C.focus = T > 40 && T < 55 ? { x: lx * .3, z: lz * .3 } : { x: lx, z: lz }; C.light = { x: lx, z: lz, r: 40 }; C.grey = 0;
    if (T < 43) {   // 4: eyes open on the beach, push up, stand, the view moves behind you
      if (T > 34.5 && (C.birds = (C.birds || 0) - dt) <= 0) { C.birds = .4 + Math.random() * 1.6; chirp(); if (Math.random() < .5) setTimeout(chirp, 120); }
      if ((C.waves = (C.waves || 0) - dt) <= 0) { C.waves = 3.6; wave(.2); }
      const o = T < 35 ? 1 : T < 35.6 ? lerp(1, .5, seg(T, 35, 35.6)) : T < 35.9 ? lerp(.5, .85, seg(T, 35.6, 35.9)) : lerp(.85, 0, ease(seg(T, 35.9, 37)));
      cutEl.veil.style.transition = 'none'; cutEl.veil.style.opacity = o;
      const stand = ease(seg(T, 37.6, 39.6)), behind = ease(seg(T, 39.6, 41.6));
      const eyeY = gy + lerp(.45, 1.72, stand);
      if (behind <= 0) {
        C.actor.root.visible = false;
        cutCam.set(lx, eyeY, lz);
        look(inA + lerp(Math.PI * .9, 0, ease(seg(T, 36.5, 39))), lerp(-1.0, -.05, ease(seg(T, 36, 39))), cutCam);
        hands(HANDS.push, HANDS.hidden, ease(seg(T, 37.8, 39.2)), [stand * -.05, 0]);
      } else {
        C.actor.root.visible = behind > .27;   // (only once the camera's clear of its head)
        C.actor.sitting = false;
        poseCastaway(C.actor, lx, lz, inA, 0, false, dt, elapsed); C.actor.root.rotation.y = inA;
        const bx = lx - inX * lerp(.1, 5.5, behind), bz = lz - inZ * lerp(.1, 5.5, behind);
        cutCam.set(bx, Math.max(groundAt(bx, bz), gy) + lerp(1.72, 2.6, behind), bz);
        cutLook.set(lx + inX * 30, gy + lerp(1.6, 4, behind), lz + inZ * 30);
        hands(HANDS.hidden);
      }
      return;
    }
    hands(HANDS.hidden);
    C.actor.root.visible = true; C.actor.sitting = false;
    poseCastaway(C.actor, lx, lz, inA, 0, false, dt, elapsed); C.actor.root.rotation.y = inA;
    if (T < 55) {   // 5: the reveal, climbing over the island
      const k = ease(seg(T, 43, 52.5)), h = lerp(2.6, 260, k), back = lerp(5.5, 210, k);
      const bx = lx - inX * back, bz = lz - inZ * back;
      cutCam.set(bx, gy + h, bz);
      cutLook.set(lerp(lx + inX * 30, 0, k), lerp(gy + 4, 0, k), lerp(lz + inZ * 30, 0, k));
      C.focus = { x: lerp(lx * .3, 0, k), z: lerp(lz * .3, 0, k) }; C.light = { x: 0, z: 0, r: lerp(40, 260, k) };
      // see far: the haze pushed out, the far view's rule beyond the fog map (low ground only)
      C.far = lerp(400, 3600, k); C.fogNear = lerp(50, 500, k); C.fogFar = lerp(125, 2600, k);
      inkMat.uniforms.farFog.value = k > .02 ? 1 : 0; inkMat.uniforms.fogFrontU.value = -8;
      C.ring.position.set(0, 50, 0);
      if (T > 51.5 && once(C, 'deep')) { Sound.rumble(); setTimeout(() => Sound.breath(), 400); }
      C.tod = .31;
      return;
    }
    // 6: back on the beach, closer: the footprints, the bell, you turn, and it's yours
    const k = ease(seg(T, 55, 57));
    const ax = lx - inX * 3.2 + inZ * 1.6, az = lz - inZ * 3.2 - inX * 1.6;
    if (T > 57 && once(C, 'bell2')) bell(.16);
    const turnK = ease(seg(T, 57.3, 58.3));
    C.actor.root.rotation.y = inA + turnK * .35;
    // into the ordinary camera behind the frog
    const g2 = ease(seg(T, 58.2, 60)), fy = Math.max(heightAt(lx, lz), -.75), pp = Math.max(pitch, .18);
    yaw = inA + Math.PI + turnK * .35; face = inA + turnK * .35;
    const hx = lx + Math.sin(yaw) * Math.cos(pp) * camDist, hz = lz + Math.cos(yaw) * Math.cos(pp) * camDist, hy = Math.max(fy + 1.2 + Math.sin(pp) * camDist, heightAt(hx, hz) + .8);
    cutCam.set(lerp(ax, hx, g2), lerp(gy + lerp(2.2, 1.8, k), hy, g2), lerp(az, hz, g2));
    cutLook.set(lerp(lx + inX * lerp(6, 3, k), lx, g2), lerp(gy + .3, fy + 1.3, g2), lerp(lz + inZ * lerp(6, 3, k), lz, g2));
    C.blend = g2;
  }
  function end(C) {
    for (const k of ['raft', 'dark', 'veilWall', 'ring', 'mounts', 'prints', 'bub', 'shape2', 'wide']) if (C[k]) { scene.remove(C[k]); noInk.delete(C[k]); }
    renderer.domElement.style.filter = '';
    inkMat.uniforms.farFog.value = 0;
    if (UI.fpHandsCut) UI.fpHandsCut(null);
  }
  UI.introCine = { on, start, update, end, LEN };
  })();
