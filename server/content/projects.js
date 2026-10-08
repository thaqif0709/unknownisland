// The village's build projects (flag settlement, S2; DESIGN.md section 13, Q7, Q8). Each is a site at
// the village anyone can give materials to (E at the site), from the start; when everything it needs
// is in, it's built for everyone and its unlock switches on. Costs live here so they're easy to change
// after the first play test (Q8: the plan's own numbers).
//   id       saved with the island, never change it
//   name     what the sign says
//   spot     a key of WG.SETTLEMENT (where its site stands)
//   cost     { item: n }: what it needs in all
//   unlocks  what building it switches on (S5 meals, S6 the dock)
//   villager whose arrival stakes its site out: until they've come it isn't there to give to (and
//            once anything's been given, or it's built, it stays)
//   desc     the sign's line before it's built
module.exports = [
  { id: 'dock', name: 'The Fishing Dock', spot: 'dock', cost: { wood: 250, stone: 80, rope: 40 }, unlocks: 'dock', villager: 'wade',
    desc: 'A jetty out into the cove, to fish deeper water from and launch rafts.' },
  { id: 'cookhouse', name: 'The Cooking Shelter', spot: 'table', cost: { wood: 120, stone: 40, clay: 20 }, unlocks: 'meals', villager: 'hob',
    desc: 'A roof over a long table by the fire, for meals together.' },
  { id: 'piano', name: 'The Village Piano', spot: 'piano', cost: { wood: 60, stone: 10, rope: 6, scrap: 8 }, unlocks: 'piano', villager: 'reed',
    desc: 'An upright piano from wreck wood and scrap wire, under a little roof by the fire. Reed plays it of an evening; anyone can sit and play.' },
  { id: 'chess', name: 'The Chess Table', spot: 'chess', cost: { wood: 30, stone: 16, scrap: 2 }, unlocks: 'chess', villager: 'rivet',
    desc: 'A stone-topped table with a carved chess set and a stool either side. Play a friend, or ask a villager for a game.' },
];
