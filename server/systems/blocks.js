// Building with blocks (task B1, flag `building`; docs/roadmap/DESIGN.md section 15). Minecraft's
// way: 1 m blocks on one grid over the whole island (server/shared/blocks.js has the rules, the
// same ones the browser's ghost uses). No owners: anyone places or breaks anything; every change is
// logged (block_log, migration 0016) for an admin's rollback (B2).
//
// this.blocks: Map 'i,k,j' -> { m, s, r, u }. Saved a chunk at a time (block_chunks), a moment after
// it changes. Everyone gets them all in the welcome (`blocks`: [[i, k, j, m, s, r, u], ...]) and
// each change as { t: 'block', set: [cell] } or { t: 'block', del: [i, k, j] }.
const WG = require('../shared/world-gen');
const B = require('../shared/blocks');
const { heightAt, SPAWN } = WG;
const { num } = require('./util');

const on = () => WG.feature('building');
const SAVE_AFTER = 2000;   // ms after a change
const THING = B.IN_WAY;   // [radius, height] of what stands in the way

// (the 10th: what grows in a plot or planter, cr { c: crop, g: days grown, w: watered today }, and
// what stands on a shelf, sh [item, ...]: farming.js, G1, and the shelf, B3)
const extra = b => (b.cr || (b.sh && b.sh.length) ? { ...(b.cr ? { cr: b.cr } : {}), ...(b.sh && b.sh.length ? { sh: b.sh } : {}) } : 0);
const wire = (c, b) => [c.i, c.k, c.j, b.m, b.s, b.r | 0, b.u ? 1 : 0, b.o ? 1 : 0, b.p || 0, extra(b)];
const saved = (c, b) => (b.c && Object.keys(b.c).length ? [...wire(c, b), b.c] : wire(c, b));
module.exports.wire = null;   // (a chest's things: kept, not sent)
const D = () => WG.RULES.BLOCKS;
const fromKey = k => { const [i, kk, j] = k.split(',').map(Number); return { i, k: kk, j }; };

const methods = {
  blocksLoad(rows) {
    this.blocks = new Map();
    for (const [, cells] of rows || []) for (const cell of cells) {
      const [i, k, j, m, s, r, u, o, pt] = cell;
      // (cells saved before the 10th value existed had a chest's things there)
      const x = cell.length >= 11 || (cell[9] && (cell[9].cr || cell[9].sh)) ? cell[9] : 0, c = cell.length >= 11 ? cell[10] : x ? null : cell[9];
      if (!B.validBlock({ m, s })) continue;
      this.blocks.set(B.key(i, k, j), { m, s, r: r | 0, u: u ? 1 : 0, o: o ? 1 : 0, p: B.DYES[pt] != null ? pt : 0,
        ...(c && typeof c === 'object' && !Array.isArray(c) ? { c } : {}), ...(x && x.cr ? { cr: x.cr } : {}), ...(x && Array.isArray(x.sh) ? { sh: x.sh } : {}) });
    }
    this.blocksDirty = new Set(); this.blockLog = []; this.blockHistory = [];
  },
  blockAt(i, k, j) { return (this.blocks && this.blocks.get(B.key(i, k, j))) || null; },
  // The highest block top within a step of (x, z), over the ground there (0 for none): how high a
  // frog standing on blocks may be (players.js).
  blockTopAt(x, z) {
    if (!on() || !this.blocks || !this.blocks.size) return 0;
    let top = -Infinity;
    for (let i = Math.floor(x - .5); i <= Math.floor(x + .5); i++) for (let j = Math.floor(z - .5); j <= Math.floor(z + .5); j++) {
      for (let k = -10; k < 120; k++) { const b = this.blockAt(i, k, j); if (b) top = Math.max(top, k + Math.max(0, ...B.lookBoxes(b).map(x => x[4]))); }
    }
    return top === -Infinity ? 0 : Math.max(0, top - heightAt(x, z));
  },
  // Indoors (B4): a block over your head (within 8 m) and something solid on at least three of your
  // four sides (within 4 m, at body height). Worked out once a second (onTick): p.indoors.
  indoors(p) {
    if (!on() || !this.blocks || !this.blocks.size || p.under || p.dead) return false;
    const feet = heightAt(p.x, p.z) + (p.stand || 0), i = Math.floor(p.x), j = Math.floor(p.z), kb = Math.floor(feet + .9);
    const solid = b => b && (B.boxes(b).length > 0);
    let roof = false;
    for (let k = Math.floor(feet + 1.3); k <= Math.floor(feet) + 8 && !roof; k++) roof = solid(this.blockAt(i, k, j));
    if (!roof) return false;
    let sides = 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let d = 0; d <= 4; d++) { const b = this.blockAt(i + di * d, kb, j + dj * d) || this.blockAt(i + di * d, kb - 1, j + dj * d); if (d > 0 && solid(b)) { sides++; break; } }
    }
    return sides >= 3;
  },
  // Where p wakes from their bed (B3), if they slept in one that's still there: { x, z, say } or null.
  bedSpot(p) {
    if (!on() || !p.bed || !this.blocks) return null;
    const [i, k, j] = p.bed, b = this.blockAt(i, k, j);
    if (!b || b.s !== 'bed') { p.bed = null; return null; }
    return { x: i + .5, z: j + .5, say: 'You wake in your bed.' };
  },
  blocksView() { return [...(this.blocks || new Map())].map(([k, b]) => wire(fromKey(k), b)); },
  // What blocks building where: the rules' world (shared/blocks.js canPlace).
  blockWorld(p) {
    const vs = this.villageSize ? this.villageSize()[0] : 0;
    const things = [];
    const cx = p.x, cz = p.z;
    for (const o of this.eachObject()) {
      const t = THING[o.type];
      if (!t || (o.state && (o.state.gone || o.state.cleared)) || Math.abs(o.x - cx) > 12 || Math.abs(o.z - cz) > 12) continue;
      things.push({ x: o.x, z: o.z, r: t[0], h: t[1] });
    }
    for (const f of this.fires) if (Math.abs(f.x - cx) < 12 && Math.abs(f.z - cz) < 12) things.push({ x: f.x, z: f.z, r: THING.fire[0], h: THING.fire[1] });
    return {
      get: (i, k, j) => this.blockAt(i, k, j), heightAt, count: this.blocks.size,
      from: { x: p.x, y: heightAt(p.x, p.z) + (p.stand || 0), z: p.z },
      zones: { spawn: SPAWN, carvings: this.carvings || [], lanterns: this.lanterns || [], board: this.board,
        village: WG.feature('settlement') && vs > 0 ? { x: WG.SETTLEMENT.fire.x, z: WG.SETTLEMENT.fire.z, r: vs } : null },
      frogs: [...this.players.values()].filter(q => !q.dead && !q.under).map(q => ({ x: q.x, z: q.z, y: heightAt(q.x, q.z) + (q.stand || 0) })),
      things,
    };
  },
  blockChanged(c, action, b, p) {
    this.blocksDirty.add(B.chunkKey(c.i, c.j));
    const e = { by: p ? p.id : null, at: Date.now(), action, cell: wire(c, b) };
    this.blockLog.push(e); this.blockHistory.push(e);   // (the history: the last day's, for a rollback)
    if (this.blockHistory.length > 20000 || (this.blockHistory[0] && e.at - this.blockHistory[0].at > 864e5)) this.blockHistory = this.blockHistory.filter(x => e.at - x.at < 864e5).slice(-20000);
    if (!this.blocksSaveAt) this.blocksSaveAt = Date.now() + SAVE_AFTER;
  },
  // An admin's /rollback name 30m: undo what that player placed and broke in the last `minutes`,
  // newest first (a block placed and still there goes; a block broken and its cell still empty comes
  // back). Returns how many cells changed.
  async blockRollback(playerId, minutes) {
    const since = Date.now() - minutes * 60000;
    let log = this.blockHistory.filter(e => e.by === playerId && e.at >= since);
    if (this.store.loadBlockLog) {   // (from before the server last started, too)
      const older = (await this.store.loadBlockLog(this.id, playerId, since)).filter(e => !log.some(x => x.at === e.at && x.cell.join() === e.cell.join()));
      log = older.concat(log);
    }
    const set = [], dels = [];
    for (const e of log.sort((a, b) => b.at - a.at)) {
      const [i, k, j, m, s] = e.cell, here = this.blockAt(i, k, j);
      if (e.action === 'place' && here && here.m === m && here.s === s) { this.blocks.delete(B.key(i, k, j)); this.blockChanged({ i, k, j }, 'rollback', here, null); dels.push([i, k, j]); }
      else if (e.action === 'break' && !here) { const b = { m, s, r: e.cell[5] | 0, u: e.cell[6] ? 1 : 0, o: 0 }; this.blocks.set(B.key(i, k, j), b); this.blockChanged({ i, k, j }, 'rollback', b, null); set.push(wire({ i, k, j }, b)); }
    }
    if (set.length || dels.length) this.broadcast({ t: 'block', set, dels });
    return set.length + dels.length;
  },
  // Put a block in (or change one) and tell everyone: for other systems (farming.js).
  blockPut(c, b, p, action = 'place') {
    this.blocks.set(B.key(c.i, c.k, c.j), b);
    this.blockChanged(c, action, b, p);
    this.broadcast({ t: 'block', set: [wire(c, b)], by: p ? p.id : null });
  },
  // Tell everyone a block changed (what grows in it, say) and save it soon, without a log line.
  blockTouched(c, b) {
    this.blocksDirty.add(B.chunkKey(c.i, c.j));
    if (!this.blocksSaveAt) this.blocksSaveAt = Date.now() + SAVE_AFTER;
    return wire(c, b);
  },
  blocksSave() {
    if (!this.blocksDirty || (!this.blocksDirty.size && !this.blockLog.length) || !this.store.saveBlocks) return this.saving;
    const chunks = [...this.blocksDirty].map(ch => [ch, []]), byChunk = new Map(chunks);
    for (const [k, b] of this.blocks) { const c = fromKey(k), ch = byChunk.get(B.chunkKey(c.i, c.j)); if (ch) ch.push(saved(c, b)); }
    const log = this.blockLog;
    this.blocksDirty = new Set(); this.blockLog = []; this.blocksSaveAt = 0;
    this.saving = this.saving.then(() => this.store.saveBlocks(this.id, chunks, log)).catch(e => {
      console.error(`[island ${this.id}] saving blocks failed:`, e.message);
      for (const [ch] of chunks) this.blocksDirty.add(ch);
      this.blockLog.unshift(...log);
      this.blocksSaveAt = Date.now() + SAVE_AFTER * 5;
    });
    return this.saving;
  },
};

const cellArgs = msg => [msg.i, msg.k, msg.j].every(v => Number.isInteger(v) && Math.abs(v) < 100000);

// Within reach of a cell (from your middle).
function nearCell(p, c) { const y = heightAt(p.x, p.z) + (p.stand || 0) + 1; return Math.hypot(c.i + .5 - p.x, c.k + .5 - y, c.j + .5 - p.z) <= B.REACH + .9; }
// The chest in cell msg that p can reach, or null.
function chestAt(isl, p, msg) {
  if (!on() || p.dead || p.under || !cellArgs(msg) || !isl.blocks) return null;
  const b = isl.blockAt(msg.i, msg.k, msg.j);
  return b && b.s === 'chest' && nearCell(p, msg) ? b : null;
}
// A door is two cells: this one and the one above (u 0) or below (u 1).
const doorPair = (c, b) => (b.s === 'door' ? [c, { i: c.i, k: c.k + (b.u ? -1 : 1), j: c.j }] : [c]);

const messages = {
  // Put the held block in cell (i, k, j): { i, k, j, r (which way: stairs, doors, windows, ladders),
  // u (a slab or stairs up top) }.
  'block-place'(p, msg) {
    if (!on() || p.dead || p.under || !cellArgs(msg) || !this.blocks) return;
    const h = this.held(p), it = h && B.parseItem(h.key);
    if (!it) return;
    const why = B.canPlace(this.blockWorld(p), msg.i, msg.k, msg.j, it.s);
    if (why) { this.send(p, { t: 'block-no', i: msg.i, k: msg.k, j: msg.j, why }); return; }
    if (!this.take(p, h.key, 1)) return;
    const turns = B.turns(it.s);
    const b = { m: it.m, s: it.s, r: turns && num(msg.r) ? ((msg.r | 0) % 4 + 4) % 4 : 0, u: (it.s === 'slab' || it.s === 'stairs') && msg.u ? 1 : 0, o: 0 };
    const c = { i: msg.i, k: msg.k, j: msg.j }, set = [[c, b]];
    if (it.s === 'door') set.push([{ i: c.i, k: c.k + 1, j: c.j }, { ...b, u: 1 }]);
    for (const [cc, bb] of set) { this.blocks.set(B.key(cc.i, cc.k, cc.j), bb); this.blockChanged(cc, 'place', bb, p); }
    this.broadcast({ t: 'block', set: set.map(([cc, bb]) => wire(cc, bb)), by: p.id });
    this.sendMe(p);
  },
  // Break the block in cell (i, k, j): it goes back into your bag (the browser counts the hits).
  'block-break'(p, msg) {
    if (!on() || p.dead || p.under || !cellArgs(msg) || !this.blocks) return;
    const b = this.blockAt(msg.i, msg.k, msg.j);
    if (!b) return;
    const y = heightAt(p.x, p.z) + (p.stand || 0) + 1;
    if (Math.hypot(msg.i + .5 - p.x, msg.k + .5 - y, msg.j + .5 - p.z) > B.REACH + .9) return;
    const gone = doorPair({ i: msg.i, k: msg.k, j: msg.j }, b).filter(c => this.blockAt(c.i, c.k, c.j));
    for (const c of gone) { const bb = this.blockAt(c.i, c.k, c.j); this.blocks.delete(B.key(c.i, c.k, c.j)); this.blockChanged(c, 'break', bb, p); }
    if (b.s === 'chest' && b.c && Object.keys(b.c).length) this.sackAt(msg.i + .5, msg.j + .5, b.c);   // (what was in it: in a sack where it stood)
    if (b.sh && b.sh.length) { const things = {}; for (const k of b.sh) things[k] = (things[k] || 0) + 1; this.sackAt(msg.i + .5, msg.j + .5, things); }   // (what stood on a shelf too)
    this.broadcast({ t: 'block', dels: gone.map(c => [c.i, c.k, c.j]), del: [msg.i, msg.k, msg.j], by: p.id });
    if (b.s !== 'plot') this.give(p, B.itemOf(b.m, b.s), 1);   // (a dug plot is only earth again)
    this.sendMe(p);
  },
  // E with a dye in hand on a block: paint it that colour (B3).
  'block-paint'(p, msg) {
    if (!on() || p.dead || p.under || !cellArgs(msg) || !this.blocks) return;
    const b = this.blockAt(msg.i, msg.k, msg.j), h = this.held(p);
    if (!b || !h || B.DYES[h.key] == null || !nearCell(p, msg)) return;
    if (b.p === h.key) return;
    if (!this.take(p, h.key, 1)) return;
    const set = [];
    for (const c of doorPair({ i: msg.i, k: msg.k, j: msg.j }, b)) { const bb = this.blockAt(c.i, c.k, c.j); if (bb) { bb.p = h.key; this.blockChanged(c, 'paint', bb, p); set.push(wire(c, bb)); } }
    this.broadcast({ t: 'block', set, by: p.id });
    this.sendMe(p);
  },
  // A chest (B3): look in (chest-open), put the held thing in (chest-put { n }), take some out
  // (chest-take { key, n }). Anyone's. It holds BLOCKS.CHEST stacks.
  'chest-open'(p, msg) { const b = chestAt(this, p, msg); if (b) this.send(p, { t: 'chest', i: msg.i, k: msg.k, j: msg.j, items: { ...(b.c || {}) } }); },
  'chest-put'(p, msg) {
    const b = chestAt(this, p, msg), h = this.held(p);
    if (!b || !h || h.key === 'bucket' || !(h.key in WG.ITEMS) || WG.itemInfo(h.key).kind === 'tool' || WG.itemInfo(h.key).kind === 'weapon') return;
    const want = Math.max(1, Math.min(this.count(p, h.key), num(msg.n) ? Math.floor(msg.n) : 1));
    const c = { ...(b.c || {}) }, stacks = o => Object.entries(o).reduce((a, [k, n]) => a + Math.ceil(n / WG.itemInfo(k).stack), 0);
    let n = want;
    while (n > 0 && stacks({ ...c, [h.key]: (c[h.key] || 0) + n }) > D().CHEST) n--;
    if (n <= 0) return this.send(p, { t: 'toast', msg: 'The chest is full.' });
    if (!this.take(p, h.key, n)) return;
    c[h.key] = (c[h.key] || 0) + n; b.c = c;
    this.blockChanged(msg, 'chest', b, p);
    this.send(p, { t: 'chest', i: msg.i, k: msg.k, j: msg.j, items: { ...c } }); this.sendMe(p);
  },
  'chest-take'(p, msg) {
    const b = chestAt(this, p, msg), key = String(msg.key || '');
    if (!b || !b.c || !b.c[key]) return;
    const n = Math.max(1, Math.min(b.c[key], num(msg.n) ? Math.floor(msg.n) : b.c[key], this.roomFor(p, key)));
    if (!(n > 0)) return this.send(p, { t: 'toast', msg: 'Your bag is full.' });
    const got = this.give(p, key, n, { sack: false });
    b.c[key] -= got; if (b.c[key] <= 0) delete b.c[key];
    this.blockChanged(msg, 'chest', b, p);
    this.send(p, { t: 'chest', i: msg.i, k: msg.k, j: msg.j, items: { ...b.c } }); this.sendMe(p);
  },
  // E on a shelf (B3): put one of what you hold on it (up to 4 things, for show), or with empty
  // hands take the last one back.
  'shelf-use'(p, msg) {
    if (!on() || p.dead || p.under || !cellArgs(msg) || !this.blocks) return;
    const b = this.blockAt(msg.i, msg.k, msg.j);
    if (!b || b.s !== 'shelf' || !nearCell(p, msg)) return;
    const h = this.held(p), sh = b.sh || [];
    if (h && h.key !== 'bucket' && h.key in WG.ITEMS) {
      if (sh.length >= 4) return this.send(p, { t: 'toast', msg: 'The shelf is full. Empty-handed, E takes the last thing back.' });
      if (!this.take(p, h.key, 1)) return;
      b.sh = [...sh, h.key];
    } else {
      if (!sh.length) return this.send(p, { t: 'toast', msg: 'Hold something and press E to put it on the shelf.' });
      const k = sh[sh.length - 1];
      if (this.give(p, k, 1, { sack: false }) < 1) return this.send(p, { t: 'toast', msg: 'Your bag is full.' });
      b.sh = sh.slice(0, -1);
    }
    this.blockChanged(msg, 'shelf', b, p);
    this.broadcast({ t: 'block', set: [wire(msg, b)], by: p.id });
    this.sendMe(p);
  },
  // E on a door: open it, or shut it (anyone's).
  'block-use'(p, msg) {
    if (!on() || p.dead || p.under || !cellArgs(msg) || !this.blocks) return;
    const b = this.blockAt(msg.i, msg.k, msg.j);
    if (!b || b.s !== 'door') return;
    const y = heightAt(p.x, p.z) + (p.stand || 0) + 1;
    if (Math.hypot(msg.i + .5 - p.x, msg.k + .5 - y, msg.j + .5 - p.z) > B.REACH + .9) return;
    const o = b.o ? 0 : 1, set = [];
    for (const c of doorPair({ i: msg.i, k: msg.k, j: msg.j }, b)) { const bb = this.blockAt(c.i, c.k, c.j); if (bb) { bb.o = o; this.blocksDirty.add(B.chunkKey(c.i, c.j)); set.push(wire(c, bb)); } }
    if (!this.blocksSaveAt) this.blocksSaveAt = Date.now() + SAVE_AFTER;
    this.broadcast({ t: 'block', set, by: p.id, door: o ? 'open' : 'shut' });
  },
};

function onTick(dt) {
  if (this.blocksSaveAt && Date.now() >= this.blocksSaveAt) this.blocksSave();
  if ((this.indoorsT = (this.indoorsT || 0) - dt) > 0) return;
  this.indoorsT = 1;
  for (const p of this.players.values()) {
    const was = !!p.indoors;
    p.indoors = this.indoors(p);
    if (p.indoors && !was && Date.now() - (p.indoorsToldAt || 0) > 60000) { p.indoorsToldAt = Date.now(); this.send(p, { t: 'toast', msg: 'Indoors: out of the rain, warm, and nothing to dread in here.' }); }
  }
}

function onJoin() { return on() ? { blocks: this.blocksView() } : {}; }

module.exports = { methods, messages, onTick, onJoin };
