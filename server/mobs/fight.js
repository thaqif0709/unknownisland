// Creatures that fight back (flag mobfight, with combat; RULES.MOBFIGHT). Not a kind: the
// attack the Stilled, the Frozen, the Crawler (its claw), the Hung (once down) and the Leaning share. A creature close enough to its frog winds up (a
// white cone on the ground: guard it, parry it, or roll), then strikes for damage; every
// GRAB_EVERY-th attack is a red grab instead (only a roll gets you out: caught, you're knocked
// down). After the blow it stands open a moment (its 'recover' state), then comes on again.
// A parry or a crack (combat2) clears its telegraph, and the blow it was winding up is lost.
const WG = require('../shared/world-gen');

const on = () => WG.feature('mobfight') && WG.feature('combat');
const R = kind => WG.RULES.MOBFIGHT[kind.toUpperCase()];
// someone it can still hit: up, not knocked over, and where it is (out in the open, or down in its cave)
const open = (island, p, mob) => !p.dead && (p.under || null) === ((mob && mob.cave) || null) && !(p.knockedUntil > Date.now()) && !(island.downed && island.downed(p));
// The nearest frog it can hit within `range` (and passing `ok`), or null.
function nearest(island, mob, players, range, ok = () => true) {
  let best = null, bd = range;
  for (const p of players) { const d = Math.hypot(p.x - mob.x, p.z - mob.z); if (d < bd && open(island, p, mob) && ok(p)) { bd = d; best = p; } }
  return best;
}

// Start an attack on p: draws its telegraph and returns the state to go to (`state`, its kind's
// own name for winding up: 'windup' unless that's taken).
function begin(island, mob, p, state = 'windup') {
  const K = R(mob.kind);
  mob.fightN = (mob.fightN || 0) + 1;
  mob.grab = !!K.GRAB_EVERY && mob.fightN % K.GRAB_EVERY === 0;
  mob.face = Math.atan2(p.x - mob.x, p.z - mob.z);
  const ms = Math.round((mob.grab ? K.GRAB_WIND : K.WIND) * 1000);
  if (mob.grab) island.mobs.telegraph(mob, { shape: 'line', len: K.REACH + .4, w: 1.3, ms, tell: 'red' });
  else island.mobs.telegraph(mob, { shape: 'cone', r: K.REACH, w: K.ARC, ms, tell: 'white' });
  mob.windMs = ms;
  return state;
}

// The windup state: when its time is up, the blow lands on everyone still inside the shape.
// `onHurt(p, result)` is told who it struck ('hurt', 'knocked', 'blocked'...). Returns 'recover'.
function windup(mob, island, onHurt) {
  if (mob.t * 1000 < (mob.windMs || 800)) return;
  const K = R(mob.kind), g = mob.telegraphed;
  if (g) {
    for (const p of island.players.values()) {
      if (!open(island, p, mob) || !island.mobs.inTelegraph(mob, p.x, p.z)) continue;
      // (a grab knocks you down, and spills your bag, at most once per RULES.STILLED.KNOCK_COOLDOWN_MS: sooner, it only hurts)
      const knock = mob.grab && !(Date.now() - (p.lastKnockAt || 0) < WG.RULES.STILLED.KNOCK_COOLDOWN_MS);
      const res = island.damagePlayer(p, K.DMG, { mob, knock });
      if (res === 'knocked') p.lastKnockAt = Date.now();
      if (res === 'hurt' || res === 'knocked') island.broadcast({ t: 'cfx', k: 'struck', p: p.id, id: mob.id, x: p.x, z: p.z });
      if (onHurt) onHurt(p, res);
    }
  }
  mob.telegraphed = null;
  return 'recover';
}

module.exports = { on, R, open, nearest, begin, windup };
