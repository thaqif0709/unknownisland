  // ================= Swimming and diving (flag swim) =================
  // Deep water (deeper than RULES.SWIM.DEEP) isn't a wall any more: you swim in it, out to the
  // world's edge (SWIM.RANGE). At the surface you float, swimming slower than you walk (Shift: faster,
  // for energy, which swimming uses). Hold dive (Z; the Dive button on a phone) to go under, Space
  // (Jump) to come up; let go of both and you float back up. Under water your breath runs down (the
  // bubbles at the top of the screen, from the server: swimming.js); out of it you drown. Down there
  // the view goes a deep sea-green, the sea's surface shines overhead and bubbles rise from you.
  // Movement and poses plug in where walking, jumping and climbing are (390, 380, 385, 120):
  // swimActive(), stepSwim(), poseTravel's 'swim' and 'dive'.
  const SW = () => RULES.SWIM;
  const swim = { on: false, y: 0, moving: false, breath: null, max: 25, diveBtn: false, under: false };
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
    else swim.y += (up ? S.RISE : down ? -S.DIVE : S.FLOAT) * dt;
    swim.y = Math.min(S.SURFACE, Math.max(Math.min(lowest, S.SURFACE), swim.y));
    h.y = swim.y; h.v = 0; h.air = false; h.floor = 0; h.charge = -1; h.land = 0; h.abs = null; h.fwd = 0;
  }
  function leaveWater(h) { if (!swim.on) return; swim.on = false; h.y = 0; h.v = 0; h.air = false; }

  // ---- the swimming and diving pose (120's poseTravel calls this) ----
  // Breaststroke at the surface, head up; diving, tipped down further, a slower, longer stroke.
  function poseSwim(av, kind, t, moving) {
    const dive = kind === 'dive', rate = moving ? (dive ? 3.4 : 4.4) : 1.4, ph = t * rate;
    const s = Math.sin(ph), c = Math.cos(ph);
    av.root.rotation.x = dive ? 1.35 : 1.05;   // lying forward in the water
    av.root.position.y += dive ? .15 : .2;   // (pivoting at the feet: the head just out of the water at the surface)
    av.head.rotation.x = dive ? -.55 : -.9;   // looking ahead, not down
    // arms: out in front overhead, then swept round and back to the chest
    const sweep = s * .5 + .5;
    av.armL.rotation.x = av.armR.rotation.x = -2.9 + sweep * 1.5;
    av.armL.rotation.z = -.35 - c * .55; av.armR.rotation.z = .35 + c * .55;
    // legs: a frog kick, out and back together
    const kick = Math.sin(ph + 1.2) * .5 + .5;
    av.legL.rotation.x = av.legR.rotation.x = .25 + kick * .55;
    av.legL.rotation.z = -.15 - kick * .35; av.legR.rotation.z = .15 + kick * .35;
    if (!moving) { av.armL.rotation.x = av.armR.rotation.x = -1.6 + s * .25; av.legL.rotation.x = av.legR.rotation.x = .4 + s * .2; }   // treading water
    if (av === hero && hop.y < 0) av.root.position.y += hop.y;   // (applyHop only lifts: your own frog's depth)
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
      const depth = Math.min(1, -camera.position.y / 10), light = .35 + .65 * clamp((sun.intensity - .15) / .58, 0, 1);
      waterCol.copy(shallowCol).lerp(deepCol, depth).multiplyScalar(light);
      scene.fog.color.copy(waterCol); scene.background = waterCol; scene.fog.near = 1; scene.fog.far = 26 - depth * 8;
      clouds.forEach(c => { c.visible = false; }); mist.visible = false; sunDisc.visible = moonDisc.visible = sunGlow.visible = sunRays.visible = moonGlow.visible = false;
      if (typeof paintedSky !== 'undefined') paintedSky.dome.visible = false;
      inkMat.uniforms.seeFar.value = Math.min(inkMat.uniforms.seeFar.value, .12);   // (the island's fog hangs over the water, not in it)
    } else if (fogSaved) {
      scene.fog.near = fogSaved.near; scene.fog.far = fogSaved.far; fogSaved = null;
      seaMat.side = THREE.FrontSide; clouds.forEach(c => { c.visible = true; }); mist.visible = true;
    }
    swim.under = camUnder;
  });
  UI.swim = { active: swimActive, water: swimWater, state: swim, pose: swimPose };   // (for the tests)
