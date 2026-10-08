// The Landing: everything specific to this region lives here, so region packs never edit
// the same file. Filled in by W4 (spawn tables), W8 (request chain), C1 (the Tidewife), C2 (the Crawler). See docs/roadmap/CONTRACTS.md section 6.
module.exports = {
  id: 'landing',
  // What grows and lies here, per 32 m chunk (W4): [{ type, per, biomes?, minH?, maxH?, pad?, extra? }]
  // (see WG.generateChunk). The Landing keeps its own objects and stays empty here.
  spawn: [],
  // On the land bridge north of it (flag landbridge), never on the Landing's own ground: the
  // Landing's kind of trees, bushes and palms, and rocks.
  bridgeSpawn: [
    { type: 'tree', per: 2.2, biomes: ['meadow', 'forest'], minH: .8, offLanding: true },
    { type: 'bush', per: 1.6, biomes: ['meadow', 'forest'], minH: .8, offLanding: true },
    { type: 'palm', per: .5, biomes: ['beach'], offLanding: true },
    { type: 'rock', per: 1.2, minH: .6, offLanding: true },
  ],
  stilled: null,   // this region's kind of Stilled (a mob kind, P5)
  boss: 'tidewife',   // this region's boss (server/bosses/tidewife.js, C1)
  // Its Sleeper request chain, in order (keys in server/content/sleeper.js). Finishing it
  // calls the region's boss (W8).
  requests: ['landing_watch', 'landing_weight', 'landing_together', 'landing_east', 'landing_call'],
  // With the settlement flag: the Landing's quest line (S0, docs/roadmap/LANDING-QUESTS.md). Its
  // last step wakes the Tidewife where she lies (RULES.BOSSES.DORMANT); draft 3 fills in the rest.
  settlementRequests: ['landing_watch', 'landing_glass', 'landing_together', 'landing_bell', 'landing_wake'],
  settlementBossHint: { stone: 'ridge', text: 'Her lanterns went dark again. Light them, and finish it.' },
  // While the boss is waiting to be met, this stone says when and where.
  bossHint: { stone: 'shore', text: 'At the lowest tide. The east sand.' },
  // Its cave (W9): the sea cave under the low hill on the east shore. It dips below the sea
  // on the way in, so it floods at high tide and only opens at low tide. The shape is
  // described here and built by Caves.generateCave (server/shared/caves.js, CONTRACTS.md
  // section 18); s is metres in from the mouth.
  cave: {
    // Past the chamber a low squeeze climbs a little, then drops into a second, bigger grotto with a
    // still lake in it, deepest of all (the Crawler's lair is at its far end). At least 2.9 m of
    // ground over the roof all along, and 3.9 m clear of the Deep's tunnel (C8).
    id: 'seacave', sea: true, lair: ['crawler'], x: 114.94, z: 24.4, dir: -1.762, length: 80, wander: 1.5,
    floor: [[0, .52], [3, .02], [11, -3], [17, -3], [25, -2], [40, -1.8], [47, -1.3], [58, -2.2], [70, -2.4], [80, -2]],   // down under the sea, up into the chamber, up through the squeeze, down into the grotto
    width: [[0, 1.7], [18, 1.4], [24, 2.6], [30, 5], [37, 4.5], [41, 2.2], [45, 1.5], [52, 2.4], [60, 6], [72, 6], [80, 3]],   // half-widths: a narrow way in, a wide chamber, the squeeze, the grotto
    height: [[0, 2.6], [16, 2.3], [24, 3.2], [31, 4.3], [38, 3.2], [45, 2.2], [52, 3.4], [62, 5.6], [72, 5.2], [80, 3]],
    branch: { at: 31, dir: 1, length: 11, floor: [[0, -1.9], [11, -1.2]], width: [[0, 1.5], [9, 1.3], [11, 1.8]], height: [[0, 2.4], [11, 2.2]], wander: .8 },
    // rock pools in the chamber's floor, each with an oyster that grows a pearl (flag pearls):
    // [s along the main way, u across it as a share of the half width, -1 left to 1 right]
    pools: [[26, -.55], [27.8, .5], [33.3, -.6], [37, .5], [63, .55], [74, -.5]],
  },
};
