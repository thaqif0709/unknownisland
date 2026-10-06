  // ================= Dormant bosses (flag settlement, the Landing's quests S0) =================
  // A boss that lies in the world from the start (RULES.BOSSES.DORMANT; the welcome's `dormant`
  // says where): the Tidewife on the west shore, a wreck half sunk in the sand with her lanterns
  // dark, her legs and claws buried, so she reads as a wreck and nothing more. Drawn with her own model in a still pose while she isn't
  // fighting; once beaten, her broken shell stays there, darker and lower, without kelp or sail.
  // E beside her ('boss-wake') looks at the wreck, or, with lamp oil, lights her lanterns: the
  // server decides whether that wakes her (only the Landing's last quest, or after she settled
  // back down). Now and then at night one lantern flickers.
  const dormant = new Map();   // id -> { id, x, z, face, mesh, flickerAt }
  const DORM_SINK = -1.55, BEATEN_SINK = -1.8;   // m her body sits below her feet's usual height: deep enough that her legs are under the sand

  function stillPose(d, beaten) {
    const u = d.mesh.userData;
    if (!u.body) return;
    u.body.position.y = beaten ? BEATEN_SINK : DORM_SINK;
    u.body.rotation.set(beaten ? .1 : .04, 0, beaten ? .22 : .1);   // settled crooked in the sand
    u.light.intensity = 0;
    u.glow.emissiveIntensity = 0;
    u.glow.color.setHex(0x4a3f33);   // (cold glass; this model's glow is its own)
    u.eyes.forEach(e => { e.flame.visible = false; e.halo.visible = false; e.stalk.scale.y = .55; e.lamp.position.set(e.tip.x, e.tip.y * .55, e.tip.z); });   // eyestalks drawn in
    u.arms.forEach(a => { a.visible = false; });   // claws buried: nothing says crab, only wreck
    u.kelp.visible = !beaten;
    u.sail.visible = !beaten;
  }
  function dormantShow(d) {
    const b = UI.bosses.get(d.id), st = b ? b.state : 'dormant';
    const want = st !== 'fighting';
    if (want && !d.mesh) {
      const def = MOB_KINDS['boss_' + d.id];
      if (!def) return;
      d.mesh = def.make(0);
      if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
      d.mesh.position.set(d.x, groundAt(d.x, d.z), d.z);
      d.mesh.rotation.y = d.face;
      scene.add(d.mesh);
    }
    if (d.mesh) { d.mesh.visible = want; if (want) stillPose(d, st === 'beaten'); }
  }
  UI.net.on('welcome', m => {
    dormant.forEach(d => d.mesh && scene.remove(d.mesh));
    dormant.clear();
    for (const r of m.dormant || []) dormant.set(r.id, { ...r, mesh: null, flickerAt: 0 });
    layoutReady.then(() => dormant.forEach(dormantShow));
  });
  UI.net.on('boss', v => { const d = dormant.get(v.id); if (d) dormantShow(d); });

  // E beside her (asked by 230-actions act() through UI.bosses.act, before a beaten boss's echo)
  const nearDormant = () => {
    let best = null;
    dormant.forEach(d => {
      const b = UI.bosses.get(d.id), r = RULES.BOSSES.DORMANT[d.id];
      if (b && (b.state === 'fighting' || b.state === 'beaten')) return;
      if (r && Math.hypot(d.x - px, d.z - pz) < r.REACH) best = d;
    });
    return best;
  };
  const echoAct = UI.bosses.act;
  UI.bosses.act = () => {
    if (WG.feature('settlement') && state === 'play' && net) {
      const d = nearDormant();
      if (d) { net.send({ t: 'boss-wake', id: d.id }); return true; }
    }
    return echoAct();
  };

  const wreckTag = document.createElement('div');
  wreckTag.className = 'revivetag hidden';
  document.body.appendChild(wreckTag);
  UI.onFrame(() => {
    const d = state === 'play' ? nearDormant() : null;
    wreckTag.classList.toggle('hidden', !d);
    if (d) {
      const r = RULES.BOSSES.DORMANT[d.id], oil = (stats.inv[r.WAKE_ITEM] || 0) > 0;
      wreckTag.textContent = `Press ${keyLabel(prefs.binds.act)} to ${oil ? 'light the old lanterns' : 'look at the old wreck'}`;
    }
    // now and then, at night, one of her lanterns flickers in its sleep
    const now = performance.now();
    dormant.forEach(dd => {
      const u = dd.mesh && dd.mesh.visible && dd.mesh.userData, b = UI.bosses.get(dd.id);
      if (!u || !u.glow || (b && b.state === 'beaten')) return;
      if (!dd.flickerAt) dd.flickerAt = now + 20000 + Math.random() * 40000;
      const on = WG.nightFactor(t) > .5 && now > dd.flickerAt && now < dd.flickerAt + 350;
      u.glow.emissiveIntensity = on ? .5 : 0;
      if (now > dd.flickerAt + 350) dd.flickerAt = now + 30000 + Math.random() * 60000;
    });
  });
  if (window.__dbg) __dbg.dormant = () => [...dormant.values()].map(d => ({ id: d.id, shown: !!(d.mesh && d.mesh.visible), y: d.mesh ? +d.mesh.userData.body.position.y.toFixed(2) : null, near: nearDormant() === d }));
