// The Teeth's own things (task C6, flag `region-teeth`): what E does to ice, crystal, pine
// resin, snow hares' forms and ice holes; the Teeth's blizzards; and fishing through the ice.
// Where they lie is the region file (server/regions/teeth.js, `spawnMore`); how they look is
// public/js/112-the-teeth.js; warmth is server/systems/warmth.js.
//
// Blizzards: up in the Teeth, a storm (or a fog storm) is a blizzard, and so is rain at night.
// While the White Ram is out there's always one. Clients get { t: 'teeth', blizzard } when it
// changes (and `teeth` in the welcome).
//
// Crystal lamps: one in hand lights the way like a torch (the fog, the Dark underground, blows
// that carry light) but never burns out and gives no warmth.
//
// Avalanches: now and then the snow on a steep slope above a frog breaks loose. Clients get
// { t: 'avalanche', id, x, z (where it starts), dx, dz (the way it runs), len, w, warn, speed }:
// it rumbles for `warn` s, then runs down the corridor; anyone in it as the front passes (and
// not beside a boulder) is knocked down, hurt and chilled. RULES.TEETH.AVALANCHE.
const WG = require('../shared/world-gen');
const { ITEMS, RULES, heightAt } = WG;

const on = () => WG.feature('region-teeth') && WG.feature('bigworld');
const T = () => RULES.TEETH;
const AV = () => RULES.TEETH.AVALANCHE;

// Take one of `item` (two with `tool` in hand; with `need`, only with it) from a thing that runs out.
function dig(item, tool, verb, need) {
  return function (p, o, { say, changed }) {
    const used = tool && this.toolFor(p, WG.itemInfo(tool).tool), s = o.state, got = used ? 2 : 1;
    if (need && !used) return say(need);
    s.left--; this.give(p, item, got);
    if (s.left <= 0) { s.gone = true; s.goneDay = this.day; }
    this.fx(p, 'swing', o.id);
    say(`${verb} +${got} ${ITEMS[item].toLowerCase()}${this.wearTool(p, used)}`);
    changed();
  };
}

const uses = {
  ice: { reach: 1.5, use: dig('ice', 'pickaxe', 'You break off a slab of ice:') },
  crystal: { reach: 1.4, use: dig('crystal', 'pickaxe', 'You prise crystal out of the rock:', 'It’s set deep in the rock. You need a pickaxe.') },
  pinesap: { use: dig('pine_resin', null, 'You scrape the split pine:') },
  hare: {
    use(p, o, { say, changed }) {
      const s = o.state;
      if (s.picked) return say('Only snow in it now. The hares will be back tonight.');
      s.picked = true; s.pickedDay = this.day;
      this.give(p, 'hare_fur', 2);
      this.fx(p, 'swing');
      say('Soft white fur, shed where a hare slept: +2 hare fur');
      changed();
    },
  },
  icehole: {
    reach: 2,
    use(p, o, { say }) {
      say(this.holdingRod && this.holdingRod(p) ? 'Hold E to drop your line through the ice.' : 'Black water under the ice, very deep. A fishing rod would reach down into it.');
    },
  },
};

const methods = {
  // Is it a blizzard up in the Teeth? (and how hard: 1, or more when the Ram is angry)
  teethBlizzard() {
    if (!on()) return 0;
    const ram = this.bossState && this.bossState.get('ram');
    if (ram && ram.state === 'fighting' && ram.mob && !ram.mob.gone) return ram.mob.phase ? 1.5 : 1;
    const e = this.env || {};
    return e.storm || e.fogStorm || (e.rain && WG.nightFactor(this.time) > .5) ? 1 : 0;
  },
  inTeeth(p) { return on() && !p.under && WG.regionAt(p.x, p.z) === 'teeth'; },
  inSnow(p) { return this.inTeeth(p) && heightAt(p.x, p.z) >= T().SNOW_LINE; },
  // Standing by bare rock: a boulder or a standing stone beside you, or ground too steep for snow.
  onBareRock(p) {
    if (WG.slopeAt(p.x, p.z).g > 1.2) return true;
    return this.objectsNear(p.x, p.z, T().FROZEN.ROCK + 1).some(o => (o.type === 'rock' || o.type === 'standing') && !(o.state && o.state.gone)
      && Math.hypot(o.x - p.x, o.z - p.z) < T().FROZEN.ROCK + (o.r || .5));
  },
  // A fire, a lit lantern or a planted torch within r of (x, z).
  flameNear(x, z, r) {
    return this.fires.some(f => f.fuel > 0 && Math.hypot(f.x - x, f.z - z) < r)
      || this.lanterns.some(l => l.lit && Math.hypot(l.x - x, l.z - z) < r)
      || (this.torches || []).some(t => Math.hypot(t.x - x, t.z - z) < r);
  },
  // A crystal lamp in p's hand?
  lampInHand(p) { if (!on()) return false; const h = this.held(p); return !!h && h.key === 'crystal_lamp' && this.count(p, 'crystal_lamp') > 0; },
  // Lights that push the fog back (added to lights(), lanterns.js): crystal lamps in hand.
  lampLights() {
    if (!on()) return [];
    const out = [];
    for (const p of this.players.values()) if (!p.dead && !p.under && this.lampInHand(p)) out.push({ x: p.x, z: p.z, r: T().LAMP.LIGHT });
    return out;
  },
  // The snow above p breaks loose: an avalanche that will run down through where they stand.
  // Only below a slope steep enough (unless `force`); returns it, or null.
  startAvalanche(p, force) {
    const A = AV(), s = WG.slopeAt(p.x, p.z);
    let ux = s.gx / (s.g || 1), uz = s.gz / (s.g || 1);   // uphill
    if (s.g < .05) { ux = -Math.sin(p.face || 0); uz = -Math.cos(p.face || 0); }
    const climb = (heightAt(p.x + ux * A.UP / 2, p.z + uz * A.UP / 2) - heightAt(p.x, p.z)) / (A.UP / 2);
    if (!force && climb < A.SLOPE) return null;
    const av = {
      id: this.nextAvalanche = (this.nextAvalanche || 0) + 1,
      x: +(p.x + ux * A.UP).toFixed(2), z: +(p.z + uz * A.UP).toFixed(2), dx: +(-ux).toFixed(3), dz: +(-uz).toFixed(3),
      len: A.UP + A.PAST, w: A.WIDTH, at: Date.now() + A.WARN * 1000, hit: new Set(),
    };
    (this.avalanches || (this.avalanches = [])).push(av);
    p.avalancheAt = Date.now();
    this.broadcast({ t: 'avalanche', id: av.id, x: av.x, z: av.z, dx: av.dx, dz: av.dz, len: av.len, w: av.w, warn: A.WARN, speed: A.SPEED });
    return av;
  },
  // Caught as the front of an avalanche passes: knocked down, hurt and chilled (safe beside a boulder).
  caughtInAvalanche(p) {
    const A = AV(), R = T().FROZEN.ROCK;
    const rock = this.objectsNear(p.x, p.z, R + 1).some(o => (o.type === 'rock' || o.type === 'standing') && !(o.state && o.state.gone) && Math.hypot(o.x - p.x, o.z - p.z) < R + (o.r || .5));
    if (rock) return this.send(p, { t: 'toast', msg: 'The snow thunders past either side of the rock. You’re safe behind it.' });
    if (this.combatGuard && this.combatGuard(p, A.DMG)) return;   // rolled clear, or it downs you
    const now = Date.now();
    p.knockedUntil = Math.max(p.knockedUntil || 0, now + A.DOWN_MS);
    p.health = Math.max(1, p.health - A.DMG);
    this.chill(p, A.CHILL);
    this.broadcast({ t: 'knocked', id: p.id });
    this.send(p, { t: 'toast', msg: 'The avalanche bowls you over and buries you. You dig yourself out, half frozen.' });
    this.sendMe(p);
  },
  // An ice hole close enough to fish through (casting with a rod drops the line into it).
  iceHoleNear(p) {
    if (!on()) return null;
    let best = null, bd = T().ICEHOLE_REACH;
    for (const o of this.objectsNear(p.x, p.z, bd)) {
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (o.type === 'icehole' && d <= bd) { bd = d; best = o; }
    }
    return best;
  },
};

function onTick(dt) {
  const b = this.teethBlizzard();
  if (b !== (this.teethWas || 0)) {
    this.teethWas = b;
    this.broadcast({ t: 'teeth', blizzard: b });
  }
  if (on()) avalanches.call(this, dt, b);
}
// Start avalanches above frogs in the snow now and then, and run the ones under way.
function avalanches(dt, blizzard) {
  const A = AV(), now = Date.now(), list = this.avalanches || (this.avalanches = []);
  if ((this.avalancheT = (this.avalancheT || 0) + dt) >= A.EVERY) {
    this.avalancheT = 0;
    for (const p of this.players.values()) {
      if (list.length >= A.MAX || p.dead || this.watching(p) || !this.inSnow(p) || now - (p.avalancheAt || 0) < A.COOLDOWN * 1000) continue;
      if (Math.random() < A.CHANCE * (blizzard ? A.BLIZZARD : 1)) this.startAvalanche(p);
    }
  }
  for (const av of list) {
    const front = (now - av.at) / 1000 * A.SPEED;
    if (front < 0) continue;
    if (front > av.len + 10) { av.done = true; continue; }
    for (const p of this.players.values()) {
      if (p.dead || p.under || av.hit.has(p.id)) continue;
      const rx = p.x - av.x, rz = p.z - av.z, along = rx * av.dx + rz * av.dz, side = Math.abs(rz * av.dx - rx * av.dz);
      if (side > av.w / 2 || along < 0 || along > av.len || along > front || along < front - 8) continue;
      av.hit.add(p.id);
      this.caughtInAvalanche(p);
    }
  }
  if (list.some(a => a.done)) this.avalanches = list.filter(a => !a.done);
}
function onJoin() { return on() ? { teeth: { blizzard: this.teethBlizzard() } } : {}; }

module.exports = { uses, methods, onTick, onJoin };
