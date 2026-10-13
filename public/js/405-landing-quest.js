  // ================= The Landing's quest steps that need more than a carving (flag settlement) =================
  // What the stones' views carry for them (server/systems/sleeper.js questView):
  //  - defend (step 1): a note at the top while the fires are being defended, and the time left;
  //  - hum (step 3): three small humming stones round the watch stone; the carving hums their tune
  //    (each glows and sings in turn) and E touches the one you're by;
  //  - dig (step 4): three driftwood stakes round the spot where the bell is buried; E with a shovel
  //    in hand digs it up. Rung, the sea draws back for a while (`ebb`).
  const lq = { hum: null, humMeshes: [], dig: null, digMeshes: [], ev: null, play: null, ebbUntil: 0, ebbOf: 1, glow: [0, 0, 0] };
  const lqCss = document.createElement('style');
  lqCss.textContent = `#questNote{position:fixed;left:50%;top:calc(max(14px,env(safe-area-inset-top)) + 34px);transform:translateX(-50%);z-index:30;
background:rgba(43,33,31,.82);color:#F4ECD8;font:600 13px sans-serif;padding:6px 12px;border-radius:999px;pointer-events:none;white-space:nowrap}
#questNote.hidden{display:none}`;
  document.head.appendChild(lqCss);
  const lqNote = document.createElement('div');
  lqNote.id = 'questNote'; lqNote.className = 'hidden'; lqNote.setAttribute('role', 'status');
  document.body.appendChild(lqNote);
  const lqTag = document.createElement('div');
  lqTag.className = 'revivetag hidden'; document.body.appendChild(lqTag);

  // ---- the humming stones: small, round-shouldered, a pale band that lights when it sings ----
  const lqStoneM = soft(0x8E877C), lqBandM = new THREE.MeshBasicMaterial({ color: 0xBFE6E0, transparent: true, opacity: .35 });
  const HUM_HZ = [392, 494, 587];   // G, B, D: three notes that sit well together
  function lqHumStone(x, z) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.32, .5, 1.1, 7), lqStoneM); body.position.y = .5; g.add(body);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.33, 8, 6), lqStoneM); cap.position.y = 1.05; cap.scale.y = .6; g.add(cap);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.43, .45, .14, 7, 1, true), lqBandM.clone()); band.position.y = .62; g.add(band); noInk.add(band);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: carveGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, color: 0xBFE6E0 }));
    halo.scale.setScalar(2.6); halo.position.y = .8; g.add(halo); noInk.add(halo);
    g.position.set(x, groundAt(x, z) - .05, z); shadows(g); band.castShadow = halo.castShadow = false;
    scene.add(g);
    return { g, band, halo };
  }
  function lqHumTone(i, ok = true) {
    if (!Sound.ctx || prefs.sounds === false) return;
    const c = Sound.ctx, t0 = c.currentTime, s = lq.hum && lq.hum.stones[i], d = s ? Math.hypot(s[0] - px, s[1] - pz) : 0, vol = Math.max(0, .22 - d / 220);
    for (const [f, g] of ok ? [[HUM_HZ[i], 1], [HUM_HZ[i] * 2, .25]] : [[HUM_HZ[i] * .94, 1], [HUM_HZ[i] * 1.06, .8]]) {
      const o = c.createOscillator(), gn = c.createGain(); o.type = ok ? 'sine' : 'triangle'; o.frequency.value = f;
      gn.gain.setValueAtTime(.0001, t0); gn.gain.exponentialRampToValueAtTime(vol * g + .0001, t0 + .08); gn.gain.exponentialRampToValueAtTime(.0001, t0 + 1.3);
      o.connect(gn); gn.connect(Sound.out('sfx')); o.start(t0); o.stop(t0 + 1.4);
    }
  }
  function lqSetHum(h) {
    const key = h ? JSON.stringify(h.stones) : '';
    if (key !== (lq.hum ? JSON.stringify(lq.hum.stones) : '')) {
      lq.humMeshes.forEach(m => { scene.remove(m.g); noInk.delete(m.band); noInk.delete(m.halo); });
      lq.humMeshes = h ? h.stones.map(([x, z]) => lqHumStone(x, z)) : [];
      if (h) lq.play = { at: 0, next: .6 };   // (they've just come up: hear the tune)
    }
    lq.hum = h;
  }
  // The tune, played on the stones: each glows and sings in turn.
  function lqPlayTune() { if (lq.hum && !lq.play) lq.play = { at: 0, next: .3 }; }

  // ---- the stakes over the bell ----
  const lqStakeM = soft(0x9C8A6E), lqMoundM = soft(0xC9B48A);
  function lqSetDig(d) {
    const key = d ? `${d.x},${d.z},${d.dug}` : '';
    if (key === (lq.dig ? `${lq.dig.x},${lq.dig.z},${lq.dig.dug}` : '')) { lq.dig = d; return; }
    lq.digMeshes.forEach(m => scene.remove(m)); lq.digMeshes = [];
    lq.dig = d;
    if (!d) return;
    for (const [x, z] of d.stakes) {
      const g = new THREE.Group(), r = mulberry32(Math.round(x * 7 + z * 13));
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.05, .08, 1.3, 5), lqStakeM); post.position.y = .55; g.add(post);
      g.rotation.set((r() - .5) * .35, r() * 3, (r() - .5) * .35);
      g.position.set(x, groundAt(x, z) - .1, z); shadows(g); scene.add(g); lq.digMeshes.push(g);
    }
    if (!d.dug) {   // a low hump of sand where it lies
      const m = new THREE.Mesh(new THREE.SphereGeometry(.7, 10, 6), lqMoundM); m.scale.set(1, .18, 1); m.position.set(d.x, groundAt(d.x, d.z), d.z); shadows(m); scene.add(m); lq.digMeshes.push(m);
    }
  }

  function lqFromCarvings(list) {
    let hum = null, dig = null, ev = null;
    for (const v of list || []) {
      if (v.hum) hum = v.hum;
      if (v.dig) dig = v.dig;
      if (v.event === 'defend') ev = { until: performance.now() + v.ends, x: v.x, z: v.z };
    }
    if (!WG.feature('settlement')) hum = dig = ev = null;
    lqSetHum(hum); lqSetDig(dig); lq.ev = ev;
  }
  UI.net.on('welcome', m => { lq.hum = null; lqFromCarvings(m.carvings); });
  UI.net.on('carvings', m => { lqFromCarvings(m.list); if (m.why === 'progress' && lq.hum && lq.hum.at === 0 && lqNearHum(30)) lqPlayTune(); });
  UI.net.on('hum', m => {
    Sound.init();
    lqHumTone(m.i, m.ok);
    lq.glow[m.i] = m.ok ? 1 : .6;
    if (!m.ok) { lq.play = null; setTimeout(lqPlayTune, 1600); }   // (wrong, or too slow: the tune again)
  });
  UI.net.on('quest-event', m => { if (m.k === 'defend') { Sound.init(); if (Sound.rumble) Sound.rumble(.6); } });
  UI.net.on('ebb', m => { lq.ebbUntil = performance.now() + m.s * 1000; lq.ebbOf = m.s * 1000; });

  const lqNearHum = r => lq.hum && lq.hum.stones.some(([x, z]) => Math.hypot(x - px, z - pz) < r);
  const lqHumAt = () => { if (!lq.hum) return -1; let best = -1, bd = RULES.SLEEPER.QUEST.HUM.REACH + RULES.REACH; lq.hum.stones.forEach(([x, z], i) => { const d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; best = i; } }); return best; };
  const lqDigNear = () => lq.dig && !lq.dig.dug && Math.hypot(lq.dig.x - px, lq.dig.z - pz) < RULES.SLEEPER.QUEST.DIG.REACH + RULES.REACH;
  const lqShovel = () => { const s = slotsOn() && selSlot >= 0 && stats.slots ? stats.slots[selSlot] : null; return !!(s && s.k === 'shovel'); };
  UI.acts.unshift(() => {
    if (myCave) return false;
    const i = lqHumAt();
    if (i >= 0) { net.send({ t: 'hum-touch', i }); startSwing(hero); return true; }
    if (lqDigNear()) { if (!lqShovel()) { toast('Something is buried under the stakes. Hold a shovel and press E to dig.'); return true; } net.send({ t: 'bell-dig' }); startSwing(hero); return true; }
    return false;
  });

  UI.onFrame(dt => {
    // the tune: a stone every .75 s, then a pause; played again now and then while frogs are near
    if (lq.hum && lq.play && (lq.play.next -= dt) <= 0) {
      const i = lq.hum.seq[lq.play.at];
      lqHumTone(i); lq.glow[i] = 1;
      lq.play.at++; lq.play.next = .75;
      if (lq.play.at >= lq.hum.seq.length) lq.play = null;
    }
    lq.humMeshes.forEach((m, i) => {
      lq.glow[i] = Math.max(0, lq.glow[i] - dt * 1.4);
      m.halo.material.opacity = lq.glow[i] * .9; m.band.material.opacity = .35 + lq.glow[i] * .65;
      m.g.position.y = groundAt(m.g.position.x, m.g.position.z) - .05 + Math.sin(elapsed * 2 + i) * .02;
    });
    // the sea drawing back when the bell rings: down over 4 s, held, back over 6 s
    const left = lq.ebbUntil - performance.now();
    if (left > 0) {
      const gone = lq.ebbOf - left, k = Math.min(1, gone / 4000, left / 6000);
      sea.position.y = -1.4 * k;
    }
    // the prompt by a humming stone or the stakes, and the note while the fires are defended
    const here = state === 'play' && !panelOpen() && !myCave;
    const hi = here ? lqHumAt() : -1, dig = here && lqDigNear();
    lqTag.classList.toggle('hidden', hi < 0 && !dig);
    if (hi >= 0 || dig) ui.prompt.classList.add('hidden');   // (E is ours here: not the stones or palm behind)
    if (hi >= 0) lqTag.textContent = `Press ${keyLabel(prefs.binds.act)} to touch the humming stone`;
    else if (dig) lqTag.textContent = lqShovel() ? `Press ${keyLabel(prefs.binds.act)} to dig under the stakes` : 'Something is buried here (hold a shovel to dig)';
    const ev = lq.ev, secs = ev ? Math.max(0, Math.ceil((ev.until - performance.now()) / 1000)) : 0;
    const show = here && ev && secs > 0 && Math.hypot(ev.x - px, ev.z - pz) < 120;
    if (show) lqNote.textContent = `Keep both fires burning: ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    lqNote.classList.toggle('hidden', !show);
  });
  // hear the tune when you come up to the stones (once each time you arrive)
  let lqWasNear = false;
  UI.onFrame(() => { const n = !!lqNearHum(16); if (n && !lqWasNear) lqPlayTune(); lqWasNear = n; });
  if (window.__dbg) __dbg.landingQuest = () => ({ hum: lq.hum, dig: lq.dig, ev: !!lq.ev, ebb: lq.ebbUntil > performance.now(), seaY: sea.position.y, note: lqNote.classList.contains('hidden') ? '' : lqNote.textContent, tag: lqTag.classList.contains('hidden') ? '' : lqTag.textContent });
