  // ================= Swimming and diving (flag swim) =================
  // Deep water (deeper than RULES.SWIM.DEEP) isn't a wall any more: you swim in it, out to the
  // world's edge (SWIM.RANGE). At the surface you float, swimming slower than you walk (Shift: faster,
  // for energy, which swimming uses). Hold dive (Z; the Dive button on a phone) to go under, Space
  // (Jump) to come up; let go of both and you float back up. Once under, forward swims where the
  // camera looks (down, level or up). Under water your breath runs down (the
  // bubbles at the top of the screen, from the server: swimming.js); out of it you drown. Down there
  // the view goes a deep sea-green, the sea's surface shines overhead and bubbles rise from you.
  // Movement and poses plug in where walking, jumping and climbing are (390, 380, 385, 120):
  // swimActive(), stepSwim(), poseTravel's 'swim' and 'dive'.
  const SW = () => RULES.SWIM;
  const swim = { on: false, y: 0, moving: false, breath: null, max: 25, diveBtn: false, under: false, level: 1 };
  // deep water at (x, z) you can swim in (the server has the same rule: swimming.js swimOk)
  const swimWater = (x, z) => WG.feature('swim') && !myCave && heightAt(x, z) <= SW().DEEP && Math.hypot(x - SPAWN.x, z - SPAWN.z) < SW().RANGE;
  // swimming now: in deep water, not on a raft, flying, climbing, or up on the dock
  const swimActive = () => state === 'play' && swimWater(px, pz) && !UI.ride && !flying && !climb && !onDeck();
  const swimPose = () => (swim.on ? (SW().SURFACE - swim.y > .35 ? 'dive' : 'swim') : null);
  const swimSpeed = run => SW().SPEED * (run ? SW().SPRINT : 1) * (nrg.exhausted ? .6 : 1);
  const swimDrain = () => (swim.on ? (swim.moving ? SW().ENERGY : SW().TREAD) : 0);

  // One frame in the water (from stepHopInner, 380): how high you float, or how deep you are.
  // y is measured as hop.y is, from the -0.75 the sea is drawn at: SURFACE floating, below it under water.
  function stepSwim(h, dt) {
    const S = SW();
    if (!swim.on) { swim.on = true; swim.y = Math.max(h.y, S.SURFACE - .6); glide = false; }   // (in off a jump: a little splash under)
    const free = !blocksInput() && !stats.down;
    const down = free && (held('dive') || swim.diveBtn), up = free && (keys[prefs.binds.jump] || jumpBtnHeld);
    const lowest = Math.max(S.SURFACE - S.MAX_DEPTH, groundAt(px, pz) + .75 + .35);   // (never into the sea floor)
    if (swim.y > S.SURFACE) swim.y = Math.max(S.SURFACE, swim.y - 7 * dt);   // dropping in from above
    else {
      // Under the water, forward goes where the camera looks: tip the view down and you swim down,
      // level and you hold your depth, up and you rise (back does the opposite). From the surface,
      // looking steeply down and swimming forward takes you under. Dive and Jump still work as before;
      // with nothing held you float up.
      const fwd = free ? (held('forward') || keys.ArrowUp ? 1 : 0) - (held('back') || keys.ArrowDown ? 1 : 0) - joy.y : 0;
      const under = swim.y < S.SURFACE - .25, steer = Math.abs(fwd) > .08 && (under || (pitch > .7 && fwd > 0));
      swim.level = steer ? Math.max(.25, Math.cos(pitch)) : 1;   // (and that much slower across: 390)
      swim.y += (up ? S.RISE : down ? -S.DIVE : steer ? -Math.sin(pitch) * Math.max(-1, Math.min(1, fwd)) * swimSpeed(running) : S.FLOAT) * dt;
    }
    swim.y = Math.min(S.SURFACE, Math.max(Math.min(lowest, S.SURFACE), swim.y));
    h.y = swim.y; h.v = 0; h.air = false; h.floor = 0; h.charge = -1; h.land = 0; h.abs = null; h.fwd = 0;
  }
  function leaveWater(h) { if (!swim.on) return; swim.on = false; h.y = 0; h.v = 0; h.air = false; }

  // ---- the swimming and diving pose (120's poseTravel calls this) ----
  // One stroke cycle, 0..1 (shared with the first-person hands, 391): a breaststroke when you're
  // swimming (reach ahead, sweep out wide, pull in to the chest, slide the hands forward again, the legs
  // drawn up and kicked back as the hands go out), slower and longer under water; treading water when
  // you're still (upright, the hands sculling, the legs slowly kicking).
  const swimCycle = (t, moving, dive) => (t * (moving ? (dive ? .55 : .75) : .45)) % 1;
  const sEase = x => x * x * (3 - 2 * x), mixA = (a, b, k) => a + (b - a) * k;
  // the arm's stroke at u: [forward swing (rotation.x, - is up and ahead), out to the side (rotation.z)]
  function armStroke(u) {
    if (u < .3) { const k = sEase(u / .3); return [-3.05, mixA(.12, 1.25, k)]; }              // out: arms ahead, sweeping wide
    if (u < .55) { const k = sEase((u - .3) / .25); return [mixA(-3.05, -1.25, k), mixA(1.25, .45, k)]; }   // pull: round and back to the chest
    const k = sEase((u - .55) / .45); return [mixA(-1.25, -3.05, k), mixA(.45, .12, k)];     // slide forward again
  }
  // the legs: drawn up (thigh forward, shin folded, knees out) then kicked back straight together
  function legStroke(u) {
    const draw = u < .35 ? sEase(u / .35) : u < .5 ? 1 - sEase((u - .35) / .15) : 0;   // drawn up as the hands go out, kicked back as they pull
    return [mixA(.05, -.75, draw), mixA(0, 1.6, draw), mixA(.06, .45, draw)];   // thigh x, knee x, spread z
  }
  function poseSwim(av, kind, t, moving) {
    const dive = kind === 'dive', u = swimCycle(t, moving, dive);
    // the water line, from where the frog is put (own: -0.75 plus how far up or down it is; others: the same, from what they send)
    const base = av.root.position.y + (av === hero ? Math.min(0, hop.y) : 0), water = base + .55;
    const tread = !moving && !dive;
    const tilt = tread ? .3 : dive ? 1.42 : 1.25;   // lying forward in the water; upright treading water
    av.sTilt = av.sTilt == null ? tilt : av.sTilt + (tilt - av.sTilt) * .12;
    const th = av.sTilt;
    av.root.rotation.x = th;
    // the head just out of the water at the surface (it's 1.6 m up the body), the body under it, centred where you are
    const fwd = 1.6 * Math.sin(th) * .5, f = av.root.rotation.y;
    av.root.position.y = water + .12 - 1.6 * Math.cos(th) - (dive ? .3 : 0) + Math.sin(t * 2.2) * .03;
    av.root.position.x -= Math.sin(f) * fwd; av.root.position.z -= Math.cos(f) * fwd;
    av.head.rotation.x = -Math.max(0, th - .3) * .85;   // looking ahead, not down
    const kL = av.legL.userData.knee, kR = av.legR.userData.knee;
    if (tread) {   // upright: hands sculling out to the sides, legs kicking slowly
      const s = Math.sin(t * 3.2), c = Math.sin(t * 2.1);
      av.armL.rotation.x = av.armR.rotation.x = -.55 + s * .15;
      av.armL.rotation.z = -1.05 - s * .25; av.armR.rotation.z = 1.05 + s * .25;
      av.legL.rotation.x = .1 + c * .35; av.legR.rotation.x = .1 - c * .35;
      if (kL) { kL.rotation.x = .35 + c * .25; kR.rotation.x = .35 - c * .25; }
      av.legL.rotation.z = -.1; av.legR.rotation.z = .1;
    } else {
      const [ax, az] = armStroke(u), [lx, kx, lz] = legStroke(u);
      av.armL.rotation.x = av.armR.rotation.x = ax;
      av.armL.rotation.z = -az; av.armR.rotation.z = az;
      av.legL.rotation.x = av.legR.rotation.x = lx;
      if (kL) kL.rotation.x = kR.rotation.x = kx;
      av.legL.rotation.z = -lz; av.legR.rotation.z = lz;
    }
    av.armR.rotation.y = 0; av.body.rotation.x = 0;
    av.body.position.y = 0; av.body.scale.set(1, 1, 1);
  }

  // ---- the breath bubbles, the Dive button, bubbles rising, the view under water ----
  const breathCss = document.createElement('style');
  breathCss.textContent = `.breath{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 34px);transform:translateX(-50%);z-index:30;display:flex;gap:3px;pointer-events:none}
    .breath.hidden{display:none}
    .breath i{width:13px;height:13px;border-radius:50%;border:2px solid #F7F0E1;background:rgba(150,210,230,.55);box-shadow:inset -2px -2px 0 rgba(43,33,31,.18);transition:opacity .2s,transform .2s}
    .breath i.gone{opacity:.15;transform:scale(.6)}
    .breath.low i{background:rgba(230,140,120,.7)}`;
  document.head.appendChild(breathCss);
  const breathEl = document.createElement('div');
  breathEl.className = 'breath hidden'; breathEl.setAttribute('aria-label', 'Breath');
  breathEl.innerHTML = Array.from({ length: 10 }, () => '<i></i>').join('');
  document.body.appendChild(breathEl);
  const breathDots = [...breathEl.children];
  UI.net.on('breath', m => { swim.breath = m.v; swim.max = m.max; });
  UI.net.on('welcome', () => { swim.breath = null; swim.on = false; });
  const diveBtn = $('btnDive');
  if (diveBtn) {
    diveBtn.addEventListener('pointerdown', e => { e.preventDefault(); swim.diveBtn = true; });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => diveBtn.addEventListener(ev, () => { swim.diveBtn = false; }));
  }
  const bubbles = (() => {
    const N = 24, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), list = [];
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'); g.strokeStyle = 'rgba(235,250,255,.95)'; g.lineWidth = 3; g.beginPath(); g.arc(16, 16, 11, 0, 7); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(12, 11, 3, 0, 7); g.fill();
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: .14, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    pts.frustumCulled = false; pts.visible = false; scene.add(pts); noInk.add(pts);
    for (let i = 0; i < N; i++) list.push({ x: 0, y: -99, z: 0, v: 0, w: Math.random() * 6 });
    let next = 0;
    return { update(dt, emit, at) {
      if (emit && (next -= dt) <= 0) {
        next = .12 + Math.random() * .25;
        const b = list.find(q => q.y > -.05 || q.y === -99) || list[0];
        Object.assign(b, { x: at.x + (Math.random() - .5) * .25, y: at.y, z: at.z + (Math.random() - .5) * .25, v: .6 + Math.random() * .5 });
      }
      let any = false;
      list.forEach((b, i) => {
        if (b.y !== -99) { b.y += b.v * dt; b.w += dt * 4; if (b.y > -.05) b.y = -99; else any = true; }
        pos[i * 3] = b.x + Math.sin(b.w) * .04; pos[i * 3 + 1] = b.y; pos[i * 3 + 2] = b.z;
      });
      geo.attributes.position.needsUpdate = true; pts.visible = any;
    } };
  })();
  const waterCol = new THREE.Color(), deepCol = new THREE.Color(0x0B3A4A), shallowCol = new THREE.Color(0x2E8C8A), _bub = new THREE.Vector3();
  let fogSaved = null;
  UI.onFrame(dt => {
    const on = WG.feature('swim');
    if (hero) { swim.moving = swim.on && Math.abs(hero.walk - (swim.lastWalk ?? hero.walk)) > .001; swim.lastWalk = hero.walk; }   // (for the energy it costs: travelDrain)
    // the Dive button, while you're in the water
    if (diveBtn) diveBtn.hidden = !(on && swim.on);
    // the breath: shown while it's short of full (or you're under)
    const b = swim.breath, show = on && state === 'play' && b != null && (b < swim.max - .01 || swimPose() === 'dive');
    breathEl.classList.toggle('hidden', !show);
    if (show) { const n = Math.ceil(b / swim.max * 10); breathDots.forEach((d, i) => d.classList.toggle('gone', i >= n)); breathEl.classList.toggle('low', b < swim.max * .3); }
    // bubbles from your mouth while you're under
    if (hero && swim.on && swimPose() === 'dive') hero.head.getWorldPosition(_bub);
    bubbles.update(dt, !!hero && swim.on && swimPose() === 'dive' && state === 'play', _bub);
    // the view from under the water: deep sea-green, the surface a ceiling of light
    const camUnder = on && !myCave && !Cut.on && camera.position.y < -.02 && heightAt(camera.position.x, camera.position.z) < camera.position.y;
    if (camUnder) {
      if (!fogSaved) { fogSaved = { near: scene.fog.near, far: scene.fog.far }; seaMat.side = THREE.DoubleSide; }
      // the deeper you are, the darker and closer the water: bright and clear just under the surface
      // (you see 32 m), dim blue half way, and down in the trenches a dark you can only see 11 m into
      const depth = Math.min(1, -camera.position.y / 13), light = .35 + .65 * clamp((sun.intensity - .15) / .58, 0, 1);
      waterCol.copy(shallowCol).lerp(deepCol, Math.min(1, depth * 1.25)).multiplyScalar(light * (1 - depth * .62));
      scene.fog.color.copy(waterCol); scene.background = waterCol; scene.fog.near = 1; scene.fog.far = 32 - depth * 21;
      swim.deep = depth;
      clouds.forEach(c => { c.visible = false; }); mist.visible = false; sunDisc.visible = moonDisc.visible = sunGlow.visible = sunRays.visible = moonGlow.visible = false;
      if (typeof paintedSky !== 'undefined') paintedSky.dome.visible = false;
      inkMat.uniforms.seeFar.value = Math.min(inkMat.uniforms.seeFar.value, .12);   // (the island's fog hangs over the water, not in it)
    } else if (fogSaved) {
      scene.fog.near = fogSaved.near; scene.fog.far = fogSaved.far; fogSaved = null;
      seaMat.side = THREE.FrontSide; clouds.forEach(c => { c.visible = true; }); mist.visible = true;
    }
    swim.under = camUnder;
  });
  UI.swim = { active: swimActive, water: swimWater, state: swim, pose: swimPose, cycle: swimCycle };   // (for the tests)
