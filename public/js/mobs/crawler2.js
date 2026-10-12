  // ---- mob: the Crawler, remade (flag crawler2) ----
  // The "Crawler Study" model, part for part: an eyeless head with a crest, blind eyes in their
  // pits, ear fans, a split jaw with two rows of needle teeth, a forked tongue and spit; two long
  // arms with hooked fingers and four spider's legs, spurred at every joint; quills down a
  // knuckled spine, ribs that breathe, belly plates, a whip of a tail; mottled, veined skin,
  // scars, barnacles and kelp. It keeps the Stilled's way of being drawn (alpha 0: the ink pass
  // shows its colour as it is, no outline, no darkness, no fog, so it's a pale shape in the dark),
  // but the colour now carries its painted skin, three bands of shading and darker edges.
  // Small parts are merged per joint, so it's a few dozen draws. mobs/crawler.js asks for it.
  (() => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const shade = (hex, o = {}) => new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(hex) }, map: { value: o.map || null }, useMap: { value: o.map ? 1 : 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv * vec2(2., 1.); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 col; uniform sampler2D map; uniform float useMap; varying vec2 vUv; varying vec3 vN;'
      + 'void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;'
      + ' float d = dot(n, normalize(vec3(.35, .8, .5))), band = d > .45 ? 1. : d > -.1 ? .86 : .72;'
      + ' vec3 c = useMap > .5 ? texture2D(map, vUv).rgb : col; c *= band;'
      + ' c = mix(c, c * .55, smoothstep(.8, .95, 1. - abs(n.z)));'   // (darker at the edges: its own ink)
      + ' gl_FragColor = vec4(c, 0.); }',
    blending: THREE.NoBlending, side: o.side || THREE.FrontSide,
  });
  // its skin, painted: mottled blotches, fine wrinkles across, faint branching veins
  function skinTex(base, blot, line) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 512, 256);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { g.globalAlpha = .06 + rnd() * .1; g.fillStyle = blot; g.beginPath(); g.ellipse(rnd() * 512, rnd() * 256, 6 + rnd() * 26, 4 + rnd() * 14, rnd() * 3, 0, 7); g.fill(); }
    g.globalAlpha = .18; g.strokeStyle = blot; g.lineWidth = 1;
    for (let i = 0; i < 140; i++) { const x = rnd() * 512, y = rnd() * 256, l = 6 + rnd() * 18; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + (rnd() - .5) * 4, x + l, y + (rnd() - .5) * 3); g.stroke(); }
    g.globalAlpha = .28; g.strokeStyle = line; g.lineWidth = 1.4;
    for (let i = 0; i < 14; i++) { let x = rnd() * 512, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += 8 + rnd() * 14; y += (rnd() - .5) * 18; g.lineTo(x, y); if (rnd() < .3) { g.moveTo(x, y); g.lineTo(x + 10, y + (rnd() - .5) * 20); g.moveTo(x, y); } } g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  const M = { skin: shade(0xFFFFFF, { map: skinTex('#D9D0BD', '#8F8475', '#7F8DA0') }), skinDk: shade(0xFFFFFF, { map: skinTex('#B9AE99', '#7A6F60', '#6F7C8E') }), scar: shade(0x9A7E70), barn: shade(0xCFC7B0), barnHole: shade(0x3A322C), kelp: shade(0x3F5A33), tongue: shade(0x8E4A48), eye: shade(0xC9D0CE, { transparent: true, opacity: .85 }), spit: shade(0xDDE6E4), knuckle: shade(0xA79C88), vein: shade(0x8E9AA8), mouth: shade(0x2A1A18), gum: shade(0x6E3B36), tooth: shade(0xF1EBDD), pit: shade(0x6F665A), fan: shade(0xC9B9A8, { side: THREE.DoubleSide, transparent: true, opacity: .92 }) };
  function mesh(parent, geo, mat) { const m = new THREE.Mesh(geo, mat); m.renderOrder = 10; parent.add(m); return m; }
  // a bone along +x from the joint, tapering; returns the group at its far end (the next joint)
  function bone(joint, len, r0, r1, mat = M.skin) {
    const geo = new THREE.CylinderGeometry(r1, r0, len, 8, 3); geo.rotateZ(-Math.PI / 2); geo.translate(len / 2, 0, 0);
    mesh(joint, geo, mat);
    const knob = mesh(joint, new THREE.SphereGeometry(r0 * 1.12, 10, 8), M.knuckle); knob.scale.set(1, .9, 1);
    const end = new THREE.Group(); end.position.x = len; joint.add(end); return end;
  }
  // veins: a thin wandering line along a bone's top
  function veins(joint, len, r, n = 2) {
    for (let k = 0; k < n; k++) {
      const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(V(t * len, r * .92 * Math.cos(k * 2.1 + t * 3), r * .92 * Math.sin(k * 2.1 + t * 3) * .6)); }
      mesh(joint, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, r * .09, 4), M.vein, false);
    }
  }

  // ---- the detailed Crawler ----
  function make() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    body.position.y = 1.15;
    // the back: chest, pinched waist and haunch, lathed along z
    const back = []; [[ -1.25, .02], [-1.15, .22], [-.85, .34], [-.45, .28], [-.1, .2], [.25, .27], [.7, .4], [1.05, .36], [1.3, .2], [1.42, .02]].forEach(([z, r]) => back.push(new THREE.Vector2(r, z)));
    const trunkGeo = new THREE.LatheGeometry(back, 18); trunkGeo.rotateX(Math.PI / 2);
    const trunk = mesh(body, trunkGeo, M.skin); trunk.scale.set(1.05, .72, 1);
    // spine: a ridge of knuckled vertebrae
    for (let i = 0; i < 15; i++) {
      const z = -1.1 + i * .17, r = .25 + .1 * Math.sin((z + 1.2) * 1.4), v = mesh(body, new THREE.SphereGeometry(.055 + .02 * Math.sin(i * 1.3), 8, 6), M.skinDk);
      v.position.set(0, r * .74 + .02, z); v.scale.set(1, .7, 1.3);
    }
    // quills along the spine, tallest over the shoulders, raked back
    for (let i = 0; i < 13; i++) {
      const z = -.95 + i * .19, r = .25 + .1 * Math.sin((z + 1.2) * 1.4), h = .07 + .16 * Math.exp(-((z - .75) ** 2) * 2.2), q = mesh(body, new THREE.ConeGeometry(.022, h, 5), M.knuckle, false);
      q.position.set(0, r * .74 + .06 + h * .4, z); q.rotation.x = -.6;
    }
    // the belly: overlapping plates down the underside
    for (let i = 0; i < 11; i++) { const z = -1 + i * .22, r = .22 + .1 * Math.sin((z + 1.2) * 1.4), pl = mesh(body, new THREE.SphereGeometry(r * .7, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.skinDk, false); pl.position.set(0, -r * .55, z); pl.scale.set(1.15, .32, .55); }
    // old scars across its back, and barnacles it carried in from the sea
    for (const [z, a, l] of [[.55, .5, .5], [-.2, -.4, .38], [-.75, .25, .44]]) {
      const pts = []; for (let k = 0; k <= 5; k++) { const u = k / 5 - .5; pts.push(V(u * l * Math.cos(a), .25 + .05 * Math.cos(u * 3), z + u * l * Math.sin(a))); }
      mesh(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .014, 4), M.scar, false);
    }
    const rnd = mulberry32(4242), barnacles = (parent, cx, cy, cz, n, spread) => { for (let k = 0; k < n; k++) { const b = mesh(parent, new THREE.CylinderGeometry(.018, .032, .035, 7), M.barn, false); b.position.set(cx + (rnd() - .5) * spread, cy, cz + (rnd() - .5) * spread); const h = mesh(b, new THREE.CircleGeometry(.012, 6), M.barnHole, false); h.rotation.x = -Math.PI / 2; h.position.y = .019; } };
    barnacles(body, .18, .2, -.9, 9, .25); barnacles(body, -.14, .22, -.55, 5, .16);
    // a tail: a short whip of knuckled segments
    const tail = new THREE.Group(); tail.position.set(0, .02, -1.25); body.add(tail);
    let tseg = tail; const tailJoints = [];
    for (let i = 0; i < 7; i++) {
      const j = new THREE.Group(); j.rotation.x = .18; tseg.add(j); tailJoints.push(j);
      const len = .2 - i * .015, r = .07 - i * .009, geo = new THREE.CylinderGeometry(Math.max(.008, r - .009), r, len, 7); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -len / 2);
      mesh(j, geo, M.skin); const kn = mesh(j, new THREE.SphereGeometry(r * .9, 8, 6), M.knuckle, false); kn.position.y = r * .5;
      const nx = new THREE.Group(); nx.position.z = -len; j.add(nx); tseg = nx;
    }
    const tip = mesh(tseg, new THREE.ConeGeometry(.012, .14, 5), M.knuckle); tip.rotation.x = -Math.PI / 2; tip.position.z = -.06;
    // ribs showing along the chest (they rise and fall as it breathes)
    const ribs = new THREE.Group(); body.add(ribs);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      const z = .35 + i * .14, r = .4 - Math.abs(i - 2) * .025, pts = [];
      for (let k = 0; k <= 8; k++) { const a = -.2 + k / 8 * 1.5; pts.push(V(s * Math.cos(a) * r * 1.07, Math.sin(a) * r * .74 - .05, z + Math.sin(k / 8 * Math.PI) * .04)); }
      mesh(ribs, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, .022, 5), M.skinDk, false);
    }
    // neck and head
    const neck = new THREE.Group(); neck.position.set(0, .12, 1.32); body.add(neck);
    const neckBone = new THREE.CylinderGeometry(.11, .16, .55, 10); neckBone.rotateX(Math.PI / 2); neckBone.translate(0, .06, .22);
    mesh(neck, neckBone, M.skin);
    const head = new THREE.Group(); head.position.set(0, .1, .5); neck.add(head);
    const skullGeo = new THREE.SphereGeometry(.26, 18, 14); const skull = mesh(head, skullGeo, M.skin); skull.scale.set(.95, .8, 1.55); skull.position.set(0, .05, .12);
    for (const s of [-1, 1]) { const p = mesh(head, new THREE.SphereGeometry(.05, 10, 8), M.pit, false); p.position.set(s * .13, .16, .38); p.scale.set(1, .6, .5);
      const e = mesh(head, new THREE.SphereGeometry(.026, 10, 8), M.eye, false); e.position.set(s * .134, .165, .4); }   // eye pits, with milky blind eyes sunk in them
    for (let i = 0; i < 7; i++) { const c = mesh(head, new THREE.SphereGeometry(.035 - i * .003, 8, 6), M.skinDk); c.position.set(0, .25 - i * .012, .4 - i * .1); c.scale.set(.55, .6, 1.4); }   // a crest along the skull
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const f = mesh(head, new THREE.TorusGeometry(.12 - k * .02, .008, 4, 12, Math.PI * .8), M.skinDk, false); f.position.set(s * .19, -.02 - k * .03, .18 + k * .03); f.rotation.set(0, s * Math.PI / 2, -.4); }   // folds in the cheeks
    for (const s of [-1, 1]) { const n = mesh(head, new THREE.BoxGeometry(.012, .012, .07), M.mouth, false); n.position.set(s * .04, .1, .52); n.rotation.y = s * .4; }   // breathing slits
    // whiskers: a few long sensing hairs
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const pts = [V(s * .1, .02, .45), V(s * (.3 + k * .07), .05 - k * .04, .55 + k * .03), V(s * (.55 + k * .1), -.06 - k * .07, .5 + k * .05)];
      mesh(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .006, 3), M.knuckle, false);
    }
    // the jaw: upper teeth fixed, the lower jaw hinged far back
    const upper = new THREE.Group(); upper.position.set(0, -.04, .12); head.add(upper);
    const jaw = new THREE.Group(); jaw.position.set(0, -.06, -.12); head.add(jaw);
    const jawGeo = new THREE.SphereGeometry(.22, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); const jawM = mesh(jaw, jawGeo, M.skin); jawM.scale.set(.88, .45, 1.6); jawM.position.set(0, 0, .26);
    const throat = mesh(head, new THREE.SphereGeometry(.18, 12, 8), M.mouth, false); throat.scale.set(.8, .35, 1.3); throat.position.set(0, -.06, .16);
    const gum = mesh(jaw, new THREE.TorusGeometry(.15, .02, 5, 18, Math.PI), M.gum, false); gum.rotation.x = Math.PI / 2; gum.position.set(0, .01, .3); gum.scale.set(1, 1.9, 1);
    // a long tongue lying in the jaw, forked at the tip; a second row of teeth behind the first
    const tongue = new THREE.Group(); tongue.position.set(0, .04, .05); jaw.add(tongue);
    { const pts = [V(0, 0, 0), V(0, .02, .15), V(0, .01, .3), V(0, .02, .4)]; mesh(tongue, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, .028, 6), M.tongue, false);
      for (const s of [-1, 1]) { const f = mesh(tongue, new THREE.ConeGeometry(.012, .07, 5), M.tongue, false); f.position.set(s * .015, .02, .44); f.rotation.set(Math.PI / 2, 0, -s * .5); } }
    for (let k = 0; k < 9; k++) { const a = Math.PI * (.15 + .7 * k / 8), t = mesh(jaw, new THREE.ConeGeometry(.008, .045, 5), M.tooth, false); t.position.set(Math.cos(a) * .11, .045, .27 + Math.sin(a) * .19); }
    // strings of spit between the teeth that stretch as the jaw opens, and a drop that falls
    const spit = [];
    for (const x of [-.09, -.02, .06]) { const m = mesh(head, new THREE.CylinderGeometry(.004, .006, 1, 4), M.spit, false); m.position.set(x, -.05, .36 + Math.abs(x) * .3); spit.push(m); }
    const drop = mesh(head, new THREE.SphereGeometry(.014, 6, 5), M.spit, false); drop.visible = false;
    for (let k = 0; k < 13; k++) {
      const a = Math.PI * (.08 + .84 * k / 12), x = Math.cos(a) * .15, z = .3 + Math.sin(a) * .26;
      const t = mesh(jaw, new THREE.ConeGeometry(.012, .07 + .03 * Math.sin(k * 1.7), 5), M.tooth, false); t.position.set(x, .05, z);
      const u = mesh(upper, new THREE.ConeGeometry(.011, .065 + .025 * Math.cos(k * 1.3), 5), M.tooth, false); u.position.set(x * .95, -.03, Math.sin(a) * .26 + .18); u.rotation.x = Math.PI;
    }
    // ear fans: ribbed membranes on stalks, behind the jaw
    const fans = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(s * .2, .06, -.05); head.add(pivot);
      const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.quadraticCurveTo(.15, .28, .05, .5); shape.quadraticCurveTo(.25, .42, .33, .37); shape.lineTo(.3, .3); shape.lineTo(.38, .33); shape.quadraticCurveTo(.45, .2, .48, -.04); shape.quadraticCurveTo(.25, -.08, 0, 0);   // (a torn notch in its edge)
      const fan = mesh(pivot, new THREE.ShapeGeometry(shape, 10), M.fan, false); fan.rotation.set(0, s > 0 ? -.3 : Math.PI + .3, 0); if (s < 0) fan.scale.x = 1;
      for (let k = 0; k < 4; k++) { const a = .15 + k * .35, pts = [V(0, 0, 0), V(Math.cos(a) * .25, Math.sin(a) * .25, 0), V(Math.cos(a) * .44, Math.sin(a) * .44, 0)]; mesh(fan, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, .01, 4), M.knuckle, false);
        for (const d of [-.12, .12]) { const b = a + d, v = [V(Math.cos(a) * .2, Math.sin(a) * .2, .002), V(Math.cos(b) * .32, Math.sin(b) * .32, .002), V(Math.cos(b + d) * .4, Math.sin(b + d) * .4, .002)]; mesh(fan, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), 6, .004, 3), M.vein, false); } }   // ribs, and veins branching off them
      fans.push({ pivot, s });
    }
    // limbs: two arms, four legs. Each: a shoulder (yaw, lift), upper bone, elbow (bend), forearm, wrist, digits.
    const limbs = [];
    function limb(kind, side, z, upLen, loLen, phase) {
      const shoulder = new THREE.Group(); shoulder.position.set(side * (kind === 'arm' ? .24 : .22), kind === 'arm' ? .02 : 0, z); body.add(shoulder);
      const aim = new THREE.Group(); shoulder.add(aim); aim.rotation.y = side > 0 ? 0 : Math.PI;   // +x points out to its side
      const lift = new THREE.Group(); aim.add(lift);
      const elbow = bone(lift, upLen, kind === 'arm' ? .085 : .08, .06); veins(lift, upLen, .07, 2);
      const bend = new THREE.Group(); elbow.add(bend);
      const spur = mesh(elbow, new THREE.ConeGeometry(.03, .2, 6), M.knuckle); spur.position.set(.02, .07, 0); spur.rotation.z = .5;   // a bony spur at the elbow or knee
      const wrist = bone(bend, loLen, .06, .03); veins(bend, loLen, .05, 1);
      const digits = [];
      if (kind === 'arm') {   // three long hooked fingers
        for (let k = 0; k < 3; k++) {
          const f = new THREE.Group(); f.rotation.y = (k - 1) * .35; wrist.add(f);
          const j1 = bone(f, .26, .022, .016, M.skinDk); const j1b = new THREE.Group(); j1.add(j1b); j1b.rotation.z = -.5;
          for (const x of [.08, .17]) { const ring = mesh(f, new THREE.TorusGeometry(.021, .005, 4, 10), M.knuckle, false); ring.position.x = x; ring.rotation.y = Math.PI / 2; }   // knuckle creases
          const j2 = bone(j1b, .2, .016, .01, M.skinDk); const claw = mesh(j2, new THREE.ConeGeometry(.016, .11, 6), M.knuckle); claw.rotation.z = -Math.PI / 2 - .6; claw.position.x = .03;
          digits.push(j1b);
        }
      } else {   // a pointed foot and a claw
        const foot = mesh(wrist, new THREE.ConeGeometry(.03, .18, 6), M.skinDk); foot.rotation.z = -Math.PI / 2; foot.position.x = .08;
        const claw = mesh(wrist, new THREE.ConeGeometry(.014, .1, 5), M.knuckle); claw.rotation.z = -Math.PI / 2 - .9; claw.position.set(.15, -.03, 0);
      }
      limbs.push({ kind, side, shoulder, aim, lift, bend, wrist, digits, phase, upLen, loLen });
    }
    limb('arm', -1, 1.0, 1.15, 1.45, 0); limb('arm', 1, 1.0, 1.15, 1.45, Math.PI);
    limb('leg', -1, .1, 1.0, 1.35, Math.PI); limb('leg', 1, .1, 1.0, 1.35, 0);
    limb('leg', -1, -.95, 1.05, 1.45, 0); limb('leg', 1, -.95, 1.05, 1.45, Math.PI);
    // kelp caught round a hind leg, and barnacles on its shin
    { const L = limbs[4], pts = []; for (let k = 0; k <= 8; k++) { const a = k * .9; pts.push(V(.3 + k * .045, Math.cos(a) * .075, Math.sin(a) * .075)); }
      mesh(L.lift, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, .014, 4), M.kelp, false);
      const tailK = [V(.66, -.02, .07), V(.7, -.2, .12), V(.66, -.42, .1)]; mesh(L.lift, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tailK), 10, .02, 4), M.kelp, false);
      barnacles(limbs[5].bend, .3, .05, 0, 5, .12); }
    return { root, body, neck, head, jaw, fans, limbs, ribs, tailJoints, spit, drop, tongue };
  }


  // Merge each joint's own small parts (one mesh per material), leaving what moves on its own.
  function mergeParts(root) {
    const owners = []; root.traverse(o => { if (o.children.some(c => c.isMesh)) owners.push(o); });
    for (const o of owners) {
      const byMat = new Map();
      for (const c of o.children) if (c.isMesh && !c.children.length && !c.userData.live) { if (!byMat.has(c.material)) byMat.set(c.material, []); byMat.get(c.material).push(c); }
      for (const [mat, list] of byMat) {
        if (list.length < 2) continue;
        const geos = list.map(c => { c.updateMatrix(); let g = c.geometry.clone().applyMatrix4(c.matrix); if (g.index) g = g.toNonIndexed(); return g; });
        list.forEach(c => { o.remove(c); c.geometry.dispose(); });
        const m = new THREE.Mesh(mergeGeos(geos), mat); m.renderOrder = 10; o.add(m);
      }
    }
  }
  const smooth = (dt, a) => 1 - Math.pow(1 - a, dt * 60);
  const lerp = (a, b, k) => a + (b - a) * k;
  function makeIn(id) {
    const A = make(), g = new THREE.Group(), inner = new THREE.Group();
    g.add(inner); inner.add(A.root);
    A.spit.forEach(s => { s.userData.live = true; }); A.drop.userData.live = true;
    mergeParts(A.root);
    g.userData = { v2: true, A, inner, lastX: null, lastZ: null, speed: 0, screamAt: -1e9, walk: 0 };
    g.rotation.y = WG.hash2(id, 9) * 6;
    return g;
  }
  // states from the server (server/mobs/crawler.js): lurk (up on the roof), roam, hunt, windup, claw (flag mobfight)
  // (the lunge's warning), strike, recover, recoil (from light); and a scream now and then
  function pose(m, dt, now) {
    const u = m.mesh.userData, A = u.A, [surf, y] = m.extra || ['f', m.mesh.position.y], t = now / 1000, s = (now - m.stateAt) / 1000, k = a => smooth(dt, a);
    const p = m.mesh.position;
    if (u.lastX != null && dt > 0) u.speed += (Math.hypot(p.x - u.lastX, p.z - u.lastZ) / dt - u.speed) * Math.min(1, dt * 6);
    u.lastX = p.x; u.lastZ = p.z; p.y = y;
    u.inner.rotation.z += ((surf === 'c' ? Math.PI : 0) - u.inner.rotation.z) * Math.min(1, dt * 5);   // on the floor, or upside down along the roof
    const st = m.state, speed = Math.min(4.5, u.speed), lurk = st === 'lurk' && speed < .3, hunt = st === 'hunt';
    const rear = st === 'windup' ? Math.min(1, s / .8) : st === 'claw' ? Math.min(1, s / .55) : 0, strike = st === 'strike' || (st === 'recover' && s < .3) ? 1 : 0, cower = st === 'recoil' ? 1 : 0;
    const sc = (now - u.screamAt) / 1000, scream = sc < 1.6 ? Math.min(1, Math.sin(Math.min(1, sc / 1.6) * Math.PI) * 1.4) : 0;
    u.walk += dt * (1.4 + speed * 1.6);
    A.body.rotation.x = lerp(A.body.rotation.x, -rear * .55 + strike * .35 + (hunt ? .08 : 0) + cower * .1, k(.15));
    A.body.position.y = lerp(A.body.position.y, 1.15 - (hunt ? .25 : 0) - cower * .3 + rear * .2 - strike * .15, k(.15)) + Math.sin(t * 1.3) * .002;
    A.body.scale.setScalar(lerp(A.body.scale.x, cower ? .88 : 1, k(.1)));
    A.neck.rotation.x = lerp(A.neck.rotation.x, -scream * 1.05 + cower * .6 - rear * .2 + strike * .25, k(.2));
    A.head.rotation.z = lurk ? Math.sin(t * .8) * .35 : scream * Math.sin(t * 30) * .08;
    A.head.rotation.y = lurk ? Math.sin(t * .45) * .4 : hunt ? Math.sin(t * 6) * .08 : 0;
    A.jaw.rotation.x = lerp(A.jaw.rotation.x, scream * .95 + rear * .35 + strike * .6 + (hunt ? .12 : 0), k(.2));
    for (const f of A.fans) {
      const spread = lurk ? .9 + Math.sin(t * 1.7 + f.s) * .15 : scream ? 1.35 : cower ? .2 : .55;
      f.pivot.rotation.y = lerp(f.pivot.rotation.y, f.s * (spread - .5), k(.12)); f.pivot.scale.setScalar(lerp(f.pivot.scale.x, .7 + spread * .35, k(.12)));
      f.pivot.rotation.x = Math.sin(t * 9 + f.s * 3) * (Math.sin(t * .7 + f.s) > .7 ? .12 : .015);   // a twitch now and then
    }
    for (const L of A.limbs) {
      const ph = u.walk + L.phase, kk = Math.sin(ph), up = Math.max(0, -Math.cos(ph)), moving = Math.min(1, .08 + speed / 2.2);
      let yaw = (L.kind === 'arm' ? .7 : L.shoulder.position.z > 0 ? .05 : -.65) * -L.side + kk * .35 * moving * -L.side;
      let liftA = (L.kind === 'arm' ? .95 : .85) + up * .3 * moving, bend = -(L.kind === 'arm' ? 2.35 : 2.25) - up * .25 * moving;
      if (L.kind === 'arm' && rear) { liftA = lerp(liftA, 1.55, rear); bend = lerp(bend, -1.2, rear); yaw = lerp(yaw, .35 * -L.side, rear); }
      if (L.kind === 'arm' && strike) { liftA = 1.05; bend = -.55; yaw = .15 * -L.side; }   // flung out at you
      if (L.kind === 'arm' && scream) { liftA += scream * .35; bend += scream * .5; }
      if (L.kind === 'arm' && cower) { liftA = 1.2; bend = -2.75; yaw = 1.35 * -L.side; }
      L.aim.rotation.y = (L.side > 0 ? 0 : Math.PI) + yaw;
      L.lift.rotation.z = lerp(L.lift.rotation.z, liftA, k(.2));
      L.bend.rotation.z = lerp(L.bend.rotation.z, bend, k(.2));
      L.wrist.rotation.z = lerp(L.wrist.rotation.z, L.kind === 'arm' ? (rear ? .4 : .9) : .55, k(.2));
      L.digits.forEach((d, i) => { d.rotation.z = lerp(d.rotation.z, -.5 - (rear || hunt || strike ? .5 : 0), k(.2)) + (lurk ? Math.max(0, Math.sin(t * 3 - i * .7 - L.phase)) * -.02 : 0); });   // (drumming, up there)
    }
    const breath = 1 + Math.sin(t * (hunt ? 4 : 1.3)) * (hunt ? .05 : .035); A.ribs.scale.set(breath, breath, 1);
    A.tailJoints.forEach((j, i) => { j.rotation.y = Math.sin(t * (hunt ? 5 : 1.6) - i * .6) * (.12 + i * .03); j.rotation.x = .18 + rear * .1 - cower * .2; });
    const gape = A.jaw.rotation.x;
    A.spit.forEach((q, i) => { const len = .03 + gape * .2; q.scale.y = len; q.position.y = -.05 - len / 2 + .02; q.visible = gape > .05 && (i !== 1 || gape < .7); });
    A.tongue.rotation.x = -gape * .4 + (scream ? Math.sin(t * 14) * .08 : 0);
    if (gape > .25 && !A.drop.visible) { A.drop.visible = true; A.drop.userData.v = 0; A.drop.position.set(.02, -.08, .4); }
    if (A.drop.visible) { A.drop.userData.v -= dt * 3; A.drop.position.y += A.drop.userData.v * dt * 2; if (A.drop.position.y < -1.6) A.drop.visible = false; }
  }
  UI.crawler2 = { make: makeIn, pose };
  })();
