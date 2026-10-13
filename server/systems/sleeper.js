// The Sleeper: the island itself. It never appears; it speaks through carvings
// on three fixed stones. One request at a time, picked from the editable
// sleeper_requests table, carved at dawn (also during offline catch-up).
// Answer it and it gives something back; ignore it and the fog presses harder.
// Everything that happens is logged in island_events.
// Request chains (W8, flag `chains`): each open region has a chain of requests, in the
// order listed in server/regions/<id>.js. The next step of the first unfinished chain is
// always carved next; finishing the chain calls the region's boss (summonBoss). With no
// chain to work on, requests come at random from the pool as before.
const WG = require('../shared/world-gen');
const CONTENT = require('../content');
const { RULES, heightAt, isNight } = WG;
const Caves = require('../shared/caves');
// With the settlement flag the Landing's quest line runs as a chain, `chains` flag or not.
const chainsOn = () => WG.feature('chains') || WG.feature('settlement');
const questOn = () => WG.feature('settlement');

const r2 = v => Math.round(v * 100) / 100;
// Each region's file (chain order, boss hint), loaded once.
const REGION_FILES = Object.fromEntries(WG.REGIONS.map(r => [r.id, require(`../regions/${r.id}`)]));
// With the settlement flag a region file's `settlementRequests` (the Landing's quest line, S0) is its chain.
const settledChain = region => { const f = REGION_FILES[region]; return f && WG.feature('settlement') && f.settlementRequests ? f.settlementRequests : null; };
const allChain = region => settledChain(region) || (REGION_FILES[region] && REGION_FILES[region].requests) || [];
// a region pack's chain waits for its flag (its things have to exist before they're asked for)
const chainOf = region => { const f = REGION_FILES[region]; return f && f.spawnFlag && !WG.feature(f.spawnFlag) ? [] : allChain(region); };
const CHAIN_KEYS = new Set(WG.REGIONS.flatMap(r => [...(REGION_FILES[r.id].requests || []), ...(REGION_FILES[r.id].settlementRequests || [])]));   // never picked at random, flag or not
const KINDS = new Set(['offer', 'lanterns_lit', 'lantern_fed', 'gather', 'fires_dawn', 'fog_walk', 'bugs', 'find', 'in_cave', 'wake', 'collect_order', 'ring_at', 'defend_fires', 'shelter', 'hum', 'bell_dig']);
const need = c => c.type === 'collect_order' ? c.items.length : c.type === 'offer' || c.type === 'lanterns_lit' || c.type === 'gather' || c.type === 'fires_dawn' || c.type === 'bugs' || c.type === 'in_cave' || c.type === 'defend_fires' ? Math.max(1, c.count | 0) : 1;
const QR = () => RULES.SLEEPER.QUEST;

const methods = {
  // Rebuild state from the event log.
  sleeperLoad(events) {
    this.carvings = WG.generateCarvings(this.seed);
    const R = questOn() && RULES.SLEEPER.QUEST.RIDGE;   // with the quest line the ridge stone stands on the hilltop
    if (R) this.carvings = this.carvings.map(c => c.key !== 'ridge' ? c : { ...c, x: R.x, z: R.z, name: R.name, face: Math.atan2(WG.SPAWN.x - R.x, WG.SPAWN.z - R.z) });
    const S = this.sleeper = { req: null, calmUntil: -1, pressUntil: -1, recent: [], effects: [], chain: Promise.resolve() };
    for (const e of events) {
      if (e.key === 'sleeper') { S.req = { ...e.state, eventId: e.id }; S.recent.push(e.state.key); }
      else if ((e.key === 'calm' || e.key === 'press') && !e.ended) {
        S.effects.push({ id: e.id, key: e.key, state: e.state });
        if (e.key === 'calm') S.calmUntil = Math.max(S.calmUntil, e.state.untilDay);
        else S.pressUntil = Math.max(S.pressUntil, e.state.untilDay);
      }
    }
    S.recent = S.recent.slice(-3);
    const def = S.req && S.req.status === 'active' && this.reqDef(S.req);
    if (def) S.req.need = need(def.conditions);   // (a step whose carving was rewritten since)
    if (!S.req) this.sleeperPick();
  },
  // Writes to the log run one after another.
  sleeperLog(fn) { this.sleeper.chain = this.sleeper.chain.then(fn).catch(e => console.error('[sleeper] log failed', e.message)); },
  saveReq() {
    const req = this.sleeper.req; if (!req) return;
    const { eventId, ev, ...state } = req, ended = req.status !== 'active';   // (a fire defence under way isn't kept)
    this.sleeperLog(async () => {
      if (req.eventId == null) req.eventId = await this.store.insertEvent(this.id, 'sleeper', state);
      else await this.store.updateEvent(req.eventId, { ...state }, ended);
    });
  },
  reqDef(req = this.sleeper.req) { return req && (this.content.sleeper || []).find(r => r.key === req.key); },

  // A new carving, on its stone (or any stone).
  sleeperPick() {
    const S = this.sleeper, all = (this.content.sleeper || []).filter(r => (r.minDay || 1) <= this.day && KINDS.has(r.conditions && r.conditions.type));
    const chains = chainsOn(), step = chains ? this.chainStep() : null;
    let def = step && all.find(r => r.key === step.key);
    if (step && !def) console.warn(`[island ${this.id}] chain step ${step.key} (${step.region}) is missing, disabled or too early; carving a side request`);
    if (!def) {
      // Chain steps are never picked at random (with chains on, not even old pool requests
      // that a region's chain uses).
      const list = all.filter(r => r.inPool !== false && !(chains && CHAIN_KEYS.has(r.key)));
      let pool = list.filter(r => !S.recent.includes(r.key)); if (!pool.length) pool = list;
      if (!pool.length) { S.req = null; return; }
      const total = pool.reduce((a, r) => a + (r.weight ?? 1), 0);
      let roll = Math.random() * total;
      def = pool[0];
      for (const r of pool) if ((roll -= (r.weight ?? 1)) <= 0) { def = r; break; }
    }
    const stone = this.carvings.find(c => c.key === def.stone) || this.carvings[Math.floor(Math.random() * this.carvings.length)];
    S.req = { key: def.key, stone: stone.id, progress: 0, need: need(def.conditions), startDay: this.day,
      expiresDay: this.day + (def.days || RULES.SLEEPER.DAYS), status: 'active', resolvedDay: null };
    if (step && def.key === step.key) S.req.region = step.region;
    if (S.req.region && questOn()) {   // a step of the quest line: it keeps its own time (QUEST.TIME: a deadline shown on the stone, or none)
      const Q = RULES.SLEEPER.QUEST, ms = Q.TIME * RULES.DAY_LEN * 1000;
      Object.assign(S.req, { quest: true, carvedAt: Date.now(), endsAt: ms > 0 ? Date.now() + ms : null, expiresDay: this.day + 1e6 });   // (its dawn deadline never comes)
    }
    S.recent = [...S.recent, def.key].slice(-3);
    this.saveReq();
    if (S.req.quest) this.questPlace(def, stone);   // what the step needs, washed up for it
    this.sleeperChanged(stone.id, 'new');
    console.log(`[island ${this.id}] the Sleeper carves "${def.text}" on the ${stone.name || stone.key} stone`);
  },
  // The next request of the first open region whose chain isn't finished, or null.
  chainStep() {
    for (const r of [...WG.REGIONS].sort((a, b) => a.stage - b.stage)) {
      if (!this.isRegionOpen(r.id)) continue;
      const keys = chainOf(r.id), done = (this.chains[r.id] || {}).done || 0;
      if (done < keys.length) return { region: r.id, key: keys[done], step: done + 1, of: keys.length };
    }
    return null;
  },
  // A chain step was answered: move on, and at the end call the region's boss.
  chainAdvance(region) {
    const c = this.chains[region] = { done: 0, ...this.chains[region] }, keys = chainOf(region);
    c.done = Math.min(keys.length, c.done + 1);
    console.log(`[island ${this.id}] ${region} chain: ${c.done}/${keys.length}`);
    if (c.done >= keys.length && c.completeDay == null) {
      c.completeDay = this.day;
      this.summonBoss(region);
    }
  },
  // What a stone says while a finished chain's boss is waiting (C0 sets bossDay when it's beaten).
  bossHintFor(stoneKey) {
    if (!chainsOn()) return null;
    for (const r of WG.REGIONS) {
      const f = REGION_FILES[r.id], c = this.chains[r.id], hint = (settledChain(r.id) && f.settlementBossHint) || f.bossHint;
      if (c && c.completeDay != null && c.bossDay == null && hint && hint.stone === stoneKey) return hint.text;
    }
    return null;
  },
  sleeperChanged(stoneId, why) {
    if (!this.players || !this.players.size) return;
    this.broadcast({ t: 'carvings', list: this.sleeperView(), changed: stoneId, why });
  },
  // What each stone says right now.
  sleeperView() {
    const req = this.sleeper.req, def = this.reqDef();
    return this.carvings.map(c => {
      const v = { id: c.id, key: c.key, name: c.name || c.key, x: c.x, z: c.z, face: c.face };
      if (req && def && req.stone === c.id) {
        v.state = req.status;
        v.text = req.status === 'done' ? (def.doneText || 'Yes.') : req.status === 'failed' ? (def.failText || '...') : def.text;
        if (req.status === 'active') { v.tally = [Math.min(req.progress, req.need), req.need]; v.offer = def.conditions.type === 'offer' ? def.conditions.item : null; }
        if (req.status === 'active' && req.quest && req.endsAt) { v.ends = Math.max(0, req.endsAt - Date.now()); v.of = req.endsAt - req.carvedAt; }   // (the stone's timer, ms, if it has one)
        if (req.status === 'active') Object.assign(v, this.questView(req, def));
      } else {
        const idle = CONTENT.SLEEPER_IDLE[c.key] || ['...'];
        v.state = 'idle'; v.text = this.bossHintFor(c.key) || idle[(this.day + c.id) % idle.length];
      }
      return v;
    });
  },

  // ---- progress ----
  sleeperProgress(value, set) {
    const req = this.sleeper.req;
    if (!req || req.status !== 'active') return;
    const before = req.progress;
    req.progress = set ? value : req.progress + value;
    if (req.progress >= req.need) return this.sleeperComplete();
    if (req.progress !== before) { this.saveReq(); this.sleeperChanged(req.stone, 'progress'); }
  },
  sleeperComplete() {
    const req = this.sleeper.req, def = this.reqDef(), stone = this.carvings[req.stone];
    req.status = 'done'; req.resolvedDay = this.day; req.progress = req.need; req.resolvedAt = Date.now();
    if (req.quest) { this.questClear(req.key); if (this.settlementStep) this.settlementStep(req.key); }   // (the village hears of it: S1/S4)
    this.saveReq();
    if (this.players.size) this.broadcast({ t: 'toast', msg: `The carving on the ${stone.name || stone.key} stone has changed.` });
    for (const r of [].concat(def.reward || [])) this.sleeperEffect(r, stone);
    if (req.region && chainsOn()) this.chainAdvance(req.region);
    this.sleeperChanged(stone.id, 'done');
    console.log(`[island ${this.id}] the Sleeper was answered: ${req.key}`);
  },
  sleeperFail() {
    const req = this.sleeper.req, def = this.reqDef(), stone = this.carvings[req.stone];
    req.status = 'failed'; req.resolvedDay = this.day; req.resolvedAt = Date.now();
    if (req.quest) this.questClear(req.key);
    this.saveReq();
    if (def) for (const r of [].concat(def.penalty || [])) this.sleeperEffect(r, stone);
    this.sleeperChanged(stone.id, 'failed');
    console.log(`[island ${this.id}] the Sleeper was ignored: ${req.key}`);
  },

  // ---- rewards and penalties ----
  sleeperEffect(e, stone) {
    const S = this.sleeper, near = (list, f) => list.filter(f).sort((a, b) => Math.hypot(a.x - stone.x, a.z - stone.z) - Math.hypot(b.x - stone.x, b.z - stone.z))[0];
    switch (e.type) {
      case 'calm': case 'press': {
        const untilDay = this.day + Math.max(1, e.nights || e.days || 1) - (e.type === 'calm' ? 1 : 0);
        if (e.type === 'calm') S.calmUntil = Math.max(S.calmUntil, untilDay); else S.pressUntil = Math.max(S.pressUntil, untilDay);
        const fx = { key: e.type, state: { untilDay, from: this.sleeper.req && this.sleeper.req.key }, id: null };
        S.effects.push(fx);
        this.sleeperLog(async () => { fx.id = await this.store.insertEvent(this.id, e.type, fx.state); });
        this.updateEnv();
        if (this.players.size) this.broadcast({ t: 'toast', msg: e.type === 'calm' ? 'The fog draws back, as if something holds its breath.' : 'The fog leans in closer. Something is displeased.' });
        break;
      }
      case 'gift': case 'relic': this.leaveAtStone(e.type === 'gift' ? 'sleeper_gift' : e.key, stone); break;
      case 'note': this.pinNote(null, CONTENT.SLEEPER_NOTES[Math.floor(Math.random() * CONTENT.SLEEPER_NOTES.length)], 'sleeper'); break;
      case 'light': {
        const l = near(this.lanterns, l => !l.lit && !l.big);
        if (!l) break;
        Object.assign(l, { lit: true, fuel: RULES.LANTERN.FUEL_PER_OIL, reclaim: 0, offerings: [], clearedSince: l.clearedSince || Date.now() });
        this.lanternsDirty.add(l.id); this.lanternChanged(l);
        break;
      }
      case 'dread':
        for (const p of this.players.values()) p.dread = Math.min(100, p.dread + (e.amount || 10));
        break;
      case 'douse': {
        for (const f of this.fires) if (!f.eternal) f.fuel = 0;   // (not the village fire)
        if (this.fires.length && this.players.size) this.broadcast({ t: 'fires', list: this.fires.map(f => [f.id, 0, f.pot ? r2(f.pot.left) : null]) });
        const l = near(this.lanterns, l => l.lit);
        if (l) { l.fuel = 0; this.burnLantern(l, 0); }
        break;
      }
    }
  },
  async leaveAtStone(key, stone) {
    if (!this.content.tide.some(t => t.key === key)) return;
    const a = stone.face + (Math.random() - .5) * 1.2, x = r2(stone.x + Math.sin(a) * 1.8), z = r2(stone.z + Math.cos(a) * 1.8);
    const w = { key, x, z, day: this.day, data: { sleeper: true } };
    try { w.id = await this.store.insertWashup(this.id, w); } catch (e) { return console.error('[sleeper] gift not saved', e.message); }
    this.washups.push(w);
    if (this.players.size) this.broadcast({ t: 'wash', w: this.washView(w) });
  },
  // Moods run out at the end of their day.
  sleeperEnv() {
    const S = this.sleeper;
    for (const fx of S.effects.filter(f => f.state.untilDay < this.day)) {
      S.effects = S.effects.filter(f => f !== fx);
      this.sleeperLog(async () => { if (fx.id != null) await this.store.updateEvent(fx.id, fx.state, true); });
    }
    return { calm: this.day <= S.calmUntil, press: this.day <= S.pressUntil && !(this.day <= S.calmUntil) };
  },

  // ---- dawn: fires kept, deadlines, new carvings ----
  sleeperDawn(sunrises) {
    const S = this.sleeper, req = S.req, def = this.reqDef();
    if (req && def && req.status === 'active') {
      if (def.conditions.type === 'fires_dawn') this.sleeperProgress(this.fires.filter(f => f.fuel > 0 && !f.eternal).length, true);   // (fires you kept; the village's always burns)
      if (req.status === 'active' && this.day >= req.expiresDay) this.sleeperFail();
    }
    if (S.req && S.req.quest && questOn()) { this.sleeperChanged(S.req.stone, 'dawn'); return; }   // (the quest line keeps its own time)
    // A resolved carving stays for the rest of its day; the next dawn brings a new one.
    // (after a long time away, straight away).
    if (!S.req || !this.reqDef() || (S.req.status !== 'active' && (S.req.resolvedDay < this.day || sunrises > 1))) this.sleeperPick();
    else this.sleeperChanged(S.req.stone, 'dawn');   // idle lines turn over too
  },

  // ---- conditions that are checked about once a second ----
  sleeperCheck(dt) {
    const req = this.sleeper.req, def = this.reqDef(), Q = RULES.SLEEPER.QUEST;
    if (req && req.quest && questOn()) {   // the quest line's own clock: its deadline, then the next step (or the same again)
      if (req.status === 'active' && req.endsAt && Date.now() >= req.endsAt) return this.sleeperFail();
      if (req.status !== 'active' && Date.now() - (req.resolvedAt || 0) >= (req.status === 'done' ? Q.NEXT : Q.AGAIN) * 1000) return this.sleeperPick();
    }
    if (req && req.quest && questOn() && req.status === 'active' && !def) return this.sleeperPick();   // (a step taken out of the quest line since it was carved)
    if (!req || !def || req.status !== 'active') return;
    const c = def.conditions, stone = this.carvings[req.stone];
    switch (c.type) {
      case 'defend_fires': return this.questDefend(c, stone, dt);
      case 'shelter': {
        const p = [...this.players.values()].find(p => !p.dead && p.indoors && Math.hypot(p.x - stone.x, p.z - stone.z) < QR().SHELTER);
        if (p) { this.send(p, { t: 'toast', msg: 'The wind goes round you. Far off, by the spring, the stone settles.' }); this.sleeperComplete(); }
        return;
      }
      case 'hum': return this.questHumWake(c, stone);
      case 'bell_dig': if (!req.dig) this.questPlace(def, stone); return;
      case 'lanterns_lit':
        return this.sleeperProgress(this.lanterns.filter(l => l.lit && heightAt(l.x, l.z) >= (c.minHeight || 0)).length, true);
      case 'lantern_fed': {
        const l = this.namedLantern(c.which);
        if (l && l.lit && l.fuel >= (c.fuel || 1)) this.sleeperComplete();
        return;
      }
      case 'gather': {
        if (!isNight(this.time)) return;
        const n = [...this.players.values()].filter(p => !p.dead && Math.hypot(p.x - stone.x, p.z - stone.z) < RULES.SLEEPER.GATHER_RADIUS).length;
        return this.sleeperProgress(n, true);
      }
      case 'in_cave':   // frogs in that cave (W9) at once
        return this.sleeperProgress([...this.players.values()].filter(p => !p.dead && p.under === c.cave).length, true);
      case 'fog_walk':
        for (const p of this.players.values()) {
          if (p.dead) continue;
          if (p.fog >= RULES.SLEEPER.FOG_WALK) p.fogWalk = (p.fogWalk || 0) + dt;
          if ((p.fogWalk || 0) >= (c.seconds || 30) && p.warm) { this.send(p, { t: 'toast', msg: 'You came back out of the fog.' }); return this.sleeperComplete(); }
        }
    }
  },
  // The Landing's quest from the start again (an admin's /questreset, for the beta): the chain
  // back to step 1, the Tidewife asleep again (her beaten state forgotten), and step 1 carved now.
  questReset() {
    const S = this.sleeper;
    if (S.req && S.req.quest) this.questClear(S.req.key);
    this.chains.landing = { done: 0 };
    if (this.settlementReset) this.settlementReset();   // (the village starts again with it: settlement.js)
    if (this.bossForget) this.bossForget('tidewife');   // (asleep on the shore again: bosses.js)
    S.req = null;
    this.sleeperPick();
    return S.req && S.req.key;
  },
  // ---- the quest line's finds (flag settlement) ----
  // A step that needs things washed up for it: the sea glass near its stone (collect_order), or
  // the bell on the west sand by the wreck (ring_at). They stay until the step ends.
  questPlace(def, stone) {
    const c = def.conditions, Q = RULES.SLEEPER.QUEST;
    const near = (x, z, r) => { for (let i = 0; i < 60; i++) { const s = this.beachSpot(); if (s && Math.hypot(s.x - x, s.z - z) < r) return s; } return this.beachSpot(); };
    let keys = [], at = stone;
    if (c.type === 'bell_dig') return this.questBury(def, c);
    if (c.type === 'collect_order') keys = c.items;
    else if (c.type === 'ring_at') { keys = [c.what]; const rest = RULES.BOSSES.DORMANT && RULES.BOSSES.DORMANT[c.by]; if (rest) at = { x: rest.x + 3, z: rest.z + 9 }; }   // (on the sand beside her)
    this.questClear(def.key);
    for (const key of keys) {
      const s = c.type === 'ring_at' ? { x: at.x, z: at.z } : near(at.x, at.z, Q.NEAR);
      if (s) this.questWash(key, s, def.key);
    }
  },
  questWash(key, s, quest, extra) {
    const w = { key, x: s.x, z: s.z, day: this.day, data: { sleeper: true, quest, ...extra } };
    this.store.insertWashup(this.id, w).then(id => {
      w.id = id; this.washups.push(w);
      if (this.players.size) this.broadcast({ t: 'wash', w: this.washView(w) });
    }).catch(e => console.error('[sleeper] quest find not saved', e.message));
  },
  questClear(quest) {
    const gone = this.washups.filter(w => w.data && w.data.quest === quest);
    if (!gone.length) return;
    this.washups = this.washups.filter(w => !gone.includes(w));
    if (this.players.size) this.broadcast({ t: 'unwash', ids: gone.map(w => w.id) });
    for (const w of gone) this.store.deleteWashup(w.id).catch(e => console.error('[sleeper] quest find not removed', e.message));
  },
  // A frog picks up (or rings) one of the quest's finds (tides.js takeWashup asks first).
  // Returns true when it's dealt with here.
  questTake(p, w) {
    const req = this.sleeper.req, def = this.reqDef(), say = msg => this.send(p, { t: 'toast', msg });
    if (!req || !def || req.status !== 'active' || w.data.quest !== req.key) return false;
    const c = def.conditions;
    if (c.type === 'collect_order') {
      this.discover(p, (this.content.tide.find(t => t.key === w.key) || {}).entry || w.key);
      if (w.key === c.items[req.progress]) {
        this.washups = this.washups.filter(x => x !== w);
        this.broadcast({ t: 'unwash', ids: [w.id] });
        this.store.deleteWashup(w.id).catch(() => {});
        say(c.items.length - req.progress > 1 ? 'The glass is warm in your hand. The stone is waiting for the next.' : 'The last of them. Far off, the stone grinds.');
        this.sleeperProgress(1);
        return true;
      }
      p.dread = Math.min(100, p.dread + 6);
      say('Wrong. The glass slips through your fingers, and the sea takes all of it back.');
      req.progress = 0; this.saveReq(); this.sleeperChanged(req.stone, 'progress');
      const stone = this.carvings[req.stone];
      setTimeout(() => { if (this.sleeper.req === req && req.status === 'active') this.questPlace(def, stone); }, 1500);   // (and washes it up somewhere else)
      this.questClear(req.key);
      return true;
    }
    if (c.type === 'ring_at' || c.type === 'bell_dig') {
      this.discover(p, (this.content.tide.find(t => t.key === w.key) || {}).entry || w.key);
      this.broadcast({ t: 'fx', id: p.id, k: 'bell', x: w.x, z: w.z });
      if (c.type === 'bell_dig') {   // dug up, it rings any time: the sea draws back to listen
        say('The bell rings out over the water, and the sea draws back to listen. On the west sand, something answers it.');
        this.broadcast({ t: 'ebb', s: QR().DIG.EBB });
        if (c.by) this.broadcast({ t: 'bossfx', id: 0, k: 'stir', boss: c.by });
        this.sleeperComplete();
        return true;
      }
      if (Caves.tideLevel(this.time) > RULES.SLEEPER.QUEST.LOW_TIDE) { say('It rings, but the water swallows the sound. Not yet: when the sea is furthest out.'); return true; }
      say('The bell rings out over the flat sea. On the west sand, something answers it.');
      if (c.by) this.broadcast({ t: 'bossfx', id: 0, k: 'stir', boss: c.by });   // (her lanterns flicker in their sleep)
      this.sleeperComplete();
      return true;
    }
    return false;
  },
  // What a quest step's stone shows besides its words: the fire defence's count and timer, the
  // humming stones, the stakes over the bell.
  questView(req, def) {
    const c = def.conditions, v = {};
    if (c.type === 'defend_fires') {
      v.tally = [Math.min(req.lit || 0, req.need), req.need];
      if (req.ev) { v.ends = Math.max(0, req.ev.until - Date.now()); v.of = req.ev.of; v.event = 'defend'; }
    }
    if (c.type === 'hum' && req.hum) v.hum = { stones: req.hum.stones, seq: req.hum.seq, at: req.hum.at };
    if (c.type === 'bell_dig' && req.dig) v.dig = { x: req.dig.x, z: req.dig.z, stakes: req.dig.stakes, dug: !!req.dig.dug };
    return v;
  },

  // ---- step 1: keep two fires burning while things come up out of the surf ----
  // The two fires being defended (the Stilled that came for them ask: mobs/stilled.js), or null.
  questFires() {
    const req = this.sleeper && this.sleeper.req, ev = req && req.status === 'active' && req.ev;
    return ev ? ev.fires.map(id => this.fires.find(f => f.id === id)).filter(Boolean) : null;
  },
  questDefend(c, stone, dt) {
    const D = QR().DEFEND, req = this.sleeper.req, now = Date.now();
    if (!req.ev) {
      const near = this.fires.filter(f => !f.eternal && f.fuel > 0 && Math.hypot(f.x - stone.x, f.z - stone.z) < D.RADIUS);
      if ((req.lit || 0) !== near.length) { req.lit = near.length; this.sleeperChanged(stone.id, 'progress'); }
      if (near.length < req.need) return;
      req.ev = { fires: near.slice(0, req.need).map(f => f.id), until: now + D.SECONDS * 1000, of: D.SECONDS * 1000, next: 2 };
      this.broadcast({ t: 'toast', msg: 'The sea by the shore stone goes flat. Then something comes up out of it. Keep the fires burning!' });
      this.broadcast({ t: 'quest-event', k: 'defend', x: stone.x, z: stone.z, s: D.SECONDS });
      this.sleeperChanged(stone.id, 'event');
      return;
    }
    const ev = req.ev, fires = this.questFires(), lit = fires.filter(f => f.fuel > 0);
    // the fires burn faster while it lasts
    for (const f of lit) f.fuel = Math.max(0, f.fuel - WG.FIRES[f.kind].burn * (D.DRAIN - 1) * dt);
    if (lit.length && this.players.size) this.broadcast({ t: 'fires', list: fires.map(f => [f.id, r2(f.fuel), f.pot ? r2(f.pot.left) : null]) });
    req.lit = fires.filter(f => f.fuel > 0).length;
    if (req.lit < req.need) return this.questDefendEnd(false);
    if (now >= ev.until) return this.questDefendEnd(true);
    // one more out of the surf every so often for each frog nearby
    if (this.mobs && (ev.next -= dt) <= 0) {
      ev.next = D.EVERY;
      const near = [...this.players.values()].filter(p => !p.dead && !p.under && Math.hypot(p.x - stone.x, p.z - stone.z) < D.RADIUS * 2).length;
      const have = this.mobs.of('stilled').filter(s => s.quest).length;
      for (let n = Math.min(Math.max(1, near), D.MAX - have); n > 0; n--) {
        const at = this.questSurf(stone);
        this.mobs.spawn('stilled', at.x, at.z, { quest: true, face: Math.atan2(stone.x - at.x, stone.z - at.z) });
      }
    }
  },
  // A spot in the surf near the shore stone (where they come up), or a little way off it.
  questSurf(stone) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, r = 12 + Math.random() * 26, x = stone.x + Math.sin(a) * r, z = stone.z + Math.cos(a) * r, h = heightAt(x, z);
      if (h < .3 && h > -1.2) return { x: r2(x), z: r2(z) };
    }
    const a = Math.random() * Math.PI * 2;
    return { x: r2(stone.x + Math.sin(a) * 20), z: r2(stone.z + Math.cos(a) * 20) };
  },
  // One reached a fire: it hisses out part of it, and is gone.
  questDouse(s, f) {
    f.fuel = Math.max(0, f.fuel - QR().DEFEND.DOUSE);
    this.mobs.remove(s);
    this.broadcast({ t: 'fogburst', x: s.x, z: s.z });
    this.broadcast({ t: 'fires', list: [[f.id, r2(f.fuel), f.pot ? r2(f.pot.left) : null]] });
  },
  questDefendEnd(won) {
    const req = this.sleeper.req, stone = this.carvings[req.stone];
    req.ev = null;
    if (this.mobs) for (const s of this.mobs.of('stilled').filter(s => s.quest)) { this.mobs.remove(s); this.broadcast({ t: 'fogburst', x: s.x, z: s.z }); }
    this.broadcast({ t: 'quest-event', k: won ? 'won' : 'lost' });
    if (won) { this.broadcast({ t: 'toast', msg: 'They sink back into the surf. The fires are still burning.' }); return this.sleeperComplete(); }
    this.broadcast({ t: 'toast', msg: 'A fire went out, and they went back into the sea. Light two fires by the shore stone to try again.' });
    this.sleeperChanged(stone.id, 'progress');
  },

  // ---- step 3: the humming stones ----
  // Enough frogs at the stone wake three small stones round it, and the carving's tune.
  questHumWake(c, stone) {
    const req = this.sleeper.req, H = QR().HUM;
    if (req.hum) return;
    const n = [...this.players.values()].filter(p => !p.dead && Math.hypot(p.x - stone.x, p.z - stone.z) < RULES.SLEEPER.GATHER_RADIUS).length;
    if (n < Math.max(1, c.count | 0)) return;
    const ring = off => [0, 1, 2].map(i => { const a = stone.face + off + i * Math.PI * 2 / 3; return [r2(stone.x + Math.sin(a) * H.RING), r2(stone.z + Math.cos(a) * H.RING)]; });
    let stones = ring(Math.PI / 3);
    for (let off = 0; off < Math.PI * 2 / 3 && stones.some(([x, z]) => heightAt(x, z) < .3); off += .2) stones = ring(off);   // (all three on dry ground)
    const seq = [];
    while (seq.length < H.NOTES) { const i = Math.floor(Math.random() * 3); if (i !== seq[seq.length - 1]) seq.push(i); }
    req.hum = { stones, seq, at: 0, last: 0 };
    this.saveReq();
    this.broadcast({ t: 'toast', msg: 'Three small stones push up out of the ground around the watch stone, humming.' });
    this.sleeperChanged(stone.id, 'hum');
  },
  // A frog touches humming stone i: the next in the tune (and soon enough after the last), or
  // it all falls apart and the tune starts again.
  questHumTouch(p, i) {
    const req = this.sleeper.req, def = this.reqDef(), H = QR().HUM;
    if (!req || !def || req.status !== 'active' || def.conditions.type !== 'hum' || !req.hum || p.dead) return;
    const h = req.hum, at = h.stones[i];
    if (!at || Math.hypot(at[0] - p.x, at[1] - p.z) > H.REACH + RULES.REACH) return;
    const now = Date.now(), late = h.at > 0 && now - h.last > H.WINDOW * 1000;
    if (late) h.at = 0;
    if (h.seq[h.at] !== i) {
      h.at = 0; h.last = 0; this.saveReq();
      this.broadcast({ t: 'hum', i, ok: false, by: p.id });
      this.send(p, { t: 'toast', msg: late ? 'Too slow. The hum fades, and the tune starts again.' : 'Wrong stone. It goes quiet, and the tune starts again.' });
      return this.sleeperChanged(req.stone, 'progress');
    }
    h.at++; h.last = now;
    this.broadcast({ t: 'hum', i, ok: true, at: h.at, by: p.id });
    if (h.at >= h.seq.length) { this.broadcast({ t: 'toast', msg: 'All three hum together. Far under the sand, something hums back.' }); return this.sleeperComplete(); }
    this.saveReq();
    this.sleeperChanged(req.stone, 'progress');
  },

  // ---- step 4: the bell under the sand ----
  // Buried on dry sand beside the wreck, three driftwood stakes round the spot.
  questBury(def, c) {
    const req = this.sleeper.req, rest = (RULES.BOSSES.DORMANT && RULES.BOSSES.DORMANT[c.by]) || this.carvings[req.stone];
    let spot = null;
    for (let r = 8; r < 40 && !spot; r += 2) for (let a = 0; a < Math.PI * 2; a += .4) {
      const x = rest.x + 6 + Math.sin(a) * r, z = rest.z + Math.cos(a) * r, h = heightAt(x, z);
      if (h > .5 && h < 3 && !this.objectsNear(x, z, 5).some(o => !(o.state && o.state.gone) && Math.hypot(o.x - x, o.z - z) < 4)) { spot = { x: r2(x), z: r2(z) }; break; }   // (clear of palms and rocks, so E finds the bell)
    }
    spot = spot || { x: rest.x + 8, z: rest.z + 8 };
    this.questClear(def.key);
    req.dig = { ...spot, stakes: [0, 1, 2].map(i => { const a = i * Math.PI * 2 / 3 + .3; return [r2(spot.x + Math.sin(a) * 1.8), r2(spot.z + Math.cos(a) * 1.8)]; }), dug: false };
    this.saveReq();
  },
  questDig(p) {
    const req = this.sleeper.req, def = this.reqDef(), say = msg => this.send(p, { t: 'toast', msg });
    if (!req || !def || req.status !== 'active' || def.conditions.type !== 'bell_dig' || !req.dig || req.dig.dug || p.dead || p.under) return;
    if (Math.hypot(req.dig.x - p.x, req.dig.z - p.z) > QR().DIG.REACH + RULES.REACH) return;
    const h = this.held(p);
    if (!h || h.key !== 'shovel') return say('Something is buried here. You need a shovel in your hand to dig it up.');
    req.dig.dug = true;
    this.saveReq();
    this.fx(p, 'swing');
    this.questWash(def.conditions.what, { x: req.dig.x, z: req.dig.z }, def.key, { dug: true });   // (dug up: no tide pool round it)
    say('Your shovel rings on metal. A bell, green with age. Ring it.');
    this.sleeperChanged(req.stone, 'progress');
  },

  namedLantern(which) {
    const L = this.lanterns;
    if (which === 'east') return L.reduce((a, l) => (l.x > a.x ? l : a), L[0]);
    if (which === 'high') return L.reduce((a, l) => (heightAt(l.x, l.z) > heightAt(a.x, a.z) ? l : a), L[0]);
    if (which === 'spring') return L[1];
    return L[0];
  },
  // events from elsewhere in the simulation
  sleeperOnBug() { const def = this.reqDef(); if (def && def.conditions.type === 'bugs') this.sleeperProgress(1); },
  sleeperOnFind(key) { const def = this.reqDef(); if (def && def.conditions.type === 'find' && def.conditions.key === key) this.sleeperComplete(); },
  // Offer items at the stone (act on it).
  sleeperOffer(p, id) {
    const stone = this.carvings[id], req = this.sleeper.req, def = this.reqDef(), say = msg => this.send(p, { t: 'toast', msg });
    if (!stone || p.dead || Math.hypot(stone.x - p.x, stone.z - p.z) > RULES.SLEEPER.REACH + RULES.REACH + .9) return;
    if (!req || req.status !== 'active' || req.stone !== id || def.conditions.type !== 'offer') return;
    const item = def.conditions.item, give = Math.min(this.count(p, item), req.need - req.progress);
    if (give <= 0) return say(`It wants ${WG.ITEMS[item].toLowerCase()}. You have none.`);
    this.takeUpTo(p, item, give);
    say(`You leave ${give} ${WG.ITEMS[item].toLowerCase()} at the foot of the stone. ${req.progress + give >= req.need ? '' : 'The marks deepen.'}`.trim());
    this.fx(p, 'swing');
    this.sendMe(p);
    this.sleeperProgress(give);
  },
};

const messages = {
  'hum-touch'(p, msg) { if (questOn() && Number.isInteger(msg.i)) this.questHumTouch(p, msg.i); },
  'bell-dig'(p) { if (questOn()) this.questDig(p); },
};

module.exports = { methods, messages };
