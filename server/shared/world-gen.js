// Shared between the server (Node) and the browser.
// Island shape, deterministic prop placement, and the survival tuning numbers.
// In the browser this file sets `window.WorldGen`; in Node it is `require`d.
(function (root) {
  'use strict';

  // ================= Tuning =================
  let activeFeatures = null;   // feature flags once the server has said (see setFeatures)
  const RULES = {
    // Real seconds per in-game day: 15 minutes, 10 of daylight (sunrise to sunset,
    // including both) and 5 of night.
    // Time simply runs faster through the night. DAY_LEN is the whole cycle.
    DAYLIGHT_LEN: 600,       // 10 min
    NIGHT_LEN: 300,          // 5 min
    DAY_LEN: 900,            // 15 min
    HUNGER_DRAIN: 0.28,      // per second while moving (standing still costs no hunger or thirst)
    THIRST_DRAIN: 0.42,
    STARVE_DMG: 1.6,         // per second each, when hunger or thirst is 0
    COLD_DMG: 0.6,           // per second at night away from a lit fire
    REGEN: 0.8,              // per second when fed, watered and unhurt
    REGEN_MIN: 35,
    START: { health: 100, hunger: 80, thirst: 70 },
    SPRING_WATER: 35,
    SEA_WATER: -4,
    COCONUT_FOOD: 18, COCONUT_WATER: 14, COCONUTS: 3,
    BERRY_FOOD: 12,
    ROCK_STONE: 2,           // hits before a stone is used up (1 stone per hit, 2 with a pickaxe)
    CHOPS: 3,                // chops for an original-size tree (1 wood per chop, 2 with an axe)
    ORE_HITS: 3,             // swings before an ore rock is used up (needs a pickaxe)
    DIG_CLAY: 2,             // clay from one dig patch (needs a shovel)
    TREE_REGROW_DAYS: 2,
    ROCK_REGROW_DAYS: 3,     // not in the original prototype; keeps a shared island from running out of stone
    ORE_REGROW_DAYS: 4,      // dig patches refill every morning
    WALK_SPEED: 4.6, WADE_SPEED: 2.6,
    REACH: 1.4,              // how close you must be to use an object (edge distance)
    SPRING_REACH: 3.4,
    // Flora sizes. Every plant has its own full-grown size between min and max
    // (1 = the original prototype size). Regrown trees and palms start as
    // saplings and grow to that size over growDays in-game days.
    FLORA: {
      tree: { min: 0.7, max: 1.5, growDays: 4 },
      palm: { min: 0.75, max: 1.35, growDays: 3 },
      bush: { min: 0.7, max: 1.3, growDays: 2 },
    },
    SAPLING: 0.2,            // a new sapling starts at this fraction of its full size
    // Trees of many heights (flag treeheights). Every tree's full-grown height in metres: most
    // are SMALL, TALL_SHARE of them TALL. A tree NO_CHOP times a frog's height (FROG_HEIGHT) or
    // more is too big to cut down; smaller ones (and young ones still growing) can be. However
    // short, a full-grown tree's trunk stands at least CLEAR m before its leaves start, taller
    // than a frog. A tree's size (sizeOf) is its height over BASE.
    FROG_HEIGHT: 1.86,
    // The ink lines (flag inknear) fade out between NEAR and FAR m from the camera: only what's near you is outlined.
    INK: { NEAR: 22, FAR: 34 },
    TREES: { BASE: 4, SMALL: [3.7, 4.5], TALL: [4.8, 10], TALL_SHARE: .35, NO_CHOP: 2.5, CLEAR: 2.05 },
    FRUIT_AT: 0.6,           // bushes fruit once this grown; palms only when fully grown
    // Sprinting uses energy (0-100) and makes you hungry faster. Run out and
    // you're exhausted: slower, and no sprinting until energy is back to EXHAUST_RECOVER.
    SPRINT_MULT: 1.65,
    ENERGY_DRAIN: 20,        // per second while sprinting
    ENERGY_REGEN: 16,        // per second, after a short rest
    ENERGY_REST: 0.8,        // seconds without sprinting before energy comes back
    EXHAUST_RECOVER: 35,
    EXHAUSTED_MULT: 0.75,    // walking speed while exhausted
    SPRINT_HUNGER: 0.9,      // extra hunger per second while sprinting
    JUMP_ENERGY: 6,          // energy per normal hop; a full-charge leap (three times as high) costs three times as much
    // Foraging (flag forage): how many of each grow on the Landing, how many one picking gives.
    FORAGE: { MUSHROOM: 150, MINT: 110, SEAWEED: 90, PICK: 2, BRIDGE: { mushroom: .9, mint: .7, seaweed: .4 },
      // the second lot: how many grow on the Landing
      GARLIC: 90, TARO: 70, HIVE: 14, SALT: 40, SHELLS: 60, NEST: 12, GLOWCAP: 40,
      LOW_TIDE: -1.6,      // shellfish and reef crabs only show when the tide is below this (Caves.tideLevel, m)
      STING: 8,            // health a hive takes when you rob it without a torch in hand
      FED: { calm: .5, full: .5, warm: .5 },   // well fed: dread rises, hunger falls, the cold bites at these times the rate
      POT: { MAX: 3, REACH: 2.2, DEPTH: [-1.4, .15], CATCH: [1, 3], CRAB: .45 },   // crab pots: per player, where they sit (ground height), what a dawn puts in, the share that's crabs (the rest shrimp)
      DEEP: -1.6,          // sea eels only bite where the bobber's water is deeper than this (off the dock, or far out)
      DAWN: [.2, .34],     // rainbow trout only bite in these hours of the day
      COOK_REACH: 7,       // how close to the Cooking Shelter (its site) its recipes are made
    },
    // Dread (0-100) changes what you perceive. Per-second rates:
    DREAD: {
      // The night itself (its fog, the dark, being alone) only unsettles you: those three raise dread
      // up to UNEASE and no further (UNEASE_DROWN on the Drowning Moon, UNEASE_FOGSTORM in a fog storm),
      // so you can explore in the dark. What goes past it is something real: a Stilled close, the cave
      // Dark, strange finds, the Sleeper's events, a knock-down.
      FOG: 1.2,          // times the fog density where you stand
      DARK: .5,          // at night with no light nearby
      ALONE_NIGHT: .3,   // no friend within FRIEND_RADIUS, at night
      UNEASE: 40, UNEASE_DROWN: 100, UNEASE_FOGSTORM: 70,
      ALONE_DAY: .1,
      LIGHT: -5,         // warm by a fire (or lantern)
      DAY: -1.5,         // daylight, out of the fog
      FRIENDS: -1.5,     // a friend nearby
      EAT: -6,           // each time you eat
      FRIEND_RADIUS: 12,
      CAVE_DARK: 2.2,    // the Dark: deep in a cave with no light (yours or a friend's)
    },
    TORCH: {
      BURN: 300,       // seconds a torch burns in your hand (underground; everywhere with the torchlight flag)
      LIGHT: 4,        // with torchlight: the fog pulls back this far round a lit torch (in hand or planted)
      WARM: 2.6,       // and you're warm this close to one (a campfire is 5.5)
      PLANT_BURN: 300, // a torch planted in the ground burns this long (seconds)
    },
    CALL: { GAP: 8, HEAR: 160, SHOW: 60 },  // calling out (P11): seconds between calls, metres it carries, seconds on the map
    KNOCK: { HEALTH: 20, DREAD: 25, DROP: .5, DOWN_MS: 3000 },
    // Old stone lanterns. Oil keeps them lit; lit, they clear the fog around them.
    LANTERN: {
      FUEL_PER_OIL: 2400, MAX_FUEL: 9600,  // seconds (a day is 1200): one oil lasts about two days
      RADIUS: 14, BIG_RADIUS: 24,          // fog cleared around a lit lantern
      BIG_OFFERINGS: 3,                    // different frogs needed to light a great lantern
      // The fog fights back: a cold lantern's clearing shrinks in steps over
      // RECLAIM_DAYS; long-held clearings burn more oil; the Drowning Moon drains all.
      RECLAIM_DAYS: 2, RECLAIM_STEPS: 4,
      HELD_PER_DAY: .25, HELD_MAX: 1.5,    // +25% burn per day held clear, up to +150%
      DROWNING_MULT: 2,
      SWALLOW_CHANCE: .35,                 // chance each thing in a reclaimed clearing is taken
    },
    SEED_CHANCE_DIG: .35,
    MOON_CYCLE: 8,                          // days; phase 0 is the Drowning Moon, 4 is full
    WEATHER: {
      WEIGHTS: { clear: 6, rain: 3, storm: 1, fogstorm: 1 },
      FOGSTORM_MIN_DAY: 3,
      RAIN_WATER: .4,                       // thirst refilled per second while it rains
      RAIN_LIGHT: .7,                       // fire and lantern light shrink in rain
      STORM_TIDE: 1.6,                      // more wash-ups the morning after a storm
    },
    PATCH_SLOTS: 3,
    // Buckets: carry seawater, boil it clean on a fire, drink it. uses = boils
    // before it wears out; boil = seconds on a burning fire.
    BUCKET: { wood: { uses: 5, boil: 75 }, iron: { uses: 20, boil: 45 }, DRINKS: 3, DRINK: 30, MAX: 4 },
    // The Sleeper: requests carved on the stones. Days to answer, and what its moods do.
    SLEEPER: { DAYS: 3, CALM_TOP: 1.5, PRESS_TOP: 4, PRESS_BURN: 1.5, FOG_WALK: .7, GATHER_RADIUS: 6, REACH: 2.2,
      // The Landing's quest line (flag settlement, S0), paced for about an hour of play: the next
      // step is carved NEXT s after one is answered (not at dawn). TIME: days a step has before
      // it's missed (a day is DAY_LEN s), shown on the carving, the same step coming back AGAIN s
      // later; 0 = no deadline, a step waits until it's answered (as now: a timer felt rushed).
      // LOW_TIDE: the sea level (m) that counts as "furthest out" for the bell; NEAR: how far
      // from its stone (m) a step's finds wash up.
      // RIDGE: where the ridge stone stands with the quest line: up the west shore from the
      // sleeping Tidewife, just outside her arena (48 m), looking out over the wreck; there it's
      // called the watch stone (`name`; its key stays 'ridge').
      // DEFEND (step 1, defend_fires): two lit fires within RADIUS m of the shore stone start it at
      // once: for SECONDS things come up out of the surf (day or night), EVERY s one more per frog
      // near (MAX at once), walking at SPEED m/s to the nearest of the two; one that gets within
      // REACH m puts out DOUSE fuel and is gone. The two fires also burn DRAIN times as fast.
      // SHELTER (step 2): a frog indoors (blocks.js indoors) within SHELTER m of the spring stone.
      // HUM (step 3): COUNT frogs within GATHER_RADIUS of the ridge stone wake three humming stones
      // RING m round it; the carving hums NOTES of them, never the same twice running, and they're
      // touched in that order, each within WINDOW s of the last (too quick for one frog to run
      // between them: it takes two), from REACH m.
      // DIG (step 4): the bell is buried by the wreck under three stakes; a frog with a shovel
      // in hand within REACH m digs it up; rung, the sea draws back for EBB s.
      QUEST: { NEXT: 60, TIME: 0, AGAIN: 60, LOW_TIDE: -2.3, NEAR: 90, RIDGE: { x: -150, z: -42, name: 'watch' },
        DEFEND: { RADIUS: 30, SECONDS: 120, EVERY: 7, MAX: 6, SPEED: 2.2, REACH: 1.6, DOUSE: 45, DRAIN: 3 },
        SHELTER: 24,
        HUM: { RING: 13, NOTES: 4, WINDOW: 1.6, REACH: 2.2 },
        DIG: { REACH: 2.4, EBB: 40 } } },
    // Feature flags: unfinished work can be merged to main while switched off.
    // Add `name: false` when a task starts and set it to true in the task's last PR.
    // On the server the FEATURES env var overrides these ("slots,combat" or "-slots").
    // See docs/roadmap/CONTRACTS.md section 1.
    FEATURES: {
      nightfolk: true,   // four things from old stories walk the island after dark from the second night, to fight or keep off with a fire: the Leshy (forests), Black Shuck (meadows and hills), the Draugr (beaches) and the Fetch, which looks like a frog until it's close; each leaves its own thing (server/mobs/nightfolk.js, mobs/nightfolk.js; needs combat)
      seafloor: true,    // the open sea's floor has a shape: reef banks, rolling sand and trenches down to 14 m, where it was flat at 6 m (heightAt's seaFloor); corals, kelp and sea creatures live on it (172-sea-life.js, content/bugs.js)
      wildlife: true,    // many more bugs and small animals (butterflies, beetles, crabs, lizards, birds...), each with a proper model that moves its own way and shies from you; catching one gives its own loot (glow dust, chitin, wing scales, silk, feathers, venom...), and the loot makes tonics, lures, rope and lamp oil (content/bugs.js, systems/bugs.js, 171-wildlife.js)
      dance: false,      // the villagers dance round the fire at a celebration (Reed plays for them, sparks fly up); off, a celebration is just Hob's feast
      trophy: false,     // the village's trophy at Home: one of the Tidewife's lantern eyes on a post by the fire (off until it's redrawn)
      chains: false,     // W8: Sleeper request chains per region (goes live with the first boss)
      streaming: false,  // W2: send and run only the chunks of new land near players
      bigworld: false,   // W4: the 5 km world around the Landing (needs streaming on too)
      farview: false,    // W3: see out to about 2 km (1 km on phones)
      caves: false,      // W9: caves you walk into (the Landing's sea cave), torches and the Dark
      pearls: true,      // an oyster in each of the sea cave's rock pools: E beside one opens it for a pearl (now and then a black one), and it grows another by the next day (needs caves)
      cavetide: false,   // the tide floods the sea cave: its way in is only open around low tide, and the rising sea drags you out; off, you walk in and out at any time
      crawler2: true,    // the Crawler remade from the "Crawler Study" (mobs/crawler2.js): blind eyes, ear fans, a split jaw, six spurred limbs, quills, a tail, scars and barnacles, still drawn pale and flat in the dark; off: the plain one
      naturalcraft: true,   // the Village Piano and the Chess Table remade from what the island gives (399-settlement.js, 401-chess.js): driftwood, bark, vine, bone, shell, river stone, a great log's round; off: the old planks and stone
      cavelooks: true,   // the caves dressed (137-cave-looks.js): a rocky outcrop round each mouth, strata and tide marks in the rock, and the sea cave's kelp, tide pools, glow-worms, stalactites and the Crawler's lair; a torch reaches further underground
      checkpoints: false, // P4: sleep by a lit hearth to wake there after a knockdown or dying
      sleepskip: true,   // Z1: sleep by any lit fire (V held); once everyone active is asleep at night, the night passes in a few seconds (server/systems/sleep.js, 404-sleep.js)
      building: true,    // B1: Minecraft-style building, 1 m blocks placed from the hotbar with a ghost first and broken back into the bag (server/shared/blocks.js, server/systems/blocks.js, 402-blocks.js; DESIGN.md section 15)
      farming: true,     // G1, G2: plots dug with a shovel and planter blocks; seeds from the crops (recipes), watered once a day (a bucket, or rain), growing by island days, harvested with E (server/systems/farming.js, part of 402-blocks.js)
      swim: true,        // the open sea is swimmable (deep water was a wall) and you can dive: hold Z to go under, Space to come up; breath runs out under water and then you drown (systems/swimming.js, 388-swimming.js)
      travel: true,      // P9 climbing (palm trunks, cliffs) and gliding with the cloak
      jumpclimb: true,   // climbing starts only when you jump (or leap, or glide) at a tall palm, a giant or a cliff; walking into one just stops you, with a hint. Off: walking into one grabs it, as before
      bosses: true,      // C0: region bosses: summoned by a finished chain, an arena, phases, winning opens the next region
      rafts: true,       // P10: rafts on the sea and rivers (two frogs to one), zip lines anyone can ride
      fishing: true,     // P7 fishing: rods, casting, bites, P8's minigames to land them, cooking
      firstperson: true, // zoom in past the nearest view (Ctrl+wheel or a pinch with mouse-look; the wheel without) and you see through the frog's eyes; zoom out to come back
      fphands2: true,    // first person: the right hand grips what it holds in a fist, a swing for each job (chop, pick, slash, dig) wound up and eased back, the hands lag a little behind the look and land; off: the first hands (391-first-person-hands2.js)
      headlook: true,    // your frog's head turns to look where the camera looks (and tilts with it), and friends see it (124-head-look.js)
      righthand: true,   // your frog holds things in its right hand in third person (the frog drawn mirrored: 120's rightHanded)
      intro2: true,      // the opening cinematic (60 s, no words): waking on a raft at sea, something beneath, the Veil underwater, waking on the beach, the island from the air, footprints and the bell (361-intro-cinematic.js); off: the first intro (360)
      mouselook: true,   // P1: the mouse turns the camera (pointer lock), crosshair, ink cursor, wheel cycles slots
      slots: true,       // P2: 8 hotbar slots and a 30-slot bag (I), stacks, dragging; berries and coconuts are carried, to eat later
      weaponguard: true, // the guard (combat2) is raised with a sword, the spear or the club only, held up across the blow (WG.guardsWith; the block pose in 392-combat2 and 391); not with bare fists, a torch, a sling or a bow
      bossrhythm: true,  // bosses attack less often (RULES.BOSSES.RHYTHM.GAP), aim their blows where you're going, and a roll only saves you from one if timed close to the blow (systems/bosses.js bossGap/bossAim, combat.js)
      toughmobs: true,   // the Crawler, the Hung, the Leaning and the Frozen take many more blows (RULES.COMBAT.TOUGH.HP) and mend when left unhit (mobs/index.js)
      toughbosses: true, // the bosses have RULES.BOSSES.TOUGH times their health (systems/bosses.js bossHp; not the practice one)
      bosshits: true,    // the bosses' blows land RULES.BOSSES.HIT times as hard (combat.js damagePlayer; not the practice one)
      mobhits: true,     // the creatures' blows land RULES.COMBAT.MOB_HIT times as hard (combat.js damagePlayer; not the straw dummy)
      bossspeed: true,   // the bosses move RULES.BOSSES.SPEED times as fast (systems/bosses.js bossPace, bossStep; the Ram's charge; not the practice one)
      mobspeed: true,    // the Stilled, the Crawler, the Leaning and the Frozen move RULES.COMBAT.MOB_SPEED times as fast (mobs/index.js pace)
      bosspoise: true,   // the bosses are harder to stagger: RULES.BOSSES.STAGGER (more poise; shorter reels and cracks) (mobs/index.js; not the practice one)
      firetake: true,    // hold E on a fire you built to take it apart: its stones (and the hearth's clay) back, a bucket on it left in a sack, never the village fire (fires.js takeFire, 141-fire-take.js)
      armedonly: true,   // only a weapon (sword, spear, club, sling, bow), a torch or bare hands fights: with a tool (axe, pickaxe, shovel) or anything else in hand, attack, the heavy blow and the guard do nothing, and no swing plays (WG.fightsWith)
      mobbars: true,     // a health bar over an ordinary creature's head (not a boss's: they have theirs at the top of the screen) while you're near it (136-mob-bars.js; the snapshot's mob rows carry their health)
      mobfight: true,    // creatures fight back (needs combat): the Stilled and the Frozen close in even while you watch them, wind up (a white tell), strike for damage, and now and then reach for a red grab that knocks you down; the Crawler claws up close and its lunge is a red blow; the Hung's drop is red and once down it swipes; the Leaning strike between gusts (server/mobs/fight.js)
      combat2: true,     // "Read the Tide" (needs combat): guard and parry white-tell blows, perfect rolls, creatures' poise cracking for heavy finishers, Glow and the lantern burst (systems/combat2.js, 392-combat.js); bosses that fight harder
      combat: true,      // P6: weapons, attacking (left click, hold for heavy), dodging (double-tap Shift), downed and revived
      torchlight: false, // torches burn above ground too: light, fog pushed back, warmth; G plants one (E takes it back)
      fasttravel: false, // W10: travel between lit lanterns you've stood by, paying lamp oil
      swords2: true,     // swords held in a closed fist, blade forward, with three full-body attacks that follow the combo (122-sword-moves.js)
      items2: true,      // every held item remade in the toon-and-ink look ("Unknown Island Items" studies, 114-item-looks.js); off: the old blocky ones and the sack cube
      world2: true,      // every world object you press E on remade the same way ("Unknown Island World Objects" studies, 116-world-looks.js): fires, lanterns, bushes, rocks, ores, tide finds, the regions' things
      propbatch: true,   // bushes, rocks, ores and soft soil drawn as instances, a few shapes of each (103-prop-batches.js); off: each its own model
      inknear: true,     // ink lines only on things near you (RULES.INK); farther off, the colours alone
      gallery: true,     // /gallery: the island's own models (exported by scripts/export-models.js into public/gallery/models.bin) in the painted art style, with times of day; linked from Settings and the Hidden Pages
      painted: true,     // the painted art style in the game (031-painted-style.js, and the ink pass 020): brushed light and shade, paint grain, a rim of sunlight, a brushstroke filter, sun rays, no ink lines, a graded sky with painted clouds (051), a painted sea (139); Settings > Graphics can turn it off
      grass3: true,      // one field of single grass blades over all the grassy ground, swaying in the wind and pushed aside by frogs (092-grass-field.js), and the ground a greener green under it; replaces grass2's clumps
      grass2: true,      // grass grown from the tree studies' parts (091-grass.js): crown tufts, blade fans, meadow stalks, ferns, moss & clover, in patches of random thickness; replaces the cone tufts
      treeheights: true, // trees of many heights: the small ones (trunk still taller than a frog) can be cut, ones 2.5 frogs tall or more can't (RULES.TREES)
      trees3: true,      // the trees as in the "Unknown Island Trees" studies, shape for shape, in the game's inked style (102-tree-studies.js); off: trees2's lighter ones
      trees2: true,      // the new tree models: branching oaks and blossoms, wind-bent (and snowy) pines, ringed palms with fronds, the Mire's cypress (FEATURES=-trees2 brings the old ones back)
      tools: true,       // P3: tools are items in the bag, used from your hand, that wear out (needs slots)
      'region-teeth': false,   // C6: the Teeth's snow and warmth, their own things (ice, crystal, pine resin, hare fur, silver, ice holes), bugs, the ice char, the Frozen, the ice cave, its chain, the White Ram
      landbridge: true,  // the Landing joined to the mainland by a broad land bridge north of it (beaches, meadow, trees) instead of only the thin sandy neck: one land, not an island on a string
      forage: true,      // mushrooms, wild mint and seaweed to pick on the Landing (server/systems/forage.js, 111-forage.js), cooking them and the recipes that use them
      settlement: false, // the settlement (S lane, docs/roadmap/DESIGN.md section 13): so far the Landing's quest line ending with the Tidewife asleep on the west shore, woken by lighting her lanterns (S0)
      cliffrock: true,   // cliffs drawn as layered rock (strata, seams, cracks) wherever the ground is steep (040-terrain.js), instead of the grass or sand colour stretched down them
      leafglider: true,  // every glide (jump, hold Space) opens a giant leaf over the frog's head on a bar it hangs from by two vine lines (386-leaf-glider.js); off: the cloak spread wide
      frog2: true,       // the frog with limbs (121-frog-limbs.js): a frog's head, bare spotted arms and legs that bend at elbow, hip, knee and ankle, a short poncho with the hood, a wrap and a satchel; off: the frog in the long robe
      looks: true,       // character looks: a new player makes their frog (skin, eyes, cloak) before going to the island; "Change your look" on the screen before it (215-frog-looks.js)
      deep: false,             // C8: the Deep, tunnels far underground joining the regions' caves (the Landing's sea cave to the Stairs' old mine to the Wood's root hollow); needs caves and bigworld
      'region-wood': false,    // C4: the Weeping Wood's own things (giant trees, resin, vines, strange fruit, giant leaves, amber), bugs, fish, the Hung, the root hollow, its chain, the Hanging Mother
      'region-stair': false,   // C3: the Stairs' own things (flint, herbs, flax, ruins, standing stones, tin), bugs, the Leaning, the old mine, its request chain
    },
    // Sleeping through the night (flag sleepskip, Z1): once every frog that has moved in the last
    // IDLE s is asleep at night, for WAIT s, the clock runs on to sunrise over SKIP s. It costs
    // nothing: hunger and thirst don't move, fires and lanterns don't burn the skipped hours.
    SLEEP: { WAIT: 3, SKIP: 6, IDLE: 180 },
    // Farming (flag farming, G1 and G2). A crop grows a day each sunrise it was watered (a bucket, or
    // rain) and is ripe after `days`; harvested (E) it gives `gives` and its seed back (and another, now
    // and then: EXTRA_SEED). `again`: it stays and is ripe again that many days later (a berry bush).
    // `shade`: only under a roof. A dug plot needs ground no steeper than SLOPE m across its 1 m cell.
    FARM: {
      SLOPE: .6, EXTRA_SEED: .35,
      CROPS: {
        berries: { name: 'Berry bush', seed: 'berry_pip', days: 3, gives: { berries: 4 }, again: 2 },
        mint: { name: 'Mint', seed: 'mint_cutting', days: 2, gives: { mint: 3 } },
        garlic: { name: 'Garlic', seed: 'garlic_clove', days: 3, gives: { garlic: 2 } },
        taro: { name: 'Taro', seed: 'taro_top', days: 4, gives: { taro: 2 } },
        flax: { name: 'Flax', seed: 'flax_seed', days: 3, gives: { flax: 3 } },
        mushroom: { name: 'Mushrooms', seed: 'spores', days: 2, gives: { mushroom: 3 }, shade: true },
        tree: { name: 'Young tree', seed: 'sapling', days: 6, gives: { wood: 4 } },
      },
    },
    // Building with blocks (flag building, B1; the rules in server/shared/blocks.js). REACH: from
    // your feet, m; STEP: what you walk up without a jump (a slab); MAX: blocks on one island;
    // ZONES: no building this close to these (m), nor out where the ground is below SEA.
    // MATS: each material comes as a block, a slab and stairs; hits to break by hand (1 with `tool`).
    BLOCKS: {
      REACH: 5, STEP: .55, MAX: 50000, STACK: 64,
      ZONES: { SPAWN: 8, CARVING: 4, LANTERN: 4, BOARD: 3, SEA: -1.5 },
      CHEST: 20,                 // stacks a chest holds (B3)
      BED_CALM: 20,              // dread gone on waking from a night in a bed, indoors (B3, B4)
      // Paint (B3): E with one of these in hand on a block tints it that colour.
      DYES: { berries: 0xB5523B, squid_ink: 0x3A3532, mint: 0x6E9A55, seaweed: 0x4E7A6A, clay: 0xB8734E, salt: 0xEDE6D6 },
      MATS: {
        planks: { name: 'Plank', color: 0xC08A55, hits: 3, tool: 'axe' },
        log: { name: 'Log', color: 0x8A6242, hits: 4, tool: 'axe' },
        stone: { name: 'Stone', color: 0x9A968C, hits: 5, tool: 'pick' },
        thatch: { name: 'Thatch', color: 0xC9A85A, hits: 1, tool: null },
        brick: { name: 'Brick', color: 0xA8573F, hits: 5, tool: 'pick' },
        earth: { name: 'Packed earth', color: 0x7E5E42, hits: 2, tool: 'shovel' },
      },
      // Blocks with a job (B2), all of planks: a door (two blocks high; E opens and shuts it, for
      // anyone), a window, a fence (1.5 m: too high to jump; joins its neighbours) and a ladder
      // (put against a wall; walk into it to climb).
      SPECIAL: {
        door: { name: 'Door', cost: { planks_block: 3 }, n: 1, hits: 3 },
        window: { name: 'Window', cost: { planks_block: 2 }, n: 2, hits: 2 },
        fence: { name: 'Fence', cost: { wood: 2 }, n: 3, hits: 2 },
        ladder: { name: 'Ladder', cost: { wood: 3 }, n: 3, hits: 1 },
        // furniture and decoration (B3)
        bed: { name: 'Bed', cost: { planks_block: 3, seaweed: 3 }, n: 1, hits: 2 },
        chest: { name: 'Chest', cost: { planks_block: 4 }, n: 1, hits: 3 },
        table: { name: 'Table', cost: { planks_block: 2 }, n: 1, hits: 2 },
        stool: { name: 'Stool', cost: { planks_block: 1 }, n: 2, hits: 1 },
        shelf: { name: 'Shelf', cost: { planks_block: 1 }, n: 2, hits: 1 },
        flower_pot: { name: 'Flower pot', cost: { clay: 1, seeds: 1 }, n: 1, hits: 1 },
        rug: { name: 'Rug', cost: { seaweed: 4 }, n: 1, hits: 1 },
        lamp: { name: 'Lamp', cost: { planks_block: 1, oil: 1 }, n: 1, hits: 1 },
        planter: { name: 'Planter', cost: { planks_block: 2, clay: 1 }, n: 1, hits: 2 },   // (farming: soil in a box, G1)
      },
    },
    // Creative mode, for testing only: admins (the ADMINS env var) type /creative in chat,
    // then double-tap Space to fly. Speeds in m/s; walking is WALK_SPEED.
    // Character looks (flag looks): what a frog can be made of, picked when you sign up. [colour,
    // name]; the first skin and eyes are the frog everyone had before. With no look chosen, the
    // cloak is CLOAK[(player id - 1) % 10] as it always was.
    LOOKS: {
      SKIN: [[0x7DBB3C, 'Meadow green'], [0x4E9A4A, 'Moss'], [0x3E8A7A, 'Pond teal'], [0xC9B23A, 'Golden'], [0xD9803A, 'Ember'],
        [0x5A86C8, 'Dart blue'], [0x8A6AA8, 'Dusk violet'], [0xB65A5A, 'Berry red'], [0x8E8A7E, 'Stone grey'], [0xC98AA0, 'Blossom pink']],
      EYES: [[0xE8872E, 'Amber'], [0xE8C23A, 'Gold'], [0xC9473F, 'Red'], [0x6FB34A, 'Leaf green'], [0x4F8FD8, 'Sky blue'],
        [0x9A6AD0, 'Violet'], [0xD8DCE0, 'Silver'], [0x6E4A30, 'Brown']],
      CLOAK: [[0x8A6A52, 'Driftwood'], [0x6F7B5A, 'Olive'], [0x5F6F85, 'Slate'], [0x8C5A4F, 'Rust'], [0x6E5F7A, 'Heather'], [0x9A8A6A, 'Sand'],
        [0x4F6B66, 'Deep pine'], [0x7A4F4F, 'Wine'], [0x5E5A57, 'Ash'], [0xA07A4A, 'Ochre'], [0x3E4A6E, 'Night blue'], [0x2E2B2A, 'Soot'],
        [0xD9C9A6, 'Bone'], [0x8FA86A, 'Sage']],
      // A colour of your own from the colour wheel, for any of the three: how strong (saturation,
      // 0..1) and how light (0..1, HSL) it may be, so the frog keeps to the island's soft colours
      // and its ink lines still show (never near-black, near-white or neon).
      WHEEL: { SAT_MAX: .8, LIGHT_MIN: .28, LIGHT_MAX: .82 },
    },
    CREATIVE: {
      FLY_SPEED: 30,           // across, where the camera looks
      RISE_SPEED: 14,          // up (Space) and down (Shift)
      MAX_HEIGHT: 200,         // above the ground or the sea
    },
    // Fighting (P6, flag combat). Per weapon: damage a hit, reach (m), arc (half-angle either
    // side of where you aim, radians), swing (seconds between attacks), knock (m it pushes a
    // creature back), uses (how long it lasts; it wears like a tool with the tools flag),
    // combo (swords: the third hit in a row hits harder and knocks back), ammo (the sling throws
    // a stone from your bag), tags (damage types a creature can be weak to, e.g. silver).
    // Axes and pickaxes count; bare hands are 'fist'.
    // "Read the Tide" (flag combat2, with combat): every blow a creature telegraphs is white (guard
    // it, or parry it: guard within PARRY.WINDOW s before it lands) or red (it can't be blocked:
    // roll). A roll started within PERFECT.WINDOW s of a blow is a perfect roll. Blows build a
    // creature's poise (POISE.HIT a point of damage, heavy blows HEAVY times); full, it cracks for
    // CRACK.TIME s and a heavy blow then is a finisher (CRACK.FINISH times). Glow (0-100) comes
    // from hits, parries, perfect rolls and finishers; BURST of it lights the lantern burst.
    COMBAT2: {
      PARRY: { WINDOW: .2, REEL: 1.3, POISE: .4, GLOW: 22, RIPOSTE: 1.6, RIPOSTE_TIME: 2.5 },
      PERFECT: { WINDOW: .2, GLOW: 18 },
      GUARD: { COST: 1.1, BREAK: .9 },   // energy a point of damage blocked; stunned this long when it breaks
      POISE: { HIT: 1, HEAVY: 3, MOB: .7, BOSS: .3, DECAY: 5, REST: 3 },   // poise max: MOB (BOSS) times its health; it ebbs DECAY a second once you've stopped hitting for REST s
      CRACK: { TIME: 2.5, FINISH: 3 },
      GLOW: { HIT: 3, HEAVY: 5, FINISH: 30, BURST: 50, BURST_R: 4.5, STUN: 1.6, BURST_DMG: 14, DRAIN: 1.5 },
    },
    // Creatures that fight back (flag mobfight, server/mobs/fight.js). Within RANGE m of its frog a
    // creature winds up for WIND s (a white cone REACH m long, ARC radians either side: guard, parry
    // or roll), then strikes for DMG; every GRAB_EVERY-th attack is a red grab instead (roll it, or
    // be knocked down). After it strikes it stands open for RECOVER s. Watched, the Stilled still
    // creep at CREEP m/s once within NEAR m: in a fight, looking at them no longer holds them.
    // Health bars over ordinary creatures (flag mobbars, 136-mob-bars.js): shown within NEAR m of
    // you, fading out over the last FADE m.
    MOBBARS: { NEAR: 18, FADE: 4 },
    MOBFIGHT: {
      STILLED: { RANGE: 2, NEAR: 7, CREEP: 1.1, WIND: .75, REACH: 2.4, ARC: .75, DMG: 12, RECOVER: 1.1, GRAB_EVERY: 3, GRAB_WIND: 1 },
      CRAWLER: { RANGE: 2.2, WIND: .6, REACH: 2.8, ARC: .8, DMG: 14, RECOVER: .9, GRAB_EVERY: 0, GRAB_WIND: 1, LUNGE_DMG: 10 },   // a claw up close; its lunge (red) hurts LUNGE_DMG too
      HUNG: { RANGE: 2, WIND: .7, REACH: 2.3, ARC: .7, DMG: 10, RECOVER: 1, GRAB_EVERY: 0, GRAB_WIND: 1, DROP_DMG: 8, GROUND: 6 },   // its drop (red) hurts DROP_DMG; down, it fights for GROUND s
      LEANING: { RANGE: 2, WIND: .8, REACH: 2.6, ARC: .6, DMG: 11, RECOVER: 1.2, GRAB_EVERY: 0, GRAB_WIND: 1 },   // between gusts, it strikes at a frog beside it
      FROZEN: { RANGE: 1.8, WIND: .9, REACH: 2.2, ARC: .65, DMG: 8, RECOVER: 1.4, GRAB_EVERY: 0, GRAB_WIND: 1 },   // (its blow takes your warmth too: TEETH.FROZEN.DRAIN)
      // the night folk (flag nightfolk): the Leshy slow and heavy, Black Shuck quick with a pull-down every third, the Draugr grabbing every other, the Fetch fast and sharp
      LESHY: { RANGE: 2.6, WIND: 1.15, REACH: 3.3, ARC: .9, DMG: 22, RECOVER: 1.7, GRAB_EVERY: 0, GRAB_WIND: 1 },
      SHUCK: { RANGE: 2.2, WIND: .55, REACH: 2.6, ARC: .6, DMG: 12, RECOVER: .8, GRAB_EVERY: 3, GRAB_WIND: .8 },
      DRAUGR: { RANGE: 2, WIND: .9, REACH: 2.4, ARC: .7, DMG: 15, RECOVER: 1.2, GRAB_EVERY: 2, GRAB_WIND: 1.1 },
      FETCH: { RANGE: 1.9, WIND: .5, REACH: 2.3, ARC: .7, DMG: 16, RECOVER: 1, GRAB_EVERY: 0, GRAB_WIND: 1 },
    },
    // The night folk (flag nightfolk; server/mobs/nightfolk.js). From day FROM_DAY, once the night is
    // NIGHT dark: the first after FIRST s, then one every EVERY s or so, PER_PLAYER a frog out of doors
    // and never more than MAX, SPAWN_MIN-SPAWN_MAX m from a frog. They notice a frog NOTICE m off
    // (WARD: with a ward charm). The Fetch walks at FETCH_WALK until FETCH_TURN m, then takes
    // FETCH_TURN_S to show itself. REST: seconds of quiet after one is killed.
    NIGHTFOLK: {
      FROM_DAY: 2, NIGHT: .75, FIRST: 40, EVERY: 70, PER_PLAYER: 1, MAX: 3, SPAWN_MIN: 24, SPAWN_MAX: 40, NOTICE: 34, WARD: .5, REST: 120,
      FETCH_WALK: 3.4, FETCH_TURN: 5.5, FETCH_TURN_S: 1.3,
      KINDS: {
        leshy: { name: 'The Leshy', hp: 70, speed: 2.3, radius: .7, biomes: ['forest'], drop: { heartwood: [1, 2], wood: [2, 4] } },
        shuck: { name: 'Black Shuck', hp: 34, speed: 5.4, radius: .6, biomes: ['meadow', 'highland'], drop: { shuck_fang: [1, 2] } },
        draugr: { name: 'The Draugr', hp: 44, speed: 2.8, radius: .45, biomes: ['beach'], drop: { grave_silver: [1, 2], scrap: [0, 1] } },
        fetch: { name: 'The Fetch', hp: 26, speed: 4.2, radius: .4, biomes: ['meadow', 'forest', 'beach', 'spring', 'highland'], drop: { fetch_mask: [1, 1] } },
      },
    },
    COMBAT: {
      WEAPONS: {
        fist: { damage: 3, reach: 1.5, arc: .8, swing: .5, knock: .3 },
        axe: { damage: 7, reach: 1.8, arc: .8, swing: .55, knock: .6 },
        pickaxe: { damage: 6, reach: 1.8, arc: .6, swing: .6, knock: .5 },
        ironpick: { damage: 8, reach: 1.8, arc: .6, swing: .6, knock: .5 },
        bronze_pick: { damage: 7, reach: 1.8, arc: .6, swing: .6, knock: .5 }, bronze_axe: { damage: 8, reach: 1.8, arc: .8, swing: .55, knock: .6 },   // (the Stairs, C3)
        shovel: { damage: 4, reach: 1.8, arc: .7, swing: .6, knock: .8 },
        sword_wood: { damage: 6, reach: 1.9, arc: .9, swing: .4, knock: .5, uses: 80, combo: true },
        sword_bronze: { damage: 10, reach: 2, arc: .9, swing: .4, knock: .6, uses: 150, combo: true },
        sword_iron: { damage: 13, reach: 2, arc: .9, swing: .4, knock: .7, uses: 200, combo: true },
        sword_silver: { damage: 13, reach: 2, arc: .9, swing: .4, knock: .7, uses: 250, combo: true, tags: ['silver'] },
        sword_obsidian: { damage: 18, reach: 2.1, arc: .9, swing: .4, knock: .8, uses: 300, combo: true },
        spear: { damage: 9, reach: 2.9, arc: .35, swing: .6, knock: .5, uses: 120 },
        club: { damage: 11, reach: 1.8, arc: .7, swing: .75, knock: 2.2, uses: 140 },
        sling: { damage: 7, reach: 14, arc: .12, swing: .9, knock: .3, uses: 150, ammo: 'stone' },
        bow: { damage: 11, reach: 22, arc: .1, swing: 1.1, knock: .4, uses: 160, ammo: 'arrow' },   // (the Weeping Wood, C4)
        torch: { damage: 4, reach: 1.7, arc: .8, swing: .5, knock: .4, tags: ['fire'] },   // a lit torch swung (a heavy swing throws it: THROW)
      },
      THROW: { RANGE: 9, RADIUS: 2.5, DAMAGE: 12 },   // a torch thrown (heavy, with one in hand): a burst of fire where it lands
      HEAVY: { HOLD: .45, MULT: 1.8, ENERGY: 12, SWING: 1.4 },   // hold the attack this long: more damage, for energy and a slower swing
      COMBO: { WINDOW: 1.2, MULT: 1.4, KNOCK: 1.8 },   // a sword's third hit within WINDOW s of the last
      LAG: .15,                 // seconds of slack for where a creature was when you swung
      DODGE: { TIME: .35, DIST: 3.2, ENERGY: 10, GAP: 1.5 },   // untouchable for TIME s while rolling DIST m; at most one every GAP s
      DOWNED: { TIME: 20, REVIVE: 1.5, REACH: 2.5, HEALTH: 30 },   // seconds friends have to pick you up (holding E for REVIVE s, within REACH m); health after
      LIGHT: 7,                 // a lit fire or lantern this close, or a torch in hand: your blows carry light (the Stilled are weak to it)
      LIGHT_SLOW: .5,           // ...and the Stilled stalking you move this much slower
      STILLED_HP: 40,           // the Stilled take a good many blows to break (1 without combat): light or silver halves it
      STILLED_MEND: { AFTER: 3, RATE: 4 },   // left unhit for AFTER s, a Stilled knits itself back together, RATE health a second
      // (flag toughmobs) the other creatures take many more blows too, and mend like the Stilled when left unhit
      MOB_SPEED: 1.35,   // (flag mobspeed) the Stilled, the Crawler, the Leaning and the Frozen move this many times as fast
      MOB_HIT: 1.5,   // (flag mobhits) the creatures' blows (not a boss's, not the straw dummy's) land this many times as hard
      TOUGH: { HP: { crawler: 150, frozen: 50, hung: 24, leaning: 20 }, MEND: { AFTER: 3, RATE: 4 } },
      REFORM: 90,               // seconds before a broken Stilled forms again where it broke (at night, in fog)
    },
    // The Weeping Wood (C4, flag region-wood).
    WOOD: {
      HARDWOOD: 3,              // an axe takes this much hardwood from one giant a day (2 a swing)
      PHONE_GRASS: .4,          // on phones, the Wood's grass grows this thick (thinner undergrowth, to hold 30 fps)
      // canopy walkways: a plank platform round every giant that has a neighbour within LINK m,
      // HEIGHT m up its trunk, and a rope bridge to each such neighbour (WG.walkways)
      WALKWAY: { LINK: 42, HEIGHT: 22, PLATFORM: 6, INNER: 2.6, WIDTH: 1.5, SAG: .04, MAX_STAND: 60 },
      // waterfalls (big world): [x, z, which way it falls (dx, dz), width], at the lip of the Wood's
      // western scarp and two smaller drops toward the coast (found where the ground falls away)
      FALLS: [[763, -1478, 1, 0, 7], [751, -1374, 1, 0, 9], [763, -1186, 1, 0, 6], [1568, -2346, .71, -.71, 4], [2360, -1722, .92, -.38, 4]],
      HUNG: { MAX: 6, PER_PLAYER: 2, REACH: 2.8, DROP_MS: 1400, DMG: 28, CLIMB: 3, NEAR_DREAD: 1.5 },   // the Hung (server/mobs/hung.js)
    },
    // The Teeth (C6, flag region-teeth). Warmth: a stat of its own, only drained in the Teeth
    // (server/systems/warmth.js); per second.
    TEETH: {
      SNOW_LINE: 260,           // snow lies above this height (m)
      WARMTH: {
        DRAIN: .3,              // lost in the Teeth by day, below the snow
        SNOW: 1.6,              // times this above the snow line
        NIGHT: 1.5,             // at night
        BLIZZARD: 2.5,          // in a blizzard
        HOOD_DOWN: 1.3,         // with your hood down
        CLOAK: .45,             // carrying a fur cloak
        FIRE: 8,                // won back by a fire, a lantern or a torch
        OUT: 3,                 // won back anywhere out of the Teeth's cold (or underground)
        LOW: 30,                // below this you're shivering (a warning, and dread creeps up)
        FREEZE: 2,              // health lost at no warmth at all (more than you heal)
      },
      ICEHOLE_REACH: 4,         // casting a rod this close to an ice hole drops the line through it
      // the Frozen (server/mobs/frozen.js): only in blizzards, above the snow line
      FROZEN: { MAX: 5, PER_PLAYER: 2, HP: 24, SPEED: 1.5, NOTICE: 30, REACH: 1.1, DRAIN: 30, COOLDOWN: 4, SPAWN: [16, 28], ROCK: 2.2, MELT: 8 },
      // Avalanches (server/systems/teeth.js): every EVERY s, a frog up in the snow below a slope at
      // least SLOPE steep has CHANCE (times BLIZZARD in a blizzard) of the snow UP m above them
      // breaking loose. It rumbles for WARN s, then runs down a corridor WIDTH m wide at SPEED m/s,
      // to PAST m beyond where they stood. Caught in it (not beside a boulder): DMG health, CHILL
      // warmth, knocked down for DOWN_MS. Not again for that frog within COOLDOWN s.
      AVALANCHE: { EVERY: 20, CHANCE: .06, BLIZZARD: 3, SLOPE: .55, UP: 70, WIDTH: 16, WARN: 4, SPEED: 16, PAST: 25, DMG: 30, CHILL: 35, DOWN_MS: 2500, COOLDOWN: 120, MAX: 3 },
      // frozen waterfalls: [x, z, width], at the lips of cliffs; the ice follows the ground down
      // (the way it falls is worked out from the slope, so it needs nothing else)
      FROZEN_FALLS: [[152, -2818, 7], [-292, -2914, 6], [104, -3142, 8], [542, -3154, 6], [92, -3550, 9]],
      LAMP: { LIGHT: 6 },       // a crystal lamp in hand: the fog pulls back this far (no warmth; it never burns out)
    },
    // Bosses (C0, flag bosses). Each boss is a file in server/bosses/.
    BOSSES: {
      ARENA: 40,                // frogs this close take part (and count for its health)
      PER_FROG: .6,             // health × (1 + this for every frog after the first)
      WIPE: 4,                  // seconds with nobody left standing in the arena: it leaves
      ECHO: 3,                  // after it's beaten, an echo stays where it fell: E within this many m earns the trophy
      SHAKE: 18,                // the camera shakes for frogs within this many m of a boss's heavy blow
      // (flag bossrhythm) slower, harder: GAP times longer between attacks; the blows aimed where you
      // are going (LEAD of the way you'd move while the warning lasts, at most LEAD_MAX m); and a roll
      // only saves you from a boss's blow if you started it within DODGE s of the blow landing.
      RHYTHM: { GAP: 1.6, LEAD: .75, LEAD_MAX: 4, DODGE: .25 },
      STAGGER: { POISE: 2, TIME: .6 },   // (flag bosspoise) a boss has POISE times the poise to crack, and reels (from a parry) or stays cracked TIME as long (not the practice one)
      SPEED: 1.4,   // (flag bossspeed) bosses move (stride, drift, charge) this many times as fast (not the practice one)
      HIT: 1.5,   // (flag bosshits) a boss's blows land this many times as hard (not the practice one)
      TOUGH: 2,   // (flag toughbosses) each boss has this many times its own health (not the practice one)
      // Dormant bosses (flag settlement, the Landing's quests S0): one lies in the world from the
      // start, looking like part of it, and is woken by a frog using WAKE_ITEM on it (the last
      // quest asks for that); its fight is in an arena round where it lies, with no time limit.
      // Left (nobody standing in the arena) it settles back down and has to be woken again.
      // face: which way it lies (radians, like a frog's).
      DORMANT: {
        tidewife: { x: -187, z: -12, face: 1.57, WAKE_ITEM: 'oil', REACH: 6 },   // a wreck on the west shore, lanterns dark
      },
    },
    // Rafts and zip lines (P10, flag rafts).
    RAFT: {
      SPEED: 3.4,               // m/s, the frog at the back paddling
      TURN: 2.5,                // how quickly it swings round to where it's paddled (per second)
      CURRENT: 1.3,             // m/s a river carries it downstream (bigworld)
      RIVER_W: 24,              // metres from a river's line that its current reaches
      MIN_DEPTH: -.25,          // it floats where the ground is lower than this
      SEATS: 2,                 // frogs on one raft (the first aboard steers)
      REACH: 2.5,               // how close to it you board, and how far off you step ashore
      MAX: 40,                  // rafts on an island; past that the oldest empty one drifts away
    },
    ZIP: {
      MIN: 6, MAX: 80,          // a line's length, end to end (m)
      DROP: 1.5,                // its top end must be at least this much higher than its bottom
      POST: 2.4,                // posts this tall at each end; the line runs between their tops
      CLEAR: .5,                // and must stay this high over the ground on the way
      HANG: 1.6,                // a rider's feet hang this far below the line
      SPEED: 9,                 // m/s down it
      REACH: 2,                 // how close to the top post you take hold
      MAX: 60,                  // lines on an island
    },
    // Fishing (P7, flag fishing). The fish themselves are in server/content/fish.js.
    FISHING: {
      CAST: { MIN: 3, MAX: 12, CHARGE: 1.2 },   // the bobber lands MIN-MAX m out, by how long E was held (CHARGE s for the furthest)
      BITE: { MIN: 5, MAX: 40, NIGHT: .7, RAIN: .75, RISING: .8, FULL_MOON: .8, BAIT: .6, DOCK: .75 },   // (DOCK: cast from the built Fishing Dock, S6)   // seconds to a bite, times these when they hold
      HOOK: 1,                  // seconds to press E once the bobber goes under
      REACH: 2.5,               // walk this far from where you cast and you reel in
      // the game that decides the catch, by how rare the fish is (rare: two in a row)
      GAMES: { common: { level: 'easy', n: 1 }, uncommon: { level: 'medium', n: 1 }, rare: { level: 'hard', n: 2 }, strange: { level: 'hard', n: 1, type: 'trivia' } },
      HELP: 1, HELP_REACH: 4,   // a friend this close presses E once per catch: a second more
      SNAP: 3,                  // a lost fish snaps the line: the rod loses this many uses
      SPRING_R: 2.2,            // a spring's pool, from its middle (m)
      RIVER_R: 24,              // a river's water, from its line (the wider world's rivers: river fish)
      LANDING_R: 420,           // the Landing's waters, from the middle of the world (other regions' fish come with their packs)
      COOKED: 34,               // a cooked fish fills you this much (raw ones: ITEM_INFO)
    },
    // Tools that wear out (P3, flag tools): how many uses each lasts, when it warns you (a share
    // of its uses left), and what a repair at a lit hearth costs (a share of its recipe).
    TOOLS: {
      USES: { shovel: 80, pickaxe: 60, axe: 120, ironpick: 200, rod: 40, bronze_pick: 150, bronze_axe: 150 },   // (bronze: the Stairs, C3)   // (the rod: a catch is a use, a snapped line FISHING.SNAP)
      WARN: .2,
      REPAIR: .5,
    },
    // The slot inventory (P2, flag slots). Stack sizes per kind of item are in ITEM_INFO.
    SLOTS: {
      HOTBAR: 8,               // slots 0-7, keys 1-8
      BAG: 30,                 // slots 8-37, the bag on I
      STACK: 50,               // most things stack this high
      FOOD_STACK: 10,          // food
      EAT_TIME: 1,             // seconds holding E (or Act) with food or clean water in hand to eat or drink it
      EAT_GAP: .45,            // seconds between two bites or sips, at least (well under EAT_TIME: messages can bunch up on a slow connection)
    },
    // Climbing and gliding (P9, flag travel). Speeds in m/s, energy per second.
    // Travelling between lit lanterns (W10, flag fasttravel): stand in a lit lantern's light
    // to remember it; from one you remember, travel to another, paying oil by distance.
    LANTERN_TRAVEL: { PER_OIL: 150, MIN_OIL: 1 },   // metres per oil, and at least this much
    // Swimming and diving (flag swim). Water deeper than DEEP m is swum (shallower is waded, as
    // before), out to RANGE m from the Landing's beach (the creative mode's own limit). At the surface
    // you float (SURFACE: how high the frog rides, over the -0.75 the sea is drawn from), swimming at
    // SPEED (x SPRINT with energy, which swimming uses: ENERGY a second moving, TREAD treading water).
    // Holding dive takes you down at DIVE m/s (to MAX_DEPTH, or a little above the sea floor); Space
    // brings you up at RISE; letting go you float up at FLOAT. Under water (deeper than UNDER) your
    // BREATH s run down; at the surface they come back REFILL times as fast; out of breath you lose
    // DROWN health a second.
    SWIM: { DEEP: -1, RANGE: 6000, SURFACE: .2, SPEED: 2.4, SPRINT: 1.4, ENERGY: 2.2, TREAD: .3,
      DIVE: 1.8, RISE: 2.4, FLOAT: .7, MAX_DEPTH: 14, UNDER: .5, BREATH: 25, REFILL: 5, DROWN: 9, DRAUGHT: .4 },   // (DRAUGHT: how fast breath runs down after a diver's draught)
    TRAVEL: {
      CLIMB_SPEED: 1.6,        // up or down a trunk or a cliff
      CLIMB_ENERGY: 9,         // while moving on it
      HANG_ENERGY: 3,          // while hanging still
      SLIDE_SPEED: 3,          // sliding down when your energy runs out
      CLIFF_SLOPE: 1.6,        // ground steeper than this (rise over run, about 58°) is a cliff: climb it, you can't walk up it
      TRUNK_REACH: .75,        // how close to a climbable trunk you must be to grab it
      GLIDE_SPEED: 6,          // forward drift while gliding
      GLIDE_FALL: 1.5,         // how fast you sink while gliding
      GLIDE_ENERGY: 0,         // (gliding is free: you can glide even worn out)
      GLIDE_MIN_HEIGHT: 2.2,   // above the ground: lower than this and the cloak can't catch the air
      MAX_HEIGHT: 95,          // highest anyone can be shown at (a giant of the Weeping Wood, a glide off a cliff)
    },
    // The Stilled: pale figures that only exist in fog, and only move unwatched.
    STILLED: {
      PER_PLAYER: 2, ALONE_EXTRA: 1, DREAD_EXTRA: 1, MAX: 12,
      SPEED: 2.4,              // walking is 4.6, so you can outpace them
      FOG_MIN: .35,            // they cannot step where fog is thinner than this
      SPAWN_MIN: 22, SPAWN_MAX: 42,
      VIEW_HALF_ANGLE: .85,    // radians either side of the way a frog faces
      VIEW_RANGE: 60,
      NOTICE: 10, NOTICE_PER_DREAD: .4, NOTICE_ALONE: 8,
      REACH: 1.1, KNOCK_COOLDOWN_MS: 20000,
      NEAR_DREAD: 3, NEAR_RADIUS: 15,   // dread per second while one is close
    },
    // The village (flag settlement, S1; DESIGN.md section 13): one site everyone shares, on the
    // north-east cove (WG.SETTLEMENT), growing through these stages as the Landing's quest line is
    // solved (S0). STEPS: which solved quest step opens which stage; beating HOME_BOSS makes it Home.
    SETTLEMENT: {
      STAGES: ['campfire', 'camp', 'settlement', 'village', 'home'],
      STEPS: { landing_fires: 'camp', landing_shelter: 'settlement', landing_dig: 'village' },
      HOME_BOSS: 'tidewife',
      // How big the village is at each stage (m from the fire): [safe, cleared]. Inside `safe` is the
      // village (no fog, so no Stilled; your blows carry light); within `cleared` nothing the seed
      // grows stands (trees, rocks, bushes). It grows with the stage, and the lantern posts spread
      // out with it (LANTERN_SPREAD, from Village).
      SIZE: { campfire: [0, 12], camp: [10, 14], settlement: [14, 18], village: [20, 24], home: [26, 30] },
      LANTERN_SPREAD: { village: 1, home: 1.3 },
      PROJECT_REACH: 5,   // how close to a build project's site you give to it with E (S2)
      STORE_REACH: 3,     // and to the storehouse
      FIRE_ID: -1,      // the central fire's id among the island's fires (never saved: it never goes out)
      SEATS: { camp: 4, settlement: 6 },   // log seats round the fire from each stage on
      SEAT_R: 3.2, SEAT_TOP: .36,          // how far out the seats are, and how high you sit (the log's top)
      // The Fishing Dock's deck, once it's built (S6): you can walk on it, out over the sea.
      // Along the dock from its spot (m, seaward), how far either side of its middle, and the
      // height of the planks' top over the sea (y, not over the ground); STEP is how high a step
      // up onto it you take without jumping (its landward end sits a little above the sand).
      DOCK_DECK: { FROM: -3.2, TO: 10.2, HALF_W: 1.7, TOP: .6, STEP: .35 },
      // The Cooking Shelter as drawn (399-settlement.js): SCALE times its model, facing the fire, slid SHIFT
      // model units along its length; FOOT [a0, a1, b0, b1] is the model's footprint, whose ground is levelled.
      COOK: { SCALE: 1.35, SHIFT: -.9, FOOT: [-3.0, 5.9, -2.0, 2.4] },
      // shared meals (S5): COST food handed to Hob makes a meal of PORTIONS bowls, set out at the next
      // meal time (the villagers' eat or fire); one bowl each per meal, taken within REACH of it, up to
      // MAX bowls out at once; eaten with a friend or a villager within TOGETHER m, it leaves you well fed
      // (hunger slower) for FED s
      MEAL: { COST: 5, PORTIONS: 4, REACH: 2.6, MAX: 8, TOGETHER: 6, FED: 300 },
      // music (S9): played within RADIUS m (Reed at his lute or the piano, or anyone playing) calms
      // you CALM a second more; notes are heard out to HEAR m; at most RATE notes a second from one
      // player (enough for a pianist's fast runs with chords: it only stops a stuck key or a flood); the
      // bench is within BENCH m of where you stand to sit at the piano
      MUSIC: { RADIUS: 14, CALM: -2.5, HEAR: 45, RATE: 40, BENCH: 1.4, HEARD: 4 },
      // the chess table (flag settlement): REACH m from a stool to sit at it; a villager playing you
      // thinks THINK s a move (and looks at most DEPTH half-moves ahead: villagers.js STYLE has each one's,
      // worked out on a thread of its own, chess-ai-worker.js); everyone within SEE m is sent the game
      CHESS: { REACH: 1.4, THINK: [1.5, 4], DEPTH: 3, SEE: 60 },
    },
    // Pearls (flag pearls, with caves): an oyster in each rock pool of the sea cave
    // (server/regions/landing.js `pools`). E within REACH m opens it: a pearl, or one time in
    // BLACK a black pearl. Each oyster gives one a day and has grown another by the next.
    PEARLS: { REACH: 1.6, BLACK: 6 },
    // The villagers (flag settlement, S3): frogs who live at the village (server/content/villagers.js).
    // Their day, by time of day (0-1, sunrise .25): asleep in the lean-to, up and about, at work, a
    // meal on the seats, work again, and the evening at the fire. Rain and storms send them under a
    // roof, a fog storm round the fire; something to celebrate gathers them round it for CELEBRATE s.
    VILLAGERS: {
      DAY: [[.25, 'wake'], [.3, 'work'], [.5, 'eat'], [.56, 'work'], [.72, 'fire'], [.82, 'sleep']],
      SPEED: 1.4,          // walking, m/s
      REACH: 3,            // how close you press E to talk
      TALK: 5,             // seconds they stop and face you after talking
      RANGE: 140,          // only players this close to the village are sent them
      CELEBRATE: 90,       // seconds of celebrating (a project built, the Tidewife beaten)
      WANDER: [5, 11],     // how long the Wanderer stops at each place before ambling on (s, between)
      NOTICE: [.5, 7],     // somewhere new to be (rain, evening): each sets off after this long (s, between)
      LAG: .012,           // and keeps the day up to this much behind the others (of a day: about 15 s)
      // their jobs (S4): Rivet mends a tool for this share of what a hearth asks (at least 1 of each);
      // a piece of driftwood or a crate has SCRAP chance of tide scrap in it (Rivet's recipes use it);
      // JOB_REACH: how close you stand to make something with Rivet
      MEND: .5, SCRAP: .4, JOB_REACH: 3.5,
    },
  };

  // Things you can carry (inventory keys and their names).
  const ITEMS = { wood: 'Wood', stone: 'Stone', clay: 'Clay', copper: 'Copper ore', iron: 'Iron ore', seeds: 'Seeds', oil: 'Lamp oil', torch: 'Torch',
    berries: 'Berries', coconut: 'Coconut',
    shovel: 'Shovel', pickaxe: 'Stone pickaxe', axe: 'Copper axe', ironpick: 'Iron pickaxe', bronze_pick: 'Bronze pickaxe', bronze_axe: 'Bronze axe',   // (tools: items with the tools flag, P3)
    sword_wood: 'Wooden sword', sword_bronze: 'Bronze sword', sword_iron: 'Iron sword', sword_silver: 'Silver sword', sword_obsidian: 'Obsidian sword',
    spear: 'Spear', club: 'Club', sling: 'Sling',   // (weapons, P6)
    flint: 'Flint', herbs: 'Healing herbs', flax: 'Flax', bricks: 'Old bricks', tin: 'Tin ore',   // (the Stairs, C3)
    raft: 'Raft', zipline: 'Zip line kit',   // (P10)
    rope: 'Coir rope',   // (the village's projects, S2: twisted from coconut husk)
    hardwood: 'Hardwood', resin: 'Resin', vine_rope: 'Vine rope', strange_fruit: 'Strange fruit', giant_leaf: 'Giant leaf', amber: 'Amber',
    bow: 'Bow', arrow: 'Arrow', catfish: 'River catfish', glass_carp: 'Glass carp',   // (the Weeping Wood, C4)
    ice: 'Ice', crystal: 'Crystal', pine_resin: 'Pine resin', hare_fur: 'Hare fur', silver: 'Silver ore', fur_cloak: 'Fur cloak', ice_char: 'Ice char', crystal_lamp: 'Crystal lamp',   // (the Teeth, C6)
    rod: 'Fishing rod', bait: 'Bait', silverfin: 'Silverfin', pool_minnow: 'Pool minnow', lantern_fish: 'Lantern fish', cooked_fish: 'Cooked fish',   // (fishing, P7)
    mushroom: 'Mushrooms', roast_mushroom: 'Roast mushrooms', mint: 'Wild mint', seaweed: 'Seaweed',   // (foraging)
    forager_stew: 'Forager’s stew', seaweed_wrap: 'Seaweed wrap', mint_coconut: 'Minted coconut', seed_cake: 'Berry seed cake',
    garlic: 'Wild garlic', taro: 'Taro root', honey: 'Wild honey', salt: 'Sea salt', mussels: 'Mussels', limpets: 'Limpets', egg: 'Bird egg', glowcap: 'Glowcap',
    shrimp: 'Shrimp', squid_ink: 'Squid ink', crab_pot: 'Crab pot',
    reef_crab: 'Reef crab', squid: 'Squid', pufferfish: 'Pufferfish', sea_eel: 'Sea eel', rainbow_trout: 'Rainbow trout', golden_koi: 'Golden koi',
    roast_taro: 'Roast taro', steamed_shellfish: 'Steamed shellfish', baked_egg: 'Baked egg', grilled_crab: 'Grilled crab', grilled_squid: 'Grilled squid',
    cooked_puffer: 'Cooked pufferfish', grilled_eel: 'Grilled eel', grilled_shrimp: 'Grilled shrimp',
    fish_taro: 'Fish and taro', salted_fish: 'Salted fish', garlic_fish: 'Garlic grilled fish', shell_skewer: 'Shellfish skewer', honey_cake: 'Honey cake',
    taro_chips: 'Taro chips', seafood_stew: 'Seafood stew', sushi_roll: 'Sushi roll', ink_rice: 'Squid with ink rice', puffer_sashimi: 'Pufferfish sashimi',
    honey_tea: 'Honey mint tea', breakfast: 'Fisherman’s breakfast', glow_broth: 'Glowcap broth',
    pearl: 'Pearl', black_pearl: 'Black pearl',
    scrap: 'Tide scrap', village_meal: 'Village meal', lute: 'Lute', seed_shaker: 'Seed shaker', log_drum: 'Log drum',   // (music, S9)
    red_snapper: 'Red snapper', sunfish: 'Ocean sunfish',
    // what the island's creatures give (flag wildlife), and what's made of it
    glow_dust: 'Glow dust', chitin: 'Chitin', wing_scales: 'Wing scales', silk: 'Silk', feather: 'Feathers', venom: 'Sting venom', glass_shell: 'Glass shell',
    lizard_tail: 'Lizard tail', roast_tail: 'Roast lizard tail',
    heartwood: 'Heartwood', shuck_fang: 'Shuck’s fang', grave_silver: 'Grave silver', fetch_mask: 'Blank mask', ward_charm: 'Ward charm', silver_tonic: 'Silver tonic', brave_broth: 'Brave broth',   // (the night folk, flag nightfolk)
    reef_fish: 'Reef fish', jelly: 'Jellyfish jelly', deep_scale: 'Deep scale', diver_draught: 'Diver’s draught',   // (under the sea, flag seafloor)
    glow_tonic: 'Glow tonic', scale_tea: 'Wing-scale tea', beetle_brittle: 'Beetle brittle', sting_draught: 'Sting draught', glass_elixir: 'Glass elixir' };   // (only off the Fishing Dock, S6)   // (bent nails, a hinge, wire: Rivet makes things of it, S4)   // (from the oysters in the sea cave's rock pools)
  // More about an item than its name (all optional): kind 'food' is eaten from a slot (food,
  // water: how much it gives), stack is how many fit in one slot (RULES.SLOTS.STACK otherwise).
  const ITEM_INFO = {
    berries: { kind: 'food', food: RULES.BERRY_FOOD },
    coconut: { kind: 'food', food: RULES.COCONUT_FOOD, water: RULES.COCONUT_WATER },
    torch: { stack: 10 },
    // tools (P3, flag tools): one to a slot; `tool` is what they're for, `returns` what a broken one leaves
    shovel: { kind: 'tool', tool: 'shovel', returns: 'stone' },
    pickaxe: { kind: 'tool', tool: 'pick', returns: 'stone' },
    ironpick: { kind: 'tool', tool: 'pick', returns: 'iron', ore: 2 },   // (ore: what one swing at an ore rock gets; 1 if not said)
    bronze_pick: { kind: 'tool', tool: 'pick', returns: 'copper', ore: 2 }, bronze_axe: { kind: 'tool', tool: 'axe', returns: 'copper' },   // (the Stairs, C3)
    axe: { kind: 'tool', tool: 'axe', returns: 'copper' },
    // weapons (P6, flag combat): one to a slot, wearing out like tools; stats in RULES.COMBAT.WEAPONS
    sword_wood: { kind: 'weapon', returns: 'wood' }, sword_bronze: { kind: 'weapon', returns: 'copper' },
    sword_iron: { kind: 'weapon', returns: 'iron' }, sword_silver: { kind: 'weapon', returns: 'silver' }, sword_obsidian: { kind: 'weapon' },
    spear: { kind: 'weapon', returns: 'stone' }, club: { kind: 'weapon', returns: 'wood' }, sling: { kind: 'weapon' },
    raft: { stack: 1 }, zipline: { stack: 4 },   // (P10, flag rafts)
    // the Weeping Wood (C4, flag region-wood)
    strange_fruit: { kind: 'food', food: 14, water: 10 }, bow: { kind: 'weapon', returns: 'hardwood' }, arrow: { stack: 30 },
    catfish: { kind: 'food', food: 10, cooks: 'cooked_fish' }, glass_carp: { kind: 'food', food: 7, cooks: 'cooked_fish' },
    // the Teeth (C6, flag region-teeth): ice can be sucked for water; the fur cloak is carried
    ice: { kind: 'food', food: 0, water: 12 }, fur_cloak: { stack: 1 }, crystal_lamp: { stack: 1 }, ice_char: { kind: 'food', food: 9, cooks: 'cooked_fish' },
    // fishing (P7, flag fishing): the rod wears like a tool; raw fish can be eaten, but cook them at a fire
    rod: { kind: 'tool', tool: 'rod', returns: 'wood' },
    silverfin: { kind: 'food', food: 8, cooks: 'cooked_fish' }, pool_minnow: { kind: 'food', food: 5, cooks: 'cooked_fish' },
    lantern_fish: { kind: 'food', food: 6, cooks: 'cooked_fish' }, cooked_fish: { kind: 'food', food: RULES.FISHING.COOKED },
    // foraging (flag forage): calm takes that much dread away as you eat, warm gives that much warmth back
    mushroom: { kind: 'food', food: 3, cooks: 'roast_mushroom' }, roast_mushroom: { kind: 'food', food: 10 },
    mint: { kind: 'food', food: 1, calm: 6 }, seaweed: { kind: 'food', food: 2, water: -3 },
    forager_stew: { kind: 'food', food: 40, water: 10, calm: 10, warm: 30 }, seaweed_wrap: { kind: 'food', food: 30 },
    mint_coconut: { kind: 'food', food: 6, water: 30, calm: 25 }, seed_cake: { kind: 'food', food: 18 },
    // the second lot. fed: [kind, seconds] of being well fed (RULES.FORAGE.FED; 'energy' fills you
    // with energy and sprinting costs no food, 'sight' sees further in the dark and fog)
    garlic: { kind: 'food', food: 1 }, taro: { kind: 'food', food: 2, cooks: 'roast_taro' }, honey: { kind: 'food', food: 6, calm: 4 },
    mussels: { kind: 'food', food: 3, cooks: 'steamed_shellfish' }, limpets: { kind: 'food', food: 2, cooks: 'steamed_shellfish' },
    egg: { kind: 'food', food: 4, cooks: 'baked_egg' }, glowcap: { kind: 'food', food: 1, calm: 4 }, shrimp: { kind: 'food', food: 3, cooks: 'grilled_shrimp' },
    crab_pot: { stack: 3 },
    reef_crab: { kind: 'food', food: 4, cooks: 'grilled_crab' }, squid: { kind: 'food', food: 4, cooks: 'grilled_squid' },
    pufferfish: { kind: 'food', food: 4, calm: -25, cooks: 'cooked_puffer' },   // (raw, its poison sets your heart racing)
    sea_eel: { kind: 'food', food: 6, cooks: 'grilled_eel' }, rainbow_trout: { kind: 'food', food: 7, cooks: 'cooked_fish' }, golden_koi: { kind: 'food', food: 3, cooks: 'cooked_fish' },
    roast_taro: { kind: 'food', food: 12 }, steamed_shellfish: { kind: 'food', food: 10 }, baked_egg: { kind: 'food', food: 12 },
    grilled_crab: { kind: 'food', food: 16 }, grilled_squid: { kind: 'food', food: 15 }, cooked_puffer: { kind: 'food', food: 14, calm: 10 },
    grilled_eel: { kind: 'food', food: 22 }, grilled_shrimp: { kind: 'food', food: 9 },
    fish_taro: { kind: 'food', food: 34 }, salted_fish: { kind: 'food', food: 20, fed: ['full', 300] }, garlic_fish: { kind: 'food', food: 38, fed: ['full', 240] },
    shell_skewer: { kind: 'food', food: 22 }, honey_cake: { kind: 'food', food: 24, fed: ['energy', 180] }, taro_chips: { kind: 'food', food: 10, water: 4 },
    seafood_stew: { kind: 'food', food: 60, water: 25, calm: 15, warm: 40, fed: ['warm', 360] }, sushi_roll: { kind: 'food', food: 45, fed: ['full', 300] },
    ink_rice: { kind: 'food', food: 48, fed: ['energy', 300] }, puffer_sashimi: { kind: 'food', food: 30, calm: 40, fed: ['calm', 360] },
    honey_tea: { kind: 'food', food: 4, water: 30, calm: 20, fed: ['calm', 240] }, breakfast: { kind: 'food', food: 42, fed: ['energy', 240] },
    glow_broth: { kind: 'food', food: 14, water: 20, fed: ['sight', 240] },
  };
  ITEM_INFO.forager_stew.fed = ['warm', 180];
  Object.assign(ITEM_INFO, {   // (flag wildlife)
    ward_charm: { stack: 1 }, silver_tonic: { kind: 'food', food: 4, water: 12, calm: 50, warm: 20, fed: ['calm', 600] }, brave_broth: { kind: 'food', food: 30, water: 10, calm: 30, warm: 30, fed: ['warm', 480] },
    reef_fish: { kind: 'food', food: 6, cooks: 'cooked_fish' }, jelly: { kind: 'food', food: 2, water: 10 }, diver_draught: { kind: 'food', food: 4, water: 10, fed: ['breath', 300] },
    lizard_tail: { kind: 'food', food: 3, cooks: 'roast_tail' }, roast_tail: { kind: 'food', food: 14 },
    glow_tonic: { kind: 'food', food: 2, water: 8, fed: ['sight', 300] }, scale_tea: { kind: 'food', food: 2, water: 20, calm: 25, fed: ['calm', 240] },
    beetle_brittle: { kind: 'food', food: 22, fed: ['energy', 240] }, sting_draught: { kind: 'food', food: 4, water: 6, calm: -10, fed: ['energy', 420] },
    glass_elixir: { kind: 'food', food: 10, water: 30, calm: 40, warm: 30, fed: ['sight', 600] },
  });
  // Hob's shared meal (S5): together: the well-fed part only when eaten in company (meals.js)
  ITEM_INFO.red_snapper = { kind: 'food', food: 9, cooks: 'cooked_fish' }; ITEM_INFO.sunfish = { kind: 'food', food: 14, cooks: 'cooked_fish' };   // (the dock's fish, S6)
  ITEM_INFO.lute = { stack: 1 }; ITEM_INFO.seed_shaker = { stack: 1 }; ITEM_INFO.log_drum = { stack: 1 };   // (instruments, S9: one to a slot)
  ITEM_INFO.village_meal = { kind: 'food', food: 30, water: 8, fed: ['full', RULES.SETTLEMENT.MEAL.FED], together: true };
  const itemInfo = key => {
    const i = ITEM_INFO[key] || {};
    if (i.kind === 'tool') return { ...i, stack: 1, uses: RULES.TOOLS.USES[key] };
    if (i.kind === 'weapon') return { ...i, stack: 1, uses: RULES.COMBAT.WEAPONS[key].uses };
    return { ...i, stack: i.stack || (i.kind === 'food' ? RULES.SLOTS.FOOD_STACK : RULES.SLOTS.STACK) };
  };
  // Can you fight with this in your hand (attack, wind up a heavy blow, raise a guard)? A weapon,
  // a torch, or nothing (your fists). With flag armedonly a tool (axe, pickaxe, shovel) or anything
  // else in hand can't; without it, everything swings as before.
  const fightsWith = key => !feature('armedonly') || !key || key === 'torch' || (ITEM_INFO[key] || {}).kind === 'weapon';
  // Can you raise a guard with it (combat2)? With flag weaponguard only a blade or a staff, held up
  // across the blow: a sword, the spear or the club (not a sling or bow, a torch or bare fists).
  const BLOCKERS = new Set(['spear', 'club']);
  const guardsWith = key => feature('weaponguard') ? !!key && (key.startsWith('sword_') || BLOCKERS.has(key)) : fightsWith(key);

  // Things that stand in a region's land besides trees, bushes, rocks and ore (C3 and the other
  // region packs): what they start as, how many days until they grow back once used up
  // (0: never), and how big they are. What E does to them is in server/systems/<region>.js,
  // how they look in public/js/<region part> (UI.things).
  const THINGS = {
    flint: { state: { left: 2 }, regrow: 3, r: .4 },        // flint nodules in the turf (the Stairs)
    herb: { state: { picked: false }, regrow: 1, r: .3 },    // healing herbs
    flax: { state: { picked: false }, regrow: 2, r: .35 },   // blue-flowered flax
    ruin: { state: { left: 3 }, regrow: 6, r: 1.2 },         // a tumbledown wall of old bricks
    standing: { state: {}, regrow: 0, r: .6 },              // a standing stone (shelter from the wind)
    // the Weeping Wood (C4)
    giant: { state: { cuts: 0, cutDay: 0 }, regrow: 0, r: 2.6 },   // a giant tree, 60-90 m, hung with climbable vines; an axe takes a little hardwood a day
    resin: { state: { left: 2 }, regrow: 2, r: .5 },        // a broken stump weeping resin
    vine: { state: { picked: false }, regrow: 2, r: .45 },  // a curtain of hanging vines (vine rope)
    fruit: { state: { picked: false }, regrow: 2, r: .5 },  // a strange-fruit bush
    bigleaf: { state: { picked: false }, regrow: 1, r: .8 }, // a plant with leaves bigger than you
    amber: { state: { left: 2 }, regrow: 5, r: .6 },        // old roots with amber in them (a pickaxe gets more)
    // the Teeth (C6)
    ice: { state: { left: 3 }, regrow: 3, r: .7 },          // a slab of blue ice in the snow (a pickaxe gets more)
    crystal: { state: { left: 2 }, regrow: 5, r: .6 },      // a cluster of crystal in the rock (a pickaxe only)
    pinesap: { state: { left: 2 }, regrow: 2, r: .5 },      // a split pine stump weeping resin
    hare: { state: { picked: false }, regrow: 1, r: .5 },   // a snow hare's form, with shed fur in it
    icehole: { state: {}, regrow: 0, r: .9 },               // a hole in a frozen pool (fish the ice char through it)
    // foraging on the Landing (flag forage)
    mushroom: { state: { picked: false }, regrow: 1, r: .3 },  // a little cluster of mushrooms in the forest
    mint: { state: { picked: false }, regrow: 1, r: .3 },      // wild mint in the meadows and by the springs
    seaweed: { state: { picked: false }, regrow: 1, r: .35 },  // seaweed washed up at the water's edge
    garlic: { state: { picked: false }, regrow: 1, r: .3 },    // wild garlic: broad leaves and white star flowers, in the damp
    taro: { state: { picked: false }, regrow: 2, r: .5 },      // taro: huge heart-shaped leaves; the root needs a shovel
    hive: { state: { picked: false }, regrow: 2, r: .55 },     // a hollow old snag with a wild bees' nest in it
    salt: { state: { left: 2 }, regrow: 2, r: .5 },            // a rock above the tide line, crusted white with salt
    shells: { state: { picked: false }, regrow: 1, r: .5 },    // rocks at the water's edge, under the sea but at low tide: mussels or limpets
    nest: { state: { picked: false }, regrow: 1, r: .35 },     // a bird's nest in the dune grass, with an egg in it of a morning
    glowcap: { state: { picked: false }, regrow: 1, r: .25 },  // a little pale mushroom that glows blue, and only shows at night
  };

  // Things you can build. Add new entries here; the recipe book lists them all.
  // kind 'fire' places a fire of that type in front of you; kind 'tool' is kept forever.
  const RECIPES = [
    { id: 'campfire', kind: 'fire', name: 'Campfire', cost: { wood: 4, stone: 3 },
      desc: 'Keeps you warm at night. Stand close to it, and feed it wood to keep it burning.' },
    { id: 'shovel', kind: 'tool', name: 'Shovel', cost: { wood: 3, stone: 2 },
      desc: 'Dig up clay from the soft dirt patches.' },
    { id: 'pickaxe', kind: 'tool', name: 'Stone pickaxe', cost: { wood: 3, stone: 3 },
      desc: 'Mine copper and iron from ore rocks, and break stone twice as fast.' },
    { id: 'hearth', kind: 'fire', name: 'Clay hearth', cost: { wood: 4, stone: 4, clay: 3 },
      desc: 'A bigger fire. Warms a wider circle and burns twice as long.' },
    { id: 'axe', kind: 'tool', name: 'Copper axe', cost: { wood: 2, copper: 3 },
      desc: 'Two wood from every chop.' },
    { id: 'ironpick', kind: 'tool', name: 'Iron pickaxe', cost: { wood: 2, iron: 3 }, needs: 'pickaxe',
      desc: 'Twice the ore from every swing. Needs a stone pickaxe to make.' },
    // the bronze tier (the Stairs, C3): copper and the Stairs' tin
    { id: 'bronze_pick', kind: 'tool', name: 'Bronze pickaxe', cost: { wood: 2, copper: 2, tin: 1 }, flag: 'region-stair',
      desc: 'Copper and tin worked together. Twice the ore from every swing, and it lasts well over twice as long as stone.' },
    { id: 'bronze_axe', kind: 'tool', name: 'Bronze axe', cost: { wood: 2, copper: 2, tin: 1 }, flag: 'region-stair',
      desc: 'Two wood from every chop, like the copper axe, and it lasts longer.' },
    { id: 'bucket_wood', kind: 'bucket', mat: 'wood', name: 'Wooden bucket', cost: { wood: 6 },
      desc: 'Fill it in the sea, set it on a fire, and the water boils clean to drink. Lasts 5 boils; boils in about 75 seconds.' },
    { id: 'bucket_iron', kind: 'bucket', mat: 'iron', name: 'Iron bucket', cost: { wood: 2, iron: 4 },
      desc: 'Like the wooden one, but lasts 20 boils and heats faster (about 45 seconds).' },
    { id: 'oil', kind: 'item', name: 'Lamp oil', cost: { seeds: 3 }, gives: { oil: 1 },
      desc: 'Pressed from seeds. An offering for the old stone lanterns: one lights a lantern for about two days.' },
    { id: 'rope', kind: 'item', name: 'Coir rope', cost: { coconut: 1 }, gives: { rope: 2 }, flag: 'settlement',
      desc: 'The husk of a coconut, picked apart and twisted into two lengths of rough rope. The village needs it for building.' },
    { id: 'torch', kind: 'item', name: 'Torch', cost: { wood: 2, seeds: 1 }, gives: { torch: 1 }, flag: 'caves',
      desc: 'A stick wrapped in seed-oil rags. Hold it for light underground, where it burns for about five minutes.' },
    // weapons (P6, flag combat): made in your hands, held to fight (stats in RULES.COMBAT.WEAPONS)
    { id: 'sword_wood', kind: 'item', name: 'Wooden sword', cost: { wood: 4 }, gives: { sword_wood: 1 }, flag: 'combat',
      desc: 'A practice blade. Three quick strikes in a row: the third knocks them back.' },
    { id: 'spear', kind: 'item', name: 'Spear', cost: { wood: 3, stone: 2 }, gives: { spear: 1 }, flag: 'combat',
      desc: 'A stone point on a long shaft. Reaches further than anything else, in a narrow line.' },
    { id: 'club', kind: 'item', name: 'Club', cost: { wood: 6, stone: 1 }, gives: { club: 1 }, flag: 'combat',
      desc: 'Slow and heavy. Whatever it hits is thrown back.' },
    { id: 'sword_bronze', kind: 'item', name: 'Bronze sword', cost: { wood: 1, copper: 3, tin: 1 }, gives: { sword_bronze: 1 }, flag: 'combat',
      desc: 'Copper and tin from the Stairs, worked together. Harder and keener than wood.' },
    { id: 'sword_iron', kind: 'item', name: 'Iron sword', cost: { wood: 1, iron: 4 }, gives: { sword_iron: 1 }, flag: 'combat',
      desc: 'Heavy, sharp and long-lasting.' },
    { id: 'sling', kind: 'item', name: 'Sling', cost: { wood: 1, flax: 2 }, gives: { sling: 1 }, flag: 'combat',
      desc: 'A flax cord and pouch. Throws a stone from your bag at whatever you aim at, far off.' },
    // the Weeping Wood (C4)
    { id: 'bow', kind: 'item', name: 'Bow', cost: { hardwood: 2, vine_rope: 1 }, gives: { bow: 1 }, flag: 'region-wood',
      desc: 'Hardwood from the giants, strung with vine rope. Shoots an arrow from your bag at whatever you aim at, further than a sling.' },
    { id: 'arrow', kind: 'item', name: 'Arrows', cost: { hardwood: 1, resin: 1 }, gives: { arrow: 6 }, flag: 'region-wood',
      desc: 'Six straight shafts, their heads set in resin.' },
    { id: 'resin_torch', kind: 'item', name: 'Resin torches', cost: { wood: 1, resin: 1 }, gives: { torch: 3 }, flag: 'region-wood',
      desc: 'Sticks dipped in resin: three torches for one, and they burn just as long.' },
    // the Teeth (C6)
    { id: 'fur_cloak', kind: 'item', name: 'Fur cloak', cost: { hare_fur: 6, pine_resin: 1 }, gives: { fur_cloak: 1 }, flag: 'region-teeth',
      desc: 'Shed hare fur, felted and stuck to a lining with pine resin. Carry it and the cold takes your warmth half as fast.' },
    { id: 'sword_silver', kind: 'item', name: 'Silver sword', cost: { wood: 1, silver: 4, crystal: 1 }, gives: { sword_silver: 1 }, flag: 'region-teeth',
      desc: 'Silver from the Teeth with a crystal set in the hilt. It cuts the Stilled of every land twice as deep.' },
    { id: 'pine_torch', kind: 'item', name: 'Pine torches', cost: { wood: 1, pine_resin: 1 }, gives: { torch: 3 }, flag: 'region-teeth',
      desc: 'Sticks dipped in pine resin: three torches for one. Up in the snow, fire is everything.' },
    { id: 'crystal_lamp', kind: 'item', name: 'Crystal lamp', cost: { crystal: 3, silver: 2, pine_resin: 1 }, gives: { crystal_lamp: 1 }, flag: 'region-teeth',
      desc: 'Crystal in a silver cage, sealed with resin. Held up, it glows cold and blue: it never burns out and pushes the fog back further than a torch, but it warms nobody.' },
    // rafts and zip lines (P10)
    { id: 'raft', kind: 'item', name: 'Raft', cost: { wood: 10 }, gives: { raft: 1 }, flag: 'rafts',
      desc: 'Logs lashed side by side. Hold it, face the water and press E to set it afloat; E beside it to climb aboard (two of you fit).' },
    { id: 'zipline', kind: 'item', name: 'Zip line kit', cost: { wood: 4, copper: 2 }, gives: { zipline: 1 }, flag: 'rafts',
      desc: 'Two posts, a long twisted line and a copper pulley. Hold it and press E up high, then again lower down, to string a line anyone can ride.' },
    // fishing (P7)
    { id: 'rod', kind: 'item', name: 'Fishing rod', cost: { wood: 3, copper: 1 }, gives: { rod: 1 }, flag: 'fishing',
      desc: 'A springy pole, a line of twisted bark and a copper hook. Hold it, face the water and hold E to cast.' },
    { id: 'bait', kind: 'item', name: 'Bait', cost: { berries: 1, seeds: 1 }, gives: { bait: 3 }, flag: 'fishing',
      desc: 'Mashed berries and seeds. Carry some and fish bite sooner; each bite takes one.' },
    // foraging (flag forage): food made from what you pick (mushrooms roast at a fire: hold them and press E)
    { id: 'forager_stew', kind: 'item', name: 'Forager’s stew', cost: { roast_mushroom: 2, seaweed: 1, mint: 1 }, gives: { forager_stew: 1 }, flag: 'forage',
      desc: 'Roast mushrooms, seaweed and a sprig of mint. The most filling thing on the island: it warms you through and settles the nerves.' },
    { id: 'seaweed_wrap', kind: 'item', name: 'Seaweed wrap', cost: { seaweed: 2, cooked_fish: 1 }, gives: { seaweed_wrap: 1 }, flag: 'forage',
      desc: 'Cooked fish rolled up in seaweed. Far more filling than the fish alone.' },
    { id: 'mint_coconut', kind: 'item', name: 'Minted coconut', cost: { coconut: 1, mint: 2 }, gives: { mint_coconut: 1 }, flag: 'forage',
      desc: 'Coconut water with crushed mint in it. Cool, and it quietens a frightened mind.' },
    { id: 'seed_cake', kind: 'item', name: 'Berry seed cake', cost: { berries: 2, seeds: 2 }, gives: { seed_cake: 1 }, flag: 'forage',
      desc: 'Berries pressed into a cake of seeds. Keeps you going for a good while.' },
    // Rivet the Tinkerer's (S4, flag settlement): made standing by Rivet (at: 'rivet'), from tide scrap
    { id: 'rivet_rod', kind: 'item', name: 'Rivet’s rod', cost: { wood: 2, scrap: 2 }, gives: { rod: 1 }, flag: 'settlement', at: 'rivet',
      desc: 'A fishing rod with a bent-nail hook and a wire guide, knocked together by Rivet. No copper needed.' },
    { id: 'rivet_bucket', kind: 'bucket', mat: 'iron', name: 'Rivet’s iron bucket', cost: { wood: 1, scrap: 3 }, flag: 'settlement', at: 'rivet',
      desc: 'Rivet beats three bits of scrap flat and rivets them round a wooden base. As good as any iron bucket.' },
    { id: 'rivet_shovel', kind: 'item', name: 'Rivet’s shovel', cost: { wood: 2, scrap: 1 }, gives: { shovel: 1 }, flag: 'settlement', at: 'rivet',
      desc: 'A shovel with a blade cut from an old tin plate. Lighter than the stone one.' },
    { id: 'rivet_pots', kind: 'item', name: 'Rivet’s crab pots', cost: { wood: 2, scrap: 2 }, gives: { crab_pot: 2 }, flag: 'settlement', at: 'rivet',
      desc: 'Two crab pots wired together from scrap. Set them in the shallows and come back after sunrise.' },
    // music (S9, flag settlement): instruments. Reed lost his lute in the wreck: Rivet can make another
    { id: 'lute', kind: 'item', name: 'Lute', cost: { coconut: 1, rope: 2, wood: 2, scrap: 1 }, gives: { lute: 1 }, flag: 'settlement', at: 'rivet',
      desc: 'A coconut-shell lute with coir strings and scrap pegs, made by Rivet. Reed the Musician lost his in the wreck: give it to him. Or keep it, hold it and click to play.' },
    { id: 'seed_shaker', kind: 'item', name: 'Seed shaker', cost: { coconut: 1, seeds: 3 }, gives: { seed_shaker: 1 }, flag: 'settlement',
      desc: 'A hollow coconut with seeds rattling inside. Hold it and click to shake it along with the music.' },
    { id: 'log_drum', kind: 'item', name: 'Log drum', cost: { wood: 4, rope: 1 }, gives: { log_drum: 1 }, flag: 'settlement',
      desc: 'A hollowed log with a slit along the top. Hold it and click to drum, right-click for a higher note.' },
    { id: 'mush_bait', kind: 'item', name: 'Mushroom bait', cost: { mushroom: 1 }, gives: { bait: 2 }, flag: 'forage',
      desc: 'A raw mushroom, chopped small. Two baits; fish like it as much as the berry kind.' },
    // the second lot (flag forage). water: a drink from a bucket of clean water you carry goes in;
    // at 'cookhouse': made at the village's Cooking Shelter (by a lit fire while there's no village)
    { id: 'crab_pot', kind: 'item', name: 'Crab pot', cost: { wood: 5, stone: 1 }, gives: { crab_pot: 1 }, flag: 'forage',
      desc: 'A cage of split sticks with a stone to sink it. Hold it and press E facing shallow sea to set it; after the next sunrise there are crabs or shrimp in it.' },
    { id: 'fish_taro', kind: 'item', name: 'Fish and taro', cost: { cooked_fish: 1, roast_taro: 1 }, gives: { fish_taro: 1 }, flag: 'forage',
      desc: 'Cooked fish with a roast taro root. Plain, hot and filling.' },
    { id: 'salted_fish', kind: 'item', name: 'Salted fish', cost: { cooked_fish: 1, salt: 1 }, gives: { salted_fish: 1 }, flag: 'forage',
      desc: 'Cooked fish rubbed with sea salt. It stays with you: for five minutes you get hungry half as fast.' },
    { id: 'garlic_fish', kind: 'item', name: 'Garlic grilled fish', cost: { cooked_fish: 1, garlic: 1, salt: 1 }, gives: { garlic_fish: 1 }, flag: 'forage',
      desc: 'Fish grilled with wild garlic and salt. Very filling, and you get hungry half as fast for four minutes.' },
    { id: 'shell_skewer', kind: 'item', name: 'Shellfish skewer', cost: { steamed_shellfish: 2, wood: 1 }, gives: { shell_skewer: 1 }, flag: 'forage',
      desc: 'Steamed mussels and limpets threaded on a stick.' },
    { id: 'honey_cake', kind: 'item', name: 'Honey cake', cost: { berries: 2, seeds: 2, honey: 1 }, gives: { honey_cake: 1 }, flag: 'forage',
      desc: 'A sticky cake of berries, seeds and wild honey. Fills your energy, and for three minutes running costs you no food.' },
    { id: 'taro_chips', kind: 'item', name: 'Taro chips', cost: { roast_taro: 1, salt: 1, coconut: 1 }, gives: { taro_chips: 3 }, flag: 'forage',
      desc: 'Roast taro sliced thin, crisped in coconut and salted. Three handfuls.' },
    { id: 'honey_tea', kind: 'item', name: 'Honey mint tea', cost: { mint: 1, honey: 1 }, water: 1, gives: { honey_tea: 1 }, flag: 'forage',
      desc: 'Mint and honey in hot clean water (one drink from your bucket). Calms you, and for four minutes dread rises half as fast.' },
    { id: 'breakfast', kind: 'item', name: 'Fisherman’s breakfast', cost: { baked_egg: 1, cooked_fish: 1, roast_taro: 1 }, gives: { breakfast: 1 }, flag: 'forage',
      desc: 'An egg, a fish and a taro root. Fills your energy, and for four minutes running costs you no food.' },
    { id: 'glow_broth', kind: 'item', name: 'Glowcap broth', cost: { glowcap: 2, steamed_shellfish: 1 }, water: 1, gives: { glow_broth: 1 }, flag: 'forage',
      desc: 'Glowcaps simmered with shellfish in clean water (one drink from your bucket). For four minutes you see further in the dark and the fog.' },
    { id: 'seafood_stew', kind: 'item', name: 'Seafood stew', cost: { grilled_crab: 1, steamed_shellfish: 1, seaweed: 1, garlic: 1 }, water: 1, at: 'cookhouse', gives: { seafood_stew: 1 }, flag: 'forage',
      desc: 'Crab, shellfish, seaweed and garlic in a pot of clean water. The best meal on the island: it fills you, warms you through, and keeps the cold off for six minutes. Made at the Cooking Shelter.' },
    { id: 'sushi_roll', kind: 'item', name: 'Sushi roll', cost: { silverfin: 1, seaweed: 1, roast_taro: 1 }, at: 'cookhouse', gives: { sushi_roll: 1 }, flag: 'forage',
      desc: 'Raw silverfin and mashed taro rolled in seaweed. Very filling, and you get hungry half as fast for five minutes. Made at the Cooking Shelter.' },
    { id: 'ink_rice', kind: 'item', name: 'Squid with ink rice', cost: { grilled_squid: 1, squid_ink: 1, roast_taro: 1 }, at: 'cookhouse', gives: { ink_rice: 1 }, flag: 'forage',
      desc: 'Grilled squid on taro "rice" stained black with its ink. Fills your energy, and running costs no food for five minutes. Made at the Cooking Shelter.' },
    { id: 'puffer_sashimi', kind: 'item', name: 'Pufferfish sashimi', cost: { cooked_puffer: 1, salt: 1 }, at: 'cookhouse', gives: { puffer_sashimi: 1 }, flag: 'forage',
      desc: 'Pufferfish cut thin by someone who knows how. A brave dish: it takes a lot of dread away, and for six minutes dread rises half as fast. Made at the Cooking Shelter.' },
    // from what the night folk leave (flag nightfolk)
    { id: 'ward_charm', kind: 'item', name: 'Ward charm', cost: { shuck_fang: 2, heartwood: 1, rope: 1 }, gives: { ward_charm: 1 }, flag: 'nightfolk',
      desc: 'Two of the black hound’s fangs and a knot of heartwood on a cord. Carry it, and the night folk only notice you from half as far.' },
    { id: 'silver_tonic', kind: 'item', name: 'Silver tonic', cost: { grave_silver: 1, mint: 1, honey: 1 }, gives: { silver_tonic: 2 }, flag: 'nightfolk',
      desc: 'A sliver of grave silver left to stand in mint and honey. It takes the fear right out of you, and keeps it out for ten minutes.' },
    { id: 'brave_broth', kind: 'item', name: 'Brave broth', cost: { heartwood: 1, roast_mushroom: 2, garlic: 1 }, gives: { brave_broth: 1 }, flag: 'nightfolk',
      desc: 'Heartwood shavings simmered with mushrooms and wild garlic. Hot, filling, and the cold can’t get at you for a long while.' },
    // from under the sea (flag seafloor)
    { id: 'diver_draught', kind: 'item', name: 'Diver’s draught', cost: { deep_scale: 1, seaweed: 2, mint: 1 }, gives: { diver_draught: 2 }, flag: 'seafloor',
      desc: 'A scale from something that lives in the deep, steeped with seaweed and mint. For five minutes your breath lasts two and a half times as long under water.' },
    { id: 'jelly_oil', kind: 'item', name: 'Jelly oil', cost: { jelly: 2 }, gives: { oil: 1 }, flag: 'seafloor',
      desc: 'Moon jelly rendered down. It burns in a lantern with a pale blue flame.' },
    // from what the island's creatures give (flag wildlife)
    { id: 'glow_tonic', kind: 'item', name: 'Glow tonic', cost: { glow_dust: 2, mint: 1 }, gives: { glow_tonic: 1 }, flag: 'wildlife',
      desc: 'Glow dust stirred into crushed mint. Drink it and the dark and the fog are thinner for a good while.' },
    { id: 'scale_tea', kind: 'item', name: 'Wing-scale tea', cost: { wing_scales: 2, mint: 1 }, gives: { scale_tea: 1 }, flag: 'wildlife',
      desc: 'The dust off a butterfly’s wings, steeped. It shimmers in the cup and settles a frightened mind.' },
    { id: 'beetle_brittle', kind: 'item', name: 'Beetle brittle', cost: { chitin: 2, honey: 1 }, gives: { beetle_brittle: 1 }, flag: 'wildlife',
      desc: 'Beetle shell cracked small and set in honey. Crunchy, and you could run all morning on it.' },
    { id: 'sting_draught', kind: 'item', name: 'Sting draught', cost: { venom: 1, honey: 1 }, gives: { sting_draught: 1 }, flag: 'wildlife',
      desc: 'A drop of wasp venom in honey. Your heart pounds and your legs won’t tire for a long time.' },
    { id: 'glass_elixir', kind: 'item', name: 'Glass elixir', cost: { glass_shell: 1, glow_dust: 2, honey: 1 }, gives: { glass_elixir: 1 }, flag: 'wildlife',
      desc: 'A glass snail’s shell ground fine with glow dust and honey. Warm, calming, and for a long while you see through the fog as if it weren’t there.' },
    { id: 'feather_lure', kind: 'item', name: 'Feather lures', cost: { feather: 1, chitin: 1 }, gives: { bait: 6 }, flag: 'wildlife',
      desc: 'A feather tied round a scrap of beetle shell. Six of them: fish take them as readily as bait.' },
    { id: 'silk_rope', kind: 'item', name: 'Silk rope', cost: { silk: 3 }, gives: { rope: 1 }, flag: 'wildlife',
      desc: 'Moth and spider silk twisted together. As good as coir rope for anything the village builds.' },
    { id: 'glow_oil', kind: 'item', name: 'Glow oil', cost: { glow_dust: 3, seeds: 1 }, gives: { oil: 1 }, flag: 'wildlife',
      desc: 'Glow dust pressed with seeds makes a lamp oil that burns as well as any.' },
  ];
  // Blocks (flag building, B1): every material as a block, a slab and stairs, stacking to 64.
  // A block from its raw stuff; two slabs from a block; four stairs from three blocks.
  const BLOCK_RAW = { planks: [{ wood: 1 }, 4], log: [{ wood: 2 }, 2], stone: [{ stone: 2 }, 1], thatch: [{ wood: 1, seaweed: 2 }, 4], brick: [{ clay: 1, stone: 1 }, 2], earth: [{ clay: 1 }, 2] };
  for (const [m, b] of Object.entries(RULES.BLOCKS.MATS)) {
    ITEMS[`${m}_block`] = `${b.name} block`; ITEMS[`${m}_slab`] = `${b.name} slab`; ITEMS[`${m}_stairs`] = `${b.name} stairs`;
    for (const sh of ['block', 'slab', 'stairs']) ITEM_INFO[`${m}_${sh}`] = { stack: RULES.BLOCKS.STACK, block: true };
    const [cost, n] = BLOCK_RAW[m];
    RECIPES.push(
      { id: `${m}_block`, kind: 'item', name: `${b.name} block`, cost, gives: { [`${m}_block`]: n }, flag: 'building',
        desc: `A 1 m ${b.name.toLowerCase()} block to build with. Hold it: a ghost shows where it goes; right click puts it there, left click breaks one.` },
      { id: `${m}_slab`, kind: 'item', name: `${b.name} slab`, cost: { [`${m}_block`]: 1 }, gives: { [`${m}_slab`]: 2 }, flag: 'building',
        desc: 'Half a block high: a step you walk up without jumping. Aim at the top half of a face to put it up top.' },
      { id: `${m}_stairs`, kind: 'item', name: `${b.name} stairs`, cost: { [`${m}_block`]: 3 }, gives: { [`${m}_stairs`]: 4 }, flag: 'building',
        desc: 'Steps that climb away from you (N turns them). Good for roofs too.' });
  }
  // Seeds (flag farming, G2): made from the crop itself in the recipe book.
  const SEEDS = {
    berry_pip: ['Berry pips', { berries: 2 }, 2, 'Pips from ripe berries. Plant one in a dug plot or a planter: a bush that fruits again and again.'],
    mint_cutting: ['Mint cuttings', { mint: 1 }, 2, 'A sprig of mint to root in soil.'],
    garlic_clove: ['Garlic cloves', { garlic: 1 }, 2, 'Each clove grows a new head of garlic.'],
    taro_top: ['Taro top', { taro: 1 }, 1, 'The top of a taro root: plant it and a new one grows.'],
    flax_seed: ['Flax seed', { flax: 1 }, 2, 'Seed for blue-flowered flax.'],
    spores: ['Mushroom spores', { mushroom: 1 }, 2, 'Mushrooms only grow in the shade: under a roof.'],
    sapling: ['Sapling', { wood: 1, seeds: 2 }, 1, 'A young tree to plant. It takes a while, then gives wood.'],
  };
  for (const [id, [name, cost, n, desc]] of Object.entries(SEEDS)) {
    ITEMS[id] = name;
    RECIPES.push({ id, kind: 'item', name, cost, gives: { [id]: n }, flag: 'farming', desc });
  }
  const SPECIAL_DESC = {
    door: 'Two blocks high. E opens and shuts it, for anyone. Put it in a gap in a wall.',
    window: 'A frame you can see through, as big as a block. Still solid: nobody climbs in.',
    fence: 'Too high to jump. Fences join up with each other and with walls.',
    ladder: 'Put it against a wall and walk into it to climb; walk back to climb down.',
    bed: 'Sleep in it (E): it counts for the night passing, and it’s where you wake after a knockdown. A night in a bed under a roof leaves you calmer.',
    chest: 'Holds 20 stacks of things, for anyone. E opens it.',
    table: 'A table. Put a lamp or a flower pot on it.',
    stool: 'Somewhere to sit (stand on it and press V).',
    shelf: 'A shelf for a wall.',
    flower_pot: 'A pot of island flowers.',
    rug: 'A soft woven rug for the floor (paint it with a dye).',
    lamp: 'A small oil lamp that glows warm at night.',
    planter: 'A box of soil: plant seeds in it anywhere a block goes, on a floor or a slope.',
  };
  for (const [id, sp] of Object.entries(RULES.BLOCKS.SPECIAL)) {
    ITEMS[id] = sp.name; ITEM_INFO[id] = { stack: RULES.BLOCKS.STACK, block: true };
    RECIPES.push({ id, kind: 'item', name: sp.name, cost: sp.cost, gives: { [id]: sp.n }, flag: 'building', desc: SPECIAL_DESC[id] });
  }

  // Cloak patches: stitched from things you have found. Each helps, and costs.
  const PATCHES = [
    { key: 'moon_wing', name: 'Moon moth wing', needs: 'moon_moth', perk: 'You see further in the fog.', cost: 'Dread rises faster.' },
    { key: 'violet_charm', name: 'Violet glass charm', needs: 'glass_violet', perk: 'Lamp oil you offer burns half again as long.', cost: 'The dark frightens you more.' },
    { key: 'firefly_jar', name: 'Firefly jar', needs: 'firefly', perk: 'A small light of your own that pushes the fog back.', cost: 'The Stilled notice you from further away.' },
    { key: 'silverfin_scale', name: 'Silverfin scale', needs: 'silverfin', perk: 'Fires warm you from further away.', cost: 'The Stilled notice you more easily.' },
    { key: 'conch_charm', name: 'Conch charm', needs: 'conch', perk: 'Friends calm you twice as much.', cost: 'You get hungry faster.' },
    { key: 'stone_patch', name: 'Keeper’s stone', needs: 'keeper_chip', perk: 'A standing stone or old wall shelters you from the Leaning from twice as far.', cost: 'The Leaning steer harder towards you.' },   // (C3)
    { key: 'silk_patch', name: 'Mother’s silk', needs: 'mother_silk', perk: 'You climb half again as fast.', cost: 'The Hung can reach you from further off.' },   // (C4)
    { key: 'fleece_patch', name: 'Ram’s fleece', needs: 'ram_fleece', perk: 'The cold takes your warmth half as fast.', cost: 'The Frozen notice you from further off.' },   // (C6)
    { key: 'tide_shell', name: 'Tidewife shell', needs: 'tidewife_shell', perk: 'You wade as fast as you walk.', cost: 'The Stilled notice you more easily.' },   // (C1: kept by those who beat her)
  ];
  const MOON_NAMES = ['Drowning Moon', 'thin crescent', 'half moon', 'swelling moon', 'full moon', 'waning moon', 'half moon', 'old crescent'];
  // day 1 is a full moon (a gentle first night); the first Drowning Moon is day 5
  const moonPhase = day => ((day + 3) % RULES.MOON_CYCLE + RULES.MOON_CYCLE) % RULES.MOON_CYCLE;

  // Fire types: warmth radius, how fast they burn (1 = one fuel per second), fuel.
  const FIRES = {
    // burn is fuel per real second (scaled to the 20-minute day: a fresh campfire lasts most of a night)
    // back: what you get back when you take it apart (flag firetake: hold E on a fire you built, or
    // on anyone's once it's burnt out); crumble: seconds a campfire stays cold before it falls apart
    // by itself (so old ones don't litter the island; a hearth stays: it's somebody's place to wake)
    campfire: { warm: 5.5, burn: 0.2, start: 110, add: 55, max: 200, back: { stone: 3 }, crumble: 600 },
    hearth: { warm: 8, burn: 0.1, start: 160, add: 70, max: 300, back: { stone: 4, clay: 2 } },
  };

  const isNight = t => t < 0.22 || t >= 0.8;
  // Clock speed (day-fraction per real second): night covers .42 of the dial in
  // NIGHT_LEN seconds, daylight .58 in DAYLIGHT_LEN.
  const tRate = t => isNight(t - Math.floor(t)) ? .42 / RULES.NIGHT_LEN : .58 / RULES.DAYLIGHT_LEN;
  const nextEdge = f => f < .22 ? .22 : f < .8 ? .8 : 1;
  // Move the clock t (days, unbounded) forward by sec real seconds.
  function advanceT(t, sec) {
    const whole = Math.floor(sec / RULES.DAY_LEN);   // full days first
    t += whole; sec -= whole * RULES.DAY_LEN;
    while (sec > 0) {
      const f = t - Math.floor(t), r = tRate(t), d = nextEdge(f) - f, need = d / r;
      if (sec < need) return t + sec * r;
      t += d + 1e-9; sec -= need;
    }
    return t;
  }
  // Real seconds until the clock next reaches target (0-1) from t.
  function secondsUntil(t, target) {
    let f = t - Math.floor(t), sec = 0, left = ((target - f) % 1 + 1) % 1;
    while (left > 1e-9) {
      const edge = nextEdge(f), d = Math.min(edge - f, left), r = tRate(f);
      sec += d / r; left -= d; f = edge >= 1 && d === edge - f ? 0 : f + d;
    }
    return sec;
  }
  // 0 by day, 1 at night, easing in through dusk and out through dawn.
  function nightFactor(t) {
    if (t >= .74 && t < .82) return smoothstep(.74, .82, t);
    if (t >= .82 || t < .2) return 1;
    if (t < .28) return 1 - smoothstep(.2, .28, t);
    return 0;
  }
  function smoothstep(a, b, x) { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }
  function phaseName(t) {
    if (isNight(t)) return 'night';
    if (t < 0.3) return 'dawn'; if (t < 0.45) return 'morning'; if (t < 0.62) return 'midday';
    if (t < 0.72) return 'afternoon'; return 'dusk';
  }

  // ================= Noise & island shape =================
  function hash2(x, z) { const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); }
  function vnoise(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, z) { let s = 0, a = .5, f = 1; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, z * f); f *= 2; a *= .5; } return s; }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

  // ================= The island =================
  // A big island: a mountain in the north, several hills, forests and meadows in
  // the lowlands, highlands with pines, and a few springs in sheltered basins.
  // East is +x, north is -z.
  const ISL = 170;
  const HILLS = [
    { x: 30, z: -62, h: 24, r: 34 },    // the big hill
    { x: -72, z: -24, h: 11, r: 24 },
    { x: 84, z: 26, h: 9, r: 22 },
    { x: -34, z: 74, h: 7, r: 20 },
    { x: 8, z: -122, h: 12, r: 22 },
    { x: -112, z: 52, h: 8, r: 18 },
    { x: 118, z: -58, h: 10, r: 20 },
  ];
  // The main spring is south of the big hill ("past the rocks, south of the big hill").
  const SPRINGS = [{ x: 24, z: -14 }, { x: -60, z: 22 }, { x: 70, z: -100 }, { x: -20, z: 120 }];
  const SPRING = SPRINGS[0];
  const nearestSpring = (x, z) => SPRINGS.reduce((b, s) => Math.hypot(x - s.x, z - s.z) < Math.hypot(x - b.x, z - b.z) ? s : b);

  // The Landing's ground: today's island, exactly as it has always been.
  // The ground the village's Cooking Shelter stands on (flag settlement) is levelled: inside its
  // footprint flat, easing back into the slope over PAD_EASE m round it. Set once the site is known.
  let shelterPad = null;
  const PAD_EASE = 3;
  // The levelled ground the server scattered things on from 8 to 9 October 2026 (opts.levelled in
  // generateObjects and generateLanterns, for migrations 0014 and 0015): the Cooking Shelter's as it
  // was then, its numbers kept here so the shelter's own levelled ground can change without moving it.
  const SHELTER_PAD_1008 = { x: 101.635, z: -75.9325, ax: 6.123233995736766e-17, az: -1, bx: 1, bz: 6.123233995736766e-17, hw: 5.1975, hd: 2.835, level: 1.183 };
  const levelledAt = (x, z) => landingHeightAt(x, z, SHELTER_PAD_1008);
  function landingHeightAt(x, z, P = shelterPad) {
    const h = rawLandingHeightAt(x, z);
    if (!P || !(activeFeatures || RULES.FEATURES).settlement) return h;
    const dx = x - P.x, dz = z - P.z, a = Math.abs(dx * P.ax + dz * P.az) - P.hw, b = Math.abs(dx * P.bx + dz * P.bz) - P.hd;
    const out = Math.hypot(Math.max(0, a), Math.max(0, b));   // how far outside the footprint
    if (out >= PAD_EASE) return h;
    const w = out <= 0 ? 1 : 1 - smooth(0, 1, out / PAD_EASE);
    return h + (P.level - h) * w;
  }
  function rawLandingHeightAt(x, z) {
    // coves and headlands: big slow wobble plus a medium one, and a few carved bays
    const ang = Math.atan2(z, x);
    const warp = (fbm(x * .008 + 10, z * .008) - .47) * 110 + (fbm(x * .028 + 3, z * .028) - .47) * 30
      + Math.max(0, Math.sin(ang * 3 + 1.2)) ** 6 * 38 + Math.max(0, Math.sin(ang * 5 - .4)) ** 10 * 26;
    const d = Math.hypot(x, z) + warp;
    const island = 1 - d / ISL;
    let h;
    if (island > 0) {
      const inland = smooth(0, .2, island);                         // steep beaches, then rolling land
      h = .35 + island * 5 * inland + island * 2 + (fbm(x * .03, z * .03) - .35) * 5 * inland + (fbm(x * .1, z * .1) - .5) * 1.2 * inland;
      for (const hl of HILLS) h += hl.h * Math.exp(-((x - hl.x) ** 2 + (z - hl.z) ** 2) / (hl.r * hl.r)) * inland;
    } else h = .35 + island * 16;
    for (const s of SPRINGS) {                                        // sheltered basins with a pool
      const sd = Math.hypot(x - s.x, z - s.z);
      const k = smooth(9, 4.5, sd); h = h * (1 - k) + 2.2 * k;
      const k2 = smooth(2.6, 1.2, sd); h = h * (1 - k2) + 1.65 * k2;
    }
    return Math.max(h, -6);
  }

  // ================= The wider world (task W4, flag `bigworld`) =================
  // The Landing stays at the origin, untouched. The rest of the 5 km world lies north of it
  // (x east, z south, metres): the Stairs straight north across a sandy neck, the Weeping
  // Wood to the north-east, the Mire to the north-west, the Hollow's crater further north,
  // the Teeth beyond it, and the Ashen Shore's volcano on the north-west coast.
  const WORLD = [
    { id: 'stair', x: 0, z: -1250, r: 760 },
    { id: 'wood', x: 1400, z: -1350, r: 850 },
    { id: 'mire', x: -1350, z: -1150, r: 850 },
    { id: 'hollow', x: 200, z: -2350, r: 330 },
    { id: 'teeth', x: 350, z: -3150, r: 1000 },
    { id: 'ash', x: -1300, z: -2750, r: 700 },
  ];
  const LANDING_R = 300;                  // inside this, only the Landing's own ground (and the neck)
  const NECK = [[0, -150], [0, -640]];    // the sandy neck from the Landing's north shore to the Stairs
  const RIVERS = [
    [[950, -2350], [1300, -1850], [1250, -1300], [1600, -900], [2150, -650]],   // through the Weeping Wood to the east coast
    [[-900, -1850], [-1200, -1300], [-1500, -900], [-1950, -600]],               // through the Mire
  ];
  function segDist(x, z, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
  }
  function polyDist(x, z, pts) { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i - 1], pts[i])); return d; }
  // How high each region's land stands (metres above the shore), before coasts and rivers.
  function regionProfile(id, x, z, dd, n, ridge) {
    switch (id) {
      case 'stair': {   // terraces climbing north, from the shore up to about 220 m
        const H = 12 + 208 * clamp((-z - 380) / 1350, 0, 1) + (n - .5) * 24, step = 9, q = H / step, f = q - Math.floor(q);
        return (Math.floor(q) + smooth(.7, 1, f)) * step;
      }
      case 'wood': return 35 + (n - .5) * 70 + ridge * 25;
      case 'mire': return 1.4 + (n - .5) * 3 - 2.8 * smooth(.56, .64, fbm(x * .018 + 9, z * .018 - 4));   // flat and wet, with pools
      case 'hollow': return dd < .75 ? 90 + 150 * smooth(.35, .75, dd) : 240 - 200 * smooth(.75, 1.2, dd);   // a crater
      case 'teeth': return 180 + 420 * ridge ** 1.6 * (1 - smooth(.55, 1, dd)) + (n - .5) * 60;   // peaks to about 600 m
      case 'ash': return 12 + 85 * Math.exp(-((dd / .45) ** 2)) - (dd < .08 ? 30 * (1 - dd / .08) : 0) + (n - .5) * 10;   // an old volcano
    }
    return 0;
  }
  // The sandy neck: 0.4 m where it leaves the Landing, rising to about 4 m at the Stairs.
  function neckHeight(x, z) {
    const nd = segDist(x, z, NECK[0], NECK[1]) + (fbm(x * .03, z * .03) - .5) * 20, k = 1 - nd / 38;
    if (k <= 0) return -6;
    return .35 + (.07 + 3.6 * clamp((-z - 150) / 490, 0, 1)) * smooth(0, .4, k);
  }
  // The land bridge (flag landbridge): the sea north of the Landing filled with land, so the
  // Landing reads as the tip of the mainland, not an island on a string. About 240 m wide where
  // it leaves the Landing's north shore, widening to some 600 m where it meets the Stairs; ragged
  // beaches down both sides, meadow in the middle rising a few metres towards the Stairs. The
  // Landing's west and east shores and its south beach stay coast (it only begins north of z -90).
  function bridgeHeight(x, z) {
    if (z > -90) return -6;
    if (z < -820) return -6;   // (it ends where it meets the Stairs' shore: north of that it's the mainland's own ground)
    const t = clamp((-z - 120) / 580, 0, 1), start = smooth(-90, -150, z) * smooth(-820, -700, z);
    const axis = (fbm(z * .004 + 5, 1.7) - .5) * 70;
    const hw = (120 + 180 * t + (fbm(x * .012 + 3, z * .012) - .5) * 70) * start;
    const k = 1 - Math.abs(x - axis) / Math.max(1, hw);
    if (k <= 0) return -6;
    // (gentle near the Landing, a little rolling further north: 0.4 m of bumps there, 2 m by the Stairs)
    return .3 + smooth(0, .22, k) * (1 + 7 * t + (fbm(x * .008 - 4, z * .008 + 2) - .5) * (.8 + 3.2 * t) * smooth(.2, .6, k));
  }
  const bridgeOn = () => !!(activeFeatures || RULES.FEATURES).landbridge;
  const bridgeAt = (x, z) => (bridgeOn() ? bridgeHeight(x, z) : -6);
  // Region shapes are measured in warped space, so coasts and borders wander instead of
  // being circles and straight lines.
  const warpX = (x, z) => x + (fbm(x * .0011 + 3, z * .0011) - .5) * 800 + (fbm(x * .006 + 9, z * .006) - .5) * 140;
  const warpZ = (x, z) => z + (fbm(x * .0011, z * .0011 + 8) - .5) * 800 + (fbm(x * .006, z * .006 - 5) - .5) * 140;
  function mainlandHeightAt(x, z) {
    const n = fbm(x * .0035 + 40, z * .0035 - 20), ridge = 1 - Math.abs(2 * fbm(x * .006 - 11, z * .006 + 5) - 1);
    const wx = warpX(x, z), wz = warpZ(x, z);
    let wsum = 0, hsum = 0, mask = -1;
    for (const R of WORLD) {
      const dd = Math.hypot(wx - R.x, wz - R.z) / R.r;
      mask = Math.max(mask, 1 - dd / 1.3);
      const w = Math.max(0, 1 - dd / 1.6) ** 3;
      if (w > 0) { wsum += w; hsum += w * regionProfile(R.id, x, z, dd, n, ridge); }
    }
    mask += (fbm(x * .004 + 7, z * .004 + 3) - .47) * .3;   // a ragged coast
    let h = mask > 0 && wsum > 0 ? .35 + (hsum / wsum) * smooth(0, .14, mask) : .35 + mask * 60;
    h = Math.max(h, neckHeight(x, z), bridgeAt(x, z));
    for (const r of RIVERS) {   // river valleys: a 10 m bed just below the water, walls rising out
      const rd = polyDist(x, z, r) + (fbm(x * .02 + 1, z * .02) - .5) * 14;
      if (rd < 500) h = Math.min(h, -.4 + Math.max(0, rd - 10) * .13);
    }
    return Math.max(h, -6);
  }
  const bigOn = () => !!(activeFeatures || RULES.FEATURES).bigworld;
  // The ground height anywhere. With the big world off it's just the Landing.
  // The sea floor (flag seafloor). The open sea was one flat floor 6 m down. Now it has a shape to
  // dive over: wide reef banks rising to 3 m or so under the surface, rolling sand between them, and
  // trenches falling away to 14 m (as deep as you can dive, SWIM.MAX_DEPTH). Only where the old
  // floor had already levelled out (deeper than 5.2 m), eased in, so every shore, shallow and
  // beach is exactly as it was, and nothing that was deep water becomes shallow enough to stand in.
  // seaShape(x, z) -> { reef: 0-1 (on a reef bank), trench: 0-1 }, for what grows and swims there.
  const seaOn = () => feature('seafloor');
  function seaShape(x, z) {
    const n = fbm(x * .011 + 40, z * .011 - 17);
    return { reef: smoothstep(.55, .7, n), trench: smoothstep(.45, .3, n) };
  }
  function seaFloor(x, z, h) {
    const k = clamp((-5.2 - h) / .8, 0, 1), sh = seaShape(x, z), d = fbm(x * .06 - 9, z * .06 + 23) - .5;
    return h + k * (sh.reef * (2.7 + d * 1.6) - sh.trench * (7 + d * 2) + d * 1.1);
  }
  function heightAt(x, z) {
    const h = landHeightAt(x, z);
    return h > -5.2 || !seaOn() ? h : seaFloor(x, z, h);
  }
  function landHeightAt(x, z) {
    if (!bigOn()) return landingHeightAt(x, z);
    const dl = Math.hypot(x, z);
    if (dl >= 420) return mainlandHeightAt(x, z);
    // Near the Landing, its land (even wet beach) keeps its exact height; only water is filled in.
    const L = landingHeightAt(x, z);
    if (bridgeOn() && z < -90 && L < 1.2) {   // (the land bridge: the Landing's old north beach, low by the sea that was there, rises to meet it: no dips the waves show through)
      const b = bridgeHeight(x, z);
      if (b > L) return b;
    }
    if (L >= .05) return L;
    if (bridgeOn()) {   // (land bridge: no round bay; the mainland's coast comes in, ragged, closer on the north side, and slopes down to a beach)
      const a = Math.atan2(x, z), rSea = 235 + 75 * clamp((z + 120) / 260, 0, 1) + (fbm(Math.cos(a) * 2.2 + 11, Math.sin(a) * 2.2 - 3) - .5) * 90;
      const edge = (dl - rSea) / 25, m = mainlandHeightAt(x, z);
      return Math.max(L, neckHeight(x, z), bridgeHeight(x, z), edge >= 0 ? m : Math.min(m, .35 + edge * 3));
    }
    return Math.max(L, dl < LANDING_R ? neckHeight(x, z) : mainlandHeightAt(x, z));
  }
  // Which region a spot is in (land only; the neck belongs to the Landing).
  function worldRegionAt(x, z) {
    if (Math.hypot(x, z) < LANDING_R + 40 || (z > -370 && (neckHeight(x, z) > 0 || bridgeAt(x, z) > 0))) return 'landing';   // the neck (or the land bridge), up to the Stairs' shore
    const wx = warpX(x, z), wz = warpZ(x, z);
    let best = 'landing', bd = 1e9;
    for (const R of WORLD) { const dd = Math.hypot(wx - R.x, wz - R.z) / R.r; if (dd < bd) { bd = dd; best = R.id; } }
    return best;
  }

  // ================= Fog =================
  // The fog is the antagonist. It always sits over the deep sea; at dusk it
  // rises from the sea like a tide, filling low ground and valleys first; on a
  // normal night it covers the lowlands (the hills stay clear); at dawn it
  // drains away. Light (fires, lanterns) cuts clear circles out of it.
  // env: { drowning: bool (thickest nights), fogStorm: bool (fog by day) }
  // calm: the Sleeper holds its dreams back for a night; press: it pushes them harder.
  function fogFront(t, env = {}) {
    let top = env.drowning ? 40 : 7.5;
    if (env.calm) top = RULES.SLEEPER.CALM_TOP;
    else if (env.press) top += RULES.SLEEPER.PRESS_TOP;
    return -2 + (top + 2) * nightFactor(t) + (env.fogStorm && !env.calm ? 9 : 0);
  }
  // lights: [{ x, z, r }] clear radius r
  function fogAt(x, z, h, t, lights = [], env = {}) {
    const front = fogFront(t, env);
    let f = Math.max(smoothstep(-1.5, -4.5, h), smoothstep(front + 2.5, front - 1.5, h));
    for (const L of lights) f *= smoothstep(L.r * .8, L.r * 1.5, Math.hypot(x - L.x, z - L.z));
    return Math.max(0, Math.min(1, f));
  }

  // Old stone lanterns, spread across the land. The great ones stand on high
  // ground and need several frogs to light. Ids are the index in this list.
  const lanternCache = new Map();
  function generateLanterns(seed, opts = {}) {
    const levelled = !!opts.levelled && feature('settlement') && !!shelterPad, key = seed + (levelled ? ':levelled' : '');   // (opts.levelled: as generateObjects)
    if (lanternCache.has(key)) return lanternCache.get(key);
    const rng = mulberry32((seed ^ 0x1A7E2B) >>> 0), out = [], groundAt = levelled ? levelledAt : rawLandingHeightAt;
    const ok = (x, z) => {
      const h = groundAt(x, z), b = landingBiomeAt(x, z, h);   // (the natural ground, as for generateObjects)
      return h > 1.3 && b !== 'spring' && b !== 'beach' && out.every(l => Math.hypot(l.x - x, l.z - z) > 30);
    };
    // one by the south beach where everyone arrives, one at the main spring
    const fixed = [[SPAWN.x + 6, SPAWN.z - 22], [SPRING.x + 8, SPRING.z + 5]];
    for (const [x0, z0] of fixed) {
      for (let r = 0; r < 12; r += 1) { const x = x0 + (rng() - .5) * r, z = z0 + (rng() - .5) * r; if (ok(x, z)) { out.push({ x, z }); break; } }
    }
    for (let tries = 0; tries < 6000 && out.length < 26; tries++) {
      const x = (rng() - .5) * ISL * 2.2, z = (rng() - .5) * ISL * 2.2;
      if (ok(x, z)) out.push({ x, z });
    }
    // the highest few become great lanterns
    const byHeight = out.map((l, i) => [groundAt(l.x, l.z), i]).filter(x => x[1] >= fixed.length).sort((a, b) => b[0] - a[0]);   // the first two stay small
    const big = new Set(byHeight.slice(0, 4).map(x => x[1]));
    const list = out.map((l, i) => ({ id: i, x: +l.x.toFixed(2), z: +l.z.toFixed(2), big: big.has(i) }));
    lanternCache.set(key, list);
    return list;
  }

  // Carving stones: where the Sleeper speaks. One by the beach camp, one at the
  // main spring, one on the highest ground. Ids are the index in this list.
  const carvingCache = new Map();
  function generateCarvings(seed) {
    if (carvingCache.has(seed)) return carvingCache.get(seed);
    const L = generateLanterns(seed), rng = mulberry32((seed ^ 0x51EE9) >>> 0);
    const free = (x, z) => rawLandingHeightAt(x, z) > 1.2 && L.every(l => Math.hypot(l.x - x, l.z - z) > 3.5);
    const near = (x0, z0) => { for (let r = 0; r < 14; r += .5) { const a = rng() * Math.PI * 2, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r; if (free(x, z)) return [x, z]; } return [x0, z0]; };
    let best = [0, 0], bh = -1;   // the highest walkable point (coarse search)
    for (let x = -ISL; x <= ISL; x += 4) for (let z = -ISL; z <= ISL; z += 4) { const h = landingHeightAt(x, z); if (h > bh && h < 24) { bh = h; best = [x, z]; } }
    const spots = [['shore', ...near(L[0].x - 3.5, L[0].z + 2.5)], ['spring', ...near(SPRING.x - 7, SPRING.z - 5)], ['ridge', ...near(best[0] + 3, best[1] + 3)]];
    const list = spots.map(([key, x, z], id) => ({ id, key, x: +x.toFixed(2), z: +z.toFixed(2), face: Math.atan2(SPAWN.x - x, SPAWN.z - z) }));
    carvingCache.set(seed, list);
    return list;
  }

  // Biomes: what grows where.
  const forestMask = (x, z) => fbm(x * .022 + 3, z * .022 - 7);
  function biomeAt(x, z, h = heightAt(x, z)) {
    if (!bigOn() || Math.hypot(x, z) < LANDING_R) return landingBiomeAt(x, z, h);
    if (h < .05) return 'sea';
    if (h < .95) return 'beach';
    switch (worldRegionAt(x, z)) {   // placeholders until each region pack brings its own ground
      case 'stair': return h > 160 ? 'highland' : 'meadow';
      case 'wood': return 'forest';
      case 'teeth': return h > 420 ? 'peak' : 'highland';
      case 'hollow': return 'highland';
      case 'ash': return 'beach';
      case 'mire': return h > 30 ? 'highland' : forestMask(x, z) > .55 ? 'forest' : 'meadow';
    }
    return landingBiomeAt(x, z, h);
  }
  // The Landing's biomes, as they have always been.
  function landingBiomeAt(x, z, h) {
    if (h < .05) return 'sea';
    if (h < .95) return 'beach';
    if (Math.hypot(x - nearestSpring(x, z).x, z - nearestSpring(x, z).z) < 9) return 'spring';
    if (h > 17) return 'peak';
    if (h > 10) return 'highland';
    return forestMask(x, z) > .5 ? 'forest' : 'meadow';
  }

  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // Spawn on the south beach.
  function findSpawn() {
    for (let r = ISL + 60; r > 0; r -= .3) { const x = 3, z = r; if (landingHeightAt(x, z) > .55) return { x, z: z - 1 }; }
    return { x: 0, z: 0 };
  }
  const SPAWN = findSpawn();

  // Deterministic prop placement. The index in the returned array is the
  // object's id (world_objects.obj_id), so this order must never change for
  // an existing island. Visual details are not drawn from this RNG; the client
  // derives them from the object's id instead.
  // Things are scattered on the island's natural ground (rawLandingHeightAt), never on ground
  // levelled for a building: one try landing differently shifts every id after it, so levelling
  // (the Cooking Shelter's, or any later) must not reach here. opts.levelled scatters on the
  // levelled ground as the server did from 8 to 9 October 2026, only so migration 0014 can move
  // what was saved then onto the right ids.
  const genCache = new Map();
  function generateObjects(seed, opts = {}) {
    const levelled = !!opts.levelled && feature('settlement') && !!shelterPad;
    const groundAt = levelled ? levelledAt : rawLandingHeightAt;
    const cacheKey = seed + (feature('forage') ? ':forage' : '') + (levelled ? ':levelled' : '');
    if (genCache.has(cacheKey)) return genCache.get(cacheKey).map(o => ({ ...o }));
    const rng = mulberry32(seed);
    const objects = [];
    const CELL = 8, grid = new Map();                                 // spatial hash for spacing checks
    const cellKey = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
    function blocked(x, z, pad) {
      if (SPRINGS.some(s => Math.hypot(x - s.x, z - s.z) < 4.2 + pad) || Math.hypot(x - SPAWN.x, z - SPAWN.z) < 4 + pad) return true;
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const list = grid.get((cx + i) + ',' + (cz + j));
        if (list && list.some(o => Math.hypot(o.x - x, o.z - z) < o.r + pad + .6)) return true;
      }
      return false;
    }
    function place(type, count, test, extra, pad = .8) {
      let tries = 0;
      while (count > 0 && tries++ < count * 400) {
        const x = (rng() - .5) * ISL * 2.3, z = (rng() - .5) * ISL * 2.3, h = groundAt(x, z);
        if (!test(h, landingBiomeAt(x, z, h), x, z) || blocked(x, z, pad)) continue;
        const o = { id: objects.length, type, x: +x.toFixed(2), z: +z.toFixed(2), r: .5 };
        if (type === 'palm') o.r = .35;
        else if (type === 'bush') o.r = .6;
        else if (type === 'rock') { o.s = +(.8 + rng() * .9).toFixed(3); o.r = +(.55 * o.s).toFixed(3); }
        else if (type === 'ore') { o.s = +(1 + rng() * .5).toFixed(3); o.r = +(.6 * o.s).toFixed(3); }
        else if (type === 'dig') o.r = .45;
        Object.assign(o, extra);
        objects.push(o); count--;
        const k = cellKey(o.x, o.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o);
      }
    }
    place('palm', 330, (h, b) => b === 'beach' ? h > .45 : b === 'meadow' && h < 2.6);
    place('tree', 560, (h, b) => b === 'forest', null, .5);
    place('tree', 90, (h, b) => b === 'meadow');
    place('tree', 200, (h, b) => b === 'highland');
    place('bush', 280, (h, b) => b === 'meadow' || b === 'forest' || b === 'spring');
    place('rock', 320, (h, b) => b !== 'sea' && h > .4);
    place('ore', 70, (h, b) => b === 'highland' && h < 15, { ore: 'copper' });
    place('ore', 40, (h, b) => (b === 'highland' || b === 'peak') && h > 13, { ore: 'iron' });
    place('dig', 170, (h, b) => b === 'meadow' || b === 'beach' || b === 'spring');
    // Things to forage (flag forage), last of all so everything above keeps its id and place.
    if (feature('forage')) {
      const F = RULES.FORAGE;
      place('mushroom', F.MUSHROOM, (h, b) => b === 'forest', { r: THINGS.mushroom.r }, .3);
      place('mint', F.MINT, (h, b) => b === 'meadow' || b === 'spring', { r: THINGS.mint.r }, .3);
      place('seaweed', F.SEAWEED, (h, b) => b === 'beach' && h > .3 && h < .75, { r: THINGS.seaweed.r }, .3);
    }
    // the second lot (flag forage), after the first so it keeps its ids
    if (feature('forage')) {
      const F = RULES.FORAGE, T = t => ({ r: THINGS[t].r });
      place('garlic', F.GARLIC, (h, b) => b === 'spring' || b === 'forest', T('garlic'), .3);
      place('taro', F.TARO, (h, b) => b === 'meadow' && h < 4, T('taro'), .4);
      place('hive', F.HIVE, (h, b) => b === 'forest', T('hive'), .6);
      place('salt', F.SALT, (h, b) => b === 'beach' && h > .8 && h < 1.6, T('salt'), .4);
      place('shells', F.SHELLS, (h, b) => h > -.2 && h < .4 && b !== 'spring', T('shells'), .4);
      place('nest', F.NEST, (h, b) => b === 'beach' && h > .65, T('nest'), .5);
      place('glowcap', F.GLOWCAP, (h, b) => b === 'forest', T('glowcap'), .3);
    }
    // Full-grown sizes and species come from a hash of the id, not from `rng`.
    for (const o of objects) {
      if (RULES.FLORA[o.type]) o.maxScale = maxScaleFor(seed, o);
      o.species = speciesOf(seed, o);
      // the taller palms have trunks you can climb (task P9); only used with the travel flag on
      if (o.type === 'palm' && o.maxScale >= 1.2) o.climb = true;
    }
    genCache.set(cacheKey, objects);
    return objects.map(o => ({ ...o }));
  }

  function hashOf(seed, id, salt) { return mulberry32((seed * 73856093) ^ (id * 19349663) ^ salt)(); }

  // Species depend on where things grow.
  function speciesOf(seed, o) {
    const h = heightAt(o.x, o.z), b = biomeAt(o.x, o.z, h), r = hashOf(seed, o.id, 0x2c1b3c6d);
    if (o.type === 'tree') return b === 'highland' || b === 'peak' ? 'pine' : r < (b === 'meadow' ? .45 : .15) ? 'blossom' : 'oak';
    if (o.type === 'rock') return b === 'beach' ? 'pebble' : b === 'forest' || b === 'spring' || r < .15 ? 'mossy' : 'granite';
    if (o.type === 'bush') return r < .3 ? 'blueberry' : 'berry';
    if (o.type === 'ore') return o.ore;
    return o.type;
  }

  function maxScaleFor(seed, o) {
    const f = RULES.FLORA[o.type];
    const r = hashOf(seed, o.id, 0x5bd1e995);
    if (o.type === 'tree' && feature('treeheights')) {   // a height in metres, as a size against TREES.BASE
      const T = RULES.TREES, [lo, hi] = hashOf(seed, o.id, 0x68e31da5) < T.TALL_SHARE ? T.TALL : T.SMALL;
      return +((lo + (hi - lo) * r) / T.BASE).toFixed(3);
    }
    return +(f.min + (f.max - f.min) * r).toFixed(3);
  }

  // How grown a plant is, 0.2 (sapling) to 1 (full size). `state.planted` is
  // the in-game day it sprouted; plants without it are fully grown.
  function growth(type, state, day, time) {
    const f = RULES.FLORA[type];
    if (!f || state.planted == null) return 1;
    const age = day + ((time - 0.25 + 1) % 1) - state.planted;   // days count from sunrise
    return clamp(RULES.SAPLING + (1 - RULES.SAPLING) * age / f.growDays, RULES.SAPLING, 1);
  }
  const sizeOf = (o, state, day, time) => (o.maxScale || 1) * growth(o.type, state, day, time);
  // A tree's height now (flag treeheights), and whether it's too big to cut down: NO_CHOP frogs tall or more.
  const treeHeight = (o, state, day, time) => RULES.TREES.BASE * sizeOf(o, state, day, time);
  const tooBigToChop = (o, state, day, time) => o.type === 'tree' && feature('treeheights') && treeHeight(o, state, day, time) >= RULES.TREES.NO_CHOP * RULES.FROG_HEIGHT;
  // Bigger trees take more chops (and give more wood): 3 at the original size.
  const chopsFor = (o, state, day, time) => Math.max(1, Math.round(RULES.CHOPS * sizeOf(o, state, day, time)));

  // One step of the energy model, shared by the server and the client's prediction.
  // p: { energy, exhausted, rest }; wantSprint means "holding sprint while moving".
  // `drain` is any other energy use per second (climbing, gliding: RULES.TRAVEL).
  function stepEnergy(p, dt, wantSprint, drain = 0) {
    const running = wantSprint && !p.exhausted && p.energy > 0;
    if (drain > 0 && !running) {
      p.energy = Math.max(0, p.energy - drain * dt);
      p.rest = 0;
      if (p.energy <= 0) p.exhausted = true;
    } else if (running) {
      p.energy = Math.max(0, p.energy - RULES.ENERGY_DRAIN * dt);
      p.rest = 0;
      if (p.energy <= 0) p.exhausted = true;
    } else {
      p.rest += dt;
      if (p.rest >= RULES.ENERGY_REST) p.energy = Math.min(100, p.energy + RULES.ENERGY_REGEN * dt);
      if (p.exhausted && p.energy >= RULES.EXHAUST_RECOVER) p.exhausted = false;
    }
    return running;
  }
  // A jump costs energy (more for a charged one) and pauses recovery, like sprinting.
  // mul: 1 (tap) to 3 (full charge). Shared so the server and your browser agree.
  function spendJump(p, mul = 1) {
    p.energy = Math.max(0, p.energy - RULES.JUMP_ENERGY * Math.min(3, Math.max(1, mul)));
    p.rest = 0;
    if (p.energy <= 0) p.exhausted = true;
  }
  const speedMult = (running, exhausted) => running ? RULES.SPRINT_MULT : exhausted ? RULES.EXHAUSTED_MULT : 1;

  // Object state. Only states that differ from the default are stored in the database.
  function defaultState(type) {
    switch (type) {
      case 'palm': return { coconuts: RULES.COCONUTS, hits: 0 };
      case 'tree': return { hits: 0 };
      case 'bush': return { berries: true };
      case 'rock': return { left: RULES.ROCK_STONE };
      case 'ore': return { left: RULES.ORE_HITS };
      case 'dig': return { dug: false };
    }
    if (THINGS[type]) return { ...THINGS[type].state };
    return {};
  }
  function isDefaultState(type, s) {
    const d = defaultState(type);
    return Object.keys(s).every(k => k in d) && Object.keys(d).every(k => s[k] === d[k]);
  }
  const recipeById = id => RECIPES.find(r => r.id === id);

  // Feature flags. The server resolves RULES.FEATURES plus the FEATURES env var once at
  // start-up and sends the result to each client when it joins, so both sides agree.
  const setFeatures = f => { activeFeatures = { ...f }; };
  const features = () => ({ ...(activeFeatures || RULES.FEATURES) });
  const feature = name => !!(activeFeatures || RULES.FEATURES)[name];
  // "slots,combat" switches those on, "-slots" switches one off.
  // A colour as [hue 0..1, saturation 0..1, lightness 0..1] (HSL, as THREE.Color's getHSL).
  function colourHSL(v) {
    const r = (v >> 16 & 255) / 255, g = (v >> 8 & 255) / 255, b = (v & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    if (!d) return [0, 0, l];
    const s = l > .5 ? d / (2 - max - min) : d / (max + min);
    const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, s, l];
  }
  // Whether a colour can be one from the wheel (RULES.LOOKS.WHEEL; a little slack for rounding).
  function wheelColourOk(v) {
    if (!Number.isInteger(v) || v < 0 || v > 0xFFFFFF) return false;
    const W = RULES.LOOKS.WHEEL, [, s, l] = colourHSL(v), e = .02;
    return s <= W.SAT_MAX + e && l >= W.LIGHT_MIN - e && l <= W.LIGHT_MAX + e;
  }
  // A look as sent or saved, kept only if every colour is one of RULES.LOOKS's swatches or one
  // the colour wheel could give; else null.
  function cleanLook(look) {
    if (!look || typeof look !== 'object') return null;
    const L = RULES.LOOKS, ok = (list, v) => Number.isInteger(v) && (list.some(([c]) => c === v) || wheelColourOk(v));
    return ok(L.SKIN, look.skin) && ok(L.EYES, look.eyes) && ok(L.CLOAK, look.cloak) ? { skin: look.skin, eyes: look.eyes, cloak: look.cloak } : null;
  }
  function resolveFeatures(env) {
    const out = { ...RULES.FEATURES };
    for (const part of String(env || '').split(',')) {
      const name = part.trim();
      if (!name) continue;
      if (name[0] === '-') out[name.slice(1)] = false;
      else out[name.replace(/^\+/, '')] = true;
    }
    return out;
  }

  // ================= Regions (docs/roadmap/CONTRACTS.md section 6) =================
  // The planned regions in opening order. Ids are fixed; names can change.
  const REGIONS = [
    { id: 'landing', name: 'The Landing', stage: 0 },
    { id: 'stair', name: 'The Stairs', stage: 1 },
    { id: 'wood', name: 'The Weeping Wood', stage: 2 },
    { id: 'mire', name: 'The Mire', stage: 3 },
    { id: 'teeth', name: 'The Teeth', stage: 4 },
    { id: 'ash', name: 'The Ashen Shore', stage: 5 },
    { id: 'hollow', name: 'The Hollow', stage: 6 },
  ];
  // Which region a spot belongs to: 'sea' below sea level. With the big world off, all land
  // is the Landing.
  const regionAt = (x, z) => (heightAt(x, z) < 0 ? 'sea' : bigOn() ? worldRegionAt(x, z) : 'landing');
  // A climbable surface at this spot, or null (CONTRACTS.md section 12, task P9).
  // Cliffs: ground steeper than RULES.TRAVEL.CLIFF_SLOPE. Returns { kind: 'cliff', nx, nz }
  // (the way the face looks out: downhill) and `top`: the first spot uphill that's gentle
  // enough to stand on ({ x, z, h }), if there is one within 16 m.
  // Trunks: pass nearby objects as `objs` (the browser's, with their `climb` mark, states
  // and optionally `_top`, the height of the leaves); a climbable one within reach gives
  // { kind: 'trunk', o, nx, nz (from the trunk towards you), top }.
  function slopeAt(x, z) {
    const e = .4, gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    return { gx, gz, g: Math.hypot(gx, gz) };
  }
  // Canopy walkways (C4): from the giant trees near you, a platform HEIGHT m up each that has a
  // neighbour within LINK m, and a bridge between each such pair, from platform edge to platform
  // edge, sagging in the middle. Which pairs are linked depends only on the two trees, so every
  // client (and the server) builds the same walkways from whatever giants it has.
  function walkways(giants) {
    const W = RULES.WOOD.WALKWAY, list = giants.filter(o => o && !(o.state && o.state.gone)).sort((a, b) => a.id - b.id);
    const plats = new Map(), bridges = [];
    const plat = o => { if (!plats.has(o.id)) plats.set(o.id, { id: o.id, x: o.x, z: o.z, h: heightAt(o.x, o.z) + W.HEIGHT }); return plats.get(o.id); };
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d >= W.LINK || d < W.PLATFORM * 2 + 2) continue;
      const pa = plat(a), pb = plat(b), ux = dx / d, uz = dz / d;
      const ax = a.x + ux * W.PLATFORM * .92, az = a.z + uz * W.PLATFORM * .92, bx = b.x - ux * W.PLATFORM * .92, bz = b.z - uz * W.PLATFORM * .92;
      const len = Math.hypot(bx - ax, bz - az);
      bridges.push({ id: a.id + '-' + b.id, a: a.id, b: b.id, ax, az, bx, bz, ha: pa.h, hb: pb.h, len, sag: Math.min(1.6, len * W.SAG) });
    }
    return { platforms: [...plats.values()], bridges };
  }
  // The height of a bridge's deck at t (0 at a, 1 at b).
  const bridgeY = (br, t) => br.ha + (br.hb - br.ha) * t - br.sag * 4 * t * (1 - t);
  // The deck under (x, z) on these walkways: its height above the sea, or null if there's none.
  function walkwayAt(w, x, z) {
    const W = RULES.WOOD.WALKWAY;
    let best = null;
    for (const p of w.platforms) { const d = Math.hypot(x - p.x, z - p.z); if (d >= W.INNER && d < W.PLATFORM && (best == null || p.h > best)) best = p.h; }
    for (const br of w.bridges) {
      const vx = br.bx - br.ax, vz = br.bz - br.az, t = ((x - br.ax) * vx + (z - br.az) * vz) / (br.len * br.len);
      if (t < -.02 || t > 1.02) continue;
      const cx = br.ax + vx * t, cz = br.az + vz * t;
      if (Math.hypot(x - cx, z - cz) > W.WIDTH / 2) continue;
      const y = bridgeY(br, Math.max(0, Math.min(1, t)));
      if (best == null || y > best) best = y;
    }
    return best;
  }
  function climbAt(x, y, z, objs) {
    const T = RULES.TRAVEL;
    if (objs) {
      let best = null, bd = Infinity;
      for (const o of objs) {
        if (!o.climb || (o.state && (o.state.gone || o.state.planted != null))) continue;
        const d = Math.hypot(x - o.x, z - o.z);
        if (d < (o.r || .35) + T.TRUNK_REACH && d < bd) { bd = d; best = o; }
      }
      if (best) {
        const d = bd || 1, top = best._top != null ? best._top : 4.2 * (best.maxScale || 1);
        if (y < top) return { kind: 'trunk', o: best, nx: bd ? (x - best.x) / d : 0, nz: bd ? (z - best.z) / d : 1, top };
      }
    }
    const s = slopeAt(x, z);
    if (s.g < T.CLIFF_SLOPE || heightAt(x, z) < .3) return null;
    const nx = -s.gx / s.g, nz = -s.gz / s.g;
    let top = null;
    for (let d = .25; d <= 16; d += .25) {
      const tx = x - nx * d, tz = z - nz * d;
      if (slopeAt(tx, tz).g < T.CLIFF_SLOPE * .75) { top = { x: tx, z: tz, h: heightAt(tx, tz) }; break; }
    }
    return { kind: 'cliff', nx, nz, top, slope: s.g };
  }

  // ================= Chunks (task W1) =================
  // The Landing's objects come from generateObjects (ids 0, 1, 2 ...), unchanged. All new
  // land is made per 32 m chunk by generateChunk, from its region's spawn table, the same
  // way every time on the server and in the browser. Chunk objects get ids from
  // CHUNK_ID_BASE up, which encode their chunk, so they never collide with the Landing's.
  const CHUNK = 32;
  const CHUNK_ID_BASE = 10000000, CHUNK_SPAN = 320, CHUNK_OFF = 160, CHUNK_MAX = 512;   // chunks -160..159 each way (±5 km)
  const chunkOf = (x, z) => ({ cx: Math.floor(x / CHUNK), cz: Math.floor(z / CHUNK) });
  const chunkKey = (cx, cz) => cx + ',' + cz;
  const chunkObjectId = (cx, cz, i) => CHUNK_ID_BASE + ((cx + CHUNK_OFF) * CHUNK_SPAN + (cz + CHUNK_OFF)) * CHUNK_MAX + i;
  function chunkOfId(id) {
    if (id < CHUNK_ID_BASE) return null;
    const k = Math.floor((id - CHUNK_ID_BASE) / CHUNK_MAX);
    return { cx: Math.floor(k / CHUNK_SPAN) - CHUNK_OFF, cz: (k % CHUNK_SPAN) - CHUNK_OFF };
  }
  // tables: { region: [rule] }, a rule being plain data (so it can be sent to the browser):
  //   { type, per,              expected number in a whole 32 m chunk of that region
  //     biomes?, minH?, maxH?,  where it may stand
  //     pad?, extra? }          spacing (like generateObjects) and fields copied onto it
  // opts.regionAt replaces the world's regionAt (tests).
  function generateChunk(seed, cx, cz, tables, opts = {}) {
    const regionOf = opts.regionAt || regionAt;
    const rng = mulberry32((seed * 2654435761) ^ ((cx + CHUNK_OFF) * 40503) ^ ((cz + CHUNK_OFF) * 69069) ^ 0x5bd1e995);
    const out = [], x0 = cx * CHUNK, z0 = cz * CHUNK, EDGE = .6;
    const clear = (x, z, pad) => !out.some(o => Math.hypot(o.x - x, o.z - z) < o.r + pad + .6);
    for (const [region, rules] of Object.entries(tables || {})) {
      for (const rule of rules || []) {
        let n = Math.floor(rule.per) + (rng() < rule.per % 1 ? 1 : 0), tries = 0;
        while (n > 0 && tries++ < 20 + n * 20 && out.length < CHUNK_MAX) {
          const x = x0 + EDGE + rng() * (CHUNK - 2 * EDGE), z = z0 + EDGE + rng() * (CHUNK - 2 * EDGE), h = heightAt(x, z);
          if (regionOf(x, z) !== (rule.region || region)) continue;   // (a rule may name its region: the land bridge's, listed last so nothing else moves)
          if (rule.offLanding && rawLandingHeightAt(x, z) >= .05) continue;   // (not on the Landing's own ground: it has its own things)
          if (rule.biomes && !rule.biomes.includes(biomeAt(x, z, h))) continue;
          if ((rule.minH != null && h < rule.minH) || (rule.maxH != null && h > rule.maxH)) continue;
          if (!clear(x, z, rule.pad ?? .8)) continue;
          const o = { id: chunkObjectId(cx, cz, out.length), type: rule.type, x: +x.toFixed(2), z: +z.toFixed(2), r: .5 };
          if (THINGS[o.type]) o.r = THINGS[o.type].r;
          else if (o.type === 'palm') o.r = .35;
          else if (o.type === 'bush') o.r = .6;
          else if (o.type === 'rock') { o.s = +(.8 + rng() * .9).toFixed(3); o.r = +(.55 * o.s).toFixed(3); }
          else if (o.type === 'ore') { o.s = +(1 + rng() * .5).toFixed(3); o.r = +(.6 * o.s).toFixed(3); }
          else if (o.type === 'dig') o.r = .45;
          Object.assign(o, rule.extra);
          if (RULES.FLORA[o.type]) o.maxScale = maxScaleFor(seed, o);
          o.species = speciesOf(seed, o);
          out.push(o); n--;
        }
      }
    }
    return out;
  }

  // The village site (S1): a clearing on the north-east cove of the Landing, looking north across
  // the strait to the mainland, with the sea 21 m off for the Fishing Dock (S6). Fixed, so every
  // island has it in the same place; things the seed grows there are cleared (RULES.SETTLEMENT.SIZE).
  // `sea` is the way to the water (radians, as at(): 0 = south/+z, π = north); the lean-to and the
  // pile stand on the landward side, the trophy between the fire and the sea.
  const SETTLEMENT = (() => {
    const x = 92, z = -76, sea = Math.PI, S = RULES.SETTLEMENT, at = (a, r) => ({ x: +(x + Math.sin(a) * r).toFixed(2), z: +(z + Math.cos(a) * r).toFixed(2) });
    const toFire = p => +Math.atan2(x - p.x, z - p.z).toFixed(3);
    const seats = [0, 1, 2, 3, 4, 5].map(i => { const p = at(sea + Math.PI / 6 + i * Math.PI / 3, S.SEAT_R); return { ...p, face: toFire(p) }; });
    // lantern posts where a village would put them (not a ring: the village's edge is felt, not drawn):
    // two framing the path down to the dock, one by the lean-to, one by the pile, one at each side
    // (the east one stands clear of the Cooking Shelter's side tables, between them and the chess table)
    const lanterns = [[-.38, 10.5], [.38, 10.5], [Math.PI - 1.15, 9.5], [Math.PI + .75, 8.8], [-Math.PI / 2 + .9, 10], [Math.PI / 2 - .5, 8.6]].map(([a, r]) => at(sea + a, r));
    const bunting = [[2, 5]];   // strings of fairy lights between posts (lantern indexes), from Home: one on the lean-to side, away from the dock
    const lean = at(sea + Math.PI - .75, 7.5), pile = at(sea + Math.PI + .9, 6.2);
    return { x, z, sea, fire: { x, z }, seats, lanterns, bunting, leanto: { ...lean, face: toFire(lean) }, pile, trophy: at(sea - .45, 2.2),
      table: at(sea - Math.PI / 2, 9.5),   // (the Cooking Shelter's site, S2: east, clear of the lean-to and the posts)
      store: at(sea + Math.PI + .1, 7), dock: { ...at(sea, 20), face: sea },
      // the chess table (S9's extra): south-east of the fire, between the Cooking Shelter and the path
      // to the dock; its two stools either side, white on the left looking from the fire
      chess: (() => { const p = at(sea - .78, 6.6), f = toFire(p), t = f + Math.PI / 2, st = k => { const q = { x: +(p.x + Math.sin(t) * .85 * k).toFixed(2), z: +(p.z + Math.cos(t) * .85 * k).toFixed(2) }; return { ...q, face: +Math.atan2(p.x - q.x, p.z - q.z).toFixed(3) }; }; return { ...p, face: f, seats: [st(-1), st(1)] }; })(),
      piano: (() => { const p = at(sea + 1.45, 6.5), f = toFire(p); return { ...p, face: f, bench: { x: +(p.x + Math.sin(f) * .95).toFixed(2), z: +(p.z + Math.cos(f) * .95).toFixed(2), face: +(f + Math.PI).toFixed(3) } }; })() };   // (the village piano's site, S9: west of the fire, its keys toward it; the bench between)
  })();
  // The Cooking Shelter's level ground (see landingHeightAt): its footprint as the browser draws it
  // (RULES.SETTLEMENT.COOK: scaled, facing the fire, slid along), at the ground's average height there.
  (() => {
    const C = RULES.SETTLEMENT.COOK, at = SETTLEMENT.table, away = Math.atan2(at.x - SETTLEMENT.fire.x, at.z - SETTLEMENT.fire.z);
    const ax = Math.cos(away), az = -Math.sin(away), bx = Math.sin(away), bz = Math.cos(away);   // along the stall, and away from the fire
    const ox = at.x + ax * C.SHIFT * C.SCALE, oz = at.z + az * C.SHIFT * C.SCALE;
    const [a0, a1, b0, b1] = C.FOOT, ca = (a0 + a1) / 2 * C.SCALE, cb = (b0 + b1) / 2 * C.SCALE;
    const pad = { x: ox + ax * ca + bx * cb, z: oz + az * ca + bz * cb, ax, az, bx, bz, hw: (a1 - a0) / 2 * C.SCALE, hd: (b1 - b0) / 2 * C.SCALE };
    let sum = 0, n = 0;
    for (let i = -1; i <= 1; i += .25) for (let j = -1; j <= 1; j += .25) { sum += rawLandingHeightAt(pad.x + ax * pad.hw * i + bx * pad.hd * j, pad.z + az * pad.hw * i + bz * pad.hd * j); n++; }
    pad.level = +(sum / n).toFixed(3);
    shelterPad = pad;
  })();
  // Its stools (as 399-settlement.js lays them out, model units along the stall a and away from the
  // fire b, each facing the counter or its table): where villagers sit out of the rain (S4) and you can
  // sit too. top: the seat's height over the ground.
  const COOK_SEATS = (() => {
    const C = RULES.SETTLEMENT.COOK, at = SETTLEMENT.table, away = Math.atan2(at.x - SETTLEMENT.fire.x, at.z - SETTLEMENT.fire.z);
    const ax = Math.cos(away), az = -Math.sin(away), bx = Math.sin(away), bz = Math.cos(away), K = C.SCALE;
    const ox = at.x + ax * C.SHIFT * K, oz = at.z + az * C.SHIFT * K, w = (a, b) => ({ x: ox + (ax * a + bx * b) * K, z: oz + (az * a + bz * b) * K });
    const out = [], seat = (a, b, ta, tb) => { const p = w(a, b), q = w(ta, tb); out.push({ x: +p.x.toFixed(2), z: +p.z.toFixed(2), face: +Math.atan2(q.x - p.x, q.z - p.z).toFixed(3), top: +(.51 * K).toFixed(3) }); };
    for (const a of [-1.55, -.55, .55, 1.55]) seat(a, -1.34, a, -.82);   // along the counter
    for (const [b, o] of [[-.40, -1], [1.45, 1]]) { seat(3.0, b, 3.95, b); seat(4.9, b, 3.95, b); seat(3.6, b + o * .64, 3.6, b); seat(4.3, b + o * .64, 4.3, b); }   // round the two side tables
    return { seats: out, aisle: w(0, -.02), counter: w(0, -.82) };   // (and where the cook stands, behind the counter, and the counter's middle: where meals are set out, S5)
  })();

  // The Fishing Dock's deck under (x, z): the height of its top (over the sea, y), or null when
  // (x, z) isn't on it. Whether the dock is built is the caller's to know.
  function dockDeckAt(x, z) {
    const D = SETTLEMENT.dock, R = RULES.SETTLEMENT.DOCK_DECK, dx = x - D.x, dz = z - D.z;
    const along = dx * Math.sin(D.face) + dz * Math.cos(D.face), side = dx * Math.cos(D.face) - dz * Math.sin(D.face);
    return along >= R.FROM && along <= R.TO && Math.abs(side) <= R.HALF_W ? R.TOP : null;
  }

  const WorldGen = {
    RULES, ITEMS, ITEM_INFO, itemInfo, fightsWith, guardsWith, RECIPES, FIRES, PATCHES, MOON_NAMES, moonPhase, ISL, SPRING, SPRINGS, HILLS, SPAWN, recipeById, nearestSpring, biomeAt, forestMask,
    isNight, phaseName, nightFactor, fogFront, fogAt, hash2, vnoise, fbm, clamp, smooth, heightAt, seaShape, mulberry32,
    generateObjects, generateLanterns, generateCarvings, defaultState, isDefaultState, growth, sizeOf, treeHeight, tooBigToChop, chopsFor, stepEnergy, spendJump, advanceT, secondsUntil, speedMult,
    feature, features, setFeatures, resolveFeatures,
    COOK_SEATS, cleanLook, wheelColourOk, colourHSL, REGIONS, regionAt, worldRegionAt, climbAt, slopeAt, landingHeightAt, WORLD, RIVERS, walkways, walkwayAt, bridgeY,
    THINGS, CHUNK, CHUNK_ID_BASE, chunkOf, chunkKey, chunkObjectId, chunkOfId, generateChunk, SETTLEMENT, dockDeckAt,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = WorldGen;
  else root.WorldGen = WorldGen;
})(typeof globalThis !== 'undefined' ? globalThis : this);
