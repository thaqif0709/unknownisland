  // ================= Your hands in first person, remade (flag fphands2, with firstperson) =================
  // The hands 391-first-person-hands.js draws, done again to look held rather than floating:
  // - your right hand closes into a fist round what it holds (a tool, a weapon, a torch, the rod),
  //   the handle through the fist and the head out of the top; what isn't held by a handle (a lamp,
  //   a bucket, a fish, a stone) is carried in a loosely closed hand, the way it's built;
  // - holding something, your left hand rests low in the corner; with nothing held, both rest low
  //   and loose;
  // - each job has its own swing, wound up, struck fast and eased back (keyframed poses in camera
  //   space, see SWINGS): a chop comes over your shoulder and down across, a pick straight down from
  //   overhead, a sword slash across from the right, a shovel thrust down and levered back, a torch
  //   held up ahead, an empty hand reaches out; a jolt where it bites;
  // - weight: the hands lag a little behind when you turn or look up and down and settle on a spring,
  //   lag as you jump, dip when you land, bob in step as you walk; switching what you hold drops the
  //   old thing out of view and brings the new one up.
  // (Previewed side by side with the old hands before it was built.)
  (() => {
  const on = () => WG.feature('firstperson') && WG.feature('fphands2');
  const vm = new THREE.Group(); vm.visible = false; scene.add(vm);
  // A hand built at the wrist: +y along the fingers (the forearm runs back down -y to the elbow), the
  // palm facing -z, the thumb on the -x side of the right hand (+x of the left). Each finger and the
  // thumb bend at two joints, so the hand closes into a fist.
  function arm(side, skin, cuff) {
    const skinM = soft(skin), dark = soft(new THREE.Color(skin).multiplyScalar(.62).getHex()), pad = soft(new THREE.Color(skin).lerp(new THREE.Color(0xFFF2D8), .45).getHex()), cuffM = soft(cuff);
    const root = new THREE.Group(), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
    root.add(add(new THREE.CylinderGeometry(.048, .064, .56, 12), skinM, 0, -.27, 0));
    for (let i = 0; i < 7; i++) {   // its spots
      const a = i * 1.9 + side, y = -.06 - i * .065, r = .05 + (-y) * .025;
      const s = add(new THREE.SphereGeometry(.011 + (i % 3) * .004, 6, 4), dark, Math.cos(a) * r, y, Math.sin(a) * r); s.scale.set(1, 1, .4); s.lookAt(s.position.x * 3, s.position.y, s.position.z * 3); root.add(s);
    }
    root.add(add(new THREE.CylinderGeometry(.076, .082, .09, 14), cuffM, 0, -.5, 0));   // your cloak's cuff
    const palm = add(new THREE.SphereGeometry(.062, 12, 9), skinM, 0, .035, 0); palm.scale.set(1.15, .78, .55); root.add(palm);
    const fingers = [];
    for (let k = 0; k < 4; k++) {
      const k1 = new THREE.Group(); k1.position.set((k - 1.5) * .029 * side, .075, -.004); k1.rotation.z = (k - 1.5) * -.07 * side; root.add(k1);
      k1.add(add(new THREE.CylinderGeometry(.013, .0155, .046, 7), skinM, 0, .023, 0));
      const k2 = new THREE.Group(); k2.position.y = .046; k1.add(k2);
      k2.add(add(new THREE.CylinderGeometry(.0115, .013, .034, 7), skinM, 0, .017, 0));
      const tip = add(new THREE.SphereGeometry(.0175, 8, 6), pad, 0, .038, 0); tip.scale.set(1, .85, 1); k2.add(tip);
      fingers.push({ k1, k2, len: 1 - Math.abs(k - 1.4) * .08 });
    }
    const web = add(new THREE.CircleGeometry(.05, 10, 0, Math.PI), dark, 0, .07, .004); web.scale.set(1.1, .7, 1); web.rotation.y = Math.PI; root.add(web);
    const t1 = new THREE.Group(); t1.position.set(-.052 * side, .018, -.012); t1.rotation.z = .85 * side; root.add(t1);
    t1.add(add(new THREE.CylinderGeometry(.013, .016, .04, 7), skinM, 0, .02, 0));
    const t2 = new THREE.Group(); t2.position.y = .04; t1.add(t2);
    t2.add(add(new THREE.CylinderGeometry(.0115, .013, .03, 7), skinM, 0, .015, 0)); t2.add(add(new THREE.SphereGeometry(.0165, 8, 6), pad, 0, .033, 0));
    root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    return { root, fingers, t1, t2, side };
  }
  // close a hand: 0 open and relaxed, 1 a fist with the thumb over the fingers
  function curl(H, c, t) {
    H.fingers.forEach((f, i) => { const w = Math.sin(t * 1.3 + i * .7) * .03 * (1 - c); f.k1.rotation.x = -(.25 + c * 1.35 + w) * f.len; f.k2.rotation.x = -(.3 + c * 1.45 + w); });
    H.t1.rotation.x = -(.1 + c * .75); H.t2.rotation.x = -(.15 + c * .9); H.t1.rotation.y = c * .35 * H.side;
  }

  // ---- poses in camera space: the wrist (p), the way the forearm points from elbow to wrist (f), the
  // way the thumb, and so a tool's head, points (u), and how closed the hand is (c) ----
  const P = (p, f, u, c = 1) => ({ p: new THREE.Vector3(...p), f: new THREE.Vector3(...f).normalize(), u: new THREE.Vector3(...u).normalize(), c });
  // a pose turned on the wrist-and-elbow hinge: the forearm and the haft swung together in their own
  // plane (about the palm's axis) by a radians (-: the head back over your shoulder, +: down in front),
  // the wrist at p. A swing made only of these never rolls the tool over sideways.
  // (the arm turns by only part of it, arm; the wrist does the rest, tipping the tool in the fist (w), so the elbow never swings up into view)
  const WRIST = 1;
  const hinge = (pose, a, p, arm = .35) => {
    const u = pose.u.clone().addScaledVector(pose.f, -pose.u.dot(pose.f)).normalize(), ax = new THREE.Vector3().crossVectors(u, pose.f).normalize();
    const o = P(p, pose.f.clone().applyAxisAngle(ax, a * arm).toArray(), u.applyAxisAngle(ax, a * arm).toArray(), pose.c);
    o.w = a * (1 - arm); return o;   // (the rest of the turn in the wrist: the tool tipped in the fist, w)
  };
  // a spear or a shovel, given the way it points (r): the fist turned so its grip runs along r (the thumb
  // that way), and the forearm squared to it, as a wrist bends to hold a rod out ahead. (f should be
  // well off r: what's left of it, square to r, is where the forearm points.)
  const PR = (p, f, r) => { const o = P(p, f, r), R = o.u; o.f.addScaledVector(R, -o.f.dot(R)).normalize(); return o; };
  const REST = {
    empty: P([.3, -.32, -.56], [-.22, .6, -1], [-.25, 1, .1], .42),
    fist: P([.3, -.29, -.6], [-.3, .5, -1], [-.3, 1, -.28]),
    torch: P([.28, -.27, -.6], [-.28, .55, -1], [-.12, 1, -.18]),
    sword: P([.29, -.28, -.6], [-.3, .5, -1], [-.25, 1, -.45]),
    carry: P([.25, -.2, -.6], [-.25, .6, -1], [-.5, .85, .1], .7),
    rod: P([.29, -.28, -.6], [-.3, .5, -1], [-.25, 1, -.45]),              // held as a sword is
  };
  REST.rodOut = hinge(REST.rod, 1.3, [.27, -.24, -.64], .15);                   // (a line out: tipped forward, out over the water)
  // gliding: both hands up, fists round the leaf's vine lines (386 runs the lines down into them)
  const GLIDE_R = P([.27, -.06, -.5], [-.35, .35, -1], [0, 1, 0]), GLIDE_L = P([-.27, -.06, -.5], [.35, .35, -1], [0, 1, 0]);
  // swimming (388): a breaststroke seen from inside it, both hands in step with the frog's own stroke
  // (UI.swim.cycle): reach out ahead together, sweep out wide palms turned out, pull in under your chin,
  // slide forward again; still, the hands scull low out to the sides
  const SWIM_KEYS = [
    [0, P([.11, -.07, -.7], [.05, .4, -1], [-1, -.2, 0], .12)],
    [.3, P([.42, -.08, -.6], [.6, .45, -.7], [-.3, -1, 0], .15)],
    [.55, P([.2, -.2, -.6], [-.15, .85, -.55], [-1, -.3, .2], .3)],
    [1, P([.11, -.07, -.7], [.05, .4, -1], [-1, -.2, 0], .12)],
  ];
  const mirror = pose => P([-pose.p.x, pose.p.y, pose.p.z], [-pose.f.x, pose.f.y, pose.f.z], [-pose.u.x, pose.u.y, pose.u.z], pose.c);
  const SWIM_KEYS_L = SWIM_KEYS.map(([u, pose]) => [u, mirror(pose)]);
  const swimPos = new THREE.Vector3(), swimQ = new THREE.Quaternion(), swimQ2 = new THREE.Quaternion();
  function swimHand(keys, side, u, outP, outQ) {   // the stroke's pose at u (0..1), eased between its keys
    let i = 0; while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
    const [u0, a] = keys[i], [u1, b] = keys[i + 1], k = E.inOutSine(clamp((u - u0) / (u1 - u0), 0, 1));
    outP.copy(a.p).lerp(b.p, k);
    quatOf(a, side, outQ); quatOf(b, side, swimQ2); outQ.slerp(swimQ2, k);
    return a.c + (b.c - a.c) * k;
  }
  // A heavy blow: wound up while you hold attack (the fist drawn back up over your shoulder,
  // trembling once it's ready: UI.heavyCharge, 392-combat.js), then brought down overhead hard.
  const HEAVY_WIND = hinge(REST.fist, -.7, [.33, -.12, -.56], .6);
  // ...and with a sword or the club (flag swords2): the blade raised high over your right shoulder,
  // its tip back and up, then brought straight down the middle of your view (the spear thrusts)
  const HEAVY_BLADE_WIND = P([.22, -.02, -.55], [-.1, .4, -1], [-.4, 1, .25]);
  const bladeHeavy = key => !!(UI.swords && UI.swords.on(key)) && key !== 'spear';
  // Read the Tide (flag combat2, 392-combat2.js): the guard, both forearms up in front of you with the
  // fists closed (a held weapon comes up across them); a parry snaps them out and forward; a broken
  // guard throws them up and out of the way; the lantern burst flings both open hands up overhead.
  const GUARD_R = P([.12, -.05, -.52], [-.22, 1, .12], [-.9, 0, .45], .92), GUARD_L = mirror(GUARD_R);
  const PARRY_R = P([.2, -.08, -.68], [.15, .45, -1], [-.8, .3, -.2], .2), PARRY_L = mirror(PARRY_R);
  const BREAK_R = P([.52, .16, -.34], [.65, 1, .3], [-.5, .3, .8], .3), BREAK_L = mirror(BREAK_R);
  const LANTERN_R = P([.2, .14, -.5], [.15, 1, -.3], [-1, 0, .2], .08), LANTERN_L = mirror(LANTERN_R);
  // the weapon guard (flag weaponguard, a sword, the spear or the club): the fist out in front, the
  // blade laid across your view, edge up to the blow, the other hand braced flat behind it
  const WG_FP = { r: [[.2, -.1, -.5], [-.3, 1, 0], [-1, 0, -.3], .95], l: [[-.16, -.08, -.5], [.25, 1, -.2], [-.2, 0, 1], .3],   // (tuned by eye: UI.fpGuard)
    // the parry with it: the blade snapped from flat across to tipped up and out, knocking the blow
    // aside, the other hand pulled back out of the way
    pr: [[.18, -.12, -.55], [-.3, 1, 0], [-.7, .6, -.35], .95], pl: [[-.3, -.2, -.42], [.3, 1, .1], [.2, 0, 1], .3] };
  let WGUARD_R = null, WGUARD_L = null, WPARRY_R = null, WPARRY_L = null, wgBuilt = '';
  const wgPoses = () => { const k = JSON.stringify(WG_FP); if (k !== wgBuilt) { wgBuilt = k; WGUARD_R = P(...WG_FP.r); WGUARD_L = P(...WG_FP.l); WPARRY_R = P(...WG_FP.pr); WPARRY_L = P(...WG_FP.pl); } };
  UI.fpGuard = WG_FP;
  const ROLL_R = P([.14, -.14, -.5], [-.4, 1, .2], [-1, -.25, .15], .95), ROLL_L = P([-.12, -.13, -.48], [.3, 1, .1], [.2, 0, 1], .5);   // (rolling with a weapon: tucked in low)
  UI.fpRoll = { R: ROLL_R, L: ROLL_L };
  const c2Q = new THREE.Quaternion(), c2P = new THREE.Vector3();
  const LEFT_EMPTY = P([-.3, -.32, -.56], [.22, .6, -1], [.25, 1, .1], .42), LEFT_LOW = P([-.31, -.43, -.56], [.35, .7, -1], [.75, .6, .15], .5);
  const E = { lin: x => x, inQuad: x => x * x, outQuad: x => 1 - (1 - x) * (1 - x), inCubic: x => x * x * x, inOutSine: x => -(Math.cos(Math.PI * x) - 1) / 2,
    outBack: x => { const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); } };
  // swings: keys [time 0..1, pose (null: back at rest), easing into it, 1 where it bites]
  const SWINGS = {
    // (the strikes keep the forearm pointing on into the view, so it doesn't sweep across it, and the
    // head out ahead of the fist where you can see it bite)
    chop: { dur: .46, keys: [[.3, P([.4, -.1, -.52], [.3, .6, -.75], [.45, .85, .25]), 'outQuad'], [.43, P([.24, -.17, -.66], [-.05, .45, -1], [-.3, .7, -.65]), 'inQuad'], [.52, P([.06, -.2, -.78], [-.25, .3, -1], [-.85, .05, -.5]), 'lin', 1], [.62, P([.03, -.22, -.78], [-.28, .28, -1], [-.85, -.05, -.45]), 'lin'], [.8, P([.28, -.2, -.64], [-.3, .55, -.8], [-.2, .8, -.55]), 'inOutSine'], [1, null, 'inOutSine']] },   // (back up the front)
    // like hammering a nail: up over your shoulder, down onto the stone in front, and back up the same way
    heavyblade: { dur: .6, keys: [[.12, HEAVY_BLADE_WIND, 'lin'], [.32, P([.06, -.2, -.62], [-.2, .5, -1], [-.05, -.4, -1]), 'inCubic', 1], [.48, P([.06, -.22, -.62], [-.2, .45, -1], [-.05, -.45, -1]), 'lin'], [1, null, 'inOutSine']] },
    heavy: { dur: .55, keys: [[.1, HEAVY_WIND, 'lin'], [.3, hinge(REST.fist, 2.35, [.16, -.27, -.72], .1), 'inCubic', 1], [.46, hinge(REST.fist, 2.4, [.16, -.28, -.72], .1), 'lin'], [1, null, 'inOutSine']] },
    mine: { dur: .6, keys: [[.36, hinge(REST.fist, -.75, [.3, -.06, -.55], .7), 'outQuad'], [.54, hinge(REST.fist, 2.2, [.2, -.25, -.7], .1), 'inQuad', 1], [.64, hinge(REST.fist, 2.25, [.2, -.26, -.7], .1), 'lin'], [1, null, 'inOutSine']] },
    slash: { dur: .5, keys: [[.3, P([.4, -.1, -.55], [.3, .6, -.8], [.45, .9, 0]), 'outQuad'], [.43, P([.12, -.16, -.7], [-.1, .4, -1], [-.1, .75, -.6]), 'inQuad'], [.55, P([-.22, -.26, -.66], [-.55, .3, -.9], [-.85, .3, -.4]), 'lin', 1], [.66, P([-.26, -.28, -.64], [-.6, .25, -.9], [-.85, .22, -.4]), 'lin'], [1, null, 'inOutSine']] },
    dig: { dur: .66, keys: [[.28, P([.26, -.12, -.6], [-.2, .6, -1], [-.05, 1, .05]), 'outQuad'], [.42, PR([.2, -.16, -.68], [-.85, .4, -.35], [-.1, .2, -1]), 'inQuad'], [.55, PR([.15, -.21, -.74], [-.85, .4, -.35], [-.15, -.5, -.85]), 'lin', 1], [.68, PR([.16, -.21, -.73], [-.85, .4, -.35], [-.15, -.45, -.88]), 'lin'], [.85, PR([.24, -.22, -.63], [-.8, .45, -.4], [-.1, .75, -.65]), 'inOutSine'], [1, null, 'inOutSine']] },   // (the blade forward and down into the ground, and back up the front)
    // a spear is thrust: drawn back, then straight out ahead
    thrust: { dur: .5, keys: [[.3, PR([.33, -.2, -.45], [-.85, .45, -.2], [-.05, .12, -1]), 'outQuad'], [.48, PR([.14, -.18, -.8], [-.85, .45, -.2], [-.06, .05, -1]), 'inCubic', 1], [.62, PR([.15, -.19, -.78], [-.85, .45, -.2], [-.06, .04, -1]), 'lin'], [1, null, 'inOutSine']] },
    // a sling: whirled up beside your head, then thrown overarm
    throw: { dur: .55, keys: [[.35, P([.36, .02, -.42], [.15, .9, -.35], [.3, .4, .85]), 'outQuad'], [.55, P([.12, -.14, -.78], [-.2, .35, -1], [-.1, .9, .2]), 'inCubic', 1], [1, null, 'inOutSine']] },
    // a bow: brought up ahead of you, upright, held, and lowered
    draw: { dur: .6, keys: [[.3, P([.1, -.12, -.66], [-.25, .35, -1], [0, 1, .05]), 'inOutSine'], [.75, P([.1, -.13, -.66], [-.25, .35, -1], [0, 1, .05]), 'lin', 1], [1, null, 'inOutSine']] },
    raise: { dur: .55, keys: [[.45, P([.17, -.16, -.74], [-.15, .7, -1], [-.08, 1, -.42]), 'inOutSine'], [1, null, 'inOutSine']] },
    // the rod back over your shoulder, then flicked out ahead (and held there while the line's out)
    cast: { dur: .6, keys: [[.35, hinge(REST.rod, -.6, [.31, -.1, -.54], .7), 'outQuad'], [.55, hinge(REST.rod, 1.4, [.26, -.24, -.66], .15), 'inCubic'], [1, null, 'inOutSine']] },
    reach: { dur: .45, keys: [[.3, P([.33, -.36, -.52], [-.22, .55, -1], [-.25, 1, .1], .85), 'outQuad'], [.55, P([.1, -.2, -.82], [-.12, .3, -1], [-.6, .7, .2], .12), 'inCubic'], [1, null, 'inOutSine']] },
  };
  const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _u = new THREE.Vector3();
  function quatOf(pose, side, q) {
    _y.copy(pose.f); _u.copy(pose.u).addScaledVector(_y, -pose.u.dot(_y)).normalize();
    _x.copy(_u).multiplyScalar(side > 0 ? -1 : 1); _z.crossVectors(_x, _y);
    return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  }
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function sample(sw, u, rest, out) {
    let prev = [0, rest], i = 0;
    while (i < sw.keys.length && u > sw.keys[i][0]) { prev = [sw.keys[i][0], sw.keys[i][1] || rest]; i++; }
    const k = sw.keys[Math.min(i, sw.keys.length - 1)], to = k[1] || rest, span = Math.max(1e-4, k[0] - prev[0]);
    const e = E[k[2]](clamp((u - prev[0]) / span, 0, 1));
    out.p.copy(prev[1].p).lerp(to.p, e);
    quatOf(prev[1], 1, qa); quatOf(to, 1, qb); out.q.copy(qa).slerp(qb, e);
    out.c = prev[1].c + (to.c - prev[1].c) * e;
    out.w = (prev[1].w || 0) + ((to.w || 0) - (prev[1].w || 0)) * e;
    out.bite = !!k[3] && e > .85;
    return out;
  }
  const spring = (k, z) => ({ x: 0, v: 0, k, d: 2 * Math.sqrt(k) * z, step(dt, target) { this.v += (-(this.x - target) * this.k - this.v * this.d) * dt; this.x += this.v * dt; return this.x; }, reset() { this.x = this.v = 0; } });
  const lagX = spring(110, .62), lagY = spring(110, .62), lift = spring(70, .5);

  // ---- what's in the right hand ----
  const FIST_KEYS = new Set(['torch', 'rod']);
  const fistHeld = key => { const i = WG.itemInfo(key) || {}; return FIST_KEYS.has(key) || i.kind === 'tool' || i.kind === 'weapon'; };
  let arms = null, built = '', grip = null, held = null, heldModelRoot = null, heldKey = null, style = 'empty';
  function build() {
    if (arms) { vm.remove(arms.R.root, arms.L.root); held = heldModelRoot = null; }
    const L = hero.look || {}, skin = L.skin ?? 0x7DBB3C, cloak = L.cloak ?? (RULES.LOOKS && RULES.LOOKS.CLOAK ? RULES.LOOKS.CLOAK[0][0] : 0x8A6A52);
    arms = { R: arm(1, skin, cloak), L: arm(-1, skin, cloak) };
    vm.add(arms.R.root, arms.L.root);
    grip = new THREE.Group(); grip.position.set(0, .05, -.03); arms.R.root.add(grip);
    heldKey = undefined;
  }
  const _box = new THREE.Box3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion();
  // the point of a model furthest from where it's held (its origin): which way its head points
  function farthest(g) {
    let best = 0; const dir = new THREE.Vector3(0, -1, 0);
    g.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
    g.traverse(o => {
      if (!o.isMesh || !o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox;
      for (let i = 0; i < 8; i++) {
        _v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        const d = _v.length(); if (d > best) { best = d; dir.copy(_v).normalize(); }
      }
    });
    return { d: best, dir };
  }
  function setHeld(key) {
    if (held) { held.parent.remove(held); held = heldModelRoot = null; }
    heldKey = key; style = 'empty';
    if (!key) return;
    const g = heldModel(key); g.traverse(o => { if (o.isMesh) o.castShadow = false; });
    heldModelRoot = g;
    const o = new THREE.Group(), inner = new THREE.Group(); inner.add(g); o.add(inner);
    if (fistHeld(key)) {
      // the head down -y, as the tools and weapons are built; a torch is built pointing out ahead: turned to match
      const far = farthest(g);
      if (far.dir.y > -.6) inner.quaternion.setFromUnitVectors(far.dir, _v.set(0, -1, 0));
      const i = WG.itemInfo(key) || {};
      g.rotation.y = i.tool === 'pick' || i.kind === 'weapon' ? Math.PI / 2 : 0;   // (the pick's points, a blade's edge, the way it swings)
      g.scale.multiplyScalar(.72);
      o.rotation.z = -Math.PI / 2; o.userData.z0 = o.rotation.z;   // the head out of the thumb side of the fist
      o.position.x = key === 'torch' ? .03 : .06;   // (a little of the handle shows under the fist)
      style = key === 'torch' ? 'torch' : key === 'rod' ? 'rod' : i.kind === 'weapon' ? 'sword' : 'fist';
      grip.add(o);
    } else {
      // carried as it's built (a lamp or a bucket hangs from the hand, a stone sits in it): kept upright in view
      g.scale.multiplyScalar(.8);
      style = 'carry';
      vm.add(o);
    }
    held = o;
  }
  // the swing: what's in your hand decides it (an axe chops, a pickaxe picks, a shovel digs, the rod
  // casts, a sword slashes, a torch is held up, an empty hand reaches), whatever started it (a click
  // to attack, a cast, E on a tree); other weapons swing as an axe does
  const swingFor = kind => {
    if (!heldKey) return 'reach';
    const i = WG.itemInfo(heldKey) || {};
    if (i.tool === 'axe') return 'chop';
    if (i.tool === 'pick') return 'mine';
    if (i.tool === 'shovel') return 'dig';
    if (i.tool === 'rod') return 'cast';
    if (heldKey === 'spear') return 'thrust';
    if (heldKey === 'sling') return 'throw';
    if (heldKey === 'bow') return 'draw';
    if (style === 'sword') return kind === 'sword' || (UI.swords && UI.swords.held(heldKey)) ? 'slash' : 'chop';
    if (style === 'torch') return 'raise';
    return style === 'fist' ? 'chop' : 'reach';
  };

  UI.fpSwingFor = () => swingFor();
  let dbg = null, eatK = 0;
  const MOUTH = P([.12, -.32, -.55], [-.45, .6, -.65], [-.6, .5, .4], .7);   // the hand up under your chin   // (for tests and checking poses: UI.fpHandsDbg({ held, swing, u }) holds a pose still)
  UI.fpHandsDbg = o => { dbg = o || null; if (dbg && dbg.held !== undefined) equipPhase = 0; };
  let swimK = 0, glideK = 0, swing = null, swingU = 0, lastSwingT = 0, equipK = 1, equipPhase = 0, nextKey = null, shakeT = 0, walkK = 0, wasAir = false, prevYaw = null, prevPitch = 0;
  const cur = { p: new THREE.Vector3(), q: new THREE.Quaternion(), c: 1 }, tmpQ = new THREE.Quaternion(), extra = new THREE.Quaternion(), _e = new THREE.Euler(), off = new THREE.Vector3();
  // The opening cinematic (361) poses your hands itself, through your eyes: UI.fpHandsCut(right, left),
  // each [wrist, forearm way, thumb way, closed] in camera space, every frame it wants them; null, none
  let cutPose = null;
  const cutView = new THREE.PerspectiveCamera(), UP = new THREE.Vector3(0, 1, 0);
  UI.fpHandsCut = (r, l) => { cutPose = r && l ? [r, l] : null; };
  function cutFrame(t) {
    const key0 = hero.look ? JSON.stringify(hero.look) : '';
    if (!arms || built !== key0) { built = key0; build(); }
    cutView.position.copy(cutCam); cutView.up.copy(UP); cutView.lookAt(cutLook); if (Cut.roll) cutView.rotateZ(Cut.roll);
    vm.position.copy(cutView.position); vm.quaternion.copy(cutView.quaternion);
    if (held) held.visible = false;
    [[arms.R, cutPose[0], 1], [arms.L, cutPose[1], -1]].forEach(([H, a, s]) => {
      const pose = P(a[0], a[1], a[2], a[3]);
      H.root.position.copy(pose.p); quatOf(pose, s, H.root.quaternion); curl(H, pose.c, t);
    });
  }
  UI.onFrame(dt => {
    if (Cut.on && cutPose && hero) { vm.visible = true; cutFrame(performance.now() / 1000); cutPose = null; return; }
    cutPose = null;
    const show = on() && firstPerson && state === 'play' && !!hero && !Cut.on;
    vm.visible = show;
    if (!show) { prevYaw = null; return; }
    if (held) held.visible = true;
    const key0 = hero.look ? JSON.stringify(hero.look) : '';
    if (!arms || built !== key0) { built = key0; build(); }
    const want = dbg && dbg.held !== undefined ? dbg.held : hero.heldKey || null;   // (what you hold, never a stand-in for a swing: 120's setSwingTool)
    if (heldKey === undefined) { setHeld(want); equipK = 1; equipPhase = 0; }
    else if (want !== heldKey && equipPhase !== 1 && (equipPhase === 0 || nextKey !== want)) { nextKey = want; equipPhase = 1; }
    // switching: down out of view, swap, back up
    if (equipPhase === 1) { equipK = Math.max(0, equipK - dt / .16); if (equipK === 0) { setHeld(nextKey); equipPhase = 2; swing = null; } }
    else if (equipPhase === 2) { equipK = Math.min(1, equipK + dt / .3); if (equipK === 1) equipPhase = 0; }
    const eK = equipPhase === 2 ? E.outBack(equipK) : E.inCubic(equipK);
    vm.position.copy(camera.position); vm.quaternion.copy(camera.quaternion);
    const t = performance.now() / 1000;
    // a new swing (startSwing, 120-castaways.js)
    if (hero.swingT > lastSwingT + .01) { swing = SWINGS[hero.swingHeavy && !['cast', 'throw', 'draw', 'thrust'].includes(swingFor(hero.swingKind)) ? (bladeHeavy(heldKey) ? 'heavyblade' : 'heavy') : swingFor(hero.swingKind)]; swingU = 0; hero.swingHeavy = false; }
    lastSwingT = hero.swingT || 0;
    if (swing) { swingU += dt / swing.dur; if (swingU >= 1) swing = null; }
    if (dbg && dbg.swing) { swing = SWINGS[dbg.swing]; swingU = dbg.u; }
    // weight: lag behind the look, jump and land
    const yv = prevYaw == null ? 0 : (((yaw - prevYaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) / Math.max(dt, 1e-3), pv = prevYaw == null ? 0 : (pitch - prevPitch) / Math.max(dt, 1e-3);
    prevYaw = yaw; prevPitch = pitch;
    const lx = lagX.step(dt, clamp(yv * .022, -.07, .07)), ly = lagY.step(dt, clamp(-pv * .018, -.06, .06));   // (turning left they drift right; looking up, down)
    if (hop.air && !wasAir && hop.v > 0) lift.v -= 1.1;   // took off: the hands lag behind...
    if (!hop.air && wasAir) lift.v -= 1.6;                 // ...and dip as you land
    wasAir = hop.air;
    const lf = lift.step(dt, 0);
    const charge = hop.charge >= 0 ? Math.min(1, hop.charge / CHARGE_FULL) : 0, gl = glide ? 1 : 0;
    const moving = hero.walk !== undefined && Math.abs(hero.walk - (vm.userData.lastWalk ?? hero.walk)) > .001; vm.userData.lastWalk = hero.walk;
    walkK += ((moving ? 1 : 0) - walkK) * Math.min(1, dt * 5);
    const rest = style === 'rod' && UI.fishingLine && UI.fishingLine() ? REST.rodOut : REST[style];
    if (swing) { sample(swing, swingU, rest, cur); if (cur.bite) shakeT = .09; }
    else { cur.p.copy(rest.p); quatOf(rest, 1, cur.q); cur.c = rest.c; cur.w = rest.w || 0; }
    // eating or drinking (hold E: 255): what's in your hand comes up to your mouth, with a bite now and then
    const eatT = dbg && dbg.eat != null ? dbg.eat : style === 'carry' && UI.eating ? UI.eating() : -1;
    eatK += ((eatT >= 0 ? 1 : 0) - eatK) * Math.min(1, dt * 7);
    if (eatK > .001) {
      const k = E.inOutSine(eatK), bite = eatT >= 0 ? Math.max(0, Math.sin(eatT * 7)) ** 3 : 0;
      cur.p.lerp(off.set(.12, -.32 + bite * .03, -.55 + bite * .05), k); cur.q.slerp(quatOf(MOUTH, 1, tmpQ), k);
    }
    shakeT = Math.max(0, shakeT - dt);
    const w = hero.walk || 0, breathe = Math.sin(t * 1.7) * .004, bobX = Math.sin(w) * .016 * walkK, bobY = (Math.abs(Math.cos(w)) - .6) * -.02 * walkK;
    const sh = shakeT > 0 ? (Math.random() - .5) * .012 : 0, crouch = -charge * .04;
    glideK += ((gl ? 1 : 0) - glideK) * Math.min(1, dt * 6);
    // the right hand
    const R = arms.R, Lh = arms.L;
    R.root.position.copy(cur.p).add(off.set(bobX + lx + sh, bobY + breathe - ly + lf * .6 + crouch - (1 - eK) * .5, sh * .5));
    extra.setFromEuler(_e.set(-ly * 2.2 - (1 - eK) * .9 + lf * .5, -lx * 2.5, Math.sin(w) * .05 * walkK - lx * 1.2, 'YXZ'));
    R.root.quaternion.copy(extra).multiply(cur.q);
    curl(R, style === 'empty' ? cur.c : style === 'carry' ? .7 : Math.max(cur.c, .92), t);
    // the left: low and loose beside a full right hand, otherwise resting in the corner (up for a glide)
    const lp = heldKey ? LEFT_LOW : LEFT_EMPTY;
    Lh.root.position.copy(lp.p).add(off.set(-bobX * .8 + lx, -bobY * 1.1 + breathe * .8 - ly + lf * .75 + crouch + (heldKey ? Math.sin(w + Math.PI) * .012 * walkK : 0), 0));
    quatOf(lp, -1, tmpQ); extra.setFromEuler(_e.set(-ly * 2 + lf * .5, -lx * 2.5, -Math.sin(w) * .05 * walkK, 'YXZ'));
    Lh.root.quaternion.copy(extra).multiply(tmpQ);
    curl(Lh, lp.c, t + 1.3);
    // gliding: both up to the leaf's lines, gripping them (what was in your hand put away for it)
    if (glideK > .001) {
      const k = E.inOutSine(glideK);
      for (const [H, G, s] of [[R, GLIDE_R, 1], [Lh, GLIDE_L, -1]]) {
        H.root.position.lerp(off.copy(G.p).add(_x.set(lx, -ly + Math.sin(t * 1.6 + s) * .006, 0)), k);
        H.root.quaternion.slerp(quatOf(G, s, tmpQ), k);
        curl(H, 1, t);
      }
    }
    // swimming (388): both hands stroke, what was in your hand put away for it
    swimK += ((UI.swim && UI.swim.state.on ? 1 : 0) - swimK) * Math.min(1, dt * 6);
    if (swimK > .001) {
      const k = E.inOutSine(swimK), dive = UI.swim.pose() === 'dive';
      const u = UI.swim.cycle(t, moving, dive);
      for (const [H, keys, s] of [[R, SWIM_KEYS, 1], [Lh, SWIM_KEYS_L, -1]]) {
        let c;
        if (moving || dive) c = swimHand(keys, s, u, swimPos, swimQ);
        else {   // treading water: sculling low out to the sides
          const sc = Math.sin(t * 3.2);
          const tread = P([s * (.3 + sc * .05), -.14, -.55], [s * (.4 + sc * .3), .6, -1], [-s, -.4, 0], .2);
          swimPos.copy(tread.p); quatOf(tread, s, swimQ); c = tread.c;
        }
        H.root.position.lerp(off.copy(swimPos).add(_x.set(lx, -ly, 0)), k);
        H.root.quaternion.slerp(swimQ, k);
        curl(H, c, t);
      }
    }
    // a heavy blow wound up: the fist drawn back over the shoulder, trembling when it's ready
    const hc = UI.heavyCharge && !swing ? UI.heavyCharge() : 0;
    if (hc > 0) {
      const k = E.inOutSine(hc), tr = hc >= 1 ? Math.sin(t * 36) * .008 : 0, W = bladeHeavy(heldKey) ? HEAVY_BLADE_WIND : HEAVY_WIND;
      R.root.position.lerp(c2P.copy(W.p).add(_x.set(lx + tr, -ly + tr, 0)), k);
      R.root.quaternion.slerp(quatOf(W, 1, c2Q), k);
      if (held && held.userData.z0 != null) held.rotation.z = held.userData.z0 - (W.w || 0) * WRIST * k;
    }
    // rolling with a weapon (392-combat.js, UI.rollK 0..1..0): both hands pulled in low, the blade
    // tucked flat across under the view so it doesn't swing about, the view dipping with the tumble
    const rk = UI.rollK && heldKey && (WG.ITEM_INFO[heldKey] || {}).kind === 'weapon' ? UI.rollK() : 0;
    if (rk > .002) {
      const k = E.inOutSine(rk);
      for (const [H, s, pose] of [[R, 1, ROLL_R], [Lh, -1, ROLL_L]]) {
        H.root.position.lerp(c2P.copy(pose.p).add(_x.set(lx, -ly - .06 * k, 0)), k);
        H.root.quaternion.slerp(quatOf(pose, s, c2Q), k);
      }
    }
    // Read the Tide (392-combat2.js): the guard, a parry, a broken guard, the lantern burst
    const cp = UI.c2Pose && WG.feature('combat2') ? UI.c2Pose() : null;
    if (cp && swimK < .3 && glideK < .3) {
      const bumpT = (s, a, b) => s < 0 ? 0 : s < a ? E.inOutSine(s / a) : s < b ? 1 - E.inOutSine((s - a) / (b - a)) : 0;
      const pk = bumpT(cp.parry, .07, .32), bk = bumpT(cp.break, .1, .65), lk = bumpT(cp.lantern, .14, .8), gk = cp.guard;
      const wguard = WG.feature('weaponguard') && UI.swords && UI.swords.on(heldKey);
      if (wguard) wgPoses();
      for (const [H, s, G, Pa, B, L] of [[R, 1, wguard ? WGUARD_R : GUARD_R, wguard ? WPARRY_R : PARRY_R, BREAK_R, LANTERN_R], [Lh, -1, wguard ? WGUARD_L : GUARD_L, wguard ? WPARRY_L : PARRY_L, BREAK_L, LANTERN_L]]) {
        let c = null;
        const blend = (pose, k) => { if (k < .002) return; H.root.position.lerp(c2P.copy(pose.p).add(_x.set(lx, -ly, 0)), k); H.root.quaternion.slerp(quatOf(pose, s, c2Q), k); c = c == null ? pose.c : c + (pose.c - c) * k; };
        blend(G, E.inOutSine(gk));
        blend(Pa, pk);
        blend(B, bk);
        blend(L, lk);
        if (c != null) curl(H, Math.max(0, Math.min(1, c)), t);
      }
    }
    if (held) held.visible = glideK < .3 && swimK < .3;
    if (held && held.userData.z0 != null) held.rotation.z = held.userData.z0 - (cur.w || 0) * WRIST;   // the wrist's share of a hinge
    if (glideK > .6 && UI.leafGlider && UI.leafGlider.handsAt) {
      vm.updateMatrixWorld(true);
      UI.leafGlider.handsAt(hero, [R, Lh].map(H => H.root.localToWorld(new THREE.Vector3(0, .05, -.03))));
    }
    // a carried thing: at the right palm, upright in view
    if (held && style === 'carry') {
      R.root.updateMatrix(); held.position.set(0, .06, -.07).applyMatrix4(R.root.matrix);
      held.quaternion.setFromEuler(_e.set(0, -.3, 0));
      if (eatK > .001) held.position.lerp(off.set(.05, -.2, -.5).addScaledVector(R.root.position, 0), E.inOutSine(eatK)).add(_x.set(0, (R.root.position.y + .32) * .6, (R.root.position.z + .55) * .6).multiplyScalar(E.inOutSine(eatK)));   // (eating: held up just in front of your mouth, over the hand, bobbing with the bites)
      if (eatK > .001 && heldKey && heldKey.startsWith('bucket:')) { held.rotateX(.75 * E.inOutSine(eatK)); held.position.y += .07 * E.inOutSine(eatK); R.root.position.y -= .16 * E.inOutSine(eatK); }   // (a bucket tipped to drink from, the hand under it)
    }
  });
  // the torchlight follows the flame in this hand (391's fpFlame, 135 and 138), and the tests ask about it
  const old = { flame: UI.fpFlame, hands: UI.fpHands };
  const flame = () => vm.visible && heldModelRoot ? heldModelRoot.userData.flame || null : null;
  UI.fpFlame = () => on() ? flame() : old.flame();
  // the tip of the rod in your hand, in the world (393 runs the line, or the hanging bobber, from it)
  UI.fpRodTip = v => {
    if (!on() || !vm.visible || heldKey !== 'rod' || !heldModelRoot || !(held && held.visible)) return false;
    heldModelRoot.updateWorldMatrix(true, false);
    v.copy(heldModelRoot.userData.tip || _v.set(0, .42, 1.12)).applyMatrix4(heldModelRoot.matrixWorld);
    return true;
  };
  UI.fpHands = () => on() ? { shown: vm.visible, held: heldKey || null, parts: arms ? arms.R.root.children.length : 0, lit: !!flame(), style } : old.hands();
  })();
