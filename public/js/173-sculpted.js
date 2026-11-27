  // ================= Sculpted creatures: the detail pass =================
  // The first models of the sea creatures and the night folk were put together from eggs and
  // rods. These are sculpted: each body is a skin stretched over rings along its spine (so a fish
  // has a fish's outline from the side and from above, a hound a deep chest and a tucked waist),
  // painted ring by ring and round the body (bands, spots, countershading, ribs, bark), with fins,
  // fur, weed and rags as cut-out cards drawn on a canvas (fin rays, tufts, tatters), jaws with
  // rows of teeth, eyes set in sockets, joints at knee and elbow. They replace the earlier looks
  // where they exist (UI.wildLooks, UI.mobs.register) and move with the same code.
  const SC = (() => {
    const skin = soft(0xffffff, { vertexColors: true }), skin2 = soft(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
    const V = (x, y, z) => new THREE.Vector3(x, y, z), _c = new THREE.Color();
    // a skin over rings: rings = [[x, y, z, rx, ry], ...] along the spine; o.col(u, a) -> colour (u 0-1 along,
    // a the angle round: PI/2 the back, -PI/2 the belly); o.shape(a, u) -> a factor on the radius (a ridge, a flat belly)
    function loft(g, rings, o = {}) {
      const n = o.n || 12, R = rings.length, pos = [], col = [], idx = [], T = V(), S = V(), U = V(), up = o.up ? V(...o.up) : null;
      for (let i = 0; i < R; i++) {
        const a0 = rings[Math.max(0, i - 1)], a1 = rings[Math.min(R - 1, i + 1)], r = rings[i];
        T.set(a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]).normalize();
        const ref = up || (Math.abs(T.y) > .92 ? V(0, 0, 1) : V(0, 1, 0));
        S.crossVectors(ref, T).normalize(); U.crossVectors(T, S);
        for (let j = 0; j <= n; j++) {
          const a = j / n * Math.PI * 2, k = o.shape ? o.shape(a, i / (R - 1)) : 1, cx = Math.cos(a) * r[3] * k, cy = Math.sin(a) * r[4] * k;
          pos.push(r[0] + S.x * cx + U.x * cy, r[1] + S.y * cx + U.y * cy, r[2] + S.z * cx + U.z * cy);
          _c.set(o.col ? o.col(i / (R - 1), a) : (o.color ?? 0xffffff)); col.push(_c.r, _c.g, _c.b);
        }
      }
      for (let i = 0; i < R - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }   // (wound so the outside is the front: inside-out, the near side was culled and you saw through to the far eye)
      for (const [i, flip] of [[0, false], [R - 1, true]]) {   // closed at both ends
        const r = rings[i], c = pos.length / 3; pos.push(r[0], r[1], r[2]); _c.set(o.col ? o.col(i ? 1 : 0, 0) : (o.color ?? 0xffffff)); col.push(_c.r, _c.g, _c.b);
        for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; flip ? idx.push(c, a + 1, a) : idx.push(c, a, a + 1); }
      }
      const geo = new THREE.BufferGeometry(); geo.setIndex(idx);
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, o.both ? skin2 : skin); g.add(m); return m;
    }
    const mixHex = (a, b, k) => _c.set(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(k, 0, 1)).getHex();
    const noise3 = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
    // a cut-out card drawn on a canvas (a fin with its rays, a tuft of fur, a rag, a strand of weed), hinged at its root:
    // draw(ctx) on 64 x 64 with the root at the bottom middle; returns the pivot (the card stands up from it along +y)
    const cardMats = new Map();
    // (xAxis: which way the card's width runs; yAxis: which way it stands up from its root)
    const _m4 = new THREE.Matrix4();
    function card(g, id, draw, w, h, at, xAxis, yAxis, o = {}) {
      let mat = cardMats.get(id);
      if (!mat) { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); mat = soft(0xffffff, { map: t, alphaTest: .45, side: THREE.DoubleSide }); cardMats.set(id, mat); }
      const geo = new THREE.PlaneGeometry(w, h, 1, o.bend ? 4 : 1); geo.translate(0, h / 2, 0);
      if (o.bend) { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i) / h; P.setZ(i, y * y * o.bend * h); } geo.computeVertexNormals(); }
      const p = new THREE.Group(); p.position.set(...at); const m = new THREE.Mesh(geo, mat), X = V(...xAxis).normalize(), Y = V(...yAxis).normalize(), Z = V().crossVectors(X, Y).normalize(); X.crossVectors(Y, Z);
      m.quaternion.setFromRotationMatrix(_m4.makeBasis(X, Y, Z)); p.add(m); g.add(p); return p;
    }
    // drawings for cards
    const finDraw = (base, ray, shape) => x => {
      x.beginPath();
      if (shape === 'fork') { x.moveTo(26, 64); x.quadraticCurveTo(0, 30, 6, 0); x.quadraticCurveTo(26, 22, 32, 30); x.quadraticCurveTo(38, 22, 58, 0); x.quadraticCurveTo(64, 30, 38, 64); }
      else if (shape === 'sail') { x.moveTo(0, 64); for (let i = 0; i <= 8; i++) x.lineTo(i * 8, 64 - (18 + Math.sin(i / 8 * Math.PI) * 40) - (i % 2) * 6); x.lineTo(64, 64); }
      else { x.moveTo(24, 64); x.bezierCurveTo(-8, 40, 2, 4, 32, 2); x.bezierCurveTo(62, 4, 72, 40, 40, 64); }
      x.closePath(); x.fillStyle = base; x.fill(); x.save(); x.clip(); x.strokeStyle = ray; x.lineWidth = 1.6;
      for (let i = -6; i <= 6; i++) { x.beginPath(); x.moveTo(32 + i * (shape === 'sail' ? 5 : 1.5), 64); x.lineTo(32 + i * (shape === 'sail' ? 5 : 7), 0); x.stroke(); }
      x.restore();
    };
    const tuftDraw = (a, b) => x => { for (let i = 0; i < 9; i++) { const bx = 8 + i * 6, tip = bx + (i - 4) * 3; x.beginPath(); x.moveTo(bx - 5, 64); x.quadraticCurveTo(bx - 2, 30, tip, 2 + (i % 3) * 9); x.quadraticCurveTo(bx + 4, 30, bx + 5, 64); x.closePath(); x.fillStyle = i % 2 ? a : b; x.fill(); } };
    const ragDraw = (a, b) => x => { x.fillStyle = a; x.beginPath(); x.moveTo(4, 64); x.lineTo(60, 64); for (let i = 7; i >= 0; i--) { x.lineTo(i * 8 + 8, (i % 2 ? 10 : 2) + (i * 37 % 11)); x.lineTo(i * 8 + 3, 22 + (i * 53 % 17)); } x.closePath(); x.fill(); x.strokeStyle = b; x.lineWidth = 2; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(10 + i * 11, 64); x.lineTo(8 + i * 11 + (i % 2 ? 4 : -3), 16); x.stroke(); } x.clearRect(22, 30, 7, 12); x.clearRect(44, 42, 5, 9); };
    const weedDraw = (a, b) => x => { for (const [bx, w] of [[18, 9], [34, 11], [48, 8]]) { x.beginPath(); x.moveTo(bx - w / 2, 64); for (let y = 56; y >= 0; y -= 8) x.lineTo(bx - w / 2 + Math.sin(y * .2 + bx) * 5, y); for (let y = 0; y <= 64; y += 8) x.lineTo(bx + w / 2 + Math.sin(y * .2 + bx) * 5, y); x.closePath(); x.fillStyle = bx % 4 ? a : b; x.fill(); } };
    const piv = (g, x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); return p; };
    const ball = (g, col, r, x, y, z, s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), softShared(col)); m.position.set(x, y, z); if (s) m.scale.set(...s); g.add(m); return m; };
    const basic = (g, col, r, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color: col })); m.position.set(x, y, z); g.add(m); return m; };
    const cone = (g, col, r, h, at, rot) => { const geo = new THREE.ConeGeometry(r, h, 6); geo.translate(0, h / 2, 0); const m = new THREE.Mesh(geo, softShared(col)); m.position.set(...at); m.rotation.set(...(rot || [0, 0, 0])); g.add(m); return m; };
    // an eye in its socket: a dark rim, the white, the pupil, a point of light
    function eye(g, x, y, z, r, iris = 0xF2EEE0, sx = 1) { ball(g, 0x15110F, r * 1.25, x - sx * r * .25, y, z, [.5, 1, 1]); ball(g, iris, r, x, y, z); ball(g, 0x0B0908, r * .55, x + sx * r * .55, y, z + r * .25); ball(g, 0xFFFFFF, r * .2, x + sx * r * .85, y + r * .4, z + r * .45); }

    // ---------- fish ----------
    // spec: len, hs/ws (half height and width along the body, in body lengths, snout to tail root), col(u, a), fins
    const US = [0, .04, .12, .25, .4, .55, .68, .8, .9, 1];
    function fishLook(spec) {
      return { sea: true, r: .8, path: spec.path, make(g) {
          const L = spec.len, lerpAt = (arr, u) => { let i = 0; while (i < US.length - 2 && US[i + 1] < u) i++; const k = (u - US[i]) / (US[i + 1] - US[i]); return arr[i] + (arr[i + 1] - arr[i]) * Math.max(0, Math.min(1, k)); };
          const ring = u => [0, 0, (.5 - u * .92) * L, lerpAt(spec.ws, u) * L, lerpAt(spec.hs, u) * L];
          const shade = (u, a) => { const base = spec.col(u, a); const s = Math.sin(a); return s < -.25 ? mixHex(base, spec.belly ?? 0xFFFFFF, (-s - .25) * (spec.bellyK ?? .7)) : s > .6 ? mixHex(base, 0x000000, (s - .6) * .45) : base; };
          const shape = a => 1 + (Math.sin(a) > .9 ? .06 : 0);   // (a keel along the back)
          const CUT = .68, NF = 22, NB = 10, front = [], back = [];
          for (let i = 0; i <= NF; i++) front.push(ring(i / NF * CUT));
          loft(g, front, { col: (u, a) => shade(u * CUT, a), shape, n: 16 });
          const z0 = (.5 - CUT * .92) * L, tail = piv(g, 0, 0, z0); g.userData.tailFin = tail;
          for (let i = 0; i <= NB; i++) { const r = ring(CUT + i / NB * (1 - CUT)); back.push([0, 0, r[2] - z0, r[3], r[4]]); }
          loft(tail, back, { col: (u, a) => shade(CUT + u * (1 - CUT), a), n: 16 });
          const F = spec.fins, zt = (.5 - .92) * L - z0, h3 = lerpAt(spec.hs, .3) * L, w3 = lerpAt(spec.ws, .28) * L;
          g.userData.caudal = card(tail, spec.id + 'tail', finDraw(F.tail[0], F.tail[1], F.tailShape || 'fan'), L * (F.tailW || .3), L * (F.tailL || .3), [0, 0, zt + L * .03], [0, 1, 0], [0, 0, -1]);
          card(g, spec.id + 'dors', finDraw(F.dorsal[0], F.dorsal[1], 'sail'), L * .5, L * (F.dorsalH || .16), [0, h3 * .9, L * .0], [0, 0, 1], [0, 1, -.15]);
          card(g, spec.id + 'anal', finDraw(F.dorsal[0], F.dorsal[1], 'sail'), L * .24, L * (F.dorsalH || .16) * .7, [0, -lerpAt(spec.hs, .6) * L * .85, -L * .1], [0, 0, 1], [0, -1, -.3]);
          g.userData.pecs = [-1, 1].map(sx => card(g, spec.id + 'pec', finDraw(F.pec[0], F.pec[1], 'fan'), L * .15, L * .19, [sx * w3 * .95, -h3 * .2, L * .17], [0, 1, .2], [sx * .75, -.35, -.6]));
          for (const sx of [-1, 1]) { card(g, spec.id + 'pelv', finDraw(F.pec[0], F.pec[1], 'fan'), L * .08, L * .13, [sx * w3 * .3, -h3 * .88, L * .08], [0, 0, 1], [sx * .3, -.8, -.5]);
            eye(g, sx * lerpAt(spec.ws, .11) * L * .9, lerpAt(spec.hs, .11) * L * .3, L * (.5 - .11 * .92), L * .034, spec.iris, sx);
            const gill = ball(g, mixHex(spec.col(.2, 0), 0x000000, .22), L * .1, sx * w3 * .86, -h3 * .08, L * .24, [.1, 1.1, .32]); gill.rotation.y = sx * .3; }
          ball(g, 0x2A1E1A, L * .026, 0, -spec.hs[1] * L * .3, L * .487, [1.5, .3, .5]);   // the mouth
          if (spec.extra) spec.extra(g, L);
        }, anim: (b, e) => { const u = b.mesh.userData, w = Math.sin(e * 8.5); u.tailFin.rotation.y = w * .42; u.caudal.rotation.y = Math.sin(e * 8.5 - .9) * .5; u.pecs.forEach((p, i) => { p.rotation.z = (i ? -1 : 1) * Math.sin(e * 6 + i) * .35; }); b.mesh.rotation.y = -w * .08; } };
    }
    const band = (u, at, w) => Math.abs(u - at) < w, swimPath = (r, h, sp) => (b, e) => [Math.sin(e * sp) * r, h + Math.sin(e * sp * .6) * h * .3, Math.cos(e * sp * .8) * r];
    const L = UI.wildLooks;
    L.clownfish = fishLook({ id: 'clown', len: .2, path: swimPath(.5, .7, .9),
      hs: [.02, .09, .16, .2, .2, .17, .13, .085, .06, .05], ws: [.015, .06, .09, .105, .1, .08, .055, .03, .018, .012], belly: 0xFFD9A0, bellyK: .4, iris: 0xF2E6C8,
      col: u => { for (const [at, w] of [[.17, .045], [.47, .055], [.86, .035]]) { if (band(u, at, w)) return 0xFDFBF4; if (band(u, at, w + .022)) return 0x16110F; } return 0xF2811E; },
      fins: { tail: ['#F2811E', '#1A1210'], dorsal: ['#E86F14', '#1A1210'], pec: ['#F59A3A', '#1A1210'], tailL: .24, tailW: .26 } });
    L.blue_tang = fishLook({ id: 'tang', len: .28, path: swimPath(1, 1.3, .55),
      hs: [.02, .11, .22, .3, .31, .26, .18, .1, .055, .045], ws: [.012, .04, .06, .07, .065, .05, .035, .02, .012, .008], belly: 0x6FA8FF, bellyK: .35, iris: 0xF2D23A,
      col: (u, a) => { const s = Math.sin(a); if (u > .82) return 0xF2D23A; if (s > .1 && u > .16 && u < .8 && (s > .55 - Math.abs(u - .46) * .4 || (u > .3 && u < .62 && s < .42 && s > .2))) return 0x10182E; return 0x2A5FE0; },   // the dark "palette" along its back and side
      fins: { tail: ['#F2D23A', '#1A2A5A'], tailShape: 'fork', dorsal: ['#2450C8', '#10182E'], pec: ['#F2D23A', '#B89A1E'], dorsalH: .13, tailL: .28, tailW: .34 } });
    L.parrotfish = fishLook({ id: 'parrot', len: .5, path: swimPath(1, 1, .35),
      hs: [.06, .13, .17, .19, .19, .17, .13, .09, .065, .055], ws: [.04, .08, .1, .11, .105, .09, .065, .04, .025, .015], belly: 0xF7A8C4, bellyK: .85, iris: 0xF2B84A,
      col: (u, a) => { const sc = Math.sin(u * 62) * Math.sin(a * 9 + u * 31); const base = u < .16 ? 0x3FB8C8 : mixHex(0x2FC09A, 0x3A8AE0, u); return sc > .55 ? mixHex(base, 0xF08AB0, .7) : sc < -.6 ? mixHex(base, 0x1E6A6A, .5) : base; },   // every scale edged in pink
      fins: { tail: ['#3A8AE0', '#F08AB0'], tailShape: 'fork', dorsal: ['#2FC09A', '#F08AB0'], pec: ['#F2C84A', '#3A8AE0'], tailL: .26, tailW: .3 },
      extra(g, L0) { for (const sy of [-1, 1]) ball(g, 0xEDE6D2, L0 * .045, 0, sy * L0 * .022 - L0 * .04, L0 * .485, [1.3, .55, .8]); } });   // its beak
    return { loft, card, piv, ball, basic, cone, eye, mixHex, noise3, finDraw, tuftDraw, ragDraw, weedDraw, skin };
  })();
  UI.sculpt = SC;
