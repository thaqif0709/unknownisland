  // ================= Resize =================
  const NORMAL_SCALE = .5;   // the normal pass's size below High quality (each way)
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    fitPR();
    renderer.setSize(w, h, false);
    const rw = Math.floor(w * PR), rh = Math.floor(h * PR);
    colorRT.setSize(rw, rh);
    // The normal pass (for the crease lines; silhouettes come from the full-size depth) is a whole
    // second scene render. Below High it's drawn at half size each way, a quarter of the pixels:
    // creases come out a touch softer, the outline of things stays as sharp as before.
    const nk = prefs.quality === 'high' ? 1 : NORMAL_SCALE;
    normalRT.setSize(Math.max(1, Math.floor(rw * nk)), Math.max(1, Math.floor(rh * nk)));
    inkMat.uniforms.res.value.set(rw, rh);
    inkMat.uniforms.width.value = Math.max(1.5, rh / 420);   // line thickness follows screen size
    camera.aspect = w / h; camera.fov = w / h < .8 ? 68 : 55;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  // Graphics quality. Low: normal resolution, no shadows, outlines from depth only
  // (one scene pass instead of two). Auto picks Low on phones and tablets, and on a computer too
  // slow for full graphics (autoLow, below).
  let lowGfx = false, autoLow = false;
  let fullPR = 1;   // the resolution the quality setting asks for (Auto and Low may draw below it: below)
  let dynK = 1;     // how much of fullPR Auto and Low draw at just now (DYN)
  function fitPR() {
    fullPR = lowGfx ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    PR = prefs.quality === 'high' ? fullPR : fullPR * dynK;
    renderer.setPixelRatio(PR);
  }
  function applyQuality() {
    if (prefs.quality !== 'auto' && prefs.quality != null) autoLow = false;   // (picked by hand: that's what it is)
    lowGfx = prefs.quality === 'low' || (prefs.quality !== 'high' && (coarse || autoLow));
    dynK = 1;
    sun.castShadow = !lowGfx;
    const sm = prefs.quality === 'high' && !coarse ? 2048 : 1024;   // (Auto: a smaller shadow map, a pass a quarter the size)
    if (sun.shadow.mapSize.x !== sm) { sun.shadow.mapSize.set(sm, sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    inkMat.uniforms.useNormals.value = lowGfx ? 0 : 1;
    resize();
  }
  applyQuality();
  // Auto and Low keep up with the computer, every 2 s (a window). Auto on a computer slower than
  // TO_LOW frames a second for LOW_AFTER windows running turns the heaviest effects down first, a
  // step at a time, for this visit (and says so once): the painted style's sun rays, then its
  // brushstroke filter (fxCut, 031: both work on every pixel of the screen), then Low (no shadows);
  // the resolution stays. Then, Auto (Low) and Low: slower than
  // about 45 frames a second draws a step coarser (down to DYN.MIN of the setting's own), and three
  // windows in a row with room to spare step back up. High always draws everything, at full resolution.
  const DYN = { WINDOW: 2, SLOW: 1 / 45, FAST: 1 / 57, STEP_DOWN: .15, STEP_UP: .1, MIN: .45, TO_LOW: 1 / 40, LOW_AFTER: 2 };
  let dynT = 0, dynN = 0, dynCalm = 0, dynFloor = 0, fxToldSlow = false;
  UI.onFrame(dt => {
    if (prefs.quality === 'high' || document.hidden || !inGame()) { dynT = dynN = 0; return; }
    dynT += dt; dynN++;
    if (dynT < DYN.WINDOW) return;
    const avg = dynT / dynN; dynT = dynN = 0;
    if (avg > 1) return;   // (a stall, or a tab coming back: not a measure)
    if (!lowGfx && !navigator.webdriver) {   // Auto, full graphics: lighter effects first, never a lower resolution (the browser tests, drawing in software, only soften as before)
      dynFloor = avg > DYN.TO_LOW ? dynFloor + 1 : 0;
      if (dynFloor >= DYN.LOW_AFTER) {
        dynFloor = 0;
        const painted = inkMat.uniforms.paint.value > .5;
        if (painted && fxCut < 2) fxCut++;
        else { autoLow = true; applyQuality(); }
        if (!fxToldSlow) { fxToldSlow = true; toast('The game was running slowly, so some effects are turned down to keep it smooth (same resolution). Settings > Graphics to change it.'); }
      }
      return;
    }
    let next = dynK;
    if (avg > DYN.SLOW) { next = Math.max(DYN.MIN, dynK - DYN.STEP_DOWN); dynCalm = 0; }
    else if (avg < DYN.FAST && ++dynCalm >= 3) { next = Math.min(1, dynK + DYN.STEP_UP); dynCalm = 0; }
    if (Math.abs(next - dynK) > .01) { dynK = next; resize(); }
  });
  if (/[?&]debug/.test(location.search)) { renderer.info.autoReset = false; window.__dbg = { renderer, scene, camera, chunks, chunkObjs: () => chunkObjs, veil: () => ({ open: [...openRegions], turnAt: veilTurnAt, blocks: (x, z) => veilBlocks(x, z) }), objects: () => objects, stats, mobs, joy: () => ({ ...joy }), setCam: (pt, d) => { if (pt != null) pitch = pt; if (d != null) camDist = d; },
    pos: () => ({ x: px, z: pz }), remotes: () => remotes, heldModel: k => heldModel(k), itemIcon: k => itemIcon(k), lookAt: (x, z) => { yaw = Math.atan2(-(x - px), -(z - pz)); },
    washups: () => washups, bugs: () => bugs, previewJournal: keys => { keys.forEach(k => { journal.mine[k] = 1 + (k.length % 3); journal.firsts[k] = journal.firsts[k] || 'aiman'; }); },
    setEnv: e => setEnv(e), cloudSheet: () => clouds.slice(0, 12).map(c => c.material.map.image.toDataURL()), send: m => net && net.open && net.send(m), teleport: (x, z) => { px = x; pz = z; if (net && net.open) net.send({ t: 'pos', x: px, z: pz, face, moving: false, sprint: false, cam: 0 }); }, floorAt: (x, z, y) => floorAt(x, z, y), setHealth: v => { stats.health = v; }, drops: () => drops, hop: () => hop, why: () => ({ state, air: hop.air, knockT, down: stats.down, ex: nrg.exhausted, panel: panelOpen(), h: heightAt(px, pz) }), addFire: f => addFire(f), hero: () => hero, cut: () => Cut, cutJump: T => { Cut.T = T; }, startCut: r => startCutscene(r), carvings: () => carvings, read: id => readCarving(carvings.get(id)),
    recarve: (id, text, st) => { const c = carvings.get(id); setCarvings([{ id, key: c.key, x: c.x, z: c.z, face: c.mesh.rotation.y, text, state: st || 'active', tally: [2, 5] }], id, 'new'); }, face: () => face, gy: () => groundAt(px, pz), board: () => board, openPanel: w => togglePanel(w), patches: l => { myPatches = l; setPatches(hero, l); },
    looks: () => ({ UI, WG, mulberry32 }), lanterns: () => lanterns, previewLantern: (id, lit) => { const l = lanterns.get(id); setLantern({ ...l, lit, fuel: 400 }); },
    chips: () => chipMeshes.filter(m => m.visible), target: () => target, cooldown: () => cooldown, swingKindFor: o => swingKindFor(o), cave: () => caveDbg(),
    // (how long the screen filter alone takes, ms a pass: drawn n times over and waited for)
    postMs: (n = 8) => { const gl = renderer.getContext(), px = new Uint8Array(4), t0 = performance.now(); renderer.setRenderTarget(null); for (let i = 0; i < n; i++) renderer.render(inkScene, inkCam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - t0) / n; },
    sceneMs: (n = 3) => { const gl = renderer.getContext(), px = new Uint8Array(4), t0 = performance.now(); renderer.setRenderTarget(colorRT); for (let i = 0; i < n; i++) renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); renderer.setRenderTarget(null); return (performance.now() - t0) / n; },   // (and the island itself, one colour pass)
    pr: () => PR, travel: () => ({ climb: climb && climb.kind, glide, y: hop.y, energy: nrg.energy }), setEnergy: v => { nrg.energy = v; nrg.exhausted = v <= 0; } }; }

