  // ================= Resize =================
  const NORMAL_SCALE = .5;   // the normal pass's size below High quality (each way)
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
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
  // (one scene pass instead of two). Auto picks Low on phones and tablets.
  let lowGfx = false;
  let fullPR = 1;   // the resolution the quality setting asks for (Auto and Low may draw below it: below)
  function applyQuality() {
    lowGfx = prefs.quality === 'low' || (prefs.quality !== 'high' && coarse);
    PR = fullPR = lowGfx ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(PR);
    sun.castShadow = !lowGfx;
    const sm = prefs.quality === 'high' && !coarse ? 2048 : 1024;   // (Auto: a smaller shadow map, a pass a quarter the size)
    if (sun.shadow.mapSize.x !== sm) { sun.shadow.mapSize.set(sm, sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    inkMat.uniforms.useNormals.value = lowGfx ? 0 : 1;
    resize();
  }
  applyQuality();
  // Auto and Low: the resolution follows how fast frames come. Every 2 s, slower than about 45
  // frames a second draws a step finer-grained (down to DYN.MIN of the setting's own); three
  // windows in a row with room to spare steps back up. High always draws at its full resolution.
  const DYN = { WINDOW: 2, SLOW: 1 / 45, FAST: 1 / 57, STEP_DOWN: .15, STEP_UP: .1, MIN: .6 };
  let dynT = 0, dynN = 0, dynCalm = 0;
  UI.onFrame(dt => {
    if (prefs.quality === 'high' || document.hidden || !inGame()) { dynT = dynN = 0; return; }
    dynT += dt; dynN++;
    if (dynT < DYN.WINDOW) return;
    const avg = dynT / dynN; dynT = dynN = 0;
    if (avg > .25) return;   // (a stall, or a tab coming back: not a measure)
    let next = PR;
    if (avg > DYN.SLOW) { next = Math.max(fullPR * DYN.MIN, PR - DYN.STEP_DOWN); dynCalm = 0; }
    else if (avg < DYN.FAST && ++dynCalm >= 3) { next = Math.min(fullPR, PR + DYN.STEP_UP); dynCalm = 0; }
    if (Math.abs(next - PR) > .01) { PR = next; renderer.setPixelRatio(PR); resize(); }
  });
  if (/[?&]debug/.test(location.search)) { renderer.info.autoReset = false; window.__dbg = { renderer, scene, camera, chunks, chunkObjs: () => chunkObjs, veil: () => ({ open: [...openRegions], turnAt: veilTurnAt, blocks: (x, z) => veilBlocks(x, z) }), objects: () => objects, stats, mobs, joy: () => ({ ...joy }), setCam: (pt, d) => { if (pt != null) pitch = pt; if (d != null) camDist = d; },
    pos: () => ({ x: px, z: pz }), remotes: () => remotes, heldModel: k => heldModel(k), itemIcon: k => itemIcon(k), lookAt: (x, z) => { yaw = Math.atan2(-(x - px), -(z - pz)); },
    washups: () => washups, bugs: () => bugs, previewJournal: keys => { keys.forEach(k => { journal.mine[k] = 1 + (k.length % 3); journal.firsts[k] = journal.firsts[k] || 'aiman'; }); },
    setEnv: e => setEnv(e), cloudSheet: () => clouds.slice(0, 12).map(c => c.material.map.image.toDataURL()), send: m => net && net.open && net.send(m), teleport: (x, z) => { px = x; pz = z; if (net && net.open) net.send({ t: 'pos', x: px, z: pz, face, moving: false, sprint: false, cam: 0 }); }, floorAt: (x, z, y) => floorAt(x, z, y), setHealth: v => { stats.health = v; }, drops: () => drops, hop: () => hop, why: () => ({ state, air: hop.air, knockT, down: stats.down, ex: nrg.exhausted, panel: panelOpen(), h: heightAt(px, pz) }), addFire: f => addFire(f), hero: () => hero, cut: () => Cut, cutJump: T => { Cut.T = T; }, startCut: r => startCutscene(r), carvings: () => carvings, read: id => readCarving(carvings.get(id)),
    recarve: (id, text, st) => { const c = carvings.get(id); setCarvings([{ id, key: c.key, x: c.x, z: c.z, face: c.mesh.rotation.y, text, state: st || 'active', tally: [2, 5] }], id, 'new'); }, face: () => face, gy: () => groundAt(px, pz), board: () => board, openPanel: w => togglePanel(w), patches: l => { myPatches = l; setPatches(hero, l); },
    looks: () => ({ UI, WG, mulberry32 }), lanterns: () => lanterns, previewLantern: (id, lit) => { const l = lanterns.get(id); setLantern({ ...l, lit, fuel: 400 }); },
    chips: () => chipMeshes.filter(m => m.visible), target: () => target, cooldown: () => cooldown, swingKindFor: o => swingKindFor(o), cave: () => caveDbg(),
    pr: () => PR, travel: () => ({ climb: climb && climb.kind, glide, y: hop.y, energy: nrg.energy }), setEnergy: v => { nrg.energy = v; nrg.exhausted = v <= 0; } }; }

