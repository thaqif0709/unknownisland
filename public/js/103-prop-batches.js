  // ================= Bushes, rocks, ores and soft soil, drawn together (flag propbatch) =================
  // Each of these used to be its own model, two or three draws apiece (and as many again for the
  // ink and the shadow): on the Landing, five hundred-odd draws a frame. Now each kind (and
  // species) is grown in a few shapes (VARIANTS), each object takes one of them, turned and
  // sized its own way, and every frame each shape's pieces are drawn as instances: one draw per
  // piece of each shape, however many bushes there are.
  // An object still has its own model (o.mesh, with the berries, mound and hole groups the state
  // code shows and hides, and the boxes the hopping code measures), but its meshes sit on a layer
  // the camera never draws (LAYER); the batches draw what's shown of it instead. Below High, past
  // the ink lines (LOW_FROM), each is drawn from a copy grown in fewer facets without its leaves
  // (UI.world2.low, 116).
  // Shadows are cast by a shape's whole body at once, merged (one draw per shape, not per piece),
  // and only by those near you (SHADOW_NEAR: the sun's shadow only reaches that far, 030); the
  // small ones (soft soil, pebbles: SMALL) cast none, and below High they stay out of the ink's
  // normal pass too (inkHighOnly, 020: their outline still comes from depth).
  const PROPS = (() => {
    const VARIANTS = 3, LAYER = 2, SHADOW_NEAR = 30, SMALL = 1.1, FOG_MARGIN = 10;
    const LOW_FROM = () => RULES.INK.FAR + 4;   // below High, past this (past the ink lines too) the fewer-facet copy is drawn
    const TYPES = new Set(['bush', 'rock', 'ore', 'dig']);
    const models = new Map();   // kind key -> [variant]: { parts: [{ geo, mat, role, m4 }], r, small }
    const live = new Set();     // the roots of the objects drawn this way
    const batches = new Map();
    const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
    const keyOf = o => o.type + '|' + (o.species || '') + '|' + (o.ore || '');
    const usable = o => WG.feature('propbatch') && TYPES.has(o.type) && !UI.things[o.type];

    // one shape of a kind: grown as before (world2 or the old makers), merged, its pieces kept
    function grow(o, v, lo) {
      if (lo && UI.world2 && UI.world2.low) return UI.world2.low(true, () => grow(o, v, false));
      const rng = mulberry32(hashStr(keyOf(o)) + v * 7919);
      let g, roles = [];
      if (o.type === 'bush') { const b = (UI.world2 && UI.world2.bush(rng, o)) || makeBush(rng, o.species); g = b.g; bake(b.berries); roles = [[b.berries, 'berries']]; }
      else if (o.type === 'dig') { const d = (UI.world2 && UI.world2.dig(rng)) || makeDig(rng); g = d.g; bake(d.mound); roles = [[d.mound, 'mound'], [d.hole, 'hole']]; }
      else if (o.type === 'ore') g = (UI.world2 && UI.world2.ore(rng, 1, o.ore)) || makeOre(rng, 1, o.ore);
      else g = (UI.world2 && UI.world2.rock(rng, 1, o.species)) || makeRock(rng, 1, o.species);
      bake(g, roles.map(r => r[0]));
      g.updateMatrixWorld(true);
      const roleOf = m => { for (let p = m; p && p !== g; p = p.parent) { const r = roles.find(q => q[0] === p); if (r) return r[1]; } return 'base'; };
      const parts = [], box = new THREE.Box3().setFromObject(g);
      g.traverse(m => { if (m.isMesh) { m.geometry.userData.shared = true; parts.push({ geo: m.geometry, mat: m.material, role: roleOf(m), m4: m.matrixWorld.clone() }); } });
      const sph = box.getBoundingSphere(new THREE.Sphere()), small = o.type === 'dig' || box.getSize(new THREE.Vector3()).length() < SMALL;
      // its body for the shadow map: every piece but the berries, merged (in the root's own space)
      const shadowGeo = small ? null : mergeGeos(parts.filter(p => p.role === 'base').map(p => { const q = p.geo.clone().applyMatrix4(p.m4); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); return q; }));
      if (shadowGeo) shadowGeo.userData.shared = true;
      return { parts, r: sph.radius + sph.center.length(), small, shadowGeo };
    }
    function variant(o, v, lo = false) {
      const k = keyOf(o) + (lo ? '|low' : '');
      if (!models.has(k)) models.set(k, []);
      const list = models.get(k);
      if (!list[v]) list[v] = grow(o, v, lo);
      return list[v];
    }
    // the object's own model: the variant's pieces, sharing its geometry, on the hidden layer
    function make(o, rng) {
      const v = Math.floor(rng() * VARIANTS), vt = variant(o, v), root = new THREE.Group(), groups = { base: root };
      for (const role of ['berries', 'mound', 'hole']) if (vt.parts.some(p => p.role === role)) { groups[role] = new THREE.Group(); root.add(groups[role]); }
      for (const p of vt.parts) {
        const m = new THREE.Mesh(p.geo, p.mat);
        p.m4.decompose(m.position, m.quaternion, m.scale);
        m.layers.set(LAYER); m.castShadow = false; m.receiveShadow = true;
        groups[p.role].add(m);
      }
      root.rotation.y = rng() * Math.PI * 2;
      if (o.type === 'rock' || o.type === 'ore') root.scale.setScalar(o.s || 1);
      root.userData.kind = o.type; root.userData.prebaked = true; root.userData.noCull = true;   // (fog-cull: the batches cull themselves)
      root.userData.props = { vt, groups, low: null, spec: { type: o.type, species: o.species, ore: o.ore }, v };
      live.add(root);
      return { g: root, berries: groups.berries, mound: groups.mound, hole: groups.hole };
    }

    const SHADOW_ONLY = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });   // (drawn only into the shadow map)
    function batch(geo, mat, kind, small, shadow, far) {
      const key = geo.uuid + '|' + mat.uuid;
      let b = batches.get(key);
      if (!b) { b = { geo, mat, kind, small, shadow, far, im: null, cap: 0, n: 0 }; batches.set(key, b); }
      return b;
    }
    function put(b, m4) {
      if (b.n >= b.cap) {   // (grow: twice the room, keeping what's written)
        const cap = Math.max(16, b.cap * 2), im = new THREE.InstancedMesh(b.geo, b.mat, cap);
        im.frustumCulled = false; im.castShadow = b.shadow; im.receiveShadow = !b.shadow; im.userData.prop = b.kind;
        if (b.im) { im.instanceMatrix.array.set(b.im.instanceMatrix.array); scene.remove(b.im); inkHighOnly.delete(b.im); noInk.delete(b.im); b.im.dispose(); }
        if (b.shadow || b.far) noInk.add(im); else if (b.small) inkHighOnly.add(im);
        scene.add(im); b.im = im; b.cap = cap;
      }
      b.im.setMatrixAt(b.n++, m4);
    }
    const onScene = o => { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p === scene) return true; } return false; };
    const frustum = new THREE.Frustum(), _pm = new THREE.Matrix4(), _m = new THREE.Matrix4(), S = new THREE.Sphere();
    let drawn = 0;
    UI.onFrame(() => {
      for (const b of batches.values()) b.n = 0;
      drawn = 0;
      if (live.size) {
        camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        const cx = camera.position.x, cz = camera.position.z, far = (scene.fog ? scene.fog.far : camera.far) + FOG_MARGIN, lowFrom = prefs.quality === 'high' ? Infinity : LOW_FROM();
        for (const root of live) {
          if (!root.parent) { live.delete(root); continue; }
          if (!onScene(root)) continue;
          const u = root.userData.props, sc = root.scale.x;
          S.center.copy(root.position); S.radius = u.vt.r * sc;
          const d = Math.hypot(root.position.x - cx, root.position.z - cz);
          if (u.vt.shadowGeo && Math.hypot(root.position.x - px, root.position.z - pz) < SHADOW_NEAR) put(batch(u.vt.shadowGeo, SHADOW_ONLY, root.userData.kind, false, true), root.matrixWorld);   // (behind the camera too: its shadow may fall in view)
          if (d - S.radius > far || !frustum.intersectsSphere(S)) continue;
          const lo = d > lowFrom, vt = lo ? (u.low || (u.low = variant(u.spec, u.v, true))) : u.vt;
          for (const p of vt.parts) if (u.groups[p.role] && u.groups[p.role].visible) put(batch(p.geo, p.mat, root.userData.kind, vt.small, false, lo), _m.multiplyMatrices(root.matrixWorld, p.m4));
          drawn++;
        }
      }
      for (const b of batches.values()) if (b.im) { b.im.count = b.n; b.im.visible = b.n > 0; b.im.instanceMatrix.needsUpdate = b.n > 0; }
    });
    return { usable, make, get drawn() { return drawn; }, get batches() { return [...batches.values()].filter(b => b.n).length; } };
  })();
  UI.props = PROPS;   // (for tests and the console)
