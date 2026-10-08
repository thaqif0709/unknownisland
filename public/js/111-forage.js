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
  // which of these show depends on the clock: shellfish at low tide, glowcaps at night (onFrame)
  const tideShown = new Set(), nightShown = new Set();
  const lowTideNow = () => Caves.tideLevel(t) < RULES.FORAGE.LOW_TIDE;
  let forT = 0;
  UI.onFrame(dt => {
    if ((forT -= dt) > 0) return; forT = .5;
    const low = lowTideNow(), night = WG.nightFactor(t) > .5;
    for (const o of tideShown) { if (!o.parts) { tideShown.delete(o); continue; } o.parts.full.visible = low && !o.state.picked; o.parts.wet.visible = !low; }
    for (const o of nightShown) { if (!o.parts) { nightShown.delete(o); continue; } o.parts.full.visible = night && !o.state.picked; o.parts.stub.visible = !o.parts.full.visible; }
  });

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
    // a rotten old snag, broken off at the top: peeling bark, cracks, moss and shelf fungus, and in a
    // ragged hollow in its side a wild bees' nest: wax combs hanging in rows, honey running down the
    // bark, bees crawling over the comb and more flying round it (robbed: torn stumps of comb)
    hive: {
      solid: true, swing: null,
      label: o => (o.state.picked ? 'A beehive (robbed; honey again in a couple of days)' : `Take wild honey${(() => { const s = slotsOn() && selSlot >= 0 ? stats.slots[selSlot] : null; return s && s.k === 'torch' ? '' : ' (a torch in hand keeps the bees calm)'; })()}`),
      make(rng) {
        const g = new THREE.Group(), full = new THREE.Group(), stub = new THREE.Group(), swarm = new THREE.Group();
        const h = rr(rng, 2, 2.5), R0 = .42, R1 = .27, lean = rr(rng, .04, .1), seed = rng() * 50;
        const radAt = y => (R0 + (R1 - R0) * Math.min(1, y / h)) * (y < .35 ? 1 + (.35 - y) * .9 : 1);   // (flaring out at the foot)
        const leanAt = y => lean * y * y / h;
        const hy = h * .58, nearHole = (a, y) => Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < .75 && Math.abs(y - hy) < .55;
        // the trunk: knobbly, leaning, open at the top
        const tg = new THREE.CylinderGeometry(1, 1, h, 16, 10, true), tp = tg.attributes.position;
        for (let i = 0; i < tp.count; i++) {
          const x = tp.getX(i), y = tp.getY(i) + h / 2, z = tp.getZ(i), a = Math.atan2(z, x);
          const k = radAt(y) * (1 + .1 * WG.vnoise(a * 2.2 + seed, y * 2.3) + .05 * Math.sin(a * 5 + y * 3));
          tp.setXYZ(i, x * k + leanAt(y), y, z * k);
        }
        tg.computeVertexNormals();
        g.add(new THREE.Mesh(tg, forM.snag));
        // the broken top: a dark hollow, and splinters of pale rotten wood round the rim
        const top = new THREE.Mesh(new THREE.CircleGeometry(R1 * .85, 12), forM.snagIn); top.rotation.x = -Math.PI / 2; top.position.set(leanAt(h), h - .12, 0); g.add(top);
        for (let i = 0; i < 9; i++) {
          const a = i / 9 * 6.28 + rng() * .3, sh = rr(rng, .12, i % 3 ? .35 : .7), sp = new THREE.Mesh(new THREE.ConeGeometry(rr(rng, .04, .08), sh, 4), i % 2 ? forM.rotWood : forM.snag);
          sp.position.set(leanAt(h) + Math.cos(a) * R1 * .9, h + sh / 2 - .04, Math.sin(a) * R1 * .9); sp.rotation.set(rr(rng, -.25, .25), rng() * 3, rr(rng, -.25, .25)); g.add(sp);
        }
        // bark peeling off in slabs, the rotten wood showing pale under some
        for (let i = 0; i < 7; i++) {
          const y = rr(rng, .3, h - .3), a0 = rng() * 6.28, len = rr(rng, .25, .55), arc = rr(rng, .35, .8), r = radAt(y) * 1.06;
          if (nearHole(Math.PI / 2 - (a0 + arc / 2) + Math.PI, y) || nearHole(a0 + arc / 2, y)) continue;   // (not over the hollow)
          const slab = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6, 1, true, a0, arc), i % 3 ? forM.rotWood : forM.barkDk);
          slab.material.side = THREE.DoubleSide; slab.position.set(leanAt(y), y, 0); g.add(slab);
        }
        // cracks running up it
        for (let i = 0; i < 6; i++) {
          const y = rr(rng, .2, h - .4), a = rng() * 6.28, len = rr(rng, .3, .8), r = radAt(y) * 1.03;
          if (nearHole(a, y)) continue;
          const c = new THREE.Mesh(new THREE.BoxGeometry(.018, len, .02), forM.snagIn); c.position.set(leanAt(y) + Math.cos(a) * r, y, Math.sin(a) * r); c.rotation.y = -a; g.add(c);
        }
        // woodpecker holes and dark wet rot
        for (let i = 0; i < 6; i++) {
          const y = rr(rng, .5, h - .3), a = rng() * 6.28, r = radAt(y) * 1.01;
          if (nearHole(a, y)) continue;
          const d = new THREE.Mesh(new THREE.CircleGeometry(i < 3 ? rr(rng, .025, .04) : rr(rng, .07, .12), 8), forM.snagIn); d.scale.y = i < 3 ? 1 : 1.6;
          d.position.set(leanAt(y) + Math.cos(a) * r, y, Math.sin(a) * r); d.lookAt(d.position.x + Math.cos(a), y, d.position.z + Math.sin(a)); g.add(d);
        }
        // moss round the foot and up the shady side
        for (let i = 0; i < 9; i++) {
          const y = i < 5 ? rr(rng, .02, .3) : rr(rng, .4, 1.4), a = i < 5 ? rng() * 6.28 : Math.PI + rr(rng, -.6, .6), r = radAt(y);
          const m = new THREE.Mesh(new THREE.SphereGeometry(rr(rng, .1, .17), 8, 5), forM.moss); m.scale.set(1, .5, .35); m.position.set(leanAt(y) + Math.cos(a) * r, y, Math.sin(a) * r); m.rotation.y = -a + Math.PI / 2; g.add(m);
        }
        // shelf fungus stepping up one side
        for (let i = 0; i < 4; i++) {
          const y = .5 + i * .14 + rng() * .05, a = -.9 + i * .12 + rr(rng, -.1, .1), r = radAt(y) * .95, w = rr(rng, .1, .16);
          const f = new THREE.Mesh(new THREE.CylinderGeometry(w, w * .9, .035, 10, 1, false, -Math.PI / 2, Math.PI), forM.fungus); f.scale.set(1, 1, .7);
          f.position.set(leanAt(y) + Math.cos(a) * r, y, Math.sin(a) * r); f.rotation.y = -a + Math.PI / 2; g.add(f);
        }
        // roots, and a broken branch stub
        for (let i = 0; i < 5; i++) { const a = i * 1.26 + rng() * .4, root = new THREE.Mesh(new THREE.ConeGeometry(.11, .6, 5), forM.snag); root.position.set(Math.cos(a) * .4, .08, Math.sin(a) * .4); root.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25); g.add(root); }
        { const y = h * .78, a = Math.PI * .85, br = new THREE.Mesh(new THREE.CylinderGeometry(.05, .08, .4, 6), forM.snag); br.position.set(leanAt(y) + Math.cos(a) * (radAt(y) + .12), y + .08, Math.sin(a) * (radAt(y) + .12)); br.rotation.set(0, 0, 1); br.rotation.y = -a; g.add(br);
          const end = new THREE.Mesh(new THREE.CircleGeometry(.05, 7), forM.rotWood); end.position.copy(br.position); g.add(end); }
        // the hollow: a ragged dark opening in the side facing +z
        const hr = radAt(hy), hx = leanAt(hy);
        const shape = new THREE.Shape(); for (let i = 0; i <= 16; i++) { const a = i / 16 * 6.28, k = 1 + (i % 2 ? .18 : -.05) * (rng() + .4); const x = Math.cos(a) * .2 * k, y = Math.sin(a) * .34 * k; if (!i) shape.moveTo(x, y); else shape.lineTo(x, y); }
        const hole = new THREE.Mesh(new THREE.ShapeGeometry(shape), forM.snagIn); hole.position.set(hx, hy, hr * .98); g.add(hole);
        const lip = new THREE.Mesh(new THREE.TorusGeometry(.22, .03, 5, 16), forM.rotWood); lip.scale.set(1, 1.6, .5); lip.position.set(hx, hy, hr * .93); g.add(lip);
        // the combs: rows of wax slabs hanging from the top of the hollow, sticking out of it
        const combShape = (w, l) => { const c = new THREE.Shape(); c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); c.bezierCurveTo(w / 2, -l * .6, w * .25, -l, 0, -l); c.bezierCurveTo(-w * .25, -l, -w / 2, -l * .6, -w / 2, 0); return c; };
        for (let i = 0; i < 5; i++) {
          const x = (i - 2) * .06, w = rr(rng, .1, .14), l = rr(rng, .3, .42) - Math.abs(i - 2) * .06;   // (the middle ones longest, as they're built)
          const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(combShape(w, l), { depth: .022, bevelEnabled: false }), i % 2 ? forM.combOld : forM.comb);
          slab.rotation.y = Math.PI / 2; slab.position.set(hx + x - .011, hy + .26, hr - .04 + rr(rng, 0, .05)); full.add(slab);
          const torn = new THREE.Mesh(new THREE.ExtrudeGeometry(combShape(w * .8, l * .3), { depth: .022, bevelEnabled: false }), forM.combOld);
          torn.rotation.y = Math.PI / 2; torn.position.set(hx + x - .011, hy + .22, hr - .02); stub.add(torn);
        }
        // honey running down the bark under it
        for (let i = 0; i < 4; i++) {
          const x = hx + rr(rng, -.12, .12), len = rr(rng, .12, .35), y = hy - .28 - len / 2, r = radAt(y) * 1.02 + .008;
          const d = new THREE.Mesh(new THREE.CylinderGeometry(.012, .016, len, 5), forM.honey); d.position.set(x, y, Math.sqrt(Math.max(0, r * r - (x - hx) ** 2))); full.add(d);
          const drop = new THREE.Mesh(new THREE.SphereGeometry(.022, 7, 5), forM.honey); drop.scale.y = 1.3; drop.position.set(x, y - len / 2, d.position.z); full.add(drop);
        }
        // bees crawling over the comb, and more flying round the hollow
        const bee = parent => { const b = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(.016, 6, 4), forM.beeGold); body.scale.set(.75, .7, 1.3); b.add(body);
          const band = new THREE.Mesh(new THREE.CylinderGeometry(.0125, .0125, .008, 6), forM.bee); band.rotation.x = Math.PI / 2; band.position.z = -.004; b.add(band);
          const head = new THREE.Mesh(new THREE.SphereGeometry(.009, 5, 4), forM.bee); head.position.z = .02; b.add(head);
          for (const sd of [-1, 1]) { const wing = new THREE.Mesh(new THREE.CircleGeometry(.013, 6), forM.wing); wing.position.set(sd * .012, .01, .002); wing.rotation.set(-Math.PI / 2, 0, sd * .5); b.add(wing); }
          parent.add(b); return b; };
        for (let i = 0; i < 22; i++) { const b = bee(full); b.position.set(hx + rr(rng, -.15, .15), hy + rr(rng, -.2, .22), hr + .04 + rng() * .05); b.rotation.set(rr(rng, -1, 1), rng() * 6.28, 0); }
        for (let i = 0; i < 10; i++) { const b = bee(swarm), a = rng() * 6.28, d = rr(rng, .25, .6); b.position.set(Math.cos(a) * d, rr(rng, -.3, .4), Math.sin(a) * d); b.rotation.y = -a; b.userData.ph = rng() * 6.28; }
        swarm.position.set(hx, hy, hr + .25); swarm.userData.animated = true; full.add(swarm);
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
