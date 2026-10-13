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

const wire = (c, b) => [c.i, c.k, c.j, b.m, b.s, b.r | 0, b.u ? 1 : 0, b.o ? 1 : 0];
const fromKey = k => { const [i, kk, j] = k.split(',').map(Number); return { i, k: kk, j }; };

const methods = {
  blocksLoad(rows) {
    this.blocks = new Map();
    for (const [, cells] of rows || []) for (const [i, k, j, m, s, r, u, o] of cells) if (B.validBlock({ m, s })) this.blocks.set(B.key(i, k, j), { m, s, r: r | 0, u: u ? 1 : 0, o: o ? 1 : 0 });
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
  blocksSave() {
    if (!this.blocksDirty || (!this.blocksDirty.size && !this.blockLog.length) || !this.store.saveBlocks) return this.saving;
    const chunks = [...this.blocksDirty].map(ch => [ch, []]), byChunk = new Map(chunks);
    for (const [k, b] of this.blocks) { const c = fromKey(k), ch = byChunk.get(B.chunkKey(c.i, c.j)); if (ch) ch.push(wire(c, b)); }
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
    const turns = it.s !== 'block' && it.s !== 'slab' && it.s !== 'fence';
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
    this.broadcast({ t: 'block', dels: gone.map(c => [c.i, c.k, c.j]), del: [msg.i, msg.k, msg.j], by: p.id });
    this.give(p, B.itemOf(b.m, b.s), 1);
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

function onTick() {
  if (this.blocksSaveAt && Date.now() >= this.blocksSaveAt) this.blocksSave();
}

function onJoin() { return on() ? { blocks: this.blocksView() } : {}; }

module.exports = { methods, messages, onTick, onJoin };
