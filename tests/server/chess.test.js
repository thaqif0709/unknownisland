// The chess table (flag settlement): the rules (server/shared/chess.js), two players at the table
// (only legal moves, in turn, checkmate ends it), and a villager asked over for a game.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { resetVillage } = require('../helpers/village');
const { WG } = require('../helpers/world');
const Chess = require('../../server/shared/chess');

const sq = s => 'abcdefgh'.indexOf(s[0]) + (+s[1] - 1) * 8;
const mv = (a, b, promo) => ({ from: sq(a), to: sq(b), promo });
function fen(s) { const [p, t, c, e] = s.split(' '); const rows = p.split('/').reverse().map(r => r.replace(/\d/g, d => '.'.repeat(+d))); return { b: rows.join(''), turn: t, castle: c === '-' ? '' : c, ep: e === '-' ? -1 : sq(e), half: 0, full: 1 }; }
function perft(pos, d) { if (!d) return 1; let n = 0; for (const m of Chess.moves(pos)) n += perft(Chess.play(pos, m), d - 1); return n; }

test('the rules: every move counted right, mate, stalemate, castling, en passant, promotion', () => {
  assert.deepEqual([1, 2, 3].map(d => perft(Chess.newGame(), d)), [20, 400, 8902]);
  // "Kiwipete", the usual test of castling, en passant and promotion together
  assert.deepEqual([1, 2].map(d => perft(fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -'), d)), [48, 2039]);
  let p = Chess.newGame();
  for (const m of [mv('f2', 'f3'), mv('e7', 'e5'), mv('g2', 'g4'), mv('d8', 'h4')]) p = Chess.play(p, m);
  assert.equal(Chess.status(p), 'mate', "the fool's mate");
  assert.equal(Chess.play(Chess.newGame(), mv('e2', 'e5')), null, 'a pawn can’t go three');
  assert.equal(Chess.status(fen('7k/5Q2/6K1/8/8/8/8/8 b - -')), 'stalemate');
  p = Chess.play(fen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq -'), mv('e1', 'g1'));
  assert.equal(p.b[sq('f1')], 'R', 'castling brings the rook round'); assert.equal(p.castle, 'kq');
  p = Chess.play(fen('4k3/8/8/3pP3/8/8/8/4K3 w - d6'), mv('e5', 'd6'));
  assert.equal(p.b[sq('d5')], '.', 'en passant takes the pawn that passed');
  p = Chess.play(fen('4k3/1P6/8/8/8/8/8/4K3 w - -'), mv('b7', 'b8', 'n'));
  assert.equal(p.b[sq('b8')], 'N', 'a pawn on the far rank becomes what you choose');
  // a villager takes a free queen
  const ai = Chess.ai(fen('4k3/8/8/3q4/8/8/3R4/4K3 w - -'), 2);
  assert.deepEqual([ai.from, ai.to], [sq('d2'), sq('d5')]);
});

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'chains,settlement,bosses,slots' } }); });
after(async () => {
  if (!server) return;
  try { await resetVillage(server); } catch (e) {}   // (the village back as it was: with Postgres it carries over to the next file)
  await server.stop();
});
const T = WG.SETTLEMENT.chess, find = (r, id) => r.list.find(v => v.id === id);
const chessMsg = (c, f, timeout = 4000) => c.next(m => m.t === 'chess' && f(m), { timeout });

test('two players: legal moves only, in turn; checkmate ends the game; getting up frees the stool', async () => {
  const a = await server.join('whiteplayer'), b = await server.join('blackplayer');
  try {
    await a.test('village', { stage: 'settlement' });
    const nothing = a.next(m => m.t === 'toast' && /no chess table/.test(m.msg));
    a.send({ t: 'chess-sit', seat: 0 }); await nothing;
    await a.test('projectFill', { project: 'chess', build: true });
    await a.test('place', { x: T.seats[0].x, z: T.seats[0].z });
    await b.test('place', { x: T.seats[1].x, z: T.seats[1].z });
    let m = chessMsg(a, m => m.seats[0] && m.seats[0].p === a.id);
    a.send({ t: 'chess-sit' }); await m;
    m = chessMsg(a, m => m.seats[1] && m.seats[1].p === b.id && m.turn === 'w');
    b.send({ t: 'chess-sit' }); await m;
    // black can't go first; white can't make an illegal move
    const still = chessMsg(a, m => m.moves > 0, 700).then(() => true, () => false);
    b.send({ t: 'chess-move', ...mv('e7', 'e5') });
    a.send({ t: 'chess-move', ...mv('e2', 'e5') });
    assert.equal(await still, false);
    for (const [c, x, y, n] of [[a, 'f2', 'f3', 1], [b, 'e7', 'e5', 2], [a, 'g2', 'g4', 3]]) { m = chessMsg(a, m => m.moves === n); c.send({ t: 'chess-move', ...mv(x, y) }); await m; }
    m = chessMsg(a, m => m.status === 'mate' && /blackplayer\w* wins/.test(m.over || ''));
    b.send({ t: 'chess-move', ...mv('d8', 'h4') }); await m;
    // another game, then white gets up: the game's over and the stool is free
    m = chessMsg(a, m => m.moves === 0 && !m.over);
    a.send({ t: 'chess-new' }); await m;
    m = chessMsg(b, m => !m.seats[0]);
    a.send({ t: 'chess-leave' }); await m;
  } finally { a.close(); b.close(); }
});

test('on your own, ask a villager over: they come, sit, and play their moves', async () => {
  const a = await server.join('loneplayer');
  try {
    await a.test('village', { stage: 'settlement' });
    await a.test('projectFill', { project: 'chess', build: true });
    await a.test('set', { time: .35, weather: 'clear' });
    await a.test('villagers', { come: 'all', steps: 300, celebrate: false });
    await a.test('place', { x: T.seats[0].x, z: T.seats[0].z });
    let m = chessMsg(a, m => m.seats[0] && m.seats[0].p === a.id);
    a.send({ t: 'chess-sit' }); await m;
    const hello = a.next(m => m.t === 'villager-say');
    m = chessMsg(a, m => m.seats[1] && m.seats[1].v);
    a.send({ t: 'chess-ask' });
    const got = await m, who = got.seats[1].v;
    await hello;
    const r = await a.test('villagers', { steps: 300, celebrate: false });
    const v = find(r, who);
    assert.ok(Math.hypot(v.x - T.seats[1].x, v.z - T.seats[1].z) < .1 && v.pose === 'sit', `${who} sits across the table`);
    m = chessMsg(a, m => m.moves === 1);
    a.send({ t: 'chess-move', ...mv('e2', 'e4') }); await m;
    const reply = await chessMsg(a, m => m.moves === 2, 8000);
    assert.equal(reply.turn, 'w', `${who} played black`);
    // getting up sends them back to their day
    m = chessMsg(a, m => !m.seats[0] && !m.seats[1]);
    a.send({ t: 'chess-leave' }); await m;
  } finally { a.close(); }
});

const board = rows => rows.slice().reverse().join('').replace(/\d/g, d => '.'.repeat(+d));   // (rank 8 first, as written)

test('more of the table: a full house, a pawn promoted, three times the same position, and leaving the island', async () => {
  const a = await server.join('promoter'), b = await server.join('opponent'), c = await server.join('latecomer');
  try {
    await a.test('village', { stage: 'settlement' });
    await a.test('projectFill', { project: 'chess', build: true });
    await a.test('place', { x: T.seats[0].x, z: T.seats[0].z });
    await b.test('place', { x: T.seats[1].x, z: T.seats[1].z });
    let m = chessMsg(a, m => m.seats[0] && m.seats[0].p === a.id); a.send({ t: 'chess-sit' }); await m;
    m = chessMsg(a, m => m.seats[1] && m.seats[1].p === b.id); b.send({ t: 'chess-sit' }); await m;
    // a third player can't sit, and can't move anyone's pieces
    await c.test('place', { x: T.seats[0].x + .3, z: T.seats[0].z });
    const full = c.next(m => m.t === 'toast' && /Both stools are taken/.test(m.msg));
    c.send({ t: 'chess-sit' }); await full;
    const none = chessMsg(a, m => m.moves > 0, 600).then(() => true, () => false);
    c.send({ t: 'chess-move', ...mv('e2', 'e4') });
    assert.equal(await none, false, 'a watcher’s move counts for nothing');
    // a pawn reaches the far rank and becomes a knight (as asked), not a queen
    await a.test('chessPos', { b: board(['7k', '1P6', '8', '8', '8', '8', '8', '4K3']), turn: 'w' });
    m = chessMsg(a, m => m.moves === 11); a.send({ t: 'chess-move', ...mv('b7', 'b8', 'n') });
    assert.equal((await m).b[sq('b8')], 'N');
    // knights back and forth: the third time the same position comes round, it's a draw
    await a.test('chessPos', { b: board(['6nk', '8', '8', '8', '8', '8', '8', 'KN6']), turn: 'w' });
    const dance = [[a, 'b1', 'c3'], [b, 'g8', 'f6'], [a, 'c3', 'b1'], [b, 'f6', 'g8'], [a, 'b1', 'c3'], [b, 'g8', 'f6'], [a, 'c3', 'b1'], [b, 'f6', 'g8']];
    let last;
    for (const [who, x, y] of dance) { m = chessMsg(a, m => m.last && m.last.from === sq(x) && m.last.to === sq(y)); who.send({ t: 'chess-move', ...mv(x, y) }); last = await m; if (last.over) break; }
    assert.match(last.over || '', /three times/, 'a draw by repetition');
    // the white player leaves the island altogether: the stool is free again
    m = chessMsg(b, m => !m.seats[0], 6000);
    a.close(); await m;
  } finally { a.close(); b.close(); c.close(); }
});

test('on the black stool, ask a villager over: they take white, and make the first move', async () => {
  const a = await server.join('blackalone');
  try {
    await a.test('village', { stage: 'settlement' });
    await a.test('projectFill', { project: 'chess', build: true });
    await a.test('set', { time: .35, weather: 'clear' });
    await a.test('villagers', { come: 'all', steps: 300, celebrate: false });
    await a.test('place', { x: T.seats[1].x, z: T.seats[1].z });
    let m = chessMsg(a, m => m.seats[1] && m.seats[1].p === a.id); a.send({ t: 'chess-sit', seat: 1 }); await m;
    m = chessMsg(a, m => m.seats[0] && m.seats[0].v); a.send({ t: 'chess-ask' }); await m;
    await a.test('villagers', { steps: 300, celebrate: false });
    const first = await chessMsg(a, m => m.moves === 1, 8000);
    assert.equal(first.turn, 'b', 'white (the villager) moved first; now it’s black’s turn');
    m = chessMsg(a, m => !m.seats[0] && !m.seats[1]); a.send({ t: 'chess-leave' }); await m;
  } finally { a.close(); }
});
