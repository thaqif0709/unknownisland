  // ================= The grass field (flag grass3) =================
  // One unbroken field of single grass blades over all the grassy ground, the way a meadow looks up
  // close: thin tapering blades, deep green at the root to bright yellow-green at the tip, each a little
  // different, swaying in gusts that roll across the land (and lighten the blades they bend), and pushed
  // aside where a frog walks through. Not clumps: wherever the ground is grass there are blades,
  // fading out onto sand, up steep rock and cliffs, high bare stone and snow, round springs and into
  // cave mouths. Built in small square cells (CELL m) round you, each grown once from its own seed so
  // the blades stay put as you move; thick close by and thinner further off (a few wider blades
  // standing in for many), easing out to nothing at the edge of the field. Drawn as instanced meshes
  // (a tile of cells each, so what's out of view is skipped) in the toon material, so it takes the day's light, the shadows and the fog like the ground.
  // The blades are too thin to ink (noInk). Replaces the grass of 091 and 090.
  const GRASS3 = (() => {
    const on = () => WG.feature('grass3');
    const F = {
      CELL: 4,              // m: the field is grown in cells this size
      NEAR: 15, FAR: 34,    // m from you: blades at full thickness out to NEAR, the field ends at FAR
      THIN: .28,            // thickness past NEAR (of the full count), the blades there wider
      DENSITY: 48,          // blades per square metre, close by
      HEIGHT: [.24, .84],   // m: mostly short, now and then a tall one (as the gallery's meadow), taller in tall patches
      PUSH: 1.25,           // m: how far round a frog the blades lean away
      TRAIL: .9,            // s: behind a moving frog the blades spring back upright, swinging past it and back, for this long
    };
    const mult = () => (prefs.quality === 'high' ? 1 : prefs.quality === 'low' ? .4 : coarse ? .5 : .8);   // fewer blades on phones and Low

    // ---- one blade: a tapering strip, bent forward towards the tip, deep green at the root to soft yellow-green at
    // the tip (the gallery's meadow, /gallery: its colours, not the old lime) ----
    // (the gallery's are unlit; here the day's light, about 1.35 at noon, falls on them too: LIT takes it back out)
    const LIT = .74, SEG = 3, ROOT = new THREE.Color(.14, .32, .17), MID = new THREE.Color(.31, .56, .25), TIP = new THREE.Color(.72, .84, .40);
    function bladeGeometry() {
      const pos = [], nrm = [], col = [], idx = [], c = new THREE.Color();
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG, w = .046 * Math.pow(1 - t, .85) + .002, bend = .22 * t * t;
        pos.push(-w, t, bend, w, t, bend);
        nrm.push(0, 1, 0, 0, 1, 0);   // (lit as the ground is: blades facing away don't go dark)
        c.copy(ROOT).lerp(MID, THREE.MathUtils.smoothstep(t, 0, .5)).lerp(TIP, THREE.MathUtils.smoothstep(t, .45, 1) * .8).multiplyScalar(LIT);
        col.push(c.r, c.g, c.b, c.r, c.g, c.b);
        if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = new THREE.BufferGeometry();
      g.setIndex(idx);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return g;
    }

    // ---- the material: the toon one, with the wind, the frogs pushing through and the thinning out in its vertex shader ----
    const MAXP = 12;   // (frogs and the trail behind each moving one)
    const U = {
      gTime: { value: 0 }, gCenter: { value: new THREE.Vector2() }, gWind: { value: 1 },
      gLod: { value: new THREE.Vector3(F.NEAR - 4, F.NEAR + 3, F.THIN) }, gFar: { value: new THREE.Vector2(F.FAR - 7, F.FAR) },
      gPush: { value: Array.from({ length: MAXP }, () => new THREE.Vector4(0, 0, 0, 0)) },
    };
    const mat = soft(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
    mat.defines = Object.assign(mat.defines || {}, { PAINT_PLAIN: '' });   // (no paint grain on the blades: 031)
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        uniform float gTime, gWind; uniform vec2 gCenter, gFar; uniform vec3 gLod; uniform vec4 gPush[${MAXP}];
        attribute float aRank;
        float gH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gH(i), gH(i + vec2(1.0, 0.0)), f.x), mix(gH(i + vec2(0.0, 1.0)), gH(i + vec2(1.0, 1.0)), f.x), f.y); }`)
        .replace('#include <project_vertex>', `
        vec4 wp = vec4(transformed, 1.0);
        vec3 root = vec3(0.0); float H = 1.0;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp; root = instanceMatrix[3].xyz; H = length(instanceMatrix[1].xyz);
        #endif
        float t = position.y, d = distance(root.xz, gCenter);
        // thinner further off (each blade has its rank: past NEAR only the first of them stay), gone at the far edge
        float keep = step(aRank, mix(1.0, gLod.z, smoothstep(gLod.x, gLod.y, d))) * (1.0 - smoothstep(gFar.x, gFar.y, d));
        wp.xyz = root + (wp.xyz - root) * keep;
        // the wind: a slow gust rolling across the land and a quick flutter on top
        vec2 dir = normalize(vec2(1.0, .35));
        float gust = gN(root.xz * .1 - dir * gTime * .5), flutter = sin(gTime * 3.1 + root.x * 1.7 + root.z * 1.3) * .5 + .5;
        vec2 push = dir * (gust * .32 + flutter * .09) * gWind * t * t * H;
        // frogs walking through: the blades lean away from them
        for (int i = 0; i < ${MAXP}; i++) {
          vec2 dd = root.xz - gPush[i].xy; float l = length(dd);
          push += dd / max(l, .001) * (1.0 - smoothstep(0.0, gPush[i].z, l)) * gPush[i].w * t * t * H * 2.4;
        }
        push *= min(1.0, .95 * H / max(length(push), .001));   // (bent well over, never flat on the ground)
        wp.xz += push * keep;
        wp.y -= dot(push, push) * .35 / max(H, .1) * keep;   // (bent over, it reaches less high)
        vec4 mvPosition = modelViewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;`)
        // where a gust bends the blades they catch the light, a little lighter towards the tips
        .replace('#include <color_vertex>', `#include <color_vertex>
        #ifdef USE_COLOR
          { vec2 r0 = vec2(0.0);
            #ifdef USE_INSTANCING
              r0 = instanceMatrix[3].xz;
            #endif
            float g0 = gN(r0 * .1 - normalize(vec2(1.0, .35)) * gTime * .5) * gWind;
            float sunny = gN(r0 * .035 + 7.0);   // (warm sunlit patches across the meadow, as the gallery's)
            vColor.rgb = mix(vColor.rgb, vec3(.86, .86, .45) * ${LIT}, smoothstep(.55, .8, sunny) * position.y * .35);
            vColor.rgb = mix(vColor.rgb, vec3(.94, .98, .72) * ${LIT}, smoothstep(.55, .95, g0) * position.y * .35); }
        #endif`);
    };
    // (both faces of a blade lit as its front: two-sided, the back face's normal would point down into the ground and go dark)
    const fsh = mat.onBeforeCompile;
    // (and its pixels marked with an alpha of GRASS_ALPHA, so the ink pass, 020, doesn't outline every blade against the ground behind it)
    mat.onBeforeCompile = sh => {
      fsh(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 geometryNormal = normal;')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = ' + GRASS_ALPHA.toFixed(2) + ';');
    };
    mat.customProgramCacheKey = () => 'grass3';

    // ---- where grass grows, and how it looks there ----
    const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
    const tallness = (x, z) => smooth(.3, .7, fbm(x * .05 - 31, z * .05 + 12));
    const TINT = {   // each biome's grass, as a shade of the blade (r, g, b multipliers)
      meadow: [1, 1, 1], forest: [.78, .86, .8], highland: [1.06, .98, .78], spring: [.92, 1.04, .9], beach: [1.12, 1.02, .72],
    };
    const snowy = (x, z, h) => h > RULES.TEETH.SNOW_LINE - 30 && WG.feature('region-teeth') && WG.regionAt(x, z) === 'teeth';

    // ---- one cell: its blades, once (positions on the ground's own triangles, as groundAt does) ----
    const cellCache = new Map(), CACHE_MAX = 900, dummy = new THREE.Object3D();
    function grow(ci, cj) {
      const S = F.CELL, x0 = ci * S, z0 = cj * S, N = S + 1;
      const Hs = new Float32Array((N + 1) * (N + 1));   // heights on the 1 m grid, with one more row and column for the slopes
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) Hs[j * (N + 1) + i] = heightAt(x0 + i, z0 + j);
      const hAt = (i, j) => Hs[j * (N + 1) + i];
      // the ground's height on the drawn triangles (as groundAt in 040)
      const ground = (x, z) => {
        const ix = Math.floor(x - x0), iz = Math.floor(z - z0), fx = x - x0 - ix, fz = z - z0 - iz;
        const ha = hAt(ix, iz), hb = hAt(ix, iz + 1), hc = hAt(ix + 1, iz + 1), hd = hAt(ix + 1, iz);
        return fx + fz <= 1 ? ha + (hd - ha) * fx + (hb - ha) * fz : hc + (hb - hc) * (1 - fx) + (hd - hc) * (1 - fz);
      };
      const cx = x0 + S / 2, cz = z0 + S / 2, hc = hAt(S >> 1, S >> 1);
      const biome = WG.biomeAt(cx, cz, hc), tint = TINT[biome] || TINT.meadow;
      const sn = WG.nearestSpring(cx, cz), springNear = Math.hypot(cx - sn.x, cz - sn.z) < 3 + S, caves = caveList.length > 0;
      const snowCell = snowy(cx, cz, hc);
      const r = mulberry32((ci * 73129) ^ (cj * 95111) ^ 0x3b1d), want = Math.round(F.DENSITY * S * S);
      const list = [];
      for (let k = 0; k < want; k++) {
        const x = x0 + r() * S, z = z0 + r() * S, rank = r(), rot = r() * 6.2832, hv = r(), wv = r(), cv = r();
        const ix = Math.min(S - 1, Math.floor(x - x0)), iz = Math.min(S - 1, Math.floor(z - z0));
        const h = ground(x, z);
        // how grassy the ground is here (0-1): sand below, steep slopes and high stone bare, snow on the Teeth
        const sx = hAt(ix + 1, iz) - hAt(ix, iz), sz = hAt(ix, iz + 1) - hAt(ix, iz), ny = 1 / Math.sqrt(1 + sx * sx + sz * sz);
        let g = smooth(.8, 1.05, h) * smooth(.62, .82, ny) * (1 - smooth(13, 17, h));
        if (snowCell) g *= 1 - smooth(RULES.TEETH.SNOW_LINE - 34, RULES.TEETH.SNOW_LINE - 18, h);
        if (springNear && Math.hypot(x - sn.x, z - sn.z) < 2.9) g = 0;
        if (g <= 0 || r() > g) continue;
        if (caves && Caves.groundCut(caveList, x, z, h)) continue;
        const tall = THREE.MathUtils.lerp(F.HEIGHT[0], F.HEIGHT[1], THREE.MathUtils.clamp(hv * hv * (.7 + .6 * tallness(x, z)), 0, 1)) * (.55 + .45 * g);
        const shade = .85 + cv * .3, warm = (cv - .5) * .08;
        list.push(x, h - .03, z, rot, tall, .8 + wv * .45, rank, tint[0] * shade + warm, tint[1] * shade, tint[2] * shade - warm);
      }
      // ready to draw: each blade's matrix, colour and rank, for the near field and (only the blades that
      // stay, each wider) the far one, so filling the mesh is only copying
      const pack = far => {
        const keepRank = F.THIN + .06, idx = [];
        for (let b = 0; b < list.length; b += 10) if (!far || list[b + 6] <= keepRank) idx.push(b);
        const M = new Float32Array(idx.length * 16), C = new Float32Array(idx.length * 3), R = new Float32Array(idx.length);
        idx.forEach((b, n) => {
          const w = list[b + 5] * (far ? 1.7 : 1);   // (fewer blades far off, each a little wider)
          dummy.position.set(list[b], list[b + 1], list[b + 2]); dummy.rotation.set(0, list[b + 3], 0); dummy.scale.set(w, list[b + 4], w);
          dummy.updateMatrix(); dummy.matrix.toArray(M, n * 16);
          C[n * 3] = list[b + 7]; C[n * 3 + 1] = list[b + 8]; C[n * 3 + 2] = list[b + 9]; R[n] = list[b + 6];
        });
        return { M, C, R, n: idx.length };
      };
      return { near: pack(false), far: pack(true) };
    }
    const cellAt = (ci, cj) => {
      const key = ci + ',' + cj;
      let c = cellCache.get(key);
      if (!c) {
        c = grow(ci, cj); cellCache.set(key, c);
        if (cellCache.size > CACHE_MAX) cellCache.delete(cellCache.keys().next().value);   // (forget the longest-ago grown)
      }
      return c;
    };

    // ---- the field round you, drawn in tiles ----
    // The cells are drawn TILE x TILE to a mesh (16 m squares), each with its own bounds, so a tile
    // that's out of view (behind you, mostly: the field lies all round) isn't drawn at all, and when
    // a cell is grown or thinned only its own tile is filled and sent again, not the whole field.
    const TILE = 4, tiles = new Map();   // tile key -> { mesh, cap, rank, dirty }
    const live = new Map();   // cell key -> 'near' | 'far'
    const tileOf = key => { const [ci, cj] = key.split(',').map(Number); return Math.floor(ci / TILE) + ',' + Math.floor(cj / TILE); };
    const touch = key => { const tk = tileOf(key); let tl = tiles.get(tk); if (!tl) tiles.set(tk, tl = { mesh: null, cap: 0, rank: null, dirty: true }); tl.dirty = true; };
    function drop(tl) { if (tl.mesh) { scene.remove(tl.mesh); noInk.delete(tl.mesh); tl.mesh.geometry.dispose(); tl.mesh.dispose(); tl.mesh = null; tl.cap = 0; } }
    function ensure(tl, n) {
      if (tl.mesh && tl.cap >= n) return;
      drop(tl);
      tl.cap = Math.ceil(n * 1.25) + 256;
      const g = bladeGeometry();
      tl.rank = new THREE.InstancedBufferAttribute(new Float32Array(tl.cap), 1);
      g.setAttribute('aRank', tl.rank);
      g.boundingSphere = new THREE.Sphere();
      const mesh = tl.mesh = new THREE.InstancedMesh(g, mat, tl.cap);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(tl.cap * 3), 3);
      mesh.receiveShadow = true; mesh.userData.noCull = true; mesh.matrixAutoUpdate = false;   // (left to the camera's own view check, by the bounds below: not 389's fog cull, the field has its own fade)
      scene.add(mesh); noInk.add(mesh);
    }
    function rebuild() {
      const by = new Map();
      for (const [key, lod] of live) { const tk = tileOf(key), tl = tiles.get(tk); if (!tl || !tl.dirty) continue; let l = by.get(tk); if (!l) by.set(tk, l = []); const [ci, cj] = key.split(',').map(Number); l.push(cellAt(ci, cj)[lod]); }
      for (const [tk, tl] of tiles) {
        if (!tl.dirty) continue;
        tl.dirty = false;
        const parts = by.get(tk);
        let n = 0; if (parts) for (const p of parts) n += p.n;
        if (!n) { drop(tl); tiles.delete(tk); continue; }
        ensure(tl, n);
        const mesh = tl.mesh, M = mesh.instanceMatrix.array, Cl = mesh.instanceColor.array, R = tl.rank.array;
        let at = 0, lo = Infinity, hi = -Infinity;
        for (const p of parts) {
          M.set(p.M, at * 16); Cl.set(p.C, at * 3); R.set(p.R, at); at += p.n;
          for (let q = 13; q < p.M.length; q += 16 * 8) { const y = p.M[q]; if (y < lo) lo = y; if (y > hi) hi = y; }   // (the ground's height across the tile, from every eighth blade)
        }
        mesh.count = at; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; tl.rank.needsUpdate = true;
        // its bounds: the tile's square, the ground's rise across it, the tallest blade and its lean
        const [ti, tj] = tk.split(',').map(Number), W = TILE * F.CELL, bs = mesh.geometry.boundingSphere;
        bs.center.set((ti + .5) * W, (lo + hi) / 2 + .4, (tj + .5) * W); bs.radius = Math.hypot(W * .7072, (hi - lo) / 2 + 1) + 1.5;
      }
    }
    function clearAll() { live.clear(); for (const tl of tiles.values()) drop(tl); tiles.clear(); }
    const count = () => { let n = 0; for (const tl of tiles.values()) if (tl.mesh) n += tl.mesh.count; return n; };

    const trails = new Map();   // frog id -> where it was lately
    let check = 0, lastMult = 0, dirty = false, want = new Map(), todo = [], sinceFill = 0, BUDGET = 3;
    UI.net.on('welcome', () => { cellCache.clear(); clearAll(); });   // (the ground may have changed)
    UI.onFrame(dt => tick(dt));
    function tick(dt) {
      U.gTime.value += dt;
      if (!on()) { if (live.size || tiles.size) clearAll(); return; }
      // the frogs pushing through: you and the nearest others
      const cxp = Cut.on && Cut.focus ? Cut.focus.x : px, czp = Cut.on && Cut.focus ? Cut.focus.z : pz;
      U.gCenter.value.set(cxp, czp);
      // where each frog is pushes the blades away; where it just was, they spring back, swinging past
      // upright and back a few times as it settles (a trail behind a frog walking through)
      const P = U.gPush.value, frogs = [];
      if (hero && hero.root.visible !== false) frogs.push(['me', hero.root.position]);
      remotes.forEach((rm, id) => { const p = rm.av && rm.av.root.position; if (p && Math.abs(p.x - px) < F.FAR && Math.abs(p.z - pz) < F.FAR) frogs.push([id, p]); });
      const pushes = [];
      for (const [id, p] of frogs) {
        let tr = trails.get(id);
        if (!tr) trails.set(id, tr = { pts: [], at: 0 });
        tr.pts.forEach(q => { q.age += dt; });
        tr.pts = tr.pts.filter(q => q.age < F.TRAIL);
        tr.at -= dt;
        const last = tr.pts[tr.pts.length - 1];
        if (tr.at <= 0 && (!last || Math.hypot(p.x - last.x, p.z - last.z) > .3)) { tr.pts.push({ x: p.x, z: p.z, age: 0 }); tr.at = .12; if (tr.pts.length > 3) tr.pts.shift(); }
        pushes.push([p.x, p.z, F.PUSH, 1]);
        for (const q of tr.pts) { const k = q.age / F.TRAIL; if (Math.hypot(q.x - p.x, q.z - p.z) > .4) pushes.push([q.x, q.z, F.PUSH * .9, (1 - k) * Math.cos(k * 11)]); }
      }
      for (const id of trails.keys()) if (!frogs.some(f => f[0] === id)) trails.delete(id);
      for (let i = 0; i < MAXP; i++) { const q = pushes[i]; if (q) P[i].set(q[0], q[1], q[2], q[3]); else P[i].set(0, 0, 0, 0); }
      // which cells are round you now, near or far (the near ring a little wider than NEAR, so the
      // thinning happens inside it), looked at a few times a second
      if ((check -= dt) <= 0) {
        check = .3;
        const m = mult();
        if (m !== lastMult) { lastMult = m; F.DENSITY = 48 * m; cellCache.clear(); for (const key of live.keys()) touch(key); live.clear(); dirty = true; }
        const S = F.CELL, ci0 = Math.floor(cxp / S), cj0 = Math.floor(czp / S), reach = Math.ceil(F.FAR / S) + 1;
        want = new Map();
        for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
          const ccx = (ci0 + i + .5) * S, ccz = (cj0 + j + .5) * S, d = Math.hypot(ccx - cxp, ccz - czp);
          if (d > F.FAR + S * .75) continue;
          want.set((ci0 + i) + ',' + (cj0 + j), [d < F.NEAR + 6 ? 'near' : 'far', d]);
        }
        for (const key of live.keys()) if (!want.has(key)) { live.delete(key); touch(key); dirty = true; }
        todo = [...want].filter(([k, [l]]) => live.get(k) !== l).sort((a, b) => a[1][1] - b[1][1]);   // (closest first)
      }
      // grow new cells (and cells changing ring) every frame, within a few milliseconds, so it never stalls a frame
      const t0 = performance.now();
      while (todo.length && performance.now() - t0 < BUDGET) { const [k, [l]] = todo.shift(); cellAt(...k.split(',').map(Number)); live.set(k, l); touch(k); dirty = true; }
      // and fill the mesh again now and then while that goes on, and once it's done
      sinceFill += dt;
      if (dirty && (!todo.length || sinceFill > .25)) { rebuild(); dirty = false; sinceFill = 0; }
    }
    // (for tests and screenshots: grow the whole field round you now)
    const fill = () => { const b = BUDGET; BUDGET = 1e9; check = 0; tick(0); BUDGET = b; };
    return { on, F, live, fill, count, grow, 
      // (for tests: how many tiles there are, how many the camera sees, and the blades in those)
      tiles: () => { const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), seen = [...tiles.values()].filter(tl => tl.mesh && fr.intersectsSphere(tl.mesh.geometry.boundingSphere)); return { all: tiles.size, drawn: seen.length, blades: seen.reduce((n, tl) => n + tl.mesh.count, 0) }; } };
  })();
  UI.grassField = GRASS3;
