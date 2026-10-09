  // ================= The frog with limbs (flag frog2) =================
  // The castaway as in the "Frog Castaway Study": a wide frog head (a short snout, a mouth from
  // cheek to cheek, a sideways pupil under a heavy lid that blinks, a throat that puffs), a bare
  // spotted body under a short ragged poncho with the hood, a short wrap and a satchel on the
  // belt, and frog arms and legs: hands with four padded fingers, legs that bend at the hip, knee
  // and ankle, crouched a little, knees and toes turned out.
  // It has the same joints as the robed frog (makeCastaway, 120), so every pose there (walking,
  // swings, swords, sitting, sleeping, climbing, gliding, jumps) drives it unchanged:
  //   legL/legR: the hip; .userData.knee: the knee        armL/armR: the shoulder
  //   av.hand: where held things go (the old arm's own frame, carried by the elbow)
  // and its own detail is laid over those poses afterwards (limbsPose: the crouch, which eases
  // off to sit or lie down; feet kept flat; the swinging leg's knee lift and pointed toes; the
  // chest turning against the stride; elbows that bend unless a tool is swung; breathing;
  // blinking; the satchel and poncho trailing).
  (() => {
  const CROUCH = { HIP: -.68, KNEE: 1.36, TURN_OUT: .28, REST: .62 },   // REST: how deep it crouches standing still (walking a little deeper, running deeper still)
    ELBOW = -.32, LID_OPEN = -.95, ARM = .22;
  const skinM = soft(0xffffff, { vertexColors: true }), webM2 = soft(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
  const leatherM = softShared(0x8A5A3A), flapM = softShared(0x734A30), woodM = softShared(0xA57A55), ropeM2 = softShared(0xC9A86A);
  const pupilM = new THREE.MeshBasicMaterial({ color: 0x241A17 }), shineM2 = new THREE.MeshBasicMaterial({ color: 0xFFF8EA }), inkM = new THREE.MeshBasicMaterial({ color: 0x2B211F });
  const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c);
  const cylG = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const put = (parent, m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); parent.add(m); return m; };
  function paint(g, fn) {
    const p = g.attributes.position, out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i)); out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(out, 3)); return g;
  }
  // move every mesh under these groups (but those kept) straight into `target`, keeping where it is
  function flattenInto(target, groups, keep) {
    const inv = new THREE.Matrix4().copy(target.matrixWorld).invert(), rel = new THREE.Matrix4();
    for (const g of groups) {
      const ms = []; g.traverse(m => { if (m.isMesh && !keep.has(m)) ms.push(m); });
      for (const m of ms) {
        rel.multiplyMatrices(inv, m.matrixWorld);
        const n = new THREE.Mesh(m.geometry.clone().applyMatrix4(rel), m.material); n.visible = m.visible;
        m.parent.remove(m); m.geometry.dispose(); target.add(n);
      }
    }
  }
  // the head: a sphere (r .3) pushed into a frog's: wide and flat, a broader jaw, a short snout
  function headF(x, y, z) {
    const ny = y / .3, nz = z / .3;
    let X = x * 1.32, Y = y * .74, Z = z * 1.08;
    if (ny < 0) X *= 1 + (-ny) * .1;
    if (ny > 0) Y *= .9;
    Z += Math.max(0, nz) ** 2 * .045 * (1 - Math.abs(ny));
    return V(X, Y, Z);
  }
  const onHead = (a, e, out = 1) => headF(.3 * Math.sin(a) * Math.cos(e), .3 * Math.sin(e), .3 * Math.cos(a) * Math.cos(e)).multiplyScalar(out);
  const rs = mulberry32(77), SPOTS = [];
  for (let i = 0; i < 9; i++) SPOTS.push({ d: V(rs() * 2 - 1, .35 + rs() * .65, rs() * 1.4 - .9).normalize(), r: .16 + rs() * .12 });
  const hoodGeo = (r, o = 1.45) => new THREE.SphereGeometry(r, 22, 16, Math.PI / 2 + o, Math.PI * 2 - o * 2, 0, Math.PI * .86);
  // a flared, torn cloth ring: the poncho (lathe profile) and the wrap
  function tornLathe(prof, seg, below, seed, deep) {
    const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg), p = g.attributes.position, r = mulberry32(seed), tear = [];
    for (let j = 0; j <= seg; j++) tear.push(j === seg ? tear[0] : (r() < .25 ? deep * (.5 + r() * .6) : r() * deep * .25));
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > below) continue; const a = Math.atan2(p.getX(i), p.getZ(i)), c = Math.round(((a / (Math.PI * 2)) + 1) % 1 * seg) % seg; p.setY(i, y + tear[c]); }
    g.computeVertexNormals(); return g;
  }
  // patches on the poncho: [angle round from the front, height in the chest, radius]
  const PATCH_SPOTS2 = [[.55, .3, .43], [-.35, .38, .405], [2.6, .32, .425]].map(([a, y, r]) => [Math.sin(a) * r, y, Math.cos(a) * r, a]);

  function make(look) {
    const L = typeof look === 'number' ? { cloak: look } : (look || {}), cloak = L.cloak ?? CLOAKS[0];
    const skin = C(L.skin ?? SKIN0), dark = skin.clone().multiplyScalar(.6), pale = skin.clone().lerp(C(0xF4F1CF), .62), pad = skin.clone().lerp(C(0xFFF2D8), .45);
    const cloakM = softShared(cloak), innerM = softShared(C(cloak).multiplyScalar(.68).getHex()), stitchM2 = inkM;
    cloakM.side = THREE.DoubleSide; innerM.side = THREE.DoubleSide;   // (as the robed frog's: the hood is seen from inside)
    const eyeM = eyeMat(L.eyes ?? EYES0), flat = c => g => paint(g, () => c), S = (g, m) => new THREE.Mesh(g, m);
    const spotsLeg = (x, y, z) => (Math.sin(x * 60) + Math.sin(y * 45 + 1.3) + Math.sin(z * 52 + .7) > 1.9 ? dark : skin);
    const root = new THREE.Group(), body = put(root, new THREE.Group());
    // ---- below the belt: the wrap, the belt, the satchel, the legs ----
    put(body, S(tornLathe([[.285, .1], [.33, -.1]], 32, -.09, 9, .07), cloakM), 0, .58, 0).scale.z = .9;
    const belt = put(body, S(new THREE.TorusGeometry(.29, .026, 8, 28), ropeM2), 0, .67, 0); belt.rotation.x = Math.PI / 2; belt.scale.y = .9;
    put(body, S(new THREE.SphereGeometry(.042, 10, 8), ropeM2), .1, .66, .25);
    const bagPivot = put(body, new THREE.Group(), -.31, .64, .16), bag = put(bagPivot, new THREE.Group(), 0, -.11, 0); bag.rotation.y = -.85;
    put(bag, S(new THREE.BoxGeometry(.15, .13, .065), leatherM)); put(bag, S(new THREE.BoxGeometry(.155, .065, .07), flapM), 0, .035, .004);
    put(bag, S(new THREE.SphereGeometry(.013, 6, 4), woodM), 0, .006, .04); put(bag, S(cylG(.01, .01, .1, 5), leatherM), 0, .11, 0);
    function foot(parent, side) {
      const f = put(parent, new THREE.Group(), 0, -.02, .02);
      put(f, S(flat(skin)(new THREE.SphereGeometry(.075, 12, 8)), skinM), 0, 0, .02).scale.set(1, .4, 1.3);
      const toes = [-.42, 0, .42].map(a => a + side * .06), tips = [];
      for (const a of toes) {
        const len = a === toes[1] ? .17 : .14, dir = V(Math.sin(a), -.08, Math.cos(a)).normalize(), mid = dir.clone().multiplyScalar(len / 2).add(V(0, -.01, .05));
        put(f, S(flat(skin)(cylG(.016, .02, len, 6)), skinM), mid.x, mid.y, mid.z).quaternion.setFromUnitVectors(V(0, 1, 0), dir);
        const tip = dir.clone().multiplyScalar(len).add(V(0, -.01, .05)); tips.push(tip);
        put(f, S(flat(pad)(new THREE.SphereGeometry(.024, 8, 6)), skinM), tip.x, tip.y, tip.z).scale.y = .7;
      }
      const sh = new THREE.Shape(); sh.moveTo(0, .02); tips.forEach(p => sh.lineTo(p.x * .92, p.z * .92 - .02)); sh.lineTo(0, .02);
      put(f, S(flat(skin.clone().lerp(dark, .35))(new THREE.ShapeGeometry(sh)), webM2), 0, -.018, .03).rotation.x = Math.PI / 2;
      return f;
    }
    function leg(x, side) {
      const hip = put(body, new THREE.Group(), x, .44, -.03);             // the old code's leg: swung by its walk, sit, jump...
      const thigh = put(hip, new THREE.Group()); thigh.rotation.order = 'YXZ';   // the frog's crouch (the bend first, then the turn out)
      put(thigh, S(paint(new THREE.SphereGeometry(.085, 12, 10), spotsLeg), skinM));
      put(thigh, S(paint(cylG(.08, .058, .24, 12), spotsLeg), skinM), 0, -.12, 0);
      const bend = put(thigh, new THREE.Group(), 0, -.24, 0), knee = put(bend, new THREE.Group());   // (the old code's knee, on the crouch's own bend)
      put(knee, S(flat(skin)(new THREE.SphereGeometry(.058, 10, 8)), skinM));
      put(knee, S(paint(cylG(.055, .042, .24, 10), spotsLeg), skinM), 0, -.12, 0);
      const ankle = put(knee, new THREE.Group(), 0, -.24, 0);
      put(ankle, S(flat(skin)(new THREE.SphereGeometry(.044, 8, 6)), skinM));
      Object.assign(hip.userData, { knee, thigh, bend, ankle, foot: foot(ankle, side), side });
      return hip;
    }
    const legL = leg(-.13, -1), legR = leg(.13, 1);
    // ---- the chest (turns against the stride): body, poncho, arms, head ----
    const chest = put(body, new THREE.Group(), 0, .66, 0);
    const belly = (x, y, z) => {
      const front = THREE.MathUtils.smoothstep(z / .26, .1, .7) * THREE.MathUtils.smoothstep(-(y - .1) / .38, -.2, .5);
      const back = z < -.05 && Math.sin(x * 38 + 1) + Math.sin(y * 30) + Math.sin(z * 52 + 2) > 1.5;
      return back ? dark : skin.clone().lerp(pale, front);
    };
    const torso = put(chest, S(paint(new THREE.SphereGeometry(.26, 26, 18), belly), skinM), 0, .16, 0); torso.scale.set(1.15, 1.45, 1);
    const poncho = put(chest, S(tornLathe([[.2, .12], [.3, .05], [.38, -.06], [.43, -.18], [.46, -.28]], 40, -.27, 31, .1), cloakM), 0, .46, 0);
    put(chest, S(cowlGeo(), cloakM), 0, .5, 0);
    function hand(parent, side) {   // the anchor: the old arm's frame, so held things and the sword grip sit as before
      const h = put(parent, new THREE.Group(), 0, ARM, 0);
      put(h, S(flat(skin)(new THREE.SphereGeometry(.055, 12, 9)), skinM), 0, -.42, .01).scale.set(1, 1.05, .78);
      const open = put(h, new THREE.Group());
      for (let i = 0; i < 4; i++) {
        const a = (-.55 + i * .37) * side, dir = V(Math.sin(a) * .9, -1, .25).normalize(), len = .075, mid = dir.clone().multiplyScalar(.045 + len / 2), tip = dir.clone().multiplyScalar(.045 + len + .008);
        put(open, S(flat(skin)(cylG(.012, .014, len, 6)), skinM), mid.x, mid.y - .42, mid.z + .01).quaternion.setFromUnitVectors(V(0, 1, 0), dir);
        put(open, S(flat(pad)(new THREE.SphereGeometry(.019, 8, 6)), skinM), tip.x, tip.y - .42, tip.z + .01);
      }
      let grip = null;
      if (side > 0 && UI.swords) {   // the fist closed round a hilt (flag swords2)
        grip = put(h, new THREE.Group()); grip.visible = false;
        for (const [fx, fz, rz] of UI.swords.grip.fingers) { const f = put(grip, S(flat(pad)(new THREE.SphereGeometry(.024, 8, 6)), skinM), fx, -.405, fz); f.scale.set(.85, 1.15, .75); f.rotation.z = rz; }
      }
      return { h, open, grip };
    }
    function arm(x, side) {
      const sh = put(chest, new THREE.Group(), x, .34, 0);
      put(sh, S(flat(skin)(new THREE.SphereGeometry(.052, 10, 8)), skinM));
      put(sh, S(paint(cylG(.047, .04, ARM, 10), spotsLeg), skinM), 0, -ARM / 2, 0);
      const elbow = put(sh, new THREE.Group(), 0, -ARM, 0);
      put(elbow, S(flat(skin)(new THREE.SphereGeometry(.041, 8, 6)), skinM));
      put(elbow, S(flat(skin)(cylG(.04, .034, .17, 10)), skinM), 0, -.085, 0);
      const hd = hand(elbow, side);
      Object.assign(sh.userData, { elbow, hand: hd.h, open: hd.open, grip: hd.grip });
      return sh;
    }
    const armL = arm(-.3, -1), armR = arm(.3, 1);
    // the head
    const head = put(chest, new THREE.Group(), 0, .76, 0);
    const tmp = V(0, 0, 0), headCol = (x, y, z) => {
      tmp.set(x, y, z).normalize();
      const throat = THREE.MathUtils.smoothstep(-tmp.y, .12, .42) * THREE.MathUtils.smoothstep(tmp.z, -.5, .1);
      let c = skin.clone().lerp(pale, throat);
      for (const s of SPOTS) if (tmp.distanceTo(s.d) < s.r && throat < .3) { c = dark.clone(); break; }
      return c;
    };
    const hg = paint(new THREE.SphereGeometry(.3, 34, 22), headCol), hp = hg.attributes.position;
    for (let i = 0; i < hp.count; i++) { const p = headF(hp.getX(i), hp.getY(i), hp.getZ(i)); hp.setXYZ(i, p.x, p.y, p.z); }
    hg.computeVertexNormals();
    put(head, S(hg, skinM), 0, .06, 0);
    const mouth = [];
    for (let i = 0; i <= 24; i++) { const a = -1.3 + i / 24 * 2.6, curl = .1 * a * a + Math.max(0, Math.abs(a) - 1.05) * .7; mouth.push(onHead(a, -.24 + curl, 1.012).add(V(0, .06, 0))); }
    put(head, S(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mouth), 48, .008, 5), inkM));
    for (const sx of [-1, 1]) { const n = onHead(sx * .2, .28).add(V(0, .06, 0)); put(head, S(new THREE.SphereGeometry(.014, 6, 4), inkM), n.x, n.y, n.z).scale.set(1.3, .7, 1); }
    const sac = put(head, S(paint(new THREE.SphereGeometry(.2, 18, 12), () => pale), skinM), 0, -.08, .13); sac.scale.set(1.05, .42, .82);
    const lids = [], eyeGroups = [];
    for (const sx of [-1, 1]) {
      const eye = put(head, new THREE.Group(), sx * .205, .245, .1); eyeGroups.push(eye);
      put(eye, S(paint(new THREE.SphereGeometry(.13, 16, 12), headCol), skinM), 0, -.02, -.02);
      const ball = put(eye, new THREE.Group(), sx * .012, .015, .05); ball.scale.set(1, 1, .8); ball.rotation.y = sx * .32;
      put(ball, S(new THREE.SphereGeometry(.102, 18, 14), eyeM));
      put(ball, S(new THREE.SphereGeometry(.05, 14, 8), pupilM), 0, .004, .083).scale.set(1.45, .78, .46);
      put(ball, S(new THREE.SphereGeometry(.02, 8, 6), shineM2), .032, .04, .088);
      const lid = put(ball, S(paint(new THREE.SphereGeometry(.108, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), () => skin), skinM)); lid.rotation.x = LID_OPEN; lids.push(lid);
    }
    const hoodUp = put(head, new THREE.Group());
    put(hoodUp, S(hoodGeo(.36), cloakM), 0, .06, -.02).scale.set(1.2, 1.05, 1.12);
    put(hoodUp, S(hoodGeo(.345), innerM), 0, .06, -.02).scale.set(1.2, 1.05, 1.12);
    put(hoodUp, S(hoodTipGeo(), cloakM), 0, .2, -.26).rotation.x = -2.2;
    for (let i = 0; i < 8; i++) {   // a stitched seam from the back of the hood over the crown
      const t = -1.5 + i / 7 * 1.55, st = put(hoodUp, S(new THREE.BoxGeometry(.022, .007, .007), stitchM2), 0, .06 + Math.cos(t) * .36 * 1.05 * 1.01, -.02 + Math.sin(t) * .36 * 1.12 * 1.01);
      st.rotation.x = t; st.rotation.y = .6;
    }
    const hoodDown = put(chest, new THREE.Group(), 0, -.66, 0); hoodDown.visible = false;
    put(hoodDown, S(new THREE.SphereGeometry(.3, 16, 10), cloakM), 0, 1.26, -.2).scale.set(1.15, .55, .75);
    put(hoodDown, S(new THREE.SphereGeometry(.24, 14, 8), innerM), 0, 1.33, -.15).scale.set(1.05, .3, .6);
    put(hoodDown, S(hoodTipGeo(), cloakM), 0, 1.24, -.3).rotation.x = Math.PI + .35;

    // the crouch, at rest (limbsPose keeps it up to date)
    for (const l of [legL, legR]) { const u = l.userData; u.thigh.rotation.set(CROUCH.HIP, u.side * CROUCH.TURN_OUT, 0); u.bend.rotation.x = CROUCH.KNEE; u.ankle.rotation.x = -(CROUCH.HIP + CROUCH.KNEE); }
    for (const a of [armL, armR]) a.userData.elbow.rotation.x = ELBOW;
    // pieces that never move on their own go into their joint, then merge by material (mergeJoint, 120)
    const kept = new Set([sac, torso, poncho, ...lids]);
    root.updateMatrixWorld(true);
    flattenInto(head, eyeGroups, kept);
    flattenInto(bagPivot, [bag], kept);
    for (const l of [legL, legR]) flattenInto(l.userData.ankle, [l.userData.foot], kept);
    const joints = [body, chest, head, hoodUp, hoodDown, bagPivot];
    for (const l of [legL, legR]) joints.push(l.userData.thigh, l.userData.knee, l.userData.ankle);
    for (const a of [armL, armR]) { const u = a.userData; joints.push(a, u.elbow, u.hand, u.open); if (u.grip) joints.push(u.grip); }
    for (const g of joints) mergeJoint(g, g.children.filter(m => m.isMesh && !kept.has(m)));

    const av = { root, body, head, legL, legR, armL, armR, walk: 0, swingT: 0, hoodUp, hoodDown, sit: 0, cloak, look: L,
      eyesOpen: [], eyesShut: [], hand: armR.userData.hand, patchParent: chest, patchSpots: PATCH_SPOTS2,
      limbs: { chest, torso, poncho, bagPivot, sac, lids, torso0: torso.scale.clone(), mv: 0, elbow: 0, shut: 0, crouch: 1, blinkAt: 2 + Math.random() * 3, ph: 0, gm: 0, run: 0 } };
    av.armL.rotation.z = -.18; av.armR.rotation.z = .18;
    av.armR.rotation.order = 'YXZ';
    rightHanded(av);
    shadows(root);
    scene.add(root);
    return av;
  }

  // The stride (in poseCastaway, before sitting, swings and the rest, which still win): it replaces
  // the robed frog's stiff swing and bounce. Steps come about as fast as the ground goes by (the
  // frog covers WALK_SPEED, so it jogs: GAIT.RATE), the legs reach further, the arms pump a beat
  // behind the legs, and the body dips at each footfall and rises as the legs pass, just a little.
  // Starting and stopping blend in and out rather than snap.
  const GAIT = { RATE: [16, 20], LEG: [.56, .7], ARM: [.34, .6], BOB: [.022, .04] };
  function walkPose(av, moving, dt, t) {
    const Lm = av.limbs; if (!Lm) return;
    const ease = (v, to, k) => v + (to - v) * Math.min(1, dt * k);
    Lm.gm = ease(Lm.gm, moving ? 1 : 0, 7); Lm.run = ease(Lm.run, moving === 2 ? 1 : 0, 4);
    const g = Lm.gm, r = Lm.run, mix = (a) => a[0] + (a[1] - a[0]) * r;
    if (moving) Lm.ph += dt * mix(GAIT.RATE);
    else if (g < .02) Lm.ph = Math.round(Lm.ph / Math.PI) * Math.PI;   // (stopped: the next stride starts from feet together)
    const ph = Lm.ph, s = Math.sin(ph), arm = mix(GAIT.ARM) * g * Math.sin(ph - .25);
    av.legL.rotation.x = mix(GAIT.LEG) * g * s; av.legR.rotation.x = -mix(GAIT.LEG) * g * s;
    if (!av.atk) av.armL.rotation.x = -arm;
    if (!(av.swingT > 0)) {
      if (!av.held) av.armR.rotation.x = arm;
      else if (!(UI.swords && UI.swords.held(av.heldKey))) av.armR.rotation.x = -.6 + arm * .3;   // (holding something: carried in front)
    }
    av.armL.rotation.z = -.18 - .08 * g; if (!av.held) av.armR.rotation.z = .18 + .08 * g;
    // down at each footfall, up as the legs pass; standing, the gentle breathing as before
    const bob = mix(GAIT.BOB) * Math.cos(2 * ph) - mix(GAIT.BOB) * .6;
    av.body.position.y = g * bob + (1 - g) * Math.sin(t * 2.2) * .012;
    const sq = 1 + g * .02 * Math.max(0, -Math.cos(2 * ph)) + (1 - g) * Math.sin(t * 2.2) * .008;   // (a little squash as a foot lands)
    av.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  }

  // Laid over poseCastaway (and the jump and travel poses after it): the frog's own detail.
  function limbsPose(av, dt, t, moving) {
    const Lm = av.limbs; if (!Lm) return;
    const ease = (v, to, k) => v + (to - v) * Math.min(1, dt * k);
    Lm.mv = ease(Lm.mv, moving && !av.sitting ? 1 : 0, 6);
    const w = Lm.ph, s = Math.sin(w), c = Math.cos(w), mv = Lm.mv, run = Lm.run * mv, lift = u => Math.pow(Math.max(0, u), 1.3);
    // the crouch eases off to sit or lie down (those poses fold the legs themselves)
    Lm.crouch = ease(Lm.crouch, 1 - Math.max(av.sit || 0, av.sleepK || 0), 8);
    const cr = Lm.crouch, idle = (1 - mv) * cr;
    // standing still it rises out of the crouch a little; walking it's a touch lower, running lower still
    const cd = cr * (CROUCH.REST + (.12 + .28 * run) * mv);
    const shift = Math.sin(t * .8) * idle;   // standing: weight from foot to foot
    const sway = av.atk ? 0 : .014 * shift - .02 * c * mv;   // the hips over the foot taking the weight (standing or walking)
    if (!av.atk) av.body.position.x = sway;
    for (const l of [av.legL, av.legR]) {
      const u = l.userData, left = u.side < 0;
      l.rotation.z -= sway / .42;   // (the feet stay where they are)
      u.thigh.rotation.x = CROUCH.HIP * cd + (left ? .06 : -.06) * shift;
      u.thigh.rotation.y = u.side * CROUCH.TURN_OUT * (.4 + .6 * cr);   // knees and toes turned out
      // walking: the leg swinging forward lifts its knee high, the leg on the ground gives a little as it takes
      // the weight; standing: the leg taking the weight straightens, the other relaxes
      const swing = left ? -c : c, back = left ? s : -s;
      u.bend.rotation.x = CROUCH.KNEE * cd + mv * (.08 + (.85 + .35 * run) * lift(swing) + .14 * Math.max(0, -swing) * Math.max(0, -back)) + (left ? -.12 : .12) * shift;
      // the foot: flat on the ground; the toes push off and point down as it leaves, and lift as it reaches to land
      const toe = mv * (.55 * Math.max(0, swing) * Math.max(0, back + .2) - .3 * Math.max(0, swing) * Math.max(0, -back) ** 2);
      u.ankle.rotation.x = -(l.rotation.x + u.thigh.rotation.x + u.bend.rotation.x + u.knee.rotation.x + av.body.rotation.x) + toe;
      u.ankle.rotation.z = -l.rotation.z;
    }
    av.body.position.y += .48 * (Math.cos(.68 * cd) - Math.cos(.68 * cr));   // (standing taller by what the legs straighten)
    // the chest turns back against the stride and leans into it; the head stays level, looking ahead
    const ch = Lm.chest, swinging = av.swingT > 0 || av.atk || av._travel;
    ch.rotation.set((.08 + .1 * run) * mv + .025 * mv * Math.cos(2 * w), swinging ? 0 : -.18 * s * mv, -.02 * s * mv + .015 * shift);
    if (!av.sitting && !av.sleeping) av.head.rotation.x -= ((.06 + .08 * run) * mv + .03 * mv * Math.cos(2 * w + .5));   // (looking ahead, not at the ground, as it leans)
    if (!av.atk) av.head.rotation.y = .15 * s * mv + (av.sleeping ? 0 : .22 * idle * (Math.sin(t * .35 + 1) * .6 + Math.sin(t * .8 + 2.7) * .3));
    // elbows: relaxed and bent, the forward arm more; straight while a tool is swung or a sword held
    const sword = av.held && UI.swords && UI.swords.held(av.heldKey);
    Lm.elbow = ease(Lm.elbow, swinging || sword ? 0 : 1, 10);
    const pump = (.08 + .45 * run) * mv;   // (walking the elbows bend a little more, running a lot more; the arm swinging forward most)
    av.armL.userData.elbow.rotation.x = Lm.elbow * (ELBOW - pump - .22 * mv * Math.max(0, Math.sin(w - .25)));
    av.armR.userData.elbow.rotation.x = Lm.elbow * (av.held ? -.15 : ELBOW - pump - .22 * mv * Math.max(0, -Math.sin(w - .25)));
    // breathing (faster when walking), the throat puffing now and then
    const br = Math.sin(t * (1.7 + mv * 1.3));
    Lm.torso.scale.set(Lm.torso0.x * (1 + .02 * br), Lm.torso0.y * (1 + .012 * br), Lm.torso0.z * (1 + .025 * br));
    const puff = Math.pow(Math.max(0, Math.sin(t * 1.9 + av.root.id)), 6) * (1 - (av.sleepK || 0));
    Lm.sac.scale.set(1.05 + puff * .18, .42 + puff * .5, .82 + puff * .3);
    // the satchel swings from the belt, the poncho trails
    Lm.bagPivot.rotation.set(.09 * Math.sin(2 * w - 1.3) * mv, 0, .12 * Math.sin(w - 1.2) * mv - .04 * shift);
    Lm.poncho.rotation.set((-.04 + .03 * Math.cos(2 * w - 1)) * mv, 0, .03 * Math.sin(w - .8) * mv);
    // a blink every few seconds; asleep, the lids stay down
    Lm.blinkAt -= dt;
    if (Lm.blinkAt < -.2) Lm.blinkAt = 2.5 + Math.random() * 3.5;
    const blink = Lm.blinkAt < 0 ? Math.sin(-Lm.blinkAt / .2 * Math.PI) : 0;
    Lm.shut = ease(Lm.shut, av.sleepK > .5 ? 1 : 0, 8);
    const k = Math.max(blink, Lm.shut);
    for (const l of Lm.lids) l.rotation.x = LID_OPEN + k * (1.6 - LID_OPEN);
  }
  UI.frog2 = { make, pose: limbsPose, walk: walkPose };
  })();
