  // ================= The night folk, sculpted (173's kit) =================
  // Black Shuck with a deep ribbed chest, a tucked waist, a long skull with a hanging jaw full of
  // teeth, jointed legs and a mane of ragged fur; the Leshy as a walking trunk of grooved bark with
  // a deer's skull for a head, branching antlers hung with lichen, a hollow chest with something
  // green alight in it and twig fingers down to its knees; the Draugr a drowned warrior in a rusted
  // helm, ribs showing through, weed for a beard, a tattered cloak and a corroded sword. Same
  // joints as the first models (mobs/nightfolk.js poses them), plus knees and elbows bent here.
  (() => {
    const S = UI.sculpt, N = UI.nightfolk, { loft, card, piv, ball, basic, cone, mixHex, noise3 } = S;
    const limb = (g, col, a, b, r0, r1, o = {}) => loft(g, [0, .33, .66, 1].map(k => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, (r0 + (r1 - r0) * k) * (1 + Math.sin(k * Math.PI) * (o.bulge || 0)), (r0 + (r1 - r0) * k) * (1 + Math.sin(k * Math.PI) * (o.bulge || 0))]), { n: 8, col: typeof col === 'function' ? col : () => col, up: o.up });

    // ---------- Black Shuck ----------
    function shuck(id) {
      const g = new THREE.Group(), u = { kind: 'shuck', legs: [], arms: [], knees: [] }, black = 0x17141A, fur = ['#1B181F', '#2E2935'];
      const body = piv(g, 0, .98, 0); u.body = body;
      const hide = (k, a) => { const c = Math.abs(Math.cos(a)), s = Math.sin(a); let col = black; if (c > .55 && k > .5 && k < .8 && Math.sin(k * 95) > .35) col = 0x2B2631; if (s < -.6) col = 0x0E0C10; if (s > .85) col = 0x221E27; return col; };   // ribs showing along the flank
      loft(body, [[0, .04, -.8, .08, .1], [0, .05, -.68, .19, .22], [0, .04, -.42, .2, .22], [0, -.01, -.08, .23, .28], [0, -.07, .28, .28, .4], [0, -.03, .5, .25, .34], [0, .08, .66, .16, .2]], { col: hide, n: 14 });
      loft(body, [[0, .1, .58, .15, .18], [0, .2, .74, .13, .15], [0, .3, .88, .12, .13]], { col: () => black, n: 10 });   // the neck
      const fz = [0, 0, 1], tuft = (at, w, h, back = .5, par = body) => card(par, 'shuckfur', S.tuftDraw(fur[0], fur[1]), w, h, at, fz, [0, 1, -back]);
      for (let i = 0; i < 9; i++) tuft([i % 2 ? .03 : -.03, .3 - i * .012 - (i > 5 ? (i - 5) * .02 : 0), .78 - i * .17], .34, .3 - i * .014, .7);   // a mane down its neck and back
      for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) card(body, 'shuckfur', S.tuftDraw(fur[0], fur[1]), .3, .22, [sx * .2, -.2 - i * .05, .42 - i * .2], fz, [sx * .5, -1, -.3]);   // shag under the chest
      const tail = piv(body, 0, .06, -.8); u.tail = tail; loft(tail, [[0, 0, 0, .07, .07], [0, -.1, -.3, .06, .06], [0, -.14, -.62, .04, .04], [0, -.08, -.9, .015, .015]], { col: () => black, n: 8 });
      for (let i = 0; i < 4; i++) card(tail, 'shuckfur', S.tuftDraw(fur[0], fur[1]), .22, .2, [0, -.06 - i * .03, -.2 - i * .2], fz, [0, -1, -.6]);
      // the head: a long skull, a stop, a narrow muzzle; ears up; the jaw hangs
      const head = piv(body, 0, .34, .92); u.head = head;
      loft(head, [[0, 0, -.14, .1, .1], [0, .03, -.02, .165, .155], [0, .02, .1, .14, .13], [0, -.02, .2, .1, .085], [0, -.035, .36, .078, .066], [0, -.045, .5, .06, .05], [0, -.05, .56, .035, .03]], { col: (k, a) => (Math.sin(a) > .5 && k > .25 && k < .45 ? 0x0D0B0F : black), n: 12 });
      ball(head, 0x070608, .04, 0, -.035, .575, [1.1, .8, .8]);
      for (const sx of [-1, 1]) { ball(head, 0x0B090D, .06, sx * .09, .075, .1, [1.1, .45, 1.3]).rotation.z = -sx * .35;   // a heavy brow over each eye
        const ear = cone(head, black, .07, .3, [sx * .11, .1, -.06], [-.25, 0, -sx * .28]); ear.scale.z = .45; cone(head, 0x2A1E22, .04, .2, [sx * .11, .12, -.045], [-.25, 0, -sx * .28]).scale.z = .3;
        for (let i = 0; i < 6; i++) cone(head, 0xE9E2D0, i === 1 ? .016 : .011, i === 1 ? .09 : .04 + (i % 2) * .012, [sx * (.062 - i * .003), -.07, .5 - i * .055], [Math.PI, 0, 0]); }
      const jaw = piv(head, 0, -.085, .1); u.jaw = jaw;
      loft(jaw, [[0, 0, -.04, .09, .035], [0, -.015, .14, .075, .03], [0, -.02, .32, .055, .026], [0, -.015, .44, .035, .02]], { col: (k, a) => (Math.sin(a) > .3 ? 0x5A1E22 : black), n: 10 });
      ball(jaw, 0x8A2A30, .04, 0, .012, .22, [1, .3, 3.4]);   // its tongue
      for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) cone(jaw, 0xE9E2D0, i === 1 ? .014 : .01, i === 1 ? .075 : .035, [sx * (.05 - i * .003), .012, .4 - i * .06]);
      N.eyes(g, id, 0xFF2A1A, [[-.088, .045, .13, head], [.088, .045, .13, head]], .026, .55);
      // legs: shoulder and hip, then a knee
      for (const sx of [-1, 1]) {
        const sh = piv(body, sx * .2, -.14, .44); limb(sh, black, [0, .12, 0], [0, -.4, -.03], .1, .065, { bulge: .25 });
        const el = piv(sh, 0, -.4, -.03); limb(el, black, [0, 0, 0], [0, -.4, .03], .06, .045); paw(el, 0, -.42, .06);
        card(sh, 'shuckfur', S.tuftDraw(fur[0], fur[1]), .16, .16, [0, -.3, -.06], [1, 0, 0], [0, -1, -.6]);
        u.legs.push(sh); u.knees.push([el, 1]);
        const hip = piv(body, sx * .18, -.02, -.56); limb(hip, black, [0, .1, 0], [0, -.36, .1], .14, .075, { bulge: .3 });
        const st = piv(hip, 0, -.36, .1); limb(st, black, [0, 0, 0], [0, -.28, -.16], .07, .05); limb(st, black, [0, -.28, -.16], [0, -.56, -.08], .048, .042); paw(st, 0, -.58, -.05);
        u.legs.push(hip); u.knees.push([st, -1]);
      }
      function paw(p, x, y, z) { ball(p, black, .07, x, y, z, [1, .55, 1.35]); for (let i = -1; i <= 1; i++) cone(p, 0xD8D0C0, .012, .05, [x + i * .035, y - .01, z + .08], [Math.PI / 2, 0, 0]); }
      g.scale.setScalar(1.12); g.userData.nf = u; shadows(g); return g;
    }

    // ---------- the Leshy ----------
    function leshy(id) {
      const g = new THREE.Group(), u = { kind: 'leshy', legs: [], arms: [], knees: [], elbows: [] }, bone = 0xD6CCB0, moss = 0x4E6A34, mossy = ['#55733A', '#3E5A2C'], lichen = ['#9AA88A', '#7C8C70'];
      const bark = (k, a) => { const gr = Math.sin(a * 13 + Math.sin(k * 9) * 2.2) * .5 + .5, n = noise3(Math.floor(a * 7), Math.floor(k * 14)); let c = mixHex(0x5A4630, 0x2E2318, gr * .9); if (n > .82) c = mixHex(c, moss, .8); return c; };   // deep grooves, and moss in patches
      for (const sx of [-1, 1]) {
        const hip = piv(g, sx * .26, 1.22, 0); limb(hip, bark, [0, .1, 0], [sx * .02, -.6, .06], .17, .125, { bulge: .12 });
        const kn = piv(hip, sx * .02, -.6, .06); limb(kn, bark, [0, 0, 0], [0, -.6, -.05], .12, .1); ball(kn, 0x3A2C1E, .13, 0, -.6, .0, [1.1, .5, 1.3]);
        for (let i = 0; i < 4; i++) { const a = (i - 1.5) * .55; limb(kn, bark, [0, -.58, .04], [Math.sin(a) * .34, -.63, .12 + Math.cos(a) * .3], .055, .012); }   // roots for toes
        u.legs.push(hip); u.knees.push([kn, 1]);
      }
      const body = piv(g, 0, 1.22, 0); u.body = body;
      loft(body, [[0, -.06, 0, .26, .2], [0, .08, 0, .31, .24], [0, .32, .02, .25, .2], [0, .62, .04, .36, .27], [0, .93, .06, .43, .3], [0, 1.1, .07, .24, .2], [0, 1.3, .1, .12, .12]], { col: bark, n: 16, up: [0, 0, 1] });
      ball(body, 0x0C0A08, .17, 0, .64, .2, [1, 1.35, .55]); basic(body, 0x8CFF9A, .05, 0, .64, .2); for (let i = -2; i <= 2; i++) limb(body, 0x2E2318, [i * .06, .44, .26], [i * .075, .86, .28], .016, .012);   // a hollow chest, ribs of root across it, something alight inside
      for (const [x, y, z, r] of [[-.4, 1.0, 0, .2], [.42, .98, -.02, .22], [-.2, 1.08, -.14, .2], [.18, 1.1, -.12, .18], [0, 1.02, -.22, .24], [-.3, .3, -.14, .14], [.34, .5, -.16, .12]]) ball(body, moss, r, x, y, z, [1.15, .62, 1]);
      for (const [x, y, z] of [[-.46, .98, .14], [-.38, 1.1, .1], [.5, .96, .1]]) { limb(body, 0xE9DCC0, [x, y, z], [x, y + .08, z], .012, .012); ball(body, 0xB8553A, .045, x, y + .09, z, [1, .5, 1]); }   // little red-capped mushrooms
      for (const sx of [-1, 1]) {
        const sh = piv(body, sx * .5, .97, .04); limb(sh, bark, [0, .04, 0], [sx * .1, -.8, .05], .12, .085, { bulge: .1 });
        const el = piv(sh, sx * .1, -.8, .05); limb(el, bark, [0, 0, 0], [0, -.86, .1], .08, .055);
        for (let i = 0; i < 4; i++) { const a = (i - 1.5) * .3, mid = [Math.sin(a) * .08, -1.08, .16 + Math.cos(a) * .04]; limb(el, 0x2E2318, [0, -.86, .1], mid, .026, .018); limb(el, 0x2E2318, mid, [Math.sin(a) * .16, -1.34, .26], .018, .004); }   // twig fingers
        for (let i = 0; i < 3; i++) card(sh, 'lichen', S.weedDraw(lichen[0], lichen[1]), .2, .4 + i * .08, [sx * .03 * i, -.2 - i * .22, 0], [1, 0, 0], [0, -1, 0]);   // lichen hanging from its arms
        u.arms.push(sh); u.elbows.push(el);
      }
      const head = piv(body, 0, 1.4, .14); u.head = head;
      const skull = (k, a) => mixHex(bone, 0x7A6E58, noise3(Math.floor(a * 9), Math.floor(k * 20)) > .7 ? .5 : (Math.sin(a) < -.4 ? .35 : 0));
      loft(head, [[0, .03, -.16, .07, .08], [0, .05, -.06, .125, .13], [0, .04, .06, .12, .115], [0, -.01, .17, .085, .075], [0, -.05, .32, .058, .045], [0, -.075, .46, .045, .034], [0, -.08, .5, .02, .016]], { col: skull, n: 12 });
      ball(head, 0x0C0A08, .028, 0, -.055, .49, [1.4, .7, 1]);   // the hole of its nose
      for (const sx of [-1, 1]) { ball(head, 0x0C0A08, .05, sx * .085, .045, .1, [.75, 1, 1.25]); for (let i = 0; i < 5; i++) cone(head, 0xE6DCC2, .009, .03, [sx * .034, -.095, .2 + i * .045], [Math.PI, 0, 0]); antler(head, sx); }
      const jaw = piv(head, 0, -.07, .0); u.jaw = jaw; loft(jaw, [[0, 0, -.02, .08, .02], [0, -.02, .18, .05, .016], [0, -.03, .4, .03, .012]], { col: skull, n: 8 });
      for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) cone(jaw, 0xE6DCC2, .008, .026, [sx * .028, 0, .2 + i * .045]);
      N.eyes(g, id, 0x9FFFA0, [[-.085, .045, .115, head], [.085, .045, .115, head]], .022, .5);
      function antler(par, sx) {   // a main beam sweeping up and back, four tines off it
        const beam = [[sx * .07, .13, -.04], [sx * .2, .34, -.1], [sx * .36, .56, -.12], [sx * .44, .84, -.04], [sx * .4, 1.08, .08]];
        loft(par, beam.map((p, i) => [...p, .034 - i * .006, .034 - i * .006]), { col: () => bone, n: 7 });
        for (const [i, dx, dy, dz, len] of [[1, .1, .2, .14, .26], [2, .18, .16, .1, .3], [3, .16, .12, -.14, .26], [3, -.08, .22, .1, .2]]) { const p = beam[i]; limb(par, bone, p, [p[0] + sx * dx * len * 4, p[1] + dy * len * 4, p[2] + dz * len * 4], .02, .004); }
        card(par, 'lichen', S.weedDraw(lichen[0], lichen[1]), .16, .34, beam[2], [1, 0, 0], [0, -1, 0]); card(par, 'mossfur', S.tuftDraw(mossy[0], mossy[1]), .2, .14, beam[1], [0, 0, 1], [0, 1, 0]);
      }
      g.userData.nf = u; shadows(g); return g;
    }

    // ---------- the Draugr ----------
    function draugr(id) {
      const g = new THREE.Group(), u = { kind: 'draugr', legs: [], arms: [], knees: [], elbows: [] }, flesh = 0x67786F, rag = ['#33332F', '#22221F'], weed = ['#2F5A3A', '#21442C'], rust = 0x5A4636, iron = 0x3A3F42;
      const skinC = (k, a) => { const n = noise3(Math.floor(a * 8), Math.floor(k * 16)); return n > .88 ? 0xD9D6C6 : n < .12 ? 0x44524B : flesh; };   // blotched, and bone showing through in places
      for (const sx of [-1, 1]) {
        const hip = piv(g, sx * .13, .9, 0); limb(hip, 0x2E2E2A, [0, .06, 0], [0, -.43, .03], .115, .085);
        const kn = piv(hip, 0, -.43, .03); limb(kn, skinC, [0, 0, 0], [0, -.42, -.02], .075, .055); ball(kn, 0x2A2622, .075, 0, -.44, .05, [1, .6, 1.9]);
        card(hip, 'rag', S.ragDraw(rag[0], rag[1]), .26, .4, [0, -.05, 0], [1, 0, 0], [0, -1, sx * .05]);
        u.legs.push(hip); u.knees.push([kn, 1]);
      }
      const body = piv(g, 0, .9, 0); body.rotation.x = .28; u.body = body; u.lean = .28;
      const torso = (k, a) => { const c = Math.abs(Math.cos(a)), f = Math.sin(a + Math.PI) ; if (k > .42 && k < .8 && Math.sin(k * 70) > .2 && c > .2) return 0x93A199; if (k < .36) return 0x4A5650; return skinC(k, a); };   // ribs standing out, the belly sunk in
      loft(body, [[0, -.04, 0, .2, .15], [0, .08, 0, .19, .14], [0, .2, 0, .15, .11], [0, .38, .02, .22, .16], [0, .53, .02, .26, .17], [0, .6, .03, .16, .12], [0, .7, .04, .075, .075]], { col: torso, n: 14, up: [0, 0, 1] });
      for (let i = 0; i < 5; i++) card(body, 'rag', S.ragDraw(rag[0], rag[1]), .3, .5 + (i % 2) * .15, [(i - 2) * .1, .06, i % 2 ? .12 : -.12], [1, 0, 0], [0, -1, i % 2 ? .15 : -.15]);   // what's left of a tunic
      for (let i = 0; i < 4; i++) card(body, 'cloak', S.ragDraw('#2A2F2C', '#1A1E1C'), .34, 1.05 - (i % 2) * .2, [(i - 1.5) * .15, .58, -.14], [1, 0, 0], [0, -1, -.22], { bend: -.12 });   // a cloak, in tatters
      for (const [x, y, z] of [[.2, .46, .13], [-.14, .3, .12], [.04, .58, .15], [-.24, .52, .06], [.22, .2, .05], [-.05, .1, .14]]) { ball(body, 0xD8D8C8, .03, x, y, z, [1, .7, 1]); ball(body, 0x8A8A7A, .014, x, y + .012, z + .012); }   // barnacles
      const head = piv(body, 0, .78, .06); u.head = head; head.rotation.z = .22;
      loft(head, [[0, -.1, 0, .07, .075], [0, -.02, .01, .12, .125], [0, .08, 0, .135, .14], [0, .17, -.01, .1, .11], [0, .21, -.01, .03, .03]], { col: (k, a) => (k > .2 && k < .62 && Math.cos(a - Math.PI / 2) > .55 ? 0x1A1C1B : 0x8C9A90), n: 12, up: [0, 0, 1] });
      ball(head, iron, .15, 0, .12, -.01, [1, .82, 1.03]); ball(head, rust, .155, 0, .075, -.01, [1.02, .16, 1.05]); limb(head, iron, [0, .1, .145], [0, -.05, .15], .02, .016); cone(head, iron, .03, .1, [0, .23, -.01]);   // a rusted helm with a nose guard
      for (const sx of [-1, 1]) ball(head, 0x0A0C0B, .034, sx * .055, .03, .1, [1, 1, .7]);
      const jaw = piv(head, 0, -.07, .04); u.jaw = jaw; jaw.rotation.x = .5; loft(jaw, [[0, 0, -.03, .075, .03], [0, -.02, .06, .06, .028], [0, -.03, .12, .03, .02]], { col: () => 0x8C9A90, n: 8 });
      for (let i = -2; i <= 2; i++) { cone(jaw, 0xD9D2BC, .008, .028, [i * .018, .01, .1 - Math.abs(i) * .012]); cone(head, 0xD9D2BC, .008, .03, [i * .018, -.055, .12 - Math.abs(i) * .012], [Math.PI, 0, 0]); }
      for (let i = 0; i < 5; i++) card(jaw, 'weed', S.weedDraw(weed[0], weed[1]), .16, .34 + (i % 2) * .12, [(i - 2) * .03, -.02, .06], [1, 0, 0], [0, -1, .1]);   // a beard of weed
      for (let i = 0; i < 6; i++) card(head, 'weed', S.weedDraw(weed[0], weed[1]), .16, .5 + (i % 3) * .1, [Math.sin(i * 1.1 + 2) * .12, .06, -.06 + Math.cos(i * 1.1 + 2) * .06], [Math.cos(i), 0, Math.sin(i)], [0, -1, -.1]);
      N.eyes(g, id, 0xBFE8FF, [[-.055, .03, .115, head], [.055, .03, .115, head]], .016, .4);
      for (const [i, sx] of [[0, -1], [1, 1]]) {
        const sh = piv(body, sx * .3, .5, 0); limb(sh, skinC, [0, .03, 0], [sx * .03, -.34, .02], .075, .055, { bulge: .12 }); ball(sh, rust, .085, 0, .02, 0, [1.1, .7, 1.1]);
        const el = piv(sh, sx * .03, -.34, .02); limb(el, skinC, [0, 0, 0], [0, -.34, .06], .05, .038); ball(el, 0x8C9A90, .042, 0, -.37, .07, [1, 1.2, .8]);
        for (let f = 0; f < 4; f++) limb(el, 0x9AA89E, [(f - 1.5) * .02, -.4, .08], [(f - 1.5) * .028, -.5, .1 + (i ? .0 : .04)], .011, .006);
        if (i) { limb(el, iron, [0, -.4, .08], [0, -.4, .92], .014, .006, { up: [0, 1, 0] }).scale.x = .28; limb(el, rust, [-.1, -.4, .16], [.1, -.4, .16], .016, .016); limb(el, 0x2A2420, [0, -.4, -.04], [0, -.4, .14], .02, .02); }   // a corroded sword, still in its hand
        card(sh, 'weed', S.weedDraw(weed[0], weed[1]), .14, .36, [0, -.05, 0], [1, 0, 0], [0, -1, 0]);
        u.arms.push(sh); u.elbows.push(el);
      }
      g.userData.nf = u; shadows(g); return g;
    }

    // the same poses, with the knees and elbows bending as the limbs swing
    function pose(m, dt, now) {
      N.pose(m, dt, now);
      const u = m.mesh.userData.nf; if (!u) return;
      (u.knees || []).forEach(([kn, way], i) => { const h = u.legs[i].rotation.x; kn.rotation.x = way > 0 ? Math.max(0, -h) * 1.15 + .12 : -Math.max(0, h) * .9 - .1; });
      (u.elbows || []).forEach((el, i) => { const a = u.arms[i].rotation.x; el.rotation.x = -.35 - Math.max(0, -a) * .25 + (u.kind === 'draugr' && i === 0 ? .1 : 0); });
    }
    N.make.shuck = shuck; N.make.leshy = leshy; N.make.draugr = draugr; N.sculptPose = pose;
    for (const [kind, make] of Object.entries({ shuck, leshy, draugr })) UI.mobs.register(kind, { make, pose });
  })();
