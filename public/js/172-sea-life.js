  // ================= Under the sea: reefs, weed and sea creatures (flag seafloor) =================
  // The sea floor has a shape now (world-gen's seaFloor: reef banks, sand, trenches), and this part
  // puts things on it to dive down to (hold Z):
  //  - the reef itself: branching, brain and fan corals in a dozen colours, tube sponges, anemones,
  //    rocks, tall kelp and beds of seagrass, thick on the reef banks and thin on the open sand,
  //    the kelp and grass swaying with the swell. Grown from the island's seed in 8 m cells round
  //    you (so everyone sees the same reef), each kind one instanced mesh. Only scenery: you swim
  //    through it.
  //  - the sea creatures the server puts there (content/bugs.js, `sea`), with models and their own
  //    way of swimming: 171's looks, kept under the surface by 170.
  (() => {
    const on = () => WG.feature('seafloor');
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    // ---- building a model out of parts into one geometry with vertex colours ----
    function build(parts) {
      const pos = [], nrm = [], col = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = V3(), n = V3(), nm = new THREE.Matrix3(), c = new THREE.Color();
      for (const p of parts) {
        const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
        m.compose(V3(...(p.at || [0, 0, 0])), q.setFromEuler(e.set(...(p.rot || [0, 0, 0]))), V3(...(p.s || [1, 1, 1]))); nm.getNormalMatrix(m);
        const P = g.attributes.position, N = g.attributes.normal; c.set(p.col ?? 0xffffff);
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i); const k = p.shade ? .72 + .28 * THREE.MathUtils.clamp(v.y / p.shade, 0, 1) : 1;   // (darker at the foot)
          v.applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
          pos.push(v.x, v.y, v.z); nrm.push(n.x, n.y, n.z); col.push(c.r * k, c.g * k, c.b * k);
        }
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return out;
    }
    const cyl = (r0, r1, h, n = 7, open = false) => { const g = new THREE.CylinderGeometry(r1, r0, h, n, 1, open); g.translate(0, h / 2, 0); return g; };
    const GEO = {
      branch() {   // a branching coral: a stem, three boughs, twigs with knobbed ends
        const parts = [{ geo: cyl(.07, .05, .3), shade: .3 }], r = mulberry32(5);
        for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(), t = .5 + r() * .3;
          parts.push({ geo: cyl(.05, .032, .34), at: [0, .24, 0], rot: [t * Math.cos(a), 0, t * Math.sin(a)] });
          const bx = -Math.sin(a) * Math.sin(t) * .3, bz = Math.cos(a) * Math.sin(t) * .3, by = .24 + Math.cos(t) * .3;
          for (let j = 0; j < 2; j++) { const a2 = a + (j ? .9 : -.9), t2 = .35 + r() * .5;
            parts.push({ geo: cyl(.03, .02, .24), at: [bx * (j ? 1 : .7), by * (j ? 1 : .8), bz * (j ? 1 : .7)], rot: [t2 * Math.cos(a2), 0, t2 * Math.sin(a2)] });
            parts.push({ geo: new THREE.SphereGeometry(.035, 6, 5), at: [bx * (j ? 1 : .7) - Math.sin(a2) * Math.sin(t2) * .24, by * (j ? 1 : .8) + Math.cos(t2) * .24, bz * (j ? 1 : .7) + Math.cos(a2) * Math.sin(t2) * .24], col: 0xFFF2E0 }); }
        }
        return build(parts);
      },
      brain() { const g = new THREE.SphereGeometry(.42, 12, 8), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + .07 * Math.sin(x * 22) * Math.sin(z * 19 + y * 9); P.setXYZ(i, x * k, Math.max(-.05, y * .68 * k), z * k); } g.computeVertexNormals(); return build([{ geo: g, shade: .3 }]); },
      fan() { const parts = [{ geo: cyl(.035, .03, .2) }, { geo: new THREE.CircleGeometry(.55, 12, 0, Math.PI), at: [0, .16, 0], shade: .5 }];
        for (let i = 0; i < 7; i++) { const a = .25 + i * .44; parts.push({ geo: cyl(.014, .008, .52, 4), at: [0, .17, .004], rot: [0, 0, a - Math.PI / 2], col: 0xD8D0C8 }); } return build(parts); },
      tubes() { const parts = []; for (const [x, z, h, r] of [[0, 0, .6, .09], [.14, .05, .42, .07], [-.1, .1, .5, .075], [.03, -.13, .3, .06], [-.13, -.06, .36, .06]]) { parts.push({ geo: cyl(r * .8, r, h, 8, true), at: [x, 0, z], shade: h }); parts.push({ geo: new THREE.RingGeometry(r * .55, r, 8), at: [x, h, z], rot: [-Math.PI / 2, 0, 0], col: 0x4A3A44 }); } return build(parts); },
      anemone() { const parts = [{ geo: cyl(.13, .11, .14, 9), col: 0xC8B0A8 }]; for (let i = 0; i < 14; i++) { const a = i * 2.39996, t = .25 + (i % 3) * .28; parts.push({ geo: cyl(.022, .012, .2 + (i % 2) * .06, 5), at: [Math.sin(a) * .07, .13, Math.cos(a) * .07], rot: [t * Math.cos(a), 0, -t * Math.sin(a)] }); } return build(parts); },
      rock() { const g = new THREE.IcosahedronGeometry(.5, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + .18 * Math.sin(x * 7 + z * 5) + .1 * Math.sin(y * 11); P.setXYZ(i, x * k, y * .62 * k, z * k * .85); } g.computeVertexNormals(); return build([{ geo: g, at: [0, .1, 0] }]); },
      kelp() { const parts = []; for (const [x, z, h, ry] of [[0, 0, 3.6, 0], [.18, .1, 2.8, 1.1], [-.12, .16, 3.1, 2.2]]) { const g = new THREE.PlaneGeometry(.26, h, 1, 10); g.translate(0, h / 2, 0); parts.push({ geo: g, at: [x, 0, z], rot: [0, ry, 0], shade: h }); } return build(parts); },
      grass() { const parts = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, h = .45 + (i % 3) * .2, g = new THREE.PlaneGeometry(.07, h, 1, 3); g.translate(0, h / 2, 0); parts.push({ geo: g, at: [Math.sin(a) * .16, 0, Math.cos(a) * .16], rot: [(i % 2 ? .12 : -.1), a, 0], shade: h }); } return build(parts); },
    };
    const PAL = { coral: [0xFF7FA0, 0xFF9A4A, 0xB07FE0, 0xF2D24A, 0x4AD0C0, 0xE8504A, 0xF2EEE0, 0xFF6FC8], tube: [0xE8A04A, 0xB86FD0, 0xE8D06A, 0x6FB0E0], anemone: [0xFF8FB0, 0x8FE0B0, 0xF2C06A, 0xC08FF0],
      rock: [0x7C7468, 0x8A8274, 0x6A6660], kelp: [0x6A7A2E, 0x5A6E2A, 0x7C8436], grass: [0x4E9A4A, 0x3E8A52, 0x6AA84A] };
    const KIND = { branch: ['coral', 1], brain: ['coral', 1], fan: ['coral', 1], tubes: ['tube', 1], anemone: ['anemone', 1], rock: ['rock', 0], kelp: ['kelp', 2], grass: ['grass', 2] };   // [palette, how much it sways]
    const swayU = { sTime: { value: 0 } };
    const matFor = sway => {
      const m = soft(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
      if (sway) { m.onBeforeCompile = sh => { sh.uniforms.sTime = swayU.sTime;
        sh.vertexShader = 'uniform float sTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          { float ph = 0.0;
            #ifdef USE_INSTANCING
              ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.9;
            #endif
            float k = position.y * position.y * ${sway === 2 ? '0.05' : '0.12'};   // (the swell rocks the top, the foot holds)
            transformed.x += sin(sTime * 1.1 + ph + position.y * 0.9) * k; transformed.z += cos(sTime * 0.8 + ph * 1.3 + position.y * 0.7) * k * 0.7; }`); };
        m.customProgramCacheKey = () => 'sea-sway' + sway; }
      return m;
    };
    const mats = [matFor(0), matFor(1), matFor(2)];
    // ---- what stands in one 8 m cell of sea floor (from the seed: the same for everyone) ----
    const CELL = 8, REACH = 46, cells = new Map(), meshes = {}, dummy = new THREE.Object3D(), tint = new THREE.Color();
    function grow(ci, cj) {
      const r = mulberry32((ci * 92821) ^ (cj * 68917) ^ 0x5ea), list = [], cx = (ci + .5) * CELL, cz = (cj + .5) * CELL;
      if (heightAt(cx, cz) > -1.2) return list;
      const sh = WG.seaShape(cx, cz), n = sh.reef > .5 ? 7 + Math.floor(r() * 6) : sh.trench > .5 ? 1 + Math.floor(r() * 2) : 2 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const x = ci * CELL + r() * CELL, z = cj * CELL + r() * CELL, h = heightAt(x, z), pick = r(), reef = WG.seaShape(x, z).reef;
        if (h > -1.6) continue;
        const kind = reef > .5 ? (pick < .26 ? 'branch' : pick < .42 ? 'brain' : pick < .56 ? 'fan' : pick < .68 ? 'tubes' : pick < .8 ? 'anemone' : pick < .9 ? 'rock' : 'grass')
          : h < -9 ? (pick < .5 ? 'rock' : pick < .8 ? 'tubes' : 'anemone') : (pick < .3 ? 'rock' : pick < .62 ? 'grass' : pick < .85 && h < -3.5 ? 'kelp' : pick < .93 ? 'brain' : 'grass');
        const pal = PAL[KIND[kind][0]], big = kind === 'kelp' ? Math.min(1.4, (-h - 1.2) / 3.4) : .7 + r() * .9;
        list.push([kind, x, groundAt(x, z) - .04, z, r() * 6.283, big, pal[Math.floor(r() * pal.length)]]);
      }
      return list;
    }
    function fill(keys) {
      const by = {}; for (const k of Object.keys(GEO)) by[k] = [];
      for (const key of keys) { let c = cells.get(key); if (!c) { const [ci, cj] = key.split(',').map(Number); cells.set(key, c = grow(ci, cj)); if (cells.size > 1500) cells.delete(cells.keys().next().value); } for (const it of c) by[it[0]].push(it); }
      for (const [kind, list] of Object.entries(by)) {
        let M = meshes[kind];
        if (!M || M.cap < list.length) {
          if (M) { scene.remove(M.mesh); M.mesh.dispose(); }
          const cap = Math.ceil(list.length * 1.4) + 32, mesh = new THREE.InstancedMesh(M ? M.mesh.geometry : GEO[kind](), mats[KIND[kind][1]], cap);
          mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); mesh.frustumCulled = false; mesh.userData.noCull = true; mesh.matrixAutoUpdate = false; mesh.receiveShadow = false;
          scene.add(mesh); M = meshes[kind] = { mesh, cap };
        }
        list.forEach((it, i) => { dummy.position.set(it[1], it[2], it[3]); dummy.rotation.set(0, it[4], 0); dummy.scale.setScalar(it[5]); dummy.updateMatrix(); M.mesh.setMatrixAt(i, dummy.matrix); M.mesh.setColorAt(i, tint.set(it[6])); });
        M.mesh.count = list.length; M.mesh.visible = list.length > 0; M.mesh.instanceMatrix.needsUpdate = true; M.mesh.instanceColor.needsUpdate = true;
      }
    }
    let at = null, shown = 0;
    UI.net.on('welcome', () => { cells.clear(); at = null; });
    UI.onFrame(dt => {
      swayU.sTime.value += dt;
      const live = on() && inGame() && !myCave;
      if (!live) { if (shown) { for (const M of Object.values(meshes)) M.mesh.visible = false; shown = 0; at = null; } return; }
      const cam = Cut.on && Cut.focus ? Cut.focus : { x: px, z: pz }, ci = Math.floor(cam.x / CELL), cj = Math.floor(cam.z / CELL), key = ci + ',' + cj;
      if (key === at) return;
      at = key;
      const keys = [], n = Math.ceil(REACH / CELL);
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j) * CELL <= REACH) keys.push((ci + i) + ',' + (cj + j));
      fill(keys); shown = 1;
    });
    UI.seaLife = { on, count: () => Object.fromEntries(Object.entries(meshes).map(([k, M]) => [k, M.mesh.visible ? M.mesh.count : 0])), cellAt: (x, z) => grow(Math.floor(x / CELL), Math.floor(z / CELL)) };

    // ---- the sea creatures ----
    const L = UI.wildLooks, K = UI.wildKit, pivot = (g, x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); return p; };
    const swim = (r = 1, h = 1.2, sp = .5) => (b, e) => [Math.sin(e * sp) * r, h + Math.sin(e * sp * .6) * h * .3, Math.cos(e * sp * .8) * r];
    const fish = (o) => ({ sea: true, r: .8, path: o.path || swim(1, o.h || 1.1, o.sp || .55),
      make(g) {
        const l = o.len, t = o.tall;
        K.ell(g, o.body, l * .5, [.3, t, 1], 0, 0, 0); if (o.belly) K.ell(g, o.belly, l * .46, [.29, t * .7, .9], 0, -l * .09 * t, l * .02);
        for (const [z, w, c] of o.bands || []) K.ell(g, c, l * .5 * w, [.31, t * 1.02 * Math.sqrt(Math.max(.05, 1 - (z / .5) ** 2)), .3], 0, 0, z * l);
        K.eye(g, l * .1, l * .08 * t, l * .32, l * .045);
        const tail = pivot(g, 0, 0, -l * .45); K.ell(tail, o.fin || o.body, l * .22, [.12, t * 1.5, .9], 0, 0, -l * .14); g.userData.tailFin = tail;
        K.ell(g, o.fin || o.body, l * .2, [.1, t * .9, 1.2], 0, l * .42 * t, -l * .05);                    // the fin along its back
        for (const sx of [-1, 1]) K.ell(g, o.fin || o.body, l * .12, [.12, .7, 1], sx * l * .15, -l * .1 * t, l * .12);
        if (o.beak) K.ell(g, 0xF2E6C8, l * .07, [1, .9, 1], 0, -l * .03, l * .48);
      }, anim: (b, e) => { b.mesh.userData.tailFin.rotation.y = Math.sin(e * 9) * .5; } });
    L.clownfish = fish({ len: .2, tall: .62, body: 0xF28A2A, fin: 0xE2701E, bands: [[.2, 1.03, 0xFFFFFF], [-.08, 1.05, 0xFFFFFF], [-.34, .8, 0xFFFFFF]], h: .7, path: swim(.5, .7, .9) });
    L.blue_tang = fish({ len: .28, tall: .8, body: 0x2F6FE0, fin: 0xF2D23A, bands: [[.05, 1.02, 0x16244A]], h: 1.3 });
    L.parrotfish = fish({ len: .5, tall: .66, body: 0x3FC0A0, belly: 0xF08AB0, fin: 0x3A8AE0, beak: true, h: 1, sp: .35 });
    L.anglerfish = { sea: true, r: .9, path: swim(.6, .9, .25), make(g) {
        K.ell(g, 0x2A2430, .22, [.85, .9, 1.1], 0, 0, 0); K.ell(g, 0x1A141C, .17, [.9, .5, .9], 0, -.09, .12);        // body, and a great underslung jaw
        for (let i = 0; i < 7; i++) { const x = (i - 3) * .04; K.rod(g, 0xF2EEE0, [x, -.03, .24 - Math.abs(x) * .6], [x, .05, .25 - Math.abs(x) * .6], .012); K.rod(g, 0xF2EEE0, [x + .02, .03, .23 - Math.abs(x) * .6], [x + .02, -.04, .24 - Math.abs(x) * .6], .01); }
        K.eye(g, .11, .08, .16, .028, 0xD8E0C0);
        K.rod(g, 0x2A2430, [0, .18, .1], [0, .34, .22], .012); K.rod(g, 0x2A2430, [0, .34, .22], [0, .3, .36], .01);
        const lure = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xFFE08A })); lure.position.set(0, .29, .38); g.add(lure);
        const tail = pivot(g, 0, 0, -.22); K.ell(tail, 0x2A2430, .1, [.15, 1.2, 1], 0, 0, -.06); g.userData.tailFin = tail;
      }, anim: (b, e) => { b.mesh.userData.tailFin.rotation.y = Math.sin(e * 3) * .5; } };
    L.seahorse = { sea: true, r: .8, still: true, path: (b, e) => [Math.sin(e * .3) * .15, .5 + Math.sin(e * .9) * .08, 0], make(g) {
        const c = 0xE8B84A; K.ell(g, c, .05, [.9, 1, 1.1], 0, .3, .02); K.rod(g, c, [0, .29, .05], [0, .26, .14], .022); K.eye(g, .035, .31, .05, .012);
        K.rod(g, c, [0, .35, -.02], [0, .39, -.03], .012);
        const seg = [[.24, 0, .05], [.17, .03, .06], [.1, .04, .055], [.04, .02, .045], [0, -.02, .035], [-.02, -.06, .028], [0, -.09, .022], [.03, -.085, .018]];
        for (const [y, z, r] of seg) K.ell(g, c, r, [.8, 1, 1], 0, y, -z);
        const fin = K.ell(g, 0xF2DC9A, .05, [.15, 1, .7], 0, .15, -.09); g.userData.fin = fin;
      }, anim: (b, e) => { b.mesh.userData.fin.rotation.y = Math.sin(e * 24) * .5; b.mesh.rotation.z = Math.sin(e * .8) * .1; } };
    L.octopus = { sea: true, r: .9, path: (b, e) => [Math.sin(e * .12) * .5, .0, Math.cos(e * .1) * .5], make(g) {
        const c = 0xC8553A; const head = K.ell(g, c, .16, [1, 1.15, 1.2], 0, .2, -.06); g.userData.mantle = head; K.eye(g, .08, .18, .1, .03, 0xF2E6C8); K.eye(g, .085, .18, .115, .014);
        g.userData.arms = [];
        for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .4; let p = pivot(g, Math.sin(a) * .08, .08, Math.cos(a) * .08); p.rotation.y = a; const chain = [];
          for (let j = 0; j < 4; j++) { K.ell(p, j % 2 ? 0xD9705A : c, .045 - j * .008, [1, .8, 1.9], 0, 0, .07); chain.push(p); p = pivot(p, 0, 0, .13); }
          g.userData.arms.push(chain); }
      }, anim: (b, e) => { const u = b.mesh.userData; u.mantle.scale.y = .16 * 1.15 * (1 + Math.sin(e * 1.6) * .08); u.arms.forEach((ch, i) => ch.forEach((p, j) => { if (j) p.rotation.x = -.25 + Math.sin(e * 1.3 + i + j * .9) * .35; })); } };
    L.spiny_lobster = { sea: true, r: .8, path: (b, e) => [Math.sin(e * .2) * .7, 0, Math.cos(e * .16) * .7], make(g) {
        const c = 0xB8452A; K.ell(g, c, .07, [1, .9, 1.9], 0, .07, .05);
        for (let i = 0; i < 5; i++) K.ell(g, i % 2 ? 0xD9683A : c, .058 - i * .006, [1.1, .8, .8], 0, .065 - i * .006, -.08 - i * .05);
        K.ell(g, c, .06, [1.6, .2, 1], 0, .03, -.34);                                                                   // the tail fan
        K.legs(g, 0xD9683A, { z0: -.04, z1: .12, w: .05, y: .05, reach: .11, n: 4, t: .008 });
        for (const sx of [-1, 1]) { K.rod(g, 0xD9683A, [sx * .03, .09, .16], [sx * .16, .2, .42], .007); K.rod(g, 0xD9683A, [sx * .16, .2, .42], [sx * .2, .14, .7], .005); K.ell(g, 0x1A1614, .012, [1, 1, 1], sx * .04, .11, .15); }
      } };
    L.sea_urchin = { sea: true, r: .8, still: true, path: () => [0, 0, 0], make(g) {
        K.ell(g, 0x1E1A22, .09, [1, .8, 1], 0, .08, 0);
        for (let i = 0; i < 34; i++) { const y = 1 - (i / 33) * 1.3, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; K.rod(g, i % 5 ? 0x2A2430 : 0x6A4A7A, [Math.cos(a) * r * .07, .08 + y * .06, Math.sin(a) * r * .07], [Math.cos(a) * r * .24, .08 + y * .2, Math.sin(a) * r * .24], .008); }
      } };
    L.starfish = { sea: true, r: .8, still: true, path: () => [0, 0, 0], make(g) {
        K.ell(g, 0xE8703A, .07, [1, .35, 1], 0, .02, 0);
        for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, arm = K.ell(g, 0xE8703A, .1, [.42, .22, 1.3], Math.sin(a) * .12, .018, Math.cos(a) * .12); arm.rotation.y = a; for (let j = 0; j < 3; j++) K.ell(g, 0xFFD0A0, .012, [1, .6, 1], Math.sin(a) * (.06 + j * .06), .04, Math.cos(a) * (.06 + j * .06)); }
      } };
    L.sea_turtle = { sea: true, r: 1.1, path: swim(1, 1.9, .22), make(g) {
        K.ell(g, 0x5A7A4A, .34, [.85, .38, 1.1], 0, 0, 0); K.ell(g, 0xE0D8A8, .31, [.8, .22, 1.05], 0, -.06, 0);
        for (const [x, z] of [[0, .12], [0, -.1], [.14, .02], [-.14, .02], [.1, -.2], [-.1, -.2], [.1, .22], [-.1, .22]]) K.ell(g, 0x3E5A34, .1, [1, .25, 1], x, .1 - Math.hypot(x, z) * .12, z);   // the plates of its shell
        K.ell(g, 0x7A9A5A, .1, [.9, .8, 1.3], 0, .02, .43); K.eye(g, .07, .05, .5, .02);
        K.ell(g, 0x7A9A5A, .05, [.6, .4, 1.6], 0, -.02, -.4);
        g.userData.flip = [];
        for (const sx of [-1, 1]) { const f = pivot(g, sx * .24, 0, .18); K.ell(f, 0x7A9A5A, .26, [1, .1, .42], sx * .22, 0, -.04); g.userData.flip.push([f, sx, 1]);
          const h = pivot(g, sx * .22, 0, -.24); K.ell(h, 0x7A9A5A, .14, [1, .1, .6], sx * .1, 0, -.04); g.userData.flip.push([h, sx, .5]); }
      }, anim: (b, e) => { for (const [f, sx, k] of b.mesh.userData.flip) f.rotation.z = sx * Math.sin(e * 1.8) * .55 * k; } };
    L.manta_ray = { sea: true, r: 1.4, path: swim(1.05, 2.6, .2), make(g) {
        K.ell(g, 0x1E2A3A, .4, [.9, .2, 1.2], 0, 0, 0); K.ell(g, 0xE8ECEE, .36, [.85, .12, 1.1], 0, -.04, .02);
        g.userData.wings = [];
        for (const sx of [-1, 1]) { const w = pivot(g, sx * .28, 0, 0); K.ell(w, 0x1E2A3A, .5, [1.05, .07, .75], sx * .42, 0, -.02); K.ell(w, 0xE8ECEE, .44, [1, .04, .68], sx * .4, -.03, 0); g.userData.wings.push([w, sx]);
          K.ell(g, 0x1E2A3A, .1, [.4, .35, 1.4], sx * .14, -.02, .5); K.ell(g, 0x0E1218, .025, [1, 1, 1], sx * .24, .03, .34); }
        K.rod(g, 0x1E2A3A, [0, 0, -.45], [0, .02, -1.3], .018);
      }, anim: (b, e) => { for (const [w, sx] of b.mesh.userData.wings) w.rotation.z = sx * Math.sin(e * 1.3) * .42; } };
    L.moon_jelly = { sea: true, r: .9, still: true, path: (b, e) => [Math.sin(e * .15) * .4, 1.6 + Math.sin(e * .25) * .9, Math.cos(e * .12) * .4], make(g) {
        const bell = new THREE.Mesh(new THREE.SphereGeometry(.22, 14, 8, 0, 6.283, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xBFE4F8, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false })); g.add(bell); noInk.add(bell); g.userData.bell = bell;
        const core = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xF0FBFF, transparent: true, opacity: .8 })); core.position.y = .06; core.scale.y = .5; g.add(core);
        g.userData.tent = [];
        for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, t = pivot(g, Math.sin(a) * .17, .01, Math.cos(a) * .17); K.rod(t, 0xD8ECF8, [0, 0, 0], [0, -.3 - (i % 3) * .1, 0], .01); g.userData.tent.push(t); }
      }, anim: (b, e) => { const u = b.mesh.userData, p = Math.sin(e * 1.6); u.bell.scale.set(1 + p * .12, 1 - p * .14, 1 + p * .12); u.tent.forEach((t, i) => { t.rotation.x = Math.sin(e * 1.6 - .8 + i) * .25; t.rotation.z = Math.cos(e * 1.3 + i) * .2; }); } };

    // ---- icons ----
    const I = UI.itemIcons;
    I.reef_fish = (g, fill) => { fill('#F28A2A', () => g.ellipse(30, 32, 18, 11, 0, 0, 7)); fill('#F28A2A', () => { g.moveTo(46, 32); g.lineTo(58, 22); g.lineTo(58, 42); g.closePath(); }); for (const x of [22, 34]) fill('#FFFFFF', () => g.rect(x, 22, 5, 20)); fill('#1A1614', () => g.arc(18, 29, 1.6, 0, 7)); };
    I.jelly = (g, fill) => { fill('#BFE4F8', () => { g.moveTo(12, 34); g.bezierCurveTo(12, 6, 52, 6, 52, 34); g.closePath(); }); g.lineWidth = 2; for (const x of [18, 26, 34, 42]) { g.beginPath(); g.moveTo(x, 34); g.quadraticCurveTo(x + 5, 46, x, 56); g.stroke(); } g.lineWidth = 3; };
    I.deep_scale = (g, fill) => { fill('#1E2A3A', () => { g.moveTo(32, 8); g.bezierCurveTo(56, 20, 52, 50, 32, 56); g.bezierCurveTo(12, 50, 8, 20, 32, 8); }); g.lineWidth = 2; g.strokeStyle = '#6FA8D8'; for (const r of [10, 18]) { g.beginPath(); g.arc(32, 50, r + 8, -2.4, -.75); g.stroke(); } g.strokeStyle = '#2B211F'; g.lineWidth = 3; };
    I.diver_draught = (g, fill) => { fill('#B88A5A', () => g.rect(27, 8, 10, 8)); fill('#DCEBEA', () => { g.moveTo(26, 16); g.lineTo(38, 16); g.lineTo(38, 24); g.bezierCurveTo(52, 30, 50, 56, 32, 56); g.bezierCurveTo(14, 56, 12, 30, 26, 24); g.closePath(); }); g.fillStyle = '#2F6FB0'; g.beginPath(); g.moveTo(17, 38); g.lineTo(47, 38); g.bezierCurveTo(47, 52, 40, 54, 32, 54); g.bezierCurveTo(24, 54, 17, 52, 17, 38); g.fill(); g.fillStyle = '#DFF2FF'; for (const [x, y, r] of [[26, 46, 2.2], [36, 42, 1.6], [32, 49, 1.3]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
    I.jelly_oil = I.jelly;
  })();
