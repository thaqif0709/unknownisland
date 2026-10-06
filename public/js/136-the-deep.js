  // ================= The Deep (task C8, flag `deep`) =================
  // Tunnels far underground joining the regions' caves (server/regions/deep.js; the shape is
  // Caves.generateDeep, drawn and walked like any cave by 135-caves.js). Here: what you're told
  // when you step into it or out of it, and pale fungus glowing on its walls every so often, so
  // the long dark has landmarks (and a torch's light catches something).
  (() => {
  const regionName = id => { const r = WG.REGIONS.find(q => q.id === id); return r ? r.name.replace(/^The /, 'the ') : id; };
  const caveRegion = id => { const c = caveList.find(q => q.id === id); return c ? c.region : null; };
  // The route of the Deep nearest (x, z): { a, b } (the caves at its two ends).
  function routeAt(deep, x, z) {
    let best = null, bd = Infinity;
    for (const n of deep.nodes) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } }
    return best ? deep.routes[best.k] : null;
  }
  UI.deep = {
    // stepped from cave `was` into cave `now` where they join
    crossed(was, now) {
      if (now.deep) {
        const r = routeAt(now, px, pz), to = r && (r.a === (was && was.id) ? r.b : r.a);
        toast(to ? `A passage into the Deep: it runs on in the dark, under the land, to ${regionName(caveRegion(to))}.` : 'A passage into the Deep, on into the dark.');
      } else if (was && was.deep) toast(`Out of the Deep, into a cave under ${regionName(now.region)}.`);
    },
  };

  // ---- glowing fungus on the walls ----
  const fungusM = [new THREE.MeshBasicMaterial({ color: 0xB8E8C8 }), new THREE.MeshBasicMaterial({ color: 0x9FD0E8 }), new THREE.MeshBasicMaterial({ color: 0xE6F2C8 })];
  let fungus = null;
  function build() {
    if (fungus) { scene.remove(fungus.g); fungus.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); fungus = null; }
    const deep = caveList.find(c => c.deep);
    if (!deep) return;
    const g = new THREE.Group(), rng = mulberry32(808), cap = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), stem = new THREE.CylinderGeometry(.04, .06, 1, 5);
    let count = 0;
    deep.nodes.forEach((n, i) => {
      const prev = deep.nodes[i - 1], next = deep.nodes[i + 1];
      if (!prev || !next || prev.k !== n.k || next.k !== n.k || i % 14 !== 7) return;   // every ~35 m along each route
      const l = Math.hypot(next.x - prev.x, next.z - prev.z) || 1, rx = -(next.z - prev.z) / l, rz = (next.x - prev.x) / l, side = rng() < .5 ? -1 : 1;
      const tuft = new THREE.Group();
      for (let k = 0; k < 4 + ((rng() * 4) | 0); k++) {
        const s = .12 + rng() * .18, m = fungusM[(rng() * 3) | 0], x = n.x + rx * side * (n.w - .15 - rng() * .3) + (rng() - .5) * .8, z = n.z + rz * side * (n.w - .15 - rng() * .3) + (rng() - .5) * .8;
        const st = new THREE.Mesh(stem, m); st.scale.set(1, s * 1.6, 1); st.position.set(x, n.y + s * .8, z); tuft.add(st);
        const c = new THREE.Mesh(cap, m); c.scale.set(s, s * .6, s); c.position.set(x, n.y + s * 1.6, z); tuft.add(c);
      }
      g.add(tuft); count++;
    });
    scene.add(g);
    fungus = { g, count, deep };
  }
  UI.net.on('welcome', () => build());   // (after 135-caves.js has the cave list)
  UI.onFrame(() => {
    if (!fungus) return;
    const show = !!myCave && (myCave === fungus.deep || fungus.deep.joins.some(j => j.cave === myCave.id));
    fungus.g.visible = show;
  });
  UI.deep.fungus = () => (fungus ? fungus.count : 0);   // (for tests)
  })();
