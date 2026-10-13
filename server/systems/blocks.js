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

const wire = (c, b) => [c.i, c.k, c.j, b.m, b.s, b.r | 0, b.u ? 1 : 0];
const fromKey = k => { const [i, kk, j] = k.split(',').map(Number); return { i, k: kk, j }; };

const methods = {
  blocksLoad(rows) {
    this.blocks = new Map();
    for (const [, cells] of rows || []) for (const [i, k, j, m, s, r, u] of cells) if (B.MATS[m] && B.SHAPES.includes(s)) this.blocks.set(B.key(i, k, j), { m, s, r: r | 0, u: u ? 1 : 0 });
    this.blocksDirty = new Set(); this.blockLog = [];
  },
  blockAt(i, k, j) { return (this.blocks && this.blocks.get(B.key(i, k, j))) || null; },
  // The highest block top within a step of (x, z), over the ground there (0 for none): how high a
  // frog standing on blocks may be (players.js).
  blockTopAt(x, z) {
    if (!on() || !this.blocks || !this.blocks.size) return 0;
    let top = -Infinity;
    for (let i = Math.floor(x - .5); i <= Math.floor(x + .5); i++) for (let j = Math.floor(z - .5); j <= Math.floor(z + .5); j++) {
      for (let k = -10; k < 120; k++) { const b = this.blockAt(i, k, j); if (b) top = Math.max(top, k + Math.max(...B.boxes(b).map(x => x[4]))); }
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
    this.blockLog.push({ by: p ? p.id : null, at: Date.now(), action, cell: wire(c, b) });
    if (!this.blocksSaveAt) this.blocksSaveAt = Date.now() + SAVE_AFTER;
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

const messages = {
  // Put the held block in cell (i, k, j): { i, k, j, r (stairs: which way), u (slab or stairs up top) }.
  'block-place'(p, msg) {
    if (!on() || p.dead || p.under || !cellArgs(msg) || !this.blocks) return;
    const h = this.held(p), it = h && B.parseItem(h.key);
    if (!it) return;
    const why = B.canPlace(this.blockWorld(p), msg.i, msg.k, msg.j);
    if (why) { this.send(p, { t: 'block-no', i: msg.i, k: msg.k, j: msg.j, why }); return; }
    if (!this.take(p, h.key, 1)) return;
    const b = { m: it.m, s: it.s, r: it.s === 'stairs' && num(msg.r) ? ((msg.r | 0) % 4 + 4) % 4 : 0, u: it.s !== 'block' && msg.u ? 1 : 0 };
    const c = { i: msg.i, k: msg.k, j: msg.j };
    this.blocks.set(B.key(c.i, c.k, c.j), b);
    this.blockChanged(c, 'place', b, p);
    this.broadcast({ t: 'block', set: [wire(c, b)], by: p.id });
    this.sendMe(p);
  },
  // Break the block in cell (i, k, j): it goes back into your bag (the browser counts the hits).
  'block-break'(p, msg) {
    if (!on() || p.dead || p.under || !cellArgs(msg) || !this.blocks) return;
    const b = this.blockAt(msg.i, msg.k, msg.j);
    if (!b) return;
    const y = heightAt(p.x, p.z) + (p.stand || 0) + 1;
    if (Math.hypot(msg.i + .5 - p.x, msg.k + .5 - y, msg.j + .5 - p.z) > B.REACH + .9) return;
    const c = { i: msg.i, k: msg.k, j: msg.j };
    this.blocks.delete(B.key(c.i, c.k, c.j));
    this.blockChanged(c, 'break', b, p);
    this.broadcast({ t: 'block', del: [c.i, c.k, c.j], by: p.id });
    this.give(p, B.itemOf(b.m, b.s), 1);
    this.sendMe(p);
  },
};

function onTick() {
  if (this.blocksSaveAt && Date.now() >= this.blocksSaveAt) this.blocksSave();
}

function onJoin() { return on() ? { blocks: this.blocksView() } : {}; }

module.exports = { methods, messages, onTick, onJoin };
