// Swimming and diving (flag swim). Deep water (heightAt below RULES.SWIM.DEEP) used to stop you
// like a wall; now you swim in it and can dive. The client moves you (388-swimming.js) and says
// whether you're swimming or under (pose 'swim' / 'dive', `stand` your height: below 0 is down);
// here: where swimming is allowed (swimOk, used by players.js onPos), and your breath, which runs
// down while you're under and comes back at the surface. Out of breath you drown (cause 'drown').
const WG = require('../shared/world-gen');
const { RULES, heightAt, SPAWN } = WG;

const on = () => WG.feature('swim');
const S = () => RULES.SWIM;

const methods = {
  // can a frog be at (x, z) swimming: deep water, inside the world
  swimOk(x, z) { return on() && heightAt(x, z) <= S().DEEP && Math.hypot(x - SPAWN.x, z - SPAWN.z) < S().RANGE; },
  // in the water swimming now (not on a raft, the dock, in a cave)
  swimming(p) { return on() && !p.dead && !p.under && !p.ride && heightAt(p.x, p.z) <= S().DEEP && !this.onDock(p.x, p.z); },
};

function onTick(dt) {
  if (!on()) return;
  const now = Date.now(), max = S().BREATH;
  for (const p of this.players.values()) {
    if (p.breath == null) p.breath = max;
    if (p.dead) { p.breath = max; continue; }
    const under = p.pose === 'dive' && (p.stand || 0) < -S().UNDER && !p.creative && this.swimming(p);
    const slow = this.fedBy && this.fedBy(p, 'breath') ? S().DRAUGHT : 1;   // (a diver's draught, flag seafloor: your breath lasts longer)
    p.breath = under ? Math.max(0, p.breath - dt * slow) : Math.min(max, p.breath + dt * S().REFILL);
    if (under && p.breath <= 0) { p.health -= S().DROWN * dt; p.cause = 'drown'; }   // (players.js updatePlayers sees it reach 0)
    // your breath, a few times a second while it's changing
    const shown = Math.round(p.breath * 2) / 2;
    if (shown !== p.breathSent && (now - (p.breathAt || 0) > 200 || shown === max || shown === 0)) {
      p.breathSent = shown; p.breathAt = now;
      this.send(p, { t: 'breath', v: shown, max });
    }
  }
}

module.exports = { methods, onTick };
