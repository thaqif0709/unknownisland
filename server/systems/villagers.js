// The villagers (flag settlement, S3; DESIGN.md section 13, CONTRACTS.md section 21).
// Frogs who live at the village (server/content/villagers.js). Each arrives when a step of the
// Landing's quest line is solved (settlement.js calls villagersArrive(key)), walking up from the
// shore, and from then on keeps a day (RULES.VILLAGERS.DAY): asleep in the lean-to (by the fire
// before there is one), up and about, at their work, a meal on the seats, work again, the evening at
// the fire. Rain and storms send them under a roof, a fog storm round the fire, something to
// celebrate (a project built, the Tidewife beaten) round the fire too. E beside one: a line in a
// bubble, picked by time, weather, stage and what you've done (Q15, Q16). They're never hurt and
// never die (Q19): they're not mobs, so combat, the Stilled and bosses never see them.
// Cheap on purpose: a handful of frogs stepped a few times a second, and sent only to players near
// the village. Who has arrived is kept with the village (island.settlement.arrived).
const WG = require('../shared/world-gen');
const { RULES, SETTLEMENT: SITE, heightAt } = WG;
const { VILLAGERS, LINES } = require('../content/villagers');
const { r2, REACH_SLACK } = require('./util');

const on = () => WG.feature('settlement');
const V = () => RULES.VILLAGERS;
const STEP_S = .24;   // how often they're stepped and sent (s)
const POSE = { stand: 0, walk: 1, sit: 2, sleep: 3, dance: 4, work: 5, play: 6 };   // (work: standing at their work; play: the Musician on a seat, playing)
const at = (a, r) => ({ x: SITE.x + Math.sin(a) * r, z: SITE.z + Math.cos(a) * r });
const faceTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const STAGE_IX = s => RULES.SETTLEMENT.STAGES.indexOf(s);

// where the shore is, down from the fire toward the sea (they arrive from there; the Fisher works there)
const SHORE = (() => {
  let r = 6;
  while (r < 40 && heightAt(at(SITE.sea, r).x, at(SITE.sea, r).z) > .9) r += .5;
  return { ...at(SITE.sea, r), face: SITE.sea };
})();

// what part of the day it is, for their schedule and their lines
function dayPart(t) { const D = V().DAY; let cur = D[D.length - 1][1]; for (const [from, what] of D) if (t >= from) cur = what; return cur; }
function partOfDay(t) { return t >= .25 && t < .4 ? 'morning' : t >= .4 && t < .68 ? 'day' : t >= .68 && t < .82 ? 'evening' : 'night'; }

const methods = {
  // Who has arrived, from the saved village (or, for a village saved before villagers, from its stage).
  villagersLoad(saved) {
    let ids = saved && Array.isArray(saved.arrived) ? saved.arrived.filter(id => VILLAGERS.some(v => v.id === id)) : null;
    if (!ids) {
      const ix = STAGE_IX(this.settlement.stage), steps = ['landing_watch', 'landing_glass', 'landing_together', 'landing_bell'];
      const upTo = ix >= STAGE_IX('village') ? 4 : ix >= STAGE_IX('settlement') ? 2 : ix >= STAGE_IX('camp') ? 1 : 0;
      ids = VILLAGERS.filter(v => steps.slice(0, upTo).includes(v.arrives) || (v.arrives === 'home' && ix >= STAGE_IX('home'))).map(v => v.id);
    }
    this.settlement.arrived = ids;
    this.villagers = new Map();
    for (const id of ids) this.villagerSpawn(id, false);
  },
  villagerSpawn(id, fromShore) {
    const def = VILLAGERS.find(v => v.id === id);
    const v = { id, def, ix: VILLAGERS.indexOf(def), x: 0, z: 0, face: 0, pose: 'stand', talkUntil: 0, talkFace: 0, wanderAt: 0, wander: null,
      lag: Math.random() * V().LAG, pace: .85 + Math.random() * .3, wait: 0, goalKey: null };   // (their own clock and stride, so they don't move as one)
    const goal = this.villagerGoal(v);
    Object.assign(v, fromShore ? { x: SHORE.x + (v.ix - 2) * .8, z: SHORE.z } : { x: goal.x, z: goal.z, face: goal.face, pose: goal.pose });
    this.villagers.set(id, v);
    return v;
  },
  // A step of the quest line solved (or the Tidewife beaten: 'home'): whoever it brings walks up from the shore.
  villagersArrive(key) {
    if (!on() || !this.settlement || !this.villagers) return;
    const come = VILLAGERS.filter(v => v.arrives === key && !this.settlement.arrived.includes(v.id));
    for (const def of come) {
      this.settlement.arrived.push(def.id);
      this.villagerSpawn(def.id, true);
      console.log(`[island ${this.id}] ${def.name} the ${def.role} has come to the village`);
      if (this.players && this.players.size) this.broadcast({ t: 'toast', msg: `Someone has washed up on the north-east cove: ${def.name}, by the look of it.` });
    }
    if (come.length) this.villagersRoster();
  },
  // An admin's /villager: bring one (or all) now, or send them all away.
  villagerForce(want) {
    if (want === 'none') { this.settlement.arrived = []; this.villagers = new Map(); this.villagersRoster(); return true; }
    const ids = want === 'all' ? VILLAGERS.map(v => v.id) : [want];
    let any = false;
    for (const id of ids) if (!this.settlement.arrived.includes(id)) { this.settlement.arrived.push(id); this.villagerSpawn(id, true); any = true; }
    if (any) this.villagersRoster();
    return any;
  },
  villagersReset() { if (this.settlement) { this.settlement.arrived = []; this.villagers = new Map(); this.villagersRoster(); } },
  villagerRosterView() {
    const L = RULES.LOOKS;
    return this.villagers ? [...this.villagers.values()].map(({ def }) => ({ id: def.id, name: def.name, role: def.role, tag: def.tag,
      look: { skin: L.SKIN[def.look.skin][0], eyes: L.EYES[def.look.eyes][0], cloak: L.CLOAK[def.look.cloak][0] } })) : [];
  },
  villagersRoster() { if (this.players && this.players.size) this.broadcast({ t: 'villager-roster', list: this.villagerRosterView() }); },
  villagersCelebrate() { if (this.villagers) this.celebrateUntil = Date.now() + V().CELEBRATE * 1000; },

  // Where a villager wants to be now, and how they'll be when they get there.
  villagerGoal(v) {
    const S = RULES.SETTLEMENT, stage = this.settlement.stage, has = s => STAGE_IX(stage) >= STAGE_IX(s), env = this.env || {};
    const nSeats = has('settlement') ? S.SEATS.settlement : has('camp') ? S.SEATS.camp : 0;
    const seat = () => {
      if (v.ix < nSeats) { const s = SITE.seats[v.ix]; return { x: s.x, z: s.z, face: s.face, pose: 'sit' }; }
      const p = at(SITE.sea + .5 + v.ix * 1.1, 4.4); return { ...p, face: faceTo(p, SITE.fire), pose: 'stand' };
    };
    const underRoof = () => {
      if (this.projectBuiltOn && this.projectBuiltOn('cookhouse')) { const T = SITE.table, a = v.ix * 1.25; return { x: T.x + Math.sin(a) * 1.1, z: T.z + Math.cos(a) * 1.1, face: faceTo(T, SITE.fire), pose: 'stand' }; }
      if (has('settlement')) return this.villagerLeanto(v, .5, 'stand');
      return seat();
    };
    if (Date.now() < (this.celebrateUntil || 0)) {
      const a = SITE.sea + v.ix * (Math.PI * 2 / 5) + Date.now() / 1000 * .12, p = at(a, 4.6);
      return { ...p, face: faceTo(p, SITE.fire), pose: 'dance', walkTo: true };
    }
    const part = dayPart((this.time - (v.lag || 0) + 1) % 1);   // (each a little behind or ahead of the others)
    if (part === 'sleep' && v.def.work === 'wander') return env.storm || env.rain ? underRoof() : seat();   // (the Wanderer stays up, but not out in the rain)
    if (part === 'sleep') return has('settlement') ? this.villagerLeanto(v, -.25, 'sleep') : { ...at(SITE.sea + Math.PI + (v.ix - 1.5) * .6, 2.4), face: 0, pose: 'sleep' };
    if (env.storm || env.rain) return underRoof();
    if (env.fogStorm) return seat();
    if (part === 'fire' && v.def.work === 'seat') { const g = seat(); return g.pose === 'sit' ? { ...g, pose: 'play' } : g; }   // (the Musician hums at the fire)
    if (part === 'eat' || part === 'fire') return seat();
    if (part === 'wake') { const p = at(SITE.sea + Math.PI + (v.ix - 2) * .5, 5.4); return { ...p, face: faceTo(p, SITE.fire), pose: 'stand' }; }
    return this.villagerWork(v);
  },
  villagerLeanto(v, fwd, pose) {
    const L = SITE.leanto, fx = Math.sin(L.face), fz = Math.cos(L.face), sx = Math.cos(L.face), sz = -Math.sin(L.face), side = (v.ix - 2) * .9;   // (one to a bed: 399-settlement.js lays out five)
    return { x: L.x + sx * side + fx * fwd, z: L.z + sz * side + fz * fwd, face: pose === 'sleep' ? L.face + Math.PI / 2 : L.face, pose };
  },
  villagerWork(v) {
    // at their work: each has their own little action there in the browser (pose 'work', or 'play')
    const w = v.def.work, stand = (p, look) => ({ x: p.x, z: p.z, face: faceTo(p, look), pose: 'work' });
    if (w === 'fire') { const p = at(SITE.sea - Math.PI / 2 - .4, 1.7); return stand(p, SITE.fire); }   // tending the fire
    if (w === 'store') { const S = SITE.store, F = SITE.fire, d = Math.hypot(F.x - S.x, F.z - S.z), ux = (F.x - S.x) / d, uz = (F.z - S.z) / d, p = { x: S.x + ux * .9 + uz * 1.2, z: S.z + uz * .9 - ux * 1.2 }; return stand(p, S); }   // fiddling with tide junk in front of the storehouse (beside its chest)
    if (w === 'shore') { const D = this.projectBuiltOn && this.projectBuiltOn('dock') ? { x: SITE.dock.x + Math.sin(SITE.dock.face) * 6, z: SITE.dock.z + Math.cos(SITE.dock.face) * 6 } : SHORE; return { x: D.x, z: D.z, face: SITE.sea, pose: 'work' }; }   // watching the water (from out along the dock, once there is one)
    if (w === 'seat') { const s = SITE.seats[Math.min(v.ix, SITE.seats.length - 1)]; return { x: s.x, z: s.z, face: s.face, pose: 'play' }; }   // making music on a log
    // the Wanderer: ambles from one place to another round the village (a lantern post, the trophy,
    // the path to the sea, the edge), stops a while to look about, and moves on
    if (!v.wander || (v.wanderAt && Date.now() > v.wanderAt)) {
      const spots = this.villagerWanderSpots(), pick = spots.filter(q => !v.wander || Math.hypot(q.x - v.wander.x, q.z - v.wander.z) > 3);
      v.wander = pick[Math.floor(Math.random() * pick.length)] || spots[0]; v.wanderAt = 0;
    }
    return v.wander;
  },
  // where the Wanderer goes: beside each lantern post (spread as the village has grown), by the
  // trophy, down the path toward the sea, and out at the village's edge, looking away from the fire
  villagerWanderSpots() {
    const S = RULES.SETTLEMENT, k = S.LANTERN_SPREAD[this.settlement.stage] || 1, safe = Math.max(8, this.villageSize()[0]), out = [];
    const outward = p => ({ ...p, face: faceTo(SITE.fire, p), pose: 'work' });
    if (STAGE_IX(this.settlement.stage) >= STAGE_IX('village')) for (const l of SITE.lanterns) {
      const lx = SITE.x + (l.x - SITE.x) * k, lz = SITE.z + (l.z - SITE.z) * k, d = Math.hypot(lx - SITE.x, lz - SITE.z);
      out.push(outward({ x: lx - (lx - SITE.x) / d * 1.1, z: lz - (lz - SITE.z) / d * 1.1 }));
    }
    const t = SITE.trophy; out.push({ x: t.x + 1, z: t.z, face: faceTo({ x: t.x + 1, z: t.z }, t), pose: 'work' });
    out.push({ ...at(SITE.sea, Math.min(safe - 2, 11)), face: SITE.sea, pose: 'work' });
    for (const a of [.9, 2.2, 3.6, 4.9]) out.push(outward(at(SITE.sea + a, safe - 2.5)));
    return out;
  },

  // Step everyone: walk toward where they want to be (round the fire, not through it), or teleport
  // there when nobody's near enough to see.
  villagersStep(dt, seen) {
    const now = Date.now(), speed = V().SPEED;
    for (const v of this.villagers.values()) {
      if (now < v.talkUntil) { v.face = v.talkFace; if (v.pose !== 'sit' && v.pose !== 'play' && v.pose !== 'sleep') v.pose = 'stand'; continue; }
      const g = this.villagerGoal(v), dx = g.x - v.x, dz = g.z - v.z, d = Math.hypot(dx, dz);
      // somewhere new to be (the rain, the evening, a celebration): each notices in their own time,
      // and finishes what they're doing for a moment before setting off
      const key = g.pose === 'dance' ? 'dance' : `${g.pose}:${Math.round(g.x)}:${Math.round(g.z)}`;
      if (seen && v.goalKey && key !== v.goalKey) v.wait = V().NOTICE[0] + Math.random() * (V().NOTICE[1] - V().NOTICE[0]);
      v.goalKey = key;
      if (seen && v.wait > 0 && d >= .08) { v.wait -= dt; if (v.pose === 'walk') v.pose = 'stand'; continue; }
      if (!seen || d < .08) {
        v.x = g.x; v.z = g.z; v.face = g.face; v.pose = g.pose;
        if (g === v.wander && !v.wanderAt) v.wanderAt = now + (V().WANDER[0] + Math.random() * (V().WANDER[1] - V().WANDER[0])) * 1000;   // (there: stay a while)
        continue;
      }
      let mx = dx / d, mz = dz / d;
      // round the fire: steer sideways when the next steps would go through it
      const fx = SITE.fire.x - v.x, fz = SITE.fire.z - v.z, fd = Math.hypot(fx, fz), ahead = (fx * mx + fz * mz);
      if (fd < 2.6 && ahead > 0 && d > fd) { const side = (fx * mz - fz * mx) > 0 ? 1 : -1; mx = mx * .3 + side * -fz / fd; mz = mz * .3 + side * fx / fd; const n = Math.hypot(mx, mz); mx /= n; mz /= n; }
      const step = Math.min(d, speed * (v.pace || 1) * dt);
      v.x += mx * step; v.z += mz * step; v.face = Math.atan2(mx, mz); v.pose = g.pose === 'dance' && d < .6 ? 'dance' : 'walk';
    }
  },

  // E beside a villager: a line, said for everyone near to see.
  villagerTalk(p, id) {
    const v = this.villagers && this.villagers.get(id);
    if (!on() || !v || p.dead || Math.hypot(v.x - p.x, v.z - p.z) > V().REACH + REACH_SLACK) return;
    this.villagerMet = this.villagerMet || new Map();
    const met = this.villagerMet.get(p.id) || new Set(), first = !met.has(id);
    met.add(id); this.villagerMet.set(p.id, met);
    const env = this.env || {}, weather = env.fogStorm ? 'fogstorm' : env.storm ? 'storm' : env.rain ? 'rain' : 'clear';
    const facts = {
      first, part: v.pose === 'sleep' ? 'night' : partOfDay(this.time), weather,
      gave: Object.values(this.settlement.projects).some(st => st.givers[p.id]),
      built: Object.values(this.settlement.projects).some(st => st.built),
      tidewife: !!(this.bossState && this.bossState.get('tidewife') && this.bossState.get('tidewife').state === 'beaten'),
    };
    const fits = l => {
      if (l.who !== id && l.who !== 'any') return false;
      const w = l.when || {};
      if (w.part && w.part !== facts.part) return false;
      if (w.weather && w.weather !== facts.weather) return false;
      if (w.stage && STAGE_IX(this.settlement.stage) < STAGE_IX(w.stage)) return false;
      if (w.did === 'first' && !facts.first) return false;
      if (w.did && w.did !== 'first' && !facts[w.did]) return false;
      return true;
    };
    const score = l => Object.keys(l.when || {}).length * 2 + (l.who === id ? 1 : 0) + (l.when && l.when.did === 'first' ? 10 : 0) + (l.when && l.when.weather ? 3 : 0);
    let pool = LINES.filter(fits);
    const last = (p.villagerLast || {})[id];
    if (pool.length > 1) pool = pool.filter(l => l.text !== last);
    // the most specific lines first, but not always the same one: pick among the top few
    pool.sort((a, b) => score(b) - score(a));
    const best = score(pool[0]), top = pool.filter(l => score(l) >= best - 2), line = (top.length ? top : pool)[Math.floor(Math.random() * (top.length || pool.length))];
    if (!line) return;
    p.villagerLast = { ...(p.villagerLast || {}), [id]: line.text };
    if (v.pose !== 'sleep' && v.pose !== 'sit' && v.pose !== 'play') { v.talkUntil = Date.now() + V().TALK * 1000; v.talkFace = faceTo(v, p); v.face = v.talkFace; }
    for (const q of this.players.values()) if (Math.hypot(q.x - v.x, q.z - v.z) < 40) this.send(q, { t: 'villager-say', id, text: line.text });
    return line.text;
  },
};

function onTick(dt) {
  if (!on() || !this.villagers || !this.villagers.size) return;
  if ((this.villagerT = (this.villagerT || 0) + dt) < STEP_S) return;
  const step = this.villagerT; this.villagerT = 0;
  const R = V().RANGE, near = [...this.players.values()].filter(p => Math.hypot(p.x - SITE.x, p.z - SITE.z) < R);
  this.villagersStep(step, near.length > 0);
  if (!near.length) return;
  const list = [...this.villagers.values()].map(v => [v.id, r2(v.x), r2(v.z), r2(v.face), POSE[v.pose] || 0]);
  const msg = JSON.stringify({ t: 'villagers', list });
  for (const p of near) this.sendRaw(p, msg);
}

function onJoin() { return on() && this.villagers ? { villagers: this.villagerRosterView() } : {}; }

const messages = {
  'villager-talk'(p, m) { this.villagerTalk(p, String(m.id || '')); },
};

module.exports = { methods, messages, onTick, onJoin, VILLAGERS };
