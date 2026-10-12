// The chess table (flag settlement; a project, content/projects.js `chess`, at WG.SETTLEMENT.chess).
// Two stools: seats[0] plays white, seats[1] black. Sit on one ({ t: 'chess-sit', seat }) and when
// both are taken a game begins; the rules are server/shared/chess.js, and the island is the referee:
// only a legal move from the side whose turn it is counts ({ t: 'chess-move', from, to, promo }).
// - On your own, { t: 'chess-ask' } asks a villager over: the nearest one awake and free walks to the
//   other stool (villagers.js asks chessVillagerGoal), and plays you, thinking CHESS.THINK s a move.
// - Get up ({ t: 'chess-leave' }, or walk off) and the game ends; a villager goes back to their day,
//   and so does one who gets sleepy at bedtime. { t: 'chess-resign' }, { t: 'chess-new' } (another
//   game, once one is over).
// - Everyone within CHESS.SEE m is sent the game ({ t: 'chess', ... }), so the pieces move on the table
//   for anyone watching. Not saved: a game lasts as long as the island is up.
const WG = require('../shared/world-gen');
const Chess = require('../shared/chess');
const { RULES, SETTLEMENT: SITE } = WG;
const { REACH_SLACK } = require('./util');

const on = () => WG.feature('settlement');
const C = () => RULES.SETTLEMENT.CHESS;
const SIDE = ['w', 'b'];
// how each villager plays (how far they look ahead: everyone 2 half-moves, Rivet, who built the
// table, 3), and what they say
const STYLE = {
  hob: { depth: 2, hello: 'A game? Go on then. Mind, I play like I cook: a bit of everything.', win: 'Ha! Checkmate. Fancy a snack after?', lose: 'Beaten fair and square. I’ll make you something nice.' },
  rivet: { depth: 3, hello: 'Chess! Every piece has its place, like a good hinge. Let’s see what you’ve got.', win: 'Checkmate. Everything fit together, see?', lose: 'Well I never. I’ll have to take that game apart and look at it.' },
  wade: { depth: 2, hello: 'Patience is all it is. Same as fishing. Your move first if you’re white.', win: 'Hooked. That’s mate.', lose: 'The big one got away. Good game.' },
  reed: { depth: 2, hello: 'Oh, I love this. The pieces move like a little dance, don’t they?', win: 'And... the final chord! Checkmate.', lose: 'What a finish! Like a song that ends just right.' },
  fen: { depth: 2, hello: 'I learned this in a place far from here. Sit; we’ll play.', win: 'Checkmate. The board always tells you where to go, if you look.', lose: 'You found the way through. Well played.' },
};
const style = id => STYLE[id] || { depth: 2, hello: 'A game? All right.', win: 'Checkmate!', lose: 'Good game.' };

const methods = {
  chessGame() {
    if (!this.chessState) this.chessState = { pos: Chess.newGame(), seats: [null, null], over: null, last: null, moves: 0, thinkAt: 0 };
    return this.chessState;
  },
  chessBuilt() { return !!(on() && this.projectBuiltOn && this.projectBuiltOn('chess')); },
  chessName(s) {
    if (!s) return null;
    if (s.v) { const v = this.villagers && this.villagers.get(s.v); return v ? v.def.name : s.v; }
    const p = this.players.get(s.p); return p ? p.name : '?';
  },
  chessView() {
    if (!this.chessBuilt()) return null;
    const g = this.chessGame();
    return { b: g.pos.b, turn: g.pos.turn, castle: g.pos.castle, ep: g.pos.ep, half: g.pos.half, full: g.pos.full,
      seats: g.seats.map(s => (s ? { p: s.p || null, v: s.v || null, name: this.chessName(s) } : null)),
      status: Chess.status(g.pos), over: g.over, last: g.last, moves: g.moves };
  },
  chessSend() {
    const view = this.chessView(); if (!view) return;
    const msg = JSON.stringify({ t: 'chess', ...view });
    for (const q of this.players.values()) if (Math.hypot(q.x - SITE.chess.x, q.z - SITE.chess.z) < C().SEE) this.sendRaw(q, msg);
  },
  chessSay(v, text) {
    for (const q of this.players.values()) if (Math.hypot(q.x - v.x, q.z - v.z) < 40) this.send(q, { t: 'villager-say', id: v.id, text });
  },
  // a fresh game, if both seats are taken (and none is going on)
  chessStart() {
    const g = this.chessGame();
    if (!g.seats[0] || !g.seats[1]) return;
    Object.assign(g, { pos: Chess.newGame(), keys: [Chess.key(Chess.newGame())], over: null, last: null, moves: 0, thinkAt: Date.now() + this.chessThink() });
  },
  chessThink() { const [a, b] = C().THINK; return (a + Math.random() * (b - a)) * 1000; },
  // a seat empties (someone got up): the game is over, and a villager goes back to their day
  chessFree(i, why) {
    const g = this.chessGame(), s = g.seats[i];
    if (!s) return;
    g.seats[i] = null;
    if (g.moves > 0 && !g.over) g.over = why || `${this.chessName(s)} left the game.`;
    const o = g.seats[1 - i];
    if (o && o.v) {   // their opponent's gone: the villager gets up too
      const v = this.villagers && this.villagers.get(o.v);
      g.seats[1 - i] = null;
      if (v && s.p) this.chessSay(v, 'Off already? Another time, then.');
    }
    if (!g.seats[0] && !g.seats[1]) Object.assign(g, { pos: Chess.newGame(), keys: [Chess.key(Chess.newGame())], over: null, last: null, moves: 0 });
  },
  // stools held by players who've left the island are free again
  chessClean() { const g = this.chessGame(); for (let i = 0; i < 2; i++) { const s = g.seats[i]; if (s && s.p && !this.players.has(s.p)) this.chessFree(i, 'A player left the game.'); } },
  chessSeatOf(p) { const g = this.chessGame(); return g.seats.findIndex(s => s && s.p === p.id); },

  // { t: 'chess-sit', seat }: sit at the table (the stool you're beside, or the free one)
  chessSit(p, { seat } = {}) {
    const say = msg => this.send(p, { t: 'toast', msg });
    if (!on() || p.dead) return;
    if (!this.chessBuilt()) return say('There’s no chess table yet. Build it together at its site by the fire.');
    this.chessClean();
    const g = this.chessGame();
    if (this.chessSeatOf(p) >= 0) return this.chessSend();
    let i = seat === 0 || seat === 1 ? seat : SITE.chess.seats.findIndex((s, k) => !g.seats[k] && Math.hypot(s.x - p.x, s.z - p.z) < C().REACH + REACH_SLACK);
    if (i < 0 || g.seats[i]) i = g.seats[0] ? (g.seats[1] ? -1 : 1) : 0;
    if (i < 0) return say('Both stools are taken. Watch, or wait for the next game.');
    const S = SITE.chess.seats[i];
    if (Math.hypot(S.x - p.x, S.z - p.z) > C().REACH + REACH_SLACK + .3) return;
    g.seats[i] = { p: p.id };
    if (g.seats[1 - i]) this.chessStart(); else Object.assign(g, { pos: Chess.newGame(), keys: [Chess.key(Chess.newGame())], over: null, last: null, moves: 0 });
    this.chessSend();
  },
  chessLeave(p) {
    const i = this.chessSeatOf(p); if (i < 0) return;
    this.chessFree(i, `${p.name} got up from the table.`);
    this.chessSend();
  },
  chessMove(p, { from, to, promo } = {}) {
    if (!on()) return;
    const g = this.chessGame(), i = this.chessSeatOf(p);
    if (i < 0 || !g.seats[1 - i] || g.over || SIDE[i] !== g.pos.turn) return;
    const pos = Chess.play(g.pos, { from, to, promo: typeof promo === 'string' ? promo : undefined });
    if (!pos) return this.chessSend();   // (not a legal move: put the browser right)
    this.chessMoved(pos, { from, to });
  },
  chessMoved(pos, last) {
    const g = this.chessGame();
    g.pos = pos; g.last = last; g.moves++;
    g.keys = g.keys || []; g.keys.push(Chess.key(pos));
    g.thinkAt = Date.now() + this.chessThink();
    const st = Chess.status(pos);
    if (st === 'mate') {
      const winner = g.seats[pos.turn === 'w' ? 1 : 0], loser = g.seats[pos.turn === 'w' ? 0 : 1];
      g.over = `Checkmate! ${this.chessName(winner)} wins.`;
      for (const [s, line] of [[winner, 'win'], [loser, 'lose']]) if (s && s.v) { const v = this.villagers && this.villagers.get(s.v); if (v) this.chessSay(v, style(v.id)[line]); }
    } else if (st === 'stalemate') g.over = 'Stalemate: a draw.';
    else if (st === 'draw') g.over = pos.half >= 100 ? 'Fifty moves without a capture: a draw.' : 'Not enough left to win: a draw.';
    else if (Chess.threefold(g.keys, pos)) g.over = 'The same position three times: a draw.';
    this.chessSend();
  },
  chessResign(p) {
    const g = this.chessGame(), i = this.chessSeatOf(p);
    if (i < 0 || g.over || !g.seats[1 - i]) return;
    g.over = `${p.name} resigns. ${this.chessName(g.seats[1 - i])} wins.`;
    const o = g.seats[1 - i]; if (o.v) { const v = this.villagers && this.villagers.get(o.v); if (v) this.chessSay(v, 'Good game. Again?'); }
    this.chessSend();
  },
  chessNew(p) {
    const g = this.chessGame(), i = this.chessSeatOf(p);
    if (i < 0 || !g.over || !g.seats[1 - i]) return;
    this.chessStart(); this.chessSend();
  },
  // { t: 'chess-ask' }: on your own at the table, ask a villager over for a game
  chessAsk(p) {
    const say = msg => this.send(p, { t: 'toast', msg });
    this.chessClean();
    const g = this.chessGame(), i = this.chessSeatOf(p);
    if (i < 0) return;
    if (g.seats[1 - i]) return say(g.seats[1 - i].v ? `${this.chessName(g.seats[1 - i])} is already coming.` : 'Someone’s already sitting across from you.');
    const T = SITE.chess, busy = new Set(g.seats.filter(s => s && s.v).map(s => s.v));
    const free = [...(this.villagers ? this.villagers.values() : [])].filter(v => !busy.has(v.id) && v.pose !== 'sleep' && this.villagerDayPart(v) !== 'sleep');
    if (!free.length) return say(this.villagers && this.villagers.size ? 'Everyone’s asleep. Try again in the morning.' : 'There’s nobody in the village to play yet.');
    free.sort((a, b) => Math.hypot(a.x - T.x, a.z - T.z) - Math.hypot(b.x - T.x, b.z - T.z));
    const v = free[0];
    g.seats[1 - i] = { v: v.id };
    this.chessStart();
    this.chessSay(v, style(v.id).hello);
    this.chessSend();
  },
  // villagers.js: where a villager playing chess wants to be (or null)
  chessVillagerGoal(v) {
    if (!this.chessState) return null;
    const i = this.chessState.seats.findIndex(s => s && s.v === v.id);
    if (i < 0) return null;
    const S = SITE.chess.seats[i];
    return { x: S.x, z: S.z, face: S.face, pose: 'sit' };
  },
};

const messages = {
  'chess-sit'(p, m) { return this.chessSit(p, m); },
  'chess-leave'(p) { return this.chessLeave(p); },
  'chess-move'(p, m) { return this.chessMove(p, m); },
  'chess-resign'(p) { return this.chessResign(p); },
  'chess-new'(p) { return this.chessNew(p); },
  'chess-ask'(p) { return this.chessAsk(p); },
};

// players who walked off get up; a villager at the table makes their move when it's theirs, and
// goes to bed at bedtime
function onTick() {
  // whoever comes within sight of the table is sent the game as it stands
  if (this.chessBuilt()) for (const q of this.players.values()) {
    const near = Math.hypot(q.x - SITE.chess.x, q.z - SITE.chess.z) < C().SEE;
    if (near && !q.chessSeen) this.send(q, { t: 'chess', ...this.chessView() });
    q.chessSeen = near;
  }
  const g = this.chessState;
  if (!g || (!g.seats[0] && !g.seats[1])) return;
  let changed = false;
  for (let i = 0; i < 2; i++) {
    const s = g.seats[i]; if (!s) continue;
    if (s.p) {
      const p = this.players.get(s.p), S = SITE.chess.seats[i];
      if (!p || p.dead || Math.hypot(S.x - p.x, S.z - p.z) > C().REACH + 1.5) { this.chessFree(i, p ? `${p.name} got up from the table.` : 'A player left the game.'); changed = true; }
    } else {
      const v = this.villagers && this.villagers.get(s.v);
      if (!v || this.villagerDayPart(v) === 'sleep') {
        if (v) this.chessSay(v, '*yawn* That’s me done for tonight. We’ll finish another day.');
        this.chessFree(i, `${v ? v.def.name : 'The villager'} went to bed.`); changed = true;
      }
    }
  }
  // the villager's move: worked out on the AI thread (chessThinkFor), played if the game is still
  // where it was when they started thinking
  const i = SIDE.indexOf(g.pos.turn), s = g.seats[i];
  if (s && s.v && g.seats[1 - i] && !g.over && Date.now() >= g.thinkAt && !g.thinking) {
    const v = this.villagers && this.villagers.get(s.v), S = SITE.chess.seats[i];
    if (v && Math.hypot(v.x - S.x, v.z - S.z) < .6) {
      const key = Chess.key(g.pos), who = s.v, ticket = g.thinking = { key };
      chessThinkFor(g.pos, Math.min(C().DEPTH, style(v.id).depth)).then(m => {
        if (g.thinking === ticket) g.thinking = null;
        const now = g.seats[i];
        if (!m || g.over || !now || now.v !== who || Chess.key(g.pos) !== key) return;   // (the game moved on, or ended, meanwhile)
        const next = Chess.play(g.pos, m);
        if (next) this.chessMoved(next, { from: m.from, to: m.to });
      });
    }
  }
  if (changed) this.chessSend();
}
// The AI thread: one for the server, started when first needed; if it can't start (or dies), the
// move is worked out here instead, at the shallower level so the island isn't held up long.
let aiWorker = null, aiNext = 1;
const aiWaiting = new Map();
function chessThinkFor(pos, depth) {
  if (!aiWorker) {
    try {
      const { Worker } = require('worker_threads');
      aiWorker = new Worker(require('path').join(__dirname, 'chess-ai-worker.js'));
      aiWorker.unref();   // (it never keeps the server from stopping)
      aiWorker.on('message', ({ id, m }) => { const done = aiWaiting.get(id); aiWaiting.delete(id); if (done) done(m); });
      const fail = () => { aiWorker = null; for (const [id, done] of aiWaiting) { aiWaiting.delete(id); done(undefined); } };
      aiWorker.on('error', fail); aiWorker.on('exit', fail);
    } catch (e) { aiWorker = null; }
  }
  if (!aiWorker) return Promise.resolve(Chess.ai(pos, Math.min(depth, 2)));
  const id = aiNext++;
  return new Promise(resolve => {
    aiWaiting.set(id, m => resolve(m === undefined ? Chess.ai(pos, Math.min(depth, 2)) : m));
    aiWorker.postMessage({ id, pos, depth });
  });
}
function onJoin() { const view = this.chessView && this.chessView(); return view ? { chess: view } : {}; }

module.exports = { methods, messages, onTick, onJoin };
