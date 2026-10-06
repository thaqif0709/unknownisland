// The Keeper of Steps (C3): the Stairs' boss. A giant of old stone, mossed and cracked, that kept
// the terraces when the village on the steps was lived in. Called when the Stairs' request chain
// is done; it comes at dusk to the village's terrace, among the old walls, and walks back into
// the hillside at daybreak, whole again.
//
// - Its stone takes most of every blow. It strides after a frog and stamps (a ring on the
//   ground), or sweeps its arm through whoever is close in front of it (a cone).
// - Four carved stones stand round the village (keeper_stone, its helpers), each with one of
//   its marks; the mark glowing on its back is one of them. Strike the stone with the same mark
//   and it sinks to its knees: then blows land full. Strike the wrong one and the ground bucks
//   under you. Each time it rises, its mark changes. (The carving stones' ripple memory game
//   teaches the marks.)
// - Below half its health it grinds up to its full height: it stamps sooner and kneels less long.
const WG = require('../shared/world-gen');
const { r2 } = require('../systems/util');

const MARKS = 4;                 // marks on the stones (and the one on its back)
const STONE_R = 12;              // the carved stones stand this far from the middle
const STOMP = { R: 4, MS: [1500, 1050], DMG: 28 };
const SWEEP = { R: 5.5, W: .9, MS: [1100, 850], DMG: 22 };
const KNEEL = [9, 6];            // seconds on its knees
const STONE = .25;               // share of a blow that gets through, standing
const WRONG = 15;                // the wrong stone: what the ground bucking takes from you
const STRIDE = [2, 2.6];         // m/s

const stoneDef = {
  kind: 'keeper_stone', hp: 1e6, radius: .9, start: 'stand',
  states: { stand(stone) { if (stone.home) { stone.x = stone.home.x; stone.z = stone.home.z; } } },   // (blows don't shift it)
  adjust() { return 0; },        // (stone: a blow only counts as touching it)
  view(stone) { return stone.mark; },
  onHit(island, stone, hit) {
    const b = island.bossState && island.bossState.get('keeper'), mob = b && b.mob, p = hit.from;
    if (!mob || mob.gone || mob.state === 'kneel') return;
    if (Date.now() - (stone.touchedAt || 0) < 1200) return;   // (one touch at a time)
    stone.touchedAt = Date.now();
    if (stone.mark === mob.mark) {
      island.broadcast({ t: 'toast', msg: 'The mark on the stone flares to match its back. The Keeper of Steps sinks to its knees!' });
      island.broadcast({ t: 'bossfx', id: mob.id, k: 'slam', x: mob.x, z: mob.z });
      mob.telegraphed = null;
      island.mobs.setState(mob, 'kneel');
      return;
    }
    island.broadcast({ t: 'bossfx', id: mob.id, k: 'slam', x: stone.x, z: stone.z });
    if (p && !p.dead) {
      const r = island.damagePlayer(p, WRONG);
      if (r === 'hurt') island.send(p, { t: 'toast', msg: 'Wrong mark. The Keeper’s back burns brighter, and the ground bucks under you.' });
    }
  },
};
// The stones round the village, each with its own mark (in a new order each time it comes).
function raiseStones(island, b) {
  const order = [0, 1, 2, 3].sort(() => Math.random() - .5);
  b.stones = order.map((mark, i) => {
    const a = i * Math.PI / 2 + .4;
    const s = island.mobs.spawn('keeper_stone', r2(b.x + Math.sin(a) * STONE_R), r2(b.z + Math.cos(a) * STONE_R), { bossId: b.id });
    s.mark = mark; s.face = a + Math.PI; s.home = { x: s.x, z: s.z };
    return s.id;
  });
}
function sinkStones(island, b) { for (const id of b.stones || []) { const s = island.mobs.byId(id); if (s) island.mobs.remove(s); } b.stones = []; }
const newMark = was => { let m; do m = Math.floor(Math.random() * MARKS); while (m === was); return m; };

module.exports = {
  id: 'keeper', name: 'The Keeper of Steps', kind: 'boss_keeper',
  region: 'stair', next: 'wood',
  hp: 440,
  appear: { x: 188, z: -1338, cooldown: 60, when: island => WG.nightFactor(island.time) > .2 },   // the village terrace, at dusk
  leaves: island => WG.nightFactor(island.time) < .1,
  leaveSay: 'Day comes. The Keeper of Steps walks back into the hillside, whole again. It will come back at dusk.',
  phases: [{ below: .5, name: 'The Keeper of Steps grinds up to its full height. The ground shakes.' }],
  trophy: { relic: 'keeper_mark', patch: 'keeper_chip' },
  kinds: [stoneDef],
  radius: 1.8,
  start: 'stride',
  tune: { MARKS, STONE_R, STOMP, SWEEP, KNEEL, STONE, WRONG },
  onAppear(island, b, mob) { raiseStones(island, b); if (mob) mob.mark = newMark(-1); },
  onGone(island, b) { sinkStones(island, b); },
  // stone takes most of a blow, unless it's on its knees
  adjust(island, mob, dmg) { return mob.state === 'kneel' ? dmg : dmg * STONE; },
  view(mob) { return (mob.mark ?? 0) + (mob.state === 'kneel' ? 10 : 0); },   // the mark on its back (+10 kneeling)

  states: {
    // stride after a frog, then stamp where they stand, or sweep if they're close in front
    stride(mob, island, dt, { players }) {
      const b = island.bossOf(mob);
      if (!b) return;
      if (mob.mark == null) mob.mark = newMark(-1);
      const prey = island.bossTarget(b, players);
      if (!prey) return;
      const a = Math.atan2(prey.x - mob.x, prey.z - mob.z), d = Math.hypot(prey.x - mob.x, prey.z - mob.z), ph = mob.phase ? 1 : 0;
      mob.face = a;
      if (d > 3) island.bossStep(b, mob, a, Math.min(d - 3, STRIDE[ph] * dt));
      if (mob.t < (ph ? 2 : 2.8)) return;
      if (d < SWEEP.R - .5) {
        island.mobs.telegraph(mob, { shape: 'cone', x: mob.x, z: mob.z, a, r: SWEEP.R, w: SWEEP.W, ms: SWEEP.MS[ph] });
        return 'sweep';
      }
      island.mobs.telegraph(mob, { shape: 'circle', x: prey.x, z: prey.z, r: STOMP.R, ms: STOMP.MS[ph] });
      return 'stamp';
    },
    stamp(mob, island) {
      if (mob.t * 1000 < STOMP.MS[mob.phase ? 1 : 0]) return;
      const g = mob.telegraphed;
      for (const p of island.players.values()) {
        if (p.dead || p.under || !island.mobs.inTelegraph(mob, p.x, p.z)) continue;
        if (island.damagePlayer(p, STOMP.DMG) === 'hurt') island.send(p, { t: 'toast', msg: 'The Keeper’s foot comes down on you like a falling wall.' });
      }
      if (g) island.broadcast({ t: 'bossfx', id: mob.id, k: 'slam', x: g.x, z: g.z });
      mob.telegraphed = null;
      return 'stride';
    },
    sweep(mob, island) {
      if (mob.t * 1000 < SWEEP.MS[mob.phase ? 1 : 0]) return;
      for (const p of island.players.values()) {
        if (p.dead || p.under || !island.mobs.inTelegraph(mob, p.x, p.z)) continue;
        if (island.damagePlayer(p, SWEEP.DMG) === 'hurt') island.send(p, { t: 'toast', msg: 'A stone arm sweeps you off your feet.' });
      }
      mob.telegraphed = null;
      return 'stride';
    },
    // on its knees: blows land full, until it rises with a new mark
    kneel(mob, island) {
      if (mob.t < KNEEL[mob.phase ? 1 : 0]) return;
      mob.mark = newMark(mob.mark);
      island.broadcast({ t: 'toast', msg: 'The Keeper of Steps rises. A different mark burns on its back.' });
      return 'stride';
    },
  },
  onDeath(island, mob, hit) { island.bossBeaten(mob, hit); },
};
