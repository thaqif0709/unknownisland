  // ================= Health bars over creatures (flag mobbars) =================
  // An ordinary creature near you (the Stilled, the Crawler, the Hung...: not a boss, whose bar is
  // at the top of the screen, 396) shows a small inked bar over its head: its health in red, and
  // a pale trail behind it that catches up a moment after each blow. The server sends each
  // creature's health in the snapshot (135-mobs.js: mob.health, 0-1) and on every hit.
  (() => {
  const BAR = { ...WG.RULES.MOBBARS, W: 1.4, H: .22, LIFT: .45, TRAIL: .6 };   // NEAR, FADE (m); sprite size, over its head, trail per second
  const bars = new Map();   // mob id -> { sprite, tex, ctx, shown, trail, drawn, topAt }
  function makeBar() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 20;
    const tex = new THREE.CanvasTexture(c);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sprite.scale.set(BAR.W, BAR.H, 1); sprite.renderOrder = 9; scene.add(sprite);
    return { sprite, tex, ctx: c.getContext('2d'), shown: 1, trail: 1, drawn: null, topAt: 0, top: 2 };
  }
  function draw(b) {
    const g = b.ctx, W = 128, H = 20, r = 6;
    g.clearRect(0, 0, W, H);
    const box = (x, w, fill) => { g.beginPath(); g.roundRect(x, 3, w, H - 6, r - 2); g.fillStyle = fill; g.fill(); };
    g.beginPath(); g.roundRect(1.5, 1.5, W - 3, H - 3, r); g.fillStyle = 'rgba(43,33,31,.55)'; g.fill();
    if (b.trail > b.shown) box(3, (W - 6) * b.trail, '#F2E3B8');
    if (b.shown > 0) box(3, Math.max(4, (W - 6) * b.shown), b.shown > .35 ? '#C4574F' : '#B3392A');
    g.beginPath(); g.roundRect(1.5, 1.5, W - 3, H - 3, r); g.lineWidth = 3; g.strokeStyle = '#2B211F'; g.stroke();
    b.tex.needsUpdate = true;
    b.drawn = b.shown + ':' + b.trail.toFixed(3);
  }
  function drop(id) { const b = bars.get(id); if (!b) return; scene.remove(b.sprite); b.sprite.material.dispose(); b.tex.dispose(); bars.delete(id); }

  // a blow lands: the bar drops at once (the snapshot would catch up a moment later)
  UI.net.on('mobhit', m => { const mob = mobs.get(m.id); if (mob && mob.health != null && m.max > 0) mob.health = Math.max(0, m.hp / m.max); });

  UI.onFrame(dt => {
    const on = WG.feature('mobbars'), now = performance.now();
    for (const id of [...bars.keys()]) if (!on || !mobs.has(id)) drop(id);
    if (!on) return;
    mobs.forEach((m, id) => {
      const d = Math.hypot(m.mesh.position.x - px, m.mesh.position.z - pz);
      if (m.health == null || d > BAR.NEAR || !m.mesh.visible) { if (bars.has(id)) bars.get(id).sprite.visible = false; return; }
      const b = bars.get(id) || (bars.set(id, makeBar()), bars.get(id));
      if (now - b.topAt > 500) {   // how tall it stands right now (its pose moves it: the Hung up in the branches, the Crawler on the roof)
        const box = new THREE.Box3().setFromObject(m.mesh);
        if (isFinite(box.max.y)) b.top = Math.min(12, box.max.y - m.mesh.position.y);
        b.topAt = now;
      }
      b.shown = m.health;
      b.trail = b.trail < b.shown ? b.shown : Math.max(b.shown, b.trail - BAR.TRAIL * dt);
      if (b.drawn !== b.shown + ':' + b.trail.toFixed(3)) draw(b);
      b.sprite.visible = true;
      b.sprite.position.set(m.mesh.position.x, m.mesh.position.y + b.top + BAR.LIFT, m.mesh.position.z);
      b.sprite.material.opacity = Math.min(1, (BAR.NEAR - d) / BAR.FADE);
    });
  });
  UI.mobBars = { count: () => [...bars.values()].filter(b => b.sprite.visible).length, of: id => { const b = bars.get(id); return b ? { shown: b.shown, trail: b.trail, visible: b.sprite.visible } : null; } };
  })();
