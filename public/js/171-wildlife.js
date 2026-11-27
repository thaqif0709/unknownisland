  // ================= Wildlife: the island's bugs and small animals, properly drawn (flag wildlife) =================
  // Every creature the server puts round you (content/bugs.js) gets a real model here: a body in
  // parts, legs, feelers, patterned wings that beat, claws, tails, beaks; and its own way of moving
  // round its spot: butterflies wander and dip, bees hover from place to place, beetles plod, crabs
  // run sideways in bursts, lizards lie still and dart, birds hop and peck. They face the way they
  // go (the old ones spun on the spot), follow the ground, and the animals shy from you: a lizard
  // or a crab scurries off a little way as you come close, a bird flutters up. All of that is only
  // drawn here: the server still holds one spot for each, and catching (E) is as before, so they
  // never stray more than a short step from it.
  // UI.wildLooks[key] = { make(g, K), path(b, e) -> [dx, dy, dz], shy?, lift?, side?, r?, still?, anim?(b, e, u) }
  //   K: the kit below. path: where it is round its spot at clock e (dy: above the ground).
  //   shy: from how near (m) it backs away from you; lift: it flies up this high when it does;
  //   side: it walks sideways; still: it doesn't turn to face its way; r: how near you catch it from.
  (() => {
    const L = UI.wildLooks, M = c => softShared(c), TAU = Math.PI * 2;
    const G = { sph: new THREE.SphereGeometry(1, 10, 8), box: new THREE.BoxGeometry(1, 1, 1), cone: new THREE.ConeGeometry(1, 1, 8), half: new THREE.SphereGeometry(1, 12, 6, 0, TAU, 0, Math.PI / 2) };
    const K = {
      // an egg-shaped part: radius r stretched (sx, sy, sz)
      ell(g, c, r, s, x, y, z) { const m = new THREE.Mesh(G.sph, M(c)); m.scale.set(r * s[0], r * s[1], r * s[2]); m.position.set(x, y, z); g.add(m); return m; },
      // a thin straight piece from a to b (a leg, a feeler, a stalk)
      rod(g, c, a, b, t = .006) { const m = new THREE.Mesh(G.box, M(c)), d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
        m.scale.set(t, len, t); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(m); return m; },
      // six bent legs (three a side) along a body: out and up to a knee, then down to the ground
      legs(g, c, { z0, z1, w, y, reach, n = 3, t = .006 }) {
        for (let i = 0; i < n; i++) for (const sx of [-1, 1]) {
          const z = z0 + (z1 - z0) * (n === 1 ? .5 : i / (n - 1)), sw = (i - (n - 1) / 2) * reach * .35;
          K.rod(g, c, [sx * w, y, z], [sx * (w + reach * .55), y + reach * .3, z + sw * .5], t); K.rod(g, c, [sx * (w + reach * .55), y + reach * .3, z + sw * .5], [sx * (w + reach), 0, z + sw], t);
        }
      },
      feelers(g, c, { z, y, w, len, up = .5, t = .004 }) { for (const sx of [-1, 1]) K.rod(g, c, [sx * w, y, z], [sx * (w + len * .5), y + len * up, z + len * .8], t); },
      // a wing drawn on a little canvas (draw(ctx): the right wing, its root at the left edge, 64 x 64), on a
      // flat piece hinged at the body; both sides returned so they can beat: [{ m, sign }]
      wings(g, draw, { w, l, y, z = 0, tilt = 0 }) {
        const key = (K._ids.get(draw) || (K._ids.set(draw, ++K._n), K._n)) + ':' + w, tex = K._tex.get(key) || (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); draw(x); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; K._tex.set(key, t); return t; })();
        const mat = K._mat.get(key) || (() => { const m = soft(0xffffff, { map: tex, alphaTest: .5, side: THREE.DoubleSide }); K._mat.set(key, m); return m; })();
        const geo = new THREE.PlaneGeometry(w, l); geo.rotateX(-Math.PI / 2); geo.translate(w / 2, 0, 0);
        return [-1, 1].map(sign => { const piv = new THREE.Group(); piv.position.set(0, y, z); const m = new THREE.Mesh(geo, mat); m.scale.x = sign; m.rotation.y = tilt * sign; piv.add(m); g.add(piv); return { m: piv, sign }; });
      },
      _tex: new Map(), _mat: new Map(), _ids: new Map(), _n: 0,   // (one texture and material to a wing drawing)
      eye(g, x, y, z, r = .012, c = 0x1A1614) { for (const sx of [-1, 1]) K.ell(g, c, r, [1, 1, 1], sx * x, y, z); },
    };
    UI.wildKit = K;
    const flap = (g, list, sp, amp, off = .25) => { (g.userData.flap = g.userData.flap || []).push(...list.map(w => ({ ...w, sp, amp, off }))); };
    // ---- how they move round their spot ----
    const step = (s, quick) => { const k = Math.floor(s), f = s - k, u = Math.min(1, f * quick); return [k + u * u * (3 - 2 * u), u]; };   // still, then a quick move: [how far along, 0-1 through the move]
    const P = {
      flutter: (r = 1, h = .75) => (b, e) => [Math.sin(e * .6) * r + Math.sin(e * 1.7) * .2, h + Math.sin(e * 2.3) * .22 + Math.sin(e * .4) * .3, Math.cos(e * .45) * r + Math.cos(e * 1.3) * .2],
      hover: (r = .8, h = .45) => (b, e) => { const [u] = step(e * .35, 2.5); return [Math.sin(u * 2.2) * r, h + Math.sin(e * 3.1) * .05 + Math.sin(u * 1.3) * .15, Math.cos(u * 1.7) * r]; },
      crawl: (r = .6, sp = .18, h = 0) => (b, e) => [Math.sin(e * sp) * r, h, Math.cos(e * sp * .8) * r],
      hop: (r = .9, rate = .7, up = .12) => (b, e) => { const [u, f] = step(e * rate, 3); return [Math.sin(u * .9) * r, Math.sin(f * Math.PI) * up * (f < 1 ? 1 : 0), Math.cos(u * .7) * r]; },
      dart: (r = 1, rate = .25) => (b, e) => { const [u] = step(e * rate, 8); return [Math.sin(u * 2.1) * r, 0, Math.cos(u * 1.7) * r]; },
      scuttle: (r = 1, rate = .5) => (b, e) => { const [u] = step(e * rate, 4); return [Math.sin(u * 1.9) * r, 0, Math.cos(u * 1.9) * r * .25]; },
      stay: (h = 0, bob = 0) => (b, e) => [0, h + Math.sin(e * 1.4) * bob, 0],
    };
    const ctxFill = (x, col, path) => { x.fillStyle = col; x.beginPath(); path(x); x.fill(); };
    // a butterfly's wing: a fore lobe and a hind lobe in `base`, a dark edge, pale spots
    const wingOf = (base, edge, spot, veins) => x => {
      ctxFill(x, edge, c => { c.ellipse(30, 22, 30, 20, -.25, 0, 7); }); ctxFill(x, edge, c => { c.ellipse(22, 46, 21, 16, .35, 0, 7); });
      ctxFill(x, base, c => { c.ellipse(27, 23, 24, 15, -.25, 0, 7); }); ctxFill(x, base, c => { c.ellipse(20, 45, 16, 11, .35, 0, 7); });
      if (veins) { x.strokeStyle = edge; x.lineWidth = 1.5; for (const [tx, ty] of [[52, 12], [56, 24], [50, 34], [36, 56], [24, 60]]) { x.beginPath(); x.moveTo(2, 32); x.lineTo(tx, ty); x.stroke(); } }
      for (const [sx, sy, r] of [[50, 16, 3], [54, 26, 2.5], [44, 34, 2], [34, 54, 2.5]]) ctxFill(x, spot, c => { c.arc(sx, sy, r, 0, 7); });
    };
    const glassWing = (tint, vein) => x => { ctxFill(x, tint, c => { c.ellipse(32, 32, 31, 11, 0, 0, 7); }); x.strokeStyle = vein; x.lineWidth = 1.5; x.beginPath(); x.moveTo(1, 32); x.lineTo(62, 32); x.moveTo(8, 30); x.lineTo(50, 24); x.moveTo(8, 34); x.lineTo(50, 40); x.stroke(); };
    const butterfly = (wing, body, span, pathFn) => ({
      make(g) {
        K.ell(g, body, .016, [1, 1, 2.6], 0, 0, 0); K.ell(g, body, .015, [1, 1, 1], 0, .004, .05); K.feelers(g, body, { z: .06, y: .008, w: .004, len: .05, up: .5, t: .003 });
        flap(g, K.wings(g, wing, { w: span / 2, l: span * .62, y: .006, z: 0 }), 11, .95, .35);
      }, path: pathFn || P.flutter(), r: .5,
    });
    const beetle = (shell, under, len, opts = {}) => ({
      make(g) {
        const y = len * .32;
        K.ell(g, under, len * .5, [.6, .32, .95], 0, y * .8, 0);                               // belly
        for (const sx of [-1, 1]) K.ell(g, shell, len * .5, [.36, .42, .72], sx * len * .14, y, -len * .1);   // the two wing cases, a seam between them
        K.ell(g, opts.thorax || shell, len * .26, [1, .75, .8], 0, y * .92, len * .32);        // thorax
        K.ell(g, under, len * .16, [1, .8, .9], 0, y * .8, len * .5);                           // head
        K.legs(g, under, { z0: -len * .2, z1: len * .3, w: len * .2, y: y * .5, reach: len * .27, t: len * .03 });
        K.feelers(g, under, { z: len * .56, y: y * .9, w: len * .05, len: len * .35, t: len * .03 });
        if (opts.spots) for (const [sx, sz] of opts.spots) K.ell(g, 0x1A1614, len * .07, [1, .4, 1], sx * len, y + len * .15, sz * len);
        if (opts.horns) for (const sx of [-1, 1]) { K.rod(g, under, [sx * len * .07, y * .8, len * .58], [sx * len * .2, y * 1.1, len * .88], len * .06); K.rod(g, under, [sx * len * .2, y * 1.1, len * .88], [sx * len * .06, y * 1.2, len * 1.02], len * .05); }
        if (opts.extra) opts.extra(g, len, y);
      }, path: opts.path || P.crawl(.6, .18), r: .4,
    });
    const hummer = (stripeA, stripeB, len, fat, wingTint, pathFn) => ({   // bees, wasps, flies
      make(g) {
        for (let i = 0; i < 3; i++) K.ell(g, i % 2 ? stripeB : stripeA, len * .3 * fat, [1, 1, .75], 0, 0, -len * .3 + i * len * .17 - (i === 0 ? len * .05 : 0));
        K.ell(g, stripeB, len * .22 * fat, [1, 1, 1], 0, .005, len * .22); K.ell(g, 0x1A1614, len * .15, [1, .95, .9], 0, 0, len * .4);
        K.legs(g, 0x1A1614, { z0: 0, z1: len * .25, w: len * .1, y: -len * .1, reach: len * .28, t: len * .035 });
        flap(g, K.wings(g, glassWing(wingTint, 'rgba(60,60,70,.9)'), { w: len * .8, l: len * .36, y: len * .2 * fat, z: len * .12, tilt: -.35 }), 46, .5, .1);
      }, path: pathFn || P.hover(), r: .45,
    });
    const crab = (shell, claw, w, hermit) => ({
      make(g) {
        const y = w * .32;
        K.ell(g, shell, w * .5, [1, .42, .72], 0, y, 0);
        for (const sx of [-1, 1]) {
          for (let i = 0; i < 4; i++) { const z = -w * .22 + i * w * .13; K.rod(g, shell, [sx * w * .4, y, z], [sx * w * .72, y + w * .16, z], w * .05); K.rod(g, shell, [sx * w * .72, y + w * .16, z], [sx * w * .9, 0, z + w * .03], w * .04); }
          K.rod(g, claw, [sx * w * .3, y, w * .25], [sx * w * .5, y + w * .05, w * .52], w * .09);
          const c = K.ell(g, claw, w * (sx > 0 ? .2 : .14), [1, .7, 1.2], sx * w * .52, y + w * .07, w * .64); (g.userData.claws = g.userData.claws || []).push(c);
          K.rod(g, shell, [sx * w * .14, y + w * .12, w * .3], [sx * w * .16, y + w * .34, w * .34], w * .035); K.ell(g, 0x1A1614, w * .05, [1, 1, 1], sx * w * .16, y + w * .37, w * .34);   // an eye on a stalk
        }
        if (hermit) { let r = w * .42, yy = y + w * .3, zz = -w * .12; for (let i = 0; i < 4; i++) { K.ell(g, i % 2 ? 0xE9DCC3 : 0xC98F6B, r, [1, .8, 1], 0, yy, zz); yy += r * .62; zz -= r * .3; r *= .68; } }
      }, path: P.scuttle(hermit ? .5 : 1, hermit ? .25 : .55), side: true, shy: hermit ? 0 : 2.4, r: .55,
      anim: hermit ? null : (b, e) => { const c = b.mesh.userData.claws; if (c) c.forEach((m, i) => { m.rotation.x = Math.sin(e * 2 + i) * .25; }); },
    });
    const lizard = (back, belly, len, eyeBig) => ({
      make(g) {
        const y = len * .07, seg = [];
        K.ell(g, back, len * .075, [1, .8, 1.5], 0, y, len * .36); K.ell(g, belly, len * .06, [1, .5, 1.3], 0, y * .7, len * .36);   // head
        K.eye(g, len * .05, y + len * .035, len * .4, len * (eyeBig ? .026 : .016));
        K.ell(g, back, len * .09, [1, .75, 2.1], 0, y, len * .14); K.ell(g, belly, len * .08, [1, .5, 2], 0, y * .65, len * .14);     // body
        for (let i = 0; i < 5; i++) { const piv = new THREE.Group(); piv.position.set(0, i ? 0 : y, i ? -len * .075 : -len * .0); (i ? seg[i - 1] : g).add(piv); K.ell(piv, back, len * (.062 - i * .011), [1, .8, 1.9], 0, 0, -len * .04); seg.push(piv); }   // the tail, in joints that wave
        g.userData.tail = seg;
        for (const sx of [-1, 1]) for (const z of [len * .25, len * .02]) { K.rod(g, back, [sx * len * .06, y, z], [sx * len * .17, y + len * .03, z + len * .03], len * .028); K.rod(g, back, [sx * len * .17, y + len * .03, z + len * .03], [sx * len * .2, 0, z + len * .07], len * .024); K.ell(g, back, len * .03, [1.3, .3, 1.5], sx * len * .2, .004, z + len * .08); }
      }, path: P.dart(1, .22), shy: 2.6, r: .6,
      anim: (b, e, moving) => { const t = b.mesh.userData.tail; if (t) t.forEach((s, i) => { s.rotation.y = Math.sin(e * (moving ? 14 : 1.2) - i * .9) * (moving ? .32 : .08); }); },
    });
    const bird = (o) => ({
      make(g) {
        const s = o.size, y = s * .55;
        const body = K.ell(g, o.body, s * .36, [.85, .82, 1.25], 0, y, 0); body.rotation.x = -.3;
        K.ell(g, o.belly, s * .3, [.78, .7, 1.05], 0, y - s * .06, s * .06);
        const head = new THREE.Group(); head.position.set(0, y + s * .3, s * .3); g.add(head); g.userData.head = head;
        K.ell(head, o.head || o.body, s * .22, [1, 1, 1], 0, 0, 0); K.eye(head, s * .15, s * .04, s * .14, s * .035);
        const beak = new THREE.Mesh(G.cone, M(o.beak)); beak.scale.set(s * .06, s * (o.beakLen || .2), s * .06); beak.rotation.x = Math.PI / 2; beak.position.set(0, -s * .02, s * (.2 + (o.beakLen || .2) / 2)); head.add(beak);
        if (o.owl) for (const sx of [-1, 1]) { K.ell(head, 0xEADFC8, s * .1, [1, 1, .3], sx * s * .1, s * .03, s * .17); K.ell(head, o.body, s * .05, [.6, 1.6, .6], sx * s * .14, s * .22, 0); }
        const tail = K.ell(g, o.wing, s * .16, [1.1, .25, 1.9], 0, y - s * .02, -s * .5); tail.rotation.x = .35;
        const wings = [-1, 1].map(sign => { const piv = new THREE.Group(); piv.position.set(sign * s * .26, y + s * .1, 0); K.ell(piv, o.wing, s * .3, [.22, .7, 1.3], sign * s * .04, -s * .08, -s * .08); g.add(piv); return { m: piv, sign }; });
        g.userData.birdWings = wings;
        for (const sx of [-1, 1]) { K.rod(g, o.leg, [sx * s * .1, y - s * .2, 0], [sx * s * .1, 0, s * .02], s * .03); K.rod(g, o.leg, [sx * s * .1, .003, -s * .04], [sx * s * .1, .003, s * .14], s * .03); }
      }, path: o.path || P.hop(.9, .7, o.size * .5), shy: o.shy || 3, lift: o.lift || 1.3, r: .7,
      anim: (b, e, moving, up) => {
        const u = b.mesh.userData; if (u.head) u.head.rotation.x = up > .05 ? 0 : Math.max(0, Math.sin(e * 1.7)) ** 6 * .9;   // pecking
        if (u.birdWings) u.birdWings.forEach(w => { w.m.rotation.z = up > .05 ? w.sign * (.2 + Math.sin(e * 22) * 1.0) : 0; });
      },
    });

    // ---- the bugs ----
    L.sunwing = butterfly(wingOf('#E8882E', '#2A1E1A', '#FFF3D6', true), 0x2A1E1A, .24);
    L.blue_morpho = butterfly(wingOf('#3E8DF0', '#131A2E', '#BFE3FF', false), 0x131A2E, .34, P.flutter(1.1, 1.3));
    L.moon_moth = butterfly(wingOf('#F3EFE0', '#CFC9B4', '#B9A8D8', false), 0xF3EAD6, .3);
    L.silk_moth = butterfly(x => { wingOf('#F2E6CF', '#B79B74', '#B79B74', false)(x); ctxFill(x, '#3A2A22', c => { c.arc(34, 22, 6, 0, 7); }); ctxFill(x, '#E9B04A', c => { c.arc(34, 22, 3.5, 0, 7); }); }, 0xE9DCC3, .28, P.flutter(.8, .9));
    L.wind_moth = butterfly(wingOf('#C9D3D6', '#6E7B80', '#FFFFFF', true), 0xAEB8BB, .26, (b, e) => [Math.sin(e * .9) * 1.2, .9 + Math.sin(e * 2.6) * .3, Math.cos(e * .31) * .5]);
    L.snow_moth = butterfly(wingOf('#FFFFFF', '#DCE6EC', '#BFD9E8', false), 0xFFFFFF, .22);
    L.glasswing = butterfly(wingOf('rgba(215,235,240,.99)', '#3A2E28', '#FFFFFF', true), 0x3A2E28, .24);
    L.dragonfly = { make(g) {
        K.ell(g, 0x2F7FA8, .022, [1, 1, 1.6], 0, 0, .06); K.ell(g, 0x1E5F86, .024, [1.1, 1, 1], 0, .004, .11); K.eye(g, .016, .008, .125, .014, 0x7FD0E0);
        for (let i = 0; i < 6; i++) K.ell(g, i % 2 ? 0x2F7FA8 : 0x163F5A, .011, [1, 1, 2.6], 0, 0, .01 - i * .045);   // a long ringed tail
        flap(g, K.wings(g, glassWing('rgba(225,240,245,.99)', 'rgba(40,60,80,.9)'), { w: .2, l: .06, y: .012, z: .07, tilt: -.12 }), 40, .28, .05);
        flap(g, K.wings(g, glassWing('rgba(225,240,245,.99)', 'rgba(40,60,80,.9)'), { w: .18, l: .065, y: .012, z: .02, tilt: .16 }), 40, .28, .0);
      }, path: (b, e) => { const [u] = step(e * .45, 3); return [Math.sin(u * 2.3) * 1.2, .8 + Math.sin(u * 1.1) * .25, Math.cos(u * 1.9) * 1.2]; }, r: .5 };
    L.firefly = { make(g) {
        K.ell(g, 0x2B211F, .02, [1, .8, 1.5], 0, 0, .02); K.ell(g, 0x7A2E22, .014, [1, .8, 1], 0, .002, .055);
        const lamp = new THREE.Mesh(G.sph, new THREE.MeshBasicMaterial({ color: 0xE8F27A })); lamp.scale.set(.02, .018, .028); lamp.position.set(0, -.002, -.03); g.add(lamp);   // its lit tail
        flap(g, K.wings(g, glassWing('rgba(60,50,45,.99)', 'rgba(20,16,14,.9)'), { w: .05, l: .03, y: .012, z: .01, tilt: -.5 }), 50, .5, .2);
      }, path: (b, e) => [Math.sin(e * .7) * .8, 1 + Math.sin(e * 1.3) * .3, Math.cos(e * .5) * .8], r: .45 };
    L.cricket = { make(g) {
        K.ell(g, 0x5C7A3A, .028, [.8, .8, 2], 0, .03, 0); K.ell(g, 0x6F8F4A, .024, [1, 1, 1], 0, .034, .06); K.eye(g, .016, .044, .074, .007);
        for (const sx of [-1, 1]) { K.rod(g, 0x5C7A3A, [sx * .02, .03, -.02], [sx * .05, .085, -.06], .01); K.rod(g, 0x4A6430, [sx * .05, .085, -.06], [sx * .06, 0, -.11], .006); }   // the big jumping legs
        K.legs(g, 0x4A6430, { z0: .01, z1: .05, w: .018, y: .025, reach: .035, n: 2, t: .004 }); K.feelers(g, 0x4A6430, { z: .08, y: .045, w: .006, len: .09, up: .35, t: .003 });
      }, path: P.hop(.7, .55, .35), r: .4 };
    L.terrace_grasshopper = { ...L.cricket, path: P.hop(.9, .45, .6) };
    L.bark_beetle = beetle(0x3E3430, 0x241E1B, .1);
    L.rain_beetle = beetle(0x2F5F72, 0x1B2A30, .1, { thorax: 0x3F7F8A });
    L.stone_beetle = beetle(0x8C8A82, 0x55524C, .12, { path: P.crawl(.4, .13) });
    L.ladybird = beetle(0xD23A2A, 0x1A1614, .07, { thorax: 0x1A1614, spots: [[.14, .05], [-.14, .05], [.16, -.2], [-.16, -.2], [0, -.32]], path: P.crawl(.5, .25, .02) });
    L.stag_beetle = beetle(0x4A2A1E, 0x2A1812, .16, { horns: true, path: P.crawl(.5, .12) });
    L.jewel_scarab = beetle(0x2FAE6A, 0x1F4A3A, .11, { thorax: 0xD9B84A, path: P.crawl(.9, .22) });
    L.lantern_beetle = beetle(0x3A2A22, 0x1A1614, .11, { extra(g, len, y) { const m = new THREE.Mesh(G.sph, new THREE.MeshBasicMaterial({ color: 0xF2A04A })); m.scale.set(len * .2, len * .12, len * .3); m.position.set(0, y + len * .12, -len * .12); g.add(m); } });
    L.cicada = { make(g) {
        K.ell(g, 0x3F4A32, .03, [1, .9, 1.8], 0, .03, 0); K.ell(g, 0x2E3626, .028, [1.2, .9, .8], 0, .032, .055); K.eye(g, .03, .04, .065, .01, 0xB8422E);
        K.legs(g, 0x2E3626, { z0: 0, z1: .05, w: .02, y: .02, reach: .04, t: .004 });
        const w = K.wings(g, glassWing('rgba(225,235,220,.99)', 'rgba(60,70,50,.9)'), { w: .11, l: .045, y: .045, z: .0, tilt: 1.15 }); w.forEach(q => { q.m.rotation.z = -q.sign * .5; });
      }, path: P.stay(.0, 0), r: .45, anim: (b, e) => { b.mesh.scale.setScalar(1 + Math.sin(e * 38) * .025); } };   // (it shivers as it sings)
    L.bumblebee = hummer(0x1A1614, 0xE9B93A, .09, 1.25, 'rgba(235,240,245,.99)');
    L.paper_wasp = hummer(0xE2C23A, 0x2A1E1A, .1, .7, 'rgba(220,200,160,.99)', P.hover(1.1, .7));
    L.dawn_mayfly = { make(g) {   // a little cloud of them, rising and falling
        const flies = [];
        for (let i = 0; i < 7; i++) { const f = new THREE.Group(); K.ell(f, 0xE9E2C8, .008, [1, 1, 3], 0, 0, 0); for (const sx of [-1, 1]) K.rod(f, 0xE9E2C8, [0, 0, -.02], [sx * .01, .01, -.06], .002);
          K.wings(f, glassWing('rgba(245,245,235,.99)', 'rgba(150,150,130,.9)'), { w: .035, l: .02, y: .005, z: .01, tilt: -.2 }).forEach(w => { w.m.rotation.z = -w.sign * .9; }); g.add(f); flies.push(f); }
        g.userData.flies = flies;
      }, path: P.stay(.9, .1), still: true, r: .7,
      anim: (b, e) => { b.mesh.userData.flies.forEach((f, i) => { const a = e * .6 + i * .9; f.position.set(Math.sin(a * 1.3 + i) * .28, ((e * .35 + i * .37) % 1) * .8 - .4, Math.cos(a + i * 2) * .28); f.rotation.y = a; }); } };
    L.water_strider = { make(g) { K.ell(g, 0x2A2A26, .012, [1, .6, 3.2], 0, .02, 0); for (const sx of [-1, 1]) for (const [z, r] of [[.03, .09], [-.005, .12], [-.03, .1]]) { K.rod(g, 0x2A2A26, [sx * .008, .02, z], [sx * r * .5, .035, z * 2], .003); K.rod(g, 0x2A2A26, [sx * r * .5, .035, z * 2], [sx * r, 0, z * 3.2], .003); } },
      path: (b, e) => { const [u] = step(e * 1.1, 5); return [Math.sin(u * 1.7) * .7, 0, Math.cos(u * 2.3) * .7]; }, r: .5 };
    L.glow_worm = { make(g) { for (let i = 0; i < 6; i++) K.ell(g, i < 4 ? 0x5A4A3A : 0x9FE86A, .014 - i * .001, [1, .8, 1], 0, .012, .04 - i * .017);
        const t = new THREE.Mesh(G.sph, new THREE.MeshBasicMaterial({ color: 0xB6FF7A })); t.scale.set(.014, .011, .02); t.position.set(0, .012, -.05); g.add(t); },
      path: P.crawl(.15, .1), r: .45 };
    L.glass_snail = { make(g) {
        K.ell(g, 0xE7DCC8, .03, [.9, .5, 2.6], 0, .014, .03); for (const sx of [-1, 1]) { K.rod(g, 0xE7DCC8, [sx * .01, .02, .09], [sx * .02, .06, .11], .005); K.ell(g, 0x2B211F, .006, [1, 1, 1], sx * .02, .063, .11); }
        K.ell(g, 0xD9605A, .016, [1, 1, 1], 0, .075, -.01);                                                             // its heart, seen through the shell
        const sh = new THREE.Mesh(G.sph, bugMats.snailShell); sh.scale.set(.05, .062, .062); sh.position.set(0, .075, -.01); g.add(sh);
        const sh2 = new THREE.Mesh(G.sph, bugMats.snailShell); sh2.scale.set(.056, .034, .034); sh2.position.set(0, .078, -.012); g.add(sh2);
      }, path: P.crawl(.3, .05), r: .45, anim: (b, e) => { const h = b.mesh.children[5]; if (h) h.scale.setScalar(.016 * (1 + Math.max(0, Math.sin(e * 5)) * .35)); } };
    L.orb_spider = { make(g) {
        const web = new THREE.Mesh(new THREE.CircleGeometry(.42, 16), K._web || (K._web = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = 'rgba(245,245,240,.95)'; x.lineWidth = 1.4;
          for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(i * TAU / 12) * 62, 64 + Math.sin(i * TAU / 12) * 62); x.stroke(); }
          for (let r = 10; r < 62; r += 8) { x.beginPath(); for (let i = 0; i <= 12; i++) { const a = i * TAU / 12, q = r + (i % 2) * 2; x[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * q, 64 + Math.sin(a) * q); } x.stroke(); }
          return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .75, side: THREE.DoubleSide, depthWrite: false }); })()));
        g.add(web); noInk.add(web);
        const s = new THREE.Group(); g.add(s); g.userData.spider = s;
        K.ell(s, 0xE2C23A, .028, [1, 1.3, .8], 0, -.02, .02); K.ell(s, 0x1A1614, .016, [1, 1, .8], 0, .02, .02); for (const y of [-.035, -.015]) K.ell(s, 0x1A1614, .03, [.9, .12, .82], 0, y, .02);
        for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const a = -.9 + i * .6; K.rod(s, 0x1A1614, [sx * .012, .015, .02], [sx * (.04 + Math.cos(a) * .03), .015 + Math.sin(a) * .06, .03], .004); K.rod(s, 0x1A1614, [sx * (.04 + Math.cos(a) * .03), .015 + Math.sin(a) * .06, .03], [sx * (.06 + Math.cos(a) * .06), .015 + Math.sin(a) * .11, .02], .003); }
      }, path: P.stay(1.05, .015), still: true, r: .8, anim: (b, e) => { b.mesh.userData.spider.position.y = Math.sin(e * .23) > .93 ? -.12 : 0; } };
    L.bark_mantis = { make(g) {
        K.ell(g, 0x6A5644, .018, [1, 1, 3.4], 0, .07, -.02); const th = K.ell(g, 0x6A5644, .012, [1, 1, 3], 0, .1, .07); th.rotation.x = -.6;
        K.ell(g, 0x7A6650, .018, [1.5, .9, .8], 0, .13, .1); K.eye(g, .022, .135, .105, .008);
        for (const sx of [-1, 1]) { K.rod(g, 0x6A5644, [sx * .01, .1, .08], [sx * .03, .15, .12], .008); K.rod(g, 0x6A5644, [sx * .03, .15, .12], [sx * .025, .1, .16], .007); }   // folded arms
        K.legs(g, 0x55443A, { z0: -.05, z1: .02, w: .012, y: .07, reach: .07, n: 2, t: .004 });
      }, path: P.stay(0, 0), r: .5, anim: (b, e) => { b.mesh.rotation.z = Math.sin(e * .9) * .06; } };   // (sways like a twig)
    L.ice_louse = { make(g) { for (let i = 0; i < 5; i++) K.ell(g, 0xD8F0FA, .018 - Math.abs(i - 2) * .003, [1.3, .5, .8], 0, .012, .03 - i * .016); K.legs(g, 0xBFE0EE, { z0: -.03, z1: .03, w: .015, y: .01, reach: .025, t: .003 }); }, path: P.crawl(.3, .2), r: .4 };

    // ---- the animals ----
    L.hermit_crab = crab(0xD98A5A, 0xC9643A, .16, true);
    L.ghost_crab = crab(0xEDE3CC, 0xF5EEDD, .2, false);
    L.sand_lizard = lizard(0xB59A62, 0xE6D9B4, .38, false);
    L.rock_gecko = lizard(0x6F7F86, 0xD9DCD2, .3, true);
    L.shore_gull = bird({ size: .3, body: 0xF2F2EE, belly: 0xFFFFFF, wing: 0x8E99A4, beak: 0xE2A93A, leg: 0xE2A93A, beakLen: .3, path: P.hop(.8, .35, .04), lift: 1.8 });
    L.meadow_finch = bird({ size: .15, body: 0xD9B93A, belly: 0xF0E08A, wing: 0x5A5236, head: 0xE2C84A, beak: 0xE9A04A, leg: 0x8A6A4A, shy: 3.5 });
    L.storm_petrel = bird({ size: .2, body: 0x2E2A2A, belly: 0x3A3636, wing: 0x1E1C1C, beak: 0x141212, leg: 0x141212, path: P.stay(0, 0), shy: 2.5, lift: 1 });
    L.cliff_swift = bird({ size: .17, body: 0x2A3440, belly: 0xE9E6DC, wing: 0x1E2630, beak: 0x141212, leg: 0x3A3A3A, path: P.hop(1, 1.1, .1), shy: 4, lift: 2.2 });
    L.night_owl = bird({ size: .42, body: 0x7A5F44, belly: 0xCDB894, wing: 0x5A4634, beak: 0xD9B04A, leg: 0xB89A6A, beakLen: .1, owl: true, path: P.stay(.0, 0), shy: 2.2, lift: 1.6 });
    L.night_owl.anim = (b, e, moving, up) => { const u = b.mesh.userData; u.head.rotation.y = Math.sin(e * .4) * 1.5; u.birdWings.forEach(w => { w.m.rotation.z = up > .05 ? w.sign * (.2 + Math.sin(e * 12) * .9) : 0; }); };
    const furry = (o) => ({ make(g) {
        const s = o.size; K.ell(g, o.fur, s * .5, [.75, .7, 1.1], 0, s * .34, 0); K.ell(g, o.belly, s * .42, [.7, .5, 1], 0, s * .24, s * .03);
        K.ell(g, o.fur, s * .28, [.9, .9, 1.15], 0, s * .4, s * .52); K.ell(g, 0xE9A0A0, s * .05, [1, 1, 1], 0, s * .37, s * .84); K.eye(g, s * .16, s * .5, s * .68, s * .05);
        for (const sx of [-1, 1]) { K.ell(g, o.ear, s * .16, [1, 1, .25], sx * s * .2, s * .68, s * .42); K.ell(g, o.fur, s * .09, [1, .6, 1.4], sx * s * .2, s * .05, s * .3); K.ell(g, o.fur, s * .11, [1, .6, 1.6], sx * s * .22, s * .05, -s * .3); }
        if (o.tail) { const t = K.rod(g, 0xD9A0A0, [0, s * .2, -s * .5], [0, s * .1, -s * 1.3], s * .05); g.userData.mtail = t; }
      }, path: o.path, shy: 3, r: .6 });
    L.field_mouse = furry({ size: .12, fur: 0x9A7A5A, belly: 0xE9DCC3, ear: 0xD9A8A0, tail: true, path: P.dart(1, .45) });
    L.rock_pika = furry({ size: .2, fur: 0x8A8072, belly: 0xD9D0BE, ear: 0x6A6258, tail: false, path: P.hop(.8, .5, .08) });
  })();
  // ---- icons for what the creatures give and what's made of it (240's itemIcon) ----
  (() => {
    const I = UI.itemIcons;
    const bottle = (liquid, shine) => (g, fill) => {
      fill('#B88A5A', () => g.rect(27, 8, 10, 8));
      fill('#DCEBEA', () => { g.moveTo(26, 16); g.lineTo(38, 16); g.lineTo(38, 24); g.bezierCurveTo(52, 30, 50, 56, 32, 56); g.bezierCurveTo(14, 56, 12, 30, 26, 24); g.closePath(); });
      g.lineWidth = 0; g.fillStyle = liquid; g.beginPath(); g.moveTo(17, 38); g.lineTo(47, 38); g.bezierCurveTo(47, 52, 40, 54, 32, 54); g.bezierCurveTo(24, 54, 17, 52, 17, 38); g.fill();
      g.fillStyle = shine; for (const [x, y, r] of [[26, 44, 2.2], [36, 48, 1.6], [34, 42, 1.2]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      g.lineWidth = 3;
    };
    I.glow_dust = (g, fill) => { fill('#8A7A5A', () => { g.moveTo(14, 52); g.quadraticCurveTo(32, 30, 50, 52); g.closePath(); }); g.lineWidth = 2; for (const [x, y, r] of [[32, 40, 5], [24, 47, 3.5], [40, 47, 3.5], [30, 26, 2.5], [40, 20, 2], [22, 18, 1.8]]) fill('#E8F27A', () => g.arc(x, y, r, 0, 7)); g.lineWidth = 3; };
    I.chitin = (g, fill) => { fill('#5A3A2A', () => g.ellipse(32, 34, 20, 14, -.5, 0, 7)); g.beginPath(); g.moveTo(18, 44); g.lineTo(46, 24); g.stroke(); fill('#8A5A3A', () => g.ellipse(27, 28, 5, 3, -.5, 0, 7)); };
    I.wing_scales = (g, fill) => { fill('#E8882E', () => { g.moveTo(12, 50); g.bezierCurveTo(10, 20, 36, 8, 54, 14); g.bezierCurveTo(50, 34, 34, 48, 12, 50); }); g.lineWidth = 2; for (const [x, y] of [[44, 18], [40, 26], [32, 34]]) fill('#FFF3D6', () => g.arc(x, y, 2.6, 0, 7)); g.lineWidth = 3; };
    I.silk = (g, fill) => { fill('#F4EFE2', () => g.ellipse(32, 32, 20, 13, -.6, 0, 7)); g.lineWidth = 1.6; for (const d of [-8, -3, 2, 7]) { g.beginPath(); g.moveTo(18 + d, 42 + d * .2); g.quadraticCurveTo(32 + d, 30, 46 + d * .6, 20 + d * .5); g.stroke(); } g.lineWidth = 3; };
    I.feather = (g, fill) => { fill('#F2F2EE', () => { g.moveTo(14, 52); g.bezierCurveTo(14, 30, 34, 10, 52, 10); g.bezierCurveTo(52, 30, 36, 48, 14, 52); }); g.lineWidth = 2; g.beginPath(); g.moveTo(10, 56); g.lineTo(48, 14); g.stroke(); g.lineWidth = 3; };
    I.venom = bottle('#D9C23A', '#FFF3A0');
    I.glass_shell = (g, fill) => { fill('#CFE6EA', () => g.arc(32, 34, 19, 0, 7)); g.lineWidth = 2.2; g.beginPath(); for (let a = 0; a < 11; a += .2) { const r = 1.5 * a; g[a ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * r, 34 + Math.sin(a) * r); } g.stroke(); g.lineWidth = 3; };
    const tail = col => (g, fill) => fill(col, () => { g.moveTo(10, 50); g.bezierCurveTo(22, 54, 40, 46, 54, 14); g.bezierCurveTo(44, 30, 30, 40, 12, 40); g.closePath(); });
    I.lizard_tail = tail('#B59A62'); I.roast_tail = tail('#7A4A2A');
    I.glow_tonic = bottle('#B6E86A', '#F6FFD0'); I.scale_tea = bottle('#E8A85A', '#FFE9C8'); I.sting_draught = bottle('#D96A3A', '#FFD0A8'); I.glass_elixir = bottle('#8FD8F0', '#FFFFFF');
    I.beetle_brittle = (g, fill) => { fill('#C98A3A', () => { g.moveTo(10, 40); g.lineTo(30, 16); g.lineTo(54, 26); g.lineTo(44, 50); g.lineTo(20, 52); g.closePath(); }); g.lineWidth = 2; for (const [x, y] of [[26, 32], [38, 30], [32, 42], [42, 40]]) fill('#3E2A20', () => g.ellipse(x, y, 4, 2.5, .5, 0, 7)); g.lineWidth = 3; };
    I.feather_lure = I.feather; I.silk_rope = I.silk; I.glow_oil = I.glow_dust;
  })();
  // ---- icons for what the night folk leave (flag nightfolk) ----
  (() => {
    const I = UI.itemIcons;
    I.heartwood = (g, fill) => { fill('#6A4A2E', () => g.ellipse(32, 34, 21, 15, -.3, 0, 7)); g.lineWidth = 2; for (const r of [14, 9, 4]) { g.beginPath(); g.ellipse(32, 34, r, r * .7, -.3, 0, 7); g.stroke(); } fill('#B8402A', () => g.arc(32, 34, 2.5, 0, 7)); g.lineWidth = 3; };
    I.shuck_fang = (g, fill) => { fill('#EFE8D6', () => { g.moveTo(22, 12); g.bezierCurveTo(40, 14, 44, 36, 36, 56); g.bezierCurveTo(30, 40, 24, 28, 22, 12); }); fill('#2A2226', () => g.ellipse(26, 13, 9, 5, .3, 0, 7)); };
    I.grave_silver = (g, fill) => { fill('#C9D2D6', () => g.arc(32, 32, 19, 0, 7)); g.lineWidth = 2; g.beginPath(); g.arc(32, 32, 13, 0, 7); g.stroke(); g.beginPath(); g.moveTo(32, 22); g.lineTo(32, 42); g.moveTo(24, 29); g.lineTo(40, 29); g.stroke(); fill('#5E8A6A', () => g.ellipse(44, 44, 5, 3, .6, 0, 7)); g.lineWidth = 3; };
    I.fetch_mask = (g, fill) => { fill('#F4F0E6', () => { g.moveTo(32, 8); g.bezierCurveTo(52, 10, 52, 44, 32, 58); g.bezierCurveTo(12, 44, 12, 10, 32, 8); }); };
    I.ward_charm = (g, fill) => { g.beginPath(); g.arc(32, 22, 16, Math.PI, 0); g.stroke(); fill('#6A4A2E', () => g.arc(32, 34, 8, 0, 7)); for (const sx of [-1, 1]) fill('#EFE8D6', () => { g.moveTo(32 + sx * 6, 40); g.lineTo(32 + sx * 16, 42); g.lineTo(32 + sx * 9, 58); g.closePath(); }); };
    const bottle = (liquid) => (g, fill) => { fill('#B88A5A', () => g.rect(27, 8, 10, 8)); fill('#DCEBEA', () => { g.moveTo(26, 16); g.lineTo(38, 16); g.lineTo(38, 24); g.bezierCurveTo(52, 30, 50, 56, 32, 56); g.bezierCurveTo(14, 56, 12, 30, 26, 24); g.closePath(); }); g.fillStyle = liquid; g.beginPath(); g.moveTo(17, 38); g.lineTo(47, 38); g.bezierCurveTo(47, 52, 40, 54, 32, 54); g.bezierCurveTo(24, 54, 17, 52, 17, 38); g.fill(); };
    I.silver_tonic = bottle('#C9D2D6');
    I.brave_broth = (g, fill) => { fill('#8A5A3A', () => { g.moveTo(10, 30); g.lineTo(54, 30); g.bezierCurveTo(54, 50, 44, 56, 32, 56); g.bezierCurveTo(20, 56, 10, 50, 10, 30); }); fill('#C98A4A', () => g.ellipse(32, 30, 22, 7, 0, 0, 7)); g.lineWidth = 2; for (const x of [24, 32, 40]) { g.beginPath(); g.moveTo(x, 22); g.quadraticCurveTo(x + 4, 16, x, 10); g.stroke(); } g.lineWidth = 3; };
  })();
