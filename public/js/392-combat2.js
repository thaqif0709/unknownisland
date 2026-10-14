  // ================= Read the Tide (flag combat2, with combat) =================
  // The fighting revamp's controls and feedback (the rules are the server's: systems/combat2.js):
  // - Guard: hold the right mouse button (with the mouse locked) or the guard key (X); on a phone,
  //   the Guard button. You walk slowly behind it. Raised just before a white blow lands: a parry.
  // - Roll: double-tap Shift (392-combat.js); just before a blow: a perfect roll.
  // - Lantern burst: the lantern key (L), or the Lantern button, once your Glow is at half.
  // - Feedback: a word over the moment (Parry, Perfect, Crack, Finish, Blocked, Guard broken), a
  //   jolt of the camera, a gold ring on a cracked creature, a brief teal wash on a perfect roll.
  //   Glow shows as its own bar under Energy.
  const c2On = () => combatOn() && WG.feature('combat2');
  const c2Css = document.createElement('style');
  c2Css.textContent = `.b-glow i{background:#E2962F} #glowRow.ready .b-glow i{background:#F2BB43;box-shadow:0 0 8px #F2BB43}
  .stat:has(.b-glow) span{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M9 2h6v3H9zM7 6h10l-1 13H8zM10 21h4v1h-4z'/%3E%3C/svg%3E");--c:#E2962F}
  .c2words{position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden}
  .c2word{position:absolute;left:0;top:0;font:700 24px/1 Fredoka,sans-serif;color:#2B211F;-webkit-text-stroke:5px #F3EAD6;paint-order:stroke fill;white-space:nowrap;will-change:transform,opacity}
  .c2word.gold{color:#C98A1E} .c2word.tide{color:#2F7F86} .c2word.red{color:#C2412D} .c2word.big{font-size:34px} .c2word.faint{font-size:17px;opacity:.75}
  .c2wash{position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;background:radial-gradient(ellipse at center,rgba(47,127,134,0) 40%,rgba(47,127,134,.45) 100%)}
  #btnGuard{right:96px;bottom:178px;width:56px;height:56px;font-size:12px;background:rgba(232,226,214,.95)}
  #btnLantern{right:24px;bottom:258px;width:52px;height:52px;font-size:11px;background:rgba(242,187,67,.92)}
  @media (prefers-reduced-motion: reduce){.c2wash{display:none}}`;
  document.head.appendChild(c2Css);
  const C2 = () => RULES.COMBAT2;
  let guardUp = false, guardKey = false, guardMouse = false, guardPad = false, guardBrokenTill = 0;
  let myGlow = 0, c2Shake = 0, c2Wash = 0;
  const guardsOthers = new Set();   // ids of friends with their guard up
  const cracks = new Map();         // mob id -> performance.now() the crack ends

  function setGuard() {
    const want = c2On() && (guardKey || guardMouse || guardPad) && canFight() && UI.guardsNow() && !roll && performance.now() > guardBrokenTill;   // (armedonly: not with a tool in hand)
    if (want === guardUp) return;
    guardUp = want;
    if (net) net.send({ t: 'guard', on: guardUp });
  }
  UI.guarding = () => guardUp;   // (390 walks you slowly behind it)
  // the moments the hands act out (mine, and per friend): performance.now() of the last parry, guard
  // break and lantern burst (third person below, first person in 391-first-person-hands2.js)
  const acts = { parry: -1e9, break: -1e9, lantern: -1e9 }, actsOthers = new Map();   // id -> { parry, break, lantern, guardK }
  const actsOf = id => { let a = actsOthers.get(id); if (!a) actsOthers.set(id, a = { parry: -1e9, break: -1e9, lantern: -1e9, guardK: 0 }); return a; };
  let guardK = 0;   // my guard, eased 0..1
  UI.c2Pose = () => (window.__dbg && __dbg.c2hold) || ({ guard: guardK, parry: (performance.now() - acts.parry) / 1000, break: (performance.now() - acts.break) / 1000, lantern: (performance.now() - acts.lantern) / 1000 });
  window.addEventListener('keydown', e => {
    if (e.repeat || !c2On()) return;
    if (e.code === prefs.binds.guard && state === 'play' && !blocksInput()) { guardKey = true; setGuard(); }
    if (e.code === prefs.binds.lantern && state === 'play' && !blocksInput()) lanternBurst();
  });
  window.addEventListener('keyup', e => { if (e.code === prefs.binds.guard) { guardKey = false; setGuard(); } });
  stage.addEventListener('pointerdown', e => { if (e.button === 2 && e.pointerType === 'mouse' && pointerLocked() && c2On() && !(UI.music && UI.music.held()) && !(UI.blocks && UI.blocks.held())) { guardMouse = true; setGuard(); } });   // (a block in hand: the right click places it, 402-blocks.js)   // (an instrument in hand: the right click plays its other sound, 400-music.js)
  window.addEventListener('pointerup', e => { if (e.button === 2) { guardMouse = false; setGuard(); } });
  // (with the other button already down, a browser sends no pointerdown/up for this one, only a
  // pointermove: so a right click pressed or let go mid-swing is caught here, and the guard can't stick)
  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (guardMouse && !(e.buttons & 2)) { guardMouse = false; setGuard(); }
    else if (!guardMouse && e.button === 2 && (e.buttons & 2) && pointerLocked() && c2On() && !(UI.music && UI.music.held()) && !(UI.blocks && UI.blocks.held())) { guardMouse = true; setGuard(); }
  });
  stage.addEventListener('contextmenu', e => { if (c2On() && state === 'play') e.preventDefault(); });
  window.addEventListener('blur', () => { guardKey = guardMouse = guardPad = false; setGuard(); });
  function lanternBurst() {
    if (!canFight()) return;
    if (myGlow < C2().GLOW.BURST) { toast(`Your lantern needs ${C2().GLOW.BURST} Glow. Parry, roll and strike to build it.`); return; }
    if (net) net.send({ t: 'lantern' });
  }
  // phones: Guard (hold) and Lantern buttons beside Attack
  const pad = $('tPad'), btnGuard = document.createElement('button'), btnLantern = document.createElement('button');
  btnGuard.id = 'btnGuard'; btnGuard.type = 'button'; btnGuard.textContent = 'Guard'; btnGuard.hidden = true;
  btnLantern.id = 'btnLantern'; btnLantern.type = 'button'; btnLantern.textContent = 'Lantern'; btnLantern.hidden = true;
  pad.appendChild(btnGuard); pad.appendChild(btnLantern);
  btnGuard.addEventListener('pointerdown', e => { e.preventDefault(); guardPad = true; setGuard(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => btnGuard.addEventListener(t, () => { guardPad = false; setGuard(); }));
  btnLantern.addEventListener('pointerdown', e => { e.preventDefault(); lanternBurst(); });

  // ---- the Glow bar ----
  const glowRow = document.createElement('div');
  glowRow.className = 'stat'; glowRow.id = 'glowRow'; glowRow.hidden = true;
  glowRow.innerHTML = '<span>Glow</span><div class="bar b-glow"><i id="bGlow" style="--v:0%"></i></div>';
  $('bEnergy').closest('.stat').after(glowRow);
  const showGlow = () => { $('bGlow').style.setProperty('--v', myGlow + '%'); glowRow.classList.toggle('ready', myGlow >= C2().GLOW.BURST); };
  UI.net.on('glow', m => { myGlow = m.v; showGlow(); });
  UI.net.on('welcome', m => {
    const on = c2On();
    glowRow.hidden = !on; btnGuard.hidden = btnLantern.hidden = !on;
    myGlow = 0; showGlow(); guardUp = false; guardsOthers.clear(); cracks.clear();
  });
  UI.net.on('guard', m => { if (me && m.id === me.id) { guardUp = false; return; } if (m.on) guardsOthers.add(m.id); else guardsOthers.delete(m.id); });

  // ---- words over the moment ----
  const wordsEl = document.createElement('div'); wordsEl.className = 'c2words'; wordsEl.setAttribute('aria-live', 'polite');
  document.body.appendChild(wordsEl);
  const words = [], _wv = new THREE.Vector3();
  function word(text, x, z, y, cls) {
    const el = document.createElement('div'); el.className = 'c2word ' + (cls || ''); el.textContent = text;
    wordsEl.appendChild(el);
    words.push({ el, x, z, y, t: 0 });
    if (words.length > 8) { const w = words.shift(); w.el.remove(); }
  }
  const WORD = { parry: ['Parry', 'gold'], perfect: ['Perfect', 'tide'], block: ['Blocked', ''], break: ['Guard broken', 'red'], crack: ['Crack', 'gold'], finish: ['Finish', 'gold big'], riposte: ['Riposte', 'tide'] };
  UI.net.on('cfx', m => {
    const mine = me && m.p === me.id, w = WORD[m.k];
    if (m.k === 'struck') { if (mine) c2Shake = Math.max(c2Shake, .25); return; }   // a creature's blow landed on you (flag mobfight)
    if (!w) return;
    const nearMe = Math.hypot(m.x - px, m.z - pz) < 30;
    if (!nearMe) return;
    const mob = m.id && mobs.get(m.id), y = mob ? mob.mesh.position.y + 2.4 : null;
    if (m.k === 'crack' || m.k === 'finish' || m.k === 'riposte') word(w[0], mob ? mob.mesh.position.x : m.x, mob ? mob.mesh.position.z : m.z, y, w[1]);
    else word(w[0], m.x, m.z, null, w[1] + (mine ? '' : ' faint'));
    if (m.k === 'crack') cracks.set(m.id, performance.now() + (m.ms || 2500));
    if (m.k === 'finish') cracks.delete(m.id);
    if ((m.k === 'parry' || m.k === 'break') && m.p) { if (mine) acts[m.k] = performance.now(); else actsOf(m.p)[m.k] = performance.now(); }
    if (mine) {
      if (m.k === 'parry') c2Shake = .22;
      if (m.k === 'perfect') c2Wash = .7;
      if (m.k === 'break') { guardBrokenTill = performance.now() + C2().GUARD.BREAK * 1000; guardUp = false; }
    }
    if (m.k === 'finish' && m.p === (me && me.id)) c2Shake = .35;
  });

  // ---- a cracked creature: a gold ring under it ----
  const crackGeo = new THREE.RingGeometry(.9, 1.15, 40), crackMat = new THREE.MeshBasicMaterial({ color: 0xF2BB43, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false });
  const crackRings = new Map();

  UI.net.on('burst', m => { if (m.k !== 'lantern' || !m.p) return; if (me && m.p === me.id) acts.lantern = performance.now(); else actsOf(m.p).lantern = performance.now(); });

  // ---- the arms in third person: laid over the frog's pose (after 120/121, before drawing) ----
  // Guard: fists up by the chin, elbows bent and tucked, the body braced a little forward. Parry:
  // from the guard, both arms snap out and forward (0.35 s), then back. Guard broken: arms thrown up
  // and back, the body rocked back (0.7 s). Lantern burst: both arms flung up and out (0.8 s).
  // (__dbg.c2hold = { guard, parry, break, lantern } holds a pose still, for checking it.)
  const ez = x => x * x * (3 - 2 * x), cl01 = x => Math.max(0, Math.min(1, x)), bump = (s, a, b) => s < a ? ez(s / a) : 1 - ez(cl01((s - a) / (b - a)));
  const WGUARD = { rx: -1.6, rz: -.35, re: -.5, lx: -1.5, lz: .5, le: -.6, body: .08, ax: 0, ay: 1, az: 0, spin: -1.57 };   // (fists out in front at the chest; the blade turned about the forearm to lie across)
  const WPARRY = { rx: -.45, rz: .85, re: .9, lx: .7, lz: .2, le: .4, body: .1, spin: .9, tilt: -.7 };   // (added at the parry's peak: UI.wparry)
  UI.wparry = WPARRY;
  const _wgQ = new THREE.Quaternion(), _wgAxis = new THREE.Vector3();   // (the weapon guard, tuned by eye: UI.wguard)
  UI.wguard = WGUARD;
  // The weapon guard's blade, turned in the fist to lie across, flat to the blow, by k (0..1): its
  // rest turn kept, so it goes back exactly as the guard drops or a swing starts.
  // A parry with it (p, 0..1, the snap out and back): the blade turned on further and tipped up,
  // knocking the blow aside.
  function bladeTwist(av, k, p = 0) {
    const h = av.held; if (!h) return;
    if (h.userData.gqKey !== av.heldKey) { h.userData.gq0 = h.quaternion.clone(); h.userData.gqKey = av.heldKey; h.userData.gqK = 0; }
    if (!(WG.feature('weaponguard') && UI.swords && UI.swords.on(av.heldKey))) k = 0;
    p *= k;
    if (k < .002 && !h.userData.gqK) return;
    h.quaternion.copy(h.userData.gq0);
    if (k >= .002) {
      h.quaternion.premultiply(_wgQ.setFromAxisAngle(_wgAxis.set(WGUARD.ax, WGUARD.ay, WGUARD.az).normalize(), WGUARD.spin * k + WPARRY.spin * p));
      if (p > .002) h.quaternion.premultiply(_wgQ.setFromAxisAngle(_wgAxis.set(1, 0, 0), WPARRY.tilt * p));
    }
    h.userData.gqK = k >= .002 ? k : 0;
  }
  const parryK = s => (s < .35 ? bump(s, .08, .35) : 0);
  function handsPose(av, gk, st) {
    const pk = st.parry < .35 ? bump(st.parry, .08, .35) : 0, bk = st.break < .7 ? bump(st.break, .12, .7) : 0, lk = st.lantern < .8 ? bump(st.lantern, .15, .8) : 0;
    if (gk < .01 && pk < .01 && bk < .01 && lk < .01) return;
    const eL = av.armL.userData.elbow, eR = av.armR.userData.elbow;
    const mix = (o, k, x, z, e) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.z += (z - o.rotation.z) * k; if (o.userData.elbow) o.userData.elbow.rotation.x += (e - o.userData.elbow.rotation.x) * k; };
    // the guard (and the parry snapping out of it). With a sword, the spear or the club in hand (flag
    // weaponguard): the weapon held up across in front of the face, edge out to take the blow, the
    // other hand braced behind it; a parry pushes it out and forward.
    const armed = WG.feature('weaponguard') && UI.swords && UI.swords.on(av.heldKey);
    if (gk > .01 && armed) {   // (a parry: the weapon hand snaps out and forward, the blade sweeping the blow aside, the other hand pulled back)
      const W = WGUARD, X = WPARRY, q = pk;
      mix(av.armR, gk, W.rx + X.rx * q, W.rz + X.rz * q, W.re + X.re * q);
      av.armR.rotation.y *= 1 - gk;
      mix(av.armL, gk, W.lx + X.lx * q, W.lz + X.lz * q, W.le + X.le * q);
      if (!eL) { av.armL.rotation.x -= .3 * gk; av.armR.rotation.x -= .3 * gk; }
      av.body.rotation.x += (W.body + X.body * q) * gk; av.head.rotation.x += .06 * gk;
    } else if (gk > .01) {
      const out = pk * .55;
      mix(av.armL, gk, -1.3 - pk * .35, .48 - out, -1.7 + pk * 1.3);
      mix(av.armR, gk, -1.3 - pk * .35, -.48 + out, -1.7 + pk * 1.3);
      av.armR.rotation.y *= 1 - gk;
      if (!eL) { av.armL.rotation.x -= .3 * gk; av.armR.rotation.x -= .3 * gk; }   // (the robed frog has no elbows: higher arms instead)
      av.body.rotation.x += .1 * gk; av.head.rotation.x += .08 * gk;
    } else if (pk > .01) { mix(av.armL, pk, -1.6, -.1, -.4); mix(av.armR, pk, -1.6, .1, -.4); }
    if (bk > .01) {   // knocked through it: arms flung up and back, the body rocked back
      mix(av.armL, bk, -2.4, -.9, -.2); mix(av.armR, bk, -2.4, .9, -.2);
      av.body.rotation.x -= .35 * bk; av.head.rotation.x -= .25 * bk;
    }
    if (lk > .01) {   // the lantern burst: both arms straight up, hands open
      mix(av.armL, lk, -2.7, -.8, 0); mix(av.armR, lk, -2.7, .8, 0);
      av.head.rotation.x -= .2 * lk;
    }
  }

  // ---- every frame ----
  const washEl = document.createElement('div'); washEl.className = 'c2wash'; document.body.appendChild(washEl);
  UI.onFrame(dt => {
    const now = performance.now();
    if (!c2On()) { if (guardUp) { guardUp = false; } return; }
    if (guardUp && (!canFight() || roll || !UI.guardsNow())) setGuard();
    // guard pose: forearms up and crossed in front (mine, and friends')
    guardK += ((guardUp ? 1 : 0) - guardK) * Math.min(1, dt * 16);
    if (hero && !(hero.swingT > 0)) { const st = UI.c2Pose(); handsPose(hero, st.guard, st); }
    if (hero) { const st = UI.c2Pose(); bladeTwist(hero, hero.swingT > 0 ? 0 : st.guard, parryK(st.parry)); }
    remotes.forEach((r, id) => {
      const a = actsOthers.get(id); if (!a && !guardsOthers.has(id)) return;
      const q = actsOf(id); q.guardK += ((guardsOthers.has(id) ? 1 : 0) - q.guardK) * Math.min(1, dt * 16);
      if (!(r.av.swingT > 0)) handsPose(r.av, q.guardK, { guard: q.guardK, parry: (now - q.parry) / 1000, break: (now - q.break) / 1000, lantern: (now - q.lantern) / 1000 });
      bladeTwist(r.av, r.av.swingT > 0 ? 0 : q.guardK, parryK((now - q.parry) / 1000));
    });
    // the words rise and fade over where they happened
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i]; w.t += dt;
      const y = (w.y != null ? w.y : groundAt(w.x, w.z) + 2.3) + w.t * .8;
      _wv.set(w.x, y, w.z).project(camera);
      if (_wv.z > 1 || w.t > 1.1) { if (w.t > 1.1) { w.el.remove(); words.splice(i, 1); } else w.el.style.opacity = 0; continue; }
      w.el.style.opacity = Math.min(1, 2.2 - w.t * 2);
      w.el.style.transform = `translate(${(_wv.x * .5 + .5) * innerWidth}px,${(-_wv.y * .5 + .5) * innerHeight}px) translate(-50%,-50%) scale(${1 + Math.max(0, .25 - w.t) * 1.6})`;
    }
    // cracked creatures: a gold ring at their feet
    cracks.forEach((until, id) => {
      const mob = mobs.get(id);
      let ring = crackRings.get(id);
      if (!mob || now > until) { if (ring) { scene.remove(ring); crackRings.delete(id); } cracks.delete(id); return; }
      if (!ring) { ring = new THREE.Mesh(crackGeo, crackMat); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 6; scene.add(ring); crackRings.set(id, ring); }
      const p = mob.mesh.position, s = Math.max(1.2, (mob.mesh.userData.radius || 1.2)) * (1 + Math.sin(now / 90) * .05);
      ring.position.set(p.x, p.y + .08, p.z); ring.scale.setScalar(s * 1.4);
    });
    crackRings.forEach((ring, id) => { if (!cracks.has(id)) { scene.remove(ring); crackRings.delete(id); } });
    // a jolt of the camera, and the wash of a perfect roll
    if (c2Shake > 0) { c2Shake -= dt; const k = Math.max(0, c2Shake) * .35; camera.position.x += (Math.random() - .5) * k; camera.position.y += (Math.random() - .5) * k; }
    if (c2Wash > 0) c2Wash -= dt;
    washEl.style.opacity = Math.max(0, c2Wash) * .9;
  });
  if (window.__dbg) __dbg.combat2 = () => ({ guard: guardUp, glow: myGlow, cracks: [...cracks.keys()], words: words.map(w => w.el.textContent) });
