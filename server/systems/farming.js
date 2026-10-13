// Farming (tasks G1 and G2, flag `farming`; docs/roadmap/DESIGN.md section 15). Soil is a block
// (blocks.js keeps and saves it): a plot dug with a shovel in gentle ground (plot-dig), or a planter
// block. What grows in it is the block's `cr`: { c: crop (RULES.FARM.CROPS), g: days grown, w: 1 if
// watered since sunrise }. E on it (plot-use): with a seed, plant; with a bucket of water, water it;
// ripe, harvest (the crop and its seed back, sometimes two); otherwise how it's doing. Each sunrise
// a crop watered (or rained on) since the last grows a day; an unwatered one waits, it never dies.
// Mushrooms only grow under a roof. Anyone can plant, water or harvest anything.
const WG = require('../shared/world-gen');
const B = require('../shared/blocks');
const { RULES, heightAt } = WG;

const F = () => RULES.FARM;
const on = () => WG.feature('farming') && WG.feature('building');
const SEED_OF = () => Object.fromEntries(Object.entries(F().CROPS).map(([c, d]) => [d.seed, c]));
const isSoil = b => b && (b.s === 'plot' || b.s === 'planter');
const say = (isl, p, msg) => isl.send(p, { t: 'toast', msg });

const methods = {
  // A solid block within 8 m over the cell (shade for mushrooms).
  roofOver(i, k, j) {
    for (let kk = k + 1; kk <= k + 9; kk++) { const b = this.blockAt(i, kk, j); if (b && B.boxes(b).length && !isSoil(b)) return true; }
    return false;
  },
  cropView(cr) {
    const d = F().CROPS[cr.c];
    return d ? `${d.name}: ${cr.g >= d.days ? 'ripe' : `${cr.g} of ${d.days} days`}${cr.g < d.days ? (cr.w ? ', watered today' : ', needs water') : ''}` : '';
  },
};

const messages = {
  // Dig a plot (a shovel in hand) in the ground at cell (i, j).
  'plot-dig'(p, msg) {
    if (!on() || p.dead || p.under || !this.blocks || ![msg.i, msg.j].every(v => Number.isInteger(v) && Math.abs(v) < 100000)) return;
    const h = this.held(p);
    if (!h || h.key !== 'shovel') return;
    const { i, j } = msg, c = B.corners(heightAt, i, j), k = B.groundLevel(heightAt, i, j);
    if (Math.max(...c) - Math.min(...c) > F().SLOPE) return say(this, p, 'Too steep to dig a plot here. Try flatter ground, or a planter.');
    if (Math.min(...c) < .2) return say(this, p, 'Too wet here: dig a plot higher up the shore.');
    const why = B.canPlace(this.blockWorld(p), i, k, j, 'plot');
    if (why) return this.send(p, { t: 'block-no', i, k, j, why });
    this.blockPut({ i, k, j }, { m: 'earth', s: 'plot', r: 0, u: 0, o: 0, p: 0 }, p, 'dig');
    this.fx(p, 'swing');
  },
  // E on a plot or a planter.
  'plot-use'(p, msg) {
    if (!on() || p.dead || p.under || !this.blocks || ![msg.i, msg.k, msg.j].every(v => Number.isInteger(v))) return;
    const b = this.blockAt(msg.i, msg.k, msg.j), c = { i: msg.i, k: msg.k, j: msg.j };
    if (!isSoil(b)) return;
    const y = heightAt(p.x, p.z) + (p.stand || 0) + 1;
    if (Math.hypot(c.i + .5 - p.x, c.k + .5 - y, c.j + .5 - p.z) > B.REACH + .9) return;
    const h = this.held(p), crop = h && SEED_OF()[h.key];
    const tell = () => this.broadcast({ t: 'block', set: [this.blockTouched(c, b)], by: p.id });
    if (!b.cr) {
      if (!crop) return say(this, p, 'Bare soil. Hold a seed (make them from a crop in the recipe book) and press E to plant it.');
      const d = F().CROPS[crop];
      if (d.shade && !this.roofOver(c.i, c.k, c.j)) return say(this, p, 'Mushrooms only grow in the shade: plant them under a roof.');
      if (!this.take(p, h.key, 1)) return;
      b.cr = { c: crop, g: 0, w: 0 };
      tell(); this.sendMe(p);
      return say(this, p, `You plant ${d.name.toLowerCase()}. Water it every day: ripe in ${d.days} days.`);
    }
    const d = F().CROPS[b.cr.c];
    if (!d) { delete b.cr; return tell(); }
    if (b.cr.g >= d.days) {   // ripe: harvest
      for (const [k, n] of Object.entries(d.gives)) this.give(p, k, n);
      const seeds = 1 + (Math.random() < F().EXTRA_SEED ? 1 : 0);
      if (d.again) { b.cr = { c: b.cr.c, g: d.days - d.again, w: 0 }; if (seeds > 1) this.give(p, d.seed, 1); }   // (a bush stays, and fruits again)
      else { delete b.cr; this.give(p, d.seed, seeds); }
      this.discover && Object.keys(d.gives).forEach(k => this.discover(p, k));
      tell(); this.sendMe(p);
      return say(this, p, `You harvest the ${d.name.toLowerCase()}: ${Object.entries(d.gives).map(([k, n]) => `${n} ${WG.ITEMS[k].toLowerCase()}`).join(', ')}.`);
    }
    if (h && h.key === 'bucket') {   // water it: a bucket of seawater empties, clean water is one drink
      const bk = (p.buckets || []).find(x => x.id === h.bucket);
      if (!bk || bk.water === 'none' || (bk.water === 'clean' && !(bk.drinks > 0))) return say(this, p, 'The bucket is empty. Fill it in the sea first.');
      if (b.cr.w) return say(this, p, 'Already watered today.');
      if (bk.water === 'clean') { bk.drinks--; if (bk.drinks <= 0) bk.water = 'none'; } else { bk.water = 'none'; bk.drinks = 0; }
      b.cr.w = 1;
      tell(); this.sendMe(p);
      return say(this, p, `Watered. ${this.cropView(b.cr)}.`);
    }
    return say(this, p, `${this.cropView(b.cr)}.${b.cr.w ? '' : ' Water it with a bucket (or let it rain).'}`);
  },
};

// Rain waters every crop.
function onTick() {
  if (!on() || !this.blocks || !this.env.rain) return;
  this.rainedToday = true;
}
// Each sunrise: a crop watered (or rained on) since the last one grows a day.
function onDawn() {
  if (!on() || !this.blocks) return;
  const set = [];
  for (const [key, b] of this.blocks) {
    if (!b.cr) continue;
    const d = F().CROPS[b.cr.c]; if (!d) continue;
    if ((b.cr.w || this.rainedToday) && b.cr.g < d.days) b.cr.g++;
    b.cr.w = 0;
    const [i, k, j] = key.split(',').map(Number);
    set.push(this.blockTouched({ i, k, j }, b));
  }
  this.rainedToday = false;   // (onTick sets it again while it rains)
  if (set.length) this.broadcast({ t: 'block', set });
}

module.exports = { methods, messages, onTick, onDawn };
