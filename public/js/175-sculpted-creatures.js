  // ================= More sculpted creatures (173's kit) =================
  // The birds (a body with a breast and a neck, folded wings of drawn feathers that open to beat,
  // a fanned tail, toes), the lizards (a patterned back, jointed legs with spread toes, a tail in
  // joints), the mouse and the pika, and from the sea the turtle (a domed shell of plates, flippers
  // that row), the manta (a white belly, wings that beat from the root), the anglerfish (a warty
  // head that is mostly mouth, needle teeth, its lure on a stalk) and the seahorse (ridged, curled).
  // Each keeps the joints its first model had, so 171 and 172's movement works them unchanged.
  (() => {
    const S = UI.sculpt, L = UI.wildLooks, { loft, card, piv, ball, basic, cone, eye, mixHex, noise3 } = S;
    const limb = (g, col, a, b, r0, r1, n = 6) => loft(g, [0, .5, 1].map(k => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, r0 + (r1 - r0) * k, r0 + (r1 - r0) * k]), { n, col: typeof col === 'function' ? col : () => col });
    const hex = n => '#' + n.toString(16).padStart(6, '0');
    const featherDraw = (a, b, tip) => x => {   // a folded wing or a tail: rows of feathers, the long ones at the edge
      for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) { const cx = 8 + i * 8, top = 4 + row * 16 + (i % 2) * 3, len = 26 - row * 4; x.beginPath(); x.moveTo(cx - 5, 64 - row * 14); x.quadraticCurveTo(cx - 6, top + len * .3, cx, top); x.quadraticCurveTo(cx + 6, top + len * .3, cx + 5, 64 - row * 14); x.closePath(); x.fillStyle = row === 0 ? tip : i % 2 ? a : b; x.fill(); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 1; x.stroke(); }
    };

    // ---------- birds ----------
    function birdLook(o, was) {
      return { ...was, make(g) {
          const s = o.size, y = s * .55, id = o.id;
          const body = piv(g, 0, y, 0); body.rotation.x = -.28;
          const col = (k, a) => { const dn = Math.sin(a) < -.1; if (o.bars && dn && Math.sin(k * 60) > .3) return o.bars; return dn ? o.belly : (k > .78 && o.cap ? o.cap : o.body); };
          loft(body, [[0, .02, -.52 * s, .05 * s, .04 * s], [0, 0, -.34 * s, .19 * s, .17 * s], [0, -.02, -.08 * s, .3 * s, .3 * s], [0, 0, .16 * s, .29 * s, .3 * s], [0, .1 * s, .32 * s, .17 * s, .18 * s], [0, .2 * s, .4 * s, .12 * s, .12 * s]], { col, n: 12 });
          card(body, id + 'tail', featherDraw(hex(o.wing), hex(o.wing2 || o.wing), hex(o.tip || o.wing)), s * .34, s * .5, [0, .02 * s, -.44 * s], [1, 0, 0], [0, .12, -1]);
          const head = piv(g, 0, y + s * .34, s * .3); g.userData.head = head;
          loft(head, [[0, -.02 * s, -.16 * s, .1 * s, .1 * s], [0, 0, -.04 * s, .2 * s, .2 * s], [0, 0, .08 * s, .18 * s, .17 * s], [0, -.02 * s, .18 * s, .09 * s, .08 * s]], { col: (k, a) => (o.cap && Math.sin(a) > .35 ? o.cap : o.head || o.body), n: 10 });
          const bl = o.beakLen || .2; cone(head, o.beak, s * .055, s * bl, [0, -.03 * s, .17 * s], [Math.PI / 2, 0, 0]).scale.x = .8; cone(head, mixHex(o.beak, 0x000000, .3), s * .045, s * bl * .8, [0, -.055 * s, .17 * s], [Math.PI / 2, 0, 0]).scale.set(.8, 1, .5);
          for (const sx of [-1, 1]) { if (o.owl) { ball(head, o.disc || 0xE8DCC0, s * .11, sx * .09 * s, .0, .12 * s, [1, 1.05, .35]); cone(head, o.body, s * .04, s * .13, [sx * .12 * s, .14 * s, -.02 * s], [-.2, 0, -sx * .35]); }
            eye(head, sx * (o.owl ? .09 : .14) * s, .03 * s, (o.owl ? .16 : .09) * s, s * (o.owl ? .05 : .034), o.iris || 0x1A1614, o.owl ? 0 : sx); }
          g.userData.birdWings = [-1, 1].map(sign => { const w = piv(g, sign * s * .27, y + s * .12, s * .04);
            card(w, id + 'wing', featherDraw(hex(o.wing), hex(o.wing2 || o.wing), hex(o.tip || o.wing)), s * .34, s * .62, [0, 0, 0], [0, .35, 1], [sign * .22, -.5, -1], { bend: sign * .12 }); return { m: w, sign }; });
          for (const sx of [-1, 1]) { limb(g, o.leg, [sx * .1 * s, y - .2 * s, 0], [sx * .1 * s, .01, .02 * s], .022 * s, .016 * s); for (const [dx, dz] of [[-.06, .13], [0, .16], [.06, .13], [0, -.07]]) limb(g, o.leg, [sx * .1 * s, .012, .02 * s], [(sx * .1 + dx) * s, .006, (.02 + dz) * s], .012 * s, .004 * s, 4); }
        } };
    }
    L.shore_gull = birdLook({ id: 'gull', size: .3, body: 0xF4F4F0, belly: 0xFFFFFF, wing: 0x8E99A4, wing2: 0x7C8792, tip: 0x1E2226, beak: 0xE2A93A, leg: 0xE2A93A, beakLen: .3, iris: 0xF2D23A }, L.shore_gull);
    L.meadow_finch = birdLook({ id: 'finch', size: .15, body: 0xD9B93A, belly: 0xF0E08A, cap: 0x2A2620, wing: 0x3A362A, wing2: 0x5A5236, tip: 0xF2E6A0, beak: 0xE9A04A, leg: 0x8A6A4A }, L.meadow_finch);
    L.storm_petrel = birdLook({ id: 'petrel', size: .2, body: 0x2E2A2A, belly: 0x3A3636, wing: 0x1E1C1C, wing2: 0x2A2626, tip: 0xE8E4DC, beak: 0x141212, leg: 0x141212 }, L.storm_petrel);
    L.cliff_swift = birdLook({ id: 'swift', size: .17, body: 0x2A3440, belly: 0xE9E6DC, wing: 0x1E2630, wing2: 0x2A3440, beak: 0x141212, leg: 0x3A3A3A }, L.cliff_swift);
    L.night_owl = birdLook({ id: 'owl', size: .42, body: 0x7A5F44, belly: 0xCDB894, bars: 0x5A4634, wing: 0x5A4634, wing2: 0x7A5F44, tip: 0xCDB894, beak: 0xD9B04A, leg: 0xB89A6A, beakLen: .1, owl: true, iris: 0xF2B81E }, L.night_owl);

    // ---------- lizards ----------
    function lizardLook(o, was) {
      return { ...was, make(g) {
          const l = o.len, y = l * .07, pat = (k, a) => { const s = Math.sin(a); if (s < -.2) return o.belly; if (s > .75) return o.stripe; return noise3(Math.floor(k * 22), Math.floor(a * 5)) > .62 ? o.spot : o.back; };
          loft(g, [[0, y * .8, l * .46, .012 * l, .01 * l], [0, y, l * .42, .045 * l, .032 * l], [0, y * 1.1, l * .35, .06 * l, .042 * l], [0, y, l * .28, .045 * l, .036 * l], [0, y * 1.05, l * .16, .075 * l, .052 * l], [0, y, l * .04, .07 * l, .048 * l], [0, y * .95, -l * .06, .045 * l, .038 * l]], { col: pat, n: 10, shape: a => (Math.sin(a) < -.5 ? .75 : 1) });
          for (const sx of [-1, 1]) { eye(g, sx * .05 * l, y * 1.5, l * .37, l * (o.bigEye ? .024 : .015), o.iris || 0xC8A02A, sx);
            for (const [z, fwd] of [[l * .24, 1], [l * .0, -1]]) { const knee = [sx * .15 * l, y * 1.5, z + fwd * .03 * l], foot = [sx * .2 * l, .004, z + fwd * .07 * l]; limb(g, o.back, [sx * .055 * l, y, z], knee, .026 * l, .02 * l); limb(g, o.back, knee, foot, .02 * l, .014 * l); for (let t = -2; t <= 2; t++) limb(g, o.back, foot, [foot[0] + (sx * .02 + Math.sin(t * .55) * .045) * l, .003, foot[2] + Math.cos(t * .55) * .05 * l * fwd], .007 * l, .002 * l, 4); } }   // five spread toes
          const seg = []; for (let i = 0; i < 6; i++) { const p = piv(i ? seg[i - 1] : g, 0, i ? 0 : y * .95, i ? -l * .085 : -l * .05), r = l * (.04 - i * .0062); loft(p, [[0, 0, 0, r, r * .85], [0, 0, -l * .09, r * .8, r * .7]], { col: (k, a) => (Math.sin(a) < -.2 ? o.belly : i % 2 ? o.spot : o.back), n: 8 }); seg.push(p); }
          g.userData.tail = seg;
        } };
    }
    L.sand_lizard = lizardLook({ len: .38, back: 0xB59A62, spot: 0x8A6E3E, stripe: 0xD9C48A, belly: 0xECE0BC }, L.sand_lizard);
    L.rock_gecko = lizardLook({ len: .3, back: 0x6F7F86, spot: 0x3E4A50, stripe: 0x8FA0A6, belly: 0xD9DCD2, bigEye: true, iris: 0x1A1614 }, L.rock_gecko);

    // ---------- the mouse and the pika ----------
    function furryLook(o, was) {
      return { ...was, make(g) {
          const s = o.size, fur = (k, a) => (Math.sin(a) < -.25 ? o.belly : noise3(Math.floor(k * 30), Math.floor(a * 9)) > .7 ? mixHex(o.fur, 0x000000, .18) : o.fur);
          loft(g, [[0, s * .2, -s * .5, .06 * s, .06 * s], [0, s * .3, -s * .34, .3 * s, .28 * s], [0, s * .34, -s * .02, .36 * s, .34 * s], [0, s * .32, s * .26, .28 * s, .27 * s], [0, s * .36, s * .5, .2 * s, .2 * s], [0, s * .33, s * .72, .1 * s, .09 * s], [0, s * .31, s * .84, .03 * s, .03 * s]], { col: fur, n: 12 });
          ball(g, 0xE99AA0, s * .04, 0, s * .31, s * .85);
          for (const sx of [-1, 1]) { eye(g, sx * .13 * s, s * .43, s * .6, s * .042, 0x0E0B0A, sx);
            const ear = ball(g, o.fur, s * o.ear, sx * .17 * s, s * .58, s * .42, [1, 1, .22]); ear.rotation.y = sx * .5; ball(g, 0xE0A8A0, s * o.ear * .7, sx * .17 * s, s * .58, s * .44, [1, 1, .15]).rotation.y = sx * .5;
            for (let w = 0; w < 3; w++) limb(g, 0xE8E0D0, [sx * .05 * s, s * .32, s * .78], [sx * .3 * s, s * (.27 + w * .06), s * .86], .004 * s, .002 * s, 4);
            for (const z of [.3, -.3]) { ball(g, o.belly, s * .09, sx * .2 * s, s * .05, z * s, [1, .55, 1.6]); } }
          if (o.tail) g.userData.mtail = limb(g, 0xD9A0A0, [0, s * .2, -s * .5], [s * .1, s * .06, -s * 1.4], .035 * s, .008 * s);
        } };
    }
    L.field_mouse = furryLook({ size: .12, fur: 0x9A7A5A, belly: 0xE9DCC3, ear: .16, tail: true }, L.field_mouse);
    L.rock_pika = furryLook({ size: .2, fur: 0x8A8072, belly: 0xD9D0BE, ear: .13, tail: false }, L.rock_pika);

    // ---------- the sea turtle ----------
    L.sea_turtle = { ...L.sea_turtle, make(g) {
        const plates = (k, a) => { const s = Math.sin(a); if (s < -.15) return 0xE4DCA8; const u = k * 5.2, v = a * 2.6 + (Math.floor(u) % 2) * .5, edge = Math.min(Math.abs(u - Math.round(u)), Math.abs(v - Math.round(v))); return edge < .1 ? 0x2E4428 : mixHex(0x5E7E4C, 0x7A9450, noise3(Math.floor(u), Math.floor(v))); };   // plates with dark seams between them
        loft(g, [[0, 0, -.4, .04, .02], [0, .01, -.32, .2, .08], [0, .03, -.12, .3, .15], [0, .04, .1, .3, .16], [0, .02, .28, .22, .11], [0, 0, .37, .1, .05]], { col: plates, n: 16, shape: a => (Math.sin(a) < 0 ? .45 : 1) });
        const skin = (k, a) => (noise3(Math.floor(k * 12), Math.floor(a * 6)) > .5 ? 0x6E8E54 : 0x8AA866);
        loft(g, [[0, 0, .33, .06, .05], [0, .02, .44, .085, .075], [0, .02, .54, .07, .06], [0, 0, .6, .03, .025]], { col: skin, n: 10 });
        for (const sx of [-1, 1]) eye(g, sx * .065, .045, .53, .018, 0x1A1614, sx);
        loft(g, [[0, -.01, -.38, .04, .015], [0, -.02, -.5, .012, .008]], { col: skin, n: 6 });
        g.userData.flip = [];
        for (const sx of [-1, 1]) { const f = piv(g, sx * .22, 0, .2); loft(f, [[0, 0, 0, .07, .025], [sx * .2, 0, -.03, .1, .018], [sx * .42, 0, -.12, .07, .012], [sx * .54, 0, -.22, .015, .006]], { col: skin, n: 8, up: [0, 1, 0] }); g.userData.flip.push([f, sx, 1]);
          const h = piv(g, sx * .2, 0, -.26); loft(h, [[0, 0, 0, .05, .02], [sx * .14, 0, -.06, .07, .014], [sx * .24, 0, -.14, .02, .008]], { col: skin, n: 8, up: [0, 1, 0] }); g.userData.flip.push([h, sx, .5]); }
      } };

    // ---------- the manta ray ----------
    L.manta_ray = { ...L.manta_ray, make(g) {
        const hide = (k, a) => (Math.sin(a) < -.05 ? (noise3(Math.floor(k * 9), Math.floor(a * 7)) > .86 ? 0x7A8088 : 0xECEFF0) : (noise3(Math.floor(k * 14), Math.floor(a * 9)) > .9 ? 0x3A4A5E : 0x18222F));   // white beneath, with a few grey marks
        loft(g, [[0, 0, -.5, .03, .02], [0, .01, -.3, .22, .07], [0, .02, 0, .32, .1], [0, .01, .3, .26, .08], [0, 0, .46, .16, .05]], { col: hide, n: 14 });
        g.userData.wings = [];
        for (const sx of [-1, 1]) { const w = piv(g, sx * .26, 0, 0);
          loft(w, [[0, 0, .05, .3, .07], [sx * .3, 0, 0, .26, .045], [sx * .6, 0, -.08, .17, .025], [sx * .82, 0, -.18, .07, .012], [sx * .9, .0, -.26, .012, .005]], { col: hide, n: 12, up: [0, 1, 0] }); g.userData.wings.push([w, sx]);
          loft(g, [[sx * .13, -.01, .42, .045, .03], [sx * .15, -.03, .56, .03, .04], [sx * .12, -.05, .64, .01, .015]], { col: () => 0x18222F, n: 8 });   // the two horns either side of its mouth
          eye(g, sx * .24, .03, .34, .022, 0x0E1218, sx); }
        ball(g, 0x0A0E14, .1, 0, -.035, .44, [1.2, .2, .5]);
        loft(g, [[0, 0, -.48, .02, .02], [0, .01, -.9, .012, .012], [0, .03, -1.4, .003, .003]], { col: () => 0x18222F, n: 6 });
      } };

    // ---------- the anglerfish ----------
    L.anglerfish = { ...L.anglerfish, make(g) {
        const wart = (k, a) => { const n = noise3(Math.floor(k * 16), Math.floor(a * 11)); return n > .8 ? 0x4A3E52 : n < .2 ? 0x1A141E : 0x2A2430; };
        loft(g, [[0, 0, -.26, .03, .04], [0, .01, -.14, .15, .17], [0, .02, .02, .21, .23], [0, .04, .14, .2, .2], [0, .08, .22, .17, .1]], { col: wart, n: 14, shape: a => (Math.sin(a) < -.6 ? .8 : 1) });   // its head, to the upper lip
        ball(g, 0x0B0709, .16, 0, -.02, .15, [1, .6, .9]);   // the dark of its mouth
        const jaw = piv(g, 0, -.1, .0); jaw.rotation.x = .25; g.userData.jaw = jaw;
        loft(jaw, [[0, 0, -.06, .1, .05], [0, -.03, .1, .19, .06], [0, -.02, .25, .17, .045], [0, .02, .33, .08, .025]], { col: wart, n: 12 });
        for (let i = 0; i < 13; i++) { const a = (i - 6) / 6 * 1.25, x = Math.sin(a) * .16, z = .14 + Math.cos(a) * .18, long = i % 2 ? .13 : .08;
          cone(jaw, 0xF2EEE0, .012, long, [x, .0, z], [-.12, 0, -x * .8]); cone(g, 0xF2EEE0, .011, long * .85, [x * .95, .075, z - .01], [Math.PI + .1, 0, x * .8]); }   // needle teeth, long and short, above and below
        for (const sx of [-1, 1]) { eye(g, sx * .13, .13, .12, .02, 0xC8D4B0, sx); card(g, 'anglerfin', S.finDraw('#3A3040', '#16101A', 'fan'), .13, .16, [sx * .2, -.02, -.04], [0, 1, 0], [sx * 1, -.2, -.6]); }
        card(g, 'anglerfin', S.finDraw('#3A3040', '#16101A', 'sail'), .22, .1, [0, .2, -.1], [0, 0, 1], [0, 1, -.2]);
        limb(g, 0x2A2430, [0, .2, .1], [0, .4, .16], .014, .01); limb(g, 0x2A2430, [0, .4, .16], [0, .43, .32], .01, .007); limb(g, 0x2A2430, [0, .43, .32], [0, .36, .42], .007, .005);   // the stalk its light hangs from
        basic(g, 0xFFE08A, .035, 0, .345, .44); basic(g, 0xFFF6D0, .018, 0, .345, .455);
        const tail = piv(g, 0, 0, -.24); g.userData.tailFin = tail; loft(tail, [[0, 0, 0, .04, .05], [0, 0, -.1, .02, .03]], { col: wart, n: 8 }); card(tail, 'anglertail', S.finDraw('#3A3040', '#16101A', 'fan'), .2, .2, [0, 0, -.08], [0, 1, 0], [0, 0, -1]);
      }, anim: (b, e) => { const u = b.mesh.userData; u.tailFin.rotation.y = Math.sin(e * 3) * .5; u.jaw.rotation.x = .25 + Math.sin(e * .7) * .1; } };

    // ---------- the seahorse ----------
    L.seahorse = { ...L.seahorse, make(g) {
        const c = 0xE8B84A, d = 0xB8862A, spine = [[0, .4, .0, .03, .035], [0, .37, .03, .05, .055], [0, .3, .05, .045, .05], [0, .24, .035, .05, .06], [0, .16, .045, .06, .07], [0, .08, .04, .05, .055], [0, .02, .01, .036, .04], [0, -.03, -.03, .028, .03], [0, -.06, -.075, .022, .024], [0, -.05, -.12, .017, .018], [0, -.015, -.13, .013, .014], [0, .0, -.1, .008, .009]];
        loft(g, spine, { col: (k, a) => (Math.sin(k * 75) > .55 ? d : Math.cos(a) > .6 ? 0xF4D88A : c), n: 10, shape: (a, k) => 1 + (Math.sin(k * 75) > .55 ? .1 : 0) });   // ringed in ridges, head to curled tail
        loft(g, [[0, .37, .05, .028, .028], [0, .35, .12, .017, .017], [0, .34, .18, .014, .014], [0, .34, .2, .018, .018]], { col: () => c, n: 8 });   // its long snout
        for (let i = 0; i < 4; i++) cone(g, d, .008, .035 - i * .004, [0, .42 - i * .005, -.005 - i * .012], [-.3 - i * .25, 0, 0]);   // the little crown on its head
        for (const sx of [-1, 1]) { eye(g, sx * .036, .385, .045, .012, 0x1A1614, sx); card(g, 'shfin', S.finDraw('#F2DC9A', '#C8A04A', 'fan'), .04, .05, [sx * .045, .33, .03], [0, 1, 0], [sx, 0, -.3]); }
        g.userData.fin = card(g, 'shfin', S.finDraw('#F2DC9A', '#C8A04A', 'fan'), .07, .08, [0, .17, -.02], [0, 1, 0], [0, 0, -1]);
      } };
  })();
