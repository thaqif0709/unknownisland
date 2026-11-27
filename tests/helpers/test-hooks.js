// Loaded into the game server by the tests only (`node -r tests/helpers/test-hooks.js`),
// never in production. It changes nothing in the game's own code; it wraps two things:
//
// 1. The island always starts at midday in clear weather, so the Stilled (who only come
//    out at night) never interfere, and the weather can't change for the next ~7 minutes
//    (it only rolls at noon and at sunrise).
// 2. A `{ t: 'test', do, ... }` WebSocket message for setting things up quickly: give a
//    player items, put them somewhere, wash up a tide, carve an offering request, finish
//    boiling, set the time or weather, spawn and hit mobs. The answer comes back as `{ t: 'test', id, ... }`.
const path = require('path');
const SERVER = path.join(__dirname, '..', '..', 'server');
const storeModule = require(path.join(SERVER, 'store'));
const { Island } = require(path.join(SERVER, 'world'));
const WG = require(path.join(SERVER, 'shared', 'world-gen'));
const { newBucketId } = require(path.join(SERVER, 'systems', 'util'));

const MIDDAY = 0.51;   // just after noon: noon's weather roll has passed, night starts at 0.8

const createStore = storeModule.createStore;
storeModule.createStore = () => {
  const store = createStore();
  const loadIsland = store.loadIsland.bind(store);
  store.loadIsland = async id => {
    const data = await loadIsland(id);
    if (data) Object.assign(data, { time: MIDDAY, weather: 'clear', lastTickAt: Date.now() });
    return data;
  };
  return store;
};

const COMMANDS = {
  // { inv: { wood: 4 }, tools: ['pickaxe'], buckets: [{ water: 'clean' }] }
  give(p, { inv = {}, tools = [], buckets = [] }) {
    for (const [k, n] of Object.entries(inv)) this.give(p, k, n);
    for (const t of tools) this.addTool(p, t);
    for (const b of buckets) {   // a wooden bucket, full of clean water unless it says otherwise
      const water = b.water || 'clean';
      p.buckets.push({ id: newBucketId(), mat: 'wood', uses: 3, water, drinks: water === 'clean' ? WG.RULES.BUCKET.DRINKS : 0 });
    }
    this.sendMe(p);
    return { inv: p.inv, tools: p.tools };
  },
  // Down (P6) for ms instead of the usual time, to see what happens when nobody comes
  down(p, { ms }) {
    this.goDown(p);
    p.downedUntil = p.knockedUntil = Date.now() + ms;
    return { until: p.downedUntil };
  },
  // A tool's uses left (P3): { slot, d }
  wear(p, { slot, d }) {
    const s = p.slots && p.slots[slot];
    if (!s || !s.d) return { error: `no tool in slot ${slot}` };
    s.d = d; this.sendMe(p);
    return { d: s.d };
  },
  // Put the player at x, z (the client is told with a 'correct'). `under`: a cave id to
  // put them in that cave, or '' to bring them out (caves, W9).
  breath(p, { v }) { p.breath = v; return { breath: p.breath }; },   // (swimming.js: how much breath is left)
  place(p, { x, z, face, under, who }) {
    if (who) { const q = [...this.players.values()].find(q => q.name === who); if (!q) return { error: 'nobody called ' + who }; p = q; }   // (someone else: the browser's frog, from a bot)
    if (p.ride) this.dismount(p);   // (off a raft or a zip line first, P10)
    p.x = x; p.z = z; if (typeof face === 'number') p.face = face;
    p.lastPosAt = Date.now(); p.moving = false;
    if (under !== undefined) p.under = under || null;
    this.send(p, under !== undefined ? { t: 'correct', x, z, under: under || 0 } : { t: 'correct', x, z });
    return { x, z };
  },
  // A tide right now, as at sunrise.
  async tide() {
    await this.tide();
    return { washups: this.washups.map(w => this.washView(w)) };
  },
  // Carve an 'offer' request (the first one in the content, or `key`) on its stone.
  sleeperOffer(p, { key }) {
    const def = (this.content.sleeper || []).find(r => r.conditions && r.conditions.type === 'offer' && (!key || r.key === key));
    if (!def) return { error: 'no offer request in the content' };
    const stone = this.carvings.find(c => c.key === def.stone) || this.carvings[0];
    this.sleeper.req = { key: def.key, stone: stone.id, progress: 0, need: Math.max(1, def.conditions.count | 0), startDay: this.day,
      expiresDay: this.day + (def.days || 3), status: 'active', resolvedDay: null };
    this.saveReq();
    this.sleeperChanged(stone.id, 'new');
    return { key: def.key, item: def.conditions.item, need: this.sleeper.req.need, stone: { id: stone.id, x: stone.x, z: stone.z, face: stone.face } };
  },
  // A region's chain set to `done` steps answered, and its next step carved (as at dawn).
  chainAt(p, { region, done }) {
    this.chains[region] = { done: done | 0 };
    this.sleeperPick();
    const req = this.sleeper.req;
    return { key: req && req.key, stone: req && this.carvings[req.stone].key };
  },
  // The finds the current quest step washed up (S0).
  questFinds() { return { finds: this.washups.filter(w => w.data && w.data.quest).map(w => ({ id: w.id, key: w.key, x: w.x, z: w.z })) }; },
  // The current carving's state; given fields are set on it first (to move its clocks).
  // (evUntil: when a fire defence under way ends)
  sleeperReq(p, { endsAt, resolvedAt, evUntil }) {
    const req = this.sleeper.req;
    if (!req) return { error: 'none' };
    if (endsAt != null) req.endsAt = endsAt;
    if (resolvedAt != null) req.resolvedAt = resolvedAt;
    if (evUntil != null && req.ev) req.ev.until = evUntil;
    return { key: req.key, status: req.status, progress: req.progress, need: req.need, lit: req.lit, ev: req.ev || null, hum: req.hum || null, dig: req.dig || null };
  },
  carvings() { return { list: this.sleeperView() }; },
  questReset() { return { key: this.questReset() }; },
  // the village as saved, then loaded back (a restart, as far as the village is concerned)
  villageReload() { this.settlementLoad(JSON.parse(JSON.stringify(this.settlementSave()))); return this.villageView(); },
  // fill a project up to `left` short of done (S2), or empty it
  projectFill(p, { project: id, left = 0, reset, build }) {
    if (build) { this.projectForce(id, true, p); return this.villageView(); }   // (finished now, as /build does)
    const pr = require('../../server/content/projects').find(x => x.id === id), st = this.settlement.projects[id];
    if (reset) { st.have = {}; st.givers = {}; st.built = false; st.builtDay = null; return this.villageView(); }
    for (const [k, n] of Object.entries(pr.cost)) st.have[k] = Math.max(0, n - left);
    return this.villageView();
  },
  village(p, { stage, step, clearAt }) {
    if (stage) this.settlementSet(stage, 'a test');
    if (step) this.settlementStep(step);
    const out = { stage: this.settlement && this.settlement.stage, fire: this.fires.filter(f => f.eternal).map(f => ({ id: f.id, fuel: f.fuel })) };
    if (clearAt) out.clear = this.lights().some(l => Math.hypot(l.x - clearAt.x, l.z - clearAt.z) < l.r);   // (is that spot in light that clears the fog)
    return out;
  },
  // the villagers (S3): bring some (`come`: an id, 'all' or 'none'), step them `steps` times of `dt` s
  // as if someone were watching, and say where everyone is
  villagers(p, { come, steps = 0, dt = .25, celebrate }) {
    if (come) this.villagerForce(come);
    if (celebrate === false) this.celebrateUntil = 0; else if (celebrate) this.villagersCelebrate();
    for (let i = 0; i < steps; i++) this.villagersStep(dt, true);
    return { arrived: [...this.settlement.arrived], list: [...this.villagers.values()].map(v => ({ id: v.id, x: v.x, z: v.z, pose: v.pose, goal: this.villagerGoal(v) })) };
  },
  // The chess table's game as a given position (b: 64 squares, a1 first; turn 'w' or 'b'), mid-game
  chessPos(p, { b, turn = 'w', castle = '' }) {
    const g = this.chessGame();
    const pos = { b, turn, castle, ep: -1, half: 0, full: 20 };
    Object.assign(g, { pos, keys: [require(path.join(SERVER, 'shared', 'chess')).key(pos)], over: null, last: null, moves: 10 });
    this.chessSend();
    return { ok: true };
  },
  bossForget(p, { boss }) { return { ok: this.bossForget(boss) }; },
  // Every bucket on a fire is done boiling.
  boil() {
    for (const f of this.fires) if (f.pot) f.pot.left = 0;
    return { pots: this.fires.filter(f => f.pot).map(f => f.id) };
  },
  // Set the clock (0 = midnight, .5 = noon; night is before .22 and from .8), the weather,
  // and/or the player's hunger (and the like; warmth: the Teeth's, C6; idle: seconds since they last moved).
  set(p, { time, weather, hunger, thirst, health, energy, day, warmth, dread, idle }) {
    if (typeof idle === 'number') p.activeAt = Date.now() - idle * 1000;   // (last moved this many seconds ago: sleep.js)
    if (typeof dread === 'number') { p.dread = dread; this.sendMe(p); }
    if (typeof warmth === 'number') { p.warmth = warmth; p.warmthSent = null; }
    if (typeof day === 'number') this.day = day;   // (the moon follows the day: WG.moonPhase)
    if (typeof health === 'number') { p.health = health; this.sendMe(p); }
    if (typeof energy === 'number') { p.energy = energy; this.sendMe(p); }
    if (typeof hunger === 'number') { p.hunger = hunger; this.sendMe(p); }
    if (typeof thirst === 'number') { p.thirst = thirst; this.sendMe(p); }
    if (typeof time === 'number') this.time = time;
    if (weather) { this.weather = weather; if (weather !== 'rain' && weather !== 'storm') this.rainedToday = false; }   // (and a crop isn't counted as rained on: farming.js)
    this.updateEnv();
    return { time: this.time, weather: this.weather };
  },
  // Where p would wake now (checkpoints.js respawnPoint: a bed, B3; a hearth; the beach).
  respawnAt(p) { const at = this.respawnPoint(p); return { x: at.x, z: at.z, say: at.say || '' }; },
  // Put blocks straight in (B1): cells [[i, k, j, m, s, r, u], ...], or { clear: true } to empty the island of them.
  blockSet(p, { cells = [], clear }) {
    const B = require(path.join(SERVER, 'shared', 'blocks'));
    if (clear) this.blocks.clear();
    for (const [i, k, j, m, s, r = 0, u = 0] of cells) this.blocks.set(B.key(i, k, j), { m, s, r, u, o: 0 });
    this.broadcast({ t: 'block', set: cells.map(([i, k, j, m, s, r = 0, u = 0]) => [i, k, j, m, s, r, u, 0]) });
    return { n: this.blocks.size };
  },
  // What grows in a plot (farming, G1): { i, k, j, cr: { c, g, w } }; and what stands on a shelf
  // (shelfSet: puts a shelf there too, turned r).
  cropSet(p, { i, k, j, cr }) {
    const B = require(path.join(SERVER, 'shared', 'blocks')), b = this.blockAt(i, k, j);
    if (!b) return { error: 'no block' };
    b.cr = cr; this.broadcast({ t: 'block', set: [this.blockTouched({ i, k, j }, b)] });
    void B; return { ok: true };
  },
  shelfSet(p, { i, k, j, r = 0, sh }) {
    const B = require(path.join(SERVER, 'shared', 'blocks')), b = { m: 'planks', s: 'shelf', r, u: 0, o: 0, p: 0, sh };
    this.blocks.set(B.key(i, k, j), b);
    this.broadcast({ t: 'block', set: [this.blockTouched({ i, k, j }, b)] });
    return { ok: true };
  },
  // Somewhere near (x, z) with open ground for a size x size patch of blocks (B1): every cell of it
  // could take a block on the ground. { i, j } its corner, or { none: true }.
  openGround(p, { x, z, size = 3 }) {
    const B = require(path.join(SERVER, 'shared', 'blocks'));
    for (let r = 0; r < 60; r += 2) for (let a = 0; a < 6.28; a += .5) {
      const i0 = Math.floor(x + Math.cos(a) * r), j0 = Math.floor(z + Math.sin(a) * r);
      const w = { ...this.blockWorld({ x: i0 + size / 2, z: j0 + size / 2, stand: 0 }), from: null, frogs: [] };   // (what stands around that spot)
      let ok = true;
      for (let di = 0; di < size && ok; di++) for (let dj = 0; dj < size && ok; dj++) {
        const i = i0 + di, j = j0 + dj, k = B.groundLevel(WG.heightAt, i, j);
        if (B.canPlace(w, i, k, j) || WG.heightAt(i + .5, j + .5) < .5) ok = false;
      }
      if (ok) return { i: i0, j: j0 };
    }
    return { none: true };
  },
  // A mob of `kind` at x, z (with any extra fields in opts).
  spawn(p, { kind, x, z, opts = {} }) {
    const m = this.mobs.spawn(kind, x, z, opts);
    return { mob: { id: m.id, kind: m.kind, x: m.x, z: m.z, hp: m.hp, state: m.state } };
  },
  // Hit a mob: { mob: its id, amount, source: ['fire'] }. (Not `id`: that's the request's.)
  mobHit(p, { mob, amount, source }) {
    const m = this.mobs.byId(mob);
    if (!m) return { error: `no mob ${mob}` };
    const dmg = this.mobs.hit(m, { amount, source, from: p });
    return { dmg, hp: m.hp, gone: !!m.gone };
  },
  // Start a minigame for this player: { type, difficulty, ms }. The reply has the game's id
  // (`game`) and a right answer (the player gets the puzzle itself as a 'minigame' message).
  minigame(p, { type, difficulty, ms }) {
    const done = this.minigames.start(p, type, { difficulty, ms });
    done.catch(() => {});
    return this.minigames.solution(p) || { error: 'did not start' };
  },
  // A mob into a state now ({ mob: its id, state }), to test what happens in it.
  // A mob's warning turned red (or white) after it's drawn: { mob, tell } (combat2: what can be blocked)
  mobTell(p, { mob, tell }) {
    const m = this.mobs.byId(mob);
    if (!m || !m.telegraphed) return { error: `no telegraph on ${mob}` };
    m.telegraphed.tell = tell;
    return { tell };
  },
  // Your Glow (combat2): { v }
  glow(p, { v }) { p.glow = v; return { glow: p.glow }; },
  mobState(p, { mob, state }) {
    const m = this.mobs.byId(mob);
    if (!m) return { error: `no mob ${mob}` };
    this.mobs.setState(m, state);
    return { state: m.state };
  },
  // A region's chain done: its boss is called, as when the last request is answered (C1).
  summonBoss(p, { region }) { this.summonBoss(region); return { bosses: this.bossState ? [...this.bossState.values()].map(b => this.bossView(b)) : [] }; },
  // Call a boss to (x, z) now (C0): { boss: its id, x, z }; the reply has its state.
  boss(p, { boss, x, z, now, wake }) {   // (`now`: it comes at once, whatever its time, as an admin's /boss; `wake`: as if woken where it lay, getting up first)
    if (wake) this.bossWakeNext = boss;
    const b = this.bossCall(boss, { x, z, again: true, now: !!now });
    return b ? { boss: this.bossView(b) } : { error: `no boss ${boss}` };
  },
  // Fishing (P7): the fish bites now ({ fish: its key, game: the minigame to land it with }).
  bite(p, { fish, game }) {
    if (!p.fishing) return { error: 'not fishing' };
    Object.assign(p.fishing, { biteAt: 0, only: fish || null, game: game || null });
    return { ok: true };
  },
  // A right answer to the player's current minigame ({ game: its id, answer }).
  // An avalanche above p now, whatever the slope (server/systems/teeth.js).
  avalanche(p) { const av = this.startAvalanche(p, true); return { avalanche: av && { id: av.id, x: av.x, z: av.z, dx: av.dx, dz: av.dz, len: av.len, w: av.w } }; },
  solve(p) { return this.minigames.solution(p) || { error: 'no game' }; },
  mobs() { return { mobs: this.mobs.list.filter(m => !m.gone).map(m => ({ id: m.id, kind: m.kind, x: m.x, z: m.z, state: m.state, hp: m.hp, t: m.t })) }; },
  // A sunrise's own changes now (the systems' onDawn hooks: crab pots filling, regions ...).
  dawn() { this.dawnHooks(1); return { ok: true }; },
  // Set the time of day (0-1), e.g. for the tide in a sea cave.
  time(p, { at }) { this.time = at % 1; return { time: this.time }; },
  // Open a region right away (the Veil lifts now, not at the next dawn).
  open(p, { region }) {
    if (!this.regionState) this.regionState = new Map();
    this.regionState.set(region, { region, openedDay: this.day - 1, liftedDay: this.day });
    this.broadcast({ t: 'regions', open: this.openRegions(), lifted: [region] });
    return { open: this.openRegions() };
  },
  // Knock the player down, as the Stilled do.
  async knock(p) { await this.knock(p); return { until: p.knockedUntil }; },
  // Change a fire: { fire: id, fuel } sets its fuel; { fire: id, remove: true } takes it away
  // (as the fog does when it reclaims a clearing).
  // a bug or small animal of that kind beside the player, to catch (bugs.js)
  bug(p, { key, x, z, clear }) {
    if (clear) this.bugs = [];   // (and the ones already about are gone)
    const b = { id: this.nextBug++, key, x: x ?? p.x + .6, z: z ?? p.z, until: Date.now() + 600000 };
    this.bugs.push(b); this.broadcast({ t: 'bugs', list: this.bugs.map(q => [q.id, q.key, q.x, q.z]) });
    return { bug: b.id };
  },
  // which kinds could turn up at a spot now (as updateBugs chooses): { time, weather, x, z } optional
  bugKinds(p, { x = p.x, z = p.z }) { return { kinds: this.bugKindsAt ? this.bugKindsAt(x, z).map(k => k.key) : [] }; },
  fire(p, { fire, fuel, remove, coldFor }) {   // (coldFor: seconds it has already been cold, for crumbling: fires.js)
    const f = this.fires.find(x => x.id === fire);
    if (!f) return { error: `no fire ${fire}` };
    if (remove) { this.fires = this.fires.filter(x => x !== f); this.broadcast({ t: 'unfire', id: f.id }); return { removed: true }; }
    if (typeof fuel === 'number') f.fuel = fuel;
    if (typeof coldFor === 'number') f.coldFor = coldFor;
    return { fuel: f.fuel };
  },
  state(p) {
    return { day: this.day, time: this.time, weather: this.weather, env: this.env, stilled: this.mobs.of('stilled').length, inv: p ? { ...p.inv } : null, dread: p ? p.dread : null, warm: p ? p.warm : null };
  },
};

const onMessage = Island.prototype.onMessage;
Island.prototype.onMessage = function (p, msg) {
  if (!msg || msg.t !== 'test') return onMessage.call(this, p, msg);
  const cmd = Object.prototype.hasOwnProperty.call(COMMANDS, msg.do) ? COMMANDS[msg.do] : null;
  const reply = r => this.send(p, { t: 'test', ...r, id: msg.id });   // the request's id always wins
  if (!cmd) return reply({ error: `no test command "${msg.do}"` });
  return Promise.resolve().then(() => cmd.call(this, p, msg)).then(reply, e => reply({ error: e.message }));
};

console.log('[tests] test hooks loaded: midday, clear weather, test commands on');
