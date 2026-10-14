  // ================= Foraging (flag `forage`) =================
  // How the things you forage on the Landing look and what E says over them: little clusters of
  // mushrooms in the forest (the toadstools you used to only see, 090, now grow as these), wild
  // mint in the meadows and by the springs, and seaweed at the water's edge. The server places
  // them (WG.generateObjects) and decides what E does (server/systems/forage.js).
  const forM = {
    stem: soft(0xEFE3C8), gills: soft(0xE6D2B0), red: soft(0xB8504A), rust: soft(0xC0704F), brown: soft(0x8A5E3E), tan: soft(0xB08A5E), spot: soft(0xFFFFFF),
    mint: soft(0x5FA84E), mintDk: soft(0x4A8A3E), mintStem: soft(0x5B7A3E), lilac: soft(0xB9A2D8),
    weed: soft(0x5E5A2E, { side: THREE.DoubleSide }), weed2: soft(0x7A6A34, { side: THREE.DoubleSide }), bladder: soft(0x6E6436), wet: soft(0x9C8A6A),
  };
  // one toadstool: a stem that bulges a little, gills, a round cap with a curled rim, maybe white spots
  function toadstool(g, x, z, k, cap, spots, rng) {
    const t = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.LatheGeometry([[.05, 0], [.058, .04], [.052, .1], [.045, .15], [.05, .17]].map(([r, y]) => new THREE.Vector2(r, y)), 10), forM.stem);
    const gills = new THREE.Mesh(new THREE.CylinderGeometry(.14, .06, .02, 14), forM.gills); gills.position.y = .158;
    const top = new THREE.Mesh(new THREE.LatheGeometry([[.14, .02], [.165, .015], [.17, .035], [.15, .07], [.11, .12], [.06, .15], [.001, .16]].map(([r, y]) => new THREE.Vector2(r, y)), 14), cap);
    top.position.y = .15;
    t.add(stem, gills, top);
    if (spots) for (const [sx, sz, sy] of [[.03, -.02, .308], [-.07, .03, .292], [.05, .09, .276], [-.02, -.11, .269], [.12, -.03, .254]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(.026, 6, 4), forM.spot); s.scale.set(1, .45, 1); s.position.set(sx, sy, sz); t.add(s);
    }
    t.position.set(x, 0, z); t.scale.setScalar(k); t.rotation.set(rr(rng, -.12, .12), rng() * 6.28, rr(rng, -.12, .12));
    g.add(t);
  }
  const stubs = (g, rng, n, mat, r = .08) => {
    for (let i = 0; i < n; i++) { const a = rng() * 6.28, d = rng() * r, s = new THREE.Mesh(new THREE.CylinderGeometry(.03, .035, .04, 6), mat); s.position.set(Math.cos(a) * d, .02, Math.sin(a) * d); g.add(s); }
  };

  Object.assign(UI.things, {
    // a cluster of mushrooms: red toadstools with white spots, or plain brown ones
    mushroom: {
      solid: false, swing: null,
      label: o => (o.state.picked ? 'Mushrooms (picked; more by morning)' : 'Pick mushrooms'),
      make(rng) {
        const g = new THREE.Group(), full = new THREE.Group(), stub = new THREE.Group();
        const red = rng() < .55, n = 3 + ((rng() * 3) | 0);
        for (let i = 0; i < n; i++) {
          const a = i / (n - 1) * 6.28 + rng() * .5, k = i ? rr(rng, .55, .85) : rr(rng, 1, 1.15), d = i ? .2 * (1.15 + k) * rr(rng, .95, 1.15) : 0;   // (the small ones round the big one, caps clear of it)
          const cap = red ? (rng() < .7 ? forM.red : forM.rust) : (rng() < .6 ? forM.brown : forM.tan);
          toadstool(full, Math.cos(a) * d, Math.sin(a) * d, k, cap, red, rng);
        }
        stubs(stub, rng, n, forM.stem, .2);
        g.add(full, stub);
        return { g, parts: { full, stub } };
      },
      state(o, s) { o.parts.full.visible = !s.picked; o.parts.stub.visible = !!s.picked; },
    },
    // wild mint: a clump of upright stems, pairs of bright crinkled leaves, little lilac flower spikes
    mint: {
      solid: false, swing: null,
      label: o => (o.state.picked ? 'Wild mint (picked; new leaves by morning)' : 'Pick wild mint'),
      make(rng) {
        const g = new THREE.Group(), full = new THREE.Group(), stub = new THREE.Group(), n = 6 + ((rng() * 4) | 0);
        for (let i = 0; i < n; i++) {
          const a = rng() * 6.28, d = rr(rng, 0, .14), h = rr(rng, .22, .38), lean = rr(rng, 0, .25), x = Math.cos(a) * d, z = Math.sin(a) * d;
          const st = new THREE.Group(); st.position.set(x, 0, z); st.rotation.set(Math.sin(a) * lean, rng() * 6.28, -Math.cos(a) * lean); full.add(st);
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(.008, .011, h, 4), forM.mintStem); stem.position.y = h / 2; st.add(stem);
          for (let k = 0; k < 3; k++) {   // leaf pairs up the stem, each pair turned a quarter from the last
            const y = h * (.35 + k * .25), sz = .06 * (1 - k * .2);
            for (const sd of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(sz, 7, 5), k % 2 ? forM.mint : forM.mintDk); l.scale.set(1, .22, .6); l.position.set(sd * sz * .9 * (k % 2 ? 0 : 1), y, sd * sz * .9 * (k % 2 ? 1 : 0)); l.rotation.set(0, k % 2 ? Math.PI / 2 : 0, sd * -.35); st.add(l); }
          }
          if (rng() < .5) { const f = new THREE.Mesh(new THREE.CylinderGeometry(.012, .02, .07, 6), forM.lilac); f.position.y = h + .03; st.add(f); }
        }
        stubs(stub, rng, 5, forM.mintStem, .12);
        g.add(full, stub);
        return { g, parts: { full, stub } };
      },
      state(o, s) { o.parts.full.visible = !s.picked; o.parts.stub.visible = !!s.picked; },
    },
    // seaweed: dark olive ribbons draped over the wet sand, with a few little air bladders
    seaweed: {
      solid: false, swing: null,
      label: o => (o.state.picked ? 'Wet sand (the sea brings more by morning)' : 'Gather seaweed'),
      make(rng) {
        const g = new THREE.Group(), full = new THREE.Group(), stub = new THREE.Group(), n = 4 + ((rng() * 3) | 0);
        for (let i = 0; i < n; i++) {
          const len = rr(rng, .4, .75), w = rr(rng, .06, .1), geo = new THREE.PlaneGeometry(w, len, 1, 8), p = geo.attributes.position, ph = rng() * 6, bend = rr(rng, .05, .12);
          for (let j = 0; j < p.count; j++) { const y = p.getY(j), t = y / len + .5; p.setX(j, p.getX(j) * (1 - t * .5) + Math.sin(t * 7 + ph) * bend); p.setZ(j, .012 + Math.abs(Math.sin(t * 9 + ph)) * .02); }
          geo.computeVertexNormals();
          const m = new THREE.Mesh(geo, i % 2 ? forM.weed : forM.weed2); m.rotation.set(-Math.PI / 2, 0, rng() * 6.28); m.position.set(rr(rng, -.08, .08), .005 + i * .004, rr(rng, -.08, .08)); full.add(m);
        }
        for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.022, 6, 4), forM.bladder); b.scale.set(1, .7, 1.3); b.position.set(rr(rng, -.2, .2), .03, rr(rng, -.2, .2)); full.add(b); }
        const patch = new THREE.Mesh(new THREE.CircleGeometry(.28, 12), forM.wet); patch.rotation.x = -Math.PI / 2; patch.position.y = .006; patch.scale.set(1, .7, 1); stub.add(patch);
        g.add(full, stub);
        return { g, parts: { full, stub } };
      },
      state(o, s) { o.parts.full.visible = !s.picked; o.parts.stub.visible = !!s.picked; },
    },
  });

  // ---- the second lot: wild garlic, taro, beehives, salt, shellfish, nests, glowcaps ----
  Object.assign(forM, {
    garlic: soft(0x5E9A48, { side: THREE.DoubleSide }), garlicFl: soft(0xF6F3EA), taro: soft(0x4F8A3E, { side: THREE.DoubleSide }), taroVein: soft(0x7FB45E),
    taroStem: soft(0x6E8E4A), soil: soft(0x6A4E38), snag: soft(0x5A4636), snagIn: soft(0x2E241C), comb: soft(0xC99A3A), combDk: soft(0x9A6A2A), bee: soft(0x2B211F),
    saltRock: soft(0x9A948A), salt: soft(0xF4F2EC), wetRock: soft(0x5E5A56), mussel: soft(0x2A2C3A), limpet: soft(0xB8AE9A), twig: soft(0x8A6A4A), egg: soft(0xD8E4E6), eggDot: soft(0x6E7A6A),
    glowStem: new THREE.MeshBasicMaterial({ color: 0xBFE8F2 }), glowCap: new THREE.MeshBasicMaterial({ color: 0x7FE0F0 }), moss: soft(0x4F6A44),
  });
  Object.assign(forM, { snag: soft(0x6A5A4C), rotWood: soft(0xA8957A), barkDk: soft(0x3E3128), fungus: soft(0xD8C49A), combOld: soft(0xB07A2A), honey: soft(0xE0A030), beeGold: soft(0xE0A83A), wing: new THREE.MeshBasicMaterial({ color: 0xE8F2F4, transparent: true, opacity: .55, side: THREE.DoubleSide }) });
  forM.comb = soft(0xE8B84A, { map: (() => {   // a honeycomb: rows of little hexagonal cells, some capped
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#E8B84A'; x.fillRect(0, 0, 64, 64);
    for (let r = 0; r < 9; r++) for (let q = 0; q < 9; q++) { const cx = q * 8 + (r % 2) * 4, cy = r * 7; x.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + Math.PI / 6; x.lineTo(cx + Math.cos(a) * 3.6, cy + Math.sin(a) * 3.6); } x.closePath(); x.fillStyle = (q * 7 + r * 3) % 5 ? '#F2C860' : '#C98A2A'; x.fill(); x.strokeStyle = '#A8701E'; x.lineWidth = 1; x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 8); return t; })() });
  // the hive's comb face, painted: hexagonal cells glowing gold (lighter at the top, some capped),
  // the lower half thick with bees; and robbed, dark empty cells torn ragged
  function combTexture(robbed) {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
    const r = mulberry32(robbed ? 77 : 41), cell = 16;
    x.fillStyle = robbed ? '#3A2414' : '#C98A2A'; x.fillRect(0, 0, S, S);
    for (let row = 0; row * cell * .87 < S + cell; row++) for (let q = 0; q * cell < S + cell; q++) {
      const cx = q * cell + (row % 2) * cell / 2, cy = row * cell * .87, t = cy / S;
      x.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + Math.PI / 6; x.lineTo(cx + Math.cos(a) * cell * .5, cy + Math.sin(a) * cell * .5); } x.closePath();
      if (robbed) x.fillStyle = r() < .2 ? '#B07A2A' : r() < .5 ? '#2A1A10' : '#4A3020';
      else { const l = 1 - t * .55, capped = r() < .18; x.fillStyle = capped ? `rgb(${248 * l | 0},${226 * l | 0},${150 * l | 0})` : `rgb(${255 * l | 0},${(205 - t * 30) * l | 0},${(80 - t * 40) * l | 0})`; }
      x.fill(); x.strokeStyle = robbed ? '#1A100A' : '#8A5A1A'; x.lineWidth = 1.2; x.stroke();
    }
    // the bees: a carpet over the lower half (its top edge wavy), thinning out upwards
    const n = robbed ? 30 : 900, edge = X => S * (.5 + .05 * Math.sin(X / S * 9) + .03 * Math.sin(X / S * 23));
    for (let i = 0; i < n; i++) {
      const bx = r() * S, top = robbed ? S * .3 : edge(bx), by = robbed ? top + r() * (S - top) : (r() < .96 ? top + Math.pow(r(), .7) * (S - top) : top - r() * S * .15), a = r() * 6.28, k = 1.7;
      x.save(); x.translate(bx, by); x.rotate(a); x.scale(k, k);
      x.fillStyle = 'rgba(225,238,245,.6)'; x.beginPath(); x.ellipse(-2, -3, 3.6, 2, .6, 0, 7); x.ellipse(-2, 3, 3.6, 2, -.6, 0, 7); x.fill();
      x.fillStyle = '#C98A2A'; x.strokeStyle = '#1A100A'; x.lineWidth = .8; x.beginPath(); x.ellipse(0, 0, 6, 3.2, 0, 0, 7); x.fill(); x.stroke();
      x.fillStyle = '#2A1A0E'; x.fillRect(-3.4, -3, 1.4, 6); x.fillRect(-.6, -3.2, 1.4, 6.4); x.fillRect(2.2, -2.8, 1.2, 5.6);
      x.fillStyle = '#1A100A'; x.beginPath(); x.arc(6, 0, 2.3, 0, 7); x.fill();
      x.restore();
    }
    // darker towards the rim of the hollow, as if it goes back into the tree
    const grad = x.createRadialGradient(S / 2, S / 2, S * .34, S / 2, S / 2, S * .52);
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(30,18,8,.85)'); x.fillStyle = grad; x.fillRect(0, 0, S, S);
    const t = new THREE.CanvasTexture(c); return t;
  }
  forM.combFace = new THREE.MeshBasicMaterial({ map: combTexture(false) });   // (lit from within, like honey in the sun)
  forM.combRobbed = soft(0xFFFFFF, { map: combTexture(true) });
  // bark: fibres running up it in dark grooves (the trunk is twisted, so they spiral)
  forM.bark = soft(0x8E7E6A, { map: (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#8E7E6A'; x.fillRect(0, 0, 64, 256);
    const r = mulberry32(9);
    for (let i = 0; i < 26; i++) { let px = r() * 64; x.beginPath(); x.moveTo(px, 0); for (let y = 0; y <= 256; y += 16) { px += (r() - .5) * 5; x.lineTo(px, y); } x.strokeStyle = r() < .5 ? '#3E3026' : '#5A4A3A'; x.lineWidth = 1 + r() * 2.5; x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); return t; })() });
  forM.leafA = soft(0x4E8A3E); forM.leafB = soft(0x6FA055);
  // the bees round a hive drift in slow circles (only the hives near enough to be drawn are moved)
  const hives = new Set();
  UI.onFrame(() => {
    const now = performance.now() / 1000;
    for (const sw of hives) {
      if (!sw.parent || !sw.parent.parent) { hives.delete(sw); continue; }
      if (!sw.parent.visible) continue;
      sw.rotation.y = now * .6;
      for (const b of sw.children) b.position.y += Math.sin(now * 3 + b.userData.ph) * .002;
    }
  });
  // the nearest hive with its bees (not robbed) to (x, z), for their hum (355): { d, x, y, z } or null
  const hiveAt = new THREE.Vector3();
  UI.hiveNear = (x, z) => {
    let best = null;
    for (const sw of hives) {
      if (!sw.parent || !sw.parent.visible || !sw.parent.parent || !sw.parent.parent.visible) continue;
      sw.getWorldPosition(hiveAt);
      const d = Math.hypot(hiveAt.x - x, hiveAt.z - z);
      if (!best || d < best.d) best = { d, x: hiveAt.x, y: hiveAt.y, z: hiveAt.z };
    }
    return best;
  };
  // which of these show depends on the clock: shellfish at low tide, glowcaps at night (onFrame)
  const tideShown = new Set(), nightShown = new Set();
  const lowTideNow = () => Caves.tideLevel(t) < RULES.FORAGE.LOW_TIDE;
  let forT = 0;
  UI.onFrame(dt => {
    if ((forT -= dt) > 0) return; forT = .2;
    const low = lowTideNow(), night = WG.nightFactor(t) > .5;
    for (const o of tideShown) { if (!o.parts) { tideShown.delete(o); continue; } o.parts.full.visible = low && !o.state.picked; o.parts.wet.visible = !low; }
    for (const o of nightShown) {
      if (!o.parts) { nightShown.delete(o); if (o._halo) { glowLayer.scene.remove(o._halo); o._halo = null; } continue; }
      o.parts.full.visible = night && !o.state.picked; o.parts.stub.visible = !o.parts.full.visible;
      // and they glow: a small soft light on each cap, on top of the night's fog (050's glowLayer,
      // like the glowing bugs: 170), when you're near enough and no hill is in the way
      capHalo(o, o.parts.full.visible && !myCave && Math.hypot(o.x - camera.position.x, o.z - camera.position.z) < 40 && !glowLayer.hidden(o.x, groundAt(o.x, o.z) + .12, o.z));
    }
  });
  let capGlowMat = null;   // (one material for every cap's glow: made the first time, 170's halo texture)
  function capHalo(o, on) {
    if (!capGlowMat) capGlowMat = new THREE.SpriteMaterial({ map: haloTex, color: 0x7FE0F0, transparent: true, opacity: .4, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false });
    if (!on) { if (o._halo) o._halo.visible = false; return; }
    if (!o._halo) {   // a small soft glow on each cap itself (not one big light over the patch)
      o._halo = new THREE.Group(); const at = new THREE.Vector3();
      o.parts.full.updateWorldMatrix(true, true);   // (its parents too: where the patch really stands)
      o.parts.full.children.forEach(m => {
        if (m.material !== forM.glowCap) return;
        const sp = new THREE.Sprite(capGlowMat); m.getWorldPosition(at); sp.position.copy(at); sp.position.y += .02; sp.scale.set(.3, .3, 1); o._halo.add(sp);   // (subtle: a faint shine on the cap, not a lamp)
      });
      glowLayer.scene.add(o._halo);
    }
    o._halo.visible = true;
  }

  Object.assign(UI.things, {
    // wild garlic: a low clump of broad bright leaves, white star flowers on thin stalks
    garlic: {
      solid: false, swing: null,
      label: o => (o.state.picked ? 'Wild garlic (dug up; more by morning)' : 'Pick wild garlic'),
      make(rng) {
        const g = new THREE.Group(), full = new THREE.Group(), stub = new THREE.Group();
        for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + rng() * .4, len = rr(rng, .11, .16), arm = new THREE.Group(); arm.rotation.y = a; const l = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 5), forM.garlic); l.scale.set(.035, .008, len); l.position.set(0, .05, len * .8); l.rotation.x = -rr(rng, .35, .6); arm.add(l); full.add(arm); }
        for (let i = 0; i < 3; i++) {
          const a = rng() * 6.28, h = rr(rng, .25, .34), st = new THREE.Mesh(new THREE.CylinderGeometry(.006, .008, h, 4), forM.taroStem); st.position.set(Math.cos(a) * .04, h / 2, Math.sin(a) * .04); full.add(st);
          for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.014, 5, 4), forM.garlicFl), ka = k / 6 * 6.28; b.position.set(Math.cos(a) * .04 + Math.cos(ka) * .03, h + .01, Math.sin(a) * .04 + Math.sin(ka) * .03); full.add(b); }
        }
        stubs(stub, rng, 4, forM.garlic, .08);
        g.add(full, stub);
        return { g, parts: { full, stub } };
      },
      state(o, s) { o.parts.full.visible = !s.picked; o.parts.stub.visible = !!s.picked; },
    },
    // taro: a few huge heart-shaped leaves on tall stalks, nodding; the root is under them
    taro: {
      solid: false, swing: 'dig',
      label: o => (o.state.picked ? 'Taro (dug up; new roots in a couple of days)' : `Dig up taro${has('shovel') ? '' : ' (needs a shovel)'}`),
      make(rng) {
        const g = new THREE.Group(), full = new THREE.Group(), stub = new THREE.Group(), n = 3 + ((rng() * 3) | 0);
        for (let i = 0; i < n; i++) {
          const a = i / n * 6.28 + rng() * .6, h = rr(rng, .55, .95), lean = rr(rng, .15, .4), tip = new THREE.Vector3(Math.cos(a) * Math.sin(lean) * h, h * Math.cos(lean), Math.sin(a) * Math.sin(lean) * h);
          const st = new THREE.Mesh(new THREE.CylinderGeometry(.012, .02, h, 5), forM.taroStem); st.position.copy(tip).multiplyScalar(.5); st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().normalize()); full.add(st);
          const holder = new THREE.Group(); holder.position.copy(tip); holder.rotation.y = Math.PI / 2 - a; full.add(holder);
          const tilt = new THREE.Group(); tilt.rotation.x = rr(rng, .5, .9); holder.add(tilt);   // the leaf droops away from its stalk
          for (const sd of [-1, 1]) { const lobe = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), forM.taro); lobe.scale.set(.13, .012, .24); lobe.position.set(sd * .07, 0, .18); lobe.rotation.y = sd * .3; tilt.add(lobe); }
          const vein = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .4, 3), forM.taroVein); vein.rotation.x = Math.PI / 2; vein.position.set(0, .014, .2); tilt.add(vein);
        }
        const mound = new THREE.Mesh(new THREE.SphereGeometry(.22, 10, 6, 0, 6.28, 0, Math.PI / 2), forM.soil); mound.scale.y = .25; stub.add(mound);
        stubs(stub, rng, 2, forM.taroStem, .05);
        g.add(full, stub);
        return { g, parts: { full, stub } };
      },
      state(o, s) { o.parts.full.visible = !s.picked; o.parts.stub.visible = !!s.picked; },
    },
    // a gnarled, rotten old snag (after Thaqif's reference photo): bark twisting up it in thick folds
    // that roll round a big oval hollow in its side, and in the hollow a wild bees' nest: one great face
    // of honeycomb glowing gold, its lower half carpeted with bees, more flying round it; leafy
    // undergrowth round its foot. Robbed: the comb is torn back to dark, empty cells.
    hive: {
      solid: true, swing: null,
      label: o => (o.state.picked ? 'A beehive (robbed; honey again in a couple of days)' : `Take wild honey${(() => { const s = slotsOn() && selSlot >= 0 ? stats.slots[selSlot] : null; return s && s.k === 'torch' ? '' : ' (a torch in hand keeps the bees calm)'; })()}`),
      make(rng) {
        const g = new THREE.Group(), full = new THREE.Group(), stub = new THREE.Group(), swarm = new THREE.Group();
        const h = rr(rng, 2.2, 2.7), R0 = .52, R1 = .32, lean = rr(rng, .03, .08), seed = rng() * 50, twist = rr(rng, .5, .8);
        const radAt = y => (R0 + (R1 - R0) * Math.min(1, y / h)) * (y < .4 ? 1 + (.4 - y) * 1.1 : 1);   // (flaring out at the foot)
        const leanAt = y => lean * y * y / h;
        const RX = .27, RY = .4, hy = h * .5, nearHole = (a, y) => Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < .9 && Math.abs(y - hy) < .6;
        // the trunk: knobbly, leaning, twisted (its grooves spiral up), open at the top
        const tg = new THREE.CylinderGeometry(1, 1, h, 20, 14, true), tp = tg.attributes.position;
        for (let i = 0; i < tp.count; i++) {
          const x = tp.getX(i), y = tp.getY(i) + h / 2, a0 = Math.atan2(tp.getZ(i), x), a = a0 + y * twist;
          let k = radAt(y) * (1 + .1 * WG.vnoise(a * 2.2 + seed, y * 2.3) + .06 * Math.sin(a * 6));
          const da = Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)), e = (da * radAt(hy) / (RX * 1.1)) ** 2 + ((y - hy) / (RY * 1.08)) ** 2;
          if (e < 1) k *= .62 + .38 * e * e;   // (the hollow, deepest in the middle)
          else if (e < 1.6) k *= 1 + .08 * (1 - Math.abs(e - 1.25) / .35);   // (its rim swells out a little)
          tp.setXYZ(i, Math.cos(a) * k + leanAt(y), y, Math.sin(a) * k);
        }
        tg.computeVertexNormals();
        g.add(new THREE.Mesh(tg, forM.bark));
        // thick folds of bark winding up it, and two that roll round the hollow
        const fold = (pts, r, mat) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 24, r, 6, false), mat); g.add(m); return m; };
        for (let i = 0; i < 5; i++) {
          const a0 = i / 5 * 6.28 + rng() * .5, pts = [];
          for (let k = 0; k <= 10; k++) { const y = .1 + k / 10 * (h - .3), a = a0 + y * twist * 1.1, r = radAt(y) * 1.03; if (nearHole(a, y)) { if (pts.length > 2) break; else continue; } pts.push([Math.cos(a) * r + leanAt(y), y, Math.sin(a) * r]); }
          if (pts.length > 2) fold(pts, rr(rng, .035, .06), i % 2 ? forM.bark : forM.barkDk);
        }
        const hr = radAt(hy) * 1.02, hx = leanAt(hy);
        for (const sd of [-1, 1]) {   // the rolled lips either side, sweeping from the foot up past the hollow
          const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12, ang = -Math.PI / 2 + t * Math.PI * 1.15, ex = RX * 1.22 + .02 * Math.sin(t * 9), ey = RY * 1.15;
            const x = sd * Math.cos(ang) * ex, y = hy + Math.sin(ang) * ey - (1 - t) * .25, R = radAt(y) * 1.08, z = Math.sqrt(Math.max(0, R * R - x * x)); pts.push([leanAt(y) + x, y, z]); }
          fold(pts, .08, forM.bark); fold(pts.map(([x, y, z]) => [x + sd * .08, y - .06, z - .05]), .055, forM.barkDk);
        }
        // the hollow: a dark recess, the comb face filling it and bulging out a little
        const face = (mat, bulge) => {
          const geo = new THREE.CircleGeometry(1, 28, 0, 6.28), fp = geo.attributes.position;
          for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i); fp.setZ(i, bulge * (1 - x * x - y * y)); }
          geo.computeVertexNormals();
          const m = new THREE.Mesh(geo, mat); m.scale.set(RX * 1.08, RY * 1.06, 1); m.position.set(hx, hy, radAt(hy) * .74); return m;
        };
        full.add(face(forM.combFace, .22)); stub.add(face(forM.combRobbed, .06));
        const rim = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 6, 28), forM.bark); rim.scale.set(RX * 1.1, RY * 1.08, .9); rim.position.set(hx, hy, hr * .98); g.add(rim);
        // the broken top: a dark hollow, and splinters of pale rotten wood round the rim
        const top = new THREE.Mesh(new THREE.CircleGeometry(R1 * .85, 12), forM.snagIn); top.rotation.x = -Math.PI / 2; top.position.set(leanAt(h), h - .12, 0); g.add(top);
        for (let i = 0; i < 9; i++) {
          const a = i / 9 * 6.28 + rng() * .3, sh = rr(rng, .12, i % 3 ? .35 : .7), sp = new THREE.Mesh(new THREE.ConeGeometry(rr(rng, .04, .08), sh, 4), i % 2 ? forM.rotWood : forM.bark);
          sp.position.set(leanAt(h) + Math.cos(a) * R1 * .9, h + sh / 2 - .04, Math.sin(a) * R1 * .9); sp.rotation.set(rr(rng, -.25, .25), rng() * 3, rr(rng, -.25, .25)); g.add(sp);
        }
        // rot: pale wood where the bark has come away, woodpecker holes, moss, shelf fungus
        for (let i = 0; i < 5; i++) {
          const y = rr(rng, .5, h - .3), a = rng() * 6.28, r = radAt(y) * 1.02;
          if (nearHole(a, y)) continue;
          const d = new THREE.Mesh(new THREE.CircleGeometry(i < 2 ? rr(rng, .025, .04) : rr(rng, .08, .14), 8), i < 2 ? forM.snagIn : forM.rotWood); d.scale.y = i < 2 ? 1 : 1.8;
          d.position.set(leanAt(y) + Math.cos(a) * r, y, Math.sin(a) * r); d.lookAt(d.position.x + Math.cos(a), y, d.position.z + Math.sin(a)); g.add(d);
        }
        for (let i = 0; i < 8; i++) {
          const y = i < 4 ? rr(rng, .05, .3) : rr(rng, .5, 1.6), a = i < 4 ? rng() * 6.28 : Math.PI + rr(rng, -.6, .6), r = radAt(y);
          const m = new THREE.Mesh(new THREE.SphereGeometry(rr(rng, .1, .17), 8, 5), forM.moss); m.scale.set(1, .5, .35); m.position.set(leanAt(y) + Math.cos(a) * r, y, Math.sin(a) * r); m.rotation.y = -a + Math.PI / 2; g.add(m);
        }
        for (let i = 0; i < 4; i++) {
          const y = h * .72 + i * .12 + rng() * .05, a = -1.6 + i * .12 + rr(rng, -.1, .1), r = radAt(y) * .95, w = rr(rng, .1, .16);
          const f = new THREE.Mesh(new THREE.CylinderGeometry(w, w * .9, .035, 10, 1, false, -Math.PI / 2, Math.PI), forM.fungus); f.scale.set(1, 1, .7);
          f.position.set(leanAt(y) + Math.cos(a) * r, y, Math.sin(a) * r); f.rotation.y = -a + Math.PI / 2; g.add(f);
        }
        // roots, and leafy undergrowth round the foot
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + rng() * .4, root = new THREE.Mesh(new THREE.ConeGeometry(.13, .7, 5), forM.bark); root.position.set(Math.cos(a) * .5, .08, Math.sin(a) * .5); root.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25); g.add(root); }
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * 6.28 + rng() * .5, d = rr(rng, .55, .85), cx = Math.cos(a) * d, cz = Math.sin(a) * d;
          for (let k = 0; k < 7; k++) {
            const la = rng() * 6.28, l = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 5), k % 2 ? forM.leafA : forM.leafB), len = rr(rng, .14, .24);
            l.scale.set(len * .6, .012, len); const arm = new THREE.Group(); arm.position.set(cx, rr(rng, .05, .25), cz); arm.rotation.y = la; l.position.z = len * .8; l.rotation.x = -rr(rng, .2, .6); arm.add(l); g.add(arm);
          }
        }
        // a few honey drips, a few bees crawling at the edge of the comb, and more flying round
        for (let i = 0; i < 3; i++) {
          const x = hx + rr(rng, -.14, .14), len = rr(rng, .1, .25), y = hy - RY - .06 - len / 2;
          const d = new THREE.Mesh(new THREE.CylinderGeometry(.012, .016, len, 5), forM.honey); d.position.set(x, y, hr + .02); full.add(d);
          const drop = new THREE.Mesh(new THREE.SphereGeometry(.022, 7, 5), forM.honey); drop.scale.y = 1.3; drop.position.set(x, y - len / 2, hr + .02); full.add(drop);
        }
        const bee = parent => { const b = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(.016, 6, 4), forM.beeGold); body.scale.set(.75, .7, 1.3); b.add(body);
          const head = new THREE.Mesh(new THREE.SphereGeometry(.009, 5, 4), forM.bee); head.position.z = .02; b.add(head);
          const wings = new THREE.Mesh(new THREE.CircleGeometry(.016, 6), forM.wing); wings.scale.set(1.6, .7, 1); wings.position.y = .012; wings.rotation.x = -Math.PI / 2; b.add(wings);
          parent.add(b); return b; };
        for (let i = 0; i < 7; i++) { const b = bee(full), a = rng() * 6.28; b.position.set(hx + Math.cos(a) * RX * 1.05, hy + Math.sin(a) * RY * 1.05, hr + .07); b.rotation.set(rr(rng, -1, 1), rng() * 6.28, 0); }
        for (let i = 0; i < 20; i++) { const b = bee(swarm), a = rng() * 6.28, d = rr(rng, .3, .7); b.position.set(Math.cos(a) * d, rr(rng, -.4, .5), Math.sin(a) * d); b.rotation.y = -a; b.userData.ph = rng() * 6.28; }
        swarm.position.set(hx, hy, hr + .3); swarm.userData.animated = true; full.add(swarm);
        hives.add(swarm);
        g.add(full, stub);
        return { g, parts: { full, stub, swarm } };
      },
      state(o, s) { o.parts.full.visible = !s.picked; o.parts.stub.visible = !!s.picked; },
    },
    // a rock above the tide line, crusted white with salt: half of it gone after one scrape, bare after two
    salt: {
      solid: false, swing: 'mine',
      label: o => ((o.state.left ?? 2) > 0 ? 'Scrape off sea salt' : 'A bare rock (the salt crusts again in a couple of days)'),
      make(rng) {
        const g = new THREE.Group(), r = rr(rng, .38, .5), rock = new THREE.Mesh(lumpy(r, rng, 1), forM.saltRock); rock.scale.set(1.2, .55, 1); rock.position.y = r * .2; g.add(rock);
        const crust1 = new THREE.Group(), crust2 = new THREE.Group();
        for (let i = 0; i < 16; i++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * r * .75, c = new THREE.Mesh(new THREE.SphereGeometry(rr(rng, .1, .16), 8, 5), forM.salt); c.scale.set(1.1, .32, 1); c.position.set(Math.cos(a) * d * 1.2, r * .2 + r * .52 * Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) + .025, Math.sin(a) * d); (i % 2 ? crust2 : crust1).add(c); }
        for (let i = 0; i < 6; i++) {   // white runs down its sides, and a few glinting crystals
          const a = rng() * 6.28, run = new THREE.Mesh(new THREE.SphereGeometry(.06, 6, 4), forM.salt); run.scale.set(.6, 1.6, .25); run.position.set(Math.cos(a) * r * 1.05, r * .3, Math.sin(a) * r * .9); run.rotation.y = -a + Math.PI / 2; (i % 2 ? crust2 : crust1).add(run);
          const cr = new THREE.Mesh(new THREE.BoxGeometry(.035, .035, .035), forM.salt); cr.position.set(Math.cos(a + 1) * r * .4, r * .75, Math.sin(a + 1) * r * .4); cr.rotation.set(rng(), rng(), rng()); (i % 2 ? crust1 : crust2).add(cr);
        }
        g.add(crust1, crust2);
        return { g, parts: { crust1, crust2 } };
      },
      state(o, s) { const left = s.left ?? 2; o.parts.crust1.visible = left > 0; o.parts.crust2.visible = left > 1; },
    },
    // rocks at the water's edge: black mussels and pale limpets on them, but only above the water at low tide
    shells: {
      solid: false, swing: null,
      label: o => (!lowTideNow() ? 'Rocks under the sea (come back at low tide)' : o.state.picked ? 'Picked clean (the tide brings more by morning)' : `Prise off ${o.id % 2 ? 'limpets' : 'mussels'}`),
      make(rng, o) {
        const g = new THREE.Group(), full = new THREE.Group(), wet = new THREE.Group();
        const limpet = o && o.id % 2;
        for (let i = 0; i < 3; i++) {
          const r = rr(rng, .2, .38), rx = rr(rng, -.25, .25), rz = rr(rng, -.25, .25), m = new THREE.Mesh(lumpy(r, rng, 1), forM.wetRock); m.scale.set(1.2, .5, 1); m.position.set(rx, r * .15, rz); g.add(m);
          for (let k = 0; k < 6; k++) {   // stuck all over the rock's top and sides
            const a = rng() * 6.28, d = rr(rng, 0, .75) * r, y = r * .15 + r * .5 * .8 * Math.sqrt(1 - (d / r) ** 2) + .005;
            const sh = limpet ? new THREE.Mesh(new THREE.ConeGeometry(.05, .045, 8), forM.limpet) : new THREE.Mesh(new THREE.SphereGeometry(.045, 7, 5), forM.mussel);
            if (!limpet) { sh.scale.set(.6, .45, 1.4); sh.rotation.y = rng() * 6.28; }
            sh.position.set(rx + Math.cos(a) * d * 1.2, y, rz + Math.sin(a) * d); full.add(sh);
          }
        }
        const foam = new THREE.Mesh(new THREE.RingGeometry(.35, .5, 16), forM.salt); foam.rotation.x = -Math.PI / 2; foam.position.y = .05; wet.add(foam);
        g.add(full, wet);
        return { g, parts: { full, wet } };
      },
      state(o) { tideShown.add(o); o.parts.full.visible = lowTideNow() && !o.state.picked; o.parts.wet.visible = !lowTideNow(); },
    },
    // a bird's nest of twigs in the dune grass, with a speckled egg in it of a morning
    nest: {
      solid: false, swing: null,
      label: o => (o.state.picked ? 'An empty nest (an egg again by morning)' : 'Take the egg'),
      make(rng) {
        const g = new THREE.Group(), full = new THREE.Group();
        for (let i = 0; i < 3; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(.13 - i * .015, .035, 5, 14), forM.twig); ring.rotation.set(Math.PI / 2 + rr(rng, -.2, .2), 0, rng() * 6); ring.position.y = .035 + i * .02; g.add(ring); }
        for (let i = 0; i < 8; i++) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, .25, 3), forM.twig); const a = rng() * 6.28; tw.position.set(Math.cos(a) * .14, .06, Math.sin(a) * .14); tw.rotation.set(rr(rng, 1.2, 1.9), a, 0); g.add(tw); }
        const egg = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), forM.egg); egg.scale.set(1, 1.3, 1); egg.position.y = .08; full.add(egg);
        for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(.008, 4, 3), forM.eggDot); const a = rng() * 6.28, y = rr(rng, -.03, .04); d.position.set(Math.cos(a) * .043 * Math.sqrt(1 - (y / .06) ** 2), .08 + y, Math.sin(a) * .043 * Math.sqrt(1 - (y / .06) ** 2)); full.add(d); }
        g.add(full);
        return { g, parts: { full } };
      },
      state(o, s) { o.parts.full.visible = !s.picked; },
    },
    // glowcaps: a few small pale mushrooms that glow blue, only up at night (by day: a patch of moss)
    glowcap: {
      solid: false, swing: null,
      label: o => (WG.nightFactor(t) <= .5 ? 'A damp patch of moss (something grows here at night)' : o.state.picked ? 'Glowcaps (picked; more tomorrow night)' : 'Pick a glowcap'),
      make(rng) {
        const g = new THREE.Group(), full = new THREE.Group(), stub = new THREE.Group();
        for (let i = 0; i < 4; i++) {
          const a = rng() * 6.28, d = i ? rr(rng, .05, .12) : 0, h = rr(rng, .08, .16), x = Math.cos(a) * d, z = Math.sin(a) * d;
          const st = new THREE.Mesh(new THREE.CylinderGeometry(.008, .012, h, 5), forM.glowStem); st.position.set(x, h / 2, z); full.add(st);
          const cap = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 5, 0, 6.28, 0, Math.PI / 2), forM.glowCap); cap.scale.y = .8; cap.position.set(x, h, z); full.add(cap);
        }
        const moss = new THREE.Mesh(new THREE.CircleGeometry(.2, 10), forM.moss); moss.rotation.x = -Math.PI / 2; moss.position.y = .01; g.add(moss);
        stubs(stub, rng, 3, forM.moss, .1);
        g.add(full, stub);
        return { g, parts: { full, stub } };
      },
      state(o) { nightShown.add(o); const n = WG.nightFactor(t) > .5; o.parts.full.visible = n && !o.state.picked; o.parts.stub.visible = !o.parts.full.visible; },
    },
  });
