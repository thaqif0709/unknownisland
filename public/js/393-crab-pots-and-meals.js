  // ================= Crab pots, and being well fed (flag `forage`) =================
  // Crab pots (server/systems/forage.js): hold one and press E facing shallow sea to set it; a red
  // and white float bobs over it, and after the next sunrise there are crabs or shrimp inside. E
  // beside one hauls up the catch (or takes your empty pot back). Being well fed (`me.fed`): a
  // little badge under the bars with what it does and how long is left; 'sight' sees further
  // (390-loop.js asks UI.fed). Recipes made at the Cooking Shelter ask UI.cookhouseNear.
  const forOn = () => WG.feature('forage');
  const potM = { wood: soft(0x8A6A4A), float: soft(0xD9534A), floatW: soft(0xF4EFE2), line: soft(0xCDB68A) };
  const pots = new Map();   // id -> { id, x, z, by, n, g, float }
  function potModel() {
    const g = new THREE.Group(), cage = new THREE.Group();
    for (const [x, z] of [[-.2, -.15], [.2, -.15], [-.2, .15], [.2, .15]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .3, 4), potM.wood); p.position.set(x, .15, z); cage.add(p); }
    for (const y of [.02, .15, .29]) for (const [w, d, x, z] of [[.42, .02, 0, -.15], [.42, .02, 0, .15], [.02, .32, -.2, 0], [.02, .32, .2, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, .02, d), potM.wood); b.position.set(x, y, z); cage.add(b); }
    g.add(cage);
    const float = new THREE.Group(), top = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8, 0, 6.28, 0, Math.PI / 2), potM.float), bot = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8, 0, 6.28, Math.PI / 2, Math.PI / 2), potM.floatW);
    float.add(top, bot);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 4), potM.line);
    g.add(float, line);
    shadows(g);
    return { g, float, line };
  }
  function setPots(list) {
    const seen = new Set();
    for (const k of list) {
      seen.add(k.id);
      let p = pots.get(k.id);
      if (!p) { const m = potModel(); p = { ...k, ...m }; scene.add(m.g); pots.set(k.id, p); }
      Object.assign(p, k);
      const ground = groundAt(k.x, k.z);
      p.g.position.set(k.x, ground, k.z);
      p.depth = Math.max(.1, -ground);
    }
    for (const [id, p] of pots) if (!seen.has(id)) { scene.remove(p.g); pots.delete(id); }
  }
  UI.net.on('welcome', m => setPots(m.pots || []));
  UI.net.on('pots', m => setPots(m.list || []));
  UI.onFrame(() => {
    const now = performance.now() / 1000;
    for (const p of pots.values()) {
      const y = p.depth + .02 + Math.sin(now * 1.6 + p.id) * .03;   // the float bobs on the surface over it
      p.float.position.set(.25, y, 0); p.float.rotation.z = Math.sin(now * 1.3 + p.id) * .15;
      p.line.position.set(.12, (y + .3) / 2, 0); p.line.scale.y = Math.max(.05, y - .3); p.line.rotation.z = Math.atan2(.25, y);
    }
  });

  const potNear = () => { let best = null, bd = RULES.FORAGE.POT.REACH; for (const p of pots.values()) { const d = Math.hypot(p.x - px, p.z - pz); if (d < bd) { bd = d; best = p; } } return best; };
  // holding a pot, facing shallow sea: where it would go (or why not)
  function potSpot() {
    if (heldKey() !== 'crab_pot') return null;
    const a = aimFace(), x = px + Math.sin(a) * 1.6, z = pz + Math.cos(a) * 1.6, g = heightAt(x, z), D = RULES.FORAGE.POT.DEPTH;
    return { a, ok: g <= D[1] && g >= D[0], why: g > D[1] ? 'Face shallow sea to set the crab pot' : g < D[0] ? 'Too deep for the crab pot here' : '' };
  }
  UI.acts.push(() => {
    if (!forOn() || !net) return false;
    const p = potNear();
    if (p && (p.n > 0 || (me && p.by === me.id))) { net.send({ t: 'pot-take', id: p.id }); startSwing(hero); return true; }
    const s = potSpot();
    if (s) { if (s.ok) { net.send({ t: 'pot-set', a: +s.a.toFixed(3) }); startSwing(hero); } else toast(s.why + '.'); return true; }
    return false;
  });
  const potTag = document.createElement('div');
  potTag.className = 'revivetag hidden';
  document.body.appendChild(potTag);
  UI.onFrame(() => {
    let text = '';
    if (forOn() && state === 'play' && !panelOpen()) {
      const p = potNear(), s = !p && potSpot(), key = keyLabel(prefs.binds.act);
      if (p) text = p.n > 0 ? `Press ${key} to haul up the crab pot (${p.n} inside)` : me && p.by === me.id ? `Your crab pot: empty until after sunrise. Press ${key} to take it back` : 'Someone’s crab pot (empty)';
      else if (s) text = s.ok ? `Press ${key} to set the crab pot here` : s.why;
    }
    potTag.classList.toggle('hidden', !text);
    if (text) potTag.textContent = text;
  });

  // ---- being well fed ----
  const FED_NAME = { breath: 'Deep breath: you can stay under much longer', full: 'Well fed: hunger slower', energy: 'Full of energy: running is free', calm: 'Calm: dread rises slower', warm: 'Warm inside: the cold bites less', sight: 'Bright-eyed: you see further' };
  let fed = null, fedAt = 0;
  UI.net.on('me', m => { fed = m.fed || null; fedAt = performance.now(); });
  UI.fed = () => (fed && fed.left - (performance.now() - fedAt) / 1000 > 0 ? fed.k : null);
  const fedEl = document.createElement('div');
  fedEl.className = 'fedtag hidden'; fedEl.id = 'fedTag';
  const fedCss = document.createElement('style');
  fedCss.textContent = '.fedtag{margin-top:6px;padding:3px 8px;border:2px solid #2B211F;border-radius:10px;background:#F6E7B8;font-size:12px;font-weight:700;color:#5A3E2C;white-space:nowrap}.fedtag.hidden{display:none}';
  document.head.appendChild(fedCss);
  const fedBefore = document.getElementById('temp');
  fedBefore.parentNode.insertBefore(fedEl, fedBefore);
  let fedT = 0;
  UI.onFrame(dt => {
    if ((fedT -= dt) > 0) return; fedT = .5;
    const k = UI.fed(), left = fed ? Math.ceil(fed.left - (performance.now() - fedAt) / 1000) : 0;
    fedEl.classList.toggle('hidden', !k);
    if (k) fedEl.textContent = `${FED_NAME[k] || 'Well fed'} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  });

  // The village's Cooking Shelter, built and close by (its recipes need it; with no village, a lit fire)
  UI.cookhouseNear = () => {
    if (WG.feature('settlement')) {
      const built = UI.villageProjects ? UI.villageProjects().some(p => p.id === 'cookhouse' && p.built) : false, at = WG.SETTLEMENT.table;
      return built && Math.hypot(at.x - px, at.z - pz) < RULES.FORAGE.COOK_REACH;
    }
    return [...fires.values()].some(f => f.fuel > 0 && Math.hypot(f.x - px, f.z - pz) < RULES.REACH + 1.5);
  };
