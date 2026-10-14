# Sounds wanted (UI-12)

Everything in the game that should make a sound, and the name each sound goes under. Today the
game has almost none: only the ones under "Already in the game" at the bottom, all made in code.

**How to hand them over:** one folder per sound, `public/sfx/<name>/`, with the clips in it
(`.ogg` or `.mp3`; `.wav` is fine too and gets converted). Give a few takes of the short, frequent
ones (steps, hits, chops) and the game picks one at random each time, a little higher or lower,
so it never sounds like a loop. Loops should start and end so they join without a click. Only use
clips we're allowed to use (your own recordings, or CC0 / a licence that allows it), and note
where each came from in a `SOURCE.txt` in its folder.

**Playing them** (for whoever adds one to the game): `/api/sfx` lists each folder's clips, and
`Sound.loop(name)` (`public/js/355-recorded-sounds.js`) gives a looping track whose `want`
(0..1) it eases towards; the ambience there picks the loops for where you are. A name with no
clips stays silent, so the game never breaks for a missing sound.

**Loop** = plays continuously while it applies. **Once** = a single clip each time it happens.
**Takes** = how many variations help. ★ = do these first.

## Ambience (loops, louder or softer with where you are)

| Name | When it plays | Kind | Notes |
|---|---|---|---|
| ✅ `amb-landing` | The Landing (the starting island); softer at night | Loop, 1–3 min | In: from Thaqif's recording, looped |
| ✅ `amb-day` | On land by day (anywhere; softer in the Teeth) | Loop, 90 s | In: Thaqif's day_ambiance, looped, mono |
| ✅ `amb-night` | On land at night | Loop, 90 s | In: Thaqif's night_ambiance, looped, mono |
| ✅ `waves` | Near the shore, louder the more sea there is round you | Loop, 90 s | In: Thaqif's beach_ambiance, looped, mono |
| ✅ `bees` | Near a wild beehive (flag forage) that hasn't been robbed; from its side, quieter at night | Loop, 45 s | In: Thaqif's bee_hive, looped, mono |
| `wind` | High up and out in the open | Loop, 30–60 s | Soft |
| ✅ `rain` | Rain and storms (muffled indoors) | Loop, 90 s | In: Thaqif's rain, 90 s of it, looped, mono |
| ✅ `storm` | Thunderstorms, over the rain | Loop, 60 s | In: Thaqif's thunderstorms, looped, mono |
| `thunder` | Storms, now and then | Once, 3 takes | Far and near |
| `fog-storm` | Fog storms | Loop, 30–60 s | Muffled, eerie wind |
| ✅ `fire` | Near a lit fire or hearth (the nearest, from its side) | Loop, 40 s | In: Thaqif's fire_crackling, looped |
| `torch-flame` | A torch in your hand | Loop, 5–10 s | Very quiet flutter |
| `cave` | Inside a cave | Loop, 30–60 s | Drips, echo |
| `amb-stairs` | The Stairs region | Loop | Gusts against rock |
| `amb-wood` | The Weeping Wood | Loop | Drizzle on leaves, creaking giants |
| `amb-teeth` | The Teeth (snow) | Loop | Cold wind |
| `blizzard` | Blizzards in the Teeth | Loop | Howling |
| `boil` | A bucket boiling on a fire | Loop, 5–10 s | Bubbling |

## Actions (once, unless it says loop)

| Name | When it plays | Takes | Notes |
|---|---|---|---|
| ✅ `step-sand` / `step-grass` / `step-stone` | Each footstep, by ground (beach; high ground and caves; elsewhere) | 1 each so far (more takes welcome) | In: Thaqif's step recordings |
| ✅ `step-wood` | Footsteps on anything built (decks, the dock, blocks) | 6 | In: cut from Thaqif's steps-wood |
| `step-snow` / `step-water` | Snow, wading | 4 each | |
| `jump` / `land` | Jumping and landing | 2 each | |
| ✅ `chop` | Axe (or anything) hitting a tree or palm | 1 (more takes welcome) | In: Thaqif's wood_chop |
| `tree-fall` | A tree comes down | 1–2 | |
| ✅ `mine` | Pickaxe hitting rock or ore | 4 | In: Thaqif's mining, its four strikes cut apart |
| `rock-break` | A rock or ore runs out | 1–2 | |
| `dig` | Shovel into soft soil | 2–3 | |
| ✅ `pickup` | Something new in your bag (picked up, given, crafted) | 1 | In: Thaqif's pick_up |
| `drop` | Dropping an item | 2 | |
| ✅ `eat` | Eating (hunger goes up) | 1 | In: Thaqif's eat |
| ✅ `drink` | Drinking (thirst goes up) | 1 | In: Thaqif's drink |
| `craft` | Making something from the recipe book | 2 | |
| `build-fire` | Placing a campfire or hearth | 1 | |
| `fire-flare` | Adding wood to a fire | 2 | Whoosh |
| `bucket-fill` | Filling a bucket with seawater | 1–2 | |
| `bucket-set` | Setting a bucket on a fire / taking it off | 1 each | |
| `cook` | Cooking a fish | 1–2 | Sizzle |
| `tool-break` | A tool breaks | 1 | |
| `tool-mend` | Mending a tool at a hearth | 1 | |
| `lantern-light` | Lighting a lantern / adding oil | 1 | |
| `lantern-travel` | Travelling between lanterns | 1 | Whoosh |
| `torch-plant` / `torch-take` | Planting a torch in the ground, taking it back | 1 each | |
| `sit` / `stand` | Sitting down, getting up | 1 each | Cloth |
| `sleep` | Falling asleep by a hearth | 1 | |
| `checkpoint` | The hearth remembers you | 1 | Gentle chime |
| `hood` | Hood up or down | 1 | Cloth |
| `bug-catch` | Catching a bug | 2 | |
| `carving-read` | Reading a carving stone | 1 | |
| `note-pin` | Pinning a note on the driftwood board | 1 | Paper |
| `raft-place` | Setting a raft on the water | 1 | Splash |
| `paddle` | Paddling a raft | Loop, 3–5 s | |
| `zip-post` | Setting a zip line post / stringing the line | 1 each | |
| `zip-ride` | Riding a zip line | Loop, 2–4 s | Whirr |
| `climb` | Climbing a trunk | Loop or 3 takes | Scraping |
| ✅ `gliding` | Gliding (yours, soft) | Loop, 42 s | In: Thaqif's gliding, looped, mono |
| ✅ `glider-open` | The leaf glider snapping open (anyone's, quieter further off) | Once | In: Thaqif's open_glider, trimmed |
| `fish-cast` | Casting the rod | 1–2 | Whip and plop |
| `fish-bite` | Something bites | 1 | Splash |
| `fish-reel` | Reeling in | Loop, 1–2 s | Reel clicks |
| `fish-catch` / `fish-snap` | Landing a fish / the line snapping | 1 each | |
| `minigame-win` / `minigame-lose` | Winning or losing a landing minigame | 1 each | Short sting |
| ✅ `call` | Calling out to friends (C) | 1 | In: Thaqif's callout (the one made in code is the fallback) |

## Combat

| Name | When it plays | Takes | Notes |
|---|---|---|---|
| ★ `swing` | Any swing that misses (fist, tool) | 3 | Whoosh |
| ✅ `sword-wood` | Every sword, club or spear swing (the whoosh); lower for a heavy blow | 1 (more takes welcome) | In: Thaqif's wooden_sword_attack |
| ✅ `sword-wood-hit` | A wooden sword (or club, spear) landing on a creature | 2 | In: Thaqif's wooden_sword_hit_attack, its two hits cut apart |
| ✅ `sword-iron` | A metal sword landing on a creature (the ring of the hit) | 1 (more takes welcome) | In: Thaqif's iron_sword_attack, trimmed |
| ✅ `parry` | A parry (guard raised just before a white blow) | 1 | In: Thaqif's parry, trimmed |
| ✅ `riposte` | The blow straight after a parry | 1 | In: Thaqif's riposte |
| ✅ `finisher` | A heavy blow on a cracked creature | 1 | In: Thaqif's finisher, trimmed |
| `heavy-swing` | A heavy (held) swing | 2 | |
| ★ `hit` | A blow landing on a creature | 3–4 | |
| `hit-boss` | A blow on a boss's shell or hide | 3 | Heavier |
| `sling` / `sling-hit` | Throwing a sling stone / it landing | 2 each | |
| `torch-throw` / `fire-burst` | Throwing a torch / it bursting into fire | 1 each | |
| ★ `roll` | Rolling (double-tap Shift) | 2 | |
| ★ `hurt` | You get hurt | 3 | Small frog yelp |
| `knocked-down` | You're knocked down | 1 | |
| `revive` | A friend picks you up | 1 | |
| `death` | You die | 1 | |
| `telegraph` | An attack is marked on the ground | 1 | Warning |
| `boss-appear` | A boss arrives | 1 per boss | Roar or rumble |
| `boss-slam` | A boss's heavy blow lands (the ground shakes) | 2 | |
| `boss-beaten` | A boss is beaten | 1 | Fanfare |

## Creatures

| Name | When it plays | Takes | Notes |
|---|---|---|---|
| `stilled-near` | A Stilled is close | Loop | Low, uneasy drone |
| `crawler-scream` | The Crawler screams | 2–3 | Slot already exists: `public/sfx/crawler/` |
| `crawler-skitter` | The Crawler moving | Loop | |
| `leaning-creak` | The Leaning moving in a gust | 2 | |
| `hung-creak` | The Hung creaking above you | 2 | |
| `frozen-steps` | The Frozen walking | 3 | Crunching ice |
| `tidewife` | The Tidewife: clatter, rear, wreck throw | 1 each | |
| `mother` | The Hanging Mother: hiss, skitter | 1 each | |
| `ram` | The White Ram: bleat, charge, hooves | 1 each | |

## Interface

| Name | When it plays | Takes | Notes |
|---|---|---|---|
| ★ `ui-open` / `ui-close` | Opening or closing the bag, journal, map, recipe book, settings | 1 each | Paper or page |
| ★ `ui-select` | Picking a hotbar slot | 1 | Tiny click |
| ★ `discovery` | A new journal find | 1 | Chime |
| `patch` | Stitching on a cloak patch | 1 | |
| `chat` | A chat message arrives | 1 | Soft pop |
| `dawn` | Sunrise | 1 | |
| `night-warning` | "Night is coming" | 1 | |
| `region-open` | The way to a new region opens | 1 | |

## Already in the game (made in code; a recording can replace them)

`dread-steps` and `dread-whisper` (high dread), `bell` (the ringing bell on the beach),
`breath` (something enormous under a carving stone), `rumble` (the Drowning Moon's tremors),
`call`, and the Crawler's made-up screech.
