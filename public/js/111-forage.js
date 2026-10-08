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
    // a hollow old snag, broken off at the top, with a wild bees' nest bulging out of a hole in it
    hive: {
      solid: true, swing: null,
      label: o => (o.state.picked ? 'A beehive (robbed; honey again in a couple of days)' : `Take wild honey${(() => { const s = slotsOn() && selSlot >= 0 ? stats.slots[selSlot] : null; return s && s.k === 'torch' ? '' : ' (a torch in hand keeps the bees calm)'; })()}`),
      make(rng) {
        const g = new THREE.Group(), full = new THREE.Group(), stub = new THREE.Group(), h = rr(rng, 1.7, 2.2);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.24, .36, h, 9), forM.snag); trunk.position.y = h / 2; g.add(trunk);
        for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(.07, rr(rng, .2, .4), 4), forM.snag); const a = i * 1.6 + rng(); sp.position.set(Math.cos(a) * .17, h + .1, Math.sin(a) * .17); g.add(sp); }
        for (let i = 0; i < 3; i++) { const root = new THREE.Mesh(new THREE.ConeGeometry(.12, .5, 5), forM.snag); const a = i * 2.1 + rng(); root.position.set(Math.cos(a) * .3, .1, Math.sin(a) * .3); root.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); g.add(root); }
        const hole = new THREE.Mesh(new THREE.CircleGeometry(.13, 10), forM.snagIn); hole.position.set(0, h * .6, .3); hole.rotation.x = -.15; g.add(hole);
        for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(.17 - k * .03, 10, 8), k % 2 ? forM.combDk : forM.comb); c.scale.set(1, .55, .8); c.position.set(0, h * .6 - .05 - k * .09, .33); full.add(c); }
        for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.014, 5, 4), forM.bee); b.position.set(rr(rng, -.3, .3), h * .6 + rr(rng, -.3, .2), .4 + rng() * .25); full.add(b); }
        const torn = new THREE.Mesh(new THREE.SphereGeometry(.08, 8, 6), forM.combDk); torn.scale.set(1, .6, .6); torn.position.set(0, h * .6 - .06, .3); stub.add(torn);
        g.add(full, stub);
        return { g, parts: { full, stub } };
      },
      state(o, s) { o.parts.full.visible = !s.picked; o.parts.stub.visible = !!s.picked; },
    },
    // a rock above the tide line, crusted white with salt (less of it once scraped)
    salt: {
      solid: false, swing: 'mine',
      label: () => 'Scrape off sea salt',
      make(rng) {
        const g = new THREE.Group(), r = rr(rng, .38, .5), rock = new THREE.Mesh(lumpy(r, rng, 1), forM.saltRock); rock.scale.set(1.2, .55, 1); rock.position.y = r * .2; g.add(rock);
        const crust = new THREE.Group();
        for (let i = 0; i < 7; i++) { const a = rng() * 6.28, d = rng() * r * .6, c = new THREE.Mesh(new THREE.SphereGeometry(rr(rng, .1, .17), 7, 5), forM.salt); c.scale.set(1, .3, 1); c.position.set(Math.cos(a) * d * 1.2, r * .2 + r * .5 - d * .5, Math.sin(a) * d); crust.add(c); }
        const crust2 = crust.children.slice(4); g.add(crust);
        return { g, parts: { crust2: crust2[0] ? (() => { const k = new THREE.Group(); crust2.forEach(m => k.add(m)); crust.add(k); return k; })() : crust } };
      },
      state(o, s) { if (o.parts.crust2) o.parts.crust2.visible = (s.left ?? 2) > 1; },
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
