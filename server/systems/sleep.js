// Sleeping through the night (task Z1, flag `sleepskip`). Sleep itself is checkpoints.js's: sit
// by a lit fire, hold V, and p.sleeping is set. Here: once every frog that's active (moved in the
// last SLEEP.IDLE s, or asleep) is asleep at night, for SLEEP.WAIT s, the clock runs on to sunrise
// over SLEEP.SKIP s, so the sky visibly rolls on. advance(.., { free: true }) (time.js) moves only
// the clock: the night costs nothing (fires, pots and lanterns don't burn it, and hunger and
// thirst only ever move with real time). Sunrise does what it always does (the day, the tide,
// the Sleeper, regrowth); then the sleepers wake.
// Everyone hears { t: 'nightsleep', asleep, of, skip } when it changes.
const WG = require('../shared/world-gen');
const { RULES, isNight } = WG;

const S = () => RULES.SLEEP;
const on = () => WG.feature('sleepskip');

const methods = {
  // Who counts: the living who are asleep, or have moved lately.
  sleepCount(now = Date.now()) {
    let asleep = 0, of = 0;
    for (const p of this.players.values()) {
      if (p.dead) continue;
      if (p.sleeping) { asleep++; of++; } else if (now - (p.activeAt || 0) < S().IDLE * 1000) of++;
    }
    return { asleep, of };
  },
  // Skip `sec` seconds of the clock as sleep.js does, sunrise and all (also for tests).
  skipClock(sec) {
    const d0 = this.day, regrown = this.advance(sec, { free: true });
    if (this.day !== d0) {
      this.broadcast({ t: 'dawn', day: this.day });
      if (regrown.length) this.sendObjs(regrown);
    }
  },
};

function onTick(dt) {
  if (!on()) return;
  const now = Date.now();
  for (const p of this.players.values()) if (p.moving || !p.activeAt) p.activeAt = now;
  const { asleep, of } = this.sleepCount(now);
  const allAsleep = asleep > 0 && asleep === of, all = allAsleep && isNight(this.time);
  const sk = this.nightSkip;
  if (sk) {
    if (!allAsleep) { this.nightSkip = null; this.allAsleepSince = 0; }   // someone got up: the night goes on as it was
    else {
      const step = Math.min(sk.left, sk.rate * dt);
      sk.left -= step;
      this.skipClock(step);
      if (sk.left <= 1e-6 || this.day !== sk.day) {
        this.nightSkip = null; this.allAsleepSince = 0;
        for (const p of this.players.values()) if (p.sleeping) {
          if (p.sleepBed && this.indoors && this.indoors(p)) { p.dread = Math.max(0, p.dread - RULES.BLOCKS.BED_CALM); this.send(p, { t: 'toast', msg: 'You slept well in your bed. Calmer.' }); }   // (a night in a bed under a roof, B3)
          this.wake(p);
        }
        this.broadcast({ t: 'toast', msg: 'The night passes. Morning.' });
      }
    }
  } else if (all) {
    if (!this.allAsleepSince) this.allAsleepSince = now;
    else if (now - this.allAsleepSince >= S().WAIT * 1000) {
      const left = WG.secondsUntil(this.time, .25);
      this.nightSkip = { left, rate: left / S().SKIP, day: this.day };
    }
  } else this.allAsleepSince = 0;
  const view = { asleep, of, skip: !!this.nightSkip };
  const key = `${view.asleep}/${view.of}/${view.skip}`;
  if (key !== this.sleepKey) { this.sleepKey = key; this.broadcast({ t: 'nightsleep', ...view }); }
}

function onJoin() { return on() ? { nightsleep: { ...this.sleepCount(), skip: !!this.nightSkip } } : {}; }

module.exports = { methods, onTick, onJoin };
