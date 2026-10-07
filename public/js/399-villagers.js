  // ================= The villagers (flag settlement, S3) =================
  // Frogs who live at the village (server/systems/villagers.js): drawn like player frogs with
  // makeCastaway(look), a name tag in their own colour (Q18; no map dot), walking, standing, sitting
  // on the log seats, asleep in the lean-to, or hopping round the fire when there's something to
  // celebrate. The server sends where they are a few times a second, only while you're near the
  // village; here they walk smoothly between those. E beside one: they say something, in a bubble
  // (UI.acts, ahead of the village's own E when they're the nearer).
  const vill = new Map();   // id -> { name, tag, av, x, z, face, tx, tz, tface, pose, bubble, bubbleUntil, seenAt }
  const VPOSE = ['stand', 'walk', 'sit', 'sleep', 'dance'];
  function villRoster(list) {
    const want = new Set((list || []).map(v => v.id));
    for (const [id, v] of vill) if (!want.has(id)) { removeCastaway(v.av); v.tag.remove(); vill.delete(id); }
    for (const d of list || []) {
      if (vill.has(d.id)) continue;
      const tag = document.createElement('div'); tag.className = 'villtag'; tag.style.color = d.tag; tag.style.display = 'none';
      ui.tags.appendChild(tag);
      const av = makeCastaway(d.look); av.root.visible = false;
      const v = { id: d.id, name: d.name, role: d.role, tag, av, x: 0, z: 0, face: 0, tx: 0, tz: 0, tface: 0, pose: 'stand', bubble: null, bubbleUntil: 0, seenAt: 0 };
      villTagRender(v);
      vill.set(d.id, v);
    }
  }
  function villTagRender(v) { v.tag.innerHTML = (v.bubble ? `<span class="bubble">${esc(v.bubble)}</span>` : '') + esc(v.name); }
  UI.net.on('welcome', m => villRoster(WG.feature('settlement') ? m.villagers : []));
  UI.net.on('villager-roster', m => villRoster(m.list));
  UI.net.on('villagers', m => {
    const now = performance.now();
    for (const [id, x, z, face, pose] of m.list) {
      const v = vill.get(id); if (!v) continue;
      if (now - v.seenAt > 2000) { v.x = x; v.z = z; v.face = face; v.av.root.visible = true; }   // (back near the village: start where they are)
      v.tx = x; v.tz = z; v.tface = face; v.pose = VPOSE[pose] || 'stand'; v.seenAt = now;
    }
  });
  UI.net.on('villager-say', m => {
    const v = vill.get(m.id); if (!v) return;
    v.bubble = m.text; v.bubbleUntil = performance.now() + 1000 * Math.min(10, 3.5 + m.text.length / 12); villTagRender(v);   // (by the clock, as 281 does)
  });

  const _vv = new THREE.Vector3();
  UI.onFrame(dt => {
    if (!vill.size) return;
    const now = performance.now(), seatY = RULES.SETTLEMENT.SEAT_TOP;
    vill.forEach(v => {
      const fresh = now - v.seenAt < 3000;
      v.av.root.visible = fresh;
      if (!fresh) { v.tag.style.display = 'none'; return; }
      // walk toward the last place they were sent (a little faster than they walk, so they keep up)
      const dx = v.tx - v.x, dz = v.tz - v.z, d = Math.hypot(dx, dz), step = Math.min(d, RULES.VILLAGERS.SPEED * 1.25 * dt);
      if (d > 4) { v.x = v.tx; v.z = v.tz; } else if (d > .001) { v.x += dx / d * step; v.z += dz / d * step; }
      let df = v.tface - v.face; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
      v.face += df * Math.min(1, dt * 8);
      const moving = d > .03 || v.pose === 'walk';
      v.av.bench = v.av.sitting = v.pose === 'sit'; v.av.sleeping = v.pose === 'sleep';
      poseCastaway(v.av, v.x, v.z, v.face, moving ? 1 : 0, false, dt, elapsed);
      if (v.pose === 'sit') v.av.root.position.y += seatY;
      if (v.pose === 'dance' && !moving) {   // a little hop, arms up
        const k = Math.abs(Math.sin(elapsed * 6 + v.x));
        v.av.root.position.y += k * .22; v.av.armL.rotation.z = -1.1 - k * .4; v.av.armR.rotation.z = 1.1 + k * .4;
      } else if (v._danced) { v.av.armL.rotation.z = -.18; v.av.armR.rotation.z = .18; }
      v._danced = v.pose === 'dance';
      finishPose(v.av, dt, elapsed, moving);
      if (v.bubble && now > v.bubbleUntil) { v.bubble = null; villTagRender(v); }
      _vv.set(v.x, v.av.root.position.y + (v.pose === 'sleep' ? 1.1 : 2.05), v.z).project(camera);
      const far = Math.hypot(v.x - camera.position.x, v.z - camera.position.z) > 45 || (v.pose === 'sleep' && !v.bubble && Math.hypot(v.x - px, v.z - pz) > 5);   // (asleep side by side: their names only up close)
      if (_vv.z > 1 || far) v.tag.style.display = 'none';
      else { v.tag.style.display = ''; v.tag.style.transform = `translate(${(_vv.x * .5 + .5) * innerWidth}px,${(-_vv.y * .5 + .5) * innerHeight}px) translate(-50%,-100%)`; }
    });
  });

  // E: talk to the nearest villager in reach, unless the village's own E (a project's site, the
  // storehouse) is nearer.
  function villNear() {
    if (!WG.feature('settlement') || state !== 'play') return null;
    let best = null, bd = RULES.VILLAGERS.REACH;
    vill.forEach(v => { if (!v.av.root.visible) return; const d = Math.hypot(v.x - px, v.z - pz); if (d < bd) { bd = d; best = v; } });
    if (!best) return null;
    if (storeNear() && Math.hypot(VSITE.store.x - px, VSITE.store.z - pz) < bd) return null;
    const p = projNear(); if (p && PROJ[p.id] && Math.hypot(VSITE[PROJ[p.id].spot].x - px, VSITE[PROJ[p.id].spot].z - pz) < bd) return null;
    return best;
  }
  UI.acts.unshift(() => { const v = villNear(); if (!v) return false; net.send({ t: 'villager-talk', id: v.id }); return true; });
  const villPrompt = document.createElement('div');
  villPrompt.className = 'revivetag hidden';
  document.body.appendChild(villPrompt);
  UI.onFrame(() => {
    const v = !panelOpen() ? villNear() : null;
    villPrompt.classList.toggle('hidden', !v);
    if (!v) return;
    projTag.classList.add('hidden');   // (theirs is for something further off: 399-settlement.js)
    villPrompt.textContent = `Press ${keyLabel(prefs.binds.act)} to talk to ${v.name}`;
  });
  if (window.__dbg) window.__dbg.villagers = () => [...vill.values()].map(v => ({ id: v.id, name: v.name, x: v.x, z: v.z, pose: v.pose, shown: v.av.root.visible, bubble: v.bubble, near: villNear() === v }));
