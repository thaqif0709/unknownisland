// The White Ram (C6): the Teeth's boss. A ram the size of a hut, white as the snow, with horns
// that curl twice. Called when the Teeth's request chain is done; it comes at nightfall to the
// high snowfield ringed with rock, and a blizzard comes with it (warmth drains fast: bring fire).
// It goes back up into the peaks at daybreak, whole again.
//
// - Its fleece takes most of every blow. It paws the snow (a line on the ground: where it will
//   charge) and charges, flattening whoever is in the way.
// - Bait its charges into rock: if it runs into a cliff or a boulder it staggers, dazed, and
//   then a blow lands full (twice over, on its skull).
// - Fire keeps it back: it won't charge a frog by a fire, a lantern or with a torch in hand.
// - Too close to charge, it hooks you with its horns (white: parry it).
// - Below half its health it bellows, the blizzard thickens, it paws less long, and every charge
//   that doesn't end in rock wheels round and comes straight back at you.
const WG = require('../shared/world-gen');
const { heightAt } = WG;

const CHARGE = { LEN: 22, W: 2.6, MS: [1100, 750], SPEED: 17, DMG: 34, HIT: 1.8 };   // red: it can't be blocked, only dodged
const HOOK = { R: 4.5, W: .9, MS: 700, DMG: 22, NEAR: 5 };   // white: too close, it hooks you with its horns (parry it)
const DAZED = [4.5, 3.2]; // seconds staggered after hitting rock
const FLEECE = .25;       // share of a blow that gets through the fleece
const GAP = [2, 1.3];     // seconds it circles between charges
const SKULL = 2;          // times a blow while it's dazed

// Is the way ahead (a step from x, z towards a) rock it would run into?
function rockAhead(island, x, z, a, step) {
  const nx = x + Math.sin(a) * step, nz = z + Math.cos(a) * step;
  if (WG.slopeAt(nx, nz).g > 1.2 || heightAt(nx, nz) - heightAt(x, z) > step * 1.1) return true;
  return island.objectsNear(nx, nz, 3).some(o => (o.type === 'rock' || o.type === 'standing' || o.type === 'crystal') && !(o.state && o.state.gone)
    && Math.hypot(o.x - nx, o.z - nz) < (o.r || .6) + 1.2);
}

module.exports = {
  id: 'ram', name: 'The White Ram', kind: 'boss_ram',
  region: 'teeth', next: 'ash',
  hp: 480,
  appear: { x: 802, z: -2994, cooldown: 60, when: island => WG.nightFactor(island.time) > .35 },   // the high snowfield, at nightfall
  leaves: island => WG.nightFactor(island.time) < .15,
  leaveSay: 'Day breaks. The blizzard blows itself out, and the White Ram goes back up into the peaks, whole again. It will come back at nightfall.',
  phases: [{ below: .5, name: 'The White Ram bellows. The blizzard thickens around it.' }],
  trophy: { relic: 'ram_horn', patch: 'ram_fleece' },
  radius: 2.5,   // (as wide as its body: the mountain-ram model, public/js/mobs/ram.js)
  weak: { fire: 1.5, silver: 1.5 },
  start: 'stalk',
  tune: { CHARGE, HOOK, DAZED, FLEECE, SKULL, GAP },
  poise: 170,
  open: ['dazed'],
  rockAhead,
  // the fleece soaks a blow up, unless it's dazed (then its skull rings)
  adjust(island, mob, dmg) { return mob.state === 'dazed' ? dmg * SKULL : dmg * FLEECE; },
  view(mob) { return mob.state === 'dazed' ? 1 : 0; },

  states: {
    // circle the frog it's after (not one by a fire), then paw the snow
    stalk(mob, island, dt, { players }) {
      const b = island.bossOf(mob);
      if (!b) return;
      const prey = island.bossTarget(b, players.filter(p => !p.warm && !island.inLight(p)));
      if (!prey) return;
      const a = Math.atan2(prey.x - mob.x, prey.z - mob.z), d = Math.hypot(prey.x - mob.x, prey.z - mob.z);
      mob.face = a;
      if (d > 14) island.bossStep(b, mob, a, Math.min(d - 14, 3.5 * dt));
      else if (d < 8 && d >= HOOK.NEAR) island.bossStep(b, mob, a + Math.PI, 2.5 * dt);
      if (d < HOOK.NEAR && mob.t > .6) {   // too close to charge: a hook of the horns
        island.mobs.telegraph(mob, { shape: 'cone', x: mob.x, z: mob.z, a, r: HOOK.R, w: HOOK.W, ms: HOOK.MS, tell: 'white' });
        return 'hook';
      }
      if (mob.t < island.bossGap(GAP[mob.phase ? 1 : 0])) return;
      const at = island.bossAim(prey, CHARGE.MS[mob.phase ? 1 : 0]), aim = Math.atan2(at.x - mob.x, at.z - mob.z);   // (bossrhythm: at where you're going)
      mob.face = aim;
      island.mobs.telegraph(mob, { shape: 'line', x: mob.x, z: mob.z, a: aim, len: CHARGE.LEN, w: CHARGE.W, ms: CHARGE.MS[mob.phase ? 1 : 0], tell: 'red' });
      mob.charge = { a: aim, left: CHARGE.LEN, hit: [], back: mob.phase ? 1 : 0 };
      return 'paw';
    },
    paw(mob) { if (mob.t * 1000 >= CHARGE.MS[mob.phase ? 1 : 0]) return 'charge'; },
    // straight along the line: flattening whoever's in the way, until the line ends or rock stops it
    charge(mob, island, dt) {
      const c = mob.charge, b = island.bossOf(mob);
      if (!c || !b) return 'stalk';
      let step = Math.min(c.left, CHARGE.SPEED * island.bossPace(mob.bossId) * dt);   // (bossspeed: faster)
      while (step > 0) {
        const s = Math.min(step, .5);
        if (rockAhead(island, mob.x, mob.z, c.a, s)) {
          island.broadcast({ t: 'bossfx', id: mob.id, k: 'slam', x: mob.x, z: mob.z });
          island.broadcast({ t: 'toast', msg: 'The White Ram slams into the rock and staggers!' });
          mob.telegraphed = null; mob.charge = null;
          return 'dazed';
        }
        mob.x += Math.sin(c.a) * s; mob.z += Math.cos(c.a) * s;
        step -= s; c.left -= s;
        for (const p of island.players.values()) {
          if (p.dead || p.under || c.hit.includes(p.id) || Math.hypot(p.x - mob.x, p.z - mob.z) > CHARGE.HIT) continue;
          c.hit.push(p.id);
          const r = island.damagePlayer(p, CHARGE.DMG, { mob });
          if (r === 'hurt') island.send(p, { t: 'toast', msg: 'The White Ram tramples you into the snow.' });
        }
      }
      if (c.left > 0) return;
      if (c.back > 0) {   // bellowing: it wheels round and charges straight back
        const prey = island.bossTarget(b, [...island.players.values()].filter(p => !p.dead && !p.warm && !island.inLight(p)));
        const a = prey ? Math.atan2(prey.x - mob.x, prey.z - mob.z) : c.a + Math.PI;
        mob.face = a;
        island.mobs.telegraph(mob, { shape: 'line', x: mob.x, z: mob.z, a, len: CHARGE.LEN, w: CHARGE.W, ms: CHARGE.MS[1], tell: 'red' });
        mob.charge = { a, left: CHARGE.LEN, hit: [], back: 0 };
        return 'paw';
      }
      mob.telegraphed = null; mob.charge = null;
      if (Math.hypot(mob.x - b.x, mob.z - b.z) > island.bossArena() * .8) {   // (run out of its snowfield: it trots back)
        const a = Math.atan2(b.x - mob.x, b.z - mob.z);
        mob.x += Math.sin(a) * 4; mob.z += Math.cos(a) * 4;
      }
      return 'stalk';
    },
    hook(mob, island) {
      if (mob.t * 1000 < HOOK.MS) return;
      for (const p of island.players.values()) {
        if (p.dead || p.under || !island.mobs.inTelegraph(mob, p.x, p.z)) continue;
        if (island.damagePlayer(p, HOOK.DMG, { mob }) === 'hurt') island.send(p, { t: 'toast', msg: 'The White Ram hooks you with its horns and flings you aside.' });
      }
      mob.telegraphed = null;
      return 'stalk';
    },
    dazed(mob) { if (mob.t >= DAZED[mob.phase ? 1 : 0]) return 'stalk'; },
  },
  onDeath(island, mob, hit) { island.bossBeaten(mob, hit); },
};
