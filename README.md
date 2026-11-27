# Unknown Island

An illustrated survival island you share with your friends, played in the browser.
Find water and food, chop trees, gather stone, dig clay, mine ore, craft tools, and
keep a fire going through the cold nights. The island is persistent: whatever you chop, pick or build stays that
way for everyone, and time keeps passing even when nobody is playing.

## How it fits together

- **The game server** (`server/`) runs on Render. It serves the game page, handles
  logins, and runs the island: it decides what time it is, who has what, and
  whether an action is allowed. Browsers can't cheat their way to extra wood.
- **The database** is on Neon. It stores accounts, where everyone is, what they're
  carrying, and every tree, rock and fire that's been changed.
- **The game page** (`public/`) is what players see. It draws the island with
  three.js in an inked illustration style (bold outlines, flat colours, cream paper), and sends your moves to the server.

When nobody is playing, the free Render server goes to sleep. The next person to
visit wakes it up (this can take up to a minute). When the island wakes, it works
out how much time passed and fast-forwards: days go by, fires burn out, coconuts
and berries grow back, and felled trees regrow.

## Putting it online (Render)

You only do this once.

1. **Connect GitHub to Render.** In the [Render dashboard](https://dashboard.render.com),
   go to *Account settings → Git* (or you'll be asked in step 2) and allow Render to
   see the `unknownisland` repository.
2. **Create the service from the Blueprint.** Click **New → Blueprint**, pick the
   `unknownisland` repository, and Render will read `render.yaml` from this repo.
   It sets up a free web service in Singapore called `unknown-island`.
3. **Fill in the settings Render asks for:**
   - `DATABASE_URL`: the Neon connection string for the `unknown_island` database.
     In the Neon dashboard: project *unknown-island* → **Connect** → choose the
     `unknown_island` database → copy the connection string (it starts with
     `postgresql://`).
   - `INVITE_CODE`: the secret word friends need the first time they sign up.
   - `SESSION_SECRET` is filled in automatically with a random value. Leave it.
4. Click **Apply**. The first build takes a couple of minutes. When it's done,
   Render shows the address, something like `https://unknown-island.onrender.com`.

After that, every change pushed to the branch Render is watching (normally `main`) is deployed automatically.

Never put the database connection string or the invite code into the repository.
They only live in Render's settings.

## Inviting friends

Send them the Render address and the invite code. The first time, they choose
**I have an invite**, pick a name and password, and type the invite code. Then they
make their frog (skin, eyes and cloak colour, from swatches or a colour wheel; *Change your look* on the screen before the
island changes it later). After that they just log in. Everyone lands on the same island.

To change the invite code later, edit `INVITE_CODE` in Render (*your service →
Environment*). Existing players aren't affected.

## Playing

- **Computer:** WASD or arrow keys to walk, hold **Shift** to sprint, **Space** to jump (hold it to leap up to three times higher and forward), drag the mouse
  to look around, scroll to zoom, **E** to use whatever you're next to, **B** for the
  recipe book, **J** for the journal, **T** to put your hood up or down, **V** to sit, **1-8** (or **Q** to cycle) to hold an item and **G** to drop one (Shift+G drops the whole stack, in a sack anyone can pick up with E; that's how you give things to friends), **M** for the map, **F** to quickly build a
  campfire (hold **E** on one you built to take it apart again), **Esc** for settings.
  Click the island and the mouse turns the camera (**Esc** frees it), the wheel picks your item,
  and **Ctrl + wheel** zooms (mouse-look, the `mouselook` flag, on). Zoom in past the nearest
  view for first person, with your frog's hands and what you hold in view (gripped, with a swing for
  each job: the `fphands2` flag, on); you face where you look; out again to come back (the
  `firstperson` flag, on). Your frog holds things in its right hand (`righthand`).
  Jump at a tall palm or a cliff to climb it (**W**/**S**, **Space** lets go; the `jumpclimb` flag, on:
  without it, walking into one grabs it), and hold
  **Space** while falling from high up to glide with your cloak (the `travel` flag, on).
  **I** opens your 30-slot bag (phones: **Bag**): drag stacks between it and the hotbar.
  Coconuts and berries go in it, and holding **E** with one in hand eats it (the `slots` flag,
  on; `FEATURES=-slots` goes back to the old 8 slots without losing anything).
  You can fight (the `combat` flag, on): click (or R) to swing the weapon (or torch, or empty
  hand) you're holding (`armedonly`: tools and other things don't fight), hold it for a
  heavy swing, double-tap Shift to roll, and hold E beside a friend who's down to pick them up.
  A heavy swing with a torch throws it to burst into fire.
  Bosses (the `bosses` flag, on): a region's finished carving requests call its boss (the
  Landing's is the Tidewife, at the lowest tide on the east sand); fight it
  together, and touch its echo afterwards if you missed it (admins: `/boss practice`).
  Rafts and zip lines (the `rafts` flag, on): make a raft, set it on the water with E, climb
  aboard with E (two fit; the first paddles with the walking keys); string a zip line with a kit
  (E at the top, E at the bottom; a blueprint shows the reach, G pulls the post up) and anyone can ride it down with E by the top post.
  Fishing (the `fishing` flag, on): make a rod, hold the left mouse button (or E) facing the sea or a spring to cast, click again when
  it bites, and land it with a little game; cook fish at a fire.
  Foraging (the `forage` flag, on): pick mushrooms in the forest, wild mint in the meadows and
  seaweed on the wet sand with E; roast mushrooms at a fire, and make stew, wraps, minted coconut
  and seed cake on the recipe book's Food page.
  More to find (garlic, taro, salt, eggs, honey, shellfish at low tide, glowcaps at night), new
  fish, crab pots set in the shallows overnight, dishes that leave you well fed for a while, and
  four made only at the village's Cooking Shelter.
  The villagers help (the `settlement` flag): Hob cooks raw food you hold out to him, Rivet mends
  tools for less and makes things from tide scrap, and Wade tells you what's biting. Give Hob food for
  the pot and he sets out a shared meal at mealtime; eaten together, it leaves you well fed. Fish off
  the built Fishing Dock for its own catches, sit on its edge, or launch a raft from its end.
  Music: build the Village Piano by the fire and sit at it (E) to play, live, for everyone nearby
  (all 61 keys, typed two octaves at a time as in FL Studio or virtualpiano.net's way, Tab to switch, Space the sustain pedal); make a seed shaker or log drum to join in, and give Reed
  the lute Rivet can make. Every sound is made in the browser as it plays, no recordings.
  The Chess Table: build it by the fire, sit on a stool (E) and play a friend with every rule kept,
  or ask a villager over for a game when nobody's around.
  Tools are items too (the `tools` flag, on): hold one (1-8) to use it. They wear out, break
  into one of their material, and can be mended at a lit hearth (hold it, press E).
- **Calling out:** press **C** (phones: **Call**) and friends nearby hear you from your
  direction; everyone sees where you called from on the map for a minute.
- **Chat:** press **Enter** (or **/**) to type, Enter to send, Esc to close. Plain
  text goes to everyone. `/w name message` whispers to one person (their number
  from `/who` works too), `/r message` replies to your last whisper, `/who` lists
  who's on the island, `/help` shows the commands. Settings has the same list.
- **Phone:** a stick on the left (put your thumb down anywhere on the left side; push it
  past its ring to run, or slide it up into **Auto-run** to keep going hands-free), drag on
  the right side to look around, and the big buttons under your right thumb: **Act**,
  attack (the sword), jump (hold to charge) and drop. Bag, recipes, journal, map, chat,
  call, hood, **View** (first person and back) and settings are the small icons along the top.
- **Settings (Esc):** full screen (on an iPhone: Share, then Add to Home Screen, and open it
  from the frog icon), change any key, camera sensitivity and invert, sound on or off and four volume sliders
  (everything, background, music, other sounds). Settings are
  saved in your browser.

**Clean water from the sea:** make a bucket (wooden: 6 wood, lasts 5 boils;
iron: 2 wood + 4 iron ore, lasts 20 and boils faster). Hold it (1-8), wade into
the sea and press E to fill it, then press E at a lit fire to set it on to boil.
A countdown shows over the fire; when it says ready, press E at the fire to take
it back, then press E while holding it to drink (3 drinks per bucket).

Survival basics: hunger and thirst only go down while you're moving (standing still
costs nothing, but the night cold still hurts). Drink at the spring inland (seawater makes it worse), eat coconuts
and berries, and build a fire to stay warm at night. Sprinting uses energy and makes
you hungry faster; if energy runs out you're exhausted and slow until you recover.

Crafting (see the recipe book in the game):

| Make | Costs | What it does |
|---|---|---|
| Campfire | 4 wood, 3 stone | Warmth at night |
| Shovel | 3 wood, 2 stone | Dig clay from soft dirt patches |
| Stone pickaxe | 3 wood, 3 stone | Mine copper and iron ore; breaks stone faster |
| Clay hearth | 4 wood, 4 stone, 3 clay | Bigger, longer-burning fire |
| Copper axe | 2 wood, 3 copper ore | 2 wood per chop |
| Iron pickaxe | 2 wood, 3 iron ore (needs a stone pickaxe) | 2 ore per swing |

Copper ore is on the hill, iron ore near the rocky top. Every tree, palm and bush
has its own full-grown size; felled trees come back as saplings and grow.

When you log off, your castaway leaves the island and everything is frozen until you
come back. If you die, you wake up on the beach, and everything you were carrying (tools too) is
left in a sack where you fell, until someone picks it up.

## The island's stranger side

- **Fog and dread.** Fog rolls in from the sea at night. Being in fog, in the dark
  or alone raises your dread; fires, lanterns, daylight and friends bring it down.
  High dread makes you see and hear things.
- **The Stilled** stand in the fog at night and only move when no frog is facing them.
  If one reaches you, you're knocked down and drop half of what you carry. With `mobfight`
  (on), up close they fight instead: they come on even while watched, and strike (guard, parry
  or roll), now and then grabbing to knock you down. The Crawler, the Hung and the Leaning
  fight the same way. With `mobbars` (on), a small health bar shows over any creature near
  you (bosses keep their bar at the top of the screen). They all take many blows (`toughmobs`,
  on), and one left unhit a few seconds mends itself; they also move faster (`mobspeed`, on).
- **Stone lanterns** push the fog back while they burn lamp oil (pressed from
  seeds). When they run dry, the fog slowly takes the ground back.
- **Tides, bugs and the journal (J).** Every morning the sea washes things up.
  Catch bugs, collect shells and sea glass. Stitch up to three patches onto your
  cloak from the journal; each one helps and costs something.
- **Moon and weather.** The moon turns every 8 days; the Drowning Moon brings the
  thickest fog. Rain, storms and fog storms come and go.
- **The driftwood board** by the first lantern holds notes anyone pins.
- **The carving stones.** Three old stones where the island itself asks for
  things. Answer and it gives something back; ignore it and the fog gets worse.
- **The village** (with the settlement flag): one clearing on the Landing's north-east cove that everyone shares.
  It grows as the Landing's quest goes on, from a cold fire ring to a lit village; its fire never
  goes out, and you can sit on its logs (V). Everyone builds it up together: staked-out project
  sites (the Fishing Dock, the Cooking Shelter, the Village Piano, the Chess Table) take what you give with E, and a shared storehouse (a little
  storage hut, its chest out in front) stands by the fire. Once built, you can walk out along the dock over the sea. Villagers wash up as the quest goes on and live there, each with a day of their
  own (sleep, work, meals, evenings at the fire); press E beside one to talk.
- **Building** (flag `building`): blocks from the recipe book (planks, logs, stone, thatch, brick,
  packed earth; full, slab, stairs), doors (E opens them), windows, fences, ladders and furniture
  (beds, chests, tables, stools, shelves, pots, rugs, lamps); paint with dyes; indoors you're dry and
  warm and dread doesn't build. Hold one:
  a ghost shows where it goes, right click places, left click breaks. Admins: `/rollback name 30m`.
- **Farming** (flag `farming`): dig plots with a shovel (right click) or put down planters, make
  seeds from crops, water once a day (or rain), harvest with E: berries, mint, garlic, taro, flax,
  mushrooms (under a roof), young trees.
- **Sleeping through the night:** hold **V** by any lit fire to sleep; when everyone on the island
  is asleep at night, the night passes to morning in a few seconds (free: no hunger, no fuel).
- **The intro** plays the first time you arrive (Settings → Rewatch the intro): with `intro2`, a wordless one-minute opening from a raft at sea to an aerial view of the island.

Journal entries, tide items, the carving stones' requests and the fishing trivia questions
live in database tables (`journal_entries`, `tide_table`, `sleeper_requests`,
`fishing_trivia`), so you can add or change them in Neon without touching the code.

## Changing the rules

All the survival numbers (day length, hunger, sprinting, regrowth, plant sizes), the
recipes and the fire types are at the top of `server/shared/world-gen.js` (`RULES`,
`RECIPES`, `FIRES`). Change a number, push, and Render redeploys. New recipes show
up in the recipe book automatically; a new kind of item also needs a line in `ITEMS`.

Unfinished features are switched off with flags in `RULES.FEATURES`. To try one on the live
island before it's finished, add a `FEATURES` environment variable on Render (for example
`FEATURES=slots` to switch one on, `FEATURES=-slots` to switch it off).

Database changes go in `server/migrations/` as numbered files; the server runs any new ones
when it starts.

To open a region by hand (for testing the big world), put your username in an `ADMINS`
environment variable on Render (comma-separated for several) and type `/open stair` in chat.
The Veil lifts at the next dawn. Admins can also type `/spawn dummy` to put the test creature
(a straw dummy that warns before it strikes) in front of them, and `/minigame trivia hard`
(or `untangle`, `ripple`, `pull`, `water`; `easy`, `medium`, `hard`) to try the fishing games.
For getting around quickly while testing, admins have a creative mode like Minecraft's (only
the flying): `/creative` (or `/gamemode creative`), then double-tap **Space** to fly, again to
stop. The walking keys fly you fast where the camera looks, **Space** rises, **Shift** sinks, and
you can cross the sea and the Veil. Your health, hunger and thirst stay full and nothing can
hurt you, and `/tp name` (or `/tp #number`) takes you straight to another player. Admins can also double-click (or double-tap)
anywhere on the big map to jump there (onto open sea only in creative mode). `/normal`
turns it off (it's off after a rejoin anyway).

To start the whole island over for a fresh playthrough, an admin types `/worldreset confirm`
(plain `/worldreset` only explains what it does). Everyone is sent back to the title, and the
island goes back to day 1: every character and bag, fire, building, chopped tree, boss, the quest
and the village are wiped, and everyone sees the opening film again. Accounts and frog looks
are kept, so nobody needs to sign up again. No need to suspend Render or touch the database.

The big world is behind three flags that go together: `FEATURES=streaming,bigworld,farview`
(chunks load around each player, the 5 km world, and the view out to 2 km).
Caves (the Landing's sea cave, open at any tide unless `cavetide` is on, torches and the Dark, and the Crawler that lives down there)
are their own flag: `caves`. It works with or without the big world. How they look (a rocky
outcrop round each mouth, and the sea cave's kelp, tide pools, glow-worms and the Crawler's lair)
is `cavelooks`, on by default; the oysters with pearls in its rock pools are `pearls`, also on. The Crawler's screams:
put sound clips in `public/sfx/crawler/` and list their names in `list.json` there (see the
README in that folder); until then it uses a made-up screech.
The Deep (tunnels far underground joining the caves: the Landing's sea cave to the Stairs'
old mine to the Wood's root hollow) is the `deep` flag; it needs `caves,streaming,bigworld`,
and each way needs the caves at both its ends (`region-stair`, `region-wood`).

The Stairs' own things (flint, herbs, flax, old walls, standing stones, tin, three bugs, the
Leaning on windy nights, the old mine, the Stairs' run of carvings, bronze tools and the Keeper
of Steps) are the `region-stair` flag; it needs `streaming,bigworld` (and `caves` for the mine,
`bosses` for the Keeper). Switching it on adds them to
the land without moving anything already there.

Travelling between lit lanterns (paying lamp oil by distance) is the `fasttravel` flag.
The Weeping Wood's own things (giant trees to climb and hew hardwood from, resin, vine rope,
strange fruit, giant leaves, amber, river fish, three bugs, the bow, arrows and resin torches,
the Hung at night, the root hollow, its carvings and the Hanging Mother) are
the `region-wood` flag; it needs `streaming,bigworld` (and `caves` for the hollow, `bosses` for
the Mother).

The Teeth's own things (snow, and warmth to keep up there; ice, crystal, pine resin, hare fur,
silver and ice holes; the fur cloak, the silver sword, pine torches and crystal lamps; ice
fishing, two bugs, blizzards and the Frozen, avalanches, frozen waterfalls, the ice cave and its
deep caverns, its carvings and the White Ram) are the `region-teeth`
flag; it needs `streaming,bigworld` (and `caves` for the ice cave, `bosses` for the Ram).

The new tree models (branching oaks and blossoms, wind-bent pines, ringed palms with fronds, the
Mire's cypress, the Weeping Wood's new giants) are the `trees2` flag, on; `FEATURES=-trees2` brings
the old round ones back.

The trees as drawn in the "Unknown Island Trees" studies, shape for shape (every limb, leaf card, root,
ivy, fungus, the pine's boulder, palm rings and fronds, cypress knees and moss, the giants'
buttresses and strands), are the `trees3` flag, on; it takes over from `trees2`, and
`FEATURES=-trees3` goes back to the `trees2` models. Low graphics skips their closest, fullest level.

The painted art style is the `painted` flag, on: soft brushed light and shade, paint grain, a
rim of sunlight, a brushstroke filter and sun rays, no ink outlines, a painted sky with soft cumulus clouds, and a painted sea (turquoise shallows, deep blue, shore foam) (031-painted-style.js and
the ink pass). Players can turn it off under Settings > Graphics; Low quality skips the filter.

Wildlife is the `wildlife` flag, on: about forty bugs and small animals by place, hour, weather
and moon (`server/content/bugs.js`), each with a model and its own movement (`171-wildlife.js`),
each giving its own loot, which makes tonics, lures, rope and lamp oil.

The night folk are the `nightfolk` flag, on: four hostile creatures after dark (the Leshy, Black
Shuck, the Draugr, the Fetch) that keep out of firelight, with drops and recipes
(`server/mobs/nightfolk.js`, `public/js/mobs/nightfolk.js`).

The sea floor is the `seafloor` flag, on: reef banks and trenches where the open sea was flat
(`heightAt`'s `seaFloor`), corals and kelp on it and twelve sea creatures (`172-sea-life.js`).

On top of either style the screen pass adds contact shading (corners a little darker) and soft
cloud shadows drifting over the land by day, and `053-ambient-life.js` puts pollen, leaves, gulls
and the odd shooting star in the air. Low quality leaves these out.

Trees of many heights are the `treeheights` flag, on: each tree's height comes from
`RULES.TREES` (most small, about a third tall); every trunk stands taller than a frog before
the leaves start, and a tree 2.5 frogs tall or more can't be cut down.

Fighting is "Read the Tide" (`combat2`, on, with `combat`): creatures flash a white glint
(guard it with the right mouse button or **X**, a sword, spear or club in hand (`weaponguard`), or
parry it by guarding at the last moment) or a
red one (roll: double-tap **Shift**). Blows crack a creature's poise for a heavy finisher, and
Glow from fighting well powers a lantern burst (**L**). The bosses fight harder with it, and
(`bossrhythm`) take longer between attacks but aim where you're going, and only a roll timed close
to the blow gets you through. They also have twice their health (`toughbosses`, on)
and hit half as hard again (`bosshits`, on), move faster (`bossspeed`, on) and are harder to stagger (`bosspoise`, on); so do the other creatures (`mobhits`, on).

The sea is swimmable (`swim`, on): past the shallows you swim instead of being stopped, hold **Z**
(the Dive button on phones) to dive and **Space** to come up. Under water your breath runs down,
shown as bubbles at the top of the screen, and out of it you drown.

The grass is one field of single blades over all the grassy ground, deep green to soft yellow-green
with warm sunlit patches (the model gallery's meadow), mostly short with the odd tall blade, swaying in
gusts of wind and pushed aside where frogs walk (`grass3`, on). Before it, `grass2` grew clumps in the
trees' style (crown tufts, blade fans, meadow stalks, ferns, moss and clover).

The Weeping Wood (`region-wood`) also has rope-bridge walkways high between its giants, drizzle and
mist under the trees, and waterfalls over its western cliff.

Every held item has its own toon-and-ink model (the "Unknown Island Items" studies) with the
`items2` flag, on; every world object you press E on (fires, lanterns, the board, bushes, rocks,
ores, soft soil, springs, tide finds, rafts, zip lines, the regions' things) is remade the same way
with `world2`, on. Off, the old shapes come back. Every castaway is the frog with limbs (`frog2`, on: bare frog arms and
legs under a short poncho; off, the frog in the long robe). Bushes, rocks, ores and soft soil are drawn in
groups, a few shapes of each kind (`propbatch`, on; off, each is its own model). Swords, the spear and the club are held in a closed
fist pointing forward and attack with three full-body moves that follow the combo (`swords2`, on).

Torches working above ground (light, fog, warmth, burning down; G plants one) are the `torchlight` flag.

Hearth checkpoints are the `checkpoints` flag: hold V by a lit clay hearth to sleep there, and wake there after a
knockdown or collapsing.

When you switch something on for players, add a line to the Hidden Pages changelog (linked
from Settings). A new creature also gets a button in the Hidden Pages' creature viewer
(`/?mobview=<kind>` draws it alone, the game's own look). Switching a flag off again is safe: anyone whose saved spot isn't
walkable any more (the sea where the big world was, say) comes back on the Landing's beach.

## Trying it on your own computer (optional)

You need [Node.js](https://nodejs.org) 20 or newer.

```
npm install
npm start
```

Then open http://localhost:3000. Without a `DATABASE_URL` it runs with a
temporary in-memory island (nothing is saved) and the invite code is `dev`.

## Tests

```
npm test               # the server, over WebSocket (about a minute)
npm run test:browser   # the game in a real browser: loads, sign-up, intro, jump, sit
```

`npm test` starts a real server for each file in `tests/server/` (joining, moving,
gathering, building, lanterns, tides, the Sleeper, buckets, chat) and plays it with test
players. It keeps everything in memory unless `TEST_DATABASE_URL` points at a Postgres
database. Give the tests their own database, never the live one: they make accounts and
change the island. An empty database gets `db/schema.sql` automatically. The tests always
start the island at midday in clear weather, so the Stilled stay away.

GitHub runs `npm test` against a fresh Postgres on every pull request
(`.github/workflows/test.yml`), so check that it passes before merging.

The browser tests need Playwright's Chromium once (`npx playwright install chromium`), or
set `CHROMIUM_PATH` to a Chrome or Chromium that's already installed. Set
`TEST_SERVER_LOG=1` to see the game server's own output while the tests run.

## What's in the repository

```
server/index.js           Web server: game files, login API, game connection
server/auth.js            Sign-up with invite code, login, sessions
server/world.js           The island core: loop, snapshots, messages, saving
server/systems/           One file per feature (players, gathering, crafting, fires,
                          lanterns, the Stilled, tides, bugs, chat, the Sleeper...)
server/mobs/              Creatures: the engine (index.js) and one file per kind
server/minigames/         The fishing minigames: the engine (index.js) and one file per game
server/content/           Default journal, tide, bug and request content, by topic
server/store.js           Database access (Neon), or in-memory for testing
server/shared/world-gen.js Island shape, object placement, survival rules
                          (used by both the server and the browser)
public/index.html         Login screens, HUD and styles
public/js/                The browser game, one file per part (drawing, controls, map, recipe
                          book, settings...), joined into /game.js by server/client-bundle.js
public/net.js             Connection to the server, smoothing other players
db/schema.sql             Database tables (already created on Neon)
tests/                    npm test (server, tests/server/) and npm run test:browser
                          (tests/browser/); helpers/ starts servers and test players
.github/workflows/        GitHub Actions: npm test on every pull request
render.yaml               Render setup
docs/HANDOFF.md           Design decisions and status, for picking up work later
docs/roadmap/             The plan for the 5 km world: design, contracts, one file per task
scripts/roadmap.js        Prints the task board (npm run roadmap)
scripts/export-models.js  Exports the island's models into public/gallery/models.bin
                          for the model gallery (/gallery, public/gallery.html)
```

Working on the expansion? Start at `docs/roadmap/README.md` and run `npm run roadmap`.
