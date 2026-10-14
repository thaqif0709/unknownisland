  // ================= How high built things stand: glide over them, land on top =================
  // The village's buildings, the projects and the Tidewife's wreck block you as circles on the ground
  // (UI.blockers). Without a height they were endless towers: no gliding over a roof, no landing on
  // one. So each of those models is measured once when it's built: a grid of half-metre cells, each
  // holding the highest point of the model over it (sampled across every triangle, so a big flat roof
  // counts all over, not just at its corners). A blocker then stands as high as the highest point in
  // its circle (pass over it above that), and the top of any cell is somewhere to land (380 floorAt).
  // UI.solidTops.set(key, object3d) measures (null forgets), .at(x, z) is the top there (world y, or
  // null), .topIn(x, z, r) the highest in a circle.
  const solidTops = (() => {
    const C = .5, grids = new Map(), lowsOf = new WeakMap();   // key -> Map(cell -> world y); a grid -> its lowest points
    let version = 0; const took = {};   // (ms each measuring took, for __dbg)
    const cellOf = (x, z) => Math.floor(x / C) + ',' + Math.floor(z / C);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(), M = new THREE.Matrix4(), IM = new THREE.Matrix4();
    function measure(root) {
      const cells = new Map();
      const lows = new Map();   // (and the lowest point over each cell: what you'd walk into, or under)
      const put = v => { const k = cellOf(v.x, v.z), was = cells.get(k); if (was == null || v.y > was) cells.set(k, v.y); const lo = lows.get(k); if (lo == null || v.y < lo) lows.set(k, v.y); };
      root.updateMatrixWorld(true);
      root.traverse(o => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || o.userData.noSolid) return;   // (noSolid: a flapping sail)
        for (let q = o; q; q = q.parent) if (!q.visible) return;
        if (o.material && (o.material.transparent && o.material.opacity < .5)) return;   // (glows, halos, smoke)
        const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count;
        const mats = o.isInstancedMesh ? Array.from({ length: o.count }, (_, i) => { o.getMatrixAt(i, IM); return new THREE.Matrix4().multiplyMatrices(o.matrixWorld, IM); }) : [o.matrixWorld];
        // its corners (each once), then the inside of any triangle wider than a cell, sampled
        // in half-metre steps (a big flat roof counts all over, not just at its edges)
        const big = (C * 1.4) ** 2;
        for (const W of mats) {
          for (let i = 0; i < pos.count; i++) put(a.fromBufferAttribute(pos, i).applyMatrix4(W));
          for (let t = 0; t + 2 < n; t += 3) {
            const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
            a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
            // (sizes in the model's own units first: most triangles are small, and skipped here cheaply)
            const sc = W.getMaxScaleOnAxis(), span2 = Math.max(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a)) * sc * sc;
            if (span2 < big) continue;
            a.applyMatrix4(W); b.applyMatrix4(W); c.applyMatrix4(W);
            const s = Math.min(24, Math.ceil(Math.sqrt(span2) / (C * .7)));
            for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) {
              const u = i / s, w = j / s;
              p.copy(a).multiplyScalar(1 - u - w).addScaledVector(b, u).addScaledVector(c, w); put(p);
            }
          }
        }
      });
      // only what stands up off the ground counts (a log's top, not the sand under it): checked once a cell
      for (const [k, y] of cells) { const [cx, cz] = k.split(',').map(Number); if (y < groundAt((cx + .5) * C, (cz + .5) * C) + .3) { cells.delete(k); lows.delete(k); } }
      lowsOf.set(cells, lows);
      return cells;
    }
    return {
      set(key, root) { const t0 = performance.now(); if (root) grids.set(key, measure(root)); else grids.delete(key); version++; if (root) took[key] = Math.round(performance.now() - t0); },
      at(x, z) { const k = cellOf(x, z); let top = null; for (const g of grids.values()) { const y = g.get(k); if (y != null && (top == null || y > top)) top = y; } return top; },
      topIn(x, z, r) {
        let top = null;
        for (let cx = Math.floor((x - r) / C); cx <= Math.floor((x + r) / C); cx++) for (let cz = Math.floor((z - r) / C); cz <= Math.floor((z + r) / C); cz++) {
          const k = cx + ',' + cz; for (const g of grids.values()) { const y = g.get(k); if (y != null && (top == null || y > top)) top = y; }
        }
        return top;
      },
      // a model's measured cells: [{ x, z (the cell's middle), top, low (world y) }]
      cells(key) { const g = grids.get(key), lo = g && lowsOf.get(g); return g ? [...g].map(([k, top]) => { const [cx, cz] = k.split(',').map(Number); return { x: (cx + .5) * C, z: (cz + .5) * C, top, low: lo.get(k) }; }) : []; },
      C,
      get version() { return version; },
      took,
    };
  })();
  UI.solidTops = solidTops;
  // a blocker's top (world y): its own if it has one, else the highest of the models measured round it
  // (none measured there: as before, no top, an endless wall)
  function blockerTop(o) {
    if (o.top != null) return o.top;
    if (o._topV !== solidTops.version) { o._topV = solidTops.version; o._gridTop = solidTops.topIn(o.x, o.z, o.r || .5); }
    return o._gridTop;
  }
  if (window.__dbg) __dbg.solidTops = () => ({ took: solidTops.took, tops: UI.blockers.filter(o => o.type === 'village' || o.type === 'project' || o.type === 'wreck').map(o => { const t = blockerTop(o); return t == null ? null : +(t - groundAt(o.x, o.z)).toFixed(2); }) });
  // (debug: does a measured model stand where you'd walk into it, at x, z)
  if (window.__dbg) __dbg.solidHere = (key, x, z) => UI.solidTops.cells(key).some(c => Math.abs(c.x - x) < UI.solidTops.C / 2 && Math.abs(c.z - z) < UI.solidTops.C / 2 && c.top > groundAt(c.x, c.z) + .3 && c.low < groundAt(c.x, c.z) + 1.6);
