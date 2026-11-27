# What's new on Unknown Island

Everything added in the graphics, wildlife, ocean and night-folk work, in the order it went in.
Each part has a feature flag (`server/shared/world-gen.js`, `RULES.FEATURES`), so any of it can be
switched off on the server with `FEATURES=-name`. The player-facing detail is in the
[Hidden Pages](../public/hiddenpages.html); the developer notes are in [HANDOFF.md](HANDOFF.md).

## 1. Graphics, ambiance and speed

| What | Where to see it |
| --- | --- |
| **Contact shading**: corners where things meet are a little darker, so trees, rocks and buildings sit on the land | Anywhere, close to things |
| **Cloud shadows** drifting over land and sea | By day, clear weather |
| **The beach** is warm sand again at midday, with drifts and a damp waterline | Any beach at noon |
| **Life in the air**: pollen, leaves and petals on the wind, gulls overhead, shooting stars | Day for the first three; clear nights for stars |
| **Softer tree crowns**: lit as rounded masses, not flat triangles | Any oak or blossom tree |
| **Glows hide behind things**: a firefly no longer shines through a creature or a wall | Night |
| **Lighter on the graphics card**: the painted filter, sun rays and paint grain do less work; the grass field skips what's out of view | Not visible; Low graphics leaves the new effects out |

## 2. Wildlife (flag `wildlife`)

About forty bugs and small animals. Which are about depends on the place, the hour, the weather
and the moon. Catch one with **E**: it goes in the Journal (Bugs, or the new Creatures tab) and
gives its own loot.

**New bugs:** sunwing, blue morpho, ladybird, bumblebee, paper wasp, cicada, orb spider (in its
web), stag beetle, silk moth, glow-worm, water strider, dawn mayfly (dawn only), jewel scarab.

**New animals:** hermit crab, ghost crab (night), sand lizard, rock gecko (night), shore gull,
meadow finch, wood owl (night, rare), field mouse, storm petrel (storms only), and on the Stairs
the cliff swift and the rock pika. Animals shy away as you come close.

**Every older bug was redrawn** with legs, feelers and beating wings, and they face the way they go.

| Loot | From | Makes |
| --- | --- | --- |
| Glow dust | Fireflies, glow-worms, moon moths | Glow tonic (see through dark and fog, 5 min); glow oil (lamp oil) |
| Wing scales | Butterflies, moths, dragonflies | Wing-scale tea (calm, 4 min) |
| Chitin | Beetles, crabs, ladybirds, cicadas | Beetle brittle (energy, 4 min); feather lures |
| Silk | Spiders, silk moths | Silk rope (counts as coir rope) |
| Feathers | Birds | Feather lures (6 bait) |
| Sting venom | Wasps, sea urchins | Sting draught (energy, 7 min) |
| Glass shell | Glass snail (rain only) | Glass elixir (see through fog, 10 min) |
| Lizard tail | Lizards, geckos | Roast it at a fire |

## 3. The ocean (flag `seafloor`)

- **The sea floor has a shape**: reef banks a few metres under the surface, open sand, and
  trenches down to 14 m. It was flat at 6 m. No shore, beach or shallow moved.
- **Reefs**: branching, brain and fan corals in many colours, tube sponges, anemones, rocks, tall
  kelp and seagrass that sway. You only see them once you're under.
- **Twelve sea creatures**, by depth and time of day: clownfish, blue tang, parrotfish, seahorse,
  reef octopus, spiny lobster (night), sea urchin, starfish, sea turtle, moon jelly (night,
  glowing), manta ray (deep water), anglerfish (trenches). Journal tab: Under the sea.
- **New loot**: reef fish (cook it), jellyfish jelly (2 make lamp oil), deep scale.
- **Diver's draught** (1 deep scale, 2 seaweed, 1 mint; makes 2): breath lasts 2.5 times as long
  for 5 minutes.
- **Swimming follows the camera**: under water, forward swims where you look (down, level, up).
  Dive is still **Z**, up is still **Space**.

## 4. The night folk (flag `nightfolk`)

From the second night, one at a time and never more than three, things from European folklore
hunt after dark. You can fight them with the normal combat (guard, parry, roll), or stand by a
fire: **they will not step into the light** of a fire, a lit lantern or the village. Gone at dawn.

| Which | Where | How it fights | Leaves |
| --- | --- | --- | --- |
| **The Leshy** | Forests | Slow, very heavy blows | Heartwood, wood |
| **Black Shuck** | Meadows and hills | Fast bites, pulls you down every third | Fangs |
| **The Draugr** | Beaches | Every other attack is a grab | Grave silver |
| **The Fetch** | Anywhere | Walks up looking like a frog, then stands up into what it is | A blank mask |

- **Voices**: each has its own, made in the browser (a howl, groaning wood, a wet moan, a croak
  that isn't right, a screech when the Fetch turns), plus a distant wail now and then.
- **Recipes**: ward charm (they notice you from half as far), silver tonic (no dread for 10 min),
  brave broth (a big meal, warm for 8 min).
- Journal tab: The night folk (an entry for the first one of each you bring down).

## 5. Sculpted models

Rebuilt in detail (shaped bodies with painted markings, rayed fins, feathers, fur, rags and weed,
jaws with teeth, jointed limbs):

- **Fish:** clownfish, blue tang, parrotfish, anglerfish, seahorse.
- **Sea:** sea turtle, manta ray.
- **Birds:** shore gull, meadow finch, wood owl, storm petrel, cliff swift.
- **Land:** sand lizard, rock gecko, field mouse, rock pika.
- **Night folk:** Black Shuck, the Leshy, the Draugr.

## 6. Trees and seeing into the sea

- **Tree crowns** are clumped masses of foliage with leaves standing out all over them (oaks,
  blossom trees, giants, cypresses), and keep that shape further off.
- **Depth you can see**: the water is turquoise over shallows, teal over reefs, deep blue over the
  open floor and navy over trenches; diving, it gets darker and closer the deeper you go.
- **The reef shows from above**: looking down from the surface or a raft, the water is clear
  enough to see the corals and fish; towards the horizon the surface takes over.

## Not done yet

- **Still on their first models:** the bugs, the crabs, the octopus, lobster, urchin, starfish and
  moon jelly, and the Fetch. The Stilled, the Crawler, the Leaning and the bosses are as they were
  before this work.
- **The shape of the other regions' land** has not been touched. Changing it moves ground that
  saved things stand on (fires, carvings, buildings, the village), so it needs a decision first.
- **Trunks, pines and palms** are unchanged; only the leafy crowns were reshaped.
- **How it runs on a real graphics card** was not measured: everything was checked in a
  software renderer, where frame times vary too much to trust.
