// Fish (P7, flag fishing): what bites where. Not a database table (like the bugs); their
// journal text is (server/content/journal.js). Each fish:
//   water: the waters it lives in ('sea', 'spring'; later 'river', 'swamp', 'ice')
//   region: whose waters ('landing'; the other regions' fish come with their packs)
//   when: 'day', 'night' or 'any'; moon: 'full' for full-moon nights only; weather: 'rain'
//   weight: how often it bites, against the others that could; bait: times that with bait
//   rarity: common, uncommon, rare or strange (RULES.FISHING.GAMES: which game decides it)
//   hint: where and when it bites, for the journal's fish page
//   tide: 'low' for low tide only; deep: only where the water is deeper than FORAGE.DEEP; dawn: only
//   in the hours FORAGE.DAWN; extra: more you land with it ({ squid_ink: 1 }); dock: only cast from the
//   built Fishing Dock (S6)
const FISH = [
  { key: 'silverfin', water: ['sea'], region: 'landing', when: 'any', weight: 10, rarity: 'common',
    hint: 'in the sea, day or night' },
  { key: 'pool_minnow', water: ['spring'], region: 'landing', when: 'any', weight: 10, bait: 2, rarity: 'uncommon',
    hint: 'in the spring pools; it likes bait' },
  { key: 'lantern_fish', water: ['sea'], region: 'landing', when: 'night', moon: 'full', weight: 4, rarity: 'rare',
    hint: 'in the sea on full-moon nights' },
  // the second lot of foraging (flag forage)
  { key: 'reef_crab', water: ['sea'], region: 'landing', when: 'any', tide: 'low', weight: 9, bait: 1.5, rarity: 'common', flag: 'forage',
    hint: 'in the sea at low tide; or in a crab pot' },
  { key: 'squid', water: ['sea'], region: 'landing', when: 'night', weight: 6, rarity: 'uncommon', flag: 'forage', extra: { squid_ink: 1 },
    hint: 'in the sea at night' },
  { key: 'pufferfish', water: ['sea'], region: 'landing', when: 'any', weight: 3, rarity: 'uncommon', flag: 'forage',
    hint: 'in the sea, now and then; cook it before you eat it' },
  { key: 'sea_eel', water: ['sea'], region: 'landing', when: 'any', deep: true, weight: 4, bait: 1.5, rarity: 'rare', flag: 'forage',
    hint: 'in deep water: off the end of the dock, or cast far out' },
  { key: 'rainbow_trout', water: ['spring'], region: 'landing', when: 'any', dawn: true, weight: 12, bait: 1.5, rarity: 'uncommon', flag: 'forage',
    hint: 'in the spring pools around dawn' },
  { key: 'golden_koi', water: ['spring'], region: 'landing', when: 'any', weight: .6, rarity: 'rare', flag: 'forage',
    hint: 'in the spring pools, very seldom' },
  // off the Fishing Dock (S6, flag settlement): only cast from the built dock
  { key: 'red_snapper', water: ['sea'], region: 'landing', when: 'any', dock: true, weight: 10, bait: 1.5, rarity: 'uncommon', flag: 'settlement',
    hint: 'off the end of the Fishing Dock' },
  { key: 'sunfish', water: ['sea'], region: 'landing', when: 'day', dock: true, weight: 2, rarity: 'rare', flag: 'settlement',
    hint: 'off the Fishing Dock by day, very seldom' },
  // the Weeping Wood (C4, flag region-wood)
  { key: 'catfish', water: ['river'], region: 'wood', when: 'any', weight: 10, rarity: 'common', flag: 'region-wood',
    hint: 'in the Weeping Wood’s river, day or night' },
  { key: 'glass_carp', water: ['river'], region: 'wood', when: 'day', weight: 5, bait: 2, rarity: 'uncommon', flag: 'region-wood',
    hint: 'in the Weeping Wood’s river by day; it likes bait' },
  { key: 'ice_char', water: ['ice'], region: 'teeth', when: 'any', weight: 10, bait: 1.5, rarity: 'uncommon', flag: 'region-teeth',
    hint: 'through the ice holes high in the Teeth' },
];

module.exports = { FISH };
