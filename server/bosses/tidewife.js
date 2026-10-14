// The Tidewife (C1): the Landing's boss, a great crab wearing a wreck for a shell, hung with
// kelp. Called when the Landing's request chain is done; she comes up onto the east sand at the
// lowest tide and goes back down when the tide turns, whole again, so she has to be beaten
// within one low tide. Beating her opens the Stairs.
//
// - Kelp: while it hangs on her, blows only scratch her (KELP_TAKES of them gets through), but
//   fire burns it: KELP of fire damage and it's gone, for the rest of that fight.
// - Her shell takes only part of a blow (SHELL); when she REARS up, her barnacle eyes are
//   open and a blow there hits EYES times as hard, until she crashes down around herself.
// - She snaps her pincer at whoever is close (a cone; white: it can be parried), and throws
//   wreckage at whoever isn't (a circle where they stand; red). Torn free (below half her
//   health) she's quicker: the pincer comes twice, beams fall on everyone in the arena and
//   round them, and every crash throws out a wider wave after it (red).
const Caves = require('../shared/caves');

const LOW = -2.5, TURNS = -1.5;   // she comes with the tide below LOW, and goes when it's rising past TURNS
const KELP = 40, KELP_TAKES = .35, SHELL = .6, EYES = 2.5;
// (harder, with flag combat2's tells: white blows can be parried, red ones only rolled through)
const CLAW = { R: 4.6, W: .85, MS: [800, 650], DMG: 24 };            // white: her pincer snaps across in front
const CLAW2 = { R: 4.6, W: .85, MS: 520, DMG: 20 };                  // torn free: the other pincer, straight after (white)
const THROW = { R: 2.4, MS: [1200, 1000], DMG: 18, EXTRA: 2 };       // red: a beam of the wreck where you stand (torn free: more, round you)
const REAR = { R: 4.2, MS: [1900, 1500], DMG: 30 };                  // red: she rears up and crashes down
const SURGE = { R: 7.5, MS: 650, DMG: 18 };                          // red, torn free: the wave her crash throws out, wider
const GAP = [2.2, 1.4], RECOVER = [1, .65];                          // seconds between attacks, and after one
const WAKE_S = 4.2;   // woken where she sleeps (flag settlement): she heaves up out of the sand this long before she comes for you (mobs/tidewife.js wakePose)
const tideNow = island => Caves.tideLevel(island.time);
const tideRising = island => Caves.tideLevel((island.time + .005) % 1) > tideNow(island);

module.exports = {
  id: 'tidewife', name: 'The Tidewife', kind: 'boss_tidewife',
  region: 'landing', next: 'stair',
  hp: 520,
  poise: 150,   // (flag combat2: a full bar cracks her, and a heavy blow is a finisher)
  appear: { x: 140, z: -40, cooldown: 30, when: island => tideNow(island) < LOW },   // the east sand, at the lowest tide
  leaves: island => tideRising(island) && tideNow(island) > TURNS,
  leaveSay: 'The tide turns. The Tidewife sinks back into the sea, whole again. She will come at the next lowest tide.',
  phases: [{ below: .5, name: 'The Tidewife tears free of the wreck! She’s quicker now.' }],
  // Asleep on the west shore (flag settlement, RULES.BOSSES.DORMANT): what E there says
  dormantLook: 'An old wreck, half sunk in the sand. Its two lanterns are cold.',
  dormantEarly: 'You pour in oil, but the wick will not take. Not yet.',
  dormantNeed: 'Its lanterns are dark. They need lamp oil.',
  dormantLit: 'The wick catches. Both lanterns flare... and the wreck moves.',
  dormantSay: 'The Tidewife sinks back into the sand. Her lanterns go dark.',
  trophy: { relic: 'tidewife_eye', patch: 'tidewife_shell' },
  radius: 1.8,
  start: 'stalk',
  // (numbers for the tests and the Hidden Pages)
  tune: { LOW, TURNS, KELP, KELP_TAKES, SHELL, EYES, WAKE_S, CLAW, CLAW2, THROW, REAR, SURGE, GAP, RECOVER },

  // Kelp, shell and eyes: how much of a blow gets through.
  adjust(island, mob, dmg, tags) {
    if (mob.kelp == null) mob.kelp = KELP;
    if (mob.state === 'rear') return dmg * EYES;   // the barnacle eyes, open while she rears
    if (mob.kelp > 0 && tags.includes('lantern')) { mob.kelp = 0; island.broadcast({ t: 'toast', msg: 'The lantern’s light burns the Tidewife’s kelp away!' }); }
    if (mob.kelp > 0) {
      if (!tags.includes('fire')) return dmg * KELP_TAKES;
      mob.kelp = Math.max(0, mob.kelp - dmg);
      if (mob.kelp <= 0) island.broadcast({ t: 'toast', msg: 'The Tidewife’s kelp burns away!' });
    }
    return dmg * SHELL;
  },
  view(mob) { return (mob.kelp == null || mob.kelp > 0) ? 1 : 0; },   // kelp still on her (for drawing it)

  states: {
    // woken on her shore: she rises out of the sand, lanterns flaring, claws bursting up (drawn by the client), then stalks
    wake(mob) { if (mob.t >= WAKE_S) return 'stalk'; },
    // sidle after the nearest frog; a short breath between attacks (shorter once she's torn free)
    stalk(mob, island, dt, { players }) {
      const b = island.bossOf(mob), near = b && island.bossTarget(b, players), ph = mob.phase ? 1 : 0;
      if (!near) return;
      const d = Math.hypot(near.x - mob.x, near.z - mob.z);
      mob.face = Math.atan2(near.x - mob.x, near.z - mob.z);
      if (d > 4.5) island.bossStep(b, mob, mob.face, (ph ? 2.6 : 1.8) * dt);
      if (mob.t < island.bossGap(GAP[ph])) return;
      mob.moves = (mob.moves || 0) + 1;
      if (mob.moves % (ph ? 3 : 4) === 0 || (d < 3 && Math.random() < .35)) {   // rear up: eyes open, then down she crashes (and close in, she'd rather crush you)
        island.mobs.telegraph(mob, { shape: 'circle', x: mob.x, z: mob.z, r: REAR.R, ms: REAR.MS[ph], tell: 'red' });
        return 'rear';
      }
      if (d < CLAW.R) {
        island.mobs.telegraph(mob, { shape: 'cone', x: mob.x, z: mob.z, r: CLAW.R, w: CLAW.W, ms: CLAW.MS[ph], tell: 'white' });
        return 'claw';
      }
      // wreckage at the nearest frog; torn free, at everyone in the arena, and round them too
      const pool = ph ? players.filter(p => !p.under && !island.downed(p) && Math.hypot(p.x - b.x, p.z - b.z) < island.bossArena()) : [];
      const who = pool.length ? pool[Math.floor(Math.random() * pool.length)] : near, at = island.bossAim(who, THROW.MS[ph]);   // (bossrhythm: where they're going)
      island.mobs.telegraph(mob, { shape: 'circle', x: at.x, z: at.z, r: THROW.R, ms: THROW.MS[ph], tell: 'red' });
      island.broadcast({ t: 'bossfx', id: mob.id, k: 'wreck', x: at.x, z: at.z, fx: mob.x, fz: mob.z, ms: THROW.MS[ph] });
      mob.beams = [];
      if (ph) for (const p of pool) if (p !== who) mob.beams.push(island.bossAim(p, THROW.MS[ph]));
      if (ph) for (let i = 0; i < THROW.EXTRA; i++) { const a = Math.random() * Math.PI * 2; mob.beams.push({ x: at.x + Math.sin(a) * 3.2, z: at.z + Math.cos(a) * 3.2 }); }
      for (const q of mob.beams) island.broadcast({ t: 'bossfx', id: mob.id, k: 'wreck', x: q.x, z: q.z, fx: mob.x, fz: mob.z, ms: THROW.MS[ph] });
      for (const q of mob.beams) island.broadcast({ t: 'telegraph', id: mob.id, shape: 'circle', x: Math.round(q.x * 100) / 100, z: Math.round(q.z * 100) / 100, r: THROW.R, ms: THROW.MS[ph], a: 0, len: 0, w: 0, tell: 'red' });
      return 'throw';
    },
    claw(mob, island) {
      if (mob.t * 1000 < CLAW.MS[mob.phase ? 1 : 0]) return;
      strike(mob, island, CLAW.DMG, 'Her claw catches you.');
      if (!mob.phase) return 'recover';
      // torn free: the other pincer, straight after, aimed again
      const b = island.bossOf(mob), near = b && island.bossTarget(b, [...island.players.values()].filter(p => !p.dead));
      if (near) mob.face = Math.atan2(near.x - mob.x, near.z - mob.z);
      island.mobs.telegraph(mob, { shape: 'cone', x: mob.x, z: mob.z, r: CLAW2.R, w: CLAW2.W, ms: CLAW2.MS, tell: 'white' });
      return 'claw2';
    },
    claw2(mob, island) { if (mob.t * 1000 >= CLAW2.MS) { strike(mob, island, CLAW2.DMG, 'Her other claw catches you.'); return 'recover'; } },
    throw(mob, island) {
      if (mob.t * 1000 < THROW.MS[mob.phase ? 1 : 0]) return;
      strike(mob, island, THROW.DMG, 'A beam of the wreck knocks you flat.');
      for (const q of mob.beams || []) for (const p of island.players.values()) {   // (the other beams)
        if (p.dead || p.under || Math.hypot(p.x - q.x, p.z - q.z) > THROW.R) continue;
        if (island.damagePlayer(p, THROW.DMG, { mob }) === 'hurt') island.send(p, { t: 'toast', msg: 'A beam of the wreck knocks you flat.' });
      }
      mob.beams = null;
      return 'recover';
    },
    rear(mob, island) {
      if (mob.t * 1000 < REAR.MS[mob.phase ? 1 : 0]) return;
      strike(mob, island, REAR.DMG, 'She crashes down on you.', true);
      if (!mob.phase) return 'recover';
      island.mobs.telegraph(mob, { shape: 'circle', x: mob.x, z: mob.z, r: SURGE.R, ms: SURGE.MS, tell: 'red' });   // torn free: the wave it throws out
      return 'surge';
    },
    surge(mob, island) { if (mob.t * 1000 >= SURGE.MS) { strike(mob, island, SURGE.DMG, 'The wave of her crash knocks you down.'); return 'recover'; } },
    recover(mob) { if (mob.t >= RECOVER[mob.phase ? 1 : 0]) return 'stalk'; },
  },
  onDeath(island, mob, hit) { island.bossBeaten(mob, hit); },
};

// A blow lands: whoever is still inside its mark is hurt (unless they roll clear, P6); the crash shakes the ground.
function strike(mob, island, dmg, say, heavy) {
  for (const p of island.players.values()) {
    if (p.dead || p.under || !island.mobs.inTelegraph(mob, p.x, p.z)) continue;
    if (island.damagePlayer(p, dmg, { mob }) === 'hurt') island.send(p, { t: 'toast', msg: say });
  }
  if (heavy) island.broadcast({ t: 'bossfx', id: mob.id, k: 'slam', x: mob.x, z: mob.z });
  mob.telegraphed = null;
}
