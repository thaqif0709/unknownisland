// Bugs appear around players by biome and time of day (not a database table,
// but their journal text is).
const BUGS = [
  { key: 'firefly', when: 'night', biomes: ['meadow', 'forest', 'spring'], weight: 5 },
  { key: 'moon_moth', when: 'night', biomes: ['meadow', 'forest', 'highland'], weight: .5 },
  { key: 'cricket', when: 'any', biomes: ['meadow', 'highland'], weight: 3 },
  { key: 'bark_beetle', when: 'day', biomes: ['forest'], weight: 4 },
  { key: 'dragonfly', when: 'day', biomes: ['spring', 'meadow', 'beach'], weight: 2, nearWater: true },
  // only in the rain
  { key: 'glass_snail', when: 'any', biomes: ['meadow', 'forest', 'spring'], weight: 2, weather: 'rain' },
  { key: 'rain_beetle', when: 'any', biomes: ['forest', 'meadow'], weight: 3, weather: 'rain' },
  // only on full-moon nights
  { key: 'glow_mushroom', when: 'night', biomes: ['forest'], weight: 4, moon: 'full' },
  { key: 'lantern_fish', when: 'night', biomes: ['sea'], weight: 3, moon: 'full', shallow: true },
  // only on the Stairs (C3, flag region-stair)
  { key: 'stone_beetle', when: 'day', biomes: ['meadow', 'highland'], weight: 4, region: 'stair', flag: 'region-stair' },
  { key: 'terrace_grasshopper', when: 'day', biomes: ['meadow'], weight: 5, region: 'stair', flag: 'region-stair' },
  { key: 'wind_moth', when: 'night', biomes: ['meadow', 'highland'], weight: 1.5, region: 'stair', flag: 'region-stair', minH: 90 },
  // only in the Weeping Wood (C4, flag region-wood)
  { key: 'lantern_beetle', when: 'night', biomes: ['forest'], weight: 4, region: 'wood', flag: 'region-wood' },
  { key: 'glasswing', when: 'day', biomes: ['forest'], weight: 4, region: 'wood', flag: 'region-wood' },
  { key: 'bark_mantis', when: 'any', biomes: ['forest'], weight: 1.2, region: 'wood', flag: 'region-wood', minH: 15 },
  // only in the Teeth (C6, flag region-teeth): up in the snow
  { key: 'snow_moth', when: 'night', biomes: ['highland', 'peak'], weight: 3, region: 'teeth', flag: 'region-teeth', minH: 260 },
  { key: 'ice_louse', when: 'day', biomes: ['highland', 'peak'], weight: 4, region: 'teeth', flag: 'region-teeth', minH: 200 },
  // ---- flag wildlife: many more, on every part of the Landing (and a few of the Stairs') ----
  // `hours: [from, to]` (the island's clock, 0-1): only then (dawn is about .22-.32, dusk .68-.8);
  // `maxH`: no higher up than this; `animal`: listed under Creatures in the journal, not Bugs.
  { key: 'sunwing', when: 'day', biomes: ['meadow', 'forest', 'spring'], weight: 4, flag: 'wildlife' },
  { key: 'blue_morpho', when: 'day', biomes: ['forest'], weight: .8, flag: 'wildlife' },
  { key: 'ladybird', when: 'day', biomes: ['meadow', 'spring'], weight: 3, flag: 'wildlife' },
  { key: 'bumblebee', when: 'day', biomes: ['meadow', 'spring'], weight: 3, flag: 'wildlife' },
  { key: 'paper_wasp', when: 'day', biomes: ['forest', 'meadow'], weight: 1.2, flag: 'wildlife' },
  { key: 'cicada', when: 'day', biomes: ['forest'], weight: 2, flag: 'wildlife' },
  { key: 'orb_spider', when: 'any', biomes: ['forest'], weight: 2, flag: 'wildlife' },
  { key: 'stag_beetle', when: 'night', biomes: ['forest'], weight: 1, flag: 'wildlife' },
  { key: 'silk_moth', when: 'night', biomes: ['meadow', 'forest'], weight: 1.5, flag: 'wildlife' },
  { key: 'glow_worm', when: 'night', biomes: ['spring', 'forest'], weight: 2, flag: 'wildlife' },
  { key: 'water_strider', when: 'day', biomes: ['spring'], weight: 3, nearWater: true, flag: 'wildlife' },
  { key: 'dawn_mayfly', when: 'any', hours: [.22, .32], biomes: ['spring', 'beach', 'meadow'], weight: 7, nearWater: true, flag: 'wildlife' },
  { key: 'jewel_scarab', when: 'day', biomes: ['beach', 'highland'], weight: .5, flag: 'wildlife' },
  { key: 'hermit_crab', when: 'day', biomes: ['beach'], weight: 3, maxH: 1.2, animal: true, flag: 'wildlife' },
  { key: 'ghost_crab', when: 'night', biomes: ['beach'], weight: 4, maxH: 1.2, animal: true, flag: 'wildlife' },
  { key: 'sand_lizard', when: 'day', biomes: ['beach', 'highland', 'meadow'], weight: 1.6, animal: true, flag: 'wildlife' },
  { key: 'rock_gecko', when: 'night', biomes: ['highland', 'forest'], weight: 1, animal: true, flag: 'wildlife' },
  { key: 'shore_gull', when: 'day', biomes: ['beach'], weight: 1.5, animal: true, flag: 'wildlife' },
  { key: 'meadow_finch', when: 'day', biomes: ['meadow', 'forest'], weight: 2, animal: true, flag: 'wildlife' },
  { key: 'night_owl', when: 'night', biomes: ['forest'], weight: .4, animal: true, flag: 'wildlife' },
  { key: 'field_mouse', when: 'any', biomes: ['meadow'], weight: 1.5, animal: true, flag: 'wildlife' },
  { key: 'storm_petrel', when: 'any', biomes: ['beach'], weight: 5, weather: 'storm', animal: true, flag: 'wildlife' },
  { key: 'cliff_swift', when: 'day', biomes: ['highland'], weight: 2, region: 'stair', minH: 60, animal: true, flag: 'wildlife' },
  { key: 'rock_pika', when: 'day', biomes: ['meadow', 'highland'], weight: 1.5, region: 'stair', minH: 30, animal: true, flag: 'wildlife' },
  // ---- flag seafloor: under the sea. `sea: [from, to]`: how deep the floor is there (m); `reef`: on a
  // reef bank; `trench`: down in a trench. You catch them diving (hold Z). Journal category 'sea'.
  { key: 'clownfish', when: 'day', biomes: ['sea'], sea: [2, 6], reef: true, weight: 5, flag: 'seafloor' },
  { key: 'blue_tang', when: 'day', biomes: ['sea'], sea: [2, 7], reef: true, weight: 4, flag: 'seafloor' },
  { key: 'parrotfish', when: 'day', biomes: ['sea'], sea: [2.5, 7], reef: true, weight: 1.5, flag: 'seafloor' },
  { key: 'seahorse', when: 'any', biomes: ['sea'], sea: [2, 6], reef: true, weight: 1, flag: 'seafloor' },
  { key: 'octopus', when: 'any', biomes: ['sea'], sea: [3, 8], reef: true, weight: .8, flag: 'seafloor' },
  { key: 'spiny_lobster', when: 'night', biomes: ['sea'], sea: [2, 8], reef: true, weight: 3, flag: 'seafloor' },
  { key: 'sea_urchin', when: 'any', biomes: ['sea'], sea: [2, 9], weight: 2, flag: 'seafloor' },
  { key: 'starfish', when: 'any', biomes: ['sea'], sea: [1.5, 7], weight: 2.5, flag: 'seafloor' },
  { key: 'sea_turtle', when: 'day', biomes: ['sea'], sea: [3, 9], weight: .6, flag: 'seafloor' },
  { key: 'moon_jelly', when: 'night', biomes: ['sea'], sea: [3, 14], weight: 4, flag: 'seafloor' },
  { key: 'manta_ray', when: 'any', biomes: ['sea'], sea: [8, 14], weight: .7, flag: 'seafloor' },
  { key: 'anglerfish', when: 'any', biomes: ['sea'], sea: [10, 14], trench: true, weight: 3, flag: 'seafloor' },
];
// What catching each one gives (flag wildlife): { item: how many }, and now and then (`rare`: [item, n, chance]) something more.
const BUG_LOOT = {
  firefly: { glow_dust: 1 }, moon_moth: { glow_dust: 2, wing_scales: 1 }, cricket: { bait: 1 }, bark_beetle: { chitin: 1 }, dragonfly: { wing_scales: 1 },
  glass_snail: { glass_shell: 1 }, rain_beetle: { chitin: 1 }, glow_mushroom: { glowcap: 1 }, lantern_fish: { lantern_fish: 1 },
  stone_beetle: { chitin: 1 }, terrace_grasshopper: { bait: 2 }, wind_moth: { wing_scales: 2, silk: 1 },
  lantern_beetle: { glow_dust: 2 }, glasswing: { wing_scales: 2 }, bark_mantis: { chitin: 2 }, snow_moth: { silk: 1 }, ice_louse: { bait: 1 },
  sunwing: { wing_scales: 1 }, blue_morpho: { wing_scales: 3 }, ladybird: { chitin: 1 }, bumblebee: { honey: 1 }, paper_wasp: { venom: 1 }, cicada: { chitin: 1 },
  orb_spider: { silk: 1 }, stag_beetle: { chitin: 2 }, silk_moth: { silk: 2 }, glow_worm: { glow_dust: 1 }, water_strider: { bait: 2 }, dawn_mayfly: { bait: 3 },
  jewel_scarab: { chitin: 3, rare: ['glow_dust', 2, .5] },
  hermit_crab: { chitin: 1, rare: ['salt', 1, .3] }, ghost_crab: { chitin: 1 }, sand_lizard: { lizard_tail: 1 }, rock_gecko: { lizard_tail: 1, rare: ['glow_dust', 1, .3] },
  shore_gull: { feather: 1 }, meadow_finch: { feather: 1, rare: ['seeds', 2, .4] }, night_owl: { feather: 3 }, field_mouse: { seeds: 2 },
  storm_petrel: { feather: 2 }, cliff_swift: { feather: 2 }, rock_pika: { herbs: 1 },
  clownfish: { reef_fish: 1 }, blue_tang: { reef_fish: 1 }, parrotfish: { reef_fish: 2 }, seahorse: { seaweed: 2 }, octopus: { squid_ink: 1 },
  spiny_lobster: { shrimp: 2 }, sea_urchin: { venom: 1 }, starfish: { salt: 2 }, sea_turtle: { seaweed: 1, rare: ['deep_scale', 1, .5] },
  moon_jelly: { jelly: 1 }, manta_ray: { deep_scale: 1 }, anglerfish: { deep_scale: 1, glow_dust: 2 },
};
module.exports = { BUGS, BUG_LOOT };
