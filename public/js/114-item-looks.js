  // ================= Held items, remade (flag items2) =================
  // Every item you can hold, as in the "Unknown Island Items" studies: built the way the hand
  // holds them (the fist at the origin, a tool's head hanging down -y; the axe's edge toward -x,
  // the picks' points along z), in the toon-and-ink look. heldModel (120-castaways.js) asks
  // UI.items2.held(key) first; anything else falls back to the old shapes. The shape helpers
  // are shared with the world objects as UI.looks (116-world-looks.js).
  (() => {
  const V3 = THREE.Vector3, PI = Math.PI;
  const rng = s => mulberry32(s);
  const looksMat = new Map();
  const M = (hex, o = {}) => { const k = hex + JSON.stringify(o); if (!looksMat.has(k)) looksMat.set(k, soft(hex, o)); return looksMat.get(k); };
  const F = (hex, o = {}) => M(hex, Object.assign({ flatShading: true }, o));
  const B = hex => { const k = 'basic' + hex; if (!looksMat.has(k)) looksMat.set(k, new THREE.MeshBasicMaterial({ color: hex })); return looksMat.get(k); };
  // a mesh into g; a slab with [face, edge] materials becomes one mesh per material (so the merge in bake() can take it)
  const P = (g, geo, mat, x = 0, y = 0, z = 0) => {
    let m;
    if (Array.isArray(mat)) {
      m = new THREE.Group();
      for (const gr of geo.groups) {
        const sub = new THREE.BufferGeometry();
        for (const name of Object.keys(geo.attributes)) { const a = geo.attributes[name]; sub.setAttribute(name, new THREE.BufferAttribute(a.array.slice(gr.start * a.itemSize, (gr.start + gr.count) * a.itemSize), a.itemSize)); }
        m.add(new THREE.Mesh(sub, mat[gr.materialIndex]));
      }
      geo.dispose();
    } else m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = true; g.add(m); return m;
  };
  const R = (m, x, y, z) => { m.rotation.set(x, y, z); return m; };
  const S = (m, x, y = x, z = x) => { m.scale.set(x, y, z); return m; };
  const cyl = (r0, r1, h, s = 8) => new THREE.CylinderGeometry(r0, r1, h, s);
  const ball = (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
  const torus = (r, t, a = PI * 2) => new THREE.TorusGeometry(r, t, 6, 16, a);
  const along = (m, d) => { m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d); return m; };

  // a tapered tube along a smooth curve (handles, cords, stems, bow limbs); r may be a function of 0..1
  function tubeGeo(pts, r0, r1 = r0, seg = 18, rad = 7) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)));
    const geo = new THREE.TubeGeometry(curve, seg, 1, rad, false), pos = geo.attributes.position, c = new V3(), v = new V3();
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, c); const r = typeof r0 === 'function' ? r0(i / seg) : r0 + (r1 - r0) * i / seg;
      for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, v.x, v.y, v.z); }
    }
    return geo;
  }
  function stick(g, pts, r0, r1, mat, seg, rad) {
    const m = P(g, tubeGeo(pts, r0, r1, seg, rad), mat);
    const ra = typeof r0 === 'function' ? r0(0) : r0, rb = typeof r0 === 'function' ? r0(1) : (r1 == null ? r0 : r1);
    P(g, ball(ra, 7, 5), mat, ...pts[0]); P(g, ball(rb, 7, 5), mat, ...pts[pts.length - 1]);   // round the ends off
    return m;
  }
  // a flat shape pushed out into a slab with bevelled edges (blades, heads, leaves); give it [face, edge] materials
  function slab(draw, depth, bevel = .004, curveSeg = 10) {
    const s = new THREE.Shape(); draw(s);
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: curveSeg });
    geo.translate(0, 0, -depth / 2); return geo;
  }
  // faceted rock: each corner pushed in or out (rocks, ores, flint, ice, amber)
  function rockGeo(r, detail, seed, amt = .25, st = [1, 1, 1]) {
    const geo = new THREE.IcosahedronGeometry(r, detail), pos = geo.attributes.position, rr = rng(seed), seen = new Map();
    for (let i = 0; i < pos.count; i++) {
      const key = pos.getX(i).toFixed(4) + ',' + pos.getY(i).toFixed(4) + ',' + pos.getZ(i).toFixed(4);
      let k = seen.get(key); if (k === undefined) { k = 1 + (rr() - .5) * 2 * amt; seen.set(key, k); }
      pos.setXYZ(i, pos.getX(i) * k * st[0], pos.getY(i) * k * st[1], pos.getZ(i) * k * st[2]);
    }
    geo.computeVertexNormals(); return geo;
  }
  // a smooth lumpy blob (clay, fur, fruit)
  function lump(r, seed, amt = .12, st = [1, 1, 1], w = 18, h = 12) {
    const geo = new THREE.SphereGeometry(r, w, h), pos = geo.attributes.position, a = rng(seed)() * 9, v = new V3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); const n = v.clone().normalize();
      const k = 1 + amt * Math.sin(n.x * 3.1 + a) * Math.sin(n.y * 2.7 + a * 1.3) * Math.sin(n.z * 3.4 + a * .7) * 2;
      pos.setXYZ(i, v.x * k * st[0], v.y * k * st[1], v.z * k * st[2]);
    }
    geo.computeVertexNormals(); return geo;
  }
  function roundBox(w, h, d, r, seg = 5) {
    const geo = new THREE.BoxGeometry(w, h, d, seg, seg, seg), p = geo.attributes.position, n = geo.attributes.normal, v = new V3(), c = new V3();
    const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r, cl = (x, m) => Math.max(-m, Math.min(m, x));
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); c.set(cl(v.x, hw), cl(v.y, hh), cl(v.z, hd));
      v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
    }
    return geo;
  }
  // cord wound round a handle hanging down the y axis, from y0 down to y1
  function wrap(g, y0, y1, r, mat, step = .015) {
    for (let y = y0, i = 0; y >= y1 - 1e-4; y -= step, i++) R(P(g, new THREE.TorusGeometry(r, .0062, 5, 14), mat, 0, y, 0), PI / 2 + (i % 2 ? .12 : -.12), 0, 0);
  }
  const leafShape = (L, W) => s => { s.moveTo(0, 0); s.bezierCurveTo(W, L * .2, W * .8, L * .75, 0, L); s.bezierCurveTo(-W * .8, L * .75, -W, L * .2, 0, 0); };

  const C = { handle: 0x8f6a4a, handleDk: 0x5e4434, cord: 0xcdb68a, vine: 0x7d8a4c, leather: 0x6b4a36, stone: 0xa9a193, stoneDk: 0x8a8378,
    flint: 0x4d4954, copper: 0xd9803a, copperHi: 0xf2ad6e, iron: 0x9aa4b0, ironDk: 0x6c7682, ironHi: 0xc9d1da, bronze: 0xc08a4a, bronzeHi: 0xe6b878,
    silver: 0xdde3ea, gem: 0x5fa8d8, leaf: 0x6fa055, leafDk: 0x4f7a3c, cloth: 0xc9473f, bark: 0x6e4f3a, woodEnd: 0xd2ae7e };
  // ---------- the new models ----------
  // Held things are built the way the game holds them: the fist at the origin, a tool's head hanging
  // down -y (the axe's edge facing -x, the picks' points along z), so they can drop straight into 120-castaways.
  function sword(g, o) {
    P(g, cyl(.02, .022, .12, 8), M(o.grip), 0, -.03, 0);
    if (o.wrap) wrap(g, .024, -.084, .023, M(o.wrap), .013);
    o.pommel ? o.pommel(g) : P(g, ball(.03), M(o.metal || C.handleDk), 0, .045, 0);
    o.guard ? o.guard(g) : P(g, roundBox(.15, .024, .042, .008, 3), M(o.metal || C.handleDk), 0, -.1, 0);
    P(g, slab(o.blade, .012, .004), [M(o.col), M(o.edge)], 0, -.112, 0);
    if (o.fuller) for (const z of [-.0105, .0105]) P(g, new THREE.BoxGeometry(.009, o.fullerL, .002), M(o.fuller), 0, -.13 - o.fullerL / 2, z);
  }
  function fish(g, o) {
    const geo = new THREE.SphereGeometry(1, 24, 14), pos = geo.attributes.position, cols = [], ct = new THREE.Color(o.top), cb = new THREE.Color(o.belly), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const t = x < 0 ? .22 + .78 * Math.pow(1 + x, .85) : 1 - .3 * x * x;   // thins toward the tail, blunt head
      c.copy(cb).lerp(ct, THREE.MathUtils.smoothstep(y, -.35, .35)); cols.push(c.r, c.g, c.b);
      pos.setXYZ(i, x * o.L / 2, y * t * o.H / 2, z * t * o.W / 2);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
    const bodyM = M(0xffffff, Object.assign({ vertexColors: true }, o.glass ? { transparent: true, opacity: .55 } : {})), finM = M(o.fin, o.glass ? { transparent: true, opacity: .6, side: THREE.DoubleSide } : { side: THREE.DoubleSide });
    P(g, geo, bodyM);
    const T = o.H * .9;
    P(g, slab(s => { s.moveTo(0, 0); s.lineTo(-T, T * .78); s.quadraticCurveTo(-T * .62, 0, -T, -T * .78); s.lineTo(0, 0); }, .004, .002), finM, -o.L / 2 + .012, 0, 0);
    const D = o.dorsal || o.H * .55;
    P(g, slab(s => { s.moveTo(-o.L * .2, 0); s.quadraticCurveTo(-o.L * .1, D * 1.1, o.L * .08, D * .25); s.lineTo(o.L * .12, 0); s.lineTo(-o.L * .2, 0); }, .003, .0015), finM, -o.L * .05, o.H * .38, 0);
    for (const sz of [-1, 1]) {
      R(P(g, slab(s => { s.moveTo(0, 0); s.quadraticCurveTo(-o.H * .3, -o.H * .25, -o.H * .45, -o.H * .05); s.lineTo(0, 0); }, .002, .001), finM, o.L * .2, -o.H * .15, sz * o.W * .38), 0, sz * .4, 0);
      P(g, ball(o.H * .13, 10, 8), M(0xf4f0e6), o.L * .33, o.H * .1, sz * o.W * .34);
      P(g, ball(o.H * .08, 8, 6), B(0x1d1714), o.L * .345, o.H * .1, sz * (o.W * .34 + o.H * .07));
    }
    if (o.extra) o.extra(g, o);
  }
  function ore(g, seed, base, nug, n = 5, nugM2) {
    P(g, rockGeo(.095, 1, seed, .18, [1.12, .78, 1]), F(base));
    const r = rng(seed + 9);
    for (let i = 0; i < n; i++) {
      const a = r() * PI * 2, up = .15 + r() * .75, d = new V3(Math.cos(a) * Math.sqrt(1 - up * up), up, Math.sin(a) * Math.sqrt(1 - up * up));
      const m = P(g, nug(r, i), i % 3 === 2 && nugM2 ? nugM2 : nug.mat, d.x * .1, d.y * .072, d.z * .1);
      R(m, r() * 3, r() * 3, r() * 3);
    }
  }
  function bucket(g, mat, water) {
    const b = new THREE.Group(); b.position.y = -.345; g.add(b);
    let geo = new THREE.CylinderGeometry(.135, .105, .21, 14, 1, true).toNonIndexed();
    const cols = [], c1 = new THREE.Color(mat === 'iron' ? 0x8e96a0 : 0xa57a55), c2 = new THREE.Color(mat === 'iron' ? 0x7f8792 : 0x936c4a);
    for (let t = 0; t < geo.attributes.position.count / 3; t++) { const c = Math.floor(t / 2) % 2 ? c1 : c2; for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b); }   // staves in two shades
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
    P(b, geo, F(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), 0, .105, 0);
    R(P(b, new THREE.CircleGeometry(.105, 14), M(mat === 'iron' ? 0x6c7682 : 0x7a5a45)), -PI / 2, 0, 0).position.y = .012;
    const hoop = M(mat === 'iron' ? 0x4f5763 : 0x4a3a34);
    for (const [y, r] of [[.035, .11], [.175, .131]]) R(P(b, new THREE.TorusGeometry(r, .009, 5, 22), hoop, 0, y, 0), PI / 2, 0, 0);
    if (mat === 'iron') for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; P(b, ball(.007, 6, 4), M(C.ironHi), Math.cos(a) * .14, .175, Math.sin(a) * .14); }
    P(b, torus(.137, .007, PI), hoop, 0, .2, 0);
    for (const s of [-1, 1]) P(b, new THREE.BoxGeometry(.016, .03, .02), hoop, s * .136, .2, 0);
    R(P(b, cyl(.016, .016, .075, 8), M(C.handle), 0, .337, 0), 0, 0, PI / 2);
    if (water) {
      R(P(b, new THREE.CircleGeometry(.127, 18), M(water === 'sea' ? 0x5e8fa8 : 0x9fd3e6)), -PI / 2, 0, 0).position.y = .185;
      R(P(b, new THREE.RingGeometry(.03, .045, 14), B(0xf4fbff)), -PI / 2, 0, 0).position.set(-.04, .1865, .03);
      if (water === 'sea') R(P(b, new THREE.TorusGeometry(.118, .006, 4, 24), B(0xeef6f8)), PI / 2, 0, 0).position.y = .187;
    }
  }

  const NEW = {
    // tools
    shovel(g) {
      stick(g, [[0, .07, 0], [.012, -.18, 0], [.006, -.36, 0], [0, -.5, 0]], .019, .022, M(C.handle));
      R(P(g, cyl(.014, .014, .11, 6), M(C.handleDk), 0, .08, 0), 0, 0, PI / 2);
      P(g, slab(s => { s.moveTo(-.068, 0); s.lineTo(.068, 0); s.lineTo(.074, -.1); s.quadraticCurveTo(.064, -.16, 0, -.185); s.quadraticCurveTo(-.064, -.16, -.074, -.1); s.lineTo(-.068, 0); }, .016, .005), [F(C.stone), F(C.stoneDk)], 0, -.47, 0);
      P(g, cyl(.03, .027, .06, 8), M(C.handleDk), 0, -.47, 0);
      wrap(g, -.425, -.47, .031, M(C.cord));
    },
    pickaxe(g) {
      stick(g, [[0, .05, 0], [.01, -.2, 0], [0, -.5, 0]], .019, .023, M(C.handle));
      R(P(g, slab(s => { s.moveTo(-.17, .05); s.quadraticCurveTo(-.09, -.045, 0, -.042); s.quadraticCurveTo(.09, -.045, .17, .05); s.quadraticCurveTo(.08, .004, 0, .026); s.quadraticCurveTo(-.08, .004, -.17, .05); }, .04, .008), [F(C.stone), F(C.stoneDk)], 0, -.46, 0), 0, PI / 2, 0);
      wrap(g, -.405, -.43, .028, M(C.vine)); wrap(g, -.49, -.51, .028, M(C.vine));
      for (const z of [-.045, .045]) P(g, new THREE.TorusGeometry(.03, .007, 5, 12), M(C.vine), 0, -.462, z);
    },
    axe(g) {
      stick(g, [[0, .05, 0], [-.012, -.15, 0], [.008, -.33, 0], [0, -.49, 0]], .019, .024, M(C.handle));
      P(g, slab(s => { s.moveTo(.045, .032); s.lineTo(-.035, .028); s.quadraticCurveTo(-.075, .03, -.115, .085); s.lineTo(-.132, .078); s.quadraticCurveTo(-.11, 0, -.132, -.078); s.lineTo(-.115, -.085); s.quadraticCurveTo(-.075, -.03, -.035, -.028); s.lineTo(.045, -.032); s.lineTo(.045, .032); }, .03, .008), [M(C.copper), M(C.copperHi)], 0, -.44, 0);
      wrap(g, -.38, -.405, .026, M(C.cord));
    },
    bronze_pick(g) {   // (the Stairs, C3) a stone pickaxe's shape, cast in bronze, bound in cord
      stick(g, [[0, .05, 0], [.01, -.2, 0], [0, -.5, 0]], .019, .023, M(C.handle));
      R(P(g, slab(s => { s.moveTo(-.18, .045); s.quadraticCurveTo(-.09, -.04, 0, -.038); s.quadraticCurveTo(.09, -.04, .18, .045); s.quadraticCurveTo(.08, .006, 0, .024); s.quadraticCurveTo(-.08, .006, -.18, .045); }, .034, .007), [M(C.bronze), M(C.bronzeHi)], 0, -.46, 0), 0, PI / 2, 0);
      P(g, cyl(.031, .031, .07, 10), M(C.bronze), 0, -.46, 0);
      wrap(g, -.405, -.43, .027, M(C.cord));
    },
    bronze_axe(g) {   // (the Stairs, C3) the copper axe's shape, in bronze
      stick(g, [[0, .05, 0], [-.012, -.15, 0], [.008, -.33, 0], [0, -.49, 0]], .019, .024, M(C.handleDk));
      P(g, slab(s => { s.moveTo(.045, .032); s.lineTo(-.035, .028); s.quadraticCurveTo(-.08, .032, -.125, .095); s.lineTo(-.142, .086); s.quadraticCurveTo(-.118, 0, -.142, -.086); s.lineTo(-.125, -.095); s.quadraticCurveTo(-.08, -.032, -.035, -.028); s.lineTo(.045, -.032); s.lineTo(.045, .032); }, .03, .008), [M(C.bronze), M(C.bronzeHi)], 0, -.44, 0);
      wrap(g, -.38, -.405, .026, M(C.leather));
    },
    ironpick(g) {
      stick(g, [[0, .05, 0], [.008, -.2, 0], [0, -.5, 0]], .019, .023, M(C.handleDk));
      R(P(g, slab(s => { s.moveTo(-.19, .04); s.quadraticCurveTo(-.1, -.028, -.03, -.035); s.lineTo(.03, -.035); s.quadraticCurveTo(.12, -.03, .17, .0); s.lineTo(.172, .03); s.quadraticCurveTo(.1, .004, .03, .024); s.lineTo(-.03, .024); s.quadraticCurveTo(-.1, .004, -.19, .04); }, .032, .006), [M(C.iron), M(C.ironHi)], 0, -.46, 0), 0, PI / 2, 0);
      P(g, cyl(.034, .034, .075, 10), M(C.ironDk), 0, -.46, 0);
      P(g, new THREE.BoxGeometry(.012, .016, .03), M(C.ironDk), 0, -.505, 0);
      wrap(g, .03, -.1, .025, M(C.leather), .014);
    },
    rod(g, shelf) {
      const d = new V3(0, .35, .94).normalize(), at = k => [d.x * k, d.y * k - (k > .6 ? (k - .6) * (k - .6) * .12 : 0), d.z * k];
      stick(g, [[0, -.04, -.11], [0, 0, 0], at(.45), at(.9), at(1.38)], .022, .006, M(C.handle), 26);
      stick(g, [[0, -.035, -.095], [0, .015, .04]], .029, .029, M(0xc9a074), 2, 10);
      R(P(g, cyl(.045, .045, .03, 16), M(0x8c8f94), .05, -.045, .1), 0, 0, PI / 2);
      P(g, ball(.012, 6, 5), M(C.handleDk), .07, -.08, .1);
      for (const k of [.55, .9, 1.2]) { const p = at(k); const m = P(g, new THREE.TorusGeometry(.011, .003, 4, 10), M(C.ironDk), p[0], p[1] - .016, p[2]); along(m, d); m.rotateX(PI / 2); }
      g.userData.tip = new V3(...at(1.38));   // where the fishing line leaves it (393-fishing.js)
      if (!shelf) {
        const t = at(1.38);
        stick(g, [t, [t[0], t[1] - .3, t[2] + .02], [t[0], t[1] - .55, t[2]]], .0018, .0018, M(0xf2efe6), 8, 4);
        P(g, new THREE.SphereGeometry(.024, 10, 6, 0, PI * 2, 0, PI / 2), M(C.cloth), t[0], t[1] - .57, t[2]);
        P(g, new THREE.SphereGeometry(.024, 10, 6, 0, PI * 2, PI / 2, PI / 2), M(0xf4f0e6), t[0], t[1] - .57, t[2]);
      }
    },
    // weapons
    sword_wood(g) { sword(g, { grip: C.handle, wrap: C.cord, col: 0xb98a62, edge: 0xd5aa80,
      guard: g => P(g, roundBox(.13, .024, .04, .009, 3), M(C.handleDk), 0, -.1, 0),
      blade: s => { s.moveTo(-.03, 0); s.lineTo(.03, 0); s.lineTo(.028, -.38); s.quadraticCurveTo(.026, -.44, 0, -.45); s.quadraticCurveTo(-.026, -.44, -.028, -.38); s.lineTo(-.03, 0); } }); },
    sword_bronze(g) { sword(g, { grip: C.leather, wrap: C.handleDk, col: C.bronze, edge: C.bronzeHi,
      pommel: g => P(g, cyl(.03, .03, .016, 12), M(C.bronze), 0, .042, 0),
      guard: g => P(g, slab(s => { s.moveTo(-.075, .014); s.quadraticCurveTo(0, -.03, .075, .014); s.lineTo(.07, -.006); s.quadraticCurveTo(0, -.048, -.07, -.006); s.lineTo(-.075, .014); }, .028, .004), M(C.bronze), 0, -.1, 0),
      blade: s => { s.moveTo(-.02, 0); s.lineTo(.02, 0); s.quadraticCurveTo(.052, -.24, .008, -.44); s.lineTo(0, -.47); s.lineTo(-.008, -.44); s.quadraticCurveTo(-.052, -.24, -.02, 0); } }); },
    sword_iron(g) { sword(g, { grip: C.leather, wrap: 0x4e3628, col: C.iron, edge: C.ironHi, metal: C.ironDk, fuller: C.ironDk, fullerL: .34,
      blade: s => { s.moveTo(-.025, 0); s.lineTo(.025, 0); s.lineTo(.023, -.42); s.lineTo(0, -.49); s.lineTo(-.023, -.42); s.lineTo(-.025, 0); } }); },
    sword_silver(g) { sword(g, { grip: 0x3c4a6e, wrap: 0x2d3858, col: C.silver, edge: 0xffffff, fuller: 0xb9c4d0, fullerL: .4,
      pommel: g => S(P(g, new THREE.OctahedronGeometry(.032), F(C.gem), 0, .05, 0), .9, 1.25, .9),
      guard: g => { P(g, torus(.07, .01, PI), M(C.silver), 0, -.17, 0); P(g, ball(.018), F(C.gem), 0, -.102, 0); },
      blade: s => { s.moveTo(-.02, 0); s.lineTo(.02, 0); s.lineTo(.018, -.46); s.lineTo(0, -.53); s.lineTo(-.018, -.46); s.lineTo(-.02, 0); } }); },
    sword_obsidian(g) {
      sword(g, { grip: C.handleDk, wrap: C.cord, col: 0x4a3628, edge: 0x5e4434,
        guard: g => P(g, roundBox(.12, .028, .046, .01, 3), M(0x3a2a20), 0, -.1, 0),
        blade: s => { s.moveTo(-.035, 0); s.lineTo(.035, 0); s.lineTo(.04, -.4); s.quadraticCurveTo(.035, -.46, 0, -.47); s.quadraticCurveTo(-.035, -.46, -.04, -.4); s.lineTo(-.035, 0); } });
      for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) R(P(g, rockGeo(.024, 0, 30 + i + (sx > 0 ? 9 : 0), .3, [1.35, .75, .45]), F(i % 2 ? 0x2e2b3a : 0x453e5c), sx * .044, -.16 - i * .062, 0), 0, 0, sx * .5);
    },
    spear(g) {
      stick(g, [[0, .3, 0], [.01, -.2, 0], [0, -.72, 0]], .017, .019, M(C.handle));
      P(g, slab(s => { s.moveTo(-.026, 0); s.quadraticCurveTo(-.036, -.07, 0, -.15); s.quadraticCurveTo(.036, -.07, .026, 0); s.lineTo(-.026, 0); }, .012, .005), [F(C.flint), F(0x6a6570)], 0, -.7, 0);
      wrap(g, -.655, -.715, .022, M(C.cord));
      wrap(g, -.56, -.6, .023, M(C.cloth), .013);
      for (const s of [-1, 1]) R(P(g, slab(sh => { sh.moveTo(-.008, 0); sh.lineTo(.008, 0); sh.lineTo(.004, -.09); sh.lineTo(-.006, -.085); sh.lineTo(-.008, 0); }, .002, .001), M(C.cloth, { side: THREE.DoubleSide }), s * .024, -.585, 0), 0, 0, s * .35);
    },
    club(g) {
      const geo = new THREE.CylinderGeometry(1, 1, 1, 10, 16), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = .5 - y, a = Math.atan2(z, x);
        const r = (.023 + .046 * Math.pow(t, 1.6)) * (1 + .16 * Math.sin(a * 3 + y * 18) * t + .08 * Math.sin(a * 5 - y * 31) * t);
        p.setXYZ(i, x * r, .06 - t * .52, z * r);
      }
      geo.computeVertexNormals();
      P(g, geo, M(0x8a6248));
      S(P(g, lump(.068, 4, .12), M(0x8a6248), 0, -.46, 0), 1, .8, 1);
      for (const [x, y, z] of [[.05, -.3, .02], [-.045, -.38, -.03], [.02, -.42, -.06]]) P(g, ball(.018, 8, 6), M(0x5e4434), x, y, z);
      wrap(g, .04, -.08, .026, M(C.leather), .014);
    },
    sling(g) {
      P(g, new THREE.TorusGeometry(.022, .005, 5, 12), M(C.cord), 0, .01, 0);
      for (const s of [-1, 1]) stick(g, [[0, -.01, 0], [s * .03, -.12, .01], [s * .046, -.245, 0]], .0042, .0042, M(C.cord), 10, 4);
      S(P(g, new THREE.SphereGeometry(.052, 12, 6, 0, PI * 2, PI / 2, PI / 2), M(C.leather, { side: THREE.DoubleSide }), 0, -.24, 0), 1, .75, .8);
      P(g, rockGeo(.032, 0, 21, .25), F(C.stone), 0, -.252, 0);
    },
    bow(g) {
      const pts = [[0, .58, -.11], [0, .52, -.155], [0, .35, -.1], [0, .18, -.03], [0, 0, 0], [0, -.18, -.03], [0, -.35, -.1], [0, -.52, -.155], [0, -.58, -.11]];
      P(g, tubeGeo(pts, u => .008 + .014 * (1 - Math.pow(Math.abs(2 * u - 1), 1.4)), null, 40, 7), M(0x6a4e3a));
      stick(g, [[0, .565, -.125], [0, -.565, -.125]], .0022, .0022, M(0xe6dcc2), 2, 4);
      wrap(g, .065, -.065, .024, M(C.leather), .014);
      for (const s of [-1, 1]) P(g, ball(.01, 6, 5), M(C.cord), 0, s * .58, -.11);
    },
    arrow(g) {
      stick(g, [[0, .06, 0], [0, -.6, 0]], .0065, .0065, M(0xc7a57a), 4, 6);
      P(g, slab(s => { s.moveTo(-.016, 0); s.lineTo(.016, 0); s.lineTo(0, -.06); s.lineTo(-.016, 0); }, .006, .003), F(C.flint), 0, -.6, 0);
      for (let i = 0; i < 3; i++) R(P(g, slab(s => { s.moveTo(0, 0); s.lineTo(.026, -.015); s.lineTo(.026, -.075); s.lineTo(0, -.095); s.lineTo(0, 0); }, .002, 0), M(i ? 0xf2ede2 : C.cloth, { side: THREE.DoubleSide }), 0, .04, 0), 0, i * PI * 2 / 3, 0);
      P(g, cyl(.009, .009, .016, 8), M(C.handleDk), 0, .062, 0);
    },
    // gear
    torch(g) {
      const d = new V3(0, .5, .87).normalize(), at = k => [d.x * k, d.y * k, d.z * k];
      stick(g, [at(-.12), at(.1), at(.3)], .022, .026, M(C.handle));
      for (let i = 0; i < 3; i++) { const m = P(g, new THREE.TorusGeometry(.034, .017, 6, 14), M(i % 2 ? 0x6e5240 : 0x8a6a52), ...at(.29 + i * .028)); along(m, d); m.rotateX(PI / 2); }
      P(g, ball(.042), M(0x4a3628), ...at(.355));
      const f = new THREE.Group(); f.position.set(...at(.37)); g.add(f); g.userData.flame = f;
      P(f, new THREE.ConeGeometry(.058, .2, 9), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: .82 }), 0, .09, 0);
      P(f, new THREE.ConeGeometry(.032, .12, 8), B(0xffe9a0), 0, .055, 0);
    },
    crystal_lamp(g) {   // (the Teeth, C6) a silver cage hanging from the fist, crystal glowing cold inside
      P(g, torus(.03, .006), M(C.silver), 0, -.01, 0);
      P(g, cyl(.004, .004, .05, 5), M(C.silver), 0, -.06, 0);
      P(g, cyl(.035, .05, .022, 10), M(C.silver), 0, -.095, 0);
      P(g, cyl(.055, .05, .02, 10), M(0xb9c4d0), 0, -.255, 0);
      for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + PI / 4; P(g, cyl(.004, .004, .15, 4), M(C.silver), Math.cos(a) * .046, -.175, Math.sin(a) * .046); }
      P(g, new THREE.CylinderGeometry(.04, .04, .15, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xcfeefa, transparent: true, opacity: .25, depthWrite: false }), 0, -.175, 0);
      const f = new THREE.Group(); f.position.set(0, -.2, 0); g.add(f); g.userData.flame = f; g.userData.cold = true;
      for (const [x, z, h, r, tx, tz] of [[0, 0, .08, .016, 0, 0], [.014, .006, .055, .011, .25, .4], [-.013, .008, .05, .011, -.2, .35], [.002, -.014, .045, .01, -.4, 0]]) {
        const c = new THREE.Group(); c.position.set(x, -.04, z); c.rotation.set(tx, 0, tz); f.add(c);
        P(c, cyl(r, r, h, 6), B(0xbfeefc), 0, h / 2, 0);
        P(c, new THREE.ConeGeometry(r, r * 1.8, 6), B(0xeafaff), 0, h + r * .9, 0);
      }
    },
    bucket_wood(g) { bucket(g, 'wood', null); },
    bucket_sea(g) { bucket(g, 'wood', 'sea'); },
    bucket_iron(g) { bucket(g, 'iron', 'clean'); },
    oil(g) {
      const prof = [[0, 0], [.05, 0], [.066, .03], [.07, .07], [.06, .11], [.032, .14], [.022, .16], [.027, .174], [.022, .18], [0, .18]].map(([x, y]) => new THREE.Vector2(x, y));
      const j = new THREE.Group(); j.position.y = -.2; g.add(j);
      P(j, new THREE.LatheGeometry(prof, 16), M(0xb8704f));
      R(P(j, new THREE.TorusGeometry(.069, .007, 5, 20), M(0xe0a33a), 0, .075, 0), PI / 2, 0, 0);
      P(j, cyl(.018, .015, .035, 8), M(0xc9a074), 0, .192, 0);
      R(P(j, new THREE.TorusGeometry(.026, .005, 5, 12), M(C.cord), 0, .155, 0), PI / 2, 0, 0);
      S(P(j, ball(.012, 8, 6), M(0xe0a33a), .056, .1, .03), 1, 1.6, 1);
    },
    raft(g) {
      for (const x of [-.066, 0, .066]) {
        R(P(g, cyl(.033, .033, .38, 8), F(C.bark), x, -.12, 0), PI / 2, 0, 0);
        for (const s of [-1, 1]) R(P(g, new THREE.CircleGeometry(.031, 8), M(C.woodEnd), x, -.12, s * .1905), 0, s > 0 ? 0 : PI, 0);
      }
      P(g, cyl(.03, .03, .34, 8), F(0x7a5a45), 0, -.066, 0).rotation.x = PI / 2;
      for (const z of [-.11, .11]) S(P(g, new THREE.TorusGeometry(.11, .008, 5, 22), M(C.cord), 0, -.11, z), 1, .62, 1);
      stick(g, [[-.05, -.06, 0], [0, 0, 0], [.05, -.06, 0]], .007, .007, M(C.cord), 10, 5);
    },
    zipline(g) {
      R(P(g, torus(.03, .007, PI * 1.5), M(C.iron), 0, -.012, 0), 0, 0, PI * .75);
      stick(g, [[0, -.04, 0], [0, -.09, 0]], .006, .006, M(C.iron), 2, 6);
      R(P(g, cyl(.042, .042, .022, 18), M(C.handleDk), 0, -.13, 0), PI / 2, 0, 0);
      P(g, new THREE.TorusGeometry(.042, .006, 5, 20), M(0x3a2a20), 0, -.13, 0);
      for (const z of [-.016, .016]) P(g, new THREE.BoxGeometry(.03, .1, .005), M(C.ironDk), 0, -.115, z);
      const pts = []; for (let i = 0; i <= 64; i++) { const a = i / 64 * PI * 8; pts.push([.085 * Math.cos(a), -.27 + .085 * Math.sin(a), i / 64 * .05 - .025]); }
      P(g, tubeGeo(pts, .008, .008, 160, 6), M(0xc9a97a));
      stick(g, [pts[64], [.1, -.32, .03], [.07, -.4, .02]], .008, .008, M(0xc9a97a), 8, 6);
    },
    fur_cloak(g) {
      P(g, roundBox(.3, .07, .22, .03), M(0x8a6248), 0, -.04, 0);
      P(g, roundBox(.28, .06, .2, .028), M(0x9a7256), 0, .022, -.01);
      const r = rng(77);
      for (let i = 0; i < 9; i++) P(g, lump(.026, i, .2), M(i % 2 ? 0xeee6d6 : 0xe0d6c4), -.13 + i * .0325, -.005 + r() * .01, .1);
      P(g, cyl(.008, .008, .06, 6), M(0xf2ead8), 0, .06, .08).rotation.z = PI / 2;
    },
    bait(g) {
      const prof = [[0, 0], [.045, 0], [.052, .045], [.046, .058], [.05, .066], [.04, .066], [.04, .056], [0, .056]].map(([x, y]) => new THREE.Vector2(x, y));
      P(g, new THREE.LatheGeometry(prof, 16), M(0xb8704f), 0, -.04, 0);
      R(P(g, new THREE.CircleGeometry(.04, 14), M(0x4a3628)), -PI / 2, 0, 0).position.y = .014;
      for (const [x, z, s] of [[-.012, .008, 1], [.014, -.01, -1], [.0, .018, 1]]) stick(g, [[x, .012, z], [x + .01 * s, .04, z], [x - .006 * s, .06, z + .01], [x + .014 * s, .07, z]], .0055, .0045, M(0xd48a8a), 10, 6);
    },
    // food and fish
    berries(g) {
      stick(g, [[0, .07, 0], [.006, .02, 0], [-.008, -.03, 0]], .0045, .004, M(0x5e4434), 8, 5);
      const r = rng(5);
      for (let i = 0; i < 9; i++) { const a = r() * PI * 2, rr = .012 + r() * .022; P(g, ball(.019, 10, 8), M([0xb8355a, 0x8e2a56, 0xd04a5e][i % 3]), Math.cos(a) * rr, -.03 - r() * .05, Math.sin(a) * rr); }
      for (const s of [-1, 1]) R(P(g, slab(leafShape(.07, .03), .003, .001), [M(C.leaf, { side: THREE.DoubleSide }), M(C.leafDk)], 0, .045, 0), .3, 0, s * 1.0);
    },
    coconut(g) {
      S(P(g, rockGeo(.09, 2, 8, .05), F(0x7a5236)), 1, 1.08, 1);
      for (const [x, z] of [[-.014, .02], [.016, .02], [0, -.008]]) P(g, ball(.011, 6, 5), M(0x3e2a1c), x, .093, z);
    },
    strange_fruit(g) {
      const prof = []; for (let i = 0; i <= 16; i++) { const t = i / 16; prof.push(new THREE.Vector2(.07 * Math.pow(Math.sin(PI * t), .8) * (1 - .35 * t) + .001, -.08 + t * .17)); }
      P(g, new THREE.LatheGeometry(prof, 18), M(0x8a4fc4, { emissive: 0x2a0b48 }));
      const pts = []; for (let i = 0; i <= 40; i++) { const t = .06 + i / 40 * .86, a = t * PI * 4, r = .07 * Math.pow(Math.sin(PI * t), .8) * (1 - .35 * t) + .003; pts.push([Math.cos(a) * r, -.08 + t * .17, Math.sin(a) * r]); }
      P(g, tubeGeo(pts, .0045, .0045, 80, 5), M(0xd2b4f4, { emissive: 0x3d1e66 }));
      for (let i = 0; i < 3; i++) R(P(g, slab(leafShape(.05, .02), .003, .001), M(0x4fa08a, { side: THREE.DoubleSide }), 0, .088, 0), .7, i * PI * 2 / 3, 0);
    },
    herbs(g) {
      const r = rng(12);
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * PI * 2, tx = Math.cos(a) * .035, tz = Math.sin(a) * .035;
        stick(g, [[0, -.07, 0], [tx * .3, 0, tz * .3], [tx, .07, tz]], .004, .003, M(0x5b7a3e), 8, 5);
        for (let k = 0; k < 3; k++) { const t = .45 + k * .22; const m = P(g, ball(.018, 8, 6), M(k % 2 ? 0x8fae6a : 0x6f9450), tx * t * 1.2, -.02 + t * .09, tz * t * 1.2); S(m, 1, .35, .6); m.rotation.set(r() * .8, a, .6); }
      }
      for (let k = 0; k < 5; k++) P(g, ball(.008, 6, 4), M(0xf2efe0), .035 + (k % 2) * .008, .075 + k * .004, .008 * (k - 2));
      R(P(g, new THREE.TorusGeometry(.014, .005, 5, 12), M(C.cord), 0, -.03, 0), PI / 2, 0, 0);
    },
    ice(g) {
      P(g, rockGeo(.05, 0, 3, .2), F(0xf4fbff));
      P(g, rockGeo(.09, 1, 2, .22, [1.1, .85, 1]), F(0xbfe3ef, { transparent: true, opacity: .75 }));
    },
    // foraging (flag forage): small things that sit in the palm
    mushroom(g) {
      const one = (x, z, k, cap, spots) => {
        const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(k); g.add(t);
        P(t, new THREE.LatheGeometry([[.022, -.05], [.026, -.03], [.02, .01], [.022, .02]].map(([r, y]) => new THREE.Vector2(r, y)), 10), M(0xefe3c8));
        P(t, cyl(.05, .02, .008, 12), M(0xe6d2b0), 0, .02, 0);
        P(t, new THREE.LatheGeometry([[.05, .018], [.058, .016], [.06, .026], [.052, .04], [.036, .058], [.018, .066], [.001, .068]].map(([r, y]) => new THREE.Vector2(r, y)), 14), M(cap));
        if (spots) for (const [sx, sz, sy] of [[.012, -.01, .068], [-.026, .012, .062], [.022, .03, .056]]) S(P(t, ball(.009, 6, 4), M(0xffffff), sx, sy, sz), 1, .45, 1);
      };
      one(-.02, 0, 1, 0xb8504a, true); one(.045, .02, .75, 0x8a5e3e, false);
    },
    roast_mushroom(g) {
      stick(g, [[0, -.09, 0], [0, .12, 0]], .004, .004, M(0xd2b48a), 2, 5);
      for (const y of [-.02, .03, .08]) S(P(g, ball(.03, 10, 6), M(0x6e4128)), 1.2, .65, 1.2).position.y = y;
    },
    mint(g) {
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * PI * 2, tx = Math.cos(a) * .025, tz = Math.sin(a) * .025;
        stick(g, [[0, -.06, 0], [tx * .4, 0, tz * .4], [tx, .07, tz]], .0035, .003, M(0x5b7a3e), 8, 5);
        for (let k = 0; k < 3; k++) { const t = .35 + k * .25, m = P(g, ball(.017, 8, 6), M(k % 2 ? 0x5fa84e : 0x4a8a3e), tx * t * 1.3, -.02 + t * .09, tz * t * 1.3); S(m, 1, .3, .65); m.rotation.set(.3, a + k, .5); }
        P(g, cyl(.004, .007, .02, 6), M(0xb9a2d8), tx, .08, tz);
      }
      R(P(g, new THREE.TorusGeometry(.012, .004, 5, 12), M(C.cord), 0, -.03, 0), PI / 2, 0, 0);
    },
    seaweed(g) {
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1, pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push([Math.cos(a) * .02 + Math.sin(t * 6 + i) * .02, .06 - t * .16, Math.sin(a) * .02]); }
        stick(g, pts, .012, .006, M([0x5e5a2e, 0x7a6a34, 0x6a6230][i]), 16, 5);
      }
      for (let i = 0; i < 4; i++) S(P(g, ball(.008, 6, 4), M(0x8a7a40), Math.cos(i * 1.7) * .02, -.02 - i * .02, Math.sin(i * 1.7) * .02), 1, .7, 1.2);
    },
    forager_stew(g) {
      const bowl = new THREE.LatheGeometry([[.001, -.04], [.04, -.04], [.065, -.02], [.075, .01], [.072, .012]].map(([r, y]) => new THREE.Vector2(r, y)), 18);
      P(g, bowl, M(0xa57a55, { side: THREE.DoubleSide }));
      R(P(g, new THREE.CircleGeometry(.068, 18), M(0xb06a3a), 0, .004, 0), -PI / 2, 0, 0);
      for (const [x, z, c] of [[-.025, .01, 0x6e4128], [.02, -.015, 0x6e4128], [.005, .028, 0x5e5a2e], [.03, .02, 0x5fa84e]]) S(P(g, ball(.012, 6, 4), M(c), x, .008, z), 1.3, .4, 1);
    },
    seaweed_wrap(g) {
      R(P(g, cyl(.028, .028, .13, 12), M(0x3e4a2a)), 0, 0, PI / 2);
      R(P(g, new THREE.CircleGeometry(.024, 12), M(0xd9a462), .066, 0, 0), 0, PI / 2, 0);
    },
    mint_coconut(g) {
      const half = new THREE.SphereGeometry(.07, 14, 8, 0, PI * 2, PI / 2, PI / 2);
      P(g, half, M(0x7a5238, { side: THREE.DoubleSide }));
      R(P(g, new THREE.CircleGeometry(.066, 16), M(0xf6f2ea), 0, -.006, 0), -PI / 2, 0, 0);
      for (const s of [-1, 1]) S(P(g, ball(.016, 8, 6), M(0x5fa84e), s * .015, 0, .01), 1, .25, .6);
      stick(g, [[.03, -.03, 0], [.05, .09, -.01]], .004, .004, M(0xc9473f), 2, 5);
    },
    seed_cake(g) {
      P(g, cyl(.06, .062, .035, 18), M(0xc9a060));
      P(g, cyl(.058, .058, .004, 18), M(0xe0bc78), 0, .019, 0);
      for (const [x, z] of [[-.02, .01], [.015, -.02], [.025, .02], [-.005, -.03]]) P(g, ball(.011, 8, 6), M(0xd8456a), x, .024, z);
    },
    lute(g) {   // a coconut-shell lute (S9): the bowl at the bottom, the neck up through the fist
      S(P(g, ball(.09, 14, 10), M(0x7a5238)), 1, 1.2, .55).position.set(0, -.12, 0);
      R(P(g, new THREE.CircleGeometry(.03, 12), M(0x3a2418), 0, -.1, .05), 0, 0, 0);
      P(g, new THREE.BoxGeometry(.035, .32, .02), M(0x8a5b36), 0, .1, .02);
      P(g, new THREE.BoxGeometry(.05, .06, .025), M(0x6b442b), 0, .28, .02);
      for (const x of [-.008, .008]) P(g, new THREE.BoxGeometry(.002, .42, .002), M(0xe8d8b0), x, .03, .055);
    },
    seed_shaker(g) { S(P(g, ball(.06, 12, 10), M(0x7a5238)), 1, 1, 1).position.y = .07; P(g, cyl(.012, .015, .1, 6), M(0x8a5b36), 0, -.02, 0); },
    log_drum(g) { R(P(g, cyl(.07, .07, .22, 12), M(0x8a5b36)), 0, 0, PI / 2); P(g, new THREE.BoxGeometry(.14, .012, .02), M(0x3a2418), 0, .068, 0); },
    village_meal(g) { bowlOf(g, [0xa86a35, 0xe0bc78, 0x5fa84e, 0x9a5a2e]); },   // a bowl of Hob's meal (S5)
    scrap(g) {   // tide scrap (S4)
      stick(g, [[-.05, -.03, 0], [.02, .02, 0], [.05, .02, .01]], .005, .004, M(0x8a8f96), 6, 5);
      R(P(g, new THREE.BoxGeometry(.05, .006, .03), M(0xa8603a), .01, -.01, .02), .2, .4, 0);
      R(P(g, torus(.02, .003, PI * 3), M(0xc9ced4), -.02, 0, -.02), PI / 2, 0, 0);
    },
    // foraging, the second lot
    garlic(g) {
      S(P(g, ball(.035, 10, 8), M(0xf4efe2), 0, -.03, 0), 1, .9, 1);
      for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2; stick(g, [[0, -.01, 0], [Math.cos(a) * .01, .04, Math.sin(a) * .01], [Math.cos(a) * .025, .1, Math.sin(a) * .025]], .006, .003, M(0x5e9a48), 8, 4); }
    },
    taro(g) { const m = P(g, lump(.06, 31, .12), M(0x8a6a7a)); S(m, 1, 1.3, 1); P(g, cyl(.012, .016, .03, 6), M(0x6e8e4a), 0, .08, 0); },
    honey(g) {
      P(g, new THREE.LatheGeometry([[.001, -.05], [.04, -.05], [.05, -.02], [.045, .03], [.03, .045], [.032, .055], [.001, .055]].map(([r, y]) => new THREE.Vector2(r, y)), 14), M(0xe8b84a, { transparent: true, opacity: .9 }));
      P(g, cyl(.034, .034, .015, 12), M(0xc9a27a), 0, .06, 0);
    },
    salt(g) { P(g, cyl(.035, .045, .07, 10), M(0xc9a27a)); S(P(g, ball(.036, 10, 6), M(0xf4f2ec), 0, .035, 0), 1, .5, 1); },
    mussels(g) { for (let i = 0; i < 3; i++) R(S(P(g, ball(.022, 8, 6), M(0x2a2c3a), (i - 1) * .03, 0, (i % 2) * .02), .6, .5, 1.4), 0, i * .8, 0); },
    limpets(g) { for (let i = 0; i < 3; i++) P(g, new THREE.ConeGeometry(.025, .022, 10), M(0xb8ae9a), (i - 1) * .035, 0, (i % 2) * .02); },
    egg(g) { S(P(g, ball(.035, 12, 10), M(0xd8e4e6)), 1, 1.3, 1); },
    glowcap(g) { P(g, cyl(.006, .009, .07, 6), B(0xbfe8f2)); S(P(g, ball(.028, 10, 6), B(0x7fe0f0), 0, .035, 0), 1, .6, 1); },
    shrimp(g) { const pts = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * PI * 1.2; pts.push([Math.cos(a) * .035, Math.sin(a) * .035, 0]); } stick(g, pts, .012, .004, M(0xf09a7a), 16, 6); },
    squid_ink(g) { P(g, ball(.04, 10, 8), M(0x2b2a3a)); P(g, cyl(.014, .016, .025, 8), M(0xc9a27a), 0, .045, 0); },
    crab_pot(g) {
      for (const [x, z] of [[-.1, -.08], [.1, -.08], [-.1, .08], [.1, .08]]) P(g, cyl(.006, .006, .15, 4), M(0x8a6a4a), x, 0, z);
      for (const y of [-.07, 0, .07]) for (const [w, d, x, z] of [[.21, .01, 0, -.08], [.21, .01, 0, .08], [.01, .17, -.1, 0], [.01, .17, .1, 0]]) P(g, new THREE.BoxGeometry(w, .01, d), M(0x8a6a4a), x, y, z);
    },
    reef_crab(g) { crabModel(g, 0xd9653a); },
    grilled_crab(g) { crabModel(g, 0xb8402a); },
    squid(g) { squidModel(g, 0xe8a8b8); },
    grilled_squid(g) { squidModel(g, 0xc9805a); stick(g, [[0, -.14, 0], [0, .1, 0]], .004, .004, M(0xd2b48a), 2, 5); },
    pufferfish(g) { pufferModel(g, 0xd8c87a, true); },
    cooked_puffer(g) { pufferModel(g, 0xb8905a, false); },
    sea_eel(g) { const pts = []; for (let i = 0; i <= 12; i++) pts.push([Math.sin(i * .9) * .03, .12 - i * .025, Math.cos(i * .7) * .015]); stick(g, pts, .018, .008, M(0x3e4a4a), 24, 7); },
    grilled_eel(g) { const pts = []; for (let i = 0; i <= 10; i++) pts.push([Math.sin(i * .9) * .025, .1 - i * .022, 0]); stick(g, pts, .016, .008, M(0x6a4028), 20, 6); stick(g, [[0, -.14, .02], [0, .12, .02]], .004, .004, M(0xd2b48a), 2, 5); },
    red_snapper(g) { fish(g, { L: .3, H: .1, W: .065, top: 0xd0483a, belly: 0xf2b0a0, fin: 0xb83a30 }); },   // (the dock's fish, S6)
    sunfish(g) { fish(g, { L: .26, H: .22, W: .05, top: 0xa8b0b8, belly: 0xd8dde2, fin: 0x8a929a }); },
    rainbow_trout(g) { fish(g, { L: .3, H: .075, W: .06, top: 0x7a8a6a, belly: 0xeee4d0, fin: 0x8a9a7a, extra: (g, o) => { R(P(g, new THREE.BoxGeometry(o.L * .7, .012, o.W * 1.02), M(0xe07a8a), 0, 0, 0), 0, 0, 0); } }); },
    golden_koi(g) { fish(g, { L: .28, H: .09, W: .07, top: 0xf0a030, belly: 0xffe08a, fin: 0xf4c060 }); },
    roast_taro(g) { const m = P(g, lump(.06, 31, .12), M(0x6a4a3a)); S(m, 1, 1.3, 1); S(P(g, ball(.035, 8, 6), M(0xf0e6d6), .03, .02, .03), 1, 1, .4); },
    steamed_shellfish(g) { bowlOf(g, [0x2a2c3a, 0xe8a060, 0xb8ae9a, 0xe8a060]); },
    baked_egg(g) { S(P(g, ball(.035, 12, 10), M(0xc9a070)), 1, 1.3, 1); },
    grilled_shrimp(g) { stick(g, [[0, -.12, 0], [0, .12, 0]], .004, .004, M(0xd2b48a), 2, 5); for (const y of [-.05, .02, .09]) R(P(g, new THREE.TorusGeometry(.022, .009, 6, 10, PI * 1.4), M(0xf08a5a), 0, y, 0), 0, PI / 2, 0); },
    fish_taro(g) { plateOf(g, [[0xa86a35, .05, .02, 1.6], [0x6a4a3a, -.04, -.02, 1]]); },
    salted_fish(g) { plateOf(g, [[0xa86a35, 0, 0, 2], [0xffffff, .02, .015, .3], [0xffffff, -.02, -.01, .3]]); },
    garlic_fish(g) { plateOf(g, [[0x8a5228, 0, 0, 2], [0xf4efe2, .05, .03, .5], [0x5e9a48, -.03, .02, .3]]); },
    shell_skewer(g) { stick(g, [[0, -.12, 0], [0, .12, 0]], .004, .004, M(0xc9a27a), 2, 5); for (const [y, c] of [[-.05, 0xe8a060], [0, 0xb8ae9a], [.05, 0xe8a060]]) S(P(g, ball(.02, 8, 6), M(c), 0, y, 0), 1.2, .8, 1.2); },
    honey_cake(g) { P(g, cyl(.06, .062, .035, 18), M(0xc9a060)); P(g, cyl(.058, .058, .006, 18), M(0xe8b84a), 0, .02, 0); for (const [x, z] of [[-.02, .01], [.025, .02]]) P(g, ball(.011, 8, 6), M(0xd8456a), x, .025, z); },
    taro_chips(g) { for (let i = 0; i < 5; i++) R(S(P(g, cyl(.025, .025, .004, 10), M(0xf0d8a0), (i - 2) * .015, i * .006, (i % 2) * .015), 1, 1, .8), .4 * i, 0, .3); },
    seafood_stew(g) { potOf(g, 0xc0603a, [0xd9653a, 0x2a2c3a, 0x5e5a2e]); },
    glow_broth(g) { potOf(g, 0x7fe0f0, [0xbfe8f2, 0xbfe8f2], true); },
    sushi_roll(g) { for (const x of [-.04, 0, .04]) { R(P(g, cyl(.02, .02, .025, 12), M(0x2e3a26), x, 0, 0), PI / 2, 0, 0); R(P(g, cyl(.016, .016, .027, 12), M(0xf4f0e8), x, 0, 0), PI / 2, 0, 0); R(P(g, cyl(.007, .007, .028, 8), M(0xe8907a), x, 0, 0), PI / 2, 0, 0); } },
    ink_rice(g) { plateOf(g, [[0x2b2a3a, 0, 0, 2], [0xc9805a, .01, .01, 1]]); },
    puffer_sashimi(g) { plateOf(g, [[0xf4ece4, .04, 0, .6], [0xf4ece4, -.04, 0, .6], [0xf4ece4, 0, .04, .6], [0xf4ece4, 0, -.04, .6], [0xd9534a, 0, 0, .3]]); },
    honey_tea(g) {
      P(g, new THREE.LatheGeometry([[.001, -.04], [.035, -.04], [.04, .03], [.038, .032]].map(([r, y]) => new THREE.Vector2(r, y)), 14), M(0xd9c09a, { side: THREE.DoubleSide }));
      R(P(g, new THREE.CircleGeometry(.036, 14), M(0xc99a4a), 0, .02, 0), -PI / 2, 0, 0);
      R(P(g, torus(.018, .005, PI * 1.2), M(0xd9c09a), .042, 0, 0), 0, 0, -PI / 2);
    },
    breakfast(g) { plateOf(g, [[0xffffff, -.035, 0, 1], [0xf2b03a, -.035, 0, .4], [0xa86a35, .035, .01, 1.3], [0x6a4a3a, .01, -.04, .7]]); },
    cooked_fish(g) { fish(g, { L: .3, H: .08, W: .065, top: 0xa86a35, belly: 0xd9a462, fin: 0x8a5228, extra: (g, o) => {
      for (const x of [-.07, 0, .07]) R(P(g, new THREE.BoxGeometry(.01, o.H * .95, o.W * 1.04), M(0x5a3418), x, 0, 0), 0, 0, .35);
      stick(g, [[o.L / 2 + .12, -.005, 0], [-o.L / 2 + .02, 0, 0]], .0045, .0045, M(0xd2b48a), 2, 5);
    } }); },
    catfish(g) { fish(g, { L: .42, H: .095, W: .11, top: 0x6e6450, belly: 0xc9bc98, fin: 0x5a5040, extra: (g, o) => {
      for (const s of [-1, 1]) for (const [y, len] of [[-.015, .12], [-.03, .08]]) stick(g, [[o.L * .47, y, s * .02], [o.L * .5 + len * .5, y - .015, s * .07], [o.L * .5 + len * .7, y - .04, s * .1]], .003, .0015, M(0x3e3628), 8, 4);
    } }); },
    glass_carp(g) { fish(g, { L: .3, H: .12, W: .07, top: 0xd8e8ec, belly: 0xf2fafc, fin: 0xcfe2e8, glass: true, extra: (g, o) => {
      stick(g, [[o.L * .3, 0, 0], [0, .005, 0], [-o.L * .42, 0, 0]], .004, .002, M(0xffffff), 8, 5);
      for (let i = 0; i < 6; i++) { const x = o.L * (.18 - i * .07); R(P(g, torus(o.H * .3 * (1 - i * .1), .0018, PI), M(0xffffff), x, 0, 0), 0, PI / 2, PI / 2); }
    } }); },
    silverfin(g) { fish(g, { L: .32, H: .1, W: .06, top: 0x8e9aa8, belly: 0xeef2f6, fin: 0xc9d6e2, dorsal: .1 }); },
    pool_minnow(g) { fish(g, { L: .12, H: .035, W: .026, top: 0x8a9a6a, belly: 0xdedac0, fin: 0x7a8a5a }); },
    lantern_fish(g) { fish(g, { L: .22, H: .09, W: .07, top: 0x2e3446, belly: 0x4a5268, fin: 0x3a4256, extra: (g, o) => {
      stick(g, [[o.L * .2, o.H * .42, 0], [o.L * .4, o.H * .9, 0], [o.L * .62, o.H * .75, 0]], .003, .0022, M(0x3a4256), 10, 4);
      P(g, ball(.016, 10, 8), B(0xfff0a0), o.L * .64, o.H * .7, 0);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) P(g, ball(.005, 6, 4), B(0x9fe8ff), o.L * (.12 - i * .1), -o.H * .12, s * o.W * .44);
    } }); },
    ice_char(g) { fish(g, { L: .34, H: .085, W: .07, top: 0x5e7a86, belly: 0xe9967a, fin: 0xd9826a, extra: (g, o) => {
      const r = rng(4); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) P(g, ball(.0045, 5, 4), M(0xf4f0e6), o.L * (.25 - r() * .55), o.H * (.05 + r() * .25), s * o.W * .43);
    } }); },
    // materials
    wood(g) {
      R(P(g, cyl(.06, .062, .34, 9), F(C.bark)), 0, 0, PI / 2);
      for (const s of [-1, 1]) {
        R(P(g, new THREE.CircleGeometry(.059, 9), M(C.woodEnd), s * .1705, 0, 0), 0, s * PI / 2, 0);
        for (const r of [.022, .04]) R(P(g, new THREE.TorusGeometry(r, .0025, 4, 18), M(0xa9805a), s * .171, 0, 0), 0, PI / 2, 0);
      }
      stick(g, [[.05, .05, 0], [.07, .09, .01], [.085, .11, .01]], .011, .007, F(C.bark), 4, 6);
    },
    hardwood(g) {
      R(P(g, cyl(.058, .058, .34, 8), F(0x4a3226)), 0, 0, PI / 2);
      for (const s of [-1, 1]) {
        R(P(g, new THREE.CircleGeometry(.057, 8), M(0xa8613c), s * .1705, 0, 0), 0, s * PI / 2, 0);
        for (const r of [.016, .03, .044]) R(P(g, new THREE.TorusGeometry(r, .0022, 4, 18), M(0x7a3e24), s * .171, 0, 0), 0, PI / 2, 0);
      }
    },
    stone(g) { P(g, rockGeo(.1, 1, 7, .22, [1.15, .78, 1]), F(C.stone)); },
    flint(g) {
      P(g, rockGeo(.075, 0, 11, .35, [1.4, .6, .8]), F(C.flint));
      P(g, rockGeo(.045, 0, 12, .3, [1, .55, .75]), F(0xd8cfbf), .07, -.004, 0);
    },
    clay(g) {
      P(g, lump(.085, 3, .1, [1.25, .72, 1]), M(0xb8704f));
      for (const x of [-.03, .03]) S(P(g, ball(.024), M(0x93553a), x, .056, .005), 1, .22, 1.25);
    },
    copper(g) { const n = (r) => rockGeo(.026, 0, Math.floor(r() * 99), .3); n.mat = F(C.copper); ore(g, 41, 0x8a8378, n, 6, F(0x5fa88a)); },
    tin(g) { const n = () => new THREE.BoxGeometry(.024, .024, .024); n.mat = F(0xc8ccd0); ore(g, 42, 0x8a8378, n, 7); },
    iron(g) { const n = (r) => rockGeo(.026, 0, Math.floor(r() * 99), .3); n.mat = F(0x5c6470); ore(g, 43, 0x8a5a44, n, 5, F(C.ironHi)); },
    silver(g) {
      const n = (r) => rockGeo(.022, 0, Math.floor(r() * 99), .3); n.mat = F(0xeef3f8); ore(g, 44, 0x7a7670, n, 4);
      stick(g, [[-.09, .02, .05], [-.03, .07, .06], [.04, .06, .05], [.1, .01, .03]], .006, .004, M(0xf4f8fc), 12, 5);
    },
    bricks(g) {
      P(g, roundBox(.16, .05, .08, .008, 3), M(0xa8553e), 0, -.026, 0);
      R(P(g, roundBox(.16, .05, .08, .008, 3), M(0x9a4a36), .025, .026, .008), 0, .22, 0);
      S(P(g, lump(.02, 2, .2), M(0xd8cfbf), -.06, .002, .025), 1.4, .3, 1);
    },
    seeds(g) {
      const r = rng(9);
      for (let i = 0; i < 18; i++) { const a = r() * PI * 2, rr = Math.sqrt(r()) * .05; const m = P(g, ball(.012, 8, 6), M([0xc8a860, 0xa8884a, 0xdcc07a][i % 3]), Math.cos(a) * rr, .01 + (.05 - rr) * .5 + r() * .01, Math.sin(a) * rr); S(m, .8, .6, 1.3); m.rotation.set(r() * 3, r() * 3, 0); }
    },
    flax(g) {
      const r = rng(15);
      for (let i = 0; i < 9; i++) {
        const a = r() * PI * 2, b = r() * .02, top = [Math.cos(a) * (.03 + r() * .03), .13 + r() * .03, Math.sin(a) * (.03 + r() * .03)];
        stick(g, [[Math.cos(a) * b, -.13, Math.sin(a) * b], [0, -.02, 0], top], .0035, .0028, M(0xc9b26a), 10, 4);
        P(g, ball(.011, 8, 6), M(0x6a8fd8), top[0], top[1] + .008, top[2]);
      }
      R(P(g, new THREE.TorusGeometry(.016, .005, 5, 12), M(C.cord), 0, -.02, 0), PI / 2, 0, 0);
    },
    resin(g) {
      const prof = []; for (let i = 0; i <= 14; i++) { const t = i / 14; prof.push(new THREE.Vector2(.045 * Math.pow(Math.sin(PI * Math.min(1, t * 1.15)), .7) * (1 - .55 * t) + .0005, -.04 + t * .1)); }
      P(g, new THREE.LatheGeometry(prof, 16), M(0xb8742a, { transparent: true, opacity: .9 }));
      P(g, ball(.008, 6, 4), B(0xffe3a8), -.015, .01, .03);
    },
    pine_resin(g) {
      P(g, slab(s => { s.moveTo(-.06, -.03); s.lineTo(.06, -.03); s.lineTo(.055, .03); s.lineTo(-.06, .025); s.lineTo(-.06, -.03); }, .012, .003), F(C.bark), 0, 0, -.01);
      S(P(g, lump(.035, 6, .15), M(0xe8c060, { transparent: true, opacity: .88 }), 0, 0, .012), 1.2, .9, .5);
      stick(g, [[-.02, -.01, .03], [.03, .02, .028]], .0025, .002, M(0x3a5948), 2, 4);
    },
    vine_rope(g) {
      const pts = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * PI * 6; pts.push([.068 * Math.cos(a), i / 60 * .04 - .02, .068 * Math.sin(a)]); }
      P(g, tubeGeo(pts, .009, .009, 150, 6), M(C.vine));
      stick(g, [pts[60], [.09, .03, .03], [.12, .025, .07]], .009, .007, M(C.vine), 8, 6);
      R(P(g, slab(leafShape(.04, .016), .002, .001), M(C.leaf, { side: THREE.DoubleSide }), .12, .03, .07), -1.2, 0, -.6);
    },
    giant_leaf(g) {
      const geo = slab(leafShape(.5, .17), .004, 0, 20);
      const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + 1.2 * x * x - .25 * (y - .25) * (y - .25)); }
      geo.computeVertexNormals();
      P(g, geo, [M(C.leaf, { side: THREE.DoubleSide }), M(C.leafDk)], 0, -.2, 0);
      const zf = (x, y) => 1.2 * x * x - .25 * (y - .05) * (y - .05) + .005;   // the front of the cupped leaf
      stick(g, [[0, -.27, zf(0, -.2) - .01], ...[-.2, -.05, .1, .28].map(y => [0, y, zf(0, y) + .002])], .006, .002, M(0x9cc47e), 16, 5);
      for (const y of [-.12, -.03, .06, .15]) for (const s of [-1, 1]) stick(g, [[0, y, zf(0, y) + .002], [s * .05, y + .035, zf(.05, y + .035) + .002], [s * .1, y + .06, zf(.1, y + .06) + .002]], .0025, .0015, M(0x9cc47e), 6, 4);
    },
    pearl(g) { P(g, ball(.035, 14, 10), M(0xF4EEE4, { emissive: 0x4A4640 }), 0, -.02, 0); },
    black_pearl(g) { P(g, ball(.035, 14, 10), M(0x34343E, { emissive: 0x14141C }), 0, -.02, 0); },
    amber(g) {
      S(P(g, ball(.012, 8, 6), M(0x3a2414), 0, 0, 0), 1.6, .8, 1);
      for (const s of [-1, 1]) R(S(P(g, ball(.009, 6, 4), M(0xfff6e0), s * .006, .006, 0), 1.4, .3, .8), 0, 0, s * .6);
      P(g, rockGeo(.05, 1, 19, .12, [1.25, .9, .9]), F(0xe8a03a, { transparent: true, opacity: .72 }));
    },
    crystal(g) {
      P(g, rockGeo(.05, 0, 23, .25, [1.3, .5, 1]), F(C.stoneDk), 0, -.02, 0);
      for (const [x, z, h, r, tx, tz] of [[0, 0, .13, .022, 0, 0], [.03, .01, .09, .016, .1, .5], [-.028, .012, .085, .016, -.1, .45], [.006, -.03, .07, .013, -.5, 0], [-.01, .03, .06, .012, .4, -.2]]) {
        const c = new THREE.Group(); c.position.set(x, -.01, z); c.rotation.set(tx, 0, tz); g.add(c);
        P(c, cyl(r, r, h, 6), F(0xbfe8f2, { emissive: 0x1e4a5a }), 0, h / 2, 0);
        P(c, new THREE.ConeGeometry(r, r * 1.8, 6), F(0xdff6fb, { emissive: 0x1e4a5a }), 0, h + r * .9, 0);
      }
    },
    hare_fur(g) {
      P(g, lump(.1, 5, .1, [1.3, .3, 1], 20, 10), M(0xe6e0d6));
      for (let i = 0; i < 6; i++) S(P(g, lump(.03, i + 50, .2), M(0xd2c8b8), -.08 + i * .03, .022, (i % 2) * .03 - .015), 1.2, .5, 1);
      P(g, lump(.025, 8, .2), M(0xfaf6ee), -.13, .02, 0);
    },
  };

  // the second lot of foraging's shapes: a crab, a squid, a pufferfish, a plate, a bowl and a pot of something
  function crabModel(g, col) {
    S(P(g, ball(.05, 12, 8), M(col)), 1.2, .5, 1);
    for (const sd of [-1, 1]) {
      for (let k = 0; k < 3; k++) stick(g, [[sd * .04, -.005, -.02 + k * .02], [sd * .08, .005, -.025 + k * .025], [sd * .1, -.03, -.03 + k * .03]], .005, .004, M(col), 6, 4);
      stick(g, [[sd * .03, 0, .04], [sd * .05, .01, .07]], .007, .007, M(col), 4, 5); S(P(g, ball(.02, 8, 6), M(col), sd * .055, .012, .085), 1, .7, 1.2);
    }
  }
  function squidModel(g, col) {
    P(g, new THREE.ConeGeometry(.035, .12, 10), M(col), 0, .05, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; stick(g, [[Math.cos(a) * .02, -.01, Math.sin(a) * .02], [Math.cos(a) * .03, -.06, Math.sin(a) * .03], [Math.cos(a) * .02, -.1, Math.sin(a) * .02]], .006, .002, M(col), 8, 4); }
  }
  function pufferModel(g, col, spines) {
    P(g, ball(.05, 12, 10), M(col));
    if (spines) for (let i = 0; i < 18; i++) { const a = i * 2.4, b = Math.acos(1 - 2 * (i + .5) / 18), d = new V3(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)); along(P(g, new THREE.ConeGeometry(.006, .025, 4), M(0x8a7a3a), d.x * .055, d.y * .055, d.z * .055), d); }
    P(g, new THREE.ConeGeometry(.025, .04, 4), M(col), -.06, 0, 0).rotation.z = PI / 2;
  }
  function plateOf(g, bits) {
    P(g, cyl(.08, .07, .012, 20), M(0xf4efe2));
    for (const [c, x, z, k] of bits) S(P(g, ball(.02 * k, 10, 6), M(c), x, .012, z), 1.2, .45, 1);
  }
  function bowlOf(g, cols) {
    P(g, new THREE.LatheGeometry([[.001, -.03], [.03, -.03], [.055, .0], [.06, .02]].map(([r, y]) => new THREE.Vector2(r, y)), 16), M(0xa57a55, { side: THREE.DoubleSide }));
    cols.forEach((c, i) => S(P(g, ball(.016, 8, 6), M(c), Math.cos(i * 1.6) * .025, .012, Math.sin(i * 1.6) * .025), 1.3, .6, 1));
  }
  function potOf(g, soup, bits, glow) {
    P(g, new THREE.LatheGeometry([[.001, -.04], [.05, -.04], [.065, -.01], [.065, .04], [.06, .045]].map(([r, y]) => new THREE.Vector2(r, y)), 18), M(0x5e5a56, { side: THREE.DoubleSide }));
    R(P(g, new THREE.CircleGeometry(.062, 18), glow ? B(soup) : M(soup), 0, .03, 0), -PI / 2, 0, 0);
    bits.forEach((c, i) => S(P(g, ball(.012, 8, 6), M(c), Math.cos(i * 2.1) * .03, .034, Math.sin(i * 2.1) * .03), 1.3, .5, 1));
    for (const sd of [-1, 1]) R(P(g, torus(.015, .004, PI), M(0x3e3a36), sd * .068, .03, 0), 0, PI / 2, 0);
  }
  // fish hang by the tail, lumps of things sit in the palm, tools and gear are held as built
  const FISH = new Set(['catfish', 'glass_carp', 'silverfin', 'pool_minnow', 'lantern_fish', 'ice_char', 'rainbow_trout', 'golden_koi', 'red_snapper', 'sunfish']);
  const AS_BUILT = new Set(['shovel', 'pickaxe', 'axe', 'ironpick', 'bronze_pick', 'bronze_axe', 'rod', 'sword_wood', 'sword_bronze', 'sword_iron', 'sword_silver', 'sword_obsidian', 'spear', 'club', 'sling', 'bow', 'arrow',
    'torch', 'crystal_lamp', 'oil', 'raft', 'zipline', 'fur_cloak', 'bait', 'crab_pot']);
  const box = new THREE.Box3(), mid = new V3();
  function held(key) {
    if (!WG.feature('items2')) return null;
    const g = new THREE.Group();
    if (key.startsWith('bucket:')) { const [, mat, water] = key.split(':'); bucket(g, mat === 'iron' ? 'iron' : 'wood', water && water !== 'none' ? water : null); }
    else if (NEW[key]) NEW[key](g, true);
    else return null;
    const out = new THREE.Group(); out.add(g);
    if (FISH.has(key)) { g.rotation.z = -PI / 2; out.updateMatrixWorld(true); box.setFromObject(g); g.position.y = -box.max.y + .02; }
    else if (!AS_BUILT.has(key) && !key.startsWith('bucket:')) { out.updateMatrixWorld(true); box.setFromObject(g).getCenter(mid); g.position.sub(mid); }
    out.userData.flame = g.userData.flame; out.userData.tip = g.userData.tip; out.userData.cold = g.userData.cold;
    bake(out, [g.userData.flame]);
    return out;
  }
  const broken = new Set();   // (a remade item that fails falls back to the old model, reported once)
  UI.items2 = { held: key => { if (broken.has(key)) return null; try { return held(key); } catch (e) { broken.add(key); console.error(`[items2 ${key}]`, e); return null; } } };
  UI.looks = { V3, PI, rng, M, F, B, P, R, S, cyl, ball, torus, along, tubeGeo, stick, slab, rockGeo, lump, roundBox, wrap, leafShape, C, fish, bucket };
  })();
