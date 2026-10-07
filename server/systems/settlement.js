// The village (flag settlement, S1; DESIGN.md section 13, CONTRACTS.md section 21).
// One site everyone on the island shares, on the Landing's north-east cove (WG.SETTLEMENT). Its stage
// (campfire -> camp -> settlement -> village -> home) is saved per island (Q4) and moves on as
// the Landing's quest line is solved (S0 calls island.settlementStep(key)); beating the Tidewife
// makes it Home. From Camp on its central fire burns for good: it's one of the island's fires
// (id RULES.SETTLEMENT.FIRE_ID, `eternal`), so it warms, clears fog, cooks and calms like any
// other, but never burns down, is never doused or swallowed, and is never saved. The village grows
// with its stage (RULES.SETTLEMENT.SIZE): from Camp on the fog never comes inside it, so the
// village is always safe (Q22), and the seed's trees, rocks and bushes are cleared from a little
// wider (not saved, so they're back if the flag goes off, or the village starts over).
const WG = require('../shared/world-gen');
const { RULES, FIRES, SETTLEMENT: SITE } = WG;

const on = () => WG.feature('settlement');
const S = () => RULES.SETTLEMENT;
const stageIx = s => S().STAGES.indexOf(s);

const methods = {
  settlementLoad(saved) {
    const stage = saved && S().STAGES.includes(saved.stage) ? saved.stage : 'campfire';   // (when the flag goes on, it starts at Campfire: Q3)
    this.settlement = { stage };
    this.villageFireSync(false);
    this.clearSite(this.objects);
  },
  // how far the village reaches now: [safe, cleared] (m from the fire)
  villageSize() { return S().SIZE[this.settlement ? this.settlement.stage : 'campfire'] || [0, 0]; },
  settlementSave() { return this.settlement ? { stage: this.settlement.stage } : null; },
  // the village has reached `stage` (or more)
  villageAt(stage) { return on() && !!this.settlement && stageIx(this.settlement.stage) >= stageIx(stage); },
  // inside the village (CONTRACTS section 21), for dread, light and safety
  atVillage(x, z) { const r = on() ? this.villageSize()[0] : 0; return r > 0 && Math.hypot(x - SITE.x, z - SITE.z) < r; },
  villageView() { return { stage: this.settlement ? this.settlement.stage : 'campfire' }; },

  // Move the village on to `stage` (never back, except a reset), tell everyone and keep the fire right.
  settlementSet(stage, why) {
    if (!this.settlement) this.settlementLoad(null);
    if (this.settlement.stage === stage) return;
    this.settlement.stage = stage;
    this.villageFireSync(true);
    const changed = this.clearSite([...this.eachObject()]);   // grown (or started over): clear or bring back what grows there
    if (changed.length && this.players && this.players.size) this.sendObjs(changed);
    console.log(`[island ${this.id}] the village is now at ${stage}${why ? ` (${why})` : ''}`);
    if (this.players && this.players.size) {
      this.broadcast({ t: 'village', ...this.villageView(), why: why || null });
      if (why !== 'reset') this.broadcast({ t: 'toast', msg: stage === 'home' ? 'Down on the north-east cove, the village feels like home.' : 'Something has changed in the clearing on the north-east cove.' });
    }
  },
  // A step of the Landing's quest line was solved (sleeper.js calls this, S0): some steps open a stage.
  settlementStep(key) {
    if (!on()) return;
    const stage = S().STEPS[key];
    if (stage && stageIx(stage) > stageIx(this.settlement ? this.settlement.stage : 'campfire')) this.settlementSet(stage, key);
  },
  // The quest line starting again (an admin's /questreset): the village with it.
  settlementReset() { if (on()) this.settlementSet('campfire', 'reset'); },

  // The central fire: present (and full) from Camp on, gone before.
  villageFireSync(tell) {
    const id = S().FIRE_ID, has = this.fires.find(f => f.id === id), want = this.villageAt('camp');
    if (want && !has) {
      const f = { id, x: SITE.fire.x, z: SITE.fire.z, fuel: FIRES.campfire.max, kind: 'campfire', pot: null, eternal: true };
      this.fires.push(f);
      if (tell && this.players && this.players.size) this.broadcast({ t: 'fire', fire: this.fireView(f) });
    } else if (!want && has) {
      this.fires = this.fires.filter(f => f !== has);
      if (tell && this.players && this.players.size) this.broadcast({ t: 'unfire', id });
    }
  },
  // The village's light: no fog anywhere in it (lanterns.js lights()), from Camp on.
  villageLights() { const r = this.villageSize()[0]; return on() && r > 0 ? [{ x: SITE.x, z: SITE.z, r }] : []; },
  // Keep the village clear of the seed's growth (objects.js and the island's own list call this):
  // what's inside the cleared radius is gone (its own state kept aside), what the village no longer
  // reaches comes back as it was. Returns the objects that changed.
  clearSite(objects) {
    const R = on() ? this.villageSize()[1] : 0, changed = [];
    for (const o of objects) {
      if (o.type !== 'tree' && o.type !== 'palm' && o.type !== 'rock' && o.type !== 'bush' && o.type !== 'ore' && o.type !== 'dig') continue;
      const inside = Math.abs(o.x - SITE.x) <= R && Math.abs(o.z - SITE.z) <= R && Math.hypot(o.x - SITE.x, o.z - SITE.z) <= R;
      if (inside && !(o.state && o.state.cleared)) { o.wasState = o.state; o.state = { ...o.state, gone: true, cleared: true }; changed.push(o); }
      else if (!inside && o.state && o.state.cleared) { o.state = o.wasState || WG.defaultState(o.type); delete o.wasState; changed.push(o); }
    }
    return changed;
  },
};

function onTick() {
  if (!on() || !this.settlement) return;
  const fire = this.fires.find(f => f.id === S().FIRE_ID);
  if (fire) fire.fuel = FIRES.campfire.max;   // (it never burns down)
  // the Tidewife beaten: the village is Home
  if (this.settlement.stage !== 'home' && this.bossState) {
    const b = this.bossState.get(S().HOME_BOSS);
    if (b && b.state === 'beaten') this.settlementSet('home', 'the Tidewife beaten');
  }
}

function onJoin() { return on() ? { village: this.villageView() } : {}; }

module.exports = { methods, onTick, onJoin };
