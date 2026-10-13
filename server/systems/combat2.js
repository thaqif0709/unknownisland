// "Read the Tide" (flag combat2, with combat): the fighting revamp. See RULES.COMBAT2.
//
// - Tells: every telegraphed blow is white (it can be guarded) or red (it can't: roll).
// - Guard: { t: 'guard', on } (right mouse, or the guard key). A white blow on a guard costs
//   energy instead of health (GUARD.COST a point); run dry and the guard breaks (you're stunned
//   GUARD.BREAK s). A red blow breaks it at once and lands.
// - Parry: guard raised within PARRY.WINDOW s before a white blow lands: no damage, the creature
//   reels for PARRY.REEL s and loses a share of its poise, and your next blow is a riposte.
// - Perfect roll: a roll (combat.js) started within PERFECT.WINDOW s before a blow lands.
// - Poise and cracks (server/mobs/index.js): blows fill a creature's poise; full, it cracks and
//   a heavy blow is a finisher (combat.js strike).
// - Glow (p.glow, 0-100): from hits, parries, perfect rolls and finishers; it ebbs out of a
//   fight. { t: 'lantern' } spends GLOW.BURST of it on a burst of light round you: everything in
//   it reels, takes light and fire damage (the Stilled and the Tidewife's kelp hate it).
// Every answer is told to everyone as { t: 'cfx', k, x, z, p (player), id (creature) }.
const WG = require('../shared/world-gen');
const { RULES } = WG;
const { r2 } = require('./util');

const on = () => WG.feature('combat2') && WG.feature('combat');
const C = () => RULES.COMBAT2;
const LAG = () => RULES.COMBAT.LAG;

const methods = {
  c2on() { return on(); },
  glowAdd(p, n) {
    if (!on()) return;
    p.glow = Math.max(0, Math.min(100, (p.glow || 0) + n));
    p.glowAt = Date.now();
    this.send(p, { t: 'glow', v: r2(p.glow) });
  },
  // A creature's blow about to land on p (its telegraph says white or red): how p answers it.
  // 'perfect' (a perfect roll), 'parried', 'blocked', or null (it lands, or an ordinary roll
  // dodges it as before).
  answerBlow(p, amount, mob) {
    if (!on() || p.dead || this.downed(p)) return null;
    const now = Date.now(), K = C(), slack = LAG() * 1000, tell = (mob.telegraphed && mob.telegraphed.tell) || 'white';
    const fx = k => this.broadcast({ t: 'cfx', k, p: p.id, id: mob.id, x: r2(p.x), z: r2(p.z) });
    if (this.dodging(p) && now - (p.lastDodgeAt || 0) <= K.PERFECT.WINDOW * 1000 + slack) {
      this.glowAdd(p, K.PERFECT.GLOW); fx('perfect'); this.send(p, { t: 'toast', msg: 'You roll clear, just in time.' }); return 'perfect';
    }
    if (!p.guarding || this.dodging(p)) return null;
    if (tell === 'red') { this.guardBreak(p, mob); return null; }   // can't be blocked: it lands
    if (now - (p.guardAt || 0) <= K.PARRY.WINDOW * 1000 + slack) {
      this.mobs.reel(mob, K.PARRY.REEL);
      this.mobs.poise(mob, this.mobs.poiseMax(mob) * K.PARRY.POISE);
      p.riposteUntil = now + K.PARRY.RIPOSTE_TIME * 1000;
      this.glowAdd(p, K.PARRY.GLOW); fx('parry'); return 'parried';
    }
    const cost = amount * K.GUARD.COST;
    if (p.energy >= cost) { p.energy -= cost; this.sendMe(p); fx('block'); return 'blocked'; }
    p.energy = 0; this.guardBreak(p, mob); return null;
  },
  guardBreak(p, mob) {
    p.guarding = false;
    p.guardBrokenUntil = Date.now() + C().GUARD.BREAK * 1000;
    this.broadcast({ t: 'guard', id: p.id, on: false });
    this.broadcast({ t: 'cfx', k: 'break', p: p.id, id: mob ? mob.id : 0, x: r2(p.x), z: r2(p.z) });
  },
  // The lantern burst: GLOW.BURST of your Glow, a ring of light round you.
  lanternBurst(p) {
    const K = C().GLOW;
    if (!on() || p.dead || this.downed(p) || p.knockedUntil > Date.now() || (p.glow || 0) < K.BURST) return;
    this.glowAdd(p, -K.BURST);
    this.broadcast({ t: 'burst', k: 'lantern', x: r2(p.x), z: r2(p.z), r: K.BURST_R, under: p.under || 0, p: p.id });
    for (const m of [...this.mobs.list]) {
      if (m.gone || m.dead || (m.under || m.cave || null) !== (p.under || null)) continue;
      const def = this.mobs.constructor.def(m.kind), r = (def && def.radius) || .5;
      if (Math.hypot(m.x - p.x, m.z - p.z) > K.BURST_R + r) continue;
      this.mobs.hit(m, { amount: K.BURST_DMG, source: ['light', 'fire', 'lantern'], from: p });
      if (!m.gone && !m.dead) this.mobs.reel(m, K.STUN);
    }
  },
};

const messages = {
  guard(p, { on: up }) {
    if (!on()) return;
    const h = this.held(p);
    const now = Date.now(), want = !!up && !p.dead && !this.downed(p) && !(p.knockedUntil > now) && !((p.guardBrokenUntil || 0) > now) && WG.guardsWith(h && h.key);   // (weaponguard: a sword, the spear or the club; armedonly: never a tool)
    if (want === !!p.guarding) return;
    p.guarding = want;
    if (want) p.guardAt = now;
    this.broadcast({ t: 'guard', id: p.id, on: want }, p);
  },
  lantern(p) { this.lanternBurst(p); },
};

// Glow ebbs out of a fight (no creature within 25 m for a few seconds).
function onTick(dt) {
  if (!on()) return;
  const now = Date.now();
  for (const p of this.players.values()) {
    if (!p.glow || now - (p.glowAt || 0) < 6000) continue;
    if (this.mobs.list.some(m => !m.gone && Math.hypot(m.x - p.x, m.z - p.z) < 25)) continue;
    const before = Math.round(p.glow);
    p.glow = Math.max(0, p.glow - C().GLOW.DRAIN * dt);
    if (Math.round(p.glow) !== before && Math.round(p.glow) % 5 === 0) this.send(p, { t: 'glow', v: r2(p.glow) });
  }
}

function onJoin(p) { p.glow = p.glow || 0; return on() ? { glow: 0 } : {}; }

module.exports = { methods, messages, onTick, onJoin };
