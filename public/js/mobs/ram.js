  // ---- boss: the White Ram (C6, the Teeth's boss; the "White Ram V3.27" study, part for part) ----
  // An elder mountain that happens to be a ram: a snow-covered torso of overlapping deformed
  // forms, its back an alpine ridge (an off-centre summit, secondary peaks, jagged ridge plates
  // and snow ledges) with a forest growing on it and roots gripping its flanks, exposed rock
  // strata, four column legs sunk in snow, icicles under the snowline; a low ancient head with
  // two glowing almond eyes and open C-shaped horns (chunky ringed segments, snow caught on the
  // ridges, fractures and chips). It paws the snow before a charge (state 'paw'), runs head down
  // ('charge'), and dazed after hitting rock (extra 1) sways with its head low and stars of frost
  // round its horns. Everything that doesn't move on its own is merged into one mesh per material
  // (100-plants-and-rocks.js `bake`).
  {
    const ramM = {
      snow: softShared(0xb8bab5), snow2: softShared(0x929a99), rock: softShared(0x383d3c), rock2: softShared(0x555956),
      horn: softShared(0x827966), hornDark: softShared(0x554f44), wood: softShared(0x342e27), moss: softShared(0x344132),
      ice: soft(0x8fa9ae, { transparent: true, opacity: .78 }), eye: new THREE.MeshBasicMaterial({ color: 0xffffff }), dark: softShared(0x1e2221),
      daze: new THREE.MeshBasicMaterial({ color: 0xDDEBF4 }),
    };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    function deformSphere(rx, ry, rz, seed = 1, detail = 4) {
      const g = new THREE.IcosahedronGeometry(1, detail), a = g.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const n = 1 + .07 * Math.sin(v.x * 7 + seed) + .045 * Math.sin(v.y * 13 + seed * 2) + .035 * Math.cos(v.z * 17 - seed); a.setXYZ(i, v.x * rx * n, v.y * ry * n, v.z * rz * n); }
      g.computeVertexNormals(); return g;
    }
    // the irregular mountain peaks of its back: cones warped, leaning, ledged and broken
    function peakGeo(radius, height, segments, seed) {
      const g = new THREE.ConeGeometry(radius, height, segments, 5, false), a = g.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i);
        const yn = (v.y + height * .5) / height, ang = Math.atan2(v.z, v.x);
        const radial = 1 + .13 * Math.sin(ang * 2.7 + seed) + .075 * Math.sin(ang * 5.3 - seed * .7) + .045 * Math.cos(v.y * 3.1 + seed * 1.8);
        const upper = Math.max(0, (yn - .38) / .62), leanX = upper * upper * (.34 * Math.sin(seed * 2.1)), leanZ = upper * upper * (.22 * Math.cos(seed * 1.7));
        const shoulderBias = .18 * Math.cos(ang - .55 - seed * .13) * Math.pow(upper, .75), brokenFace = (Math.sin(ang + seed) > .48 && yn > .58) ? -.13 * upper : 0;
        const rr = radial + shoulderBias + brokenFace;
        v.x = v.x * rr + leanX; v.z = v.z * rr + leanZ;
        if (yn > .32 && yn < .52 && Math.cos(ang + seed) > 0) { v.x *= 1.10; v.z *= 1.06; }
        if (yn > .52 && yn < .70 && Math.sin(ang * 1.4 - seed) > .18) { v.x *= 1.07; v.z *= 1.025; }
        if (yn > .76) { const apex = (yn - .76) / .24; v.x += apex * .25 * Math.sin(seed * 1.31); v.z += apex * .15 * Math.cos(seed * .91); if (Math.cos(ang - seed * .2) < -.05) { v.x *= .80; v.z *= .84; } }
        a.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals(); return g;
    }
    function hornBezier(p0, p1, p2, p3, t) {
      const q = 1 - t;
      return V(q * q * q * p0.x + 3 * q * q * t * p1.x + 3 * q * t * t * p2.x + t * t * t * p3.x,
        q * q * q * p0.y + 3 * q * q * t * p1.y + 3 * q * t * t * p2.y + t * t * t * p3.y,
        q * q * q * p0.z + 3 * q * q * t * p1.z + 3 * q * t * t * p2.z + t * t * t * p3.z);
    }

    function buildRam() {
      // Built in the study's own coordinates, each piece into the part that moves with it.
      const body = new THREE.Group(), head = new THREE.Group(), legs = [0, 1, 2, 3].map(() => new THREE.Group());
      let cur = body;
      const mesh = (g, m, p = [0, 0, 0], s = [1, 1, 1]) => { const q = new THREE.Mesh(g, m); q.position.set(...p); q.scale.set(...s); q.castShadow = true; cur.add(q); return q; };
      const tube = (points, r, m, radial = 10) => { const q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.max(24, points.length * 8), r, radial, false), m); q.castShadow = true; cur.add(q); return q; };
      const coneBetween = (a, b, r0, r1, m) => { const d = b.clone().sub(a), q = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 7), m); q.position.copy(a.clone().add(b).multiplyScalar(.5)); q.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); q.castShadow = true; cur.add(q); return q; };
      const tree = (x, y, z, s, lean = 0) => {
        const a = V(x, y, z), b = V(x + lean * s, y + 1.8 * s, z), c = V(x + lean * s * 1.3, y + 2.7 * s, z + .08 * s);
        coneBetween(a, b, .11 * s, .065 * s, ramM.wood); coneBetween(b, c, .07 * s, .025 * s, ramM.wood);
        [[-.8, .6, .2], [.7, .9, -.25], [-.55, 1.3, -.18], [.45, 1.55, .25]].forEach((e, i) => {
          const st = b.clone().lerp(c, .12 + i * .2), en = st.clone().add(V(e[0] * s, e[1] * s, e[2] * s)); coneBetween(st, en, .045 * s, .009 * s, ramM.wood);
          if (i < 2) coneBetween(en, en.clone().add(V(e[0] * .35 * s, .35 * s, -e[2] * s)), .018 * s, .004 * s, ramM.wood);
        });
      };
      const peak = (radius, height, segments, seed, m, pos, scale, ry, rz) => { const q = mesh(peakGeo(radius, height, segments, seed), m, pos, scale); q.rotation.y = ry; q.rotation.z = rz; return q; };

      // the geological torso: overlapping deformed forms, deliberately lopsided
      mesh(deformSphere(2.55, 1.55, 3.15, 1), ramM.snow, [0, 2.85, -.35]);
      mesh(deformSphere(1.85, 1.28, 2.15, 3), ramM.snow, [-1.25, 2.65, .15]);
      mesh(deformSphere(1.7, 1.4, 2.3, 5), ramM.snow, [1.25, 2.85, -.55]);
      mesh(deformSphere(1.65, .8, 1.9, 8), ramM.snow, [.15, 4.0, -1.15]);
      // its back an alpine ridge: broad lower slopes, an off-centre summit, secondary peaks
      mesh(deformSphere(2.35, .72, 2.55, 201, 3), ramM.rock, [-.10, 3.72, -.72]);
      mesh(deformSphere(1.70, .92, 1.72, 202, 3), ramM.snow, [-.72, 4.28, -.82]);
      mesh(deformSphere(1.30, 1.18, 1.28, 203, 3), ramM.rock2, [.18, 4.70, -1.00]);
      peak(1.42, 2.65, 9, 2.4, ramM.rock, [.20, 5.55, -1.08], [1.12, 1, .91], .31, -.105);
      peak(1.12, 1.46, 8, 5.8, ramM.snow, [.02, 6.12, -1.01], [1.13, .94, .84], .34, -.145);
      peak(.92, 1.82, 8, 7.1, ramM.rock2, [-1.28, 4.96, -1.03], [1.12, 1, .88], -.18, -.13);
      peak(.72, .92, 8, 9.4, ramM.snow2, [-1.31, 5.40, -1.01], [1.06, 1, .90], -.12, -.15);
      peak(.78, 1.42, 7, 11.7, ramM.rock, [1.30, 4.60, -1.25], [.91, 1, 1.08], .11, .18);
      // jagged ridge plates tying the peaks into the body, and snow ledges along the ridgeline
      [[-1.75, 4.05, -1.15, .72, .72], [1.72, 3.95, -1.28, .68, .62], [-.78, 4.55, -1.72, .62, .72], [.88, 4.38, -1.78, .58, .66]].forEach((e, i) => {
        const q = mesh(new THREE.ConeGeometry(e[3], e[4] * 1.55, 5), i % 2 ? ramM.rock : ramM.rock2, [e[0], e[1], e[2]]); q.rotation.z = (i % 2 ? 1 : -1) * .32; q.rotation.x = .10;
      });
      for (let i = 0; i < 16; i++) { const a = i / 15 * Math.PI, q = mesh(deformSphere(.32, .09, .48, 230 + i, 2), i % 4 ? ramM.snow : ramM.snow2, [-1.65 + i * .22, 4.35 + Math.sin(a) * 1.48, -.72 - Math.sin(a) * .62]); q.rotation.z = (i - 7.5) * .025; }
      // exposed mountain strata
      mesh(deformSphere(1.2, .8, 1.35, 9, 3), ramM.rock, [-1.72, 2.38, .35]);
      mesh(deformSphere(1.0, .62, 1.1, 11, 3), ramM.rock2, [1.62, 2.2, -.2]);
      mesh(deformSphere(.7, .5, .85, 14, 3), ramM.rock, [.2, 3.65, 1.3]);
      // four column legs sunk in snow (each its own part, to walk and paw)
      [[-1.25, .9, -1.35], [1.15, .9, -1.25], [-1.2, .9, 1.25], [1.12, .9, 1.12]].forEach((p, i) => {
        cur = legs[i]; mesh(deformSphere(.62, .95, .62, 20 + i, 3), i % 2 ? ramM.rock2 : ramM.rock, p); mesh(deformSphere(.72, .3, .9, 30 + i, 2), ramM.snow, [p[0], .22, p[2] + .1]);
      });
      // the low ancient head and muzzle, its almond eyes, horns and scars: all one part
      cur = head;
      mesh(deformSphere(.88, .78, 1.15, 40), ramM.rock2, [0, 2.35, 2.72]);
      mesh(deformSphere(.68, .48, .78, 42), ramM.dark, [0, 2.08, 3.52]);
      mesh(deformSphere(.26, .18, .22, 43, 2), ramM.dark, [0, 2.13, 4.12]);
      for (const sx of [-1, 1]) { const eye = mesh(new THREE.SphereGeometry(.075, 18, 12), ramM.eye, [sx * .31, 2.47, 3.82]); eye.scale.set(1.65, .62, .48); eye.rotation.z = sx * .06; }
      // open C-shaped horns: from the skull up and out round a broad shoulder, down, then back in under the eye
      for (const sx of [-1, 1]) {
        const N = 54, pts = [];
        const p0 = V(sx * .43, 2.78, 3.50), p1 = V(sx * .76, 3.08, 3.42), p2 = V(sx * 1.62, 3.34, 3.25), p3 = V(sx * 1.82, 2.72, 3.20);
        const p4 = V(sx * 1.90, 2.08, 3.23), p5 = V(sx * 1.34, 1.94, 3.38), p6 = V(sx * 1.06, 2.38, 3.48);
        for (let i = 0; i < N; i++) { const t = i / (N - 1); pts.push(t <= .52 ? hornBezier(p0, p1, p2, p3, t / .52) : hornBezier(p3, p4, p5, p6, (t - .52) / .48)); }
        for (let i = 0; i < N - 1; i++) {   // chunky tapered overlapping growth sections, with raised growth collars
          const t = i / (N - 1), p = pts[i], q = pts[i + 1], d = q.clone().sub(p), L = d.length(), R = .315 * (1 - t * .76);
          const seg = mesh(new THREE.CylinderGeometry(R * .90, R * 1.07, L * 1.32, 9), i % 9 === 0 || i % 13 === 0 ? ramM.hornDark : ramM.horn);
          seg.position.copy(p.clone().add(q).multiplyScalar(.5)); seg.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
          if (i > 1 && i < N - 6 && i % 2 === 0) {
            const ridge = mesh(new THREE.CylinderGeometry(R * 1.065, R * 1.065, .060, 9), i % 6 === 0 ? ramM.hornDark : ramM.horn);
            ridge.position.copy(p); ridge.quaternion.setFromUnitVectors(V(0, 1, 0), pts[i + 1].clone().sub(pts[i - 1]).normalize());
          }
        }
        const tipDir = pts[N - 1].clone().sub(pts[N - 3]).normalize(), tip = mesh(new THREE.ConeGeometry(.090, .32, 7), ramM.hornDark);   // the sharp point
        tip.position.copy(pts[N - 1]).add(tipDir.clone().multiplyScalar(.13)); tip.quaternion.setFromUnitVectors(V(0, 1, 0), tipDir);
        const r0 = pts[0]; mesh(deformSphere(.28, .25, .24, 140 + (sx > 0 ? 1 : 0), 3), ramM.hornDark, [r0.x, r0.y, r0.z - .08]).rotation.z = sx * .20;   // rocky root into the skull
        [4, 9, 15, 22].forEach((idx, j) => { const p = pts[idx]; mesh(deformSphere(.25 - j * .025, .065, .18, 180 + idx + (sx > 0 ? 30 : 0), 2), ramM.snow2, [p.x, p.y + .15, p.z + .015]).rotation.z = sx * (.18 + j * .24); });   // snow on the ridges
        [7, 16, 27, 38, 45].forEach((idx, j) => { const p = pts[idx], s = mesh(new THREE.BoxGeometry(.035, .17 - j * .012, .025), ramM.hornDark, [p.x + sx * .06, p.y + .025, p.z + .16]); s.rotation.z = sx * (.35 + j * .23); s.rotation.x = .18; });   // fractures
        [12, 31, 42].forEach((idx, j) => { const p = pts[idx], c = mesh(new THREE.DodecahedronGeometry(.08 - j * .008, 0), ramM.hornDark, [p.x + sx * .10, p.y + .055, p.z + .12]); c.scale.set(1.5, .42, .62); c.rotation.set(idx * .12, sx * .42, idx * .08); });   // chips
      }
      for (let i = 0; i < 4; i++) tube([V(-.34 + i * .2, 2.58, 3.48), V(-.25 + i * .18, 2.35, 3.78), V(-.18 + i * .16, 2.18, 3.9)], .012, ramM.snow2, 5);   // old scars on the face
      cur = body;
      // embedded stones
      for (let i = 0; i < 31; i++) { const a = i * 1.91, r = 1.0 + (i % 8) * .19, q = mesh(new THREE.DodecahedronGeometry(.12 + (i % 5) * .045, 0), i % 3 ? ramM.rock : ramM.rock2, [Math.cos(a) * r, 2.15 + (i % 9) * .22, -.6 + Math.sin(a) * r]); q.rotation.set(i * .31, i * .53, i * .17); }
      // the forest on its back: the hill's silhouette, denser up the slopes, survivors near the summit, clusters on the flanks
      [[-1.65, 4.42, -1.42, .72, -.12], [-.78, 5.20, -1.62, .82, .05], [.78, 5.08, -1.55, .72, .08], [1.62, 4.20, -1.48, .58, .1], [-.25, 4.82, -.12, .48, -.12],
        [-2.02, 3.45, -1.30, .48, -.18], [-1.82, 3.88, -1.58, .60, -.14], [-1.42, 4.65, -1.76, .52, -.10], [-1.12, 5.05, -1.40, .42, -.08], [-.52, 5.48, -1.34, .34, -.04], [.18, 5.62, -1.42, .30, .03],
        [.52, 5.35, -1.72, .38, .05], [1.02, 4.82, -1.74, .50, .09], [1.38, 4.42, -1.30, .54, .12], [1.92, 3.70, -1.18, .46, .17],
        [-1.88, 3.10, -.62, .34, -.20], [-1.48, 3.42, -.30, .40, -.15], [-1.02, 3.68, -.18, .31, -.11], [.72, 3.62, -.22, .32, .10], [1.20, 3.38, -.38, .39, .14], [1.72, 3.04, -.56, .33, .18],
        [-.34, 5.82, -1.18, .22, -.07], [.42, 5.72, -1.24, .20, .06],
        [-1.72, 3.70, 1.18, .36, -.16], [-1.31, 3.96, 1.43, .24, -.11], [-.83, 4.06, 1.52, .31, -.07], [.18, 4.18, 1.57, .20, .02], [.91, 3.91, 1.39, .34, .09], [1.53, 3.54, 1.02, .25, .15],
        [-2.08, 3.18, -.12, .29, -.21], [-1.94, 3.73, -.91, .43, -.16], [-1.53, 4.31, -1.48, .28, -.11], [-1.13, 4.57, -.76, .23, -.08],
        [2.02, 3.12, -.30, .34, .21], [1.72, 3.83, -1.20, .30, .15], [1.25, 4.35, -.64, .22, .10],
        [-1.25, 4.54, -2.08, .30, -.09], [-.61, 5.04, -2.20, .24, -.04], [.38, 5.18, -2.13, .29, .04], [1.09, 4.62, -1.98, .23, .09],
        [-1.46, 3.31, .61, .18, -.14], [-.52, 3.76, .96, .16, -.05], [.67, 3.58, .92, .19, .07], [1.62, 3.03, .36, .17, .17]].forEach(t => tree(...t));
      // roots gripping the body
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, st = V(Math.cos(a) * .45, 4.0, -1.2 + Math.sin(a) * .35), en = V(Math.cos(a) * 1.8, 2.3 + (i % 5) * .35, -.7 + Math.sin(a) * 1.5); tube([st, st.clone().lerp(en, .45).add(V(.15 * Math.sin(i), .2, .1)), en], .025 + (i % 3) * .008, ramM.wood, 6); }
      // icicles under the snowline
      for (let i = 0; i < 30; i++) { const q = mesh(new THREE.ConeGeometry(.035 + (i % 4) * .012, .28 + (i % 7) * .11, 6), ramM.ice, [-2.15 + i * .148, 1.65 + (i % 3) * .08, -1.98 + (i % 4) * .08]); q.rotation.x = Math.PI; }
      // grass and moss tufts
      for (let i = 0; i < 46; i++) { const a = i * 2.27, r = .8 + (i % 9) * .16, x = Math.cos(a) * r, z = -.5 + Math.sin(a) * r, y = 3.62 + (i % 5) * .13; for (let j = 0; j < 3; j++) mesh(new THREE.ConeGeometry(.012, .32 + j * .08, 4), ramM.moss, [x + (j - 1) * .035, y, z]).rotation.z = (j - 1) * .16; }
      return { body, head, legs };
    }

    // Re-parent a part around its pivot (it was built in the study's coordinates).
    const pivot = (part, x, y, z) => { part.children.forEach(c => { c.position.x -= x; c.position.y -= y; c.position.z -= z; }); part.position.set(x, y, z); return part; };
    UI.mobs.register('boss_ram', {
      make() {
        const g = new THREE.Group(), { body, head, legs } = buildRam();
        pivot(head, 0, 2.6, 2.1); body.add(head);   // the neck: the head (and horns) dips forward from here
        [[-1.25, -1.35], [1.15, -1.25], [-1.2, 1.25], [1.12, 1.12]].forEach(([x, z], i) => { pivot(legs[i], x, 1.75, z); body.add(legs[i]); });   // the legs swing from the hip
        bake(head); legs.forEach(l => bake(l)); bake(body, [head, ...legs]);
        const stars = new THREE.Group();   // frost stars round the horns when it's dazed
        for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(.16, 0), ramM.daze); s.position.set(Math.sin(i * 1.26) * 1.9, .9, 1.2 + Math.cos(i * 1.26) * .9); stars.add(s); }
        head.add(stars); stars.visible = false;
        g.add(body);
        g.traverse(m => { if (m.isMesh && m.material !== ramM.eye && m.material !== ramM.daze) m.castShadow = true; });
        g.userData = { body, head, legs, stars };
        return g;
      },
      pose(m, dt, now) {
        const { body, head, legs, stars } = m.mesh.userData, dazed = m.extra === 1;
        const run = m.state === 'charge', paw = m.state === 'paw';
        head.rotation.x = run ? .35 : dazed ? .45 : paw ? .2 : 0;
        body.rotation.z = dazed ? Math.sin(now / 250) * .06 : 0;
        legs.forEach((l, i) => { l.rotation.x = run ? Math.sin(now / 90 + i * 1.6) * .45 : paw && i === 2 ? Math.sin(now / 120) * .45 : 0; });
        stars.visible = dazed; stars.rotation.y = now / 300;
      },
    });
  }
