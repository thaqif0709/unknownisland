// Fires: what clients see of them, and tending them.
const WG = require('../shared/world-gen');
const { RULES, FIRES } = WG;
const { r2, REACH_SLACK, isAdmin, costText } = require('./util');

const methods = {
  fireView(f) { return { id: f.id, x: f.x, z: f.z, fuel: r2(f.fuel), kind: f.kind, pot: this.potView(f), by: f.builtBy ?? null, ...(f.eternal ? { eternal: 1 } : {}) }; },
  potView(f) { return f.pot ? { mat: f.pot.mat, left: r2(f.pot.left) } : null; },

  // Adding wood to a fire, or lifting a finished bucket off it.
  tendFire(p, id) {
    const say = msg => this.send(p, { t: 'toast', msg });
    const f = this.fires.find(f => f.id === id);
    if (!f || Math.hypot(f.x - p.x, f.z - p.z) - 0.6 > RULES.REACH + REACH_SLACK) return;
    // a raw fish in your hand, at a lit fire, gets cooked first, bucket or not (P7, flag fishing)
    const cooked = this.cookFish(p, f);
    if (cooked) { this.sendMe(p); return say(cooked); }
    // a bucket on it: take it when it's ready (or when there's no wood to keep it going)
    if (f.pot && (f.pot.left <= 0 || this.count(p, 'wood') <= 0)) return this.takePot(p, f);
    const mended = this.repairTool(p, f);   // a worn tool in your hand, at a lit hearth (P3, flag tools)
    if (mended) { this.sendMe(p); return say(mended); }
    if (f.eternal) return say('The village fire needs no wood. It never goes out.');
    if (this.count(p, 'wood') <= 0) return say('You need wood for the fire.');
    const k = FIRES[f.kind];
    this.take(p, 'wood');
    f.fuel = Math.min(f.fuel + k.add, k.max);
    this.broadcast({ t: 'fires', list: [[f.id, r2(f.fuel), f.pot ? r2(f.pot.left) : null]] });   // with the pot, or the browser takes the bucket away
    this.fx(p, 'swing');
    this.sendMe(p);
    return say('The fire flares up.');
  },

  // Taking a fire apart (flag firetake): the frog who built it (or an admin), or anyone once it has
  // burnt out; never the village's fire. Its stones come back (FIRES[kind].back), a bucket on it is left in a sack, and
  // anyone whose hearth it was wakes somewhere else now.
  async takeFire(p, id) {
    const say = msg => this.send(p, { t: 'toast', msg });
    if (!WG.feature('firetake') || p.dead || p.under) return;
    const f = this.fires.find(f => f.id === id);
    if (!f || Math.hypot(f.x - p.x, f.z - p.z) - 0.6 > RULES.REACH + REACH_SLACK) return;
    const name = f.kind === 'hearth' ? 'hearth' : 'campfire';
    if (f.eternal) return say('The village fire stays. It never goes out.');
    if (f.builtBy !== p.id && !isAdmin(p) && f.fuel > 0) return say(`Someone else built this ${name}. Only they can take it apart while it burns.`);   // (burnt out: anyone may clear it)
    this.fires = this.fires.filter(x => x !== f);
    if (f.pot) this.sackAt(f.x, f.z, { buckets: [this.potToBucket(f.pot)] });
    this.store.deleteFire(f.id).catch(e => console.error('[island] could not delete fire', e.message));
    this.broadcast({ t: 'unfire', id: f.id });
    for (const q of this.players.values()) if (q.checkpoint === f.id) { q.checkpoint = null; this.broadcast({ t: 'checkpoint', id: q.id, fire: null }); if (q !== p) this.send(q, { t: 'toast', msg: 'Your hearth was taken apart. You will wake somewhere else now.' }); }
    const back = (FIRES[f.kind] || FIRES.campfire).back || {};
    this.gain(p, back);
    this.fx(p, 'swing');
    this.sendMe(p);
    say(`You take the ${name} apart${Object.keys(back).length ? ` and get back ${costText(back)}` : ''}.`);
  },
  // Cold campfires crumble: one burnt out for FIRES.campfire.crumble seconds falls apart by itself
  // (no stones back), unless a bucket sits on it (time.js calls this as the clock runs).
  crumbleFires(sec) {
    const gone = [];
    for (const f of this.fires) {
      const k = FIRES[f.kind];
      if (f.eternal || !k || !k.crumble || f.pot || f.fuel > 0) { f.coldFor = 0; continue; }
      f.coldFor = (f.coldFor || 0) + sec;
      if (f.coldFor >= k.crumble) gone.push(f);
    }
    if (!gone.length) return;
    this.fires = this.fires.filter(f => !gone.includes(f));
    for (const f of gone) {
      this.store.deleteFire(f.id).catch(e => console.error('[island] could not delete fire', e.message));
      if (this.players.size) this.broadcast({ t: 'unfire', id: f.id });
      for (const q of this.players.values()) if (q.checkpoint === f.id) { q.checkpoint = null; this.broadcast({ t: 'checkpoint', id: q.id, fire: null }); }
    }
  },
};

// Messages from the client this system answers.
const messages = {
  takefire(p, msg) { return this.takeFire(p, +msg.id); },
};

module.exports = { methods, messages };
