  // ================= The Weeping Wood's canopy walkways (C4, flag region-wood) =================
  // A plank platform ringing each giant tree that has a neighbour close enough, RULES.WOOD.WALKWAY.HEIGHT
  // m up its trunk, and a rope bridge to each such neighbour (which ones: WG.walkways, from the giants
  // whose chunks are loaded, so everyone sees the same). Climb a giant's vines to its platform and let
  // go (Space) to step onto it; walk off an edge and you fall (hold Space to glide). floorAt
  // (380-jumping.js) asks UI.walkways.at for the deck under you; you're shown standing up there to
  // friends (`stand`, allowed in the Wood by the server).
  (() => {
  const on = () => WG.feature('region-wood');
  let ways = { platforms: [], bridges: [] };
  const drawn = new Map();   // key -> group in the scene
  const planksM = () => UI.looks.M(0x8a6648), plankDkM = () => UI.looks.M(0x6a4c36), ropeM = () => UI.looks.M(0xb89a6a);

  function platformModel(p) {
    const { P, R, M, cyl, stick } = UI.looks, W = RULES.WOOD.WALKWAY, g = new THREE.Group();
    P(g, cyl(W.PLATFORM, W.PLATFORM * .96, .16, 16), planksM(), 0, -.08, 0);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; R(P(g, new THREE.BoxGeometry(W.PLATFORM * 1.9, .02, .05), plankDkM(), 0, .005, 0), 0, a, 0); }   // the seams between the planks
    for (let i = 0; i < 14; i++) {   // posts round the edge and a rope along their tops
      const a = i / 14 * Math.PI * 2, r = W.PLATFORM - .15;
      P(g, cyl(.06, .07, 1.1, 6), plankDkM(), Math.cos(a) * r, .55, Math.sin(a) * r);
    }
    R(P(g, new THREE.TorusGeometry(W.PLATFORM - .15, .03, 5, 40), ropeM(), 0, 1.05, 0), Math.PI / 2, 0, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .3; stick(g, [[Math.cos(a) * 3, -.1, Math.sin(a) * 3], [Math.cos(a) * 4.2, -.9, Math.sin(a) * 4.2], [Math.cos(a) * 3.4, -2.2, Math.sin(a) * 3.4]], .09, .06, plankDkM(), 4, 5); }   // braces into the trunk
    bake(g); g.position.set(p.x, p.h, p.z); shadows(g);
    return g;
  }
  function bridgeModel(br) {
    const { P, stick } = UI.looks, W = RULES.WOOD.WALKWAY, g = new THREE.Group();
    const dx = (br.bx - br.ax) / br.len, dz = (br.bz - br.az) / br.len, sx = -dz, sz = dx, yaw = Math.atan2(dx, dz);
    const at = (t, side = 0, up = 0) => [br.ax + dx * br.len * t + sx * side, WG.bridgeY(br, t) + up, br.az + dz * br.len * t + sz * side];
    const n = Math.max(4, Math.floor(br.len / .34));
    for (let i = 0; i <= n; i++) {   // the planks, each tilted to the sag
      const t = i / n, p = at(t), slope = (WG.bridgeY(br, Math.min(1, t + .01)) - WG.bridgeY(br, Math.max(0, t - .01))) / (br.len * .02);
      const m = P(g, new THREE.BoxGeometry(W.WIDTH * (.92 + (i % 3) * .04), .06, .25), i % 4 ? planksM() : plankDkM(), p[0], p[1] - .03, p[2]);
      m.rotation.set(0, yaw, 0); m.rotateX(-Math.atan(slope));
    }
    const line = (side, up) => { const pts = []; for (let i = 0; i <= 12; i++) pts.push(at(i / 12, side, up)); return pts; };
    for (const s of [-1, 1]) {
      stick(g, line(s * W.WIDTH / 2, 1.0), .03, .03, ropeM(), 24, 5);     // hand ropes
      stick(g, line(s * W.WIDTH / 2, -.05), .025, .025, ropeM(), 24, 4);  // the ropes the planks hang from
      for (let i = 1; i < 12; i++) { const t = i / 12; stick(g, [at(t, s * W.WIDTH / 2, -.05), at(t, s * W.WIDTH / 2, 1.0)], .012, .012, ropeM(), 2, 3); }   // cords between them
    }
    bake(g); shadows(g);
    return g;
  }
  // Rebuild what's drawn from the giants we have now: add new walkways, take away gone ones.
  function refresh() {
    const giants = on() ? [...chunkObjs.values()].filter(o => o.type === 'giant') : [];
    ways = giants.length > 1 ? WG.walkways(giants) : { platforms: [], bridges: [] };
    const want = new Map();
    for (const p of ways.platforms) want.set('p' + p.id, p);
    for (const br of ways.bridges) want.set('b' + br.id, br);
    for (const [k, g] of drawn) if (!want.has(k)) { scene.remove(g); g.traverse(m => { if (m.geometry) m.geometry.dispose(); }); drawn.delete(k); }
    for (const [k, v] of want) if (!drawn.has(k)) { const g = k[0] === 'p' ? platformModel(v) : bridgeModel(v); scene.add(g); drawn.set(k, g); }
  }
  let dirty = false;
  UI.net.on('chunk', () => { dirty = true; });
  UI.net.on('unchunk', () => { dirty = true; });
  UI.net.on('welcome', () => { dirty = true; });
  // Climbing a giant past its platform: say how to step onto it (once a visit).
  let hinted = false;
  UI.onFrame(() => {
    if (dirty) { dirty = false; refresh(); }
    if (!climb || climb.kind !== 'trunk' || !climb.o || climb.o.type !== 'giant' || hinted) return;
    const p = ways.platforms.find(q => q.id === climb.o.id);
    if (p && Math.abs(hop.y + groundAt(px, pz) - p.h) < 1.2) { hinted = true; toast('A walkway rings the trunk here: let go (Space) to step onto it.'); }
  });
  // The deck under (x, z), as a height above the sea, or null.
  UI.walkways = { at: (x, z) => (ways.bridges.length || ways.platforms.length ? WG.walkwayAt(ways, x, z) : null), get list() { return ways; } };
  })();
