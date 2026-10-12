  // ================= The creature viewer (UI-15) =================
  // /?mobview=<kind> shows one creature alone on the title screen's stretch of island, in the
  // game's own look, turning slowly: drag to turn it round, the wheel to come closer. The Hidden
  // Pages embed it in a frame and pick the creature with postMessage({ mobview: kind }). Nothing
  // else of the game shows, and it never joins the island.
  (() => {
  const q = new URLSearchParams(location.search);
  if (!q.has('mobview')) return;
  document.body.classList.add('mobview');
  // what a creature shows when it stands for its picture: on the floor (the Crawler), hanging
  // by its long arms (the Hung), with her kelp (the Tidewife)
  const POSED = { crawler: m => ['f', groundAt(m.mesh.position.x, m.mesh.position.z)], hung: () => 1, boss_tidewife: () => 1 };
  const at = { x: TITLE.x, z: TITLE.z };
  const box = new THREE.Box3(), mid = new THREE.Vector3(), dims = new THREE.Vector3();
  const CLEAR = 34;   // m: nothing stands this close but the creature
  let clearT = 0;
  let cur = null, spin = .6, zoom = 1, framed = 0, size = 2, idleAt = 0, drag = null;
  function show(kind) {
    const def = MOB_KINDS[kind];
    if (!def) return false;
    if (cur) scene.remove(cur.mesh);
    const mesh = def.make(1);
    if (!mesh.parent) scene.add(mesh);
    cur = { id: 1, kind, mesh, state: 'idle', stateAt: performance.now(), hitAt: 0, extra: undefined };
    place();
    if (POSED[kind]) cur.extra = POSED[kind](cur);
    framed = 0; zoom = 1;
    return true;
  }
  const part = new THREE.Box3();
  function fit(o) {   // the box round its visible meshes (not the hidden ones, nor the sprites of its effects)
    box.makeEmpty();
    o.updateMatrixWorld(true);
    o.traverseVisible(m => { if (m.isMesh && m.geometry) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); part.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); box.union(part); } });
    if (box.isEmpty()) box.setFromCenterAndSize(o.position, new THREE.Vector3(1, 2, 1));
  }
  function place() { cur.mesh.position.set(at.x, groundAt(at.x, at.z), at.z); cur.mesh.rotation.set(0, 0, 0); }
  window.addEventListener('message', e => {
    if (e.origin === location.origin && e.data && typeof e.data.mobview === 'string') show(e.data.mobview);
  });
  // drag to turn, the wheel to zoom; it starts turning by itself again a few seconds after
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => { drag = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (drag == null) return; spin -= (e.clientX - drag) * .01; drag = e.clientX; idleAt = performance.now(); });
  ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, () => { drag = null; }));
  el.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(.45, Math.min(2.2, zoom * (e.deltaY > 0 ? 1.1 : 1 / 1.1))); }, { passive: false });

  UI.onFrame(dt => {
    if (!cur) return;
    const now = performance.now();
    place();
    // a clear stage: the trees, rocks and things nearby are put out of sight (the ground stays)
    if (!(clearT = (clearT + 1) % 20)) {
      const ground = new Set([...chunks.values()].map(c => c.terrain));
      for (const o of scene.children) {
        if (o === cur.mesh || o === sea || o.isLight || ground.has(o) || o.parent !== scene) continue;
        if ((o.position.x || o.position.z) && Math.hypot(o.position.x - at.x, o.position.z - at.z) < CLEAR) o.visible = false;
      }
    }
    const def = MOB_KINDS[cur.kind];
    if (cur.holdS != null) cur.stateAt = now - cur.holdS * 1000;   // (held still at that moment: hold)
    if (def.pose) { try { def.pose(cur, dt, now); cur.poseError = null; } catch (e) { cur.poseError = e.message; /* a pose that needs the live game: shown still */ } }
    // frame what shows of it, while its pose settles (the first second or so)
    if (framed < 90) { fit(cur.mesh); box.getCenter(mid); box.getSize(dims); size = Math.max(dims.x, dims.y, dims.z, 1); framed++; }
    if (drag == null && now - idleAt > 3000) spin += dt * .35;
    const d = (size * 1.25 + 1.5) * zoom;
    camera.position.set(mid.x + Math.sin(spin) * d, mid.y + size * .25 + .4, mid.z + Math.cos(spin) * d);
    camera.lookAt(mid.x, mid.y, mid.z);
  });
  layoutReady.then(() => { if (!show(q.get('mobview')) && !cur) show('stilled'); });
  // (checking animations: hold it in a state, `s` seconds in, walking at `walk` m/s, seen from `turn`)
  const hold = (state, s = 0, walk = null, turn = null) => { if (!cur) return; cur.state = state; cur.holdS = s; cur.stateAt = performance.now() - s * 1000; cur.walkSpeed = walk; if (turn != null) { spin = turn; idleAt = Infinity; } };
  window.__mobview = { kind: () => cur && cur.kind, kinds: () => Object.keys(MOB_KINDS), size: () => size, hold, error: () => cur && cur.poseError, info: () => cur && { state: cur.state, s: (performance.now() - cur.stateAt) / 1000, y: cur.mesh.userData.body ? cur.mesh.userData.body.position.y : null } };
  })();
