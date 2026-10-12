  // ================= The chess table (flag settlement) =================
  // server/systems/chess.js referees; server/shared/chess.js (window.Chess) is the rules, here only to
  // show where a piece can go. The game comes in `chess` messages (and the welcome) to everyone near
  // the table, and its pieces stand on the table (399-settlement.js's model hands over UI.chessTable).
  // - E beside a stool sits you on it and opens the board (panel 'chess'); with both stools taken a
  //   game begins. Click a piece of yours, then where it goes (a pawn on the far rank asks what it
  //   becomes). On your own, "Ask a villager" brings one over to play you.
  // - Esc (or walking off) gets you up, which ends the game.
  const chessOn = () => WG.feature('settlement');
  const C3 = () => RULES.SETTLEMENT.CHESS, CSITE = WG.SETTLEMENT.chess;
  const chess = { view: null, open: false, sel: -1, promo: null };
  // the solid chess symbols for both sides (white ones coloured cream with a dark edge, so they read
  // as filled pieces, not outlines), each forced to plain text: some phones draw the pawn as an emoji
  const SOLID = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }, TEXT = '\uFE0E';
  const GLYPH = new Proxy({}, { get: (_, c) => (SOLID[String(c).toLowerCase()] || '') + TEXT });
  const sqName = i => 'abcdefgh'[i % 8] + (Math.floor(i / 8) + 1);
  const chessBuilt = () => UI.villageProjects ? UI.villageProjects().some(p => p.id === 'chess' && p.built) : false;
  const mySeat = () => (chess.view && me ? chess.view.seats.findIndex(s => s && s.p === me.id) : -1);

  // ---- the pieces on the table ----
  const pieceM = { w: softShared(0xefe0c0), b: softShared(0x3a2a20) };
  const pieceGeo = {};
  // (flag naturalcraft) the pieces carved from what the island gives: white from bleached bone, black
  // from dark river stone; whittled, faceted bodies on pebble feet; the rook a stack of pebbles, the
  // knight a driftwood horse's head, the bishop a pine cone's tip, the queen a crown of shell points,
  // the king a cross of twigs bound with a thread of vine
  const natM = { w: softShared(0xece2c9), b: softShared(0x3b3633) }, natD = { w: softShared(0xcfc2a2), b: softShared(0x24201e) }, natVine = softShared(0x5b6a3a);
  function pieceNatural(c) {
    const t = c.toLowerCase(), side = c === t ? 'b' : 'w', m = natM[side], d = natD[side], g = new THREE.Group();
    const part = (geo, y, mat = m, sx = 1, sy = 1, sz = 1) => { const mesh = new THREE.Mesh(pieceGeo['n_' + geo] || (pieceGeo['n_' + geo] = NAT_GEO[geo]()), mat); mesh.position.y = y; mesh.scale.set(sx, sy, sz); g.add(mesh); return mesh; };
    part('pebble', .009, d);
    const h = { p: .045, r: .05, n: .055, b: .07, q: .08, k: .09 }[t];
    part('body', .016 + h / 2, m, 1, h / .06, 1);
    part('band', .016 + h * .55, d);
    const tp = .016 + h;
    if (t === 'p') part('ball', tp + .012);
    if (t === 'r') { part('stone1', tp + .006, d); part('stone2', tp + .019); part('stone3', tp + .03, d); }
    if (t === 'n') { const hd = part('head', tp + .014); hd.rotation.z = -.55; hd.position.x = .009; const mu = part('muzzle', tp + .006); mu.position.x = .024; mu.rotation.z = -.9; part('mane', tp + .02, d).position.x = -.006; g.rotation.y = side === 'w' ? 0 : Math.PI; }
    if (t === 'b') { part('cone', tp + .02); for (let i = 0; i < 3; i++) part('scale', tp + .01 + i * .009, d); }
    if (t === 'q') { part('band', tp + .004, d, 1.2, 1, 1.2); for (let i = 0; i < 7; i++) { const s = part('point', tp + .014); s.position.x = Math.cos(i / 7 * Math.PI * 2) * .015; s.position.z = Math.sin(i / 7 * Math.PI * 2) * .015; } part('ball', tp + .016, d, .6, .6, .6); }
    if (t === 'k') { part('band', tp + .004, d, 1.2, 1, 1.2); part('twigV', tp + .028, d); part('twigH', tp + .034, d); part('knot', tp + .034, natVine); }
    return g;
  }
  const NAT_GEO = {
    pebble: () => { const q = new THREE.SphereGeometry(.03, 9, 5); q.scale(1, .32, 1); return q; },
    body: () => new THREE.CylinderGeometry(.012, .02, .06, 7),   // (seven facets: whittled)
    band: () => new THREE.TorusGeometry(.016, .003, 4, 12).rotateX(Math.PI / 2),
    ball: () => new THREE.IcosahedronGeometry(.015, 1),
    stone1: () => { const q = new THREE.SphereGeometry(.019, 8, 5); q.scale(1, .5, 1); return q; },
    stone2: () => { const q = new THREE.SphereGeometry(.016, 8, 5); q.scale(1, .55, 1); return q; },
    stone3: () => { const q = new THREE.SphereGeometry(.012, 8, 5); q.scale(1, .6, 1); return q; },
    head: () => new THREE.CylinderGeometry(.009, .014, .036, 6),
    muzzle: () => new THREE.CylinderGeometry(.006, .009, .02, 6),
    mane: () => new THREE.BoxGeometry(.006, .03, .012),
    cone: () => new THREE.ConeGeometry(.012, .036, 7),
    scale: () => new THREE.TorusGeometry(.011, .0025, 3, 8).rotateX(Math.PI / 2),
    point: () => new THREE.ConeGeometry(.004, .016, 4),
    twigV: () => new THREE.CylinderGeometry(.0035, .004, .03, 5),
    twigH: () => new THREE.CylinderGeometry(.0035, .0035, .02, 5).rotateZ(Math.PI / 2),
    knot: () => new THREE.TorusGeometry(.005, .0018, 3, 8),
  };
  function pieceModel(c) {
    if (WG.feature('naturalcraft')) return pieceNatural(c);
    const t = c.toLowerCase(), side = c === t ? 'b' : 'w', m = pieceM[side], g = new THREE.Group();
    const part = (geo, y, sx = 1, sy = 1, sz = 1) => { const k = geo; const mesh = new THREE.Mesh(pieceGeo[k] || (pieceGeo[k] = PIECE_GEO[k]()), m); mesh.position.y = y; mesh.scale.set(sx, sy, sz); g.add(mesh); return mesh; };
    part('foot', .008);
    const h = { p: .05, r: .06, n: .06, b: .075, q: .085, k: .095 }[t];
    part('body', .016 + h / 2, 1, h / .06, 1);
    if (t === 'p') part('ball', .016 + h + .012);
    if (t === 'r') { part('cap', .016 + h + .008); for (let i = 0; i < 4; i++) { const b = part('merlon', .016 + h + .02); b.position.x = Math.cos(i * Math.PI / 2) * .014; b.position.z = Math.sin(i * Math.PI / 2) * .014; } }
    if (t === 'n') { const hd = part('head', .016 + h + .012); hd.rotation.z = -.5; hd.position.x = .008; part('ear', .016 + h + .03).position.x = -.004; g.rotation.y = side === 'w' ? 0 : Math.PI; }
    if (t === 'b') { part('mitre', .016 + h + .018, 1, 1.5, 1); part('nub', .016 + h + .04); }
    if (t === 'q') { part('cap', .016 + h + .006, 1.15, 1, 1.15); part('ball', .016 + h + .022, .8, .8, .8); for (let i = 0; i < 6; i++) { const b = part('nub', .016 + h + .012); b.position.x = Math.cos(i) * .017; b.position.z = Math.sin(i) * .017; } }
    if (t === 'k') { part('cap', .016 + h + .006, 1.15, 1, 1.15); part('crossV', .016 + h + .03); part('crossH', .016 + h + .032); }
    return g;
  }
  const PIECE_GEO = {
    foot: () => new THREE.CylinderGeometry(.026, .03, .016, 12),
    body: () => new THREE.CylinderGeometry(.012, .021, .06, 10),
    ball: () => new THREE.SphereGeometry(.015, 10, 8),
    cap: () => new THREE.CylinderGeometry(.02, .016, .014, 10),
    merlon: () => new THREE.BoxGeometry(.008, .012, .008),
    head: () => new THREE.BoxGeometry(.016, .034, .03),
    ear: () => new THREE.ConeGeometry(.006, .014, 4),
    mitre: () => new THREE.SphereGeometry(.013, 10, 8),
    nub: () => new THREE.SphereGeometry(.005, 6, 4),
    crossV: () => new THREE.BoxGeometry(.006, .026, .006),
    crossH: () => new THREE.BoxGeometry(.018, .006, .006),
  };
  let chessDrawn = '';
  UI.chessRedraw = () => {
    const T = UI.chessTable; if (!T || !T.pieces.parent) return;
    const b = chess.view ? chess.view.b : window.Chess ? Chess.START : '';
    if (chessDrawn === b && T.pieces.children.length) return;
    chessDrawn = b;
    while (T.pieces.children.length) T.pieces.remove(T.pieces.children[0]);
    for (let i = 0; i < 64; i++) {
      if (b[i] === '.' || !b[i]) continue;
      const m = pieceModel(b[i]), r = Math.floor(i / 8), c = i % 8;
      m.position.set((r - 3.5) * T.S, 0, (c - 3.5) * T.S);
      T.pieces.add(m);
    }
    shadows(T.pieces);
  };

  // ---- the board panel ----
  const chessEl = document.createElement('div');
  chessEl.className = 'panel gone'; chessEl.id = 'chessPanel';
  chessEl.setAttribute('role', 'dialog'); chessEl.setAttribute('aria-label', 'Chess');
  const chessCss = document.createElement('style');
  chessCss.textContent = `#chessPanel.panel{background:none;place-items:center end;padding:0 max(18px,4vw) 0 0;pointer-events:none}
#chessPanel .cwrap{pointer-events:auto;background:#F4ECD8;border:3px solid #2B211F;border-radius:14px;padding:10px;box-shadow:0 6px 0 rgba(43,33,31,.35);display:flex;flex-direction:column;gap:8px;width:min(440px,92vw)}
#chessPanel .cwho{display:flex;justify-content:space-between;align-items:center;font:700 13px sans-serif;color:#2B211F;gap:8px}
#chessPanel .cwho span{display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#chessPanel .cwho i{font-style:normal;font-size:18px;line-height:1}
#chessPanel .cwho .turn{background:#F2C14E;border-radius:8px;padding:1px 6px}
#chessPanel .cboard{display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);border:3px solid #3b2a1e;border-radius:6px;overflow:hidden;aspect-ratio:1;user-select:none;touch-action:none}
#chessPanel .cboard div{position:relative;display:flex;align-items:center;justify-content:center;font-size:min(38px,8.5vw);line-height:1;cursor:pointer;background:#E6D3A8}
#chessPanel .cboard div.d{background:#9a6b45}
#chessPanel .cboard div.last{box-shadow:inset 0 0 0 100px rgba(242,193,78,.45)}
#chessPanel .cboard div.sel{box-shadow:inset 0 0 0 100px rgba(95,168,78,.55)}
#chessPanel .cboard div.chk{box-shadow:inset 0 0 0 100px rgba(217,83,74,.6)}
#chessPanel .cboard div.to::after{content:'';position:absolute;width:28%;height:28%;border-radius:50%;background:rgba(43,33,31,.35)}
#chessPanel .cboard div.to.cap::after{width:84%;height:84%;background:none;border:4px solid rgba(43,33,31,.35)}
#chessPanel .cboard .pc{pointer-events:none}
#chessPanel .pc{font-family:'Segoe UI Symbol','DejaVu Sans','Noto Sans Symbols 2',sans-serif}
#chessPanel .pc.w{color:#fbf1dc;-webkit-text-stroke:1.2px #2B211F;paint-order:stroke fill;text-shadow:0 2px 0 rgba(43,33,31,.35)}
#chessPanel .pc.b{color:#2B211F;-webkit-text-stroke:.6px #fbf1dc;paint-order:stroke fill;text-shadow:0 2px 0 rgba(43,33,31,.25)}
#chessPanel .cboard small{position:absolute;left:2px;bottom:1px;font:700 9px sans-serif;color:rgba(43,33,31,.55)}
#chessPanel .cmsg{font:700 13px sans-serif;color:#5A3E2C;text-align:center;min-height:17px}
#chessPanel .cbtns{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
#chessPanel .cbtns button{font:700 13px sans-serif;border:2px solid #2B211F;border-radius:8px;background:#fff;padding:4px 12px;cursor:pointer}
#chessPanel .cbtns button.hide{display:none}
#chessPanel .cpromo{display:flex;gap:6px;justify-content:center}#chessPanel .cpromo.hide{display:none}
#chessPanel .cpromo button{font-size:30px;width:52px;height:52px;border:2px solid #2B211F;border-radius:10px;background:#fff;cursor:pointer}
body.chessOn #inv{opacity:.22;pointer-events:none;transition:opacity .25s}
@media (max-width:760px){#chessPanel.panel{place-items:end center;padding:0 0 calc(env(safe-area-inset-bottom,0px) + 10px)}}
@media (max-height:560px){#chessPanel.panel{place-items:center;padding:6px}
#chessPanel .cwrap{display:grid;grid-template-columns:min(calc(100vh - 36px),62vw) minmax(140px,230px);grid-template-rows:auto auto auto 1fr auto;gap:6px 12px;width:auto;max-width:98vw;padding:8px}
#chessPanel .cboard{grid-column:1;grid-row:1/6;width:100%}
#chessPanel .cboard div{font-size:min(30px,calc((100vh - 60px) / 10))}
#chessPanel .cwho{grid-column:2;flex-direction:column;align-items:flex-start;gap:4px}
#chessPanel .cpromo{grid-column:2;flex-wrap:wrap}
#chessPanel .cmsg{grid-column:2;text-align:left}
#chessPanel .cbtns{grid-column:2;flex-direction:column;align-items:stretch;align-self:end}}`;
  document.head.appendChild(chessCss);
  chessEl.innerHTML = `<div class="cwrap"><div class="cwho" id="chessWho"></div><div class="cboard" id="chessBoard"></div>
    <div class="cpromo hide" id="chessPromo"></div><div class="cmsg" id="chessMsg"></div>
    <div class="cbtns"><button type="button" id="chessAsk">Ask a villager to play</button><button type="button" id="chessResign">Resign</button><button type="button" id="chessNew">Play again</button><button type="button" data-close>Get up (Esc)</button></div></div>`;
  document.body.appendChild(chessEl);
  const $c = id => document.getElementById(id);

  const posOf = v => ({ b: v.b, turn: v.turn, castle: v.castle, ep: v.ep, half: v.half, full: v.full });
  function legalFrom(i) { const v = chess.view; return v && window.Chess ? Chess.moves(posOf(v)).filter(m => m.from === i) : []; }
  function chessRender() {
    const v = chess.view; if (!v) return;
    const seat = mySeat(), side = seat === 1 ? 'b' : 'w', flip = side === 'b';
    const nameOf = (s, c) => `<span${v.turn === c && !v.over && v.seats[0] && v.seats[1] ? ' class="turn"' : ''}><i class="pc ${c}">${GLYPH.k}</i>${s ? esc(s.name) + (me && s.p === me.id ? ' (you)' : '') : '<em>empty stool</em>'}</span>`;
    $c('chessWho').innerHTML = nameOf(v.seats[0], 'w') + nameOf(v.seats[1], 'b');
    const moves = chess.sel >= 0 ? legalFrom(chess.sel) : [], to = new Set(moves.map(m => m.to));
    const check = (v.status === 'check' || v.status === 'mate') ? v.b.indexOf(v.turn === 'w' ? 'K' : 'k') : -1;
    let html = '';
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
      const r = flip ? row : 7 - row, c = flip ? 7 - col : col, i = r * 8 + c, p = v.b[i];
      const cls = [(r + c) % 2 ? '' : 'd', v.last && (v.last.from === i || v.last.to === i) ? 'last' : '', chess.sel === i ? 'sel' : '', i === check ? 'chk' : '', to.has(i) ? 'to' : '', to.has(i) && p !== '.' ? 'cap' : ''].filter(Boolean).join(' ');
      html += `<div data-sq="${i}" class="${cls}" aria-label="${sqName(i)}">${p !== '.' ? `<span class="pc ${p === p.toUpperCase() ? 'w' : 'b'}">${GLYPH[p]}</span>` : ''}${(flip ? row === 7 : row === 7) ? `<small>${'abcdefgh'[c]}</small>` : ''}</div>`;
    }
    $c('chessBoard').innerHTML = html;
    const both = v.seats[0] && v.seats[1], other = seat >= 0 ? v.seats[1 - seat] : null, comingV = other && other.v;
    let msg = '';
    if (v.over) msg = v.over;
    else if (!both) msg = seat >= 0 ? 'Waiting for someone to sit across from you.' : '';
    else if (seat >= 0 && v.turn === side) msg = v.status === 'check' ? 'Check! Your move.' : 'Your move.';
    else if (both) msg = `${(v.turn === 'w' ? v.seats[0] : v.seats[1]).name} is thinking${v.status === 'check' ? ' (check!)' : ''}…`;
    if (comingV && !v.over && v.moves === 0 && side === 'b' && v.turn === 'w') msg = `${other.name} is coming over to play…`;
    $c('chessMsg').textContent = msg;
    $c('chessAsk').classList.toggle('hide', !(seat >= 0 && !other));
    $c('chessResign').classList.toggle('hide', !(seat >= 0 && both && !v.over && v.moves > 0));
    $c('chessNew').classList.toggle('hide', !(seat >= 0 && both && v.over));
    $c('chessPromo').classList.toggle('hide', !chess.promo);
    if (chess.promo) $c('chessPromo').innerHTML = 'qrbn'.split('').map(k => `<button type="button" data-promo="${k}" aria-label="${{ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[k]}"><span class="pc ${side}">${GLYPH[k]}</span></button>`).join('');
  }
  chessEl.addEventListener('pointerdown', e => {
    const v = chess.view, seat = mySeat(); if (!v) return;
    const pr = e.target.closest('[data-promo]');
    if (pr && chess.promo) { e.preventDefault(); net.send({ t: 'chess-move', ...chess.promo, promo: pr.dataset.promo }); chess.promo = null; chess.sel = -1; chessRender(); return; }
    const d = e.target.closest('[data-sq]'); if (!d) return;
    e.preventDefault();
    const i = +d.dataset.sq, side = seat === 1 ? 'b' : 'w', mine = v.b[i] !== '.' && Chess.sideOf(v.b[i]) === side;
    if (seat < 0 || v.over || !v.seats[1 - seat] || v.turn !== side) { chess.sel = -1; chessRender(); return; }
    if (chess.sel >= 0) {
      const m = legalFrom(chess.sel).filter(x => x.to === i);
      if (m.length) {
        if (m[0].promo) chess.promo = { from: chess.sel, to: i };
        else { net.send({ t: 'chess-move', from: chess.sel, to: i }); chessTok(); chess.sel = -1; }
        chessRender(); return;
      }
    }
    chess.promo = null;
    chess.sel = mine && chess.sel !== i ? i : -1;
    chessRender();
  });
  $c('chessAsk').addEventListener('click', () => net && net.send({ t: 'chess-ask' }));
  $c('chessResign').addEventListener('click', () => net && net.send({ t: 'chess-resign' }));
  $c('chessNew').addEventListener('click', () => net && net.send({ t: 'chess-new' }));
  UI.panels.register('chess', {
    el: chessEl,
    onOpen() { chess.open = true; chess.sel = -1; chess.promo = null; document.body.classList.add('chessOn'); chessRender(); },
    onClose() { chess.open = false; document.body.classList.remove('chessOn'); if (net && mySeat() >= 0) net.send({ t: 'chess-leave' }); },
  });

  // a wooden "tok" when a piece is set down
  function chessTok(x = CSITE.x, z = CSITE.z) {
    if (!Sound.ctx || prefs.sounds === false || Math.hypot(x - px, z - pz) > 25) return;
    const c = Sound.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(380, t + .05);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18 * Math.max(0, 1 - Math.hypot(x - px, z - pz) / 25), t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + .09);
    o.connect(g); g.connect(Sound.out('sfx')); o.start(t); o.stop(t + .1);
  }
  function chessGot(v) {
    const before = chess.view;
    chess.view = v;
    if (v && before && v.moves > before.moves && !(v.last && me && mySeat() >= 0 && v.turn !== (mySeat() === 1 ? 'b' : 'w'))) chessTok();   // (your own move tokked when you made it)
    if (chess.sel >= 0 && (!v || v.b[chess.sel] === '.' || (before && before.b !== v.b))) chess.sel = -1;
    UI.chessRedraw();
    if (chess.open) chessRender();
  }
  UI.net.on('welcome', m => chessGot(m.chess || null));
  UI.net.on('chess', m => chessGot(m));

  // ---- sitting down ----
  const stoolNear = r => {
    if (!chessOn() || !CSITE || !chessBuilt()) return -1;
    let best = -1, bd = r;
    CSITE.seats.forEach((s, i) => { const d = Math.hypot(s.x - px, s.z - pz); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  const onStool = () => sitting && stoolNear(.5) >= 0;
  UI.acts.unshift(() => {
    const i = stoolNear(1.6); if (i < 0 || chess.open) return false;
    const v = chess.view, taken = s => s && !(me && s.p === me.id);
    let k = i;
    if (v && taken(v.seats[k])) { k = 1 - k; if (taken(v.seats[k])) { toast('Both stools are taken. Watch the game, or wait for the next.'); return true; } }
    const S = CSITE.seats[k]; px = S.x; pz = S.z; face = S.face;
    setSitting(true); const top = UI.floorAt ? UI.floorAt(S.x, S.z) : null; if (top != null) hop.y = hop.floor = top;
    if (net) { net.send({ t: 'pos', x: px, z: pz, face, moving: false, sprint: false, cam: yaw }); net.send({ t: 'chess-sit', seat: k }); }
    UI.panels.open('chess'); return true;
  });
  const chessTag = document.createElement('div');
  chessTag.className = 'revivetag hidden';
  document.body.appendChild(chessTag);
  UI.onFrame(() => {
    const near = state === 'play' && !panelOpen() && stoolNear(1.6) >= 0;
    chessTag.classList.toggle('hidden', !near);
    if (near) { chessTag.textContent = `Press ${keyLabel(prefs.binds.act)} to sit and play chess`; if (typeof villPrompt !== 'undefined') villPrompt.classList.add('hidden'); }
    if (chess.open && !onStool()) UI.panels.close('chess');   // (got up, or was moved)
  });
  // (a villager playing sits on the other stool: not "taken" for E, the server decides)
  if (window.__dbg) window.__dbg.chess = () => ({ view: chess.view, open: chess.open, sel: chess.sel, pieces: UI.chessTable ? UI.chessTable.pieces.children.length : 0 });
