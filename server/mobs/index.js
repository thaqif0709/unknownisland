// Mobs: one engine for every creature (the Stilled, the Crawler, bosses). Each kind is a
// file in this folder (see stilled.js and dummy.js), registered in KINDS below:
//
//   module.exports = {
//     kind: 'drowned', hp: 30, speed: 2.2, radius: .5,
//     weak: { fire: 3, silver: 2 },          // damage multipliers by source tag
//     start: 'idle',                         // the state a new mob starts in
//     states: { idle(mob, island, dt, ctx) { return 'stalk'; }, ... },   // return the next state, or nothing to stay
//     tick(island, dt, ctx) {},              // optional, once a tick for the whole kind (spawning, fading)
//     touch: .6,                             // optional: onTouch runs for players this close (plus radius)
//     onTouch(island, mob, p) {},            // knockdown, drag, drain warmth...
//     adjust(island, mob, dmg, tags, from) {},   // optional, before damage: returns the amount (armour, weak spots)
//     onHit(island, mob, hit) {},            // optional, after damage (before a death)
//     onDeath(island, mob, hit) {},          // optional
//     view(mob) { return extra; },           // optional small extra for the snapshot (e.g. a pose)
//   };
//
// island.mobs.spawn(kind, x, z, opts)    -> the mob ({ id, kind, x, z, face, hp, state, t, ... })
// island.mobs.hit(mob, { amount, source: ['sword', 'silver'], from: p })
// island.mobs.telegraph(mob, { shape: 'circle'|'line'|'cone', x, z, r, ms, a, len, w })   // drawn by the client
// island.mobs.of(kind)                   -> the live mobs of that kind
//
// Each tick: every kind's tick(), then every mob's current state, then touches. Clients
// get [id, kind, x, z, face, state, extra] for each mob in the snapshot ('m'), plus
// { t: 'telegraph' } and { t: 'mobhit' } messages. Docs: docs/roadmap/CONTRACTS.md section 8.
const { r2 } = require('../systems/util');
const WG = require('../shared/world-gen');
const RULES = () => WG.RULES.COMBAT2;
// (flag toughmobs) a kind's health from RULES.COMBAT.TOUGH, or null
const tough = kind => (WG.feature('toughmobs') && WG.feature('combat') && WG.RULES.COMBAT.TOUGH.HP[kind]) || null;
// (flag mobspeed) how much faster the creatures move than their own numbers say
const pace = () => (WG.feature('mobspeed') ? WG.RULES.COMBAT.MOB_SPEED : 1);
// (flag bosspoise) a boss itself (not the practice one, nor the parts it brings) is harder to stagger: RULES.BOSSES.STAGGER, or null
const stagger = mob => (WG.feature('bosspoise') && mob.bossId && mob.bossId !== 'practice' && KINDS[mob.kind] && KINDS[mob.kind].id ? WG.RULES.BOSSES.STAGGER : null);
const c2 = () => WG.feature('combat2') && WG.feature('combat');   // ("Read the Tide": poise, cracks, reeling; systems/combat2.js)

const KINDS = {};
for (const name of ['stilled', 'dummy', 'crawler', 'leaning', 'hung', 'frozen']) {
  const def = require(`./${name}`);
  if (!def.kind || !def.states || !def.states[def.start || 'idle']) throw new Error(`mobs/${name}.js: needs kind, states and a start state`);
  KINDS[def.kind] = def;
}
// the night folk (flag nightfolk): four kinds from one file
for (const def of require('./nightfolk').defs) KINDS[def.kind] = def;
// and every boss (C0): a boss file is a mob definition too (server/bosses/)
const BOSSY = new Set();   // a boss and the parts it brings (they have the boss's own bar, not one over their heads)
for (const b of Object.values(require('../bosses').BOSSES)) { KINDS[b.kind] = b; BOSSY.add(b.kind); for (const k of b.kinds || []) { KINDS[k.kind] = k; BOSSY.add(k.kind); } }

class Mobs {
  constructor(island) {
    this.island = island;
    this.list = [];
    this.nextId = 1;
    this.kindState = {};   // per kind, for its tick() (timers and such)
  }
  static def(kind) { return KINDS[kind] || null; }   // a kind's definition (P6: its radius, for hitting it)
  static kinds() { return Object.keys(KINDS); }
  def(kind) { return KINDS[kind]; }
  of(kind) { return this.list.filter(m => m.kind === kind && !m.gone); }
  byId(id) { return this.list.find(m => m.id === id && !m.gone) || null; }
  stateOf(kind) { return this.kindState[kind] || (this.kindState[kind] = {}); }

  spawn(kind, x, z, opts = {}) {
    const def = KINDS[kind];
    if (!def) throw new Error(`no mob kind "${kind}"`);
    const hp = opts.hp ?? tough(kind) ?? def.hp ?? 1;
    const mob = { face: 0, ...opts, id: this.nextId++, kind, x, z, hp, maxHp: hp, state: opts.state || def.start || 'idle', t: 0 };
    this.list.push(mob);
    return mob;
  }
  remove(mob) { mob.gone = true; }

  // Damage: the amount times every matching weakness. At 0 hp the mob dies; otherwise a
  // kind with a 'stagger' state staggers.
  hit(mob, { amount = 0, source = [], from = null } = {}) {
    if (!mob || mob.gone || mob.dead) return 0;
    const def = KINDS[mob.kind], tags = [].concat(source);
    let dmg = amount;
    for (const tag of tags) if (def.weak && def.weak[tag]) dmg *= def.weak[tag];
    if (def.adjust) dmg = Math.max(0, def.adjust(this.island, mob, dmg, tags, from));
    mob.hp = Math.max(0, mob.hp - dmg);
    mob.hitAt = Date.now();
    const hit = { amount: dmg, source: tags, from };
    if (def.onHit) def.onHit(this.island, mob, hit);
    if (c2() && from && dmg > 0 && mob.hp > 0) this.poise(mob, dmg * (tags.includes('heavy') ? RULES().POISE.HEAVY : 1) * RULES().POISE.HIT);
    this.island.broadcast({ t: 'mobhit', id: mob.id, hp: r2(mob.hp), max: mob.maxHp ?? def.hp, dmg: r2(dmg), ...(c2() ? { poise: r2(mob.poise || 0), pmax: r2(this.poiseMax(mob)), crack: this.cracked(mob) ? 1 : 0 } : {}) });
    if (mob.hp <= 0) {
      mob.dead = true;
      if (def.onDeath) def.onDeath(this.island, mob, hit);
      mob.gone = true;
    } else if (def.states.stagger) this.setState(mob, 'stagger');
    return dmg;
  }

  // ---- poise, cracks and reeling ("Read the Tide", flag combat2) ----
  // How much poise a creature has (a boss's own `poise`, else a share of its health).
  poiseMax(mob) { const def = KINDS[mob.kind], P = RULES().POISE, S = stagger(mob); return (def.poise || (mob.maxHp ?? def.hp ?? 10) * (def.id ? P.BOSS : P.MOB)) * (S ? S.POISE : 1); }
  cracked(mob) { return (mob.crackUntil || 0) > Date.now(); }
  reeling(mob) { return (mob.reelUntil || 0) > Date.now() || this.cracked(mob); }
  // Poise taken off a creature (a blow, a parry); full, it cracks. Not in a state it's already
  // open in (the Keeper kneeling, the Ram dazed...: its kind's `open` states), nor helpers (hp 1e6 stones).
  poise(mob, amount) {
    const def = KINDS[mob.kind];
    if (def.noPoise || (def.open || []).includes(mob.state) || this.cracked(mob) || mob.hp <= 0) return;
    mob.poise = (mob.poise || 0) + amount; mob.poiseAt = Date.now();
    if (mob.poise < this.poiseMax(mob)) return;
    mob.poise = this.poiseMax(mob);
    const S = stagger(mob), crack = RULES().CRACK.TIME * (S ? S.TIME : 1);
    mob.crackUntil = Date.now() + crack * 1000;
    mob.telegraphed = null;
    this.island.broadcast({ t: 'cfx', k: 'crack', id: mob.id, x: r2(mob.x), z: r2(mob.z), ms: crack * 1000 });
  }
  // A parry or the lantern: it reels for `s` seconds, its attack lost.
  reel(mob, s) { const S = stagger(mob); if (S) s *= S.TIME; mob.reelUntil = Math.max(mob.reelUntil || 0, Date.now() + s * 1000); mob.telegraphed = null; }

  // A warning drawn on the ground before an attack lands: a circle, a line or a cone. `tell`:
  // 'white' (it can be guarded and parried) or 'red' (it can't: roll), flag combat2.
  telegraph(mob, { shape = 'circle', x = mob.x, z = mob.z, r = 2, ms = 800, a = mob.face, len = 0, w = 0, tell = 'white' } = {}) {
    const tg = { shape, x: r2(x), z: r2(z), r: r2(r), ms, a: r2(a), len: r2(len), w: r2(w), tell };
    mob.telegraphed = { ...tg, until: Date.now() + ms };
    this.island.broadcast({ t: 'telegraph', id: mob.id, ...tg });
    return mob.telegraphed;
  }
  // Is (x, z) inside the mob's last telegraph? (for resolving the strike it warned about)
  inTelegraph(mob, x, z) {
    const g = mob.telegraphed;
    if (!g) return false;
    const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz);
    if (g.shape === 'circle') return d <= g.r;
    const along = dx * Math.sin(g.a) + dz * Math.cos(g.a);
    if (g.shape === 'line') return along >= 0 && along <= g.len && Math.abs(dx * Math.cos(g.a) - dz * Math.sin(g.a)) <= g.w / 2;
    if (g.shape === 'cone') { let da = Math.atan2(dx, dz) - g.a; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; return d <= g.r && Math.abs(da) <= (g.w || .6); }
    return false;
  }

  // While it reels or is cracked it does nothing; when that ends it picks up again from its kind's
  // `recover` state (or its first), its poise empty after a crack. Poise ebbs when you stop hitting.
  reelHold(mob, def, dt) {
    const now = Date.now();
    if (mob.poise && now - (mob.poiseAt || 0) > RULES().POISE.REST * 1000) mob.poise = Math.max(0, mob.poise - RULES().POISE.DECAY * dt);
    if ((mob.reelUntil || 0) > now || (mob.crackUntil || 0) > now) return true;
    if (mob.reelUntil || mob.crackUntil) {
      if (mob.crackUntil) mob.poise = 0;
      mob.reelUntil = mob.crackUntil = 0;
      const back = def.states.recover ? 'recover' : def.start || 'idle';
      if (def.states[back] && !(def.open || []).includes(mob.state)) this.setState(mob, back);
    }
    return false;
  }

  setState(mob, state) {
    if (!KINDS[mob.kind].states[state]) throw new Error(`mob kind ${mob.kind} has no state "${state}"`);
    mob.state = state; mob.t = 0;
  }

  // (toughmobs) hurt but left alone a while (TOUGH.MEND.AFTER s), a creature mends itself
  mend(mob, dt, now = Date.now()) {
    if (!(mob.hp < mob.maxHp) || !tough(mob.kind)) return;
    const M = WG.RULES.COMBAT.TOUGH.MEND;
    if (now - (mob.hitAt || 0) > M.AFTER * 1000) mob.hp = Math.min(mob.maxHp, mob.hp + M.RATE * dt);
  }

  update(dt, lights) {
    const isl = this.island;
    const ctx = { lights, now: Date.now(), players: [...isl.players.values()].filter(p => !p.dead && !isl.watching(p)) };
    for (const kind of Object.keys(KINDS)) if (KINDS[kind].tick) KINDS[kind].tick(isl, dt, ctx);
    for (const mob of this.list) {
      if (mob.gone) continue;
      const def = KINDS[mob.kind];
      this.mend(mob, dt, ctx.now);
      if (c2() && this.reelHold(mob, def, dt)) continue;   // reeling from a parry, stunned by the lantern, or cracked: it stands there
      mob.t += dt;
      const next = def.states[mob.state](mob, isl, dt, ctx);
      if (next && next !== mob.state && !mob.gone) this.setState(mob, next);
      if (def.onTouch && def.touch != null && !mob.gone) {
        for (const p of ctx.players) if (Math.hypot(p.x - mob.x, p.z - mob.z) < (def.radius || .5) + def.touch) def.onTouch(isl, mob, p);
      }
    }
    this.list = this.list.filter(m => !m.gone);
  }

  // For the snapshot: [id, kind, x, z, face, state, extra?, health?]. health (flag mobbars): an
  // ordinary creature's health, 0-1, for the bar over its head (extra is then null if it has none).
  snap() {
    const bars = WG.feature('mobbars');
    return this.list.map(m => {
      const def = KINDS[m.kind], row = [m.id, m.kind, r2(m.x), r2(m.z), r2(m.face), m.state];
      if (def.view) row.push(def.view(m));
      if (bars && !BOSSY.has(m.kind) && m.maxHp > 0 && m.maxHp < 1e5) { if (row.length === 6) row.push(null); row.push(r2(m.hp / m.maxHp)); }
      return row;
    });
  }
}

module.exports = { Mobs, KINDS, pace };
