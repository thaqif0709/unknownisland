# The Wider Island: design decisions

What we decided to build, taken from the planning page ("The Wider Island" artifact,
rounds 1–3). This file is the source of truth now; if a decision changes, change it
here in the same PR as the code.

How it's split into tasks: [README.md](README.md). How the pieces talk to each other:
[CONTRACTS.md](CONTRACTS.md).

> Spoilers: this file describes bosses, weaknesses and secrets. The repo is public.

## 1. The world

- **Size:** 5 × 5 km, about 15 km² of land (today: 350 × 335 m, 0.075 km²).
- **Walking across:** about 18 min straight, 24–27 min by a real route.
- **Heights:** up to about 600 m in the Teeth, snow above 260 m (C6: above about 300 m the
  Teeth are nearly all cliff, so the snowfields had to come lower than the 400 m first planned).
- **Today's island is kept** as **The Landing**, same shape, everything built on it stays.
- **Day length:** 15 min, of which 10 min day and 5 min night (was 20 = 15 + 5; shortened for playtesting).
- **Log in** where you logged out (as now).
- **Phones:** quality picks itself (shorter far view, thinner leaves). No setting.
- **Objects** (trees, rocks...) come from the world seed. Only changes are saved.
  The server sends each player only what's near them. Only areas near players run live;
  the rest catch up when visited.
- **Far view:** full detail about 130 m, simple shapes out to about 2 km.

## 2. Regions and the order they open

| Stage | Region | Biome | Heights | Cave |
|---|---|---|---|---|
| 0 | The Landing | coastal meadow and forest (today's island) | 0–35 m | sea cave, low tide only |
| 1 | The Stairs | highland terraces, ruins, standing stones | 60–220 m | old mine shafts |
| 2 | The Weeping Wood | rainforest, 60–90 m trees, vines, walkways | 10–120 m | root hollows |
| 3 | The Mire | swamp, mangroves, drowned village | 0–8 m | flooded burrows (raft) |
| 4 | The Teeth | giant mountains, snow, cold | 200–600 m | ice caves, deep caverns |
| 5 | The Ashen Shore | black sand, hot springs, vents | 0–90 m | lava tubes |
| 6 | The Hollow | the Sleeper's crater and eye pool | crater, 150 m deep | the way down |

Plus **The Deep**: one cave system under several regions, with shortcuts between them
and the route down to the Sleeper.

(C8 as built: not one cave but tunnels joining the regions' caves, from the side of one
cave's main passage to the side of another's, far underground: the floor follows the ground
overhead with rock to spare, and it is dark all the way. It has no mouth of its own, so it
never cuts the ground. The Veil holds underground. First two routes: the Landing's sea cave to
the Stairs' old mine, and the old mine to the Wood's root hollow; the route down to the
Sleeper comes with C9.)

Layout as built in W4 (x east, z south, metres, the Landing stays at the origin so nothing on
it moves): Stairs (0, -1250) straight north across a sandy neck from the Landing's north shore
(with the `landbridge` flag, a broad land bridge instead, and no round bay: the Landing reads as
the mainland's southern tip),
Weeping Wood (1400, -1350) with a river valley to the east coast, Mire (-1350, -1150) with pools
and a river, Hollow (200, -2350) a crater, Teeth (350, -3150) up to about 600 m, Ashen Shore
(-1300, -2750) an old volcano on the north-west coast. Rivers only run through the lowlands
(water in the game is sea level). See `WORLD` in `server/shared/world-gen.js`.

## 3. Progression: the Sleeper opens the world

- Each **open** region has a **chain of 5 requests** at the carvings ("steady" pace),
  carved one after another in a fixed order (the region's file). Ignore one and the same
  request comes back at the next dawn, after the usual penalty. Between chains (while a
  boss waits to be met), the stones ask random requests as before. Built in W8.
- Finishing the chain **calls that region's boss**. Beating the boss **opens the next
  region at dawn**. Fixed order (table above).
- Locked land is behind **the Veil**: a wall of thick fog. Walking in raises dread
  fast and turns you around (you come out facing back).
- **Opened stays open.** Regions never close again.

## 4. Controls and inventory

| Input | Does |
|---|---|
| Mouse | turns the camera (pointer lock), crosshair in the middle |
| Left click | attack / swing held tool; hold for a heavy swing |
| Right click | aim sling, cast rod (block with a shield later) |
| `I` | inventory: hotbar + 30-slot bag, cursor shown |
| `E` | use / collect into the bag; **hold E** with food selected to eat |
| Double-tap `Shift` | dodge roll (holding Shift still sprints) |
| `1`–`8`, `Q`, wheel | pick hotbar slot |
| `Esc` | frees the cursor, opens settings; click the game to continue |
| `F B J M G T V Enter` | unchanged (campfire, book, journal, map, drop, hood, sit, chat) |

- Any open panel frees the mouse and shows an ink-style cursor; closing it locks again.
  Chrome blocks re-locking for ~1 s after Esc, so show "Click to continue".
- Crosshair changes shape over usable (hand), hittable (blade) things.
- Phones keep drag-to-look and touch buttons.
- **Slots:** 8 hotbar + 30 bag. Stacks: materials 50, food 10, tools/weapons 1.
  Drag to move/merge/swap, Shift-click jumps bag↔hotbar, right-click takes half,
  drag out of the panel drops a sack. Phones: tap to pick up, tap to place; a **Half** button
  under the bag splits (P2 built buttons rather than hold-to-split: a long press fought with taps).
  Full bag: new items drop in a sack at your feet.
- **Tools and weapons are items** that take a slot. The selected tool is what you use;
  without the right one you use bare hands (slow, or can't). **Durability:** stone pickaxe
  60 uses, copper axe 120, bronze 150, iron 200, silver 250. Red at 20% with a warning.
  A broken tool vanishes and gives back one material. **Repair** at a lit hearth for half
  its materials. (P3 as built, behind its own flag `tools` since `slots` was already on: shovel
  80 uses; tools are kept through knockdowns. On death everything you carry, tools included,
  is left in a sack where you fell, which never goes away: Thaqif, 1 Oct.)
- **E collects** berries, coconuts and everything else into the bag (no eating on the
  spot). **Hold E ~1 s** on a food slot to eat; a ring fills round the crosshair.
  (P2: silverfin from the tide and bugs are still eaten on the spot for now; they're journal
  finds as well, and fishing (P7) will bring food of its own into the bag.)
- Existing inventories and owned tools move into slots automatically, nothing lost.

## 5. Fighting

- **Weapons:** axe and pickaxe count. New: **sword** (wooden → bronze → iron → silver →
  obsidian; three-hit combo, third hit knocks back), spear (reach), club (knockback),
  sling (throws stones from the bag). Silver does double damage to all the Stilled.
- **Attack** with left click at the crosshair, hold for a heavy swing (energy, staggers).
- **Dodge:** double-tap Shift, ~0.35 s untouchable, costs energy.
- **Every enemy attack is telegraphed** (ink shape on the ground, wind-up pose, sound)
  for at least 0.5 s. Damage only lands at the end of the wind-up, checked on the server.
- **Light as a weapon:** in lantern light or holding a torch, fog creatures are slower
  and take more damage. A thrown torch makes a short burst of fire.
- **Knocked down, not killed:** friends can pick you up within 20 s (hold E); otherwise
  you wake at your hearth checkpoint.
- **The Stilled can be broken into fog** but re-form later that night.
- (P6 as built so far: weapons wear out like tools; the bronze sword needs tin and the sling
  flax, both from the Stairs; silver and obsidian swords have stats but no recipes until their
  region packs; the attack key is R as well as the click, for anyone without mouse-look; the
  torch is thrown with a heavy swing while it's in hand, and the Stilled move at half speed
  towards someone in light.)

## 6. Hearth checkpoints

- Hold `V` next to your own lit hearth: your frog lies down curled, hood over its face;
  after 3 s the checkpoint is saved ("The fire will remember you."). Resting refills
  energy faster.
- Knocked down and not revived: wake at the checkpoint. Hearth out: you still wake there
  (cold, some dread). Hearth gone: the Landing.
- Map shows your checkpoint as a flag in your colour (legend entry); friends' flags fainter.
  A small pennant on the hearth in the world.
- Friends can share one hearth as a group camp.
- As built (P4): *sit* (`V`, which already sits you down) beside any lit clay hearth, yours or
  a friend's, rather than holding `V` by your own; after 3 s asleep it saves. Sleeping
  doubles energy regeneration. With no checkpoint, a knockdown leaves you where you fell (as
  before) and dying takes you to the Landing's beach. Friends reviving you (P6) comes first
  when it's built: this is where you go when nobody does.

## 7. Getting around

All kept: climbing (vines, trunks, cliffs; energy), cloak gliding, rafts (rivers, the Mire),
camps (checkpoints above), zip lines (player-built with vine rope), a map that fills in
where someone has walked (shared), calling out to friends (sound from your direction plus
a faint map mark for a minute).

(P10 as built: a raft is wood only and a zip line kit is wood and copper, so both can be made
on the Landing before vine rope exists; two frogs to a raft, the first paddles; zip lines run
from a higher post to a lower one, between 6 and 80 m; both stay in the world for anyone.)

**Fast travel between lit lanterns (paying oil):** kept (Thaqif, 1 Oct). Stand in a lit
lantern's light to remember it; at a lit lantern, travel to another lit one you remember, paying
1 lamp oil per 150 m (at least 1). Both ends must be lit, so it rewards keeping lanterns fed.

## 8. Caves

- **Built under the ground:** tunnels and chambers shaped from the seed, placed under the
  terrain with a hole at the mouth. No loading; friends see you go in.
- Real darkness (torch or lantern needed), cave-only finds, **the Dark** (dread builds
  without light or friends) instead of fog, ropes for shafts (stay for everyone), caves that
  change overnight when the Sleeper stirs, echoes (chat from underground is muffled outside).
- Sea caves only open at low tide and flood as it rises. **Changed (2026-10-08):** the tide no
  longer shuts the sea cave or drags you out; you walk in and out at any time. The flooding is
  kept behind the flag `cavetide` (off), and the rock still shows the tide's marks.
- As built (W9): the Landing's sea cave is under the low hill on the east shore. It dips below
  the sea on the way in, so it's shut at high tide and opens for a few minutes around each of
  the two low tides a day; the rising water pushes you back out onto the sand. Torches (wood
  and seeds) are the light you carry; they burn about five minutes underground. No fires
  underground. The Stilled don't follow you down; the Crawler (C2) will.
- **The Crawler** (cave creature): like the Stilled but 3× the size, long arms and legs,
  crawls on floors, walls and ceilings. Its scream bursts dread for everyone who hears it,
  shakes the screen and gives away where it is. Hunts by sound (running, chat, fighting).
  Backs off from bright light, flees fire, can't cross water. Touch: knockdown and a short
  drag deeper. Screams: Thaqif supplies clips (1–3 s, .ogg/.mp3, licence allows use, e.g.
  CC0) into `public/sfx/crawler/`; placeholder until then.
- As built (C2): one Crawler in the Landing's sea cave. It hangs from the roof and lurks; it
  hears running (25 m), calling (60 m) and chat (30 m), and anyone within 5 m. Its lunge is
  warned for 0.8 s; caught, you're knocked down and dragged about 8 m deeper. A lit torch
  within 4.5 m drives it back (so a torch is protection, not just light). No fires underground,
  so "flees fire" waits for thrown torches (P6). Clips: list their names in
  `public/sfx/crawler/list.json`.

## 9. The Stilled of each region

Same core rules everywhere (fog and night, knock down rather than kill). Each kind only
spawns in its region.

| Region | Kind | Ability | Weakness |
|---|---|---|---|
| Landing | The Stilled | close the gap while unwatched | a frog facing it, light |
| Stairs | The Leaning | only move with the wind; shove you down a terrace | shelter: walls, ruins, lee of stones |
| Wood | The Hung | hang from branches, drop on you, lift you | cut their vine; wind chimes give them away |
| Mire | The Drowned | rise in groups; grab holds you at wading speed, drags to deep water | can't leave water; fire dries them |
| Teeth | The Frozen | seen in blizzards; touch drains warmth | fire melts them; bare rock is safe |
| Ashen Shore | The Ashen | burning footprints | a thrown bucket of water |
| Hollow | The Dreaming | look like your friends on the map | calling out (real friends answer) |

(C6 as built: the Frozen come with a blizzard (a storm, or rain at night, up in the Teeth's
snow); their touch takes 30 warmth; fire melts them and they won't go for a frog by one; a frog
beside a boulder or on rock too steep for snow is safe.)

(C4 as built: the Hung's weakness is light, not their vine: they won't drop on a frog with
a torch in hand or by a fire or lantern, and a ring on the ground shows where one will land.
They knock you down rather than lift you. No wind chimes.)

Each kind gets a journal entry for surviving an encounter; its weakness goes in a spoiler
box on the Hidden Pages.

## 10. Region bosses

Shared rules: appears at the time and place the carvings name when the chain is done, and
a map marker shows it. Everyone within ~40 m takes part; health = base × (1 + 0.6 per extra
frog). 2–3 phases. If everyone is knocked down it leaves and returns at its next time with
full health. Beaten once per island; drops a cloak patch and a relic for everyone present;
an "echo" at the same spot lets latecomers earn the patch. Server state machine per boss,
saved in a `bosses` table so a restart resumes the fight.

(C1 as built: the Tidewife comes when the tide is below -2.5 m and leaves when it rises past
-1.5 m, about four minutes of fight in a 20-minute day; her kelp takes 35% of a blow until 40
fire damage burns it, her shell 60%, her eyes 250% while she rears; her shell makes a patch,
wading at walking speed at the cost of the Stilled noticing you more.)

(C3 as built: the Keeper of Steps comes at dusk to a terrace among the old walls at (188,
-1338) and leaves at daybreak. Its stone lets 25% of a blow through. Four carved stones stand
round it, one per mark; you "touch" a stone with a blow (any weapon or tool). The right one
makes it kneel (full damage), the wrong one hurts you, and its mark changes each time it
rises. It stamps (a ring) and sweeps (a cone). Its patch: shelter from the Leaning reaches
twice as far, and they steer harder towards you.)

(C6 as built: the White Ram comes at nightfall to a snowfield ringed with cliffs and leaves at
daybreak; a blizzard blows the whole time it's out. Its fleece lets 30% of a blow through; it
paws (a line on the ground) and charges along it; charging into a cliff or a boulder dazes it
and blows land twice over; it won't charge a frog by a fire or holding a torch. Avalanches came later as a hazard of
the steep snow anywhere in the Teeth (server/systems/teeth.js), not part of the Ram's fight.
Its fleece makes a patch: warmth drains half as fast, the Frozen notice you from further.)

(C4 as built: the Hanging Mother comes at night under the tallest trees and leaves at dawn;
her three vines hang to the ground around her and are cut there (the canopy walkways came later,
as a way through the treetops, not her arena); light (torch, fire, lantern) is what blinds her, and hurts her twice over once
she's down; her silk makes a patch, climbing 1.5x as fast at the cost of the Hung reaching
further. Rafts are a Landing craft already (P10), so the Wood doesn't add them.)

(C0 as built: the arena, scaling, wipe and echo are as above; trophies are journal keys,
a relic and the one a cloak patch needs; a practice boss, the Straw Giant, exists only for
testing the system: admins call it with `/boss practice`.)

| Region | Boss | When/where | The trick |
|---|---|---|---|
| Landing | The Tidewife (wreck crab) | lowest tide, east sands | hit the barnacle eyes when it rears; fire burns its kelp; beat it before the tide turns |
| Stairs | The Keeper of Steps (stone giant) | ruined village, dusk | touch the standing stone matching the symbol on its back to make it kneel |
| Wood | The Hanging Mother | canopy walkways, night | dodge its shadow; cut 3 vines to drop it; bright bugs/lanterns blind it |
| Mire | The Drowned Choir | drowned village, in fog | light reed braziers to split it; lay each figure to rest by its name at the name stones |
| Teeth | The White Ram | high snowfield, blizzard | bait its charges into rock walls; shelter from avalanches; fire keeps it back |
| Ashen Shore | The Cinder Eel | steam vents, midday | hit it when it surfaces; plug vents with stones; a bucket of water cools it |
| Hollow | The Sleeper's Dream | the eye pool | one phase per earlier boss; the ending choice follows (needs the story plan) |

## 11. What each region gives

| Region | Gather | Ore | Bugs | Fish | Crafts |
|---|---|---|---|---|---|
| Landing | today's list | copper, iron | today's list | silverfin, pool minnow, lantern fish | today's + rod, spear, sword |
| Stairs | flint, healing herbs, flax, old bricks | tin → **bronze** | stone beetle, wind moth, terrace grasshopper | mountain trout | bronze gear, herb poultice, flax rope |
| Wood | hardwood, resin, vine rope, strange fruit, giant leaves | amber | lantern beetle, glasswing, bark mantis | river catfish, glass carp | bow, resin torches, rafts (no leaf glider item: every glide opens a leaf) |
| Mire | peat, reeds, mud, pearls | **bog iron** (no rust) | water strider, bog firefly, leech | mudfish, spotted eel, old pike | all-night peat fires, reed baskets (+bag slots), bog-iron gear |
| Teeth | ice, crystal, pine resin, hare fur | **silver** | snow moth, ice louse | ice char (ice hole) | silver weapons, fur-lined cloak (warmth), crystal lamps |
| Ashen Shore | obsidian, sulphur, glass sand | sunstone | ember beetle, ash cicada | hot-spring shrimp | obsidian blades, glass bottles, sunstone lantern (no oil) |
| Hollow | nothing | none | none | one fish in the eye pool | relics only |

Tiers: stone/wood → copper → bronze → iron → bog iron → silver → obsidian.
New stat in the Teeth: **warmth** (fire, hood, fur cloak help).

## 12. Fishing

1. Craft a rod (wood + vine rope + bone/copper hook). Optional bait (bugs, berries, worms).
2. Hold a rod, face water, hold `E` to charge the cast, release. Bobber floats.
3. Bite after 5–40 s (faster at night, in rain, rising tide, full moon). Walking away reels in.
4. Bobber dips: press `E` within 1 s to hook.
5. A **minigame** decides the catch. Lose: the line snaps, hooks can break.
6. Cook fish on a fire. Rare fish go in the journal (a fish page: where and when they bite).

(P7 as built: the rod is wood and copper; bait is made from berries and seeds and is taken by
each bite; the Landing has the silverfin (sea), the pool minnow (springs, uncommon) and the lantern
fish (sea, full-moon nights, rare); a cooked fish is one item whatever it was; the games keep
their own time limits rather than the table below.)

All five minigames are kept:
- **Island trivia:** 3–4 answers, from a `fishing_trivia` table (editable in Neon).
- **Untangle the line:** rotate tiles, 3×3 up to 5×5.
- **Ripple memory:** repeat carving symbols (teaches them for the Keeper of Steps).
- **Pull and ease:** keep a marker in a drifting zone (runs on the client; server checks timing).
- **Read the water:** spot three differences.

| Rarity | Game | Time |
|---|---|---|
| Common | easy, or none | 10–12 s |
| Uncommon | medium | 8–10 s |
| Rare | two hard games in a row | 6–8 s each |
| Strange | story trivia | 12 s |

The server picks the fish and builds the puzzle, and keeps the answer; the client only gets
the question. Friends nearby can press E once per catch for +1 s. New Sleeper requests can ask
for fish.

## 13. The settlement (S lane, flag `settlement`)

From Thaqif's plan, [SETTLEMENT-PLAN.md](SETTLEMENT-PLAN.md) (the full text). This section is
what we build from it, with Thaqif's answers to the planning questions (Q1–Q31, answered
2026-10-06; numbers kept so they can be referred to).

**The idea.** The village doesn't exist at first: the frogs make it. Stranded → Campfire →
Camp → Settlement → Village → Home. Survival stays the game; the village is a reason to come
back. Three pillars: SURVIVE, BELONG, DISCOVER.

**Scope: the Landing first.** The first beta is for friends, playing on the Landing only.
So the whole first version lives on the Landing and uses only the Landing's things: its
progress comes from the Landing's carving stones, not from bosses in other regions (Q5, Q9).

### What already exists that it builds on

- **Light already makes a safe place.** A lit fire or lantern clears the fog (`island.lights()`,
  `lanterns.js`), keeps you warm, and brings dread down (twice as fast sitting, V); the Stilled
  don't go into light or clear air; friends nearby calm you too.
- **Shared requests.** The carving stones' requests (`sleeper.js`) already count what many
  frogs bring (`offer`, `gather`, `lanterns_lit`...) towards one total, and chains (W8) carve
  steps in a fixed order. The Landing's quests and the build projects work the same way.
- **One island today, per-island data.** Almost every table is keyed by `island_id` and the
  server loads islands by id (`getIsland`, `DEFAULT_ISLAND` in `server/index.js`).
- **Creatures** (`server/mobs/`, `UI.mobs.register`) already move and pose; NPC frogs are a new
  kind of thing next to them, not enemies.
- **The frog look** (`makeCastaway(look)`, flag `looks`) can dress an NPC like a player.
- Sitting (V), fires and hearths, cooking fish and boiling water, weather (rain, storm, fog
  storm), the Drowning Moon, fishing, rafts and minigames are all in.

### Decisions

**The place and who sees it**
- **Q1.** On the Landing. First picked inland east of the spring, then moved (2026-10-07) to the
  coast so the Fishing Dock (S6) can stand beside it and for the view: the **north-east cove** at
  (92, -76) (`WG.SETTLEMENT`), looking north across the strait to the mainland, the sea 21 m off,
  about 100 m from the spring and out of sight of where you wake.
- **Q2.** One village everyone on the island shares. Day 1 still feels lonely because you wake up
  on the beach out of sight of it.
- **Q3.** When the flag goes on, the live island starts at Campfire and builds up, so testers
  watch it happen.
- **Q4.** More than one island ("servers", like Minecraft's) is wanted, **later, after the
  beta**. Until then, two rules: everything the village adds (stage, projects, storehouse,
  villagers) is saved per island, never as one global value; and its progress is rules applied
  to an island, so a new island starts from Campfire with its own.

**Progression**
- **Q5.** The village grows with the **Landing's own carving-stone quests and puzzles**, which
  Thaqif will write properly (task S0), not with bosses. It is one quest line, each step carved
  after the one before is done, and **the last quest is fighting the Tidewife**. Each stage opens
  at a step of that line, and beating her makes the village Home. Picked (2026-10-07): it starts as a
  cold Campfire ring; step 1 (the fires defended) makes it Camp (the fire lit for good, log seats); step 2
  (a shelter by the spring) Settlement (a lean-to, a driftwood pile); step 4 (the bell) Village (the lantern
  ring); the Tidewife beaten, Home (draft:
  [LANDING-QUESTS.md](LANDING-QUESTS.md)).
- **Q6.** Each step of the Landing's carving quest line solved washes one villager ashore. Only
  that quest line counts for now (not the random daily requests); more villagers from elsewhere
  can come later.
- **Q7.** Frogs can give to any project whose site is staked out, before any stage. Changed
  2026-10-08 (Thaqif): a site is staked out when its villager arrives (Hob the Cooking Shelter,
  Rivet the Chess Table, Wade the Fishing Dock, Reed the Village Piano; Fen's is to come), and
  stays once anything's been given to it or it's built.

**Build projects**
- **Q8.** The plan's fixed costs (the Fishing Dock: 250 wood, 80 stone, 40 rope), kept in one
  place (`server/content/projects.js`) so they're easy to change after the first test.
- **Q9.** A new rope made from something on the Landing (vine rope stays in the Weeping Wood):
  **coir rope**, twisted from a coconut's husk, one coconut for two (built in S2).
- **Q10.** No names on a finished building (changed 2026-10-08, Thaqif: no signboards, and the
  "is built!" toast doesn't list who gave). Givers are still kept with the project; no items.
- **Q11.** A shared **storehouse** anyone can put into and take from, from the start.
- **Q12.** You give at the build site, with E.

**The villagers**
- **Q13.** The first three: the Fisher, the Cook and the Tinkerer. The Musician and the Wanderer
  later.
- **Q14.** Names (picked 2026-10-07), one per step of the Landing's quest line, in the order they
  wash ashore: **Hob** the Cook (step 1, fires to dawn), **Rivet** the Tinkerer (step 2, sea
  glass), **Wade** the Fisher (step 3, together at night), **Reed** the Musician (step 4, the
  bell) and **Fen** the Wanderer (step 5, after the Tidewife). Reed and Fen arrive as plain
  villagers until their parts are built (S9, S11).
- **Q15.** They talk in a bubble when you press E; a panel only if one needs to ask you something.
- **Q16.** Claude drafts their lines in `server/content/villagers.js`; Thaqif edits them.
- **Q17.** The Tinkerer makes things from tide junk (recipes only the Tinkerer can do) and mends
  tools for half the materials.
- **Q18.** They look like player frogs (skin, eyes, cloak), with a name tag in a different colour
  and no map dot.
- **Q19.** Villagers are never hurt and never die, at any point.

**Food**
- **Q20.** Well Fed: hunger drains 40% slower for 15 minutes (three quarters of a day).
- **Q21.** Three foods given to the Cook make a meal of 4 portions on the table by the central
  fire; you get Well Fed only if another frog or a villager is within 6 m when you eat.

**Safety and fishing**
- **Q22.** The village's lantern ring never goes out once it's built: the village is always safe.
  (So a fog breach, plan section 12, can't come from oil running out; if we still want one, it
  needs its own story trigger. S12.)
- **Q23.** The dock has its own two or three deep-water fish.

**Fun and rewards**
- **Q24.** Emotes: wave, dance, clap and point, from a small wheel on a held key (e.g. Z).
- **Q25.** Rewards can be cosmetics (hats, scarves), never stats.
- **Q26.** No currency; records and trophies instead.

**The story**
- **Q27.** "The Sleeper is bringing them" fits the story.
- **Q28.** The old settlement ("They built one too") is on the Landing, found through the quest
  line: a buried carved plank, footprints into the fog, a drowned room behind the door in the
  sand. The clues say the sea took them, which leads to the Tidewife (draft, to be confirmed).

**How we work**
- **Q29.** Split with Edvin so each can work on their own as much as possible: two strands that
  meet only through CONTRACTS.md section 21.
  - **The village and its quests** (Thaqif): S0 the Landing's quests, S1 the site, S2 projects
    and the storehouse, S6 the dock, then S10, S12, S13.
  - **The villagers** (Thaqif since 2026-10-06, while Edvin works on other improvements): S3 the
    villager system, S4 the first three, S5 meals and Well Fed, S11 the villagers' stories.
    S7 fishing competitions, S8 emotes and S9 music were Edvin's; since 2026-10-08 every open task
    (those three and C4 the Weeping Wood) is Thaqif's.
  - Where they meet: S1 puts the site's spots in `WG.SETTLEMENT` (fire, seats, table, dock end)
    early, and the stub `island.settlementStep(key)` that S0 calls and S4 listens to (a villager
    washes ashore), so neither waits on the other's code.
- **Q30.** The server counts how long each frog spends at the village and who comes back each
  day, shown to admins.
- **Q31.** Player building is wanted, like Minecraft or The Forest: placing your own pieces, not
  only shared projects. It needs its own design round (placing and snapping pieces, saving them,
  collisions, griefing on a shared island) before it's planned as tasks (S13).

### Phase 1: the Landing village (S0–S6)

Goal: find out whether frogs gather at and come back to the village.

0. **The Landing's quests (S0).** A proper quest line and puzzles at the Landing's carving
   stones (Q5): Thaqif writes the steps, built on W8's chains. Each step solved moves the
   village on and washes a villager ashore (Q6).
1. **The place (S1).** The site inland from the spawn beach by the spring (Q1): a central fire
   that never goes out once the village is past Campfire, log seats round it, and a lantern
   ring that never goes out once built (Q22). Its stage is saved per island (Q4) and moves on
   with S0's steps; when the flag goes on it starts at Campfire (Q3).
2. **Build projects and the storehouse (S2).** A project is a site with a list of materials
   anyone can give to with E (Q7, Q12); everyone sees the totals; when it's full it's built for
   everyone (Q10). Fixed costs (Q8). A new Landing rope
   (Q9). The storehouse: a shared chest anyone can put into and take from (Q11).
3. **Villagers (S3).** NPC frogs with a home, a day (work, eat, the fire, sleep) that bends to
   weather and fog, talking in bubbles (Q15, Q16), dressed like frogs with their own name-tag
   colour (Q18), never hurt (Q19).
4. **The first three (S4).** The Fisher, the Cook and the Tinkerer (Q13, Q14, Q17), each washing
   ashore at a quest step (Q6).
5. **Shared meals (S5).** The Cook's meals and Well Fed (Q20, Q21).
6. **The Fishing Dock (S6).** The first big project: walked on, fished from (its own fish, Q23),
   rafts launched from it; the Fisher moves there.

### Later (on hold until Phase 1 has been played)

- **Phase 2, make it fun (S7–S9):** fishing competitions, emotes (Q24), a frog race, the
  Musician and music, celebrations. Cosmetic rewards, no currency (Q25, Q26).
  - **S9, done 2026-10-08:** Reed lost his lute in the wreck; Rivet makes one (scrap) and you give
    it to him, and he plays it at the evening fire. The Village Piano is a project; built, Reed
    plays it, and players can sit and play it live (every note heard within `MUSIC.HEAR` m), one at
    a time. Players' own instruments: a seed shaker and a log drum (and the lute, held). Music near
    you calms dread. Celebrations: Reed plays, the villagers dance, sparks rise off the fire, and
    Hob sets out a free feast. All sound is synthesised in the browser (no audio files).
  - **The Chess Table** (added with S9, Thaqif's ask): a project with two stools; real chess (the
    server referees), the pieces on the table for anyone to watch; alone, a villager comes over and
    plays you (a small look-ahead, friendly rather than strong). Games aren't saved.
- **Phase 3, make it ours (S10):** more projects, decorations, trophies, records.
- **Phase 4, part of the story (S11, S12):** villagers' memories, the Wanderer, the old
  settlement (Q28), and a fog breach only if it gets a story trigger (Q22).
- **Player building (S13):** a design round first (Q31).
- **More islands:** after the beta (Q4).

### Still open

- **Q14:** the villagers' names: decided (Hob, Rivet, Wade, Reed, Fen).
- **S0:** the Landing's quest steps and puzzles (draft 2 in LANDING-QUESTS.md; Thaqif rewrites them).
- **S13:** the design round for player building.

## 14. Open questions

- The Hollow and the ending need Thaqif's story plan.
- Crawler scream sounds: Thaqif is finding them.
- The settlement: still open in section 13 (Q28, Q29, the Landing's quests, player building).

## 15. Building, farming and sleep (homestead lane, Z1, B1-B4, G1-G2)

Planned 2026-10-12 with Thaqif in the "Building, Farming and Sleep" plan, from the Discord tickets
UI-31 (building, with a ghost before placing; the ground isn't flat) and UI-32 (farming). Decided:

- **Building is Minecraft's**, not The Forest's: 1 m blocks on one fixed grid over the whole island
  (a frog is 1.86 m, a Minecraft player 1.8 blocks, so rooms are 2 blocks high), placed straight
  from the hotbar with a see-through ghost block first (red with a reason when it can't go),
  broken back into the bag. Materials in three shapes: full blocks, slabs and stairs.
- **Uneven ground:** the ground stays as the seed made it. A block on the ground goes to the grid
  level just below the lowest ground under it, so it sinks into the uphill side and never floats;
  everything above it is on the grid.
- **No owners or housemates.** Anyone places, breaks, opens or harvests anything. The safety net is
  a log of every block placed or broken and an admin `/rollback name 30m`. One block budget for the
  island, not per player. Nothing decays.
- **Where:** the Landing and every open region, outside no-build zones (the village, the spawn
  beach, carving stones, lanterns, the board, the dock); not in caves or the sea.
- **Farming:** dug plots on gentle ground or planter blocks anywhere; water once a day (rain
  counts); growth by island days; unwatered stops, never dies; anyone can harvest.
- **Sleeping through the night:** everyone active (moved in the last 3 minutes, or asleep) asleep
  at night, and the night passes in seconds. It costs nothing: no hunger or thirst, and fires
  don't burn the skipped hours.
- **Villagers** don't use player buildings at first; later Fen could move into an empty house.
- **Indoors** (a block overhead and blocks on 3 or more sides, B4): no rain, warm like by a fire, and
  no dread gained at all while you're inside (2026-10-13).
