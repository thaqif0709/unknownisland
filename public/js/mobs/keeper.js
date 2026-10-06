  // ---- boss: the Keeper of Steps (C3, the Stairs' boss) ----
  // A giant of old dressed stone, four frogs tall: pillar legs, a broad cracked chest with moss
  // on the shoulders, long arms with block hands, a small head with two ember eyes. One of its
  // four marks burns on its back (extra: the mark, +10 while it kneels); the carved stones round
  // the village (keeper_stone, extra: the mark) each show one. On its knees it sinks down and
  // forward, hands on the ground. Parts are baked per limb so the legs and arms can swing.
  {
    const { V, add, def, limb, M: BKM } = BK;
    const km = { stone: softShared(0x7d7a70), stone2: softShared(0x96928a), dark: softShared(0x4a4842), moss: softShared(0x5f7444), crack: softShared(0x2b2926) };
    // the marks: a spiral, three steps, an eye, the wind; drawn once, glowing
    const MARK_TEX = [0, 1, 2, 3].map(k => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      g.strokeStyle = '#fff'; g.lineWidth = 11; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      if (k === 0) { for (let i = 0; i <= 60; i++) { const a = i * .22, r = 6 + i * .85; i ? g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r) : g.moveTo(64 + r, 64); } }
      else if (k === 1) { g.moveTo(20, 104); g.lineTo(20, 80); g.lineTo(52, 80); g.lineTo(52, 56); g.lineTo(84, 56); g.lineTo(84, 32); g.lineTo(108, 32); }
      else if (k === 2) { g.ellipse(64, 64, 46, 26, 0, 0, Math.PI * 2); g.moveTo(74, 64); g.arc(64, 64, 10, 0, Math.PI * 2); }
      else { for (const y of [40, 64, 88]) { g.moveTo(18, y); g.quadraticCurveTo(46, y - 18, 64, y); g.quadraticCurveTo(82, y + 18, 110, y); } }
      g.stroke();
      return new THREE.CanvasTexture(c);
    });
    const markMat = k => new THREE.MeshBasicMaterial({ map: MARK_TEX[k], color: 0xffb35a, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    // swap a mark plane to show mark k
    function showMark(plane, k) { k = ((k % 4) + 4) % 4; if (plane.userData.k === k) return; plane.userData.k = k; plane.material.map = MARK_TEX[k]; plane.material.needsUpdate = true; }

    function makeKeeper() {
      const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
      body.position.y = 0;
      // legs: pillars of stacked blocks from the hips, square feet (each a group, so it can stride)
      const legs = [-1, 1].map(s => {
        const leg = new THREE.Group(); leg.position.set(s * .62, 2.15, 0); body.add(leg);
        add(leg, def(.42, .62, .42, 11 + s, 2), km.stone, [0, -.55, 0]);
        add(leg, def(.38, .55, .38, 13 + s, 2), km.stone2, [0, -1.45, .02]);
        add(leg, new THREE.BoxGeometry(.8, .32, 1.05), km.dark, [0, -2.0, .12]);
        add(leg, new THREE.BoxGeometry(.06, .5, .02), km.crack, [s * .12, -.6, .41]);
        bake(leg);
        return leg;
      });
      // the torso: a broad block of a chest on a narrower waist, moss on the shoulders
      const torso = new THREE.Group(); torso.position.y = 2.15; body.add(torso);
      add(torso, def(.75, .45, .55, 21, 2), km.stone2, [0, .35, 0]);
      add(torso, def(1.25, .95, .78, 22, 2), km.stone, [0, 1.45, 0]);
      for (const s of [-1, 1]) add(torso, def(.55, .32, .55, 23 + s, 2), km.moss, [s * 1.05, 2.25, 0], [1, .8, 1]);
      add(torso, def(.8, .18, .5, 26, 2), km.moss, [0, 2.32, -.2]);
      add(torso, new THREE.BoxGeometry(.05, .9, .04), km.crack, [.3, 1.4, .77]).rotation.z = .4;
      add(torso, new THREE.BoxGeometry(.05, .6, .04), km.crack, [-.45, 1.1, .74]).rotation.z = -.3;
      // the head: small for its size, with two ember eyes
      add(torso, def(.5, .46, .48, 27, 2), km.stone2, [0, 2.75, .18]);
      add(torso, new THREE.BoxGeometry(.75, .12, .25), km.dark, [0, 2.86, .5]);   // the brow
      bake(torso);
      for (const s of [-1, 1]) { const e = add(torso, new THREE.SphereGeometry(.07, 8, 6), BKM.glow, [s * .2, 2.72, .62]); noInk.add(e); }
      // arms: from the shoulder down to a block of a hand (each a group, so it can swing)
      const arms = [-1, 1].map(s => {
        const arm = new THREE.Group(); arm.position.set(s * 1.45, 4.1, 0); body.add(arm);
        limb(arm, V(0, 0, 0), V(s * .25, -1.1, .05), .36, .3, km.stone);
        add(arm, def(.3, .3, .3, 31 + s, 2), km.stone2, [s * .25, -1.15, .05]);
        limb(arm, V(s * .25, -1.15, .05), V(s * .2, -2.2, .2), .3, .26, km.stone);
        add(arm, def(.42, .36, .36, 33 + s, 2), km.dark, [s * .2, -2.45, .22]);
        bake(arm);
        return arm;
      });
      // the mark burning on its back
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), markMat(0));
      mark.position.set(0, 3.7, -.8); mark.rotation.y = Math.PI; mark.userData.k = 0; noInk.add(mark); body.add(mark);
      BK.solidShadows(g);
      g.userData = { body, legs, arms, mark, kneel: 0 };
      return g;
    }
    UI.mobs.register('boss_keeper', {
      make: makeKeeper,
      pose(m, dt, now) {
        const u = m.mesh.userData, ex = m.extra || 0, down = ex >= 10;
        showMark(u.mark, ex % 10);
        u.mark.material.opacity = .75 + Math.sin(now / 260) * .25;
        u.kneel += ((down ? 1 : 0) - u.kneel) * Math.min(1, dt * 4);
        const k = u.kneel, walking = m.state === 'stride' && !down, sw = walking ? Math.sin(now / 420) : 0;
        u.body.position.y = -1.25 * k;
        u.body.rotation.x = .35 * k;
        u.legs.forEach((l, i) => { l.rotation.x = sw * .35 * (i ? 1 : -1) - 1.3 * k; });
        const raise = m.state === 'stamp' ? .5 : m.state === 'sweep' ? 1.3 : 0;
        u.arms.forEach((a, i) => {
          a.rotation.x = -sw * .3 * (i ? 1 : -1) - (i ? raise : 0) - .9 * k;
          a.rotation.z = (i ? 1 : -1) * (.12 + (m.state === 'sweep' && i ? .6 : 0));
        });
      },
    });
    // the carved stones round the village, each with its mark facing in
    UI.mobs.register('keeper_stone', {
      make() {
        const g = new THREE.Group();
        add(g, def(.75, 1.7, .38, 41, 2), km.stone2, [0, 1.6, 0]);
        add(g, def(.6, .22, .36, 42, 2), km.moss, [0, 3.25, 0]);
        add(g, new THREE.BoxGeometry(1.3, .25, .9), km.dark, [0, .1, 0]);
        bake(g);
        const mark = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), markMat(0));
        mark.position.set(0, 2.0, .42); mark.userData.k = 0; noInk.add(mark); g.add(mark);
        BK.solidShadows(g);
        g.userData = { mark };
        return g;
      },
      pose(m, dt, now) {
        const mark = m.mesh.userData.mark;
        showMark(mark, m.extra || 0);
        mark.material.opacity = .55 + Math.sin(now / 500 + m.id) * .2;
      },
    });
  }
