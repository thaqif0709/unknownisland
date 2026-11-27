// The night folk (flag `nightfolk`): four things out of old stories that walk the island after dark,
// each in its own kind of country, each to be fought (or kept off with a fire):
//  - the Leshy, in the forests: tall as a tree, antlered, slow and very strong;
//  - Black Shuck, on the meadows and the hills: a great black hound with red eyes, fast, that
//    worries at you and now and then pulls you down;
//  - the Draugr, on the beaches: a drowned thing that walks up out of the surf and grabs;
//  - the Fetch, anywhere: it comes walking like another frog in a cloak like yours, and only
//    close to shows what it is.
// They are few (RULES.NIGHTFOLK.MAX at once), come one at a time some way off from a frog, hunt
// the nearest, and will not step into the light of a burning fire, a lit lantern or the village:
// they stand at its edge and wait. Gone at dawn. Killed, each leaves its own thing in a sack
// (heartwood, fangs, grave silver, a blank mask) and goes in the journal.
// The fighting is the creatures' shared one (fight.js: white blows to guard or parry, red grabs to roll).
const WG = require('../shared/world-gen');
const { RULES, heightAt } = WG;
const Fight = require('./fight');

const on = () => WG.feature('nightfolk') && WG.feature('combat');
const N = () => RULES.NIGHTFOLK;
const KINDS = ['leshy', 'shuck', 'draugr', 'fetch'];
// in the light of a fire, a lantern or the village: they don't go there
function lit(island, x, z) {
  const L = RULES.COMBAT.LIGHT;
  if (island.atVillage && island.atVillage(x, z)) return true;
  return island.fires.some(f => f.fuel > 0 && Math.hypot(f.x - x, f.z - z) < L) || island.lanterns.some(l => l.lit && Math.hypot(l.x - x, l.z - z) < L);
}
const open = (island, p) => !p.dead && !p.under && Fight.open(island, p);
// how far off it notices a frog (a ward charm halves it)
const notice = (island, p) => N().NOTICE * (island.count(p, 'ward_charm') > 0 ? N().WARD : 1);
function target(island, mob, players) {
  let best = null, bd = 1e9;
  for (const p of players) { if (!open(island, p)) continue; const d = Math.hypot(p.x - mob.x, p.z - mob.z); if (d < notice(island, p) && d < bd) { bd = d; best = p; } }
  return best;
}
// a step towards (x, z), going round rather than into the light or the sea; false if it can't
function stepTo(island, mob, x, z, speed, dt, wade) {
  const d = Math.hypot(x - mob.x, z - mob.z), step = Math.min(d, speed * dt * require('./index').pace()), base = Math.atan2(x - mob.x, z - mob.z);
  for (const off of [0, .7, -.7, 1.4, -1.4]) {
    const nx = mob.x + Math.sin(base + off) * step, nz = mob.z + Math.cos(base + off) * step;
    if (heightAt(nx, nz) > (wade ? -.6 : .15) && !lit(island, nx, nz)) { mob.x = nx; mob.z = nz; mob.face = base; return true; }
  }
  mob.face = base;
  return false;
}

// One kind: its numbers from RULES.NIGHTFOLK.KINDS[kind].
function make(kind) {
  const K = () => N().KINDS[kind];
  return {
    kind, get hp() { return K().hp; }, radius: K().radius, start: 'lurk', weak: { light: 1.5, fire: 2 }, nightfolk: true,
    states: {
      // some way off: it has seen nobody yet (or lost them). It drifts a little.
      lurk(m, island, dt, { players }) {
        const p = target(island, m, players);
        if (p) { m.after = p.id; return kind === 'fetch' ? 'mimic' : 'hunt'; }
        m.drift = (m.drift || 0) - dt;
        if (m.drift <= 0) { m.drift = 3 + Math.random() * 5; m.wx = m.x + (Math.random() - .5) * 12; m.wz = m.z + (Math.random() - .5) * 12; }
        if (m.wx != null && Math.hypot(m.wx - m.x, m.wz - m.z) > .5) stepTo(island, m, m.wx, m.wz, K().speed * .35, dt, kind === 'draugr');
      },
      // the Fetch only: walking up like a frog would, until it's close
      mimic(m, island, dt, { players }) {
        const p = island.players.get(m.after);
        if (!p || !open(island, p)) return 'lurk';
        const d = Math.hypot(p.x - m.x, p.z - m.z);
        if (d < N().FETCH_TURN) return 'turn';
        if (d > notice(island, p) * 1.6) return 'lurk';
        stepTo(island, m, p.x, p.z, N().FETCH_WALK, dt);
      },
      // ...and unfolds into what it is (it can be hit while it does)
      turn(m) { if (m.t >= N().FETCH_TURN_S) return 'hunt'; },
      hunt(m, island, dt, { players }) {
        let p = island.players.get(m.after);
        if (!p || !open(island, p) || Math.hypot(p.x - m.x, p.z - m.z) > notice(island, p) * 1.8) { p = target(island, m, players); if (!p) return 'lurk'; m.after = p.id; }
        const d = Math.hypot(p.x - m.x, p.z - m.z), F = Fight.R(kind);
        if (Fight.on() && d < F.RANGE) return Fight.begin(island, m, p);
        m.blocked = !stepTo(island, m, p.x, p.z, K().speed, dt, kind === 'draugr');   // (at the edge of the light, it waits and watches)
      },
      windup(m, island) { return Fight.windup(m, island); },
      recover(m) { if (m.t >= Fight.R(kind).RECOVER) return 'hunt'; },
      stagger(m) { if (m.t >= .45) return 'hunt'; },
    },
    view(m) { return m.blocked ? 1 : 0; },
    onDeath(island, m, hit) {
      const drop = {}; for (const [k, [a, b]] of Object.entries(K().drop)) { const n = a + Math.floor(Math.random() * (b - a + 1)); if (n > 0) drop[k] = n; }
      island.sackAt(m.x, m.z, drop);
      island.broadcast({ t: 'fogburst', x: m.x, z: m.z });
      const st = island.mobs.stateOf('nightfolk'); st.rest = Math.max(st.rest || 0, N().REST);   // (the night is quieter for a while after one falls)
      if (hit && hit.from) { island.discover(hit.from, kind + '_slain'); island.send(hit.from, { t: 'toast', msg: `${K().name} falls, and is only what it left behind.` }); }
    },
  };
}
const defs = KINDS.map(make);

// Once a tick for all of them (hung on the first kind): who comes, who goes.
defs[0].tick = function (island, dt, { players }) {
  const mobs = island.mobs, st = mobs.stateOf('nightfolk'), all = () => KINDS.flatMap(k => mobs.of(k));
  const night = WG.nightFactor(island.time);
  for (const m of all()) if (!on() || night < .3 || !players.some(p => Math.hypot(p.x - m.x, p.z - m.z) < 110)) mobs.remove(m);
  if (!on() || night < N().NIGHT || island.day < N().FROM_DAY) return;
  st.rest = Math.max(0, (st.rest || 0) - dt);
  if ((st.timer = (st.timer ?? N().FIRST) - dt) > 0 || st.rest > 0) return;
  st.timer = N().EVERY * (.6 + Math.random() * .8);
  const out = players.filter(p => !p.dead && !p.under && !p.creative && heightAt(p.x, p.z) > .2);
  if (!out.length || all().length >= Math.min(N().MAX, out.length * N().PER_PLAYER)) return;
  const p = out[(Math.random() * out.length) | 0];
  for (let tries = 0; tries < 12; tries++) {
    const a = Math.random() * Math.PI * 2, r = N().SPAWN_MIN + Math.random() * (N().SPAWN_MAX - N().SPAWN_MIN), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, h = heightAt(x, z);
    if (h < .25 || lit(island, x, z) || players.some(q => Math.hypot(q.x - x, q.z - z) < N().SPAWN_MIN - 2)) continue;
    const biome = WG.biomeAt(x, z, h), fits = KINDS.filter(k => N().KINDS[k].biomes.includes(biome));
    if (!fits.length) continue;
    const kind = fits[(Math.random() * fits.length) | 0];
    mobs.spawn(kind, x, z, { face: Math.atan2(p.x - x, p.z - z) });
    return;
  }
};

module.exports = { defs, KINDS, lit };
