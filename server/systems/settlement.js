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
// Build projects and the storehouse (S2): each project (server/content/projects.js) is a site at the
// village anyone can give materials to with E, from the start (Q7); its totals and givers are kept
// with the village, and when it has everything it's built for everyone, with its givers' names
// carved on its sign (Q10). The storehouse is one shared chest anyone can put into and take from (Q11).
const WG = require('../shared/world-gen');
const { RULES, FIRES, SETTLEMENT: SITE } = WG;
const PROJECTS = require('../content/projects');
const { REACH_SLACK } = require('./util');

const on = () => WG.feature('settlement');
const S = () => RULES.SETTLEMENT;
const stageIx = s => S().STAGES.indexOf(s);

const CLEARED = new Set(['tree', 'palm', 'rock', 'bush', 'ore', 'dig', 'mushroom', 'mint', 'seaweed', 'garlic', 'taro', 'hive', 'salt', 'shells', 'nest', 'glowcap']);   // (the seed's growth, and what you forage: flag forage)

const methods = {
  settlementLoad(saved) {
    const stage = saved && S().STAGES.includes(saved.stage) ? saved.stage : 'campfire';   // (when the flag goes on, it starts at Campfire: Q3)
    const projects = {};
    for (const pr of PROJECTS) {
      const was = (saved && saved.projects && saved.projects[pr.id]) || {};
      projects[pr.id] = { have: { ...(was.have || {}) }, givers: { ...(was.givers || {}) }, built: !!was.built, builtDay: was.builtDay ?? null };
    }
    this.settlement = { stage, projects, store: { ...((saved && saved.store) || {}) }, meal: { pot: 0, portions: 0, n: 0, takers: [], ...((saved && saved.meal) || {}) }, lute: !!(saved && saved.lute) };   // (lute: Reed has his back, music.js, S9)   // (the shared meal: meals.js, S5)
    if (this.villagersLoad) this.villagersLoad(saved);   // (who lives here: villagers.js, S3)
    this.villageFireSync(false);
    this.clearSite(this.objects);
  },
  // how far the village reaches now: [safe, cleared] (m from the fire)
  villageSize() { return S().SIZE[this.settlement ? this.settlement.stage : 'campfire'] || [0, 0]; },
  settlementSave() { const s = this.settlement; return s ? { stage: s.stage, projects: s.projects, store: s.store, arrived: s.arrived || [], meal: s.meal || null, lute: !!s.lute } : null; },
  // the village has reached `stage` (or more)
  villageAt(stage) { return on() && !!this.settlement && stageIx(this.settlement.stage) >= stageIx(stage); },
  // inside the village (CONTRACTS section 21), for dread, light and safety
  atVillage(x, z) { const r = on() ? this.villageSize()[0] : 0; return r > 0 && Math.hypot(x - SITE.x, z - SITE.z) < r; },
  villageView() {
    const s = this.settlement;
    if (!s) return { stage: 'campfire', projects: [], store: {} };
    return {
      stage: s.stage, store: { ...s.store }, meal: this.mealView ? this.mealView() : null, music: this.musicView ? this.musicView() : null,
      projects: PROJECTS.map(pr => { const st = s.projects[pr.id]; return { id: pr.id, open: this.projectOpen(pr), have: { ...st.have }, need: { ...pr.cost }, built: st.built, givers: Object.values(st.givers).map(g => g.name) }; }),
    };
  },
  villageChanged() { if (this.players && this.players.size) this.broadcast({ t: 'village', ...this.villageView() }); },

  // ---- build projects (S2) ----
  // Is its site staked out? Once its villager has come (content/projects.js `villager`), and for good
  // once anything's been given to it or it's built.
  projectOpen(pr) {
    const s = this.settlement, st = s && s.projects[pr.id];
    if (!st) return false;
    return !pr.villager || (s.arrived || []).includes(pr.villager) || st.built || Object.values(st.have).some(n => n > 0);
  },
  // E at a project's site: give everything you carry that it still needs.
  projectGive(p, id) {
    const pr = PROJECTS.find(x => x.id === id), st = pr && this.settlement && this.settlement.projects[id], say = msg => this.send(p, { t: 'toast', msg });
    if (!on() || !st || p.dead) return;
    const at = SITE[pr.spot];
    if (!at || !this.projectOpen(pr) || Math.hypot(at.x - p.x, at.z - p.z) > RULES.SETTLEMENT.PROJECT_REACH + REACH_SLACK) return;
    if (st.built) return say(`${pr.name} is built.`);
    const gave = [];
    for (const [item, need] of Object.entries(pr.cost)) {
      const n = Math.min(this.count(p, item), need - (st.have[item] || 0));
      if (n > 0 && this.take(p, item, n)) { st.have[item] = (st.have[item] || 0) + n; gave.push(`${n} ${(WG.ITEMS[item] || item).toLowerCase()}`); }
    }
    const left = Object.entries(pr.cost).map(([k, n]) => `${WG.ITEMS[k] || k} ${st.have[k] || 0} / ${n}`).join(', ');
    if (!gave.length) return say(`${pr.name} needs ${left}. You have none of that with you.`);
    const g = st.givers[p.id] || { name: p.name, n: 0 };
    g.name = p.name; g.n += 1; st.givers[p.id] = g;
    this.sendMe(p);
    if (Object.entries(pr.cost).every(([k, n]) => (st.have[k] || 0) >= n)) return this.projectBuilt(pr, st);
    say(`You give ${gave.join(', ')} to ${pr.name}. (${left})`);
    this.villageChanged();
  },
  projectBuilt(pr, st) {
    st.built = true; st.builtDay = this.day;
    console.log(`[island ${this.id}] ${pr.name} is built (${Object.values(st.givers).map(g => g.name).join(', ')})`);
    this.villageChanged();
    if (this.players && this.players.size) this.broadcast({ t: 'toast', msg: `${pr.name} is built!` });
    if (this.villagersCelebrate) this.villagersCelebrate();
  },
  // An admin's /build and /unbuild (to try things without gathering it all): a project finished
  // now, everything it needs in, with `who` as its giver; or back to an empty site.
  projectForce(id, built, who) {
    const pr = PROJECTS.find(x => x.id === id), st = pr && this.settlement && this.settlement.projects[id];
    if (!st || st.built === built) return false;
    if (built) { st.have = { ...pr.cost }; if (who) st.givers[who.id] = { name: who.name, n: (st.givers[who.id] || { n: 0 }).n + 1 }; this.projectBuilt(pr, st); }
    else { st.have = {}; st.givers = {}; st.built = false; st.builtDay = null; this.villageChanged(); }
    return true;
  },
  // a project is built (S5/S6 read this)
  projectBuiltOn(id) { return on() && !!(this.settlement && this.settlement.projects[id] && this.settlement.projects[id].built); },

  // ---- the storehouse (S2): a shared chest at the village ----
  storeMove(p, { item, n, put }) {
    const s = this.settlement, say = msg => this.send(p, { t: 'toast', msg });
    if (!on() || !s || p.dead || !WG.ITEMS[item] || !(n >= 1)) return;
    if (Math.hypot(SITE.store.x - p.x, SITE.store.z - p.z) > RULES.SETTLEMENT.STORE_REACH + REACH_SLACK) return;
    n = Math.floor(n);
    if (put) {
      n = Math.min(n, this.count(p, item));
      if (n <= 0 || !this.take(p, item, n)) return;
      s.store[item] = (s.store[item] || 0) + n;
    } else {
      n = Math.min(n, s.store[item] || 0, this.roomFor(p, item));
      if (n <= 0) return say((s.store[item] || 0) > 0 ? 'Your bag is full.' : 'There’s none of that in the storehouse.');
      s.store[item] -= n; if (!s.store[item]) delete s.store[item];
      this.give(p, item, n);
    }
    this.sendMe(p);
    this.villageChanged();
  },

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
    if (this.villagersArrive) this.villagersArrive(key);   // (whoever the step brings walks up from the shore: S3)
  },
  // The quest line starting again (an admin's /questreset): the village with it.
  settlementReset() { if (on()) { this.settlementSet('campfire', 'reset'); if (this.villagersReset) this.villagersReset(); } },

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
      if (!CLEARED.has(o.type)) continue;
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
    if (b && b.state === 'beaten') { this.settlementSet('home', 'the Tidewife beaten'); if (this.villagersArrive) { this.villagersArrive('home'); this.villagersCelebrate(); } }
  }
}

function onJoin() { return on() ? { village: this.villageView() } : {}; }

const messages = {
  'project-give'(p, m) { this.projectGive(p, String(m.id || '')); },
  store(p, m) { this.storeMove(p, { item: String(m.item || ''), n: +m.n, put: !!m.put }); },
};

module.exports = { methods, messages, onTick, onJoin, PROJECTS };
