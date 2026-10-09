  // ================= Your hands, in first person (flag firstperson) =================
  // Zoomed in to first person (300's zoomBy, 390's camera) your own frog is hidden, so here are its
  // arms instead, drawn in front of the camera: two forearms in your frog's skin (its spots, a cuff of
  // your cloak's colour at the wrist), webbed hands, and whatever you're holding in the right one
  // (heldModel, the same models as in third person; a torch lights the way just ahead, 135 and 138). They sway
  // as you walk, dip when you land, rise as you charge a jump and lift for a glide, and the right arm
  // swings when you do (a chop, a blow, a pick at rock). Drawn as part of the scene, so the toon
  // shading, the ink and the fog all apply.
  (() => {
  const on = () => WG.feature('firstperson');
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const vm = new THREE.Group(); vm.visible = false; scene.add(vm);
  let built = '', arms = null, heldKey = null, held = null, sway = 0, landK = 0;
  // one arm, built along +y from the elbow (below and behind the view) to the hand (in front)
  function arm(side, skin, cuff) {
    const skinM = soft(skin), dark = soft(new THREE.Color(skin).multiplyScalar(.62).getHex()), pad = soft(new THREE.Color(skin).lerp(new THREE.Color(0xFFF2D8), .45).getHex()), cuffM = soft(cuff);
    const root = new THREE.Group(), fore = new THREE.Group(); root.add(fore);
    const len = .42, f = new THREE.Mesh(new THREE.CylinderGeometry(.045, .058, len, 10), skinM); f.position.y = len / 2; fore.add(f);
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.012 + (i % 3) * .004, 6, 4), dark); const a = i * 1.9 + side; s.position.set(Math.cos(a) * .05, .08 + i * .05, Math.sin(a) * .05); s.scale.set(1, 1, .4); s.lookAt(s.position.x * 3, s.position.y, s.position.z * 3); fore.add(s); }   // its spots
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.066, .07, .07, 12), cuffM); c.position.y = .03; fore.add(c);   // the cloak's cuff at the elbow end
    const hand = new THREE.Group(); hand.position.y = len; fore.add(hand);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(.06, 12, 8), skinM); palm.scale.set(1.1, .7, .55); palm.position.y = .03; hand.add(palm);
    const fingers = [];
    for (let k = 0; k < 4; k++) {   // four long fingers with round pads, webbed between
      const g = new THREE.Group(); g.position.set((k - 1.5) * .028 * side, .07, 0); g.rotation.z = (k - 1.5) * -.16 * side; hand.add(g);
      const fm = new THREE.Mesh(new THREE.CylinderGeometry(.011, .014, .075, 6), skinM); fm.position.y = .037; g.add(fm);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(.019, 8, 6), pad); tip.position.y = .078; g.add(tip);
      fingers.push(g);
    }
    const web = new THREE.Mesh(new THREE.CircleGeometry(.05, 10, 0, Math.PI), dark); web.position.set(0, .07, -.006); web.scale.set(1.1, .8, 1); hand.add(web);
    const thumb = new THREE.Group(); thumb.position.set(-.05 * side, .02, .01); thumb.rotation.z = .9 * side; hand.add(thumb);
    { const t = new THREE.Mesh(new THREE.CylinderGeometry(.011, .014, .06, 6), skinM); t.position.y = .03; thumb.add(t); const p = new THREE.Mesh(new THREE.SphereGeometry(.017, 8, 6), pad); p.position.y = .062; thumb.add(p); }
    return { root, fore, hand, fingers, thumb };
  }
  function build() {
    if (arms) { vm.remove(arms.L.root, arms.R.root); arms = null; }
    const L = hero.look || {}, skin = L.skin ?? 0x7DBB3C, cloak = L.cloak ?? (RULES.LOOKS && RULES.LOOKS.CLOAK ? RULES.LOOKS.CLOAK[0][0] : 0x8A6A52);
    arms = { L: arm(-1, skin, cloak), R: arm(1, skin, cloak) };
    vm.add(arms.L.root, arms.R.root);
    held = null; heldKey = undefined;
    vm.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  }
  // whatever is in your right hand: the same model as in third person, smaller (it's close to your eyes),
  // in the palm and turned to stand up in view whatever the arm is doing (the models hang from a fist
  // at your side; a torch and a lamp are already held out in front, flame up)
  const OUT_FRONT = new Set(['torch', 'crystal_lamp', 'oil']);
  let heldQ = new THREE.Quaternion();
  function setHeld(key) {
    if (held) { held.parent.remove(held); held = null; }
    heldKey = key;
    if (!key) return;
    const g = heldModel(key); g.traverse(o => { if (o.isMesh) o.castShadow = false; });
    const sword = UI.swords && UI.swords.held(key);
    g.scale.setScalar(.6);
    const pivot = new THREE.Group(); pivot.position.set(0, .05, .03); pivot.add(g);
    heldQ = new THREE.Quaternion().setFromEuler(OUT_FRONT.has(key) ? new THREE.Euler(.15, Math.PI, 0)   // turned to face away from you
      : sword ? new THREE.Euler(Math.PI - .75, 0, -.2) : new THREE.Euler(Math.PI - .45, 0, .15));   // the hanging handle flipped up, the head (or blade) leaning away
    arms.R.hand.add(pivot); held = pivot;
  }
  const _q = new THREE.Quaternion(), _e = new THREE.Euler();
  UI.onFrame(dt => {
    const show = on() && !WG.feature('fphands2') && firstPerson && state === 'play' && !!hero && !Cut.on;   // (fphands2: the remade hands instead, 391-first-person-hands2.js)
    vm.visible = show;
    if (!show) return;
    const key = hero.look ? JSON.stringify(hero.look) : '';
    if (!arms || built !== key) { built = key; build(); }
    const want = hero.swingTool ? (hero.swingKey || hero.heldKey) : hero.heldKey;
    if (want !== heldKey) setHeld(want || null);
    // follow the camera
    vm.position.copy(camera.position); vm.quaternion.copy(camera.quaternion);
    // sway while walking, a dip on landing, the charge and the glide
    const t = performance.now() / 1000, moving = hero.walk !== undefined && Math.abs(hero.walk - (vm.userData.lastWalk ?? hero.walk)) > .001;
    vm.userData.lastWalk = hero.walk;
    sway += ((moving ? 1 : 0) - sway) * Math.min(1, dt * 6);
    const w = hero.walk || 0, bobX = Math.sin(w) * .018 * sway, bobY = Math.abs(Math.cos(w)) * .022 * sway + Math.sin(t * 1.6) * .004;
    landK = Math.max(0, (hop.land || 0) / .18);
    const charge = hop.charge >= 0 ? Math.min(1, hop.charge / CHARGE_FULL) : 0, gliding = !!glide;
    for (const [A, s] of [[arms.L, -1], [arms.R, 1]]) {
      // elbow below and to the side of the view, the hand reaching forward
      A.root.position.set(s * (.26 + (gliding ? .08 : 0)) + bobX * s, -.4 + bobY - landK * .05 - charge * .04 + (gliding ? .22 : 0), -.18);
      _e.set(-1.15 + (gliding ? -.5 : 0) + charge * .15, s * -.22, s * -.12, 'YXZ');
      A.root.quaternion.setFromEuler(_e);
      A.fore.rotation.set(0, 0, 0);
    }
    if (held) held.quaternion.copy(arms.R.root.quaternion).invert().multiply(heldQ);   // upright in view (set before the swing, so it swings with the arm)
    // the left hand open, fingers curling a little; the right closed round what it holds
    arms.L.fingers.forEach((f, i) => { f.rotation.x = .25 + Math.sin(t * 1.1 + i) * .04; });
    arms.R.fingers.forEach(f => { f.rotation.x = held ? 1.25 : .3; });
    arms.R.thumb.rotation.x = held ? .7 : 0;
    // a swing: the right arm draws back and comes down through the middle of the view
    if (hero.swingT > 0) {
      const dur = hero.swingDur || .35, p = 1 - Math.max(0, hero.swingT) / dur, k = p < .35 ? -p / .35 : p < .7 ? -1 + (p - .35) / .35 * 2.2 : 1.2 * (1 - (p - .7) / .3);
      _q.setFromEuler(_e.set(k * -.9, k * .35, k * .25, 'YXZ'));
      arms.R.root.quaternion.multiply(_q);
      arms.R.root.position.x -= Math.max(0, k) * .1;
    }
  });
  const flame = () => vm.visible && held ? held.children[0].userData.flame || null : null;
  const _f = new THREE.Vector3();
  // The torchlight (135, 138) follows the flame in your hand, but in first person it lights the way a little
  // ahead of you (right by your eyes it glares off your own hands), and in daylight it's dimmed (it's for the dark).
  UI.fpFlame = flame;
  UI.fpLight = v => {
    camera.getWorldDirection(_f); _f.y = Math.max(-.3, _f.y); v.copy(camera.position).addScaledVector(_f, 2.4); v.y += .3;
    return myCave ? 1 : .3 + .7 * WG.nightFactor(t);
  };
  UI.fpHands = () => ({ shown: vm.visible, held: heldKey || null, parts: arms ? arms.R.root.children.length : 0, lit: !!flame() });   // (for tests)
  })();
