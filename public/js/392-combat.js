  // ================= Fighting (P6, flag combat) =================
  // Attack with a left click while the mouse is locked (or the attack key, R, or the Attack
  // button on a phone); hold it for a heavy swing. You swing whatever is in your hand (a
  // weapon, a tool, or your fist) the way your frog faces (not where the camera looks: UI-5),
  // and the server decides what it hits
  // ('attack'). Double-tap Shift (or swipe the Attack button) to roll out of the way
  // ('dodge'). Knocked down by a blow that would have killed you, you're down until a friend
  // holds E beside you ('revive'), or you wake at your hearth.
  const combatOn = () => WG.feature('combat');
  const K = () => RULES.COMBAT;
  const aimFace = () => Math.atan2(-Math.sin(yaw), -Math.cos(yaw));   // where the camera (and the crosshair) look
  const weaponNow = () => { const s = slotsOn() && selSlot >= 0 ? stats.slots[selSlot] : null; return s && K().WEAPONS[s.k] ? s.k : 'fist'; };
  let attackAt = -1, lastSwingAt = 0, heavyJolt = 0, byMouse = false;   // (byMouse: this wind-up started with the left button)
  // Charging a heavy blow (holding attack): a ring by the crosshair fills over HEAVY.HOLD s and turns
  // gold when it's ready (let go to strike; held on, it strikes by itself after HEAVY_AUTO s); the frog
  // draws its arm back over its shoulder and trembles at full (here in third person, 391 in first).
  const HEAVY_AUTO = 1.2;
  const BLADE_LOAD = .38;   // how far into the sword's power strike (122, its third move) the wind-up holds: the weapon high, loaded
  let bladeCharged = false;
  const heavyRing = document.createElement('div');
  heavyRing.className = 'heavyring hidden'; heavyRing.setAttribute('aria-hidden', 'true');
  heavyRing.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="19" class="fg" pathLength="100"/></svg><span>Heavy</span>';
  document.body.appendChild(heavyRing);
  const heavyCss = document.createElement('style');
  heavyCss.textContent = `.heavyring{position:fixed;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 34px;pointer-events:none;z-index:6;display:grid;place-items:center}
  .heavyring.hidden{display:none}
  .heavyring svg{position:absolute;inset:0;transform:rotate(-90deg)}
  .heavyring circle{fill:none;stroke:rgba(43,33,31,.25);stroke-width:5}
  .heavyring circle.fg{stroke:#F3EAD6;stroke-dasharray:0 100;stroke-linecap:round}
  .heavyring span{font:700 10px Fredoka,sans-serif;color:#2B211F;opacity:0;-webkit-text-stroke:3px #F3EAD6;paint-order:stroke fill}
  .heavyring.ready circle.fg{stroke:#F2BB43} .heavyring.ready span{opacity:1}
  .heavyring.ready{animation:heavyPulse .35s ease-in-out infinite alternate}
  @keyframes heavyPulse{to{transform:scale(1.12)}}
  @media (prefers-reduced-motion: reduce){.heavyring.ready{animation:none}}`;
  document.head.appendChild(heavyCss);
  const heavyArc = heavyRing.querySelector('.fg');
  UI.heavyCharge = () => (attackAt < 0 ? 0 : Math.min(1, Math.max(0, ((performance.now() - attackAt) / 1000 - .12) / (K().HEAVY.HOLD - .12))));
  let roll = null;          // { t, dx, dz } while rolling
  const rollBump = u => (u <= 0 || u >= 1 ? 0 : Math.min(1, Math.sin(Math.PI * u) * 1.6));   // (tucked in fast, held, let go at the end)
  UI.rollK = () => (roll ? rollBump(roll.t / K().DODGE.TIME) : 0);
  // The roll (third person, you and friends), u 0..1 over DODGE.TIME: a crouch, a dive, a tucked
  // somersault about the belly that keeps the ball on the ground, the legs out to land, a crouched
  // landing. Laid over the frog after its own pose each frame (the limbs, then the whole frog turned
  // about its middle and shifted along: the roll's distance is covered mostly mid-roll, the frog's
  // own position still moving evenly). (Previewed in "Frog Roll Rework".)
  const _rollBox = new THREE.Box3(), _rollPart = new THREE.Box3();
  const rEase = x => x * x * (3 - 2 * x), rCl = x => Math.max(0, Math.min(1, x)), rSeg = (u, a, b) => rCl((u - a) / (b - a));
  const rInOut = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  function lowestShown(root) {   // the lowest point of what's drawn (hidden spare parts don't count)
    _rollBox.makeEmpty();
    (function walk(o) {
      if (!o.visible) return;
      if (o.isMesh && o.geometry) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); _rollBox.union(_rollPart.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); }
      for (const c of o.children) walk(c);
    })(root);
    return _rollBox.isEmpty() ? root.position.y : _rollBox.min.y;
  }
  function rollPose(av, u) {
    if (!av || !av.root) return;
    const D = K().DODGE, r = av.root;
    if (!av.rollMid) { r.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(r); av.rollMid = Math.max(.3, (b.max.y - b.min.y) * .45); }
    const M = av.rollMid, sword = !!(av.heldKey && (WG.ITEM_INFO[av.heldKey] || {}).kind === 'weapon');
    const crouch = u < .14 ? rEase(rSeg(u, 0, .14)) : u < .3 ? 1 - rEase(rSeg(u, .14, .3)) : u < .8 ? 0 : u < .9 ? rEase(rSeg(u, .8, .9)) : 1 - rEase(rSeg(u, .93, 1));
    const tk = u < .14 ? 0 : u < .3 ? rEase(rSeg(u, .14, .3)) : u < .78 ? 1 : 1 - rEase(rSeg(u, .78, .9));
    const spin = rInOut(rSeg(u, .17, .86)) * Math.PI * 2, land = u > .8;
    const along = u < .14 ? .03 * rEase(u / .14) : u < .86 ? .03 + .9 * rInOut(rSeg(u, .14, .86)) : .93 + .07 * rEase(rSeg(u, .86, 1));
    // the limbs: tucked (knees to chest, arms wrapped, a weapon hand pulled in), or crouched
    const w = Math.max(tk, crouch), kL = av.legL.userData.knee, kR = av.legR.userData.knee, eL = av.armL.userData.elbow, eR = av.armR.userData.elbow;
    av.legL.rotation.x = av.legL.rotation.x * (1 - w) - 2.4 * tk - .85 * crouch;
    av.legR.rotation.x = av.legR.rotation.x * (1 - w) - 2.4 * tk - .85 * crouch;
    if (kL) kL.rotation.x += 2.5 * tk + 1.5 * crouch; if (kR) kR.rotation.x += 2.5 * tk + 1.5 * crouch;
    av.body.rotation.x += .75 * tk + .4 * crouch * (land ? .5 : 1); av.body.position.y -= .12 * tk; av.head.rotation.x += .6 * tk;
    av.armL.rotation.x = av.armL.rotation.x * (1 - tk) - 1.25 * tk - (land ? 0 : .9 * crouch * (1 - tk)); av.armL.rotation.z += .55 * tk + (land ? .7 * crouch : 0);
    av.armR.rotation.x = av.armR.rotation.x * (1 - tk) - (sword ? .5 : 1.25) * tk - (land || sword ? 0 : .9 * crouch * (1 - tk)); av.armR.rotation.z -= (sword ? .5 : .55) * tk + (land ? .7 * crouch : 0); av.armR.rotation.y *= 1 - tk;
    if (eL) eL.rotation.x = eL.rotation.x * (1 - tk) - 1.5 * tk; if (eR) eR.rotation.x = eR.rotation.x * (1 - tk) - (sword ? 2 : 1.5) * tk;
    const squash = u > .88 ? Math.sin(Math.PI * rSeg(u, .88, 1)) * .1 : 0;
    av.body.scale.set(av.body.scale.x * (1 + squash * .6), av.body.scale.y * (1 - squash), av.body.scale.z * (1 + squash * .6));
    // the whole frog: turned about its belly, the belly a ball-radius up (lifted in the dive), moved along
    const ground = r.position.y, f = r.rotation.y, fx = Math.sin(f), fz = Math.cos(f);
    const ball = M - .16 * tk, hop = u > .14 && u < .4 ? Math.sin(Math.PI * rSeg(u, .14, .4)) * .22 : 0, belly = ball + hop - .12 * crouch * (1 - tk);
    const ahead = (along - u) * D.DIST - M * Math.sin(spin);
    r.rotation.order = 'YXZ'; r.rotation.x = spin;
    r.position.set(r.position.x + fx * ahead, ground + belly - M * Math.cos(spin), r.position.z + fz * ahead);
    // rolling, the ball stays on the ground: its lowest point just touches it
    const touch = tk * (1 - (hop > 0 ? Math.min(1, hop / .08) : 0));
    if (touch > .001) { r.updateMatrixWorld(true); r.position.y -= (lowestShown(r) - ground) * touch; }
  }
  UI.rollPose = rollPose;   // (for checking frames)
  let lastSprintTap = 0, lastRollAt = -1e9;
  let downedEnd = 0;        // performance.now() when I come to, 0 when I'm not down
  const downedOthers = new Map();   // id -> performance.now() they come to
  let revivingId = null, reviveT = 0;

  // (not while sitting or asleep: a click there used to turn and swing the body under the blanket, UI-14)
  function canFight() { return combatOn() && state === 'play' && !blocksInput() && knockT <= 0 && !downedEnd && !stats.down && !sitting && !(hero && hero.sleeping); }
  // (flag armedonly) what's in hand can fight: a weapon, a torch or bare hands, not a tool or anything else
  function armedNow() { const s = slotsOn() && selSlot >= 0 ? stats.slots[selSlot] : null; return WG.fightsWith(s && s.k); }
  UI.armedNow = armedNow;
  UI.guardsNow = () => { const s = slotsOn() && selSlot >= 0 ? stats.slots[selSlot] : null; return WG.guardsWith(s && s.k); };   // (weaponguard: what's in hand can block)
  function attackStart() { if (canFight() && armedNow() && attackAt < 0) attackAt = performance.now(); }
  function attackRelease() {
    if (attackAt < 0) return;
    const held = (performance.now() - attackAt) / 1000;
    attackAt = -1;
    if (!canFight() || !armedNow()) return;   // (swapped to a tool while winding up: nothing)
    const w = K().WEAPONS[weaponNow()], heavy = held >= K().HEAVY.HOLD && nrg.energy >= K().HEAVY.ENERGY && !nrg.exhausted;
    const now = performance.now(), gap = w.swing * (heavy ? K().HEAVY.SWING : 1) * 1000;
    if (now - lastSwingAt < gap - 50) return;
    if (held >= K().HEAVY.HOLD && !heavy) toast('Too tired for a heavy blow.');
    lastSwingAt = now;
    if (heavy) { nrg.energy = Math.max(0, nrg.energy - K().HEAVY.ENERGY); heavyJolt = .3; }
    if (hero) hero.swingHeavy = heavy;   // (the first-person hands' slam, 391-first-person-hands2.js)
    if (net) net.send({ t: 'attack', heavy, a: +face.toFixed(3) });
    if (UI.swords && UI.swords.on(weaponNow())) {
      startSwing(hero, 'sword', heavy ? .76 : Math.min(.76, Math.max(.6, w.swing)), heavy);
      if (heavy && bladeCharged && hero) hero.swingT = hero.swingDur * (1 - BLADE_LOAD);   // (the strike goes on from the wound-up load, not from the start)
      bladeCharged = false; if (hero) hero.bladeLoad = 0;
    }   // (flag swords2: the combo's moves, 122-sword-moves.js; the slower club takes longer)
    else { const tool = (WG.itemInfo(weaponNow()) || {}).tool;   // (a pickaxe strikes down as it mines, an axe chops; a heavy blow comes down overhead, fists too)
      startSwing(hero, heavy || tool === 'pick' ? 'mine' : weaponNow() === 'fist' ? null : 'chop', heavy ? .55 : .35); }
  }
  function dodge() {
    if (!canFight() || roll || climb) return;
    const D = K().DODGE;
    if (performance.now() - lastRollAt < D.GAP * 1000) return;   // one roll every GAP s, as the server allows (UI-4)
    if (nrg.exhausted || nrg.energy < D.ENERGY) { toast('Too tired to roll.'); return; }
    nrg.energy -= D.ENERGY;
    // the way you're walking (camera-relative), or straight back
    let ix = (held('right') ? 1 : 0) - (held('left') ? 1 : 0) + joy.x, iz = (held('forward') ? 1 : 0) - (held('back') ? 1 : 0) - joy.y;
    if (Math.hypot(ix, iz) < .1) { ix = 0; iz = -1; }
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let dx = rx * ix + fx * iz, dz = rz * ix + fz * iz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    roll = { t: 0, dx, dz }; lastRollAt = performance.now();
    if (net) net.send({ t: 'dodge' });
  }

  // ---- input ----
  window.addEventListener('keydown', e => {
    if (e.repeat || !combatOn()) return;
    if (e.code === prefs.binds.attack) attackStart();
    if (e.code === prefs.binds.sprint && state === 'play' && !blocksInput()) {   // double-tap: roll
      const now = performance.now();
      if (now - lastSprintTap < 320) { dodge(); lastSprintTap = 0; } else lastSprintTap = now;
    }
  });
  window.addEventListener('keyup', e => { if (e.code === prefs.binds.attack) attackRelease(); });
  stage.addEventListener('pointerdown', e => { if (e.button === 0 && e.pointerType === 'mouse' && pointerLocked() && !(UI.fishing && UI.fishing.rod()) && !(UI.music && UI.music.held()) && !(UI.blocks && UI.blocks.held())) { attackStart(); byMouse = attackAt >= 0; } });   // (a block in hand: the click breaks blocks, 402-blocks.js)   // (an instrument in hand: the click plays it, 400-music.js)   // (a rod in hand: the click fishes, 393)
  window.addEventListener('pointerup', e => { if (e.button === 0 && e.pointerType === 'mouse') attackRelease(); });
  // (the left button pressed or let go while the right is held for the guard: only a pointermove, no pointerdown/up)
  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (byMouse && attackAt >= 0 && !(e.buttons & 1)) { byMouse = false; attackRelease(); }
    else if (attackAt < 0 && e.button === 0 && (e.buttons & 1) && pointerLocked() && !(UI.fishing && UI.fishing.rod()) && !(UI.music && UI.music.held()) && !(UI.blocks && UI.blocks.held())) { attackStart(); byMouse = attackAt >= 0; }
  });
  // phones: the Attack button (tap, or hold for heavy); swipe it to roll
  const btnAttack = $('btnAttack');
  let swipe = null;
  btnAttack.addEventListener('pointerdown', e => { e.preventDefault(); swipe = { x: e.clientX, y: e.clientY }; attackStart(); });
  btnAttack.addEventListener('pointermove', e => {
    if (swipe && Math.hypot(e.clientX - swipe.x, e.clientY - swipe.y) > 40) { swipe = null; attackAt = -1; dodge(); }
  });
  ['pointerup', 'pointercancel'].forEach(t => btnAttack.addEventListener(t, () => { if (swipe) attackRelease(); swipe = null; }));
  UI.net.on('welcome', () => { btnAttack.hidden = !combatOn(); downedEnd = 0; downedOthers.clear(); });

  // ---- what the server tells us ----
  UI.net.on('downed', m => {
    const until = performance.now() + m.until * 1000;
    if (me && m.id === me.id) { downedEnd = until; attackAt = -1; roll = null; } else downedOthers.set(m.id, until);
  });
  UI.net.on('revived', m => { if (me && m.id === me.id) downedEnd = 0; else downedOthers.delete(m.id); });
  ['died', 'respawned'].forEach(t => UI.net.on(t, () => { downedEnd = 0; }));   // up again, whatever happened while down (UI-13)
  UI.net.on('fx', m => {
    const r = me && m.id !== me.id ? remotes.get(m.id) : null;
    if (!r) return;
    const sword = UI.swords && UI.swords.on(r.av.heldKey);   // (flag swords2: their sword's moves too)
    if (m.k === 'attack') sword ? startSwing(r.av, 'sword', r.av.heldKey === 'club' ? .75 : .6) : startSwing(r.av, 'chop');
    else if (m.k === 'heavy') sword ? startSwing(r.av, 'sword', .76, true) : startSwing(r.av, 'mine', .5);
    else if (m.k === 'dodge') r.rollT = 0;
  });
  // a sling stone (or a thrown torch) in flight, a torch bursting into fire, and a Stilled
  // breaking into fog
  const shots = [], bursts = [];
  const stoneGeo = new THREE.SphereGeometry(.07, 6, 4);
  const torchGeo = new THREE.CylinderGeometry(.04, .05, .5, 6);
  const torchM = new THREE.MeshBasicMaterial({ color: 0xFF9A3C });
  const burstGeo = new THREE.SphereGeometry(1, 14, 10);
  const fxFloor = (under, x, z) => (under ? caveFloorAt(under, x, z) : groundAt(x, z));
  UI.net.on('shot', m => {
    const to = m.to || [m.x + Math.sin(m.a) * 14, m.z + Math.cos(m.a) * 14];
    const torch = m.k === 'torch', mesh = new THREE.Mesh(torch ? torchGeo : stoneGeo, torch ? torchM : rockM[0]);
    scene.add(mesh);
    shots.push({ mesh, torch, under: m.under || 0, x0: m.x, z0: m.z, x1: to[0], z1: to[1], t: 0, d: Math.hypot(to[0] - m.x, to[1] - m.z) });
  });
  UI.net.on('burst', m => {
    const mesh = new THREE.Mesh(burstGeo, new THREE.MeshBasicMaterial({ color: 0xFFB050, transparent: true, opacity: .55, depthWrite: false }));
    mesh.position.set(m.x, fxFloor(m.under, m.x, m.z) + .3, m.z);
    mesh.scale.setScalar(.2);
    scene.add(mesh);
    bursts.push({ mesh, r: m.r || 2, t: 0 });
    if (!m.under) for (let i = 0; i < 5; i++) emitPuff({ x: m.x + (Math.random() - .5) * m.r, z: m.z + (Math.random() - .5) * m.r, kind: 'campfire' });
  });
  UI.net.on('fogburst', m => { for (let i = 0; i < 6; i++) emitPuff({ x: m.x + (Math.random() - .5) * .8, z: m.z + (Math.random() - .5) * .8, kind: 'campfire' }); });

  // ---- reviving: hold E beside a friend who's down ----
  const reviveTag = document.createElement('div');
  reviveTag.className = 'revivetag hidden';
  document.body.appendChild(reviveTag);
  const reviveRing = document.createElement('div');
  reviveRing.className = 'eatring hidden'; reviveRing.setAttribute('aria-hidden', 'true');
  reviveRing.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="19" class="fg" pathLength="100"/></svg>';
  document.body.appendChild(reviveRing);
  const reviveArc = reviveRing.querySelector('.fg');
  const downedNear = () => {
    let best = null, bd = K().DOWNED.REACH;
    downedOthers.forEach((until, id) => {
      const r = remotes.get(id); if (!r || performance.now() > until) return;
      const q = r.remote.sample(), d = Math.hypot(q.x - px, q.z - pz);
      if (d < bd) { bd = d; best = { id, name: r.name || 'your friend' }; }
    });
    return best;
  };
  window.addEventListener('keydown', e => {
    if (e.code !== prefs.binds.act || e.repeat || !canFight()) return;
    const f = downedNear();
    if (!f) return;
    revivingId = f.id; reviveT = 0;
    if (net) net.send({ t: 'revive', id: f.id });
  });
  window.addEventListener('keyup', e => { if (e.code === prefs.binds.act) { revivingId = null; reviveRing.classList.add('hidden'); } });

  // ---- every frame ----
  const downTag = document.createElement('div');
  downTag.className = 'downtag hidden';
  document.body.appendChild(downTag);
  UI.onFrame(dt => {
    const now = performance.now();
    // charging a heavy blow: the ring, the arm drawn back, a tremble at full; held on, it strikes
    if (attackAt >= 0 && !armedNow()) attackAt = -1;   // (armedonly: switched to a tool while winding up)
    const ch = combatOn() ? UI.heavyCharge() : 0;
    if (attackAt >= 0 && (now - attackAt) / 1000 > HEAVY_AUTO) attackRelease();
    heavyRing.classList.toggle('hidden', !(ch > 0) || state !== 'play');
    if (ch > 0) { heavyArc.style.strokeDasharray = `${(ch * 100).toFixed(1)} 100`; heavyRing.classList.toggle('ready', ch >= 1); }
    const bladeCharge = ch > 0 && hero && !(hero.swingT > 0) && !firstPerson && UI.swords && UI.swords.on(weaponNow());
    if (bladeCharge) {   // (a sword, spear or club, flag swords2: the power strike's own load, held by 120's pose (hero.bladeLoad): the weapon raised high, the body coiled down into it; let go and the strike goes on from there)
      const k = ch * ch * (3 - 2 * ch), tremble = ch >= 1 ? Math.sin(now / 28) * .012 : 0;
      hero.bladeLoad = Math.max(.001, BLADE_LOAD * k + tremble);
      bladeCharged = true;
    } else if (bladeCharged && hero) {   // (let go of it: square up, unless the strike has taken over)
      bladeCharged = false; hero.bladeLoad = 0;
      if (!(hero.swingT > 0)) { hero.body.position.x = hero.body.position.z = 0; hero.body.rotation.set(0, 0, 0); hero.head.rotation.y = 0; }
    }
    if (ch > 0 && hero && !(hero.swingT > 0) && !firstPerson && !bladeCharge) {
      const k = ch * ch * (3 - 2 * ch), tremble = ch >= 1 ? Math.sin(now / 28) * .05 : 0;
      hero.armR.rotation.x += (-2.7 + tremble - hero.armR.rotation.x) * k;   // drawn back over the shoulder
      hero.armR.rotation.z += (.35 - hero.armR.rotation.z) * k;
      hero.armL.rotation.x += (-.9 - hero.armL.rotation.x) * k * .7;          // the other arm out for balance
      hero.body.rotation.x -= .16 * k; hero.body.rotation.y = .3 * k;          // leaning back into it, shoulders turned
      if (hero.armR.userData.elbow) hero.armR.userData.elbow.rotation.x = -.6 * k;
    }
    // the heavy blow lands: a jolt of the camera
    if (heavyJolt > 0) { heavyJolt -= dt; const j = Math.max(0, heavyJolt - .18) * 1.4; if (j > 0) { camera.position.y -= j * .25; camera.position.x += (Math.random() - .5) * j * .3; } }
    // rolling: moved along, tumbling
    if (roll) {
      const D = K().DODGE, sp = D.DIST / D.TIME;
      roll.t += dt;
      const nx = px + roll.dx * sp * dt, nz = pz + roll.dz * sp * dt;
      if ((myCave || heightAt(nx, nz) > -1) && !veilBlocks(nx, nz) && caveStep(nx, nz).k !== 'block') { px = nx; pz = nz; }
      if (hero) rollPose(hero, Math.min(1, roll.t / D.TIME));
      if (roll.t >= D.TIME) { roll = null; if (hero) hero.root.rotation.x = 0; }
    }
    remotes.forEach((r, id) => {
      if (r.rollT != null) { r.rollT += dt; rollPose(r.av, Math.min(1, r.rollT / K().DODGE.TIME)); if (r.rollT >= K().DODGE.TIME) { r.rollT = null; r.av.root.rotation.x = 0; } }
      const until = downedOthers.get(id);
      if (until && now < until) r.av.root.rotation.x = -1.45;   // lying where they fell
    });
    // down: lying there, counting down
    if (downedEnd && now > downedEnd + 1500) downedEnd = 0;
    if (downedEnd && hero) hero.root.rotation.x = -1.45;
    downTag.classList.toggle('hidden', !downedEnd);
    if (downedEnd) downTag.textContent = `You're down. A friend can pick you up (${Math.max(0, Math.ceil((downedEnd - now) / 1000))} s)`;
    // a friend down nearby: hold E to pick them up
    const f = combatOn() && state === 'play' && !downedEnd ? downedNear() : null;
    reviveTag.classList.toggle('hidden', !f);
    if (f) reviveTag.textContent = `Hold ${keyLabel(prefs.binds.act)} to pick ${f.name} up`;
    if (revivingId != null) {
      if (!f || f.id !== revivingId) { revivingId = null; reviveRing.classList.add('hidden'); }
      else {
        reviveT += dt;
        const k = Math.min(1, reviveT / K().DOWNED.REVIVE);
        reviveRing.classList.remove('hidden');
        reviveArc.style.strokeDasharray = `${(k * 100).toFixed(1)} 100`;
        if (k >= 1) { if (net) net.send({ t: 'revive', id: revivingId, done: true }); revivingId = null; reviveRing.classList.add('hidden'); }
      }
    }
    // sling stones and thrown torches (a torch flies slower, higher, tumbling)
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.t += dt * (s.torch ? 16 : 30) / Math.max(1, s.d);
      const k = Math.min(1, s.t), x = s.x0 + (s.x1 - s.x0) * k, z = s.z0 + (s.z1 - s.z0) * k;
      s.mesh.position.set(x, fxFloor(s.under, x, z) + 1 + Math.sin(k * Math.PI) * (s.torch ? 1.4 : .6), z);
      if (s.torch) s.mesh.rotation.x += dt * 12;
      if (k >= 1) { scene.remove(s.mesh); shots.splice(i, 1); }
    }
    // a torch's burst: a flash of fire that swells to its reach and fades
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.t += dt / .6;
      b.mesh.scale.setScalar(Math.max(.2, Math.min(1, b.t * 1.6)) * b.r);
      b.mesh.material.opacity = .55 * Math.max(0, 1 - b.t);
      if (b.t >= 1) { scene.remove(b.mesh); b.mesh.material.dispose(); bursts.splice(i, 1); }
    }
  });
  if (window.__dbg) __dbg.combat = () => ({ downed: !!downedEnd, rolling: !!roll, others: [...downedOthers.keys()], bursts: bursts.length, shots: shots.length });
