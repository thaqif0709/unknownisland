  // ================= The villagers (flag settlement, S3) =================
  // Frogs who live at the village (server/systems/villagers.js): drawn like player frogs with
  // makeCastaway(look), a name tag in their own colour (Q18; no map dot), walking, standing, sitting
  // on the log seats, asleep in the lean-to, or hopping round the fire when there's something to
  // celebrate. The server sends where they are a few times a second, only while you're near the
  // village; here they walk smoothly between those. E beside one: they say something, in a bubble
  // (UI.acts, ahead of the village's own E when they're the nearer).
  const vill = new Map();   // id -> { name, tag, av, x, z, face, tx, tz, tface, pose, bubble, bubbleUntil, seenAt }
  const VPOSE = ['stand', 'walk', 'sit', 'sleep', 'dance', 'work', 'play'];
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
      v.av.bench = v.av.sitting = v.pose === 'sit' || v.pose === 'play'; v.av.sleeping = v.pose === 'sleep';
      poseCastaway(v.av, v.x, v.z, v.face, moving ? 1 : 0, false, dt, elapsed);
      if (v.pose === 'sit' || v.pose === 'play') { const f = UI.floorAt ? UI.floorAt(v.x, v.z) : null; v.av.root.position.y += f != null ? f : seatY; }   // (on a log, a Cooking Shelter stool, or Reed playing on the piano's bench)
      const deck = UI.dockAt ? UI.dockAt(v.x, v.z) : null;   // out on the Fishing Dock: on its planks, not in the sea
      if (deck != null) v.av.root.position.y = Math.max(v.av.root.position.y, deck);
      if (v.pose === 'dance' && !moving) {   // a little hop, arms up
        const k = Math.abs(Math.sin(elapsed * 6 + v.x));
        v.av.root.position.y += k * .22; v.av.armL.rotation.z = -1.1 - k * .4; v.av.armR.rotation.z = 1.1 + k * .4;
      } else if (v._danced) { v.av.armL.rotation.z = -.18; v.av.armR.rotation.z = .18; }
      v._danced = v.pose === 'dance';
      if (v.id === 'wade') { const rod = v.pose === 'work' && !moving ? 'rod' : null; if (v.held !== rod) { v.held = rod; setHeld(v.av, rod); } wadeLine(v, !!rod); }   // fishing, at his work (S4)
      villWork(v, !moving && (v.pose === 'work' || v.pose === 'play'), dt);
      finishPose(v.av, dt, elapsed, moving);
      if (v.bubble && now > v.bubbleUntil) { v.bubble = null; villTagRender(v); }
      _vv.set(v.x, v.av.root.position.y + (v.pose === 'sleep' ? 1.1 : 2.05), v.z).project(camera);
      const far = Math.hypot(v.x - camera.position.x, v.z - camera.position.z) > 45 || (v.pose === 'sleep' && !v.bubble && Math.hypot(v.x - px, v.z - pz) > 5);   // (asleep side by side: their names only up close)
      if (_vv.z > 1 || far) v.tag.style.display = 'none';
      else { v.tag.style.display = ''; v.tag.style.transform = `translate(${(_vv.x * .5 + .5) * innerWidth}px,${(-_vv.y * .5 + .5) * innerHeight}px) translate(-50%,-100%)`; }
    });
  });

  // A little action at their work, each their own (until S4 gives them real work): Hob pokes the
  // fire, Rivet crouches over tide junk, Wade shades their eyes and watches the water, Fen looks
  // about, and Reed sways on a log with music notes floating up. Back to normal when they stop.
  const noteTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.font = 'bold 50px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6; x.strokeStyle = '#2B2622'; x.fillStyle = '#F5ECD7';
    x.strokeText('\u266A', 32, 34); x.fillText('\u266A', 32, 34);
    return new THREE.CanvasTexture(c);
  })();
  const villNotes = [];
  function villNote(v) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex, transparent: true, depthWrite: false }));
    m.scale.setScalar(.32); m.position.set(v.x + (Math.random() - .5) * .3, v.av.root.position.y + 1.6, v.z + (Math.random() - .5) * .3);
    scene.add(m); noInk.add(m); villNotes.push({ m, t: 0, dx: (Math.random() - .5) * .25 });
  }
  // Wade's line: from the tip of his rod out to a red and white float bobbing on the water in front of him
  const wadeL = { line: null, bob: null }, wadeTip = new THREE.Vector3();
  function wadeLine(v, on) {
    if (!on || !v.av.held || !v.av.root.visible) { if (wadeL.line) wadeL.line.visible = wadeL.bob.visible = false; return; }
    if (!wadeL.line) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      wadeL.line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x2B211F })); wadeL.line.frustumCulled = false;
      wadeL.bob = new THREE.Group();
      const top = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8, 0, 6.28, 0, Math.PI / 2), soft(0xD9534A)), bot = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8, 0, 6.28, Math.PI / 2, Math.PI / 2), soft(0xF4EFE2));
      wadeL.bob.add(top, bot); scene.add(wadeL.line, wadeL.bob);
    }
    wadeL.line.visible = wadeL.bob.visible = true;
    v.av.held.updateMatrixWorld(); wadeTip.copy(v.av.held.userData.tip || new THREE.Vector3(0, .42, 1.12)).applyMatrix4(v.av.held.matrixWorld);
    // out to one side and in front, in open water (not on the dock's planks: further out if it would be)
    const t = elapsed, a = v.face + .2; let d = 4.5 + Math.sin(t * .3) * .3, bx, bz;
    for (let i = 0; i < 12; i++, d += .8) { bx = v.x + Math.sin(a) * d; bz = v.z + Math.cos(a) * d; if (!(UI.dockAt && UI.dockAt(bx, bz) != null) && groundAt(bx, bz) < -.2) break; }
    wadeL.bob.position.set(bx, Math.max(groundAt(bx, bz), 0) + .03 + Math.sin(t * 2.2) * .02, bz);
    const pos = wadeL.line.geometry.attributes.position;
    pos.setXYZ(0, wadeTip.x, wadeTip.y, wadeTip.z); pos.setXYZ(1, bx, wadeL.bob.position.y + .05, bz); pos.needsUpdate = true;
  }
  function villWork(v, on, dt) {
    const a = v.av, t = elapsed + v.x;
    if (!a.armR || !a.head) return;   // (another frog model: no little actions)
    if (!on) {
      if (v._work) { a.armR.rotation.x = 0; a.armL.rotation.x = 0; a.armL.rotation.z = -.18; a.armR.rotation.z = .18; a.head.rotation.y = 0; a.body.rotation.z = 0; v._work = false; }
      return;
    }
    v._work = true;
    if (v.id === 'hob' && Math.hypot(v.x - WG.COOK_SEATS.aisle.x, v.z - WG.COOK_SEATS.aisle.z) < .6) {   // behind the Cooking Shelter's counter: stirring a pot, tossing a pan (S4)
      a.body.rotation.x = .12; a.armR.rotation.x = -1.2 + Math.sin(t * 3.4) * .15; a.armR.rotation.z = .25 + Math.cos(t * 3.4) * .2;
      a.armL.rotation.x = -.9 + Math.max(0, Math.sin(t * 1.3)) * .5; a.head.rotation.y = Math.sin(t * .7) * .25;
    } else if (v.id === 'hob') {   // poking the fire with a stick
      a.body.rotation.x = .22; a.armR.rotation.x = -1.05 + Math.sin(t * 2.6) * .28; a.armR.rotation.z = .05;
    } else if (v.id === 'rivet') {   // crouched over something, turning it over in both hands
      a.root.position.y -= .12; a.body.rotation.x = .45; a.head.rotation.x = .3;
      a.armL.rotation.x = -1.1 + Math.sin(t * 3.1) * .18; a.armR.rotation.x = -1.1 + Math.sin(t * 3.1 + 1.6) * .18;
    } else if (v.id === 'wade') {   // a hand shading the eyes, looking slowly along the water
      a.armR.rotation.x = -.95 + Math.sin(t * .8) * .05; a.armR.rotation.z = -.1; a.head.rotation.y = Math.sin(t * .35) * .3;   // the rod held out over the water, as you hold yours (S4), the odd twitch
    } else if (v.id === 'fen') {   // looking about
      a.head.rotation.y = Math.sin(t * .5) * .7; a.head.rotation.x = -.1;
    } else if (v.id === 'reed') {   // swaying on the log, humming
      a.body.rotation.z = Math.sin(t * 2.2) * .09; a.head.rotation.x += Math.sin(t * 4.4) * .06;
      if ((v.noteT = (v.noteT || 0) - dt) <= 0) { v.noteT = 1 + Math.random() * 1.2; villNote(v); }
    }
  }
  UI.onFrame(dt => {
    for (let i = villNotes.length - 1; i >= 0; i--) {
      const n = villNotes[i]; n.t += dt;
      n.m.position.y += dt * .45; n.m.position.x += n.dx * dt; n.m.material.opacity = Math.min(1, 3 - n.t * 1.2);
      if (n.t > 2.5) { scene.remove(n.m); noInk.delete(n.m); n.m.material.dispose(); villNotes.splice(i, 1); }
    }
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
  // What E beside them does with what's in your hand (their jobs, S4: server/systems/villagers.js)
  function villAsk(v) {
    const s = slotsOn() && selSlot >= 0 ? stats.slots[selSlot] : null, k = s && s.b == null ? s.k : null;
    if (v.pose !== 'sleep' && k) {
      if (v.id === 'hob' && WG.itemInfo(k).cooks) return `ask Hob to cook the ${WG.ITEMS[k].toLowerCase()}`;
      if (v.id === 'hob' && WG.itemInfo(k).kind === 'food' && k !== 'village_meal' && meal.view) return `give Hob the ${WG.ITEMS[k].toLowerCase()} for the meal pot (${meal.view.pot}/${meal.view.cost})`;
      if (v.id === 'rivet' && WG.feature('tools') && WG.itemInfo(k).uses && s.d < WG.itemInfo(k).uses) return `ask Rivet to mend your ${WG.ITEMS[k].toLowerCase()}`;
    }
    if (v.id === 'wade' && v.pose !== 'sleep' && WG.feature('fishing')) return 'talk to Wade (ask what’s biting)';
    return `talk to ${v.name}`;
  }
  // ---- shared meals (S5, server/systems/meals.js): the bowls Hob sets out, and E to take one ----
  const meal = { view: null, g: null, shown: -1 };
  const mealM = { bowl: soft(0xE8DCC4), stew: soft(0xC0703A), pot: soft(0x3E3A36), tray: soft(0x7A5236), fish: soft(0xE8B48A), green: soft(0x5FA84E), taro: soft(0xF0E6D6),
    steam: new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: .35, depthWrite: false }) };
  function mealDraw() {
    const m = meal.view, n = m ? Math.min(m.portions, 6) : 0, key = m ? `${n}|${m.x}|${m.z}|${m.pot}` : '';
    if (meal.shown === key) return;
    meal.shown = key;
    if (meal.g) { scene.remove(meal.g); meal.g = null; }
    if (!m) return;
    const g = new THREE.Group(), base = m.counter ? 1.35 : 0;   // (on the Cooking Shelter's counter, or on the ground by the fire)
    g.position.set(m.x, groundAt(m.x, m.z) + base, m.z);
    if (m.counter) { const T = WG.SETTLEMENT.table, F = WG.SETTLEMENT.fire; g.rotation.y = Math.atan2(T.x - F.x, T.z - F.z); }   // (the row runs along the counter)
    if (!m.counter) {   // a pot on three stones by the fire
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(.22, .17, .26, 12), mealM.pot); pot.position.y = .2; g.add(pot);
      if (m.pot > 0 || n > 0) { const top = new THREE.Mesh(new THREE.CircleGeometry(.2, 12), mealM.stew); top.rotation.x = -Math.PI / 2; top.position.y = .33; g.add(top); }
    }
    if (m.counter && n) { const tray = new THREE.Mesh(new THREE.BoxGeometry(n * .34 + .1, .03, .42), mealM.tray); tray.position.y = .015; g.add(tray); }   // a wooden tray they're served on
    meal.steam = [];
    for (let i = 0; i < n; i++) {   // the bowls, in a row on a tray (the counter) or round the pot: big, full, steaming
      const b = new THREE.Group(), x = m.counter ? (i - (n - 1) / 2) * .34 : Math.cos(i / n * 6.28) * .55, z = m.counter ? 0 : Math.sin(i / n * 6.28) * .55;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.14, .09, .1, 14), mealM.bowl), soup = new THREE.Mesh(new THREE.SphereGeometry(.125, 14, 6, 0, 6.28, 0, Math.PI / 2), mealM.stew);
      soup.scale.y = .35; soup.position.y = .045; b.add(bowl, soup);
      for (const [dx, dz, c] of [[-.04, .02, mealM.fish], [.04, -.03, mealM.green], [.02, .05, mealM.taro]]) { const bit = new THREE.Mesh(new THREE.SphereGeometry(.03, 7, 5), c); bit.scale.y = .5; bit.position.set(dx, .085, dz); b.add(bit); }
      b.position.set(x, .08, z); g.add(b);
      const st = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), mealM.steam); st.position.set(x, .25, z); st.userData.ph = i * 1.7; g.add(st); meal.steam.push(st);
    }
    shadows(g); scene.add(g); meal.g = g;
  }
  UI.onFrame(() => {   // the steam off the bowls, curling up and fading
    if (!meal.steam) return;
    const t = elapsed;
    for (const st of meal.steam) { const k = (t * .5 + st.userData.ph) % 1; st.position.y = .2 + k * .45; st.scale.setScalar(.6 + k * 1.2); st.material.opacity = .35 * (1 - k); }
  });
  UI.net.on('welcome', m => { meal.view = m.village && m.village.meal || null; mealDraw(); });
  UI.net.on('village', m => { meal.view = m.meal || null; mealDraw(); });
  const mealNear = () => WG.feature('settlement') && meal.view && meal.view.portions > 0 && state === 'play' && Math.hypot(meal.view.x - px, meal.view.z - pz) < RULES.SETTLEMENT.MEAL.REACH;
  // by the bowls, E takes one; with food in your hand, it's for Hob (to cook, or for the pot)
  function mealFirst() { const s = slotsOn() && selSlot >= 0 ? stats.slots[selSlot] : null; return mealNear() && !(s && s.b == null && WG.itemInfo(s.k).kind === 'food'); }
  UI.acts.push(() => { if (!mealNear() || (villNear() && !mealFirst())) return false; net.send({ t: 'meal-take' }); return true; });
  const mealTag = document.createElement('div');
  mealTag.className = 'revivetag hidden';
  document.body.appendChild(mealTag);
  UI.onFrame(() => {
    const show = !panelOpen() && mealNear() && (!villNear() || mealFirst());
    mealTag.classList.toggle('hidden', !show);
    if (show) mealTag.textContent = `Press ${keyLabel(prefs.binds.act)} to take a bowl of Hob’s meal (${meal.view.portions} left)`;
  });

  // where villagers are sitting (a seat they're on is taken: 399-settlement.js seatSnap)
  UI.villagersSeated = () => [...vill.values()].filter(v => v.av.root.visible && (v.pose === 'sit' || v.pose === 'play')).map(v => [v.tx, v.tz]);
  // Rivet, close enough to make his recipes with (300-recipe-book-and-settings.js asks), and awake
  UI.villagerNear = id => { const v = vill.get(id); return !!v && v.av.root.visible && v.pose !== 'sleep' && Math.hypot(v.x - px, v.z - pz) < RULES.VILLAGERS.JOB_REACH; };
  UI.acts.unshift(() => { const v = villNear(); if (!v || mealFirst()) return false; net.send({ t: 'villager-talk', id: v.id }); return true; });
  const villPrompt = document.createElement('div');
  villPrompt.className = 'revivetag hidden';
  document.body.appendChild(villPrompt);
  UI.onFrame(() => {
    const v = !panelOpen() && !mealFirst() ? villNear() : null;
    villPrompt.classList.toggle('hidden', !v);
    const main = document.getElementById('prompt'); if (main) main.style.visibility = v ? 'hidden' : '';   // (E is theirs now: not two prompts on top of each other)
    if (!v) return;
    projTag.classList.add('hidden');   // (theirs is for something further off: 399-settlement.js)
    villPrompt.textContent = `Press ${keyLabel(prefs.binds.act)} to ${villAsk(v)}`;
  });
  if (window.__dbg) window.__dbg.villagers = () => [...vill.values()].map(v => ({ id: v.id, name: v.name, x: v.x, z: v.z, pose: v.pose, shown: v.av.root.visible, bubble: v.bubble, near: villNear() === v, y: +v.av.root.position.y.toFixed(3), ground: +groundAt(v.x, v.z).toFixed(3), floor: UI.floorAt ? UI.floorAt(v.x, v.z) : null }));
