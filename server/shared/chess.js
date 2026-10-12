// Shared between the server (Node) and the browser: the rules of chess, for the village's chess
// table (flag settlement). In the browser this file sets `window.Chess`; in Node it is `require`d.
// The server is the referee (it only accepts legal moves); the browser uses the same rules to
// show which squares a piece can go to.
//
// A position is { b, turn, castle, ep, half, full }:
// - b: 64 characters, a1 b1 ... h1, a2 ... h8 (index = rank * 8 + file); white pieces PNBRQK,
//   black pnbrqk, '.' empty
// - turn 'w' or 'b'; castle: which castling is still allowed ('KQkq', '' for none);
//   ep: the square a pawn can be taken en passant on (or -1); half: moves since a capture or a
//   pawn move (fifty of them each and it's a draw); full: the move number
// A move is { from, to, promo } (squares 0-63; promo 'q', 'r', 'b' or 'n' for a pawn reaching
// the far rank, 'q' if left out).
// A villager's move: ai(pos, depth) looks `depth` half-moves ahead (material, and a little for
// good squares), picking at random among moves about as good as the best, so it plays a fair,
// friendly game and not always the same one.
(function (root) {
  'use strict';

  const START = 'RNBQKBNR' + 'PPPPPPPP' + '.'.repeat(32) + 'pppppppp' + 'rnbqkbnr';
  const newGame = () => ({ b: START, turn: 'w', castle: 'KQkq', ep: -1, half: 0, full: 1 });
  const white = c => c >= 'A' && c <= 'Z';
  const sideOf = c => (c === '.' ? null : white(c) ? 'w' : 'b');
  const sq = (f, r) => r * 8 + f;
  const name = i => 'abcdefgh'[i % 8] + (Math.floor(i / 8) + 1);
  const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]], BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

  // Is square i attacked by `by` ('w' or 'b')?
  function attacked(b, i, by) {
    const f = i % 8, r = Math.floor(i / 8), up = by === 'w' ? 1 : -1, is = (c, t) => c !== '.' && sideOf(c) === by && c.toLowerCase() === t;
    for (const df of [-1, 1]) { const ff = f + df, rr = r - up; if (ff >= 0 && ff < 8 && rr >= 0 && rr < 8 && is(b[sq(ff, rr)], 'p')) return true; }
    for (const [df, dr] of KNIGHT) { const ff = f + df, rr = r + dr; if (ff >= 0 && ff < 8 && rr >= 0 && rr < 8 && is(b[sq(ff, rr)], 'n')) return true; }
    for (const [df, dr] of KING) { const ff = f + df, rr = r + dr; if (ff >= 0 && ff < 8 && rr >= 0 && rr < 8 && is(b[sq(ff, rr)], 'k')) return true; }
    for (const [dirs, kinds] of [[ROOK, 'rq'], [BISHOP, 'bq']]) {
      for (const [df, dr] of dirs) {
        let ff = f + df, rr = r + dr;
        while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
          const c = b[sq(ff, rr)];
          if (c !== '.') { if (sideOf(c) === by && kinds.includes(c.toLowerCase())) return true; break; }
          ff += df; rr += dr;
        }
      }
    }
    return false;
  }
  const kingAt = (b, side) => b.indexOf(side === 'w' ? 'K' : 'k');
  const inCheck = (pos, side = pos.turn) => attacked(pos.b, kingAt(pos.b, side), side === 'w' ? 'b' : 'w');

  // Every move the side to move could make, before checking it doesn't leave their king in check
  function pseudo(pos) {
    const { b, turn } = pos, out = [], foe = turn === 'w' ? 'b' : 'w';
    const add = (from, to) => {
      const r = Math.floor(to / 8);
      if (b[from].toLowerCase() === 'p' && (r === 0 || r === 7)) for (const promo of 'qrbn') out.push({ from, to, promo });
      else out.push({ from, to });
    };
    for (let i = 0; i < 64; i++) {
      const c = b[i]; if (c === '.' || sideOf(c) !== turn) continue;
      const f = i % 8, r = Math.floor(i / 8), t = c.toLowerCase();
      if (t === 'p') {
        const up = turn === 'w' ? 1 : -1, home = turn === 'w' ? 1 : 6, one = sq(f, r + up);
        if (r + up >= 0 && r + up < 8 && b[one] === '.') {
          add(i, one);
          const two = sq(f, r + 2 * up);
          if (r === home && b[two] === '.') out.push({ from: i, to: two });
        }
        for (const df of [-1, 1]) {
          const ff = f + df, rr = r + up; if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue;
          const to = sq(ff, rr);
          if ((b[to] !== '.' && sideOf(b[to]) === foe) || to === pos.ep) add(i, to);
        }
      } else if (t === 'n' || t === 'k') {
        for (const [df, dr] of t === 'n' ? KNIGHT : KING) {
          const ff = f + df, rr = r + dr; if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue;
          const to = sq(ff, rr); if (sideOf(b[to]) !== turn) out.push({ from: i, to });
        }
        if (t === 'k') {   // castling: the king and rook unmoved, the squares between empty, and the king not in, through or into check
          const R = turn === 'w' ? 0 : 7, k = turn === 'w' ? 'K' : 'k', q = turn === 'w' ? 'Q' : 'q';
          if (i === sq(4, R) && !attacked(b, i, foe)) {
            if (pos.castle.includes(k) && b[sq(5, R)] === '.' && b[sq(6, R)] === '.' && b[sq(7, R)].toLowerCase() === 'r' && !attacked(b, sq(5, R), foe) && !attacked(b, sq(6, R), foe)) out.push({ from: i, to: sq(6, R) });
            if (pos.castle.includes(q) && b[sq(3, R)] === '.' && b[sq(2, R)] === '.' && b[sq(1, R)] === '.' && b[sq(0, R)].toLowerCase() === 'r' && !attacked(b, sq(3, R), foe) && !attacked(b, sq(2, R), foe)) out.push({ from: i, to: sq(2, R) });
          }
        }
      } else {
        for (const [df, dr] of t === 'r' ? ROOK : t === 'b' ? BISHOP : ROOK.concat(BISHOP)) {
          let ff = f + df, rr = r + dr;
          while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
            const to = sq(ff, rr), s = sideOf(b[to]);
            if (s === turn) break;
            out.push({ from: i, to });
            if (s) break;
            ff += df; rr += dr;
          }
        }
      }
    }
    return out;
  }

  // The position after a move (assumed to be one of pseudo()'s)
  function apply(pos, m) {
    const b = pos.b.split(''), c = b[m.from], t = c.toLowerCase(), w = pos.turn === 'w', took = b[m.to] !== '.';
    let ep = -1, castle = pos.castle;
    b[m.to] = c; b[m.from] = '.';
    if (t === 'p') {
      if (m.to === pos.ep) b[m.to + (w ? -8 : 8)] = '.';   // en passant: the pawn that passed goes
      if (Math.abs(m.to - m.from) === 16) ep = (m.to + m.from) / 2;
      const r = Math.floor(m.to / 8);
      if (r === 0 || r === 7) { const p = 'qrbn'.includes(m.promo) ? m.promo : 'q'; b[m.to] = w ? p.toUpperCase() : p; }
    }
    if (t === 'k') {
      castle = castle.replace(w ? /[KQ]/g : /[kq]/g, '');
      if (m.to - m.from === 2) { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = '.'; }   // castling: the rook comes round
      if (m.from - m.to === 2) { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = '.'; }
    }
    for (const [s, k] of [[0, 'Q'], [7, 'K'], [56, 'q'], [63, 'k']]) if (m.from === s || m.to === s) castle = castle.replace(k, '');
    return { b: b.join(''), turn: w ? 'b' : 'w', castle, ep, half: t === 'p' || took ? 0 : pos.half + 1, full: pos.full + (w ? 0 : 1) };
  }

  const moves = pos => pseudo(pos).filter(m => !inCheck(apply(pos, m), pos.turn));
  // The position after a legal move, or null if it isn't one
  function play(pos, m) {
    if (!m || !Number.isInteger(m.from) || !Number.isInteger(m.to)) return null;
    const ok = moves(pos).find(x => x.from === m.from && x.to === m.to && (!x.promo || x.promo === (m.promo || 'q')));
    return ok ? apply(pos, ok) : null;
  }
  // Only kings, or a king and one bishop or knight against a lone king: nobody can win
  function bare(b) {
    const rest = b.replace(/[.kK]/g, '');
    return rest === '' || (rest.length === 1 && 'bnBN'.includes(rest));
  }
  // 'play', 'check', 'mate' (the side to move has lost), 'stalemate' or 'draw' (fifty moves, or too little left to win)
  function status(pos) {
    const any = moves(pos).length > 0, check = inCheck(pos);
    if (!any) return check ? 'mate' : 'stalemate';
    if (pos.half >= 100 || bare(pos.b)) return 'draw';
    return check ? 'check' : 'play';
  }

  // The same position again (the same side to move, castling and en passant the same): three times
  // and it's a draw. key(pos) is what's compared; the caller keeps the list of the game's keys.
  const key = pos => pos.b + pos.turn + pos.castle + pos.ep;
  const threefold = (keys, pos) => keys.filter(k => k === key(pos)).length >= 3;

  // ---- a villager's move ----
  const VALUE = { p: 100, n: 300, b: 320, r: 500, q: 900, k: 0 };
  function score(pos) {   // from white's side
    let s = 0;
    for (let i = 0; i < 64; i++) {
      const c = pos.b[i]; if (c === '.') continue;
      const t = c.toLowerCase(), f = i % 8, r = Math.floor(i / 8), w = white(c);
      let v = VALUE[t];
      if (t === 'n' || t === 'b') v += 12 - (Math.abs(3.5 - f) + Math.abs(3.5 - r)) * 3;   // toward the middle
      if (t === 'p') v += (w ? r - 1 : 6 - r) * 6 + (f >= 2 && f <= 5 ? 4 : 0);   // pawns forward, the centre ones more
      s += w ? v : -v;
    }
    return s;
  }
  function search(pos, depth, alpha, beta) {   // negamax with alpha-beta, from the side to move
    const ms = moves(pos);
    if (!ms.length) return inCheck(pos) ? -100000 - depth : 0;
    if (depth === 0) return (pos.turn === 'w' ? 1 : -1) * score(pos);
    ms.sort((a, b) => (pos.b[b.to] !== '.') - (pos.b[a.to] !== '.'));   // captures first: more cut-offs
    for (const m of ms) {
      const v = -search(apply(pos, m), depth - 1, -beta, -alpha);
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return alpha;
  }
  function ai(pos, depth = 2, rand = Math.random) {
    const ms = moves(pos); if (!ms.length) return null;
    const scored = ms.map(m => ({ m, v: -search(apply(pos, m), depth - 1, -Infinity, Infinity) + rand() * 20 }));
    const best = Math.max(...scored.map(s => s.v)), near = scored.filter(s => s.v >= best - 15);
    return near[Math.floor(rand() * near.length)].m;
  }

  const Chess = { START, newGame, moves, play, status, inCheck, attacked, ai, name, sideOf, key, threefold };
  if (typeof module !== 'undefined' && module.exports) module.exports = Chess;
  else root.Chess = Chess;
})(typeof globalThis !== 'undefined' ? globalThis : this);
