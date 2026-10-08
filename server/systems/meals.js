// Shared meals (task S5, flag settlement; DESIGN.md section 13, Q20 and Q21). Hand Hob ready-to-eat
// food (raw food he cooks for you instead: villagers.js) and it goes in the village's pot; with
// MEAL.COST in it, at the next meal time (the villagers sit down to eat, or the evening at the fire)
// he sets out MEAL.PORTIONS bowls: on the Cooking Shelter's counter once it's built, by the fire
// before. E there takes one (one each per meal). A bowl eaten with a friend or a villager close by
// (MEAL.TOGETHER m) leaves you well fed, hunger slower, for MEAL.FED s (forage.js feed, the badge
// under your bars); eaten alone it's only food. Kept with the village (settlement.meal); everyone
// sees the pot and the bowls (`meal` in the village message).
const WG = require('../shared/world-gen');
const { RULES, ITEMS, SETTLEMENT: SITE } = WG;
const { REACH_SLACK } = require('./util');

const on = () => WG.feature('settlement');
const M = () => RULES.SETTLEMENT.MEAL;
const say = (isl, p, msg) => isl.send(p, { t: 'toast', msg });

const methods = {
  // where the bowls are set out
  mealSpot() {
    if (this.projectBuiltOn && this.projectBuiltOn('cookhouse')) return WG.COOK_SEATS.counter;
    const a = SITE.sea - Math.PI / 2 - .4;   // (by the fire, beside where Hob tends it)
    return { x: SITE.fire.x + Math.sin(a) * 1.15, z: SITE.fire.z + Math.cos(a) * 1.15 };
  },
  mealView() {
    const m = this.settlement && this.settlement.meal;
    if (!on() || !m) return null;
    const s = this.mealSpot();
    return { pot: m.pot, cost: M().COST, portions: m.portions, n: m.n, x: s.x, z: s.z, counter: !!(this.projectBuiltOn && this.projectBuiltOn('cookhouse')) };
  },
  // Hob takes ready-to-eat food for the pot (villagers.js villagerJob asks, with the food in hand)
  mealGive(p, key) {
    const m = this.settlement.meal;
    if (key === 'village_meal') return 'That’s one of mine! Eat it, go on.';
    if (!this.take(p, key, 1)) return null;
    m.pot += 1;
    this.sendMe(p);
    const left = M().COST - m.pot;
    if (left > 0) { this.villageChanged(); return `${ITEMS[key]}, into the pot. ${left} more and there’s a meal for everyone.`; }
    this.villageChanged();
    return `That’s enough for a meal! I’ll set it out at the next mealtime. Come and eat with us.`;
  },
  // the pot is full and it's a mealtime: Hob sets out the bowls
  mealServe() {
    const m = this.settlement.meal, hob = this.villagers && this.villagers.get('hob');
    if (!hob || hob.pose === 'sleep' || m.pot < M().COST || m.portions >= M().MAX) return false;
    const part = this.villagerDayPart ? this.villagerDayPart(hob) : null;
    if (part !== 'eat' && part !== 'fire') return false;
    m.pot -= M().COST; m.portions = Math.min(M().MAX, m.portions + M().PORTIONS); m.n += 1; m.takers = [];
    const s = this.mealSpot();
    for (const q of this.players.values()) if (Math.hypot(q.x - s.x, q.z - s.z) < 60) say(this, q, `Hob sets out a meal: ${m.portions} bowls ${this.projectBuiltOn && this.projectBuiltOn('cookhouse') ? 'on the Cooking Shelter’s counter' : 'by the fire'}. Come and eat together!`);
    this.villageChanged();
    return true;
  },
  // a celebration (S9): Hob sets out a feast, free, a bowl for everyone
  mealFeast() {
    const m = this.settlement && this.settlement.meal, hob = this.villagers && this.villagers.get('hob');
    if (!on() || !m || !hob) return;
    m.portions = Math.min(M().MAX, Math.max(m.portions, (this.players ? this.players.size : 0) + 2, M().PORTIONS)); m.n += 1; m.takers = [];
    this.villageChanged();
  },
  // E at the bowls: take one (one each per meal)
  mealTake(p) {
    const m = this.settlement && this.settlement.meal, s = this.mealSpot();
    if (!on() || !m || p.dead || Math.hypot(s.x - p.x, s.z - p.z) > M().REACH + REACH_SLACK) return;
    if (m.portions <= 0) return say(this, p, m.pot > 0 ? `No bowls out. Hob needs ${M().COST - m.pot} more food for the next meal.` : 'No bowls out. Give Hob food and he’ll make a meal for everyone.');
    if (m.takers.includes(p.id)) return say(this, p, 'You’ve had your bowl from this meal. Leave some for the others!');
    if (this.give(p, 'village_meal', 1, { sack: false }) < 1) return say(this, p, 'Your bag is full.');
    m.portions -= 1; m.takers.push(p.id);
    this.fx(p, 'swing');
    this.sendMe(p);
    this.villageChanged();
    say(this, p, 'A bowl of Hob’s meal, still hot. Eat it with company and it’ll keep you going.');
  },
  // someone to eat with: a friend or a villager close by
  mealCompany(p) {
    const R = M().TOGETHER;
    for (const q of this.players.values()) if (q !== p && !q.dead && Math.hypot(q.x - p.x, q.z - p.z) < R) return true;
    if (this.villagers) for (const v of this.villagers.values()) if (Math.hypot(v.x - p.x, v.z - p.z) < R) return true;
    return false;
  },
};

const messages = {
  'meal-take'(p) { return this.mealTake(p); },
};

function onTick(dt) {
  if (!on() || !this.settlement || !this.settlement.meal) return;
  if ((this.mealT = (this.mealT || 0) + dt) < 1) return;
  this.mealT = 0;
  this.mealServe();
}

module.exports = { methods, messages, onTick };
