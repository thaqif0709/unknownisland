// Foraging (flag forage): what E does to the things that grow and wash up on the Landing,
// crab pots, the water and the Cooking Shelter some recipes need, and being well fed.
// Where things grow is WG.generateObjects (and the land bridge's chunks, objects.js); how long
// they take to come back is WG.THINGS; how they look is public/js/111-forage.js. Raw food roasts
// at a fire like fish (fishing.js cookFish, from ITEM_INFO.cooks); new fish are in
// server/content/fish.js (their tide, deep and dawn rules are checked in fishing.js fishFor).
//
// - Shellfish rocks and reef crabs only at low tide (RULES.FORAGE.LOW_TIDE).
// - A beehive stings you (FORAGE.STING health) unless there's a torch in your hand.
// - Taro needs a shovel in hand; glowcaps only show (and can be picked) at night.
// - Crab pots: hold one and press E facing shallow sea ({ t: 'pot-set' }); after the next sunrise
//   there are crabs or shrimp in it; E by it ({ t: 'pot-take', id }) takes the catch, or the pot
//   when it's empty. Up to POT.MAX each, saved with the island (`pots`), everyone sees them.
// - Well fed: food with `fed: [kind, seconds]` (ITEM_INFO) sets p.fed; players.js and warmth.js
//   read fedBy(p, kind), and `me` carries it so the browser can show it (and see further).
const WG = require('../shared/world-gen');
const Caves = require('../shared/caves');
const { RULES, ITEMS, heightAt } = WG;
const { r2, REACH_SLACK } = require('./util');

const on = () => WG.feature('forage');
const F = () => RULES.FORAGE;
const say = (isl, p, msg) => isl.send(p, { t: 'toast', msg });

function pick(item, gone, said, n) {
  return function (p, o, { say, changed }) {
    if (!on()) return;
    const s = o.state;
    if (s.picked) return say(gone);
    const got = n || F().PICK;
    s.picked = true; s.pickedDay = this.day;
    this.give(p, item, got);
    this.fx(p, 'swing');
    say(`${said} +${got} ${ITEMS[item].toLowerCase()}`);
    changed();
  };
}

const methods = {
  // Is the tide out far enough for the shellfish (and reef crabs)?
  lowTide(t = this.time) { return Caves.tideLevel(t) < F().LOW_TIDE; },
  // Being well fed: the kind p is fed with now (or false).
  fedBy(p, kind) { return !!(p.fed && p.fed.k === kind && p.fed.until > Date.now()); },
  fedView(p) { return p.fed && p.fed.until > Date.now() ? { k: p.fed.k, left: Math.round((p.fed.until - Date.now()) / 1000) } : null; },
  // Eating something that leaves you well fed (inventory.js eat).
  feed(p, info) {
    if (!info.fed || (!on() && !info.together)) return;   // (a village meal leaves you well fed with or without foraging: meals.js)
    const [k, secs] = info.fed;
    p.fed = { k, until: Date.now() + secs * 1000 };
    if (k === 'energy') { p.energy = 100; p.exhausted = false; }
  },
  // Where some recipes have to be made: by the Cooking Shelter, once the village has built it
  // (with no village, by any lit fire). Returns '' if p is there, or what to say.
  cookhouseCheck(p) {
    if (this.projectBuiltOn && WG.feature('settlement')) {
      if (!this.projectBuiltOn('cookhouse')) return 'Only the village’s Cooking Shelter has a pot big enough. Build it first.';
      const at = WG.SETTLEMENT.table;
      return Math.hypot(at.x - p.x, at.z - p.z) < RULES.FORAGE.COOK_REACH ? '' : 'Make this at the Cooking Shelter.';
    }
    return this.fires.some(f => f.fuel > 0 && Math.hypot(f.x - p.x, f.z - p.z) < RULES.REACH + 1.5) ? '' : 'You need to be by a lit fire to make this.';
  },
  // A bucket of clean water p carries, with a drink left in it (or null).
  cleanBucket(p) { return (p.buckets || []).find(b => b.water === 'clean' && b.drinks > 0) || null; },
  useWater(p) {
    const b = this.cleanBucket(p);
    if (!b) return false;
    b.drinks--;
    if (b.drinks <= 0) { b.water = 'none'; if (b.uses <= 0) p.buckets = p.buckets.filter(x => x !== b); }
    return true;
  },

  // ---- crab pots ----
  potsView() { return (this.pots || []).map(k => ({ id: k.id, x: k.x, z: k.z, by: k.by, n: Object.values(k.catch || {}).reduce((a, b) => a + b, 0) })); },
  sendPots() { if (this.players.size) this.broadcast({ t: 'pots', list: this.potsView() }); },
  potsSave() { return (this.pots || []).map(k => ({ ...k, catch: k.catch ? { ...k.catch } : null })); },
  setCrabPot(p, { a } = {}) {
    if (!on() || p.dead || p.under) return;
    if (typeof a === 'number' && Number.isFinite(a)) p.face = a;   // (where you aim)
    const h = this.held(p);
    if (!h || h.key !== 'crab_pot') return;
    const x = r2(p.x + Math.sin(p.face) * 1.6), z = r2(p.z + Math.cos(p.face) * 1.6), g = heightAt(x, z), P = F().POT;
    if (g > P.DEPTH[1]) return say(this, p, 'Face the sea, where it’s shallow, to set the pot.');
    if (g < P.DEPTH[0]) return say(this, p, 'Too deep here. Set it where you could wade.');
    this.pots = this.pots || [];
    if (this.pots.filter(k => k.by === p.id).length >= P.MAX) return say(this, p, `You already have ${P.MAX} crab pots out. Take one back first.`);
    if (!this.take(p, 'crab_pot', 1)) return;
    this.nextPot = Math.max(this.nextPot || 1, ...this.pots.map(k => k.id + 1));
    this.pots.push({ id: this.nextPot++, x, z, by: p.id, catch: null });
    this.fx(p, 'swing');
    this.sendPots(); this.sendMe(p);
    say(this, p, 'You set the crab pot. Come back after the sun comes up.');
  },
  takeCrabPot(p, { id }) {
    const k = (this.pots || []).find(k => k.id === id);
    if (!on() || !k || p.dead || Math.hypot(k.x - p.x, k.z - p.z) > F().POT.REACH + REACH_SLACK) return;
    if (k.catch) {
      const got = Object.entries(k.catch).map(([item, n]) => (this.give(p, item, n), `${n} ${ITEMS[item].toLowerCase()}`));
      for (const item of Object.keys(k.catch)) this.discover(p, item);
      k.catch = null;
      say(this, p, `You haul up the pot: ${got.join(' and ')}. It goes back down for tomorrow.`);
    } else {
      if (k.by !== p.id) return say(this, p, 'Empty. Someone else’s pot; best leave it.');
      if (this.give(p, 'crab_pot', 1, { sack: false }) < 1) return say(this, p, 'Your bag is full.');
      this.pots = this.pots.filter(x => x !== k);
      say(this, p, 'Nothing in it yet. You take the pot back.');
    }
    this.fx(p, 'swing');
    this.sendPots(); this.sendMe(p);
  },
};

// What E does to each (`this` is the Island).
const uses = {
  mushroom: { use: pick('mushroom', 'Only stalks left. More will come up by morning.', 'Mushrooms, into your bag. Roast them at a fire.') },
  mint: { use: pick('mint', 'Picked bare. New leaves by morning.', 'Wild mint. It smells of somewhere cool.') },
  seaweed: { use: pick('seaweed', 'The sea will bring more by morning.', 'Seaweed, cold and salty.') },
  garlic: { use: pick('garlic', 'Dug up already. More by morning.', 'Wild garlic. Your eyes water a little.') },
  nest: { use: pick('egg', 'Empty. The bird will lay again by morning.', 'An egg, still warm. Bake it in the embers.', 1) },
  taro: {
    use(p, o, { say, changed }) {
      if (!on()) return;
      const s = o.state;
      if (s.picked) return say('Dug up. New roots in a couple of days.');
      const shovel = this.toolFor(p, 'shovel');
      if (!shovel) return say(`The root is deep. You need a shovel in hand to dig it up.${this.hasTool(p, 'shovel') ? ' Hold your shovel (1-8).' : ''}`);
      s.picked = true; s.pickedDay = this.day;
      this.give(p, 'taro', 2);
      this.fx(p, 'swing', o.id);
      say(`Taro roots, muddy and heavy. Roast them at a fire. +2 taro root${this.wearTool(p, shovel)}`);
      changed();
    },
  },
  hive: {
    use(p, o, { say, changed }) {
      if (!on()) return;
      const s = o.state;
      if (s.picked) return say('The bees are rebuilding. There’ll be honey again in a couple of days.');
      s.picked = true; s.pickedDay = this.day;
      this.give(p, 'honey', 2);
      this.fx(p, 'swing');
      const h = this.held(p);
      if (h && h.key === 'torch') say('The smoke of your torch keeps the bees sleepy. +2 wild honey');
      else {
        if (!p.creative) { p.health = Math.max(1, p.health - F().STING); p.dread = Math.min(100, p.dread + 4); }
        say('Ow! The bees sting you as you reach in. (A torch in hand would calm them.) +2 wild honey');
      }
      changed();
    },
  },
  salt: {
    use(p, o, { say, changed }) {
      if (!on()) return;
      const s = o.state;
      if (s.left <= 0) return say('Scraped bare. The sea spray will crust it white again in a couple of days.');
      s.left--; this.give(p, 'salt', 1);
      if (s.left <= 0) { s.picked = true; s.pickedDay = this.day; }   // (the rock stays, bare: objects.js regrow brings the salt back)
      this.fx(p, 'swing', o.id);
      say('You scrape the white crust off the rock. +1 sea salt');
      changed();
    },
  },
  shells: {
    use(p, o, { say, changed }) {
      if (!on()) return;
      const s = o.state;
      if (!this.lowTide()) return say('The sea covers these rocks. Come back at low tide.');
      if (s.picked) return say('Picked clean. The tide will bring more by morning.');
      const item = o.id % 2 ? 'limpets' : 'mussels';
      s.picked = true; s.pickedDay = this.day;
      this.give(p, item, 2);
      this.fx(p, 'swing');
      say(`${ITEMS[item]}, prised off the wet rock. Steam them at a fire. +2 ${ITEMS[item].toLowerCase()}`);
      changed();
    },
  },
  glowcap: {
    use(p, o, ctx) {
      if (!on()) return;
      if (WG.nightFactor(this.time) < .5) return ctx.say('Only a damp patch of moss. Whatever grows here comes out at night.');
      return pick('glowcap', 'Picked. More will glow here tomorrow night.', 'A glowcap, cold and faintly blue.', 1).call(this, p, o, ctx);
    },
  },
};

const messages = {
  'pot-set'(p, msg) { return this.setCrabPot(p, msg); },
  'pot-take'(p, msg) { return this.takeCrabPot(p, msg); },
};

// At sunrise every crab pot in the water fills (if it's empty).
function onDawn() {
  if (!on() || !this.pots || !this.pots.length) return;
  const P = F().POT;
  for (const k of this.pots) {
    if (k.catch) continue;
    const n = P.CATCH[0] + Math.floor(Math.random() * (P.CATCH[1] - P.CATCH[0] + 1)), c = {};
    for (let i = 0; i < n; i++) { const item = Math.random() < P.CRAB ? 'reef_crab' : 'shrimp'; c[item] = (c[item] || 0) + 1; }
    k.catch = c;
  }
  this.sendPots();
}
function onJoin() { return on() ? { pots: this.potsView() } : {}; }

module.exports = { methods, messages, uses, onDawn, onJoin };
