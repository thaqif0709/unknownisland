  // ---- mobs: the night folk (flag nightfolk; server/mobs/nightfolk.js) ----
  // The Leshy (a walking tree with antlers and pale green eyes), Black Shuck (a huge black hound,
  // red-eyed), the Draugr (a drowned thing hung with weed) and the Fetch (a frog in a cloak, until
  // it stands up into something tall and pale with a blank mask). Their eyes shine through the dark
  // (050's glow layer), they walk, wind up and strike with the fight's states ('hunt', 'windup',
  // 'recover', 'stagger'; the Fetch's 'mimic' and 'turn'), and each has a voice made here from
  // oscillators and noise (no recordings): a howl, a groan of wood, a wet moan, a croak that
  // isn't right. You hear one when it first comes, now and then while it hunts, and a snarl as it
  // winds up; and far off, some nights, something wails.
  const NF = (() => {
    const piv = (g, x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); return p; };
    const lamp = (g, col, x, y, z, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color: col })); m.position.set(x, y, z); g.add(m); noInk.add(m); return m; };
    const halos = new Map();   // mob id -> [{ sprite, eye }]
    function eyes(g, id, col, pts, r, size) {
      const list = pts.map(([x, y, z, parent]) => {
        const eye = lamp(parent || g, col, x, y, z, r);
        const sprite = new THREE.Sprite(glowLayer.behind(new THREE.SpriteMaterial({ map: haloTex, color: col, transparent: true, opacity: .8, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false })));
        sprite.scale.set(size, size, 1); glowLayer.scene.add(sprite); return { sprite, eye };
      });
      halos.set(id, list);
    }
    const _w = new THREE.Vector3();
    UI.onFrame(() => {
      if (!halos.size) return;
      const live = UI.mobs.all();
      for (const [id, list] of halos) {
        if (!live.has(id)) { list.forEach(h => { glowLayer.scene.remove(h.sprite); h.sprite.material.dispose(); }); halos.delete(id); continue; }
        for (const h of list) { h.eye.getWorldPosition(_w); h.sprite.position.copy(_w); h.sprite.visible = h.eye.visible && h.eye.scale.x > .05 && !myCave; }
      }
    });
    const K = () => UI.wildKit;

    // ---------- the models ----------
    function leshy(id) {
      const g = new THREE.Group(), k = K(), bark = 0x4A3A2A, dark = 0x33271C, moss = 0x4E6A34, bone = 0xCFC4A8, u = { kind: 'leshy', legs: [], arms: [] };
      for (const sx of [-1, 1]) { const hip = piv(g, sx * .24, 1.15, 0); k.rod(hip, bark, [0, 0, 0], [sx * .04, -1.15, 0], .2); k.ell(hip, dark, .2, [1.2, .5, 1.5], sx * .04, -1.12, .08);
        for (let i = 0; i < 3; i++) k.rod(hip, dark, [sx * .04, -1.1, .1], [sx * .04 + (i - 1) * .16, -1.15, .42], .05); u.legs.push(hip); }
      const body = piv(g, 0, 1.15, 0); u.body = body;
      k.ell(body, bark, .46, [.95, 1.45, .72], 0, .62, 0); k.ell(body, dark, .3, [1, 1.2, .5], 0, .5, .18);
      for (const [x, y, z, r] of [[-.42, 1.08, 0, .26], [.42, 1.08, 0, .26], [0, 1.15, -.18, .3], [-.2, .2, -.2, .2]]) k.ell(body, moss, r, [1.1, .6, 1], x, y, z);
      for (const sx of [-1, 1]) { const sh = piv(body, sx * .52, 1.02, .02); k.rod(sh, bark, [0, 0, 0], [sx * .12, -.85, .06], .13); k.rod(sh, bark, [sx * .12, -.85, .06], [sx * .1, -1.75, .2], .1);
        for (let i = 0; i < 4; i++) k.rod(sh, dark, [sx * .1, -1.75, .2], [sx * .1 + (i - 1.5) * .11, -2.12 + Math.abs(i - 1.5) * .06, .3], .028); u.arms.push(sh); }
      const head = piv(body, 0, 1.42, .12); u.head = head;
      k.ell(head, bone, .2, [.72, 1.25, .9], 0, .12, .04); k.ell(head, dark, .07, [.9, 1.6, .6], 0, -.04, .2);   // a long skull of pale wood, a hollow for a mouth
      for (const sx of [-1, 1]) { k.ell(head, dark, .06, [1, 1.1, .6], sx * .075, .17, .17);
        let a = [sx * .08, .3, 0]; for (const [dx, dy, dz, t] of [[.2, .3, -.05, .04], [.16, .28, .05, .03]]) { const b = [a[0] + sx * dx, a[1] + dy, a[2] + dz]; k.rod(head, bone, a, b, t); k.rod(head, bone, b, [b[0] + sx * .2, b[1] + .1, b[2] + .1], t * .7); k.rod(head, bone, b, [b[0] - sx * .04, b[1] + .22, b[2] - .08], t * .7); a = b; } }
      eyes(g, id, 0x9FFFA0, [[-.075, .17, .2, head], [.075, .17, .2, head]], .028, .5);
      g.userData.nf = u; shadows(g); return g;
    }
    function shuck(id) {
      const g = new THREE.Group(), k = K(), black = 0x141216, fur = 0x201C22, u = { kind: 'shuck', legs: [], arms: [] };
      const body = piv(g, 0, .92, 0); u.body = body;
      k.ell(body, black, .5, [.72, .78, 1.5], 0, 0, -.1); k.ell(body, fur, .46, [.8, .9, .9], 0, .08, .45);
      for (let i = 0; i < 7; i++) k.ell(body, fur, .16 - i * .012, [.7, 1.2, 1], (i % 2 ? .06 : -.06), .34 - i * .02, .6 - i * .2);   // hackles down its back
      const tail = piv(body, 0, .12, -.82); k.rod(tail, black, [0, 0, 0], [0, -.2, -.5], .09); k.rod(tail, black, [0, -.2, -.5], [0, -.14, -.9], .06); u.tail = tail;
      const head = piv(body, 0, .22, .86); u.head = head;
      k.ell(head, black, .27, [.9, .9, 1.05], 0, 0, .05); k.ell(head, fur, .15, [.8, .7, 1.7], 0, -.07, .36); k.ell(head, 0x0A090B, .05, [1, .8, 1], 0, -.03, .6);
      const jaw = piv(head, 0, -.14, .16); k.ell(jaw, black, .12, [.85, .35, 1.9], 0, 0, .2); for (const sx of [-1, 1]) for (const z of [.3, .4]) k.rod(jaw, 0xE9E2D0, [sx * .06, .02, z], [sx * .06, .1, z], .02); u.jaw = jaw;
      for (const sx of [-1, 1]) { k.rod(head, black, [sx * .14, .16, -.04], [sx * .2, .46, -.1], .09); for (const z of [.5, -.62]) { const hip = piv(body, sx * .27, -.1, z); k.rod(hip, black, [0, 0, 0], [0, -.42, z > 0 ? .06 : -.08], .13); k.rod(hip, black, [0, -.42, z > 0 ? .06 : -.08], [0, -.82, .04], .09); k.ell(hip, black, .1, [1, .5, 1.4], 0, -.8, .1); u.legs.push(hip); } }
      eyes(g, id, 0xFF3A2A, [[-.1, .08, .26, head], [.1, .08, .26, head]], .035, .6);
      g.userData.nf = u; shadows(g); return g;
    }
    function draugr(id) {
      const g = new THREE.Group(), k = K(), skin = 0x66776F, pale = 0x8A9A90, weed = 0x2F5A3A, rag = 0x3A3A36, u = { kind: 'draugr', legs: [], arms: [] };
      for (const sx of [-1, 1]) { const hip = piv(g, sx * .14, .85, 0); k.rod(hip, rag, [0, 0, 0], [0, -.42, .03], .15); k.rod(hip, skin, [0, -.42, .03], [0, -.85, 0], .1); k.ell(hip, skin, .1, [1, .5, 1.6], 0, -.84, .08); u.legs.push(hip); }
      const body = piv(g, 0, .85, 0); body.rotation.x = .28; u.body = body; u.lean = .28;
      k.ell(body, skin, .3, [1.05, 1.3, .85], 0, .4, 0); k.ell(body, rag, .31, [1, .8, .86], 0, .14, 0);
      for (const [x, y, z] of [[.2, .5, .2], [-.12, .3, .24], [.05, .62, .2], [-.24, .56, .1]]) k.ell(body, 0xD8D8C8, .035, [1, .7, 1], x, y, z);   // barnacles
      const head = piv(body, 0, .86, .06); u.head = head; head.rotation.z = .25;
      k.ell(head, pale, .19, [.9, 1.1, .95], 0, .08, 0); const jaw = piv(head, 0, -.06, .06); k.ell(jaw, pale, .1, [1, .5, 1.2], 0, -.05, .05); u.jaw = jaw; jaw.rotation.x = .5;
      for (let i = 0; i < 9; i++) { const a = i * .7, x = Math.sin(a) * .16, z = Math.cos(a) * .12 - .04; k.rod(i < 5 ? head : body, weed, [x, i < 5 ? .2 : .72, z], [x * 1.3, (i < 5 ? .2 : .72) - .45 - (i % 3) * .14, z * 1.3 - .05], .025); }
      for (const sx of [-1, 1]) { const sh = piv(body, sx * .32, .66, 0); k.rod(sh, skin, [0, 0, 0], [sx * .03, -.42, .04], .09); k.rod(sh, skin, [sx * .03, -.42, .04], [sx * .02, -.84, .12], .07); for (let i = 0; i < 3; i++) k.rod(sh, pale, [sx * .02, -.84, .12], [sx * .02 + (i - 1) * .05, -.98, .16], .018); u.arms.push(sh); }
      eyes(g, id, 0xBFE8FF, [[-.07, .12, .16, head], [.07, .12, .16, head]], .024, .42);
      g.userData.nf = u; shadows(g); return g;
    }
    function fetch(id) {
      const g = new THREE.Group(), k = K(), cloak = 0x7A5A3A, frog = 0x6FA83A, u = { kind: 'fetch', legs: [], arms: [], tint: [] };
      const all = piv(g, 0, 0, 0); u.all = all;
      for (const sx of [-1, 1]) { const hip = piv(all, sx * .11, .42, 0); k.rod(hip, frog, [0, 0, 0], [0, -.4, 0], .07); k.ell(hip, frog, .07, [1.3, .5, 1.8], 0, -.4, .06); u.legs.push(hip); }
      const body = piv(all, 0, .4, 0); u.body = body;
      k.ell(body, cloak, .34, [.9, 1, .85], 0, .22, 0); k.ell(body, cloak, .36, [1, .5, 1], 0, .02, 0);
      const head = piv(body, 0, .66, .02); u.head = head;
      k.ell(head, cloak, .3, [1, .92, 1], 0, .02, -.04); u.face = k.ell(head, frog, .25, [1, .8, .9], 0, 0, .06);
      u.bumps = [-1, 1].map(sx => k.ell(head, frog, .09, [1, 1, 1], sx * .14, .2, .1));
      u.mask = k.ell(head, 0xF4F0E6, .2, [.85, 1.2, .25], 0, -.02, .2); u.maskS = u.mask.scale.clone(); u.faceS = u.face.scale.clone(); u.mask.scale.multiplyScalar(.01);   // (the blank mask under the hood, until it turns)
      for (const sx of [-1, 1]) { const sh = piv(body, sx * .26, .46, 0); k.rod(sh, frog, [0, 0, 0], [sx * .02, -.36, .04], .055); for (let i = 0; i < 3; i++) k.rod(sh, frog, [sx * .02, -.36, .04], [sx * .02 + (i - 1) * .05, -.47, .08], .016); u.arms.push(sh); }
      // its own materials, so it can go pale as it turns
      const own = new Map(); g.traverse(m => { if (m.isMesh && m !== u.mask) { if (!own.has(m.material)) { const c = m.material.clone(); own.set(m.material, c); u.tint.push({ m: c, from: c.color.clone() }); } m.material = own.get(m.material); } });
      eyes(g, id, 0xFFFFFF, [[-.06, .02, .26, head], [.06, .02, .26, head]], .018, .4);
      halos.get(id).forEach(h => { h.eye.scale.setScalar(.01); });   // (no shine in its eyes while it pretends)
      u.eyes = halos.get(id).map(h => h.eye);
      g.userData.nf = u; shadows(g); return g;
    }

    // ---------- how they move ----------
    const WIND = { leshy: 1.15, shuck: .55, draugr: .9, fetch: .5 }, pale = new THREE.Color(0xD8D2C4);
    function pose(m, dt, now) {
      const u = m.mesh.userData.nf; if (!u) return;
      const t = (now - m.stateAt) / 1000, p = m.mesh.position, st = m.state;
      const sp = u.lx == null ? 0 : Math.hypot(p.x - u.lx, p.z - u.lz) / Math.max(dt, .001); u.lx = p.x; u.lz = p.z;
      u.sp = (u.sp || 0) + (Math.min(sp, 8) - (u.sp || 0)) * Math.min(1, dt * 6);
      u.ph = (u.ph || 0) + u.sp * dt * (u.kind === 'shuck' ? 2.4 : u.kind === 'leshy' ? 1.5 : 3);
      const k = 1 - Math.exp(-dt * 12), ease = (o, ax, v) => { o.rotation[ax] += (v - o.rotation[ax]) * k; }, walk = Math.min(1, u.sp / 1.5);
      const wind = st === 'windup' ? Math.min(1, t / WIND[u.kind]) : 0, rec = st === 'recover' ? Math.max(0, 1 - t / .5) : 0, stag = st === 'stagger' ? 1 : 0;
      if (u.kind === 'shuck') {
        u.legs.forEach((l, i) => ease(l, 'x', Math.sin(u.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? .9 : 0)) * .75 * walk - wind * (i % 2 ? -.5 : .5)));
        u.body.position.y += ((.92 - wind * .22 + Math.abs(Math.sin(u.ph)) * .08 * walk) - u.body.position.y) * k;
        ease(u.body, 'x', wind * .22 - rec * .3 - stag * .3); ease(u.head, 'x', wind * .35 - rec * .5 + Math.sin(now / 900 + m.id) * .05);
        ease(u.jaw, 'x', (wind > .4 || rec ? .7 : .12) + Math.sin(now / 140) * .04); ease(u.tail, 'x', -.2 + wind * .5);
      } else {
        const swing = u.kind === 'leshy' ? .42 : .6;
        u.legs.forEach((l, i) => ease(l, 'x', Math.sin(u.ph + i * Math.PI) * swing * walk));
        const up = u.kind === 'leshy' ? -2.5 : u.kind === 'draugr' ? -1.6 : -2.2;
        u.arms.forEach((a, i) => { ease(a, 'x', wind ? up * (1 - Math.pow(1 - wind, 3)) : rec ? .5 * rec : (u.kind === 'draugr' && i === 0 ? -1.25 + Math.sin(now / 700) * .08 : Math.sin(u.ph + (i ? 0 : Math.PI)) * .4 * walk)); ease(a, 'z', (i ? 1 : -1) * (wind ? .25 : .04)); });
        ease(u.body, 'x', (u.lean || 0) + wind * -.15 + rec * .35 - stag * .3 + (u.kind === 'leshy' ? Math.sin(u.ph * .5) * .04 * walk : 0));
        ease(u.body, 'z', Math.sin(u.ph) * .05 * walk);
        if (u.jaw) ease(u.jaw, 'x', .5 + wind * .5 + Math.sin(now / 500) * .1);
        ease(u.head, 'y', st === 'lurk' ? Math.sin(now / 1700 + m.id) * .5 : 0);
      }
      if (u.kind === 'fetch') {   // a frog in a cloak; then it stands up into what it is
        const turned = st === 'turn' ? Math.min(1, t / 1.3) : (st === 'mimic' || st === 'lurk') ? 0 : 1, e = turned * turned * (3 - 2 * turned);
        u.all.scale.y += (1 + e * .85 - u.all.scale.y) * k; u.all.scale.x += (1 - e * .22 - u.all.scale.x) * k; u.all.scale.z = u.all.scale.x;
        u.arms.forEach(a => { a.scale.y += (1 + e * 1.3 - a.scale.y) * k; });
        u.tint.forEach(q => q.m.color.copy(q.from).lerp(pale, e * .85));
        u.mask.scale.copy(u.maskS).multiplyScalar(Math.max(.01, e)); u.face.scale.copy(u.faceS).multiplyScalar(Math.max(.01, 1 - e)); u.bumps.forEach(b => b.scale.setScalar(Math.max(.01, 1 - e) * .09));
        u.eyes.forEach(q => q.scale.setScalar(Math.max(.01, e)));
        u.head.rotation.z += ((st === 'turn' ? Math.sin(t * 30) * .12 : e * .45) - u.head.rotation.z) * k;   // (its head shakes as it turns, and settles to one side)
      }
      voices(m, u, st, now);
    }

    // ---------- their voices (made from oscillators and noise) ----------
    // tone: a pitch that moves through `f` ([[seconds, Hz], ...]) for `dur` s, with a tremble (vib) and a flutter in loudness (am)
    function tone(c, out, at, o) {
      const osc = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      osc.type = o.type || 'sawtooth'; osc.frequency.setValueAtTime(o.f[0][1], at); for (const [s, hz] of o.f.slice(1)) osc.frequency.exponentialRampToValueAtTime(hz, at + s);
      f.type = o.ft || 'lowpass'; f.frequency.value = o.cut || 900; f.Q.value = o.q || 1;
      g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(o.gain, at + (o.attack || .15)); g.gain.setValueAtTime(o.gain, at + o.dur * .65); g.gain.exponentialRampToValueAtTime(.0001, at + o.dur);
      if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(osc.frequency); l.start(at); l.stop(at + o.dur); }
      let last = g;
      if (o.am) { const a = c.createGain(), l = c.createOscillator(), lg = c.createGain(); a.gain.value = 1 - o.am[1] / 2; l.frequency.value = o.am[0]; lg.gain.value = o.am[1] / 2; l.connect(lg); lg.connect(a.gain); l.start(at); l.stop(at + o.dur); g.connect(a); last = a; }
      osc.connect(f); f.connect(g); last.connect(out); osc.start(at); osc.stop(at + o.dur + .05);
    }
    function hiss(c, out, at, dur, type, from, to, q, gain, am) {
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = Sound.noise; src.loop = true;
      f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + dur);
      g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + dur * .2); g.gain.exponentialRampToValueAtTime(.0001, at + dur);
      let last = g; if (am) { const a = c.createGain(), l = c.createOscillator(), lg = c.createGain(); a.gain.value = .5; l.frequency.value = am; lg.gain.value = .5; l.connect(lg); lg.connect(a.gain); l.start(at); l.stop(at + dur); g.connect(a); last = a; }
      src.connect(f); f.connect(g); last.connect(out); src.start(at, Math.random() * .5); src.stop(at + dur + .05);
    }
    const heard = [];   // (for the tests: what was voiced)
    function voice(what, x, z, vol = 1) {
      heard.push(what); if (heard.length > 40) heard.shift();
      if (!Sound.ctx || !Sound.noise || Sound.ctx.state !== 'running') return;
      const c = Sound.ctx, d = x == null ? 0 : Math.hypot(x - px, z - pz), near = clamp(1 - d / 75, 0, 1); if (near <= 0) return;
      const v = vol * near * near * 1.6, at = c.currentTime + .02, out = c.createGain(), pan = c.createStereoPanner ? c.createStereoPanner() : null;
      out.gain.value = v;
      if (pan && x != null) { const a = Math.atan2(x - px, z - pz) - yaw; pan.pan.value = clamp(-Math.sin(a), -1, 1) * .8; out.connect(pan); pan.connect(Sound.out('sfx')); } else out.connect(Sound.out('sfx'));
      if (what === 'shuck') { tone(c, out, at, { f: [[0, 170], [.45, 330], [1.5, 300], [2.6, 190]], dur: 2.8, gain: .5, cut: 1100, vib: [5.5, 7], attack: .3 }); tone(c, out, at, { f: [[0, 113], [.45, 220], [2.6, 127]], dur: 2.8, gain: .22, cut: 700, attack: .4 }); }
      else if (what === 'shuck_snarl') { tone(c, out, at, { f: [[0, 72], [.5, 60]], dur: .6, gain: .6, cut: 600, am: [31, .9], attack: .04 }); hiss(c, out, at, .5, 'bandpass', 500, 300, 2, .25, 31); }
      else if (what === 'leshy') { tone(c, out, at, { type: 'square', f: [[0, 52], [2.6, 41]], dur: 2.9, gain: .5, cut: 260, q: 3, am: [3.3, .5], attack: .5 }); tone(c, out, at, { type: 'square', f: [[0, 55.5], [2.6, 43]], dur: 2.9, gain: .4, cut: 300, attack: .5 });
        for (const s of [.3, .9, 1.25, 2.1]) hiss(c, out, at + s + Math.random() * .1, .07, 'highpass', 1800, 900, 1, .45); }   // wood cracking
      else if (what === 'leshy_snarl') { tone(c, out, at, { type: 'square', f: [[0, 70], [.9, 38]], dur: 1, gain: .7, cut: 240, q: 4, attack: .08 }); for (const s of [0, .12, .5]) hiss(c, out, at + s, .09, 'highpass', 2000, 800, 1, .5); }
      else if (what === 'draugr') { hiss(c, out, at, 2.4, 'bandpass', 420, 170, 7, .9, 9); tone(c, out, at, { type: 'sine', f: [[0, 92], [2.2, 61]], dur: 2.4, gain: .5, cut: 400, vib: [3, 4], attack: .4 }); }
      else if (what === 'draugr_snarl') { hiss(c, out, at, .8, 'bandpass', 700, 220, 5, 1, 17); tone(c, out, at, { f: [[0, 120], [.7, 70]], dur: .8, gain: .35, cut: 500, am: [17, .8], attack: .05 }); }
      else if (what === 'fetch') { for (const [s, hz] of [[0, 118], [.34, 110], [.7, 97]]) tone(c, out, at + s, { type: 'square', f: [[0, hz], [.22, hz * .86]], dur: .26, gain: .32, cut: 520, q: 5, am: [46, .7], attack: .02 }); hiss(c, out, at + 1.2, 1.4, 'bandpass', 2600, 1900, 9, .12, 6); }   // a croak, not quite a frog's, and a breath
      else if (what === 'fetch_turn') { tone(c, out, at, { f: [[0, 280], [.5, 1500], [1.1, 900]], dur: 1.2, gain: .42, cut: 3200, vib: [19, 40], attack: .05 }); hiss(c, out, at, 1.1, 'highpass', 2500, 5000, 1, .16); }
      else if (what === 'fetch_snarl') { tone(c, out, at, { f: [[0, 600], [.3, 1100]], dur: .4, gain: .3, cut: 2600, vib: [23, 60], attack: .03 }); }
      else if (what === 'wail') { tone(c, out, at, { type: 'sine', f: [[0, 480], [1.2, 690], [2.6, 640], [4, 430]], dur: 4.2, gain: .2, cut: 1400, vib: [5, 9], attack: .9 }); tone(c, out, at, { type: 'triangle', f: [[0, 722], [1.2, 1036], [4, 646]], dur: 4.2, gain: .05, cut: 1800, vib: [5, 12], attack: 1.2 }); }
    }
    function voices(m, u, st, now) {
      const p = m.mesh.position;
      if (!u.born) { u.born = now; u.next = now + 9000 + Math.random() * 8000; if (u.kind !== 'fetch') voice(u.kind, p.x, p.z); else if (Math.random() < .5) voice('fetch', p.x, p.z, .6); }
      if (st !== u.st) { if (st === 'windup') voice(u.kind + '_snarl', p.x, p.z); if (st === 'turn') voice('fetch_turn', p.x, p.z); u.st = st; }
      if (now > u.next && (st === 'hunt' || st === 'lurk' || st === 'mimic')) { u.next = now + 10000 + Math.random() * 9000; voice(u.kind, p.x, p.z, st === 'lurk' ? .6 : 1); }
    }
    // far off, some nights, something wails (only while one of them is about)
    let wailAt = 0;
    UI.onFrame(() => {
      const now = performance.now(); if (now < wailAt) return;
      wailAt = now + 45000 + Math.random() * 60000;
      if (inGame() && !myCave && [...UI.mobs.all().values()].some(m => m.mesh.userData.nf)) { const a = Math.random() * 6.283; voice('wail', px + Math.sin(a) * 45, pz + Math.cos(a) * 45, .9); }
    });
    for (const [kind, make] of Object.entries({ leshy, shuck, draugr, fetch })) UI.mobs.register(kind, { make, pose });
    return { voice, heard, halos, make: { leshy, shuck, draugr, fetch }, pose, eyes };
  })();
  UI.nightfolk = NF;
