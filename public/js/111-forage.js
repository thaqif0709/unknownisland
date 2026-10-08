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
