  // ================= Item icons =================
  // Every item's icon, drawn to look like its model in the hand (114-item-looks.js: the same
  // shapes and colours), in one style: bold ink outlines, each shape filled with a darker edge
  // along its lower right and a highlight along its upper left, long things lying from the
  // lower left to the upper right so they fill the tile. Drawn on a 64-unit square (the canvas
  // is twice that, so they stay crisp). itemIcon (240-input.js) uses these first.
  const ICONS = (() => {
    const INK = '#2B211F';
    const hex = n => typeof n === 'number' ? '#' + n.toString(16).padStart(6, '0') : n;
    const mix = (a, b, k) => { const p = s => [1, 3, 5].map(i => parseInt(hex(s).slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
    let g = null;   // the canvas being drawn on (set by itemIcon)
    // A filled shape: the base colour, a darker edge (lower right), a highlight (upper left), ink round it.
    function S(path, base, o = {}) {
      base = hex(base);
      const dark = o.dark ? hex(o.dark) : mix(base, INK, .32), light = o.light ? hex(o.light) : mix(base, '#FFFFFF', .5);
      g.save(); path(); g.clip();
      g.fillStyle = dark; g.fillRect(-20, -20, 104, 104);
      g.translate(-(o.rim || 2.4), -(o.rim || 2.4)); path(); g.fillStyle = base; g.fill();
      g.restore();
      if (o.light !== false) { g.save(); path(); g.clip(); g.translate(-4.2, -4.2); g.globalAlpha = .6; path(); g.lineWidth = 2.2; g.strokeStyle = light; g.stroke(); g.restore(); }
      if (o.line !== 0) { path(); g.lineWidth = o.line || 3; g.strokeStyle = INK; g.stroke(); }
    }
    const poly = pts => () => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.closePath(); };
    const ell = (x, y, rx, ry, a = 0) => () => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); };
    const circ = (x, y, r) => ell(x, y, r, r);
    const rrect = (x, y, w, h, r) => () => { g.beginPath(); g.roundRect(x, y, w, h, r); };
    // a bar from (x0, y0) to (x1, y1), w wide (a handle, a shaft)
    function bar(x0, y0, x1, y1, w, col, o) {
      const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a) * w / 2, ny = Math.cos(a) * w / 2;
      S(poly([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]]), col, Object.assign({ rim: w * .14, line: Math.min(2.6, 1.2 + w * .15), dark: mix(hex(col), INK, .2) }, o));   // (a thin bar keeps its colour)
    }
    // a flame like the models': a tall cone, licking, pointing up from (x, y), with a bright core
    function flame(x, y, h, w = h * .5) {
      S(() => { g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x - w * .7, y - h * .45, x, y - h); g.quadraticCurveTo(x + w * .1, y - h * .6, x + w * .35, y - h * .55); g.quadraticCurveTo(x + w * .75, y - h * .3, x + w / 2, y); g.closePath(); }, 0xf2a541, { light: 0xffe08a });
      S(() => { g.beginPath(); g.moveTo(x - w * .22, y); g.quadraticCurveTo(x - w * .3, y - h * .35, x + w * .02, y - h * .62); g.quadraticCurveTo(x + w * .3, y - h * .3, x + w * .2, y); g.closePath(); }, 0xffe08a, { line: 1.6, light: false });
    }
    function line(pts, w, col) { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.lineWidth = w; g.strokeStyle = hex(col); g.stroke(); }
    // turns of cord round a bar, between two points along it
    function wrap(x0, y0, x1, y1, w, col, n = 4) {
      for (let i = 0; i <= n; i++) {
        const k = i / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k, a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2;
        line([[x - Math.cos(a) * w / 2, y - Math.sin(a) * w / 2], [x + Math.cos(a) * w / 2, y + Math.sin(a) * w / 2]], 2.4, col);
      }
    }
    const C = { handle: 0x8f6a4a, handleDk: 0x5e4434, cord: 0xcdb68a, vine: 0x7d8a4c, leather: 0x6b4a36, stone: 0xa9a193, stoneDk: 0x8a8378,
      flint: 0x4d4954, copper: 0xd9803a, copperHi: 0xf2ad6e, iron: 0x9aa4b0, ironDk: 0x6c7682, ironHi: 0xc9d1da, bronze: 0xc08a4a, bronzeHi: 0xe6b878,
      silver: 0xdde3ea, gem: 0x5fa8d8, leaf: 0x6fa055, leafDk: 0x4f7a3c, cloth: 0xc9473f, bark: 0x9a6b4c, woodEnd: 0xd2ae7e };
    const rock = [[8, 42], [12, 24], [26, 12], [44, 13], [56, 28], [54, 46], [36, 55], [16, 53]];
    // a rock with bits of ore in it
    function ore(base, nug, extra) {
      S(poly(rock), base);
      line([[20, 30], [32, 24]], 1.8, INK); line([[38, 40], [48, 36]], 1.8, INK);
      for (const [x, y, r] of [[22, 40, 5], [36, 26, 4.5], [44, 44, 4], [30, 46, 3.5]]) S(circ(x, y, r), nug, { line: 2, rim: 1.4 });
      if (extra) for (const [x, y] of [[48, 24], [16, 30]]) S(poly([[x - 4, y], [x, y - 4], [x + 4, y], [x, y + 4]]), extra, { line: 2, rim: 1 });
    }
    // a sword lying from its pommel (lower left) to its tip (upper right)
    function sword(o) {
      const tip = [56, 8], base = [24, 40], a = Math.atan2(tip[1] - base[1], tip[0] - base[0]), nx = -Math.sin(a), ny = Math.cos(a), w = o.w || 4.2;
      const blade = o.serrated
        ? () => { g.beginPath(); g.moveTo(base[0] + nx * w, base[1] + ny * w); for (let i = 1; i <= 6; i++) { const k = i / 6.4, x = base[0] + (tip[0] - base[0]) * k, y = base[1] + (tip[1] - base[1]) * k, s = i % 2 ? w + 2.5 : w; g.lineTo(x + nx * s, y + ny * s); } g.lineTo(...tip); g.lineTo(base[0] - nx * w, base[1] - ny * w); g.closePath(); }
        : poly([[base[0] + nx * w, base[1] + ny * w], [tip[0] - 4 * Math.cos(a) + nx * w * .8, tip[1] - 4 * Math.sin(a) + ny * w * .8], tip, [tip[0] - 4 * Math.cos(a) - nx * w * .8, tip[1] - 4 * Math.sin(a) - ny * w * .8], [base[0] - nx * w, base[1] - ny * w]]);
      S(blade, o.col, { light: o.edge });
      if (o.fuller) line([[base[0] + 3, base[1] - 3], [tip[0] - 9, tip[1] + 9]], 1.6, o.fuller);
      if (o.shards) for (const k of [.25, .5, .75]) { const x = base[0] + (tip[0] - base[0]) * k, y = base[1] + (tip[1] - base[1]) * k; S(poly([[x - nx * 3, y - ny * 3], [x - nx * 9 + 2, y - ny * 9 - 2], [x - nx * 4 + 3, y - ny * 4 + 1]]), o.shards, { line: 2, rim: 1 }); }
      // the guard across the blade's base
      const gx = base[0] - 1.5, gy = base[1] + 1.5;
      S(poly([[gx + nx * 10, gy + ny * 10], [gx + nx * 10 + 3, gy + ny * 10 - 3], [gx - nx * 10 + 3, gy - ny * 10 - 3], [gx - nx * 10, gy - ny * 10]]), o.guard);
      bar(10, 54, 22, 42, 5.6, o.grip); wrap(11, 53, 21, 43, 5.6, o.wrap, 3);
      S(circ(8.5, 55.5, 4.2), o.pommel);
    }
    // a fish swimming left: body, belly, tail, fins, an eye
    function fish(o) {
      const L = o.L || 1, cx = 34, cy = 32, hw = 24 * L, hh = (o.H || 11) * L;
      S(poly([[cx + hw - 3, cy], [cx + hw + 9 * L, cy - 9 * L], [cx + hw + 6 * L, cy], [cx + hw + 9 * L, cy + 9 * L]]), o.fin);   // tail
      S(poly([[cx - 2, cy - hh + 1], [cx + 8, cy - hh - 7 * L], [cx + 12, cy - hh + 2]]), o.fin, { line: 2.4 });   // dorsal fin
      S(ell(cx, cy, hw, hh), o.top);
      g.save(); ell(cx, cy, hw, hh)(); g.clip(); S(ell(cx - 2, cy + hh * .7, hw * .95, hh * .6), o.belly, { line: 0, light: false }); g.restore();
      ell(cx, cy, hw, hh)(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
      if (o.extra) o.extra(cx, cy, hw, hh);
      S(circ(cx - hw + 7, cy - 2, 2.6), '#FFFFFF', { line: 1.6, light: false }); g.fillStyle = INK; g.beginPath(); g.arc(cx - hw + 6.6, cy - 2, 1.3, 0, 7); g.fill();
    }
    // the second lot of foraging's creatures and dishes
    function crab(col, cooked) {
      for (const sd of [-1, 1]) { for (const k of [0, 1, 2]) line([[32 + sd * 12, 38 + k * 4], [32 + sd * 24, 44 + k * 5]], 2.2, INK); S(circ(32 + sd * 20, 22, 6), col, { line: 2 }); line([[32 + sd * 12, 32], [32 + sd * 18, 26]], 3, INK); }
      S(ell(32, 38, 16, 11), col); if (!cooked) for (const sd of [-1, 1]) { line([[32 + sd * 5, 28], [32 + sd * 6, 22]], 1.6, INK); S(circ(32 + sd * 6, 21, 2), '#FFFFFF', { line: 1, light: false }); }
      else for (const x of [26, 38]) line([[x, 32], [x - 2, 44]], 1.6, '#6A2A1A');
    }
    function squid(col, cooked) {
      for (let i = 0; i < 6; i++) { const x = 22 + i * 4; g.beginPath(); g.moveTo(x, 40); g.quadraticCurveTo(x - 4 + i, 50, x + (i % 2 ? 3 : -3), 58); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.2; g.strokeStyle = hex(col); g.stroke(); }
      S(() => { g.beginPath(); g.moveTo(32, 6); g.bezierCurveTo(46, 16, 46, 34, 42, 42); g.lineTo(22, 42); g.bezierCurveTo(18, 34, 18, 16, 32, 6); g.closePath(); }, col);
      if (!cooked) for (const x of [26, 38]) { S(circ(x, 36, 3), '#FFFFFF', { line: 1.2, light: false }); g.fillStyle = INK; g.beginPath(); g.arc(x, 36, 1.4, 0, 7); g.fill(); }
      else for (const y of [18, 26, 34]) line([[24, y], [40, y + 2]], 1.6, '#6A3A1A');
    }
    function puffer(col, cooked) {
      if (!cooked) for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; line([[32 + Math.cos(a) * 18, 32 + Math.sin(a) * 17], [32 + Math.cos(a) * 24, 32 + Math.sin(a) * 23]], 2, INK); }
      S(poly([[48, 32], [58, 24], [58, 40]]), col); S(circ(30, 32, 19), col);
      if (!cooked) { S(circ(20, 28, 3.4), '#FFFFFF', { line: 1.4, light: false }); g.fillStyle = INK; g.beginPath(); g.arc(19.5, 28, 1.6, 0, 7); g.fill(); S(ell(14, 34, 2.4, 2), 0xd9534a, { line: 1, light: false }); for (const [x, y] of [[30, 22], [38, 30], [28, 40]]) S(circ(x, y, 2), 0x8a7a3a, { line: 0, light: false }); }
      else for (const x of [24, 32, 40]) line([[x + 3, 22], [x - 3, 42]], 2, '#5A3218');
    }
    function plate() { S(ell(32, 38, 28, 14), 0xf4efe2, { dark: 0xc8c0b0 }); S(ell(32, 37, 20, 9), 0xe8e0d0, { line: 1.4, light: false }); }
    function pot(col, glow) {
      S(() => { g.beginPath(); g.moveTo(8, 28); g.lineTo(56, 28); g.bezierCurveTo(54, 50, 44, 56, 32, 56); g.bezierCurveTo(20, 56, 10, 50, 8, 28); g.closePath(); }, 0x5e5a56);
      S(ell(32, 28, 24, 6), col, { line: 2.4, light: glow ? '#E8FFFF' : false });
      for (const x of [24, 34, 42]) line([[x, 18], [x - 3, 12], [x + 1, 6]], 2, glow ? '#9FE3F0' : '#B8AFA6');
    }
    function bucket(mat, water) {
      const body = mat === 'iron' ? C.iron : 0xc28a5a, band = mat === 'iron' ? C.ironDk : 0x5e4434;
      g.beginPath(); g.moveTo(14, 24); g.quadraticCurveTo(32, -2, 50, 24); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = hex(band); g.stroke();
      S(poly([[12, 24], [52, 24], [47, 56], [17, 56]]), body);
      for (const x of [22, 32, 42]) line([[x, 25], [x - (x - 32) * .15, 55]], 1.6, mix(hex(body), INK, .35));
      for (const y of [31, 49]) S(poly([[12.6 + (y - 24) * .15, y - 2], [51.4 - (y - 24) * .15, y - 2], [51.2 - (y - 24) * .15, y + 2], [12.8 + (y - 24) * .15, y + 2]]), band, { line: 2, rim: 1, light: false });
      S(ell(32, 24, 20, 5), water === 'sea' ? 0x5e8fa8 : water === 'clean' ? 0x9fd3e6 : mix(hex(body), INK, .45), { line: 2.6, light: water !== 'none' ? '#FFFFFF' : false });
    }
    function torchBundle(tip) {
      for (const [x0, x1] of [[16, 26], [30, 32], [46, 38]]) bar(x0, 60, x1, 24, 5.4, C.handle);
      S(ell(32, 25, 12, 5.5), tip);
      flame(32, 22, 21, 20);
    }
    const D = {
      // ---- materials ----
      wood() {
        S(rrect(6, 26, 48, 18, 6), C.bark);
        line([[18, 31], [40, 30]], 1.6, mix(hex(C.bark), INK, .4)); line([[16, 38], [44, 38]], 1.6, mix(hex(C.bark), INK, .4));
        bar(38, 27, 46, 15, 4.2, C.bark);
        S(ell(10, 35, 6, 9), C.woodEnd); g.lineWidth = 1.6; g.strokeStyle = mix(hex(C.woodEnd), INK, .4); g.beginPath(); g.ellipse(10, 35, 3, 5, 0, 0, 7); g.stroke();
      },
      hardwood() {
        S(rrect(6, 26, 52, 16, 5), 0x6e4a36);
        line([[18, 31], [48, 30]], 1.6, '#3E2A20'); line([[16, 37], [50, 37]], 1.6, '#3E2A20');
        S(ell(10, 34, 5.5, 8), 0xc0703f); g.lineWidth = 1.6; g.strokeStyle = '#7A3E20'; for (const r of [2.5, 5]) { g.beginPath(); g.ellipse(10, 34, r * .7, r, 0, 0, 7); g.stroke(); }
      },
      stone() { S(poly(rock), C.stone); line([[20, 30], [32, 24]], 1.8, INK); line([[36, 40], [46, 36]], 1.8, INK); },
      flint() { S(poly([[8, 40], [20, 18], [44, 14], [52, 30], [42, 50], [16, 52]]), C.flint); S(poly([[44, 14], [56, 16], [58, 28], [52, 30]]), 0xf2f0ea); line([[22, 26], [40, 22]], 1.6, '#2A2730'); },
      clay() { S(() => { g.beginPath(); g.moveTo(8, 40); g.bezierCurveTo(6, 22, 26, 14, 40, 18); g.bezierCurveTo(56, 20, 60, 36, 50, 46); g.bezierCurveTo(40, 54, 14, 54, 8, 40); g.closePath(); }, 0xc9774f); S(ell(30, 26, 8, 3.5, -.15), 0xb0603c, { line: 2, light: false }); },
      copper() { ore(C.stoneDk, C.copper, 0x5fa88a); },
      tin() { S(poly(rock), 0xb9b2a4); for (const [x, y] of [[20, 34], [34, 24], [42, 40], [28, 44]]) S(rrect(x - 3.5, y - 3.5, 7, 7, 1), 0xeef0f2, { line: 2, rim: 1 }); },
      iron() { ore(0x8a5a44, 0x5c6470, C.ironHi); },
      silver() { S(poly(rock), 0x9a958c); line([[14, 40], [26, 28], [40, 30], [52, 20]], 4, '#FFFFFF'); line([[14, 40], [26, 28], [40, 30], [52, 20]], 1.2, '#B9C4D0'); },
      bricks() {
        S(poly([[6, 40], [36, 36], [38, 46], [8, 51]]), 0xc8573a); S(poly([[24, 30], [56, 25], [58, 36], [26, 41]]), 0xd8654a);
        S(poly([[14, 22], [44, 17], [46, 27], [16, 31]]), 0xe0704f);
      },
      seeds() { for (const [x, y, a] of [[18, 40, -.5], [30, 30, .4], [42, 42, 1.1], [24, 50, .2], [46, 26, -.3], [36, 52, .9]]) S(ell(x, y, 5.5, 8, a), 0xe8c86a, { line: 2.4, rim: 1.6 }); },
      flax() {
        for (const [x1, y1] of [[18, 10], [26, 6], [36, 6], [44, 10]]) { line([[31, 58], [x1, y1]], 2.4, INK); line([[31, 58], [x1, y1]], 1.2, '#E8D27A'); S(circ(x1, y1, 4), 0x8fb5e0, { line: 1.8, rim: 1 }); }
        S(rrect(25, 36, 13, 6, 2), C.cord, { line: 2 });
      },
      herbs() {
        for (const [x1, y1] of [[20, 12], [32, 6], [44, 12]]) { line([[32, 58], [x1, y1]], 2.6, '#3E5A2C'); }
        for (const [x, y, a] of [[22, 22, -.6], [42, 22, .6], [26, 34, -.5], [38, 34, .5], [32, 14, 0]]) S(ell(x, y, 4.5, 7.5, a), C.leaf, { line: 2, rim: 1.4 });
        for (const [x, y] of [[20, 10], [45, 11]]) S(circ(x, y, 3.4), '#FFFFFF', { line: 1.8, light: false });
        S(rrect(25, 44, 14, 5, 2), C.cord, { line: 2 });
      },
      giant_leaf() {
        S(() => { g.beginPath(); g.moveTo(8, 58); g.bezierCurveTo(4, 30, 26, 8, 58, 4); g.bezierCurveTo(56, 34, 36, 58, 8, 58); g.closePath(); }, 0x8cc86a);
        line([[8, 58], [54, 8]], 2, '#4F7A3C'); for (const k of [.3, .5, .7]) { const x = 8 + 46 * k, y = 58 - 50 * k; line([[x, y], [x - 8, y - 4]], 1.4, '#4F7A3C'); line([[x, y], [x + 4, y + 8]], 1.4, '#4F7A3C'); }
      },
      pearl() { S(circ(32, 34, 15), 0xF2ECE0, { light: '#FFFFFF', dark: '#C9C0B0' }); S(ell(26, 28, 4, 3, -.6), 0xFFFFFF, { line: 0, light: false }); },
      black_pearl() { S(circ(32, 34, 15), 0x3A3A44, { light: '#9AA3C0', dark: '#1E1E26' }); S(ell(26, 28, 4, 3, -.6), 0xB8C0DC, { line: 0, light: false }); },
      amber() { S(poly([[10, 34], [18, 18], [38, 12], [54, 22], [56, 40], [42, 52], [20, 50]]), 0xf2c43a, { light: '#FFF2B0' }); S(ell(32, 34, 8, 4, -.3), 0xc9962a, { line: 2, light: false }); },
      resin() { S(() => { g.beginPath(); g.moveTo(32, 6); g.bezierCurveTo(40, 22, 52, 32, 50, 44); g.bezierCurveTo(48, 56, 16, 56, 14, 44); g.bezierCurveTo(12, 32, 24, 22, 32, 6); g.closePath(); }, 0xf0a038, { light: '#FFE0A0' }); S(circ(26, 42, 3.5), '#FFF4D8', { line: 0, light: false }); },
      pine_resin() { S(poly([[6, 20], [50, 10], [56, 46], [12, 56]]), 0x8a5a3a); S(() => { g.beginPath(); g.moveTo(16, 30); g.bezierCurveTo(20, 18, 44, 16, 48, 28); g.bezierCurveTo(52, 42, 30, 50, 20, 44); g.bezierCurveTo(12, 40, 14, 34, 16, 30); g.closePath(); }, 0xe8dc6a); line([[20, 44], [46, 22]], 2.4, '#3E6A44'); },
      vine_rope() { for (const [r, y] of [[18, 40], [15, 36], [12, 32]]) { g.beginPath(); g.ellipse(30, y, r, r * .45, 0, 0, 7); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = hex(0x9aab55); g.stroke(); } line([[44, 32], [56, 24]], 7, INK); line([[44, 32], [56, 24]], 4, '#9AAB55'); S(circ(57, 23, 3.5), 0xb8d27a, { line: 2 }); },
      rope() {   // coir rope (S2): the same coil, in coconut-husk brown
        for (const [r, y] of [[18, 40], [15, 36], [12, 32]]) { g.beginPath(); g.ellipse(30, y, r, r * .45, 0, 0, 7); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = hex(0xa47b4f); g.stroke(); } line([[44, 32], [56, 24]], 7, INK); line([[44, 32], [56, 24]], 4, '#A47B4F'); S(circ(57, 23, 3.5), 0xc9a27a, { line: 2 }); },
      ice() { S(poly([[8, 36], [18, 16], [42, 12], [56, 26], [50, 48], [24, 54]]), 0xd8eef4, { light: '#FFFFFF' }); line([[18, 16], [30, 32], [56, 26]], 1.8, '#9ACCDA'); line([[30, 32], [24, 54]], 1.8, '#9ACCDA'); },
      crystal() {
        S(poly([[10, 56], [54, 56], [50, 48], [14, 48]]), C.stoneDk);
        for (const [x, w, h, a] of [[22, 6, 26, -.35], [44, 6, 24, .35], [32, 8, 40, 0]]) { g.save(); g.translate(x, 50); g.rotate(a); S(poly([[-w, 0], [-w, -h + w], [0, -h], [w, -h + w], [w, 0]]), 0xeaf6fa, { light: '#FFFFFF', dark: 0x9fd0e0 }); g.restore(); }
      },
      hare_fur() {   // a soft oval pelt with a fluffy edge
        const fluff = () => { g.beginPath(); const n = 16; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, m = (i - .5) / n * Math.PI * 2; if (!i) g.moveTo(32 + 26, 34); else g.quadraticCurveTo(32 + Math.cos(m) * 31, 34 + Math.sin(m) * 20, 32 + Math.cos(a) * 26, 34 + Math.sin(a) * 16); } g.closePath(); };
        S(fluff, 0xf6f2ea, { dark: 0xd8d0c0 });
        for (const [x, y] of [[20, 30], [34, 38], [42, 28]]) line([[x, y], [x + 6, y - 2]], 1.6, '#C8BEAA');
      },
      // ---- food ----
      berries() {
        line([[32, 30], [36, 18], [34, 8]], 2.8, '#5A3E2C');
        S(ell(44, 12, 10, 5, -.5), C.leaf, { line: 2.4 });
        for (const [x, y] of [[22, 38], [36, 34], [28, 50], [42, 48], [18, 52]]) S(circ(x, y, 8), 0xd8456a, { line: 2.6 });
      },
      coconut() { S(poly([[12, 34], [16, 18], [32, 10], [48, 16], [54, 32], [48, 50], [32, 56], [16, 50]]), 0x7a5238); for (const [x, y] of [[26, 22], [36, 20], [31, 30]]) S(circ(x, y, 2.8), 0x3a2418, { line: 1.4, light: false }); line([[30, 10], [30, 4], [36, 3]], 3, '#5A3E2C'); },
      strange_fruit() { S(() => { g.beginPath(); g.moveTo(32, 12); g.bezierCurveTo(52, 18, 54, 50, 32, 58); g.bezierCurveTo(10, 50, 12, 18, 32, 12); g.closePath(); }, 0xd86ad8); g.save(); g.beginPath(); g.moveTo(16, 28); g.quadraticCurveTo(34, 40, 48, 26); g.moveTo(16, 42); g.quadraticCurveTo(32, 52, 48, 40); g.lineWidth = 2.6; g.strokeStyle = '#FFFFFF'; g.stroke(); g.restore(); S(ell(36, 8, 4.5, 7, .6), 0x5fc8a0, { line: 2 }); },
      // foraging (flag forage)
      mushroom() {
        const one = (x, y, k, cap, spots) => {
          S(() => { g.beginPath(); g.moveTo(x - 5 * k, y + 16 * k); g.quadraticCurveTo(x - 7 * k, y + 4 * k, x - 4 * k, y); g.lineTo(x + 4 * k, y); g.quadraticCurveTo(x + 7 * k, y + 4 * k, x + 5 * k, y + 16 * k); g.closePath(); }, 0xefe3c8, { line: 2.4 });
          S(() => { g.beginPath(); g.moveTo(x - 17 * k, y + 2 * k); g.bezierCurveTo(x - 16 * k, y - 16 * k, x + 16 * k, y - 16 * k, x + 17 * k, y + 2 * k); g.quadraticCurveTo(x, y + 6 * k, x - 17 * k, y + 2 * k); g.closePath(); }, cap, { line: 2.6 });
          if (spots) for (const [dx, dy, r] of [[-7, -5, 2.6], [4, -9, 2.2], [9, -2, 2]]) S(circ(x + dx * k, y + dy * k, r * k), '#FFFFFF', { line: 1.4, light: false });
        };
        one(42, 36, .75, 0x8a5e3e, false); one(24, 30, 1, 0xb8504a, true);
      },
      roast_mushroom() {
        line([[6, 56], [58, 10]], 3, '#5E4434');
        for (const [x, y] of [[22, 42], [34, 31], [46, 20]]) { S(ell(x, y, 10, 7, -.7), 0x6e4128, { light: '#C08050' }); line([[x - 4, y + 2], [x + 3, y - 5]], 1.6, '#3A2214'); }
      },
      mint() {
        for (const [x1, y1] of [[22, 8], [34, 6], [44, 12]]) line([[32, 58], [x1, y1]], 2.6, '#3E5A2C');
        for (const [x, y, a] of [[20, 20, -.7], [44, 20, .7], [24, 34, -.6], [40, 34, .6], [28, 46, -.5], [37, 46, .5]]) S(ell(x, y, 5, 8.5, a), 0x5fa84e, { line: 2, rim: 1.4 });
        for (const [x, y] of [[22, 7], [34, 5], [44, 11]]) S(ell(x, y, 2.6, 4.4), 0xb9a2d8, { line: 1.6, light: false });
      },
      seaweed() {
        for (const [x0, c, col] of [[18, -8, 0x5e5a2e], [32, 6, 0x7a6a34], [44, -4, 0x6a6230]]) {
          S(() => { g.beginPath(); g.moveTo(x0 - 4, 58); g.bezierCurveTo(x0 + c - 6, 40, x0 - c - 4, 24, x0 + c * .5, 6); g.bezierCurveTo(x0 - c + 6, 24, x0 + c + 6, 40, x0 + 4, 58); g.closePath(); }, col, { line: 2.2, rim: 1.4 });
        }
        for (const [x, y] of [[22, 30], [36, 22], [42, 40]]) S(circ(x, y, 2.6), 0x8a7a40, { line: 1.4, light: false });
      },
      forager_stew() {
        S(() => { g.beginPath(); g.moveTo(8, 30); g.lineTo(56, 30); g.bezierCurveTo(54, 50, 44, 56, 32, 56); g.bezierCurveTo(20, 56, 10, 50, 8, 30); g.closePath(); }, 0xa57a55);
        S(ell(32, 30, 24, 6), 0xb06a3a, { line: 2.4, light: false });
        for (const [x, y, c] of [[22, 29, 0x6e4128], [36, 31, 0x6e4128], [30, 28, 0x5e5a2e]]) S(ell(x, y, 4.5, 2.4), c, { line: 1.4, light: false });
        S(ell(43, 28, 3, 1.8), 0x5fa84e, { line: 1.2, light: false });
        for (const x of [24, 34, 42]) line([[x, 20], [x - 3, 14], [x + 1, 8]], 2, '#B8AFA6');
      },
      seaweed_wrap() {
        g.save(); g.translate(32, 32); g.rotate(-.55);
        S(rrect(-24, -10, 48, 20, 9), 0x3e4a2a);
        S(ell(24, 0, 5, 10), 0xd9a462, { line: 2.2 }); S(ell(24, 0, 2.6, 6), 0xf0d0a0, { line: 0, light: false });
        line([[-6, -10], [-6, 10]], 2.2, '#5E6A3A');
        g.restore();
      },
      mint_coconut() {
        S(() => { g.beginPath(); g.moveTo(10, 30); g.lineTo(54, 30); g.bezierCurveTo(54, 48, 44, 58, 32, 58); g.bezierCurveTo(20, 58, 10, 48, 10, 30); g.closePath(); }, 0x7a5238);
        S(ell(32, 30, 22, 6), 0xf6f2ea, { line: 2.4, light: false });
        for (const [x, a] of [[26, -.5], [36, .5]]) S(ell(x, 22, 4, 8, a), 0x5fa84e, { line: 1.8, rim: 1.2 });
        line([[40, 30], [48, 6]], 3, '#C9473F');
      },
      seed_cake() {
        S(() => { g.beginPath(); g.moveTo(8, 36); g.lineTo(8, 46); g.bezierCurveTo(8, 56, 56, 56, 56, 46); g.lineTo(56, 36); g.closePath(); }, 0xc9a060);
        S(ell(32, 36, 24, 10), 0xe0bc78, { line: 2.6 });
        for (const [x, y] of [[22, 34], [32, 38], [40, 32], [30, 30]]) S(circ(x, y, 3.6), 0xd8456a, { line: 1.6 });
        for (const [x, y, a] of [[18, 40, .5], [44, 38, -.4], [36, 42, 1], [26, 41, -.2]]) S(ell(x, y, 1.6, 2.6, a), 0xe8c86a, { line: 1, light: false });
      },
      mush_bait() {
        S(poly([[14, 28], [50, 28], [46, 56], [18, 56]]), 0xa57a55); S(ell(32, 28, 18, 5), 0x6e4a36, { light: false });
        for (const [x, y, c] of [[24, 24, 0xb8504a], [34, 21, 0x8a5e3e], [40, 25, 0xefe3c8], [29, 18, 0xb8504a]]) S(rrect(x - 4, y - 3, 8, 6, 2), c, { line: 1.8, light: false });
      },
      lute() {   // a coconut-shell lute (S9)
        bar(30, 34, 56, 6, 5, 0x8a5b36); S(rrect(50, 2, 10, 9, 2), 0x6b442b, { line: 2 });
        for (const [x, y] of [[52, 4], [57, 7]]) S(circ(x, y, 1.6), 0xc9a24a, { line: 1, light: false });
        S(ell(24, 42, 18, 15, -.6), 0x7a5238, { light: '#B08060' }); S(circ(26, 40, 5), 0x3a2418, { line: 2, light: false });
        for (const d of [-1.5, 0, 1.5]) line([[14 + d, 52 + d], [54 + d, 8 + d]], .9, '#E8D8B0');
      },
      seed_shaker() { S(circ(30, 36, 18), 0x7a5238, { light: '#B08060' }); for (const [x, y] of [[24, 28], [34, 26], [30, 34]]) S(circ(x, y, 2.4), 0x3a2418, { line: 1, light: false }); bar(42, 46, 58, 60, 7, 0x8a5b36); for (const [x, y] of [[10, 14], [50, 14], [8, 46]]) line([[x, y], [x + 4, y + 3]], 2, INK); },
      log_drum() { S(rrect(6, 22, 52, 26, 11), 0x8a5b36); S(ell(10, 35, 5, 12), 0xd2ae7e, { line: 2.2 }); S(rrect(18, 24, 30, 5, 2), 0x3a2418, { line: 1.6, light: false }); bar(34, 6, 52, 18, 3, 0x6b442b); S(circ(33, 5, 3.5), 0xd2ae7e, { line: 1.6 }); },
      village_meal() {   // a bowl of Hob's meal (S5)
        S(() => { g.beginPath(); g.moveTo(8, 30); g.lineTo(56, 30); g.bezierCurveTo(54, 50, 44, 56, 32, 56); g.bezierCurveTo(20, 56, 10, 50, 8, 30); g.closePath(); }, 0xd5c9ad);
        S(ell(32, 30, 24, 6), 0x9a5a2e, { line: 2.4, light: false });
        for (const [x, y, c] of [[22, 29, 0xa86a35], [34, 31, 0xe0bc78], [42, 28, 0x5fa84e]]) S(ell(x, y, 4.5, 2.4), c, { line: 1.4, light: false });
        for (const x of [24, 34, 42]) line([[x, 20], [x - 3, 14], [x + 1, 8]], 2, '#B8AFA6');
      },
      scrap() {   // tide scrap (S4): a bent nail, a hinge, a twist of wire
        bar(10, 48, 40, 18, 4, 0x8a8f96); S(poly([[40, 18], [46, 12], [44, 22]]), 0x8a8f96, { line: 2 });
        S(rrect(28, 34, 22, 12, 2), 0xa8603a, { line: 2.4 }); S(rrect(36, 30, 6, 20, 2), 0x8a4a2a, { line: 2 }); for (const x of [31, 46]) S(circ(x, 40, 1.8), INK, { line: 0, light: false });
        g.beginPath(); for (let a = 0; a < 12.6; a += .3) g.lineTo(18 + a * 2.6, 54 - Math.sin(a * 2) * 3); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke(); g.lineWidth = 1.2; g.strokeStyle = '#C9CED4'; g.stroke();
      },
      // foraging, the second lot (flag forage)
      garlic() {
        S(ell(32, 46, 10, 9), 0xf4efe2); line([[32, 37], [32, 30]], 1.6, INK); for (const dx of [-4, 0, 4]) line([[32 + dx, 54], [32 + dx * 1.4, 58]], 1.6, '#8A7A5A');
        for (const [x1, y1, a] of [[22, 12, -.5], [32, 6, 0], [42, 12, .5]]) { line([[32, 38], [x1, y1 + 8]], 2.4, '#3E5A2C'); S(ell(x1, y1 + 4, 3.6, 9, a), 0x5e9a48, { line: 1.8, rim: 1.2 }); }
      },
      taro() { S(() => { g.beginPath(); g.moveTo(32, 14); g.bezierCurveTo(52, 16, 54, 44, 34, 56); g.bezierCurveTo(14, 52, 10, 20, 32, 14); g.closePath(); }, 0x8a6a7a); for (const y of [26, 36, 46]) line([[18, y], [46, y + 2]], 1.4, '#5E4656'); S(ell(32, 12, 5, 4), 0x6e8e4a, { line: 1.8 }); },
      honey() {
        S(() => { g.beginPath(); g.moveTo(18, 22); g.lineTo(46, 22); g.lineTo(48, 54); g.quadraticCurveTo(32, 60, 16, 54); g.closePath(); }, 0xe8b84a, { light: '#FFE6A0' });
        S(rrect(16, 14, 32, 9, 3), 0xc9a27a, { line: 2.2 }); line([[16, 18], [10, 26]], 2, '#8A6A4A');
        S(() => { g.beginPath(); g.moveTo(22, 22); g.quadraticCurveTo(24, 32, 28, 30); g.quadraticCurveTo(30, 26, 32, 22); g.closePath(); }, 0xd9962a, { line: 0, light: false });
      },
      salt() { S(() => { g.beginPath(); g.moveTo(10, 50); g.quadraticCurveTo(32, 16, 54, 50); g.closePath(); }, 0xf4f2ec, { dark: 0xc8c4ba }); for (const [x, y] of [[24, 40], [34, 34], [40, 44], [30, 46]]) S(rrect(x - 2, y - 2, 4, 4, 1), 0xffffff, { line: 1.2, light: false }); },
      mussels() { for (const [x, y, a] of [[22, 36, -.6], [38, 30, .4], [34, 46, 1.2]]) { S(ell(x, y, 8, 15, a), 0x2a2c3a, { light: '#6A6E8A' }); line([[x - Math.sin(a) * 12, y + Math.cos(a) * 12], [x + Math.sin(a) * 12, y - Math.cos(a) * 12]], 1.4, '#5A5E7A'); } },
      limpets() { for (const [x, y, r] of [[22, 40, 12], [42, 36, 10], [32, 22, 8]]) { S(() => { g.beginPath(); g.moveTo(x - r, y + r * .4); g.quadraticCurveTo(x, y - r * 1.1, x + r, y + r * .4); g.closePath(); }, 0xb8ae9a); for (const k of [-.5, 0, .5]) line([[x + k * r, y + r * .3], [x, y - r * .6]], 1.2, '#8A806A'); } },
      egg() { S(() => { g.beginPath(); g.moveTo(32, 8); g.bezierCurveTo(50, 10, 52, 54, 32, 56); g.bezierCurveTo(12, 54, 14, 10, 32, 8); g.closePath(); }, 0xd8e4e6, { light: '#FFFFFF' }); for (const [x, y] of [[26, 24], [38, 30], [30, 40], [40, 44], [24, 46]]) S(circ(x, y, 2), 0x6e7a6a, { line: 0, light: false }); },
      glowcap() { for (const [x, y, k] of [[24, 54, 1], [42, 56, .75]]) { S(rrect(x - 3 * k, y - 26 * k, 6 * k, 26 * k, 2), 0xbfe8f2, { line: 2 }); S(() => { g.beginPath(); g.moveTo(x - 14 * k, y - 24 * k); g.quadraticCurveTo(x, y - 44 * k, x + 14 * k, y - 24 * k); g.closePath(); }, 0x7fe0f0, { light: '#E8FFFF' }); } },
      shrimp() { S(() => { g.beginPath(); g.moveTo(14, 26); g.bezierCurveTo(20, 8, 52, 10, 52, 32); g.bezierCurveTo(52, 46, 40, 54, 30, 50); g.lineTo(32, 42); g.bezierCurveTo(42, 42, 44, 30, 36, 24); g.bezierCurveTo(28, 20, 22, 26, 20, 30); g.closePath(); }, 0xf09a7a); for (const x of [26, 34, 42]) line([[x, 16], [x + 3, 26]], 1.4, '#B85A4A'); line([[14, 26], [4, 18]], 1.4, INK); line([[14, 26], [6, 30]], 1.4, INK); },
      squid_ink() { S(() => { g.beginPath(); g.moveTo(24, 14); g.lineTo(40, 14); g.lineTo(40, 22); g.bezierCurveTo(54, 28, 54, 56, 32, 56); g.bezierCurveTo(10, 56, 10, 28, 24, 22); g.closePath(); }, 0x2b2a3a, { light: '#5A5A7A' }); S(rrect(23, 8, 18, 8, 2), 0xc9a27a, { line: 2 }); },
      crab_pot() { S(rrect(8, 26, 48, 28, 4), 0xc9a27a, { light: false }); for (const x of [16, 24, 32, 40, 48]) line([[x, 28], [x, 52]], 2, '#8A6A4A'); for (const y of [34, 44]) line([[10, 40 + (y - 40)], [54, 40 + (y - 40)]], 1.6, '#8A6A4A'); rrect(8, 26, 48, 28, 4)(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); line([[32, 26], [44, 8]], 1.6, '#CDB68A'); S(circ(46, 8, 5), 0xd9534a, { line: 2 }); },
      reef_crab() { crab(0xd9653a); },
      squid() { squid(0xe8a8b8); },
      pufferfish() { puffer(0xd8c87a); },
      sea_eel() { S(() => { g.beginPath(); g.moveTo(6, 44); g.bezierCurveTo(16, 20, 30, 50, 42, 30); g.bezierCurveTo(48, 20, 58, 20, 60, 26); g.bezierCurveTo(58, 32, 50, 30, 46, 36); g.bezierCurveTo(34, 58, 18, 34, 10, 50); g.closePath(); }, 0x3e4a4a, { light: '#7A8A8A' }); S(circ(54, 24, 2), '#FFFFFF', { line: 1, light: false }); },
      red_snapper() { fish({ top: 0xd0483a, belly: 0xf2b0a0, fin: 0xb83a30, H: 13, extra: (cx, cy, hw) => { S(ell(cx - hw + 5, cy + 4, 4, 2.4), 0xe8908a, { line: 1.2, light: false }); } }); },   // (the dock's fish, S6)
      sunfish() { S(ell(32, 32, 22, 20), 0xa8b0b8, { light: '#E8ECF0' }); S(poly([[30, 12], [36, 2], [40, 14]]), 0x8a929a, { line: 2 }); S(poly([[30, 52], [36, 62], [40, 50]]), 0x8a929a, { line: 2 }); S(rrect(50, 22, 8, 20, 3), 0x8a929a, { line: 2 }); S(circ(20, 28, 3), '#FFFFFF', { line: 1.4, light: false }); g.fillStyle = INK; g.beginPath(); g.arc(19.5, 28, 1.5, 0, 7); g.fill(); },
      rainbow_trout() { fish({ top: 0x7a8a6a, belly: 0xeee4d0, fin: 0x8a9a7a, extra: (cx, cy, hw) => { line([[cx - hw + 8, cy + 2], [cx + hw - 4, cy + 2]], 3.2, '#E07A8A'); for (const [x, y] of [[-6, -6], [4, -7], [12, -4], [-12, -3]]) S(circ(cx + x, cy + y, 1.3), 0x2b2a2a, { line: 0, light: false }); } }); },
      golden_koi() { fish({ top: 0xf0a030, belly: 0xffe08a, fin: 0xf4c060, H: 12, extra: (cx, cy, hw) => { for (const s2 of [-1, 1]) line([[cx - hw + 2, cy + 3], [cx - hw - 6, cy + 3 + s2 * 6]], 1.6, '#A06A20'); S(ell(cx + 2, cy - 4, 6, 4), 0xffffff, { line: 0, light: false }); } }); },
      // cooked
      roast_taro() { S(() => { g.beginPath(); g.moveTo(32, 14); g.bezierCurveTo(52, 16, 54, 44, 34, 56); g.bezierCurveTo(14, 52, 10, 20, 32, 14); g.closePath(); }, 0x6a4a3a); S(ell(30, 34, 10, 14, .2), 0xf0e6d6, { line: 2, light: false }); },
      steamed_shellfish() { S(ell(32, 44, 26, 10), 0xa57a55); for (const [x, y, a] of [[22, 36, -.6], [36, 32, .4], [44, 40, 1.2]]) { S(ell(x, y, 6, 11, a), 0x2a2c3a, { light: '#6A6E8A' }); S(ell(x + 1, y, 3, 7, a), 0xe8a060, { line: 0, light: false }); } for (const x of [24, 36]) line([[x, 22], [x - 3, 14], [x + 1, 6]], 2, '#B8AFA6'); },
      baked_egg() { S(() => { g.beginPath(); g.moveTo(32, 8); g.bezierCurveTo(50, 10, 52, 54, 32, 56); g.bezierCurveTo(12, 54, 14, 10, 32, 8); g.closePath(); }, 0xc9a070); for (const [x, y] of [[24, 30], [40, 40]]) S(ell(x, y, 5, 3, .4), 0x3a2a1a, { line: 0, light: false }); },
      grilled_crab() { crab(0xb8402a, true); },
      grilled_squid() { line([[4, 52], [60, 12]], 3, '#5E4434'); squid(0xc9805a, true); },
      cooked_puffer() { line([[4, 44], [60, 24]], 3, '#5E4434'); puffer(0xb8905a, true); },
      grilled_eel() { line([[4, 44], [60, 24]], 3, '#5E4434'); S(() => { g.beginPath(); g.moveTo(8, 40); g.bezierCurveTo(20, 26, 44, 38, 56, 24); g.lineTo(58, 30); g.bezierCurveTo(44, 46, 20, 34, 10, 46); g.closePath(); }, 0x6a4028); for (const x of [18, 30, 42]) line([[x, 30], [x - 3, 40]], 2, '#3A2214'); },
      grilled_shrimp() { line([[4, 52], [60, 12]], 3, '#5E4434'); for (const [x, y] of [[20, 42], [34, 32], [48, 22]]) { S(() => { g.beginPath(); g.arc(x, y, 8, .4, 5.2); g.lineTo(x + 3, y); g.closePath(); }, 0xf08a5a); } },
      // dishes
      fish_taro() { plate(); S(ell(40, 38, 12, 9), 0x6a4a3a); S(ell(39, 38, 6, 5), 0xf0e6d6, { line: 0, light: false }); S(ell(24, 34, 14, 6, -.2), 0xa86a35); },
      salted_fish() { plate(); S(ell(32, 34, 20, 8, -.15), 0xa86a35); for (const [x, y] of [[24, 30], [30, 34], [36, 30], [42, 34], [28, 38]]) S(rrect(x - 1.5, y - 1.5, 3, 3, 1), 0xffffff, { line: .8, light: false }); },
      garlic_fish() { plate(); S(ell(30, 34, 18, 8, -.15), 0x8a5228); for (const [x, y] of [[44, 30], [46, 38]]) S(ell(x, y, 4, 5), 0xf4efe2, { line: 1.4 }); for (const [x, y] of [[22, 30], [32, 36]]) S(ell(x, y, 2.4, 1.4), 0x5e9a48, { line: 0, light: false }); },
      shell_skewer() { line([[6, 54], [58, 10]], 3, '#C9A27A'); for (const [x, y, c] of [[18, 44, 0xe8a060], [30, 34, 0xb8ae9a], [42, 24, 0xe8a060]]) S(ell(x, y, 7, 6), c); },
      honey_cake() { S(() => { g.beginPath(); g.moveTo(8, 36); g.lineTo(8, 46); g.bezierCurveTo(8, 56, 56, 56, 56, 46); g.lineTo(56, 36); g.closePath(); }, 0xc9a060); S(ell(32, 36, 24, 10), 0xe8b84a, { light: '#FFE6A0' }); for (const [x, y] of [[22, 34], [40, 38]]) S(circ(x, y, 3.4), 0xd8456a, { line: 1.4 }); S(() => { g.beginPath(); g.moveTo(14, 38); g.quadraticCurveTo(15, 46, 18, 44); g.quadraticCurveTo(19, 40, 20, 39); g.closePath(); }, 0xd9962a, { line: 0, light: false }); },
      taro_chips() { for (const [x, y, a] of [[22, 40, -.4], [36, 32, .3], [42, 46, .9], [26, 26, 1.4]]) { S(ell(x, y, 11, 8, a), 0xf0d8a0); line([[x - 4, y], [x + 4, y + 1]], 1.2, '#C9A060'); } },
      seafood_stew() { pot(0xc0603a); for (const [x, y, c] of [[22, 30, 0xd9653a], [34, 31, 0x2a2c3a], [42, 29, 0x5e5a2e], [28, 28, 0xf4efe2]]) S(ell(x, y, 4, 2.4), c, { line: 1.2, light: false }); },
      sushi_roll() { for (const [x, y] of [[20, 38], [44, 38], [32, 24]]) { S(circ(x, y, 12), 0x2e3a26); S(circ(x, y, 9), 0xf4f0e8, { line: 1.4, light: false }); S(circ(x, y, 4), 0xe8907a, { line: 1.2, light: false }); } },
      ink_rice() { plate(); S(ell(32, 36, 20, 7), 0x2b2a3a, { light: '#5A5A7A' }); S(ell(30, 30, 12, 5, -.2), 0xc9805a); for (const x of [22, 28, 34]) line([[x, 32], [x - 2, 40]], 1.4, '#E8A8B8'); },
      puffer_sashimi() { plate(); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; S(ell(32 + Math.cos(a) * 12, 34 + Math.sin(a) * 6, 6, 3, a), 0xf4ece4, { line: 1.2, light: false }); } S(circ(32, 34, 3), 0xd9534a, { line: 1, light: false }); },
      honey_tea() { S(() => { g.beginPath(); g.moveTo(14, 22); g.lineTo(46, 22); g.lineTo(42, 54); g.lineTo(18, 54); g.closePath(); }, 0xd9c09a); S(ell(30, 22, 16, 4), 0xc99a4a, { line: 2, light: false }); g.beginPath(); g.arc(48, 36, 7, -1.4, 1.4); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); S(ell(30, 21, 4, 2, .5), 0x5fa84e, { line: 1, light: false }); for (const x of [24, 34]) line([[x, 14], [x - 3, 8], [x + 1, 2]], 2, '#B8AFA6'); },
      breakfast() { plate(); S(ell(24, 34, 9, 7), 0xffffff); S(circ(24, 34, 3.6), 0xf2b03a, { line: 1.2, light: false }); S(ell(42, 32, 10, 5, -.3), 0xa86a35); S(ell(38, 40, 6, 4), 0x6a4a3a, { line: 1.6 }); },
      glow_broth() { pot(0x7fe0f0, true); for (const [x, y] of [[24, 29], [38, 30]]) S(ell(x, y, 4, 2), 0xbfe8f2, { line: 1, light: false }); },
      cooked_fish() { line([[4, 44], [60, 24]], 3, '#5E4434'); fish({ top: 0xa86a35, belly: 0xd9a462, fin: 0x8a5228, H: 10, extra: (cx, cy) => { for (const dx of [-8, 2, 12]) line([[cx + dx + 3, cy - 8], [cx + dx - 3, cy + 8]], 2.4, '#5A3218'); } }); },
      catfish() { fish({ top: 0x6e6450, belly: 0xc9bc98, fin: 0x5a5040, extra: (cx, cy, hw) => { for (const d of [-1, 1]) line([[cx - hw + 3, cy + 2], [cx - hw - 4, cy + 2 + d * 7]], 1.6, INK); } }); },
      glass_carp() { fish({ top: 0xe2eff2, belly: 0xf4fbfc, fin: 0xcfe2e8, H: 13, extra: (cx, cy, hw) => { line([[cx - hw + 10, cy], [cx + hw - 6, cy]], 1.4, '#8FB2BC'); for (let x = cx - 12; x < cx + 16; x += 6) line([[x, cy - 7], [x, cy + 7]], 1.2, '#8FB2BC'); } }); },
      silverfin() { fish({ top: 0x8e9aa8, belly: 0xeef2f6, fin: 0xc9d6e2 }); },
      pool_minnow() { fish({ L: .65, top: 0x8a9a6a, belly: 0xdedac0, fin: 0x7a8a5a }); },
      lantern_fish() { fish({ top: 0x2e3446, belly: 0x4a5268, fin: 0x3a4256, H: 12, extra: (cx, cy, hw, hh) => { line([[cx - 8, cy - hh + 1], [cx - 18, cy - hh - 10], [cx - 26, cy - hh - 4]], 1.8, INK); S(circ(cx - 26, cy - hh - 3, 4), 0xf7d36b, { line: 2, light: '#FFFFFF' }); for (const x of [-6, 2, 10]) S(circ(cx + x, cy + 3, 1.6), 0x9fd3e6, { line: 0, light: false }); } }); },
      ice_char() { fish({ top: 0x5e7a86, belly: 0xe9967a, fin: 0xd9826a, extra: (cx, cy) => { for (const x of [-6, 4, 14]) S(circ(cx + x, cy - 4, 1.6), 0xf2f6f8, { line: 0, light: false }); } }); },
      bait() { S(poly([[14, 28], [50, 28], [46, 56], [18, 56]]), 0xd9804a); S(ell(32, 28, 18, 5), 0x8a4a2a, { light: false }); for (const [x, d] of [[26, -1], [34, 1], [40, -1]]) { g.beginPath(); g.moveTo(x, 28); g.bezierCurveTo(x + d * 8, 20, x - d * 6, 14, x + d * 2, 6); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3.4; g.strokeStyle = '#F0A0A8'; g.stroke(); } },
      // ---- light ----
      torch() {
        bar(10, 58, 34, 28, 6.4, C.handle);
        wrap(28, 35, 34, 28, 7, C.cord, 2);
        S(ell(35, 27, 7, 5, -.75), 0x6b4a36, { line: 2.6 });
        flame(38, 25, 28, 17);
      },
      resin_torch() { torchBundle(0xc98a3a); },
      pine_torch() { torchBundle(0x4f6b45); },
      oil() {
        S(() => { g.beginPath(); g.moveTo(26, 18); g.lineTo(38, 18); g.lineTo(38, 24); g.bezierCurveTo(56, 28, 56, 56, 32, 58); g.bezierCurveTo(8, 56, 8, 28, 26, 24); g.closePath(); }, 0xe8894a);
        S(rrect(23, 22, 18, 5, 2.5), 0xf2c43a, { line: 2.4 });
        S(rrect(26, 6, 12, 13, 2), 0xd8c08a, { line: 2.4 });
        S(ell(24, 42, 3, 7, .3), '#FFE6C8', { line: 0, light: false });
      },
      crystal_lamp() {
        line([[32, 10], [32, 4]], 2.6, INK); S(circ(32, 6, 4.5), C.silver, { line: 2.4, light: false }); g.beginPath(); g.arc(32, 6, 1.6, 0, 7); g.fillStyle = '#F1E6CC'; g.fill();
        S(poly([[18, 16], [46, 16], [42, 12], [22, 12]]), C.silver);
        S(rrect(20, 16, 24, 32, 3), 0xbfe6f2, { light: '#FFFFFF' });
        S(poly([[32, 20], [37, 32], [32, 44], [27, 32]]), 0x5fa8d8, { line: 2, light: '#E8F8FF' });
        for (const x of [20, 32, 44]) line([[x, 16], [x, 48]], 2.4, INK);
        S(rrect(16, 48, 32, 7, 2), C.silver);
      },
      // ---- tools ----
      shovel() {
        bar(14, 50, 40, 24, 4.6, C.handle);
        g.save(); g.translate(13, 51); g.rotate(-Math.PI / 4); S(rrect(-8, -2.4, 16, 4.8, 2), C.handle, { line: 2.4, rim: 1 }); g.restore();   // the T grip
        g.save(); g.translate(40, 24); g.rotate(-Math.PI * .75);   // the spade, on the end of the handle
        S(() => { g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0); g.lineTo(9, 14); g.quadraticCurveTo(9, 24, 0, 27); g.quadraticCurveTo(-9, 24, -9, 14); g.closePath(); }, C.stoneDk, { light: 0xd8d2c8 });
        g.restore();
        wrap(36, 28, 40, 24, 5.6, C.cord, 1);
      },
      pickaxe() {
        bar(10, 58, 40, 20, 5.6, C.handle); wrap(34, 28, 40, 21, 6.4, C.cord, 2);
        S(() => { g.beginPath(); g.moveTo(10, 16); g.quadraticCurveTo(30, 2, 60, 20); g.quadraticCurveTo(44, 14, 36, 22); g.lineTo(32, 18); g.quadraticCurveTo(22, 14, 10, 16); g.closePath(); }, C.stone);
      },
      bronze_pick() {   // (the Stairs, C3)
        bar(10, 58, 40, 20, 5.6, C.handle); wrap(34, 28, 40, 21, 6.4, C.cord, 2);
        S(() => { g.beginPath(); g.moveTo(9, 15); g.quadraticCurveTo(30, 1, 61, 19); g.quadraticCurveTo(44, 14, 36, 22); g.lineTo(32, 18); g.quadraticCurveTo(22, 13, 9, 15); g.closePath(); }, C.bronze, { light: C.bronzeHi });
      },
      bronze_axe() {
        bar(12, 58, 40, 14, 5.6, C.handleDk); wrap(34, 24, 40, 15, 6.4, C.leather, 2);
        S(() => { g.beginPath(); g.moveTo(32, 9); g.quadraticCurveTo(50, 0, 60, 11); g.quadraticCurveTo(64, 31, 51, 38); g.lineTo(40, 22); g.closePath(); }, C.bronze, { light: C.bronzeHi });
      },
      ironpick() {
        bar(10, 58, 40, 20, 5.6, C.handleDk); wrap(14, 54, 24, 41, 6.4, C.cord, 3);
        S(() => { g.beginPath(); g.moveTo(8, 14); g.quadraticCurveTo(30, 0, 62, 18); g.quadraticCurveTo(44, 14, 36, 22); g.lineTo(32, 18); g.quadraticCurveTo(22, 12, 8, 14); g.closePath(); }, C.iron, { light: C.ironHi });
      },
      axe() {
        bar(12, 58, 40, 14, 5.6, C.handle); wrap(34, 24, 40, 15, 6.4, C.cord, 2);
        S(() => { g.beginPath(); g.moveTo(32, 10); g.quadraticCurveTo(48, 2, 58, 12); g.quadraticCurveTo(62, 30, 50, 36); g.lineTo(40, 22); g.closePath(); }, C.copper, { light: C.copperHi });
      },
      rod() {
        bar(6, 58, 52, 8, 3.6, C.handle); wrap(8, 56, 16, 47, 4.6, C.cord, 3);
        S(circ(20, 46, 4.6), C.ironDk, { line: 2.4 });
        g.beginPath(); g.moveTo(52, 8); g.quadraticCurveTo(60, 30, 50, 48); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke();
        S(circ(50, 50, 3.6), 0xd9534f, { line: 2 });
      },
      // ---- weapons ----
      sword_wood() { sword({ col: 0xb98a62, edge: 0xd5aa80, guard: 0x8f6a4a, grip: C.handle, wrap: C.cord, pommel: 0x8f6a4a }); },
      sword_bronze() { sword({ col: C.bronze, edge: C.bronzeHi, guard: C.bronzeHi, grip: C.leather, wrap: C.handleDk, pommel: C.bronze }); },
      sword_iron() { sword({ col: C.iron, edge: C.ironHi, fuller: C.ironDk, guard: C.ironDk, grip: C.leather, wrap: 0x4e3628, pommel: C.ironDk }); },
      sword_silver() { sword({ col: C.silver, edge: '#FFFFFF', fuller: 0xb9c4d0, guard: C.silver, grip: 0x3c4a6e, wrap: 0x2d3858, pommel: C.gem }); },
      sword_obsidian() { sword({ col: 0x2e2b3a, edge: 0x6a5a8a, serrated: true, shards: 0x8a5ac8, guard: 0x4a4458, grip: C.leather, wrap: C.cord, pommel: 0x8a5ac8, w: 4.8 }); },
      spear() {
        bar(4, 60, 46, 16, 3.6, C.handle);
        wrap(40, 23, 46, 16, 5, C.cloth, 2);
        S(poly([[44, 18], [50, 8], [60, 4], [56, 14], [48, 20]]), C.flint, { light: 0x8a8494 });
      },
      club() {
        S(() => { g.beginPath(); g.moveTo(8, 52); g.lineTo(14, 58); g.lineTo(52, 26); g.quadraticCurveTo(62, 14, 54, 6); g.quadraticCurveTo(44, 2, 36, 14); g.closePath(); }, 0xa0704a);
        for (const [x, y] of [[44, 22], [38, 16], [48, 12]]) S(circ(x, y, 2.4), 0x7a5236, { line: 1.6, light: false });
        wrap(9, 53, 19, 45, 8, C.handleDk, 3);
      },
      sling() {
        S(circ(32, 8, 4.5), C.cord, { line: 2.4, light: false }); g.beginPath(); g.arc(32, 8, 1.8, 0, 7); g.fillStyle = '#F1E6CC'; g.fill();
        line([[30, 12], [16, 44]], 3.6, INK); line([[30, 12], [16, 44]], 1.8, hex(C.cord)); line([[34, 12], [48, 44]], 3.6, INK); line([[34, 12], [48, 44]], 1.8, hex(C.cord));
        S(() => { g.beginPath(); g.moveTo(14, 42); g.quadraticCurveTo(32, 64, 50, 42); g.quadraticCurveTo(32, 50, 14, 42); g.closePath(); }, C.leather);
        S(circ(32, 44, 5), C.stone, { line: 2.2 });
      },
      bow() {
        line([[14, 10], [54, 50]], 1.8, '#E8DCC0'); line([[14, 10], [54, 50]], .9, INK);
        S(() => { g.beginPath(); g.moveTo(12, 8); g.quadraticCurveTo(62, 2, 56, 52); g.lineTo(52, 50); g.quadraticCurveTo(56, 10, 14, 13); g.closePath(); }, 0x8a5e3e);
        S(rrect(46, 22, 8, 12, 2.5), C.leather, { line: 2.2 });
      },
      arrow() {
        bar(8, 56, 50, 14, 3, 0xd8b884);
        S(poly([[48, 16], [52, 6], [60, 4], [58, 12]]), C.ironDk, { line: 2.4 });
        for (const d of [-1, 1]) S(poly([[8, 56], [14 + d * 5, 52 - d * 3], [20, 44], [14, 50]]), C.cloth, { line: 2 });
      },
      // ---- gear and travel ----
      fur_cloak() {
        S(() => { g.beginPath(); g.moveTo(8, 30); g.lineTo(54, 26); g.quadraticCurveTo(60, 40, 54, 52); g.lineTo(10, 56); g.quadraticCurveTo(4, 44, 8, 30); g.closePath(); }, 0xd08a5a);
        line([[10, 42], [56, 39]], 1.8, '#8A4E2A');
        S(() => { g.beginPath(); g.moveTo(6, 32); for (let i = 0; i <= 9; i++) g.lineTo(6 + i * 5.4, i % 2 ? 18 : 22); g.lineTo(56, 28); for (let i = 9; i >= 0; i--) g.lineTo(6 + i * 5.4, i % 2 ? 34 : 30); g.closePath(); }, 0xf6f2ea, { dark: 0xd8d0c0 });
      },
      raft() {
        for (let i = 0; i < 4; i++) { const y = 18 + i * 9; S(rrect(8, y, 46, 9, 4.5), i % 2 ? 0x9a6b4c : 0xa8774f); S(ell(54, y + 4.5, 3.6, 4.5), C.woodEnd, { line: 2, light: false }); }
        for (const x of [20, 40]) { line([[x, 15], [x + 2, 56]], 5.2, INK); line([[x, 15], [x + 2, 56]], 3, hex(0xe8d6a0)); }
      },
      zipline() {
        for (const [r, y] of [[16, 42], [13, 38]]) { g.beginPath(); g.ellipse(30, y, r, r * .55, 0, 0, 7); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3.4; g.strokeStyle = hex(0xe8d6a0); g.stroke(); }
        S(rrect(38, 8, 8, 18, 3), C.ironDk, { line: 2.4 });
        S(circ(42, 10, 5), C.iron, { line: 2.4 }); g.beginPath(); g.arc(42, 10, 2, 0, 7); g.fillStyle = '#F1E6CC'; g.fill();
        S(circ(42, 30, 6), C.handleDk, { line: 2.4 });
      },
      // ---- things that aren't carried (the recipe book shows them) ----
      campfire() {
        for (const [x, y] of [[12, 52], [24, 56], [40, 56], [52, 52]]) S(ell(x, y, 7.5, 5), C.stone, { line: 2.4 });
        bar(14, 50, 48, 36, 6, C.bark); bar(50, 50, 16, 36, 6, 0xa8774f);
        flame(32, 42, 38, 26);
      },
      hearth() {
        S(() => { g.beginPath(); g.moveTo(8, 58); g.lineTo(10, 26); g.quadraticCurveTo(32, 6, 54, 26); g.lineTo(56, 58); g.closePath(); }, 0xb8704f);
        line([[12, 36], [22, 35]], 1.8, '#7A3E20'); line([[42, 35], [52, 36]], 1.8, '#7A3E20'); line([[14, 48], [20, 48]], 1.8, '#7A3E20');
        S(() => { g.beginPath(); g.moveTo(21, 58); g.lineTo(21, 40); g.quadraticCurveTo(32, 28, 43, 40); g.lineTo(43, 58); g.closePath(); }, 0x3a2a24, { light: false });
        S(() => { g.beginPath(); g.moveTo(25, 58); g.quadraticCurveTo(25, 46, 32, 38); g.quadraticCurveTo(39, 47, 39, 58); g.closePath(); }, 0xf2a541, { line: 2.4, light: 0xffe08a });
      },
    };
    return {
      has: key => !!D[key] || key.startsWith('bucket:'),
      draw(ctx, key) {
        g = ctx; g.lineJoin = g.lineCap = 'round';
        g.translate(32, 32); g.scale(.86, .86); g.translate(-32, -32);   // (a margin all round)
        if (key.startsWith('bucket:')) { const [, mat, water] = key.split(':'); bucket(mat, water); }
        else D[key]();
        g = null;
      },
    };
  })();
