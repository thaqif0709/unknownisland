# Unknown Island: handoff notes

Everything decided so far and where the build stands, so a new session can
continue without re-explaining. Secrets (database URL, invite code) are
deliberately not written here; they live only in Render's environment settings.

## What this is

A 3D survival browser game in an inked illustration style, no game engine:
plain HTML/CSS/JS with three.js r128 for rendering. (Style history: watercolor,
low poly, soft and cute, pixel-art previews; Thaqif then chose a neo-traditional
tattoo/illustration look from a reference image: thick dark ink outlines, flat
three-tone cel shading, muted earthy palette on cream paper, curly swirl clouds.)

Rendering: toon materials with a 3-step gradient; the scene is drawn once for
colour+depth and once with MeshNormalMaterial, then a full-screen pass inks
depth jumps and normal creases (`inkMat` in public/js/020-ink-pass.js). The sea is drawn
into the normal buffer in pure red so the shoreline gets a line. Tiny
decorations (flowers, tufts) have depthWrite off and are hidden from the normal
pass so they stay as uninked dabs; swirl clouds are canvas sprites with their
own outline.

Characters are humanoid frogs (head from Thaqif's character sheet: green, spotted,
bulging orange-ringed eyes, long smile) wearing only a simple hooded cloak, part
wizard, part wanderer: a long ragged robe with a rope belt and a patch, wide
sleeves, a hood with a drooping tip, and bare webbed hands and feet. The cloak
colour identifies the player (`CLOAKS`). Feet sit at y=0 and everything stands on
`groundAt()`, which follows the drawn terrain triangles rather than `heightAt()`.

Sky: east is +x and north is -z. The sun rises in the east, passes slightly
south (`SUN_TILT`) and sets in the west; the moon is opposite. Shadows follow
whichever is up. Dawn and dusk (051) blend a golden-hour palette
(`goldLow/Mid/Top`, clouds `goldLit/goldShade`) within 0.1 of a day of
sunrise/sunset; the moon by day is drawn additive and pale (390, `dayMoon`). At night 390's `nightDark` darkens
`skyCol` (so fog and the horizon mist), rain's grey, the hemi and moon light (with the phase). Also: varied swirl clouds, a mist band around the horizon,
the catchable glowing bugs shining at night (170: a halo in 050's `glowLayer`, drawn after the ink pass, and a small light for a firefly), inked smoke puffs over fires, curling wave crests off the
shore, and per-id shape variation for trees (round/tall/wide/forked, pine
tiers), bushes and lumpy stones. Settings has a Graphics option (Auto/High/Low;
Low = device pixel ratio 1, no shadows, depth-only outlines).

Survival rule change: hunger and thirst only drain while the player is moving
(server-side; moving = client flag or any real position change). Standing
still costs nothing; night cold still hurts.

The game started as a single-player prototype
(Castaway, https://claude.ai/artifact/67m4EsRbAwp9zuvBU89AD7) and is now a
private, persistent multiplayer island for Thaqif and friends (about 2 to 10 players).

Thaqif is technically curious but not a full-time developer: explain plainly,
don't assume command-line fluency, and build in playable stages.

## Build order and status

1. **Shared live island**: done. Players see each other move (≈12.5 Hz snapshots,
   interpolated 150 ms behind) and share object state, fires and time of day.
2. **Accounts and persistence**: done. Sign-up with invite code, login,
   30-day sessions, saving to Neon every 30 s, on disconnect and on shutdown.
3. **Catch-up when the island wakes**: done (it was a small addition to step 2).
4. **Polish**: partly done (name tags, online list, reconnect with backoff).
   Still open: chat bubbles or emotes.
   Phone controls (index.html `@media (pointer:coarse)`, the stick in 300-recipe-book-and-settings.js):
   `#touchUi` covers the screen with `.tPad` (Act, attack, jump, drop in an arc at the bottom
   right) and `.tMenu` (icon buttons along the top, or a row under the map held upright; the
   settings cog is moved into it). The stick rests faintly bottom-left; past 1.3x its ring
   `joy.run` sprints, and let go in the Auto-run box (105 px above) `joy.lock` keeps you running
   ahead until the left side is touched, a panel or chat opens. The Run button is gone (hidden).
   The phone look is see-through (a second `@media (pointer:coarse)` block, "phones, calmer"): the
   HUD's stat names become icons (CSS masks on `.stat span`, picked with `:has(.b-…)`), and
   `public/js/306-phone-hud.js` sets `html.panelup` while any `.panel` is open (the touch buttons
   and stick hide) and `html.nodread` while dread is 0 (its bar hides). Held sideways the dialogs
   are sized to `100dvh`: the map beside its legend, the journal's tabs scroll, bag slots shrink;
   `.keysOnly` (key bindings in settings) is hidden on phones. `tests/browser/touch-controls.test.js`
   checks the buttons and every dialog fit, both ways up.
   Full screen: Settings' switch (`public/js/307-full-screen.js`, the Fullscreen API, `prefs.fullscreen`)
   comes back on the next tap only after a reload or the page was hidden and shown again; leaving
   it on purpose keeps it off. iPhones can't do it from a page, so the page is also an installable
   app: `public/manifest.webmanifest` (display fullscreen), `public/icons/` (drawn frog icon, PNGs
   rendered from an SVG) and the apple- tags in index.html; the server serves `.webmanifest`.
5. **Content added after v1**: flora sizes and growth, tree/bush/rock species by
   biome, decorative flowers by biome, ore rocks and dig patches, tools and
   recipes (recipe book, B), sprint with energy/exhaustion, settings (Esc) with
   key rebinding.

Deploy status: live at https://unknown-island.onrender.com (Render service
`unknown-island`, id `srv-datju8vavr4c73drnjb0`, free plan, Singapore), deploying
automatically from `main`. Env vars are set in Render.

## Key decisions

- **Server is authoritative.** It owns time of day, fires, object states and
  player stats, and validates every action (distance with a latency slack,
  resources, costs, cooldown). Clients move themselves locally and report
  position; the server rejects impossible jumps and sends a correction.
- **World model: catch-up simulation.** The server doesn't need to run 24/7. When
  the first player joins after a quiet period it computes the elapsed time since
  `islands.last_tick_at` and fast-forwards (`advance` in `server/systems/time.js`):
  clock and day counter, fire fuel, coconut/berry refills, tree and rock regrowth.
  Regrowth depends only on the final day number, so any length of downtime is O(1).
- **Offline characters vanish.** Stats and inventory freeze until the player returns;
  they reappear where they logged off.
- **Accounts:** username + password (bcrypt). First sign-up needs the invite code
  (`INVITE_CODE` env var). Session tokens are random; the database stores only an
  HMAC of the token keyed by `SESSION_SECRET`. Logging in elsewhere kicks the old
  connection.
- **Multiple islands later:** the schema and `Island` class are keyed by island id;
  everyone joins island 2 (`DEFAULT_ISLAND` in `server/index.js`).
- **Death:** you drop, see how long the island has lasted, and wake up on the beach
  with starting stats and empty pockets.

## Changes from the prototype (deliberate)

- **Object placement no longer shares an RNG with mesh building.** The prototype drew
  leaf angles etc. from the same RNG as positions. Now `generateObjects(seed)` in
  `server/shared/world-gen.js` draws only positions/sizes; the client seeds visual
  details from each object's id. The layout therefore differs from Castaway's, but
  is stable for this island. **Never change the placement order or tests for an
  existing island**, because `world_objects.obj_id` is the index in that list.
  The tests read the island's **natural ground** (`rawLandingHeightAt`), never ground levelled
  for a building (`landingHeightAt` with the Cooking Shelter's pad): placement is rejection
  sampling, so one try landing differently shifts every id after it. From 8 to 9 October 2026 it
  did read the levelled ground (with `settlement` on), which renumbered the live island's forage
  (465 things from the first mushroom on; its trees, rocks and bushes happened not to move);
  migration 0014 moved what was saved then onto the natural-ground ids (matched by type and
  spot), using `generateObjects(seed, { levelled: true })`, which exists only for it (and 0015).
  Only island 2 (`DEFAULT_ISLAND`) was ever played on that layout, so 0015 puts back what 0014
  moved on any other island (island 1, kept but never loaded). Lanterns
  (`generateLanterns`) and carvings read the natural ground too.
  `tests/server/layout-stable.test.js` checks that the settlement flag moves nothing.
- **The server sends the object list** in the welcome message instead of each client
  generating it, so a floating-point difference between browsers can't make ids
  disagree.
- **Rocks regrow** after 3 in-game days (`RULES.ROCK_REGROW_DAYS`). The prototype
  never regrew them, which would slowly strip a persistent island of stone.
- **Fire lights use a pool of 4 point lights** assigned to the nearest lit fires,
  instead of one light per fire.
- **three.js is served by our own server** (`/vendor/three.min.js`, npm package
  `three@0.128.0`) rather than cdnjs.
- Starting a second fire within 1.4 units of another is refused.

## The big island (island 2)

The island was enlarged from radius 36 to about 170 (roughly 300 units across).
It is a new island row (id 2, seed 11, created by `store.migrate()`); island 1's
data is kept but unused. `heightAt` in world-gen has a coastline with coves and
headlands, rolling land, seven hills (the big hill in the north) and four spring
basins (`SPRINGS`; the main one is south of the big hill). `biomeAt` gives sea,
beach, meadow, forest, highland, peak or spring, and placement/species/decor use it.
About 2,000 objects; `generateObjects` uses a spatial hash and is cached.

The client streams the world in 32x32 chunks around you: terrain within 4
chunks, props within 3, flowers within 2. Each object's meshes are merged per
material (`bake`) to keep draw calls down. The layout comes once from
`/api/world` (gzipped, ~28 KB); the welcome message only carries non-default
object states. The sea, clouds and fireflies follow the camera.

## Narrative systems (from the narrative brief)

Built so far (non-progression systems only; quests/story progression are being
planned separately by Thaqif):

- **Phase 1, fog and dread (done).** Fog is one shared rule, `fogAt()` in
  world-gen, used by the server (dread, gameplay) and client (drawing). It always
  sits over deep sea; at dusk a "front" rises from the sea, filling low ground
  first (normal night: up to ~7.5 height, hills stay clear); fires cut clear
  circles (radius = warmth x 1.4). The client builds a 64x64 fog map around the
  focus point (4-unit cells) every 0.25 s and the ink shader reconstructs each
  pixel's world position to draw fog as tint + stipple + cross-hatching; ink lines
  dissolve into dots in fog. Dread (0-100, saved in `island_members.dread`) rises
  in fog, darkness and solitude and falls near fire, in daylight, with friends and
  when eating (`RULES.DREAD`). The night's own part (fog, dark, alone) only takes it
  up to `DREAD.UNEASE` (40; `UNEASE_DROWN`/`UNEASE_FOGSTORM` on those nights), so the
  dark can be explored; Stilled nearby, the cave Dark and events go past it (players.js). The shader's `dread` uniform drains colour, spreads
  stippling, trembles and blows out lines, and creeps ink in from the edges. At
  high dread the client shows phantom frogs and plays footsteps/whispers (Web Audio,
  toggle in Settings). `Island.knock(p)` knocks a player down (health, dread,
  half the inventory into a sack saved in the `drops` table; anyone can pick it up).
  The Stilled call it.
- **Phase 2, the Stilled (done).** Server-side (the mob kind `server/mobs/stilled.js` since P5,
  tuning in `RULES.STILLED`): at night they spawn in fog 22-42 units from players
  (2 per player, +1 if alone, +1 if dread > 70, max 12, doubled on Drowning
  nights), never in plain sight. Clients send which way the frog faces with position; a
  Stilled inside any frog's facing cone (not the camera's, since UI-11) (±0.85 rad, 60 units) is frozen. Unwatched,
  it walks (2.4 u/s) toward the player it has noticed (notice radius grows with
  dread and solitude), only through fog >= 0.35, so light and clear air stop it.
  Reaching you knocks you down (20 s cooldown) and it vanishes; they fade when
  their spot clears. Being within 15 units raises dread. Client draws them with a
  shader that writes alpha 0 into the colour target; the ink pass sees that and
  leaves them as flat pale negative space with only a little fog stipple.
- **Mobs (P5, done).** Every creature runs on one engine, `server/mobs/index.js`
  (`island.mobs`): each kind is a file in `server/mobs/` with a state machine
  (`states`, one runs per mob per tick and returns the next state), optional
  `tick` for the whole kind, hp, `weak` multipliers by damage tag, `onTouch`,
  and `telegraph()`s (a circle, line or cone warning, drawn inked on the ground
  and draped over the terrain, `135-mobs.js`). The Stilled moved onto it
  unchanged (`tick` = fade and spawn, `stalk` = the old movement and knock;
  their helpers `fogHere`, `watched`, `isAlone`, `knock` stay in
  `systems/stilled.js`). The snapshot's `s` list became `m`
  (`[id, kind, x, z, face, state, extra]`). The browser draws each kind from
  `public/js/mobs/<kind>.js`; the client bundle now joins a part's folder right
  after it. `dummy` (a straw dummy that marks a circle where you stand and slams
  it 0.9 s later) is the test mob: `/spawn dummy` for admins. Details in
  CONTRACTS.md section 8; tests in `tests/server/mobs.test.js`.
- **Minigames (P8, done; shown to players with P7's `fishing` flag).** Five short games
  the server sets and checks (`server/minigames/`, `island.minigames.start`): trivia (from
  the `fishing_trivia` table, 40 questions seeded from `server/content/trivia.js`), untangle
  the line (rotate pipe pieces; the server checks the line actually connects), ripple
  memory (repeat the carving marks), pull and ease (keep a marker in a drifting zone; the
  page and the server run the same fixed-step physics from `server/shared/minigame-sim.js`,
  and the server replays the button changes the page reports, so it can't be faked short
  of actually playing well) and read the water (spot three differences). Answers stay on
  the server; late, early, malformed or abandoned answers lose. Each game's `solve()` is
  only for tests (the `minigame` test command). The pull controller in `solve()` keeps the
  marker in about 86%+ of the time on hard, which is why hard asks for 70%. Admins:
  `/minigame <type> [easy|medium|hard]`. Tests: `tests/server/minigames.test.js`,
  `tests/browser/minigames.test.js`.
- **Climbing and gliding (P9, flag `travel`, on since 30 Sept).** `WG.climbAt` is
  real: the tall palms (`climb: true` from `generateObjects`) and cliffs (slopes steeper
  than `RULES.TRAVEL.CLIFF_SLOPE`). `public/js/385-climbing.js` holds the climb state
  (`climb`: a trunk with an angle round it, or a cliff you move over the face of) and
  `glide`; `stepHop` skips physics while climbing and, with travel on, tracks the height
  in the air against the sea (`hop.abs`), so falling off a cliff is a real drop and a glide
  sinks at `GLIDE_FALL` while its drift (`hop.fwd`) carries you. With travel on, cliffs
  can't be walked up and you slide down them unless holding on. Energy comes from
  `stepEnergy`'s new `drain`, the same number on both sides. The server allows the glide
  speed, shows the pose (the snapshot's 9th value, after W9's cave) and a height up to `MAX_HEIGHT`.
  (Flag `headlook`, 124-head-look.js: your frog's head turns and tilts to look where the camera
  does, applied last in `finishPose`; the angles go out in `pos` as `look` and come back as the
  rows' 10th and 11th values, so friends see it.)
  Poses: `poseTravel` in `120-castaways.js`. Space on a trunk lets go (`startCharge`), and
  holding it on the way down glides. With `jumpclimb` (on) `tryGrab` only catches hold in the
  air (a hop, a leap or a glide into it; 390 calls it while leaping too) and stops the jump
  there; walking into a trunk or cliff only stops you, and `climbHintAt` toasts "Jump at it to
  climb" (at most every 20 s). After letting go there's 0.6 s before you can grab again (still
  holding W). Without the flag, walking into one grabs it as before. Tests: `tests/server/travel.test.js`,
  `tests/browser/travel.test.js` (runs the page small and on Low graphics: the server spends
  climbing energy by the clock, so a slow headless page would run out halfway up).
- **Creative mode (admins, for testing; no flag, `/creative` in chat).** `setCreative` in
  `players.js` sets `p.creative` (not saved) and sends `mode`; `/normal` puts you back on land
  (`safeSpot`) if you're over the sea or the Veil. With it on, `pos` may carry `pose: 'fly'`: up
  to `RULES.CREATIVE.FLY_SPEED`, over deep sea and the Veil, shown to others as pose 3 (drawn
  like a glide) up to `CREATIVE.MAX_HEIGHT`, and no energy cost. `public/js/387-creative.js`:
  double-tap Space (or the Jump button) toggles `flying`; `flyStep` moves you from the loop
  instead of walking, keeping an absolute height (`flyAbs`); sinking onto land lands you. The
  camera follows that height straight while flying (`camLift = hop.y` in `390-loop.js`; smoothing
  it against the ground racing by below made the view bob over every bump). In creative mode
  `updatePlayers` keeps health, hunger and thirst at 100 (no drain, no starving, cold or freezing),
  and `combatGuard` answers 'immune' to every blow (combat flag or not), so `damagePlayer` and
  `knock` leave you alone. `/tp name` (or `#number`, creative only) calls `teleportTo(p, q)`: a
  step behind them (or on them, when that step is sea or the Veil, or they're in a cave, which
  you join), off any raft, with a `correct` carrying `under`.
  Map jump (admins): the welcome carries `admin`; double-clicking (or double-tapping) the big map
  (`295-map-controls.js`) sends `{ t: 'mapjump', x, z }`, which `players.js` answers for admins only
  (`isAdmin` in `util.js`, shared with chat): there with a `correct`, refused onto open sea unless creative.
  Tests: `tests/server/creative.test.js`, `tests/browser/creative.test.js`.
- **The White Ram (C6, flag `region-teeth`, off; the Teeth's boss).** See the Teeth's pack below.
- **The Hanging Mother (C4, flag `region-wood`, off; the Wood's boss).** See the Wood's pack
  below. Bosses now may have `kinds` (their own helper mobs, registered with the mob engine),
  `onAppear(island, b)` and `onGone(island, b)` (after a wipe, leaving or being beaten).
- **The Tidewife asleep (S0, flag `settlement`, off).** `RULES.BOSSES.DORMANT.tidewife` puts her
  on the west shore (-187, -12) from the start: the welcome's `dormant` list says where, and
  `public/js/398-dormant-bosses.js` draws her own model there in a still pose (sunk in the sand,
  claws tucked, lanterns cold, a flicker now and then at night) whenever she isn't fighting, and
  lower and broken (no kelp or sail) once beaten. Asleep her sail still sways in the wind (`sailInWind`,
  only within 160 m), and while she lies there her hull is solid: her model's points that stand out of the sand mark 1 m
  cells, each a small circle in `UI.blockers`, which the walk in 390-loop.js pushes you out of like rocks. E beside her sends `{ t: 'boss-wake', id }`
  (`island.bossWake`): before her time it only says so; while the Landing's last quest
  (`landing_wake`, condition `{ type: 'wake', boss }`) is carved, one `WAKE_ITEM` (lamp oil)
  answers it, the chain calls her (`bossWakeNext` makes her come woken) and she appears where
  she lies; with a dormant boss the tide (`appear.when`, `leaves`) doesn't matter, and a wipe
  (everyone gone from the arena or down) sends her back where she lay, `woken` false, to be lit
  again. With the flag, the Landing's chain is `settlementRequests` in `server/regions/landing.js`
  (and its stone hint `settlementBossHint`): `landing_fires`, `landing_shelter`, `landing_hum`,
  `landing_dig`, `landing_wake` (draft 5: things to do, not waits). Their kinds (sleeper.js, rules in
  `QUEST.DEFEND/SHELTER/HUM/DIG`): `defend_fires` (two lit fires near the shore stone start `req.ev`,
  not saved; Stilled spawned with `quest: true` come out of the surf by day and `rush` the nearest
  event fire, mobs/stilled.js, `questDouse` on reaching it; a fire out ends it, `questDefendEnd`),
  `shelter` (a frog with `p.indoors` near the spring stone), `hum` (2 frogs wake `req.hum`: three
  stones, a tune `seq`; `hum-touch` in order within WINDOW s, the browser plays the tune) and
  `bell_dig` (`req.dig`: a spot and three stakes by the wreck; `bell-dig` with a shovel in hand
  washes up the bell, `data.dug`, and ringing it completes the step at any tide, sending `ebb` so the
  browser lowers the sea for EBB s). The browser side is 405-landing-quest.js. A quest step whose key
  left the line since it was carved is re-picked (`sleeperCheck`). Quest steps keep their own time (`RULES.SLEEPER.QUEST`): the next
  is carved NEXT s after one is answered (`sleeperCheck`, not at dawn); TIME 0 means no deadline
  (with TIME > 0 a step gets `endsAt`, the stone shows `ends`/`of`, and a missed step comes back
  AGAIN s later). Two older conditions (no longer in the line) place their finds as washups with `data.quest` (`questPlace`,
  cleared by `questClear` when the step ends), which `takeWashup` hands to `questTake` first:
  `collect_order` (the sea glass near its stone, picked up in order; a wrong one resets and
  re-washes them) and `ring_at` (the bell beside the sleeping Tidewife, only at the lowest tide;
  it sends `bossfx 'stir'` so her lantern flares). In the browser the quest's bell stands in a shallow
  pool (160-tides.js `bellPool`, set each frame by `tidePool` from 390) that fills with the tide and is dry
  once `Caves.tideLevel` is at or below `QUEST.LOW_TIDE`, exactly when the bell can be rung. With the flag the ridge stone stands at
  `QUEST.RIDGE` (up the west shore from the Tidewife, called the watch stone there: the view's `name`, its key stays 'ridge'). In the browser (180, 270, 290) a new carving is announced to
  everyone and its stone glows (a sprite) and rings on the map until you read it (kept in
  localStorage `unknown-island-read`). Answered quest steps call `island.settlementStep(key)`
  if S1/S4 have defined it. An admin's `/bossclear <id>` (`island.bossForget`) clears a boss left over from testing: its mob
  removed, its saved row deleted (`store.deleteBoss`), clients told `state: 'gone'` (or `'dormant'` for
  one that sleeps in the world). An admin's `/questreset` (`questReset`) starts the quest over for the beta: the Landing chain back to
  step 1 carved now, and the Tidewife's saved state deleted (`store.deleteBoss`), so a beaten one sleeps on
  the shore again (clients get `state: 'dormant'`). An admin's `/worldreset confirm` (`island.worldReset`,
  `server/systems/worldreset.js`) starts the whole island over: the loop stops, players are cleared
  (so leaving saves nothing), `onReset(wipe)` (set in `server/index.js`'s `loadIsland`) swaps the cached Island
  for one that loads after the wipe (so a join in the meantime waits for it), they're sent `kicked`, and after the queued save `store.resetIsland(id)` deletes
  every island-keyed row (members, objects, fires, lanterns, finds, washups, notes, cloak, events, drops,
  chunk days, regions, bosses), resets the `islands` row and every player's `seen_intro`. Test: `tests/server/worldreset.test.js`. Tests: `tests/server/tidewife-dormant.test.js`,
  `tests/browser/tidewife-dormant.test.js`.
- **The village site (S1, flag `settlement`).** `WG.SETTLEMENT` (world-gen.js) is a fixed site on the
  Landing's north-east cove at (92, -76), the sea 21 m north (`sea`, the way to the water): the fire in the middle, six seats, six lantern posts placed about it (not a ring: the
  village's edge is only felt, as the fog-free area) with `bunting` (strings of fairy lights between posts, from Home: one, on the lean-to side), the
  lean-to and the trophy post (behind the flag `trophy`, off since 2026-10-08 until it's redrawn; the driftwood pile was taken out) (and spots kept for S2/S5/S6: table, store, and the dock at the waterline 20 m north).
  `server/systems/settlement.js` keeps `island.settlement = { stage }` (saved in `islands.settlement`,
  migration 0012), starting at `campfire`; `settlementStep(key)` (called by sleeper.js when a quest
  step is answered) opens the stage `RULES.SETTLEMENT.STEPS[key]` names (watch → camp, glass →
  settlement, bell → village), the Tidewife beaten makes it `home` (onTick), and `/questreset` puts it
  back to campfire. From camp the central fire is an entry in `island.fires` with id
  `RULES.SETTLEMENT.FIRE_ID` (-1) and `eternal: true`, so warmth, fog, cooking, buckets and the map all
  treat it as a fire; burning down (time.js), douse penalties (sleeper.js, overnight), the fog
  swallowing a lantern (lanterns.js), fires_dawn counts and saving all skip it, and E with wood says it
  needs none. The village grows with its stage: `RULES.SETTLEMENT.SIZE[stage] = [safe, cleared]`
  (Camp 10/14 m up to Home 26/30 m). Inside `safe` (`atVillage`) `villageLights()` keeps the fog off
  (lights()), `inLight` is true, dread only falls and you're warm (players.js; the HUD says "Warm in the village",
  `UI.inVillage` in 399); within `cleared` the seed's trees, rocks, bushes, ore and dig spots
  get `gone, cleared` state (`clearSite`, at load, on chunk loads and on every stage change, sent as
  `objs`), their own state kept in `o.wasState` and saved instead, and given back when the village
  shrinks (a reset) or the flag goes off. The lantern posts spread out with it (`LANTERN_SPREAD`). Messages: welcome `village: { stage }`,
  `{ t: 'village', stage, why }`. Browser: `public/js/399-settlement.js` draws each stage (rebuilt on
  change; lamps kept out of the bake so they glow), puts its buildings in `UI.blockers`, offers the
  seats through `UI.floorAt` and `UI.seatSnap` (380-jumping.js: V by a seat sits you on it facing
  the fire), and marks the map once you've been within the ring (localStorage
  `ui-village-seen-<island>`). The lamp posts join the fires' light pool (`UI.villageLamps`, 390-loop.js
  gives the nearest lit things a real light) and lay a warm pool on the ground at night; sitting on a
  seat (`hop.floor` above .2) poses the frog with its legs hanging (`av.bench`, 120-castaways.js).
  Admins: `/village <stage>`. Tests: `tests/server/settlement.test.js`,
  `tests/browser/settlement.test.js`.
- **Build projects and the storehouse (S2, flag `settlement`).** `server/content/projects.js` lists the
  projects (id, name, `spot` in `WG.SETTLEMENT`, `cost`, `unlocks`): the Fishing Dock (250 wood, 80
  stone, 40 coir rope; `spot: 'dock'`, at the waterline) and the Cooking Shelter (120 wood, 40 stone, 20
  clay; `spot: 'table'`, east of the fire). `island.settlement` also keeps `projects[id] = { have,
  givers: { playerId: { name, n } }, built, builtDay }` and the storehouse `store: { item: n }`, all
  saved in `islands.settlement`. Messages: `{ t: 'project-give', id }` gives everything you carry that
  it still needs (within `RULES.SETTLEMENT.PROJECT_REACH`), and the last of it builds it
  (`projectBuilt`: a toast naming the givers); `{ t: 'store', item, n, put }` moves items in or out of
  the storehouse (within `STORE_REACH`); every change broadcasts `{ t: 'village', stage, projects:
  [{ id, have, need, built, givers }], store }` (the welcome's `village` is the same).
  The built dock is walkable: `WG.dockDeckAt(x, z)` gives its deck's top (`RULES.SETTLEMENT.DOCK_DECK`:
  the footprint along and across it, the top over the sea, and the step up from the sand). The server
  (`players.js` `onDock`, once `projectBuiltOn('dock')`) lets you stand there over deep water (onPos,
  safeSpot, /tp); the browser asks `UI.dockAt` (399-settlement.js) in `floorAt`/`dockTop`/`onDeck`
  (380-jumping.js): a floor over the ground you're drawn on (`max(ground, -0.75)`), no wading and
  jumping allowed up on it, and 390-loop.js lets you walk there. Put down over deep water on it (a
  rejoin, /tp) you're on the deck, never under it. The props on it (and the gutting table and lamp post at its shore end, and the boat alongside: a chain of circles, no top) are `UI.blockers` with a `top` and a
  `base` (heights over the sea: `K.block(x, z, r, top, base)`), so you can jump over them and wade under. Air heights while travelling are kept
  against that same clamped ground (`travelGround`), so you land on the deck where you see it. Other lanes ask
  `island.projectBuiltOn(id)` (S5 meals, S6 the dock). A site is staked out (`projectOpen`, `open` in
  the village message) once its `villager` (content/projects.js) has arrived (villagers.js
  `villagersStake` says so), or anything's been given to it, or it's built; until then nothing
  is drawn there and E gives nothing. Coir rope (`rope`, flag `settlement`): a recipe,
  1 coconut makes 2. Browser (399-settlement.js): each site as stakes (no signboards since 2026-10-08:
  the prompt beside a site, `projTag`, shows its live totals), the building once built (the dock's jetty and the shelter; S6 makes the dock
  something to stand and fish on), the storehouse from the start (`PROJ_MODELS.store`: a storage hut on
  stilts set back from `WG.SETTLEMENT.store`, the chest you open with E out in front of it, at the spot
  itself, so `STORE_REACH` is unchanged), and the storehouse panel
  (`UI.panels` 'storehouse'). E reaches them through a new client hook, `UI.acts` (230-actions.js asks
  each before anything else). The Hidden Pages read the costs from `/api/hiddenpages` (`projects`).
  Admins: `/build <project|all>` finishes projects at once (the admin as giver), `/unbuild <project|all>`
  puts them back to empty sites (`projectForce`).
  Each project's model is a function in `PROJ_MODELS` (between the `// ---- project models` markers in
  399), so `node scripts/village-models.js [out.html]` can cut them out, with the 030 materials and the
  boss kit, into a standalone page to orbit them outside the game. Keep new models inside the markers.
  Tests: `tests/server/projects.test.js` and the S2 test in `tests/browser/settlement.test.js`.
- **Villagers (S3, flag `settlement`).** `server/content/villagers.js` lists them (Hob the Cook,
  Rivet the Tinkerer, Wade the Fisher, Reed the Musician, Fen the Wanderer: id, look as indexes into
  `RULES.LOOKS`, name-tag colour, the quest step that brings them, and where they work) and their lines
  (`who`, `when: { part, weather, stage, did }`, `text`; the most specific match wins, never the same
  line twice running). `server/systems/villagers.js`: `settlementStep(key)` calls `villagersArrive(key)`
  (and the Tidewife beaten, `'home'`), who walks up from the shore; who has arrived is saved with the
  village (`island.settlement.arrived`; an old save works it out from the stage). Their day is
  `RULES.VILLAGERS.DAY` (`villagerGoal`): asleep in the lean-to (side by side, one to each of its five beds, 0.9 m apart:
  `villagerLeanto`; by the fire before it's built), up,
  work, a meal on the seats, work, the evening at the fire; rain and storms send them under the
  Cooking Shelter or the lean-to, a fog storm to the seats, and `villagersCelebrate()` (a project
  built, the Tidewife beaten) round the fire for `CELEBRATE` s. So they never move as one, each keeps
  the day up to `LAG` behind, walks at their own pace, and on a new goal waits `NOTICE` s before
  setting off (`v.wait`, `v.goalKey`). The village's lights (399: `village.lights`, the lamp posts each
  with their own glass material, the fairy lights, the trophy's eye and the fire through
  `UI.villageFireLevel`, read by 390) come on when it's dark (`villageDark`: night, rain, a fog storm)
  and go out by day, each at a random moment within `LIGHT_SPREAD` s; `UI.villageLamps` gives only the
  lit ones to the light pool. They're stepped about four times a
  second (walking round the fire, not through it) and sent as `{ t: 'villagers', list: [[id, x, z,
  face, pose]] }` only to players within `RANGE` of the village; with nobody near they just appear
  where they should be. Who they are comes in the welcome (`villagers`) and `villager-roster`.
  `{ t: 'villager-talk', id }` picks a line and sends `villager-say` to everyone within 40 m; talking
  stops them and turns them to you for `TALK` s. They're not mobs: nothing can hit them (Q19).
  Admins: `/villager <id|all|none>`. Browser (399-villagers.js): `makeCastaway(look)`, a name tag in
  their colour (no map dot), walk/sit (`av.bench`)/sleep (`av.sleeping`)/dance poses, and a little action of their own at work
  (pose `work`, or `play` for the Musician on a log: `villWork`, with music-note sprites; the Wanderer walks
  `villagerWanderSpots`, stopping `WANDER` s at each), chasing the
  sent positions at a little over walking speed, and E through `UI.acts` (ahead of the village's own E
  when they're nearer than the storehouse or a project's site). Tests: `tests/server/villagers.test.js`
  and the S3 test in `tests/browser/settlement.test.js`.
- **The Tidewife (C1, flag `bosses`, on; the Landing's boss).** `server/bosses/tidewife.js`:
  called by the Landing's chain (`region: 'landing'`, `next: 'stair'`), she appears on the east
  sand (140, -40) when `Caves.tideLevel` is below -2.5 and leaves whole once it's rising past
  -1.5 (`leaves`). `adjust`: kelp (until 40 fire damage burns it) lets 35% through, her shell
  60%, her eyes while she's in `rear` 250%. States stalk, claw (cone), throw (circle, plus
  `bossfx 'wreck'` for the flying beam), rear (crash around her, `bossfx 'slam'`), recover;
  phase 2 below half: quicker, throws at anyone, rears more. Trophies `tidewife_eye` and
  `tidewife_shell` (journal, flag bosses); the `tide_shell` patch (wade at walking speed; the
  Stilled notice you from 6 m further). Look: `public/js/mobs/tidewife.js`. The boss system
  now also counts everyone in the arena when a boss falls. Her model is the "Hero Boss Lab" V15
  study's `tide()`, part for part (wreck carapace and hull planking, flaring ribs, a bow face,
  four leg pairs with iron bands, claws of hull and wreck beams that turn about their shoulders,
  lantern eyestalks that stretch when she rears, the whole ruined deck, moss, rot, fungus,
  barnacles, the torn sail with its lashings, and her drips, salt mist and shore flies); one point
  light for both lanterns. It's baked into a mesh per material except the parts that move
  (claws, eyestalks and lanterns, kelp, sail, effects). The studies' helpers (`def`, `limb`,
  `taperTube`, `plank`, `jointChain`, their palette as toon materials) and their living effects
  (motes that drift, fall or rise and wrap between 0 and 10.5 m, fireflies; kept out of the ink
  pass and dropped when their boss leaves the scene) are `BK` in `public/js/mobs/boss-kit.js`.
  Tests:
  `tests/server/tidewife.test.js` (6), `tests/browser/tidewife.test.js`.
- **Bosses (C0, flag `bosses`, on).** `server/systems/bosses.js` and `server/bosses/` (one
  file per boss: a mob definition plus region, next, hp, appear, phases, trophy). A finished
  chain's `summonBoss(region)` calls its boss; it appears when `appear.when` holds, at x, z.
  Frogs within `BOSSES.ARENA` take part and scale its health (`PER_FROG`); phases by health;
  nobody standing for `WIPE` s: it leaves whole and returns after `appear.cooldown`. Beaten:
  trophies (journal keys) for everyone who fought, the chain's `bossDay`, `openRegion(next)`,
  an echo for latecomers (`boss-echo`). Saved in the `bosses` table (migration 0010) so a
  restart resumes a fight. The practice boss (the Straw Giant, `/boss practice` for admins)
  is the test. Browser `public/js/396-bosses.js` (health bar, map mark, camera shake, echo)
  and `public/js/mobs/boss-practice.js`. Tests: `tests/server/bosses.test.js` (5),
  `tests/browser/bosses.test.js`.
- **Rafts and zip lines (P10, flag `rafts`, on).** `server/systems/rafts.js`: a raft item set
  on deep water (`raft-place`), boarded by up to `RAFT.SEATS` (`raft-board`); the first aboard
  paddles (`raft-steer`), the server moves the raft (`RAFT.SPEED`, a river's `CURRENT` in the
  wider world, stopping aground) and seats the riders; `raft-off` steps onto ground within
  reach. Zip lines: a kit, `zip-tie` at the top then at the bottom (length, drop and clearance
  checked; the setter hears `zip-post` with the waiting post for the browser's blueprint, and `zip-cancel` (G) pulls it up), `zip-ride` from the top post at `ZIP.SPEED`. While riding (`p.ride`) `players.js`
  ignores your position. Saved in `islands.rides` (migration 0009). Browser
  `public/js/394-rafts.js`: raft and line models, the ride (`UI.ride`, used by the loop and
  jumping), E (`UI.rafts.act`), prompts. Tests: `tests/server/rafts.test.js` (6),
  `tests/browser/rafts.test.js`.
- **Fishing (P7, flag `fishing`, on).** `server/systems/fishing.js`: `cast` (a rod in hand;
  the bobber lands `CAST.MIN`-`MAX` m out by how long E was held, in the sea or a spring's pool),
  a bite after `BITE.MIN`-`MAX` s (sooner at night, in rain, on a rising tide, at full moon,
  with bait, which the bite takes), `hook` within `HOOK` s, then P8's minigames by rarity
  (`FISHING.GAMES`; rare: two); landed: bag, journal, rod wear; lost: the line snaps (`SNAP`
  uses). Walking `REACH` m off, putting the rod away or being knocked down reels in. A friend's
  `fish-help` adds `HELP` s (`minigames.extend`). `cookFish` (asked first by `fires.js`, before the pot or wood) turns a raw
  fish into `cooked_fish`. Fish in `server/content/fish.js` (silverfin, pool minnow, lantern
  fish). Browser `public/js/393-fishing.js`: hold the left mouse button or E to charge (ring; a rod in hand turns the click from attacking to fishing), a line and bobber hanging from a rod not cast (`dangles`), and on a bite splash rings, a "!" sprite and a pulsing tag, bobbers and lines for
  everyone, the bite tag, the reeling pose, the rod model (`UI.heldModels`) and icons. Tests:
  `tests/server/fishing.test.js` (10), `tests/browser/fishing.test.js`.
- **The Fishing Dock (S6, flag `settlement`).** Built, it's walked on (`WG.dockDeckAt`, players.js
  `onDock`); a cast from it (`p.fishing.dock`) bites `FISHING.BITE.DOCK` times sooner and can hook the
  fish marked `dock: true` in content/fish.js (red snapper, ocean sunfish). Rafts set afloat off its end
  (rafts.js needs only deep enough water). 399-settlement.js adds seats on its edges and end (skipping
  its crates). Tests: `tests/server/dock.test.js`.
- **Shared meals (S5, flag `settlement`).** `server/systems/meals.js`: Hob takes ready-to-eat food
  (villagers.js `villagerJob` → `mealGive`) into `settlement.meal.pot` (saved with the village); at
  Hob's eat or fire part, with `MEAL.COST` in it, `mealServe` sets out `MEAL.PORTIONS` bowls at
  `mealSpot()` (the Cooking Shelter's counter, `WG.COOK_SEATS.counter`, or by the fire); `meal-take`
  gives one `village_meal` each per meal; eating it (`together: true`) only leaves you well fed with
  a friend or villager within `MEAL.TOGETHER` m (`mealCompany`). Everyone gets `meal` in the village
  message. Browser: 399-villagers.js (the bowls and steam, the tag, E: with food in hand it's Hob's,
  otherwise a bowl). Tests: `tests/server/meals.test.js`.
- **Music (S9, flag `settlement`).** `server/systems/music.js`: Reed's lute (`settlement.lute`,
  saved with the village): Rivet's `lute` recipe, and E beside Reed holding it (villagers.js
  `villagerJob` → `reedTakeLute`); until then every other talk to him is a `REED_LUTE` hint. The
  Village Piano is a project (`content/projects.js` `piano`, at `WG.SETTLEMENT.piano`, its bench at
  `.bench`). Built, Reed's seat (`work: 'seat'`, the evening fire, a celebration) is its bench
  (`reedAtPiano`) unless a player is on it. `{ t: 'piano', on }` makes you the one pianist (within
  `MUSIC.BENCH` of the bench; `onTick` frees it when you walk off); `{ t: 'note', i, n }` (i: piano,
  lute, seed_shaker or log_drum, the piano only for the pianist, the others only held; at most
  `MUSIC.RATE` a second) is passed on as `{ t: 'note', id, i, n, x, z }` to everyone within
  `MUSIC.HEAR` (`MUSIC.RATE` is 40 a second: enough for fast runs with chords, it only stops a flood).
  The browser sends every sound through one limiter (`bus()` in 400: a DynamicsCompressor, into the
  music volume channel) so chords don't distort, and clears held keys on window blur. `musicCalm(p)` (players.js): within `MUSIC.RADIUS` of Reed playing or anyone who
  played in the last `MUSIC.HEARD` s, dread changes by `MUSIC.CALM` a second more.
  `villagersCelebrate` also calls meals.js `mealFeast()` (free bowls); the dancing round the fire (and Reed
  playing for it, and the sparks) is behind the flag `dance`, off since 2026-10-08. Near the piano being
  played the ambience gives way: `UI.musicDuck()` (400) scales 355's `amb-landing` loop, 1 at the
  keyboard, else by how close the last piano note heard (within 4 s) was. Everyone gets `music` (`{ lute,
  piano, pianist }`) in the village message. Browser: `public/js/400-music.js`: the synth (`SYN`: a
  plucked lute, a piano, a shaker, a drum; Web Audio on 350's `Sound.ctx`, panned and quieter with
  distance), Reed's song book (`SONGS`, played at his seat: the lute across his lap on his body, or
  both hands on the piano's keys), the keyboard panel (`#pianoPanel`, panel `piano`: 61 keys, n 0-60 = C2-C7; two typing layouts, Tab
  switches, saved as `prefs.pianoLayout`: 'daw', FL Studio's two octaves on four rows (`PIANO_LOW`,
  `PIANO_HIGH`) from `piano.oct * 12`, the arrow keys move it; 'vp', virtualpiano.net's, `VP` the 36
  white keys and Shift the black one above; its keys are caught in the capture phase so they don't
  walk you. A piano note is a voice (`SYN.piano` returns `{ stop }`, its damper): it rings while its
  key or finger is held (`piano.down`, `piano.voices`), and letting go damps it unless the sustain
  pedal is down (Space, or the Pedal button held: `piano.sustained` until it comes up); each damper is
  sent as `{ t: 'note', i, n, off: 1 }`, which music.js passes on like a note, so others hear it stop
  too (`heldFar`). Reed plays real pieces at the piano (`PIANO_SONGS` in 400-music-songs.js, read from
  the Mutopia Project's public-domain MIDI: The Entertainer, Für Elise, Gymnopédie No. 1), each note
  stopped where the score ends it, and his own little tunes on the lute; `body.pianoOn` fades the hotbar), E by the bench (`UI.acts`), held instruments
  on click (`UI.music.held`, which 392-combat.js checks before attacking), and sparks off the fire
  while the villagers dance. The piano's model is `PROJ_MODELS.piano` in 399-settlement.js (its
  bench a `K.seat`; villagers don't block it). Tests: `tests/server/music.test.js`,
  `tests/browser/music.test.js`.
- **The chess table (flag `settlement`).** A project (`content/projects.js` `chess`, at
  `WG.SETTLEMENT.chess`, its two stools `.seats`: 0 white, 1 black). The rules are
  `server/shared/chess.js` (server and browser alike, `window.Chess`: positions as a 64-character board
  string, legal moves with castling, en passant and promotion, `status` for check, mate, stalemate and
  the fifty-move/bare-kings draws, and `ai(pos, depth)`, alpha-beta on material and a little position,
  picking at random among near-best moves; checked by perft counts in the test).
  `server/systems/chess.js`: `chess-sit` (beside a stool), `chess-leave`, `chess-move` (only legal,
  only in turn), `chess-resign`, `chess-new`, `chess-ask` (the nearest awake villager takes the other
  stool: villagers.js asks `chessVillagerGoal` before anything else, and their moves come from `ai`
  after `CHESS.THINK` s once they're sat; at bedtime they leave). The same position a third time
  (`g.keys`, `Chess.key` and `Chess.threefold`) is a draw. Getting up or walking off ends the
  game; stools held by players who've left are freed. Everyone within `CHESS.SEE` m gets `{ t: 'chess' }`
  (and whoever walks into range). Not saved. Browser: `public/js/401-chess.js` (the pieces on the
  table from `UI.chessTable`, built by `PROJ_MODELS.chess` in 399-settlement.js; the board panel
  `#chessPanel`, panel `chess`; E by a stool). Tests: `tests/server/chess.test.js`,
  `tests/browser/chess.test.js`.
  With the flag `naturalcraft` (on) the piano and the table are built from natural materials instead (399's `piano`/`chess` models, and `pieceNatural` in 401-chess.js): the same sizes, seat heights and solid spots.
- **The villagers' jobs (S4, flag `settlement`).** `server/systems/villagers.js` `villagerJob`: E
  beside Hob with something that `cooks` in hand cooks it (no fire); beside Rivet with a worn tool,
  mends it for `VILLAGERS.MEND` of `repairCost`. Every other talk to Wade gives `wadeTip()` (tide,
  night, full moon, dawn, the dock's eel, rain, a rising tide). Rivet's recipes have `at: 'rivet'`
  (crafting.js asks `rivetCheck`: within `JOB_REACH`, awake) and use `scrap`, which driftwood and
  crate wash-ups give `VILLAGERS.SCRAP` of the time (tides.js). With the Cooking Shelter built, Hob
  works at `WG.COOK_SEATS.aisle` by day and in the rain; the others sit on `WG.COOK_SEATS.seats` in
  the rain. Browser: 399-villagers.js (`villAsk` prompts, `UI.villagerNear`, Wade's rod, Hob stirring,
  sitting on a stool's height via `UI.floorAt`); 399-settlement.js registers the stools as seats
  (`K.seat`, stand or V to sit) and blocks the stall's counter, cooking line, posts, tables, cart and
  crates. The browser's stall faces exactly `away` (from the spot to the fire's opposite), as
  `WG.COOK_SEATS` and the levelled ground do; its side seating runs out to 5.6 model units (two
  tables, the cart at the open end), all on `COOK.FOOT`'s levelled ground. `COOK.FOOT` can be widened
  or the stall moved: the levelled ground is only for walking and drawing, what the seed grows is
  placed on the natural ground, and the levelled layout 0014 and 0015 need keeps its own copy of the
  old levelled ground (`SHELTER_PAD_1008` in world-gen.js; `tests/server/layout-stable.test.js`
  checks it never moves). Tests:
  `tests/server/villager-jobs.test.js`.
- **Foraging (flag `forage`, on).** Mushrooms (forest), wild mint (meadow, springs) and seaweed
  (beach, 0.3-0.75 m) are `WG.THINGS` placed at the end of `generateObjects` (so every older
  object keeps its id; `RULES.FORAGE` counts) and on the land bridge (`t.forage`, last in
  `spawnTables`). `server/systems/forage.js` picks them (`FORAGE.PICK`), back the next sunrise
  (objects.js `regrow`). Mushrooms cook into `roast_mushroom` through `ITEM_INFO.cooks` (fishing's
  `cookFish`). Food items may have `calm` (less dread) and `warm` (warmth back), applied in
  inventory.js `eat`. Recipes (flag `forage`): forager's stew, seaweed wrap, minted coconut, berry
  seed cake, mushroom bait; the book's Food tab is any recipe that only gives food. Browser:
  `public/js/111-forage.js` (the models), icons in 239, held models in 114; on the Landing the
  decorative toadstools (090) aren't drawn, so every mushroom you see can be picked. Tests:
  `tests/server/forage.test.js`, `tests/browser/forage.test.js`.
  The second lot (same flag): wild garlic, taro (shovel in hand), beehives (sting `FORAGE.STING`
  without a torch in hand), salt rocks, shellfish rocks (only at low tide: `Caves.tideLevel` under
  `FORAGE.LOW_TIDE`), nests and glowcaps (night only), placed after the first lot. New fish in
  `server/content/fish.js` with `tide`, `deep`, `dawn` and `extra` (checked in fishing.js `fishFor`).
  Crab pots: `pot-set` / `pot-take`, filled by `onDawn`, saved in `islands.pots` (migration 0013),
  sent as `pots`. Recipes can have `water: 1` (a drink from a clean bucket, `useWater`) and
  `at: 'cookhouse'` (`cookhouseCheck`: the built Cooking Shelter, or a lit fire with no village);
  making a forage recipe `discover`s it (journal category `dishes`). Food with `fed: [kind, s]`
  sets `p.fed` (`fedBy`: calm, full, warm in players.js and warmth.js; energy; sight in the
  browser), sent in `me.fed`. Browser: 111-forage.js (models; shellfish and glowcaps follow the
  tide and the night in an onFrame), `393-crab-pots-and-meals.js` (pots, E, the tag, the well-fed
  badge, `UI.fed`, `UI.cookhouseNear`).
- **Fighting (P6, flag `combat`, on).** `server/systems/combat.js`: `attack` (the
  weapon in hand, `RULES.COMBAT.WEAPONS`; reach and arc with `LAG` slack; heavy, a sword's
  combo, the sling's stones; tags for weaknesses incl. 'light' and 'silver'; a shove, except a boss mid-attack, `mob.telegraphed`), `dodge`
  (`p.dodgeUntil`, one every `DODGE.GAP` s, checked in the browser too; `players.js` allows the roll's speed), `damagePlayer` / `combatGuard`
  (`systems/stilled.js`'s `knock` asks it first; the Crawler and the Leaning skip a rolling
  player; the dummy uses it), down and `revive` (a friend's held E; out of time: hearth or
  beach). The Stilled get `STILLED_HP` (40) and `weak: { light, silver }`, mend `STILLED_MEND.RATE`/s once unhit for `STILLED_MEND.AFTER` s (their `onHit` stamps `hitAt`), break into fog
  (`fogburst`) and re-form after `REFORM` s at night. Browser `public/js/392-combat.js`: click
  (pointer locked), R or the Attack button (flag `armedonly`: only with a weapon, a torch or an
  empty hand, `WG.fightsWith(key)`, checked by the client's `armedNow()` before any swing, charge or
  guard, and by the server's `onAttack` and combat2 `guard`); hold for heavy (with a sword, spear or club the third-person wind-up is the power strike's own load, `hero.bladeLoad` = `BLADE_LOAD` x charge, laid by 120's `layAtk` in the pose step, alongside the sword's own moves; on release the strike's `swingT` starts at that load; first person `HEAVY_BLADE_WIND` and the `heavyblade` swing in 391, the spear keeps its thrust; the wind-up: `UI.heavyCharge()` 0..1, the `.heavyring` by the crosshair, gold when ready, auto-release at `HEAVY_AUTO`; a third-person draw-back in its onFrame, first person `HEAVY_WIND` and the `heavy` swing in 391 via `hero.swingHeavy`; a camera jolt on release); double-tap Shift to roll (third person, you and friends: `rollPose(av, u)` in 392 each frame after the frog's own pose: a crouch, a dive, a tucked somersault about the belly (`av.rollMid`, 45% of its height) with the ball's lowest drawn point kept on the ground, the legs out, a crouched landing; most of the 3.2 m is shown mid-roll by shifting the drawn frog along, while its real position still moves evenly; previewed in the "Frog Roll Rework" page; first person, a weapon's hands tucked: `ROLL_R`/`ROLL_L` in 391 by `UI.rollK()`); the down
  countdown and the hold-E ring to pick a friend up; sling stones; weapon models (120) and
  icons (240). A torch is a weapon too (`WEAPONS.torch`, fire): a heavy swing with one
  throws it (`throwTorch`: the first creature in line within `THROW.RANGE`, `shot` with
  `k: 'torch'` and a `burst` everyone sees, `THROW.DAMAGE` to all within `THROW.RADIUS`). In
  light (`inLight`) the Stilled stalk at `LIGHT_SLOW` of their speed (`mobs/stilled.js`). Not
  yet: silver and obsidian recipes (region packs). Tests: `tests/server/combat.test.js` (10),
  `tests/server/combat-night.test.js` (light slowing them; two friends against a Stilled, then
  picking each other up), `tests/browser/combat.test.js`.
- **Tools that wear out (P3, flag `tools`, on; needs `slots`).** Tools are items (`ITEMS.pickaxe`
  etc., `ITEM_INFO` kind 'tool'), one to a slot with `d`, their uses left (`RULES.TOOLS.USES`).
  `inventory.js`: `toolFor(p, job)` (the tool in hand with the flag), `wearTool` (a use; warns at
  `WARN`, breaks into one of `returns`), `repairTool` (E at a lit hearth with a worn tool in
  hand: `REPAIR` of the recipe). `gather.js` chops, mines and digs with `toolFor`/`wearTool`;
  `fires.js` tries `repairTool` before feeding. Owned tools (`p.tools`) become items on the
  first join with the flag. Sacks carry tools as `items.tools: [{ k, d }]`, so wear survives a
  drop (a tool can't be dropped by name, only from its slot). Browser: wear bars on tool slots
  (`wearBar` in 240), E labels for "hold your pickaxe" and "Mend your ...", iron pickaxe and
  shovel models, and the swing shows the tool in hand. Tests: `tests/server/tools.test.js`
  (gather and build tests handle both flag states).
- **The bag (P2, flag `slots`, on since 30 Sept).** `server/systems/inventory.js` keeps `p.slots` (8 hotbar
  + 30 bag; `{ k, n }`, `{ b: bucketId }` or null) and still recounts `p.inv` as totals, so
  nothing outside it changed except drops (drop by slot; picking up a sack takes what fits
  and leaves the rest) and gathering (coconuts and berries go into the bag as items, eaten
  with `eat {slot}`). Picking or cycling onto an empty hotbar slot leaves your hands empty.
  Eating and drinking from a clean bucket share one hold-E ring in `255-inventory.js`
  (`consumable()`, timed by the clock since frame time is capped): when it fills, the browser
  sends `eat` or `bucket drink` and shows the bite at once (`applyBite`); the server counts
  every bite it handles (`p.bites`, in each `me`), and bites it hasn't answered yet are
  applied again on top of any older `me`, so a tick's `me` can't undo one on screen. A refused
  bite always gets a fresh `me`, which puts things right. Moves are `move {from,to,count}`, checked on the server: into an empty
  slot, onto the same item up to its stack, or a whole stack swaps; everything else is
  refused, and the answer is always a fresh `me`. Loading always rebuilds the slots from the
  counts over the saved arrangement, so the counts win, switching the flag off and on loses
  nothing, and what no longer fits (a hoard bigger than 38 stacks) goes in a sack at their
  feet on join. Stack sizes: `WG.itemInfo(key).stack` (`ITEM_INFO` in world-gen; `ITEMS`
  stays names only). Browser: `240-input.js` mirrors slots 0-7 as the hotbar when the flag
  is on and sends `select`; `255-inventory.js` is the bag panel (I; drag, right-drag half,
  Shift-click across, drag off to drop, tap-then-tap on phones) and hold-E-to-eat with a ring.
  New things fill the hotbar first, then the bag (so the hotbar looks as it did before the bag).
  Silverfin and bugs are still eaten on the spot. Tests: `tests/server/slots.test.js` (with
  400 random and malformed moves that must leave the same totals),
  `tests/browser/slots.test.js`.
- **Phase 3, stone lanterns (done; light only, no map gating).** 26 lanterns from
  `generateLanterns(seed)` (one near the spawn beach, one by the main spring; the
  4 highest others are great lanterns needing lamp oil from 3 different frogs).
  Lamp oil = 3 seeds (seeds from berries, coconuts, sometimes digging). One oil
  = 480 s of fuel (max 1920). A lit lantern clears fog in a radius (14, great 24),
  warms within 60% of it, and borrows a light from the fire-light pool. State in
  the `lanterns` table.
- **The fog fights back (done).** A lantern that runs dry goes cold (offerings
  reset). Its clearing then shrinks in 4 steps over 2 in-game days
  (`reclaim_progress` 0..1, `clearRadius()`); relighting stops it. When fully
  reclaimed (`reclaimed()`): 35% of objects in the radius are swallowed (gone,
  regrow on the usual schedule), fires there are removed, sacks are dragged
  4-10 units deeper. Burn rate rises +25% per day held clear (`cleared_since`,
  max 2.5x) and doubles on Drowning nights (`env.drowning`, set in Phase 5).
  All of it runs during offline catch-up; inventories and journals are never
  touched.
- **Phase 4, tides, bugs and the journal (done; no bottles/relics/name stones,
  which are story).** Content lives in the database so it can be edited in Neon
  without redeploying: `journal_entries` (key, category bugs/shells/glass/tide/
  strange, name, description, rarity) and `tide_table` (weight, min_day, kind
  resource/food/collectible/strange, gives JSON, entry_key). Defaults are in
  `server/content/` and only inserted if missing; the server reloads content
  every 5 minutes (on join). Each sunrise `tide()` clears the old `washups` and
  washes 8-12 new ones onto beaches (at most one strange thing per tide; the
  footprints lead to the nearest fire/lit lantern). Bugs (`CONTENT.BUGS`) spawn
  around players by biome and time, last 1-2 minutes, and can be caught (food,
  a little less dread). `discoveries` records per player with `first_on_island`
  and a count; first finds are announced to everyone. The journal (J) is a flash
  sheet with a canvas-drawn inked icon per entry.
- **Phase 5, cloak and events (done).**
  - *Moon:* 8-day cycle, `moonPhase(day) = (day + 3) % 8`, so day 1 is full and
    phase 0 (days 5, 13, ...) is the Drowning Moon: fog front up to 40, lanterns
    burn 2x, more Stilled. The moon disc is drawn per phase; the HUD shows the
    phase and weather; a dusk warning comes before a Drowning night.
  - *Weather:* rolled at dawn and noon (`RULES.WEATHER`): clear 6, rain 3,
    storm 1, fog storm 1 (from day 3). Rain refills thirst, shrinks all light and
    warmth radii to 70% and brings rain bugs; a storm night makes the next tide
    1.6x bigger and digging can turn up buried finds; a fog storm adds +9 to the
    fog front by day. Saved in `islands.weather` / `moon_day`.
  - *Overnight changes:* when the island wakes after more than 0.8 of a day,
    `overnight()` does one or two of: leaves a Stilled frozen near a lit camp,
    puts out a lantern, puts out the fires, drags a sack, pins a note nobody
    wrote (`CONTENT.ISLAND_NOTES`).
  - *Driftwood board:* by the first lantern. Read and pin notes (200 characters,
    one per 30 s, within 4 units), in `board_notes` (last 40 kept).
  - *Cloak patches:* up to 3 (`RULES.PATCH_SLOTS`), stitched in the journal from
    things you've found (`WG.PATCHES`, each a perk and a cost), in
    `cloak_items`, shown on everyone's cloak.
  - *Full-moon and rain bugs:* glowing mushroom, lantern fish (full moon);
    glass snail, rain beetle (rain).
  - *The extra one at the fire:* client-only. At night, warm by a fire with a
    friend nearby and dread >= 50, you may see one more frog sitting at the fire
    (a cloak colour nobody has, no name tag). It goes if you stare at it.
- **The Sleeper (done).** Three carving stones (`generateCarvings(seed)`: by the
  beach camp, near the main spring, on the highest ground). One request at a
  time from `sleeper_requests` (editable in Neon: text, conditions, reward,
  penalty, min_day, weight, days, stone, done_text, fail_text, enabled). Code in
  `server/systems/sleeper.js`, mixed into `Island`. At dawn (also during catch-up) an
  expired request fails and applies its penalty; a resolved request is replaced
  at the next dawn. Condition types: `offer {item,count}` (bring items to the
  stone), `lanterns_lit {count,minHeight}`, `lantern_fed {which,fuel}`,
  `gather {count}` (at night, within 6 of the stone), `fires_dawn {count}`,
  `fog_walk {seconds}` (in thick fog, then back into light), `bugs {count}`,
  `find {key}`. Rewards: `calm` (fog front drops to 1.5 for the night),
  `gift` (lamp oil and seeds left at the stone), `relic` (carved mask, eye
  stone or old tooth, journal category `relics`), `note`, `light` (the nearest
  cold lantern lights itself). Penalties: `press` (fog front +4, lanterns burn
  1.5x), `dread`, `douse`. Every request and mood is logged in `island_events`.
- **Sleeper request chains (built, flag `chains`, off until the first boss exists).**
  Each region's chain is a list of request keys in `server/regions/<id>.js`
  (`requests`), in order; chain-only requests have `in_pool = false` in
  `sleeper_requests` so they never come up at random. With the flag on, the next step
  of the first open region whose chain isn't finished is always carved; an ignored step
  is carved again at the next dawn; between chains, pool requests come at random as
  before. Progress is `islands.chains` (`{ landing: { done, completeDay, bossDay } }`).
  Finishing a chain calls `summonBoss(region)` and the region's `bossHint` stone gives the
  time and place until the boss system (C0) sets `bossDay`. The Landing's chain (5 steps,
  leading to the Tidewife) is written. When the flag goes on, a request already carved
  finishes first.
  Gifts left at a stone survive the tide. The carved text re-inks itself on the
  stone when it changes; reading a stone at night plays breathing; Drowning
  nights bring small tremors.
- **Map (done).** A top-down chart (M, or the phone Map button), a panel like the
  journal/book. The base terrain is inked once into an offscreen canvas from
  `WG.heightAt`/`biomeAt` (flat colour per biome, no gameplay data) and cached;
  markers for the springs, lanterns (lit/unlit, bigger for great lanterns),
  carving stones, the driftwood board, fires (lit/unlit) and players (each
  their own cloak colour; you get an arrow showing facing) are redrawn on top
  while the panel is open, refreshed every 0.3 s from `tick()` so others'
  positions keep moving. A round always-on minimap (190px) sits in the
  top-right HUD corner next to the online list, drawing the same cached
  chart scaled down (`drawMap`/`drawMapMarkers` are shared, size- and
  dot-scale-parameterised); clicking it opens the full panel. Unlike the
  other panels, the map doesn't freeze movement or block key handling
  (`blocksInput()` excludes it from the set that does) and its panel
  backdrop is nearly transparent and pushed toward the top of the screen,
  so you can keep walking and see your surroundings while it's open.
  Player markers (yours and everyone else's, on both the full map and the
  minimap) sit on a bright cream halo so they read clearly against any
  biome colour underneath; each player's marker and halo use their own
  cloak colour (`colorFor(id)`), same as their name tag and online-list dot.
  Client-only; nothing new from the server.
  (Since then, `markerShape`/`MARK` replaced plain coloured dots with small
  pictograms — a lantern is a bronze cage with a glowing dot, a fire has
  crossed logs under the flame, the board shows plank seams, a carving
  stone has a scratched rune — so markers read as the thing they represent
  rather than just a colour-coded shape; `iconFor` reuses the same drawing
  code for the legend.)
- **Intro cutscene (done).** In-engine, about 73 s, skippable (button, Esc,
  Enter, Space): the chart inks itself, a storm with the reed boat and
  lightning, something vast passes under the boat, the grey beach, PELL in the
  collar, the fog with a Stilled at its edge for a moment, the title, then the
  frog stands and the camera settles into play. Plays on a player's first
  arrival if `players.seen_intro` is false; Settings has "Rewatch the intro".
  While it plays the server holds the player (no hunger, cold, dread or
  Stilled; at most 150 s). Code: the "Intro cutscene" section of game.js.
- **Opening cinematic (flag `intro2`).** Replaces the film above with a 60 s,
  wordless one in six scenes: first person on a broken raft at sea (0-10),
  a wide shot with a dark shape passing under, leaning over and the impact
  (10-22), under water facing the Veil (22-34), waking on the beach and
  standing (34-43), an aerial climb over the whole island (43-55), webbed
  footprints and the bell, blending into the play camera (55-60). Code:
  `public/js/361-intro-cinematic.js` (props, sounds, the scenes); 360 hands
  over to it when the flag is on. It drives 390 through extra `Cut` fields:
  `roll`, `fogNear`/`fogFar`/`far`, `view`/`propView` (110 builds more chunks
  for the aerial), `inkFade` (020) and `light`; first-person hands come from
  391's `UI.fpHandsCut`.

## Content model (added after v1)

- **Object list:** the original 84 objects (ids 0-83) are unchanged. Ore rocks
  (8 copper, 5 iron) and 18 dig patches were appended as ids 84-114 using a
  separate RNG stream. Species (`pine`/`oak`/`blossom`, `berry`/`blueberry`,
  `pebble`/`mossy`/`granite`) and full-grown sizes (`maxScale`) come from hashes of
  the id, never from the placement RNG.
- **Growth:** `state.planted` = in-game day a sapling sprouted; size grows from
  20% to `maxScale` over `FLORA[type].growDays`. Chops needed scale with size.
  Palms fruit only when full-grown, bushes from 60%.
- **Inventory:** `wood`/`stone` columns plus `island_members.inventory` JSONB for
  `clay`, `copper`, `iron` and `tools` (array). `fires.kind` is `campfire` or
  `hearth`. Both columns are added by `store.migrate()` on server start.
- **Energy:** 0-100, not persisted. `stepEnergy` in world-gen is shared by the
  server (authoritative: hunger cost, speed check) and the client (prediction).
- **Decorative flowers** are client-only instanced meshes, not in the database.
- **Chop/mine animation (client-only).** `swingKindFor(o)` picks the swing for a
  hit: `'chop'` for trees and palms with no coconuts left, `'mine'` for rocks and
  ore, otherwise null (the plain reach used for fires, lanterns, digging, building).
  `startSwing(av, kind)` (in `public/js/120-castaways.js`) sets `swingT`/`swingKind`
  and attaches `heldModel('axe'|'pickaxe')` to the swinging arm for the swing's
  0.35s (hiding whatever hotbar item was in hand). The tool always shows, owned or
  not: it's only the look, and yields still follow the server rule. In
  `poseCastaway`, 'mine' lifts the arm overhead and brings it straight down
  (rotation.x) and 'chop' holds it level and sweeps it sideways (rotation.y, with
  the shoulders turning a little). That needs `armR.rotation.order = 'YXZ'` so yaw
  applies after pitch; with y at 0 the pose is the same as before. The axe blade's
  edge faces -x and the pick's points lie along z so each tool lines up with its
  swing. Start swings with `startSwing`, not by setting `swingT` directly, so the
  kind and any leftover yaw get reset. The tool is put away the instant `swingT`
  reaches 0. The server's `fx`
  broadcast (already carrying the object id for these hits) now also triggers a
  small burst of wood/stone/ore-coloured debris cubes (`spawnChips`/`updateChips`,
  a small reused pool like the smoke puffs) on every player's hit, not just your
  own. One gotcha for anyone testing with `?debug`: these debris cubes must not be
  added to the `noInk` set - that set is for opacity-managed things (like the smoke
  puffs) which the two-pass renderer force-`visible=true`s after its normal pass,
  which fights a pool that manages on/off purely via `.visible`. Also: the debug
  `teleport(x,z)` now also sends a `pos` update, since `onPos`'s per-message
  distance clamp (speed * 1.4 * min(dt,1) + 0.6, so at most roughly 7 units
  regardless of how long you wait) otherwise makes a single big instant test-jump
  get silently reverted server-side - real walking never notices this since it's
  many small legitimate steps.

## Survival rules

All in `RULES` in `server/shared/world-gen.js` (the server sends them to clients):
day = 15 min: 10 min of daylight (RULES.DAYLIGHT_LEN, incl. short dawn/dusk) + 5 min night (RULES.NIGHT_LEN); the clock runs faster at night (WG.advanceT); t: 0 midnight, .25 sunrise, .5 noon, .75 sunset; night is t < .22 or
t ≥ .8; the day counter increments at sunrise); hunger −0.28/s, thirst −0.42/s;
start 100/80/70; −1.6/s health each when hunger or thirst is 0; −0.6/s at night
away from a lit fire (radius 5.5); +0.8/s regen when both > 35 and unhurt; spring
+35 water; seawater −4; coconut +18 food +14 water (3 per palm); berries +12 food;
rocks 2 stone each; trees/palms 3 chops (1 wood each); fire 4 wood + 3 stone, 110 fuel burning 0.2/s (about 9 real minutes),
+55 per wood (max 200); coconuts and berries refill each sunrise; felled trees
regrow after 2 days, mined rocks after 3.

## Server layout
`server/world.js` is only the Island core: constructor and loading, the tick loop and
snapshots, the message registry, networking helpers and saving. Everything else is a
system in `server/systems/<name>.js` that exports `methods` (mixed into `Island.prototype`),
`messages` (client `msg.t` handlers) and optional `onTick`, `onDawn`, `onJoin` hooks; see
`docs/roadmap/CONTRACTS.md` section 2. Systems: journal, tides, bugs, weather, time (clock,
regrowth, catch-up, overnight), chat, board, patches, players (join/leave, views, movement,
survival loop, show-only messages), gather (E on things), crafting, fires, stilled (helpers and
knockdowns), lanterns (and `lights()`), buckets, drops, sleeper, inventory, regions.
Default content is in `server/content/<topic>.js`.
- **Inventory:** only `systems/inventory.js` touches `p.inv`, `p.tools`, `p.buckets`; everything
  else calls `give/take/count/held/hasTool/...` (CONTRACTS.md section 4).
- **E on world objects:** each system exports `uses: { kind: { reach?, use(p, obj, { say, changed }) } }`;
  palm, tree, bush, rock, ore and dig are in `systems/gather.js` (section 5).
- **World objects:** only `systems/objects.js` knows where objects are kept (`obj(id)`,
  `eachObject()`, `loadChunk`, `unloadChunk`). The Landing's objects (ids 0..N) are always
  loaded; new land comes in 32 m chunks from `WG.generateChunk` and each region's `spawn`
  table, with ids from 10,000,000 up. `world_objects` rows carry their `chunk` (migration
  0003). With the `streaming` flag on, `systems/streaming.js` loads the chunks around each
  player, sends them (`chunk`/`unchunk`), and unloads unused ones once saved; object changes
  go out through `sendObjs`. CONTRACTS.md section 16.
- **The 5 km world (flag `bigworld`, W4):** the Landing stays at the origin; the other six
  regions lie north of it (`WORLD`, `mainlandHeightAt` in `world-gen.js`), joined by a sandy
  neck, with river valleys through the Wood and the Mire. Near the Landing, old land keeps
  its exact height (`landingHeightAt`, used for all Landing placement). The browser rebuilds
  terrain and the map when the server switches it on. Placeholder colours and spawn tables.
  Land bridge (flag `landbridge`): `bridgeHeight` fills the sea north of the Landing with land
  (from z -90 to the Stairs' shore at about z -800, about 240 m wide at the Landing, widening to ~600 m; ragged beaches,
  meadow rising towards the Stairs), and near the Landing the round bay is gone: within 420 m the
  mainland's coast comes in to a ragged radius (`rSea`, closer on the north side) and slopes down
  to a beach there. The Landing's own ground keeps its exact height. The bridge is the Landing's
  region; `landing.js` `bridgeSpawn` gives it trees, bushes, palms and rocks (placed after every other region's rules, so nothing else moves; `offLanding`: never
  on the Landing's own ground). The Landing's old north beach (z < -90, below 1.2 m) is raised to the
  bridge where it's lower, so no inland dip sits under the waves. Test: `tests/server/landbridge.test.js`.
- **The Veil (W5, part of `bigworld`):** every region but the Landing is locked until
  `openRegion` (the previous region's boss, C0; or an admin's `/open <region>` in chat, with
  usernames in the `ADMINS` env var); the Veil lifts at the next dawn (`regions_open`,
  migration 0005). Stepping onto locked land turns you around (server and browser both
  check); the browser draws a fog bank along locked borders and hatches them on the map.
- **The map (W7):** pan and zoom on the full map; with `bigworld` on, sharper tiles when
  zoomed in, a minimap that follows you, and charting (explored 32 m chunks, shared and
  saved in `islands.seen`, revealed 5 x 5 chunks around each player every second). Other parts
  add markers through `UI.mapLayers` (CONTRACTS.md section 17).
- **Placeholders for later work:** `WG.REGIONS`, `WG.regionAt`, `WG.climbAt`,
  `isRegionOpen/openRegion`, `summonBoss`, `respawnPoint` (`systems/regions.js`), and one file
  per region in `server/regions/<id>.js` for region packs to fill in.

## Client layout
The browser code is `public/js/NNN-name.js`, one file per part, joined in number order into
`/game.js` by `server/client-bundle.js` (with `/game.js.map`, so errors point at the right
file). They share one scope as if they were one file. New parts are new numbered files and
plug in with `UI.net.on`, `UI.onFrame` and `UI.panels.register` (`000-start.js`,
`240-input.js`). Details: `docs/roadmap/CONTRACTS.md` section 3.
Frame cost (keep it down): `scene.autoUpdate` is off, and the loop updates every object's
matrix once a frame, just before the passes (390); code that moves something and needs its
`matrixWorld` the same frame calls `updateMatrixWorld()` itself (`getWorldPosition` already
does). `389-fog-cull.js` moves small and medium things wholly past the fog's far edge out of
the camera's layer (not `visible`, which stays the game's); mark something `userData.noCull`
to keep it (the ground chunks are), and instanced meshes cull themselves. Grass is one
instanced mesh per clump part for all the chunks around you (091), rebuilt when a chunk comes
or goes. The tree batches (102) cache each tree's matrix and hide empty batches, and draw the
palms' coconuts too (`userData.on` on each nut, set by applyState). Three.js itself is patched
in `010-renderer.js`: `updateMatrix` only rebuilds a matrix when position, rotation or scale
changed (`add` to a new parent forces it once), the walk skips hidden branches (marked to be
rebuilt when shown), and `freezeParts(root)` makes a world object one unit whose parts are only
worked out when it moves (every world object from 100's buildMesh, unless a part is animated:
116's `animate` marks it). So: never write an object's `matrix` by hand while
`matrixAutoUpdate` is on, and if you move a part of a built world object on its own, give it
`userData.animated` (before buildMesh) or it won't follow. `bake()` (100) merges plain toon
materials that differ only in colour into vertex colours. A UI.things model's `parts` (shown and
hidden whole by its `state`) are each baked inside themselves too (a clump of mint was forty-odd
draws), except a part whose pieces are shown one by one (mark it `userData.pieces = true`, as the
Wood's amber lumps and the Teeth's slabs and points) and anything `userData.animated` in it. Flat or tiny world objects (soil
patches, anything under about a metre) cast no shadow; Auto uses a 1024 shadow map (High 2048). With Auto
quality the shadow map is redrawn every other frame. Auto on a computer below `DYN.TO_LOW` (40 fps)
for two 2 s windows turns one thing down, for the visit, each time that happens: the painted post
filter's sun rays (`fxCut` 1, 031), then its brushstroke (Kuwahara) filter (`fxCut` 2: those two read
some 45 texels for every pixel of the screen, so full screen on a big monitor costs most there), then
Low (`autoLow`: no shadows). One toast the first time; picking a quality again in Settings clears it;
not under `navigator.webdriver`: the browser tests, drawing in software, only soften the resolution
as before. The resolution stays until then. Then on Auto (Low) and Low the resolution follows the
frame rate (`310-resize.js`, `DYN`: down a step below about 45 fps, to 45% at most; up again with
room to spare; `__dbg.pr()`; `dynK` is the share of `fullPR`). Below High the ink pass's normal render
(`normalRT`, crease lines only; silhouettes use the full-size depth from `colorRT`) is drawn at
half size each way (`NORMAL_SCALE` in `310-resize.js`); the shader samples it by uv, so nothing
else needs to know.
Which graphics card the browser draws with: `gpuName` (010, from WEBGL_debug_renderer_info) and
`gpuSoftware` (SwiftShader, llvmpipe, Microsoft Basic Render...: hardware acceleration off or the card
blocked, a few frames a second on any computer); the perf line (315) ends with its short name and,
drawn in software (also caught by a `failIfMajorPerformanceCaveat` context being refused), the
graphics check (316, `#gpuCheck`; not under `navigator.webdriver` unless `?gpucheck=force`; "Don't show
this again" in localStorage `unknown-island-gpu-ok`) shows the steps for the browser it detects and
the settings address to copy. With no WebGL at all, 010 puts a message on the page before the game
stops. The ink pass's fog thins over the sky as you look up (`up`, 020), so stars show overhead.
The renderer asks for `powerPreference: 'high-performance'`. The sea's swell is a vertex-shader
displacement chained onto `seaMat`/`seaInkMat` in 390 (`seaWave`), the rain's fall a vertex shader
too (050): neither rewrites a buffer each frame any more.
Bushes, rocks, ores and soft soil (flag `propbatch`, `103-prop-batches.js`): each kind (type,
species, ore) is grown in `VARIANTS` shapes from fixed seeds; an object takes one, turned and
sized its own way. Its `o.mesh` is still a full model (berries/mound/hole groups for
`applyState`, boxes for hopping) but on layer 2, which the camera never draws; each frame the
batches draw, per variant piece, every shown one in view (one InstancedMesh per piece). Shadows
come from a merged shadow-only copy of each variant, near the player only. Below High, past
`RULES.INK.FAR + 4`, a fewer-facet copy is used (`UI.world2.low`, 116: lower crown and rock
detail, no leaves; same seeds so the shape matches). `inkHighOnly` (020): kept out of the normal
pass below High (grass, soft soil, pebbles). `userData.cullAt` (389): below High, not drawn once
wholly past that many metres (flower patches, `DECOR_NEAR` in 090). Frogs (120 `mergeJoint`):
meshes under the same joint in the same material are merged; the eyes merge only with each
other. Settings has "Show how the game is running" (`315-perf-readout.js`, `prefs.perf`): fps,
slowest frame, draws and triangles a frame (it turns `renderer.info.autoReset` off while shown),
resolution, quality.
The frog with limbs (flag `frog2`, on; `121-frog-limbs.js`, `UI.frog2`): `makeCastaway` (120) builds it
instead of the robed frog. It keeps the robed frog's joints so every pose in 120/122/380 drives it
unchanged: `legL/legR` are the hips (`.userData.knee` the knee), `armL/armR` the shoulders. Its own
detail sits underneath and is set by `finishPose(av, dt, t, moving)` after all other posing (call
it wherever a castaway is posed: 390, 330, 340): the crouch (`userData.thigh` / `bend`, eased off
when sitting or asleep), ankles keeping the feet flat (toes pointing as a foot leaves the ground),
knee lift on the swing, the chest (`av.limbs.chest`, holding the arms and head) turning against
the stride, elbows (straight while a tool swings or a sword is held), breathing, the throat,
blinking lids (`av.eyesOpen/eyesShut` are empty; asleep the lids close), the satchel and poncho.
Its stride is its own (`UI.frog2.walk`, called from `poseCastaway` before sitting and swings, which
still win): `GAIT.RATE` steps as fast as the ground goes by (`av.limbs.ph`, not `av.walk`),
legs and arms swing from it, the body dips at footfalls. Cliffs (flag `cliffrock`, `040-terrain.js`): the terrain material's shader turns steep ground
(`CLIFF.STEEP`, from the normal) into rock, worked out per pixel from the world position: wavy
layers (`CLIFF.LAYER`) in three toon shades, a seam at each layer's foot, cracks (`CLIFF.CRACKS`).
Speech bubbles: friends' lines show in their name tag (`renderTag`, 280); yours in your own tag over
your frog (`281-own-bubble.js`, `sayOverHead`: chat to everyone and your call, timed by the clock).
The leaf glider (flag `leafglider`, `386-leaf-glider.js`): every glide opens it. `av.leafGlide` (you:
gliding; friends: snapshot pose 2) opens a leaf over the
head (`av._leaf`, a child of `av.root`), posed last in `finishPose`: arms up to two vine lines
from the bar, legs dangling, banking from how fast the frog turns, the edges rippling.
Held things go on `av.hand`, which carries the old arm's frame on the elbow, so `holdIn` and the
sword grip (122) sit as before; patches go on the poncho (`av.patchParent`, `av.patchSpots`).
The preview page this came from: the "Frog Castaway Study" artifact.
Character looks (flag `looks`, on): `RULES.LOOKS` lists the swatches ([colour, name] for SKIN,
EYES, CLOAK), and `LOOKS.WHEEL` the limits of a colour of your own (saturation at most SAT_MAX,
lightness LIGHT_MIN..LIGHT_MAX, HSL): `WG.cleanLook` keeps a look only if each colour is a
swatch or passes `WG.wheelColourOk`. The screen's last button in each row ("Your own colour")
opens a wheel under it (`openWheel`: hue round, saturation out to SAT_MAX, a lightness slider),
and a wheel colour is named after its nearest swatch ("Moss-ish"). A player's look
is `players.look` (JSONB, migration 0011), saved by `POST /api/look` and sent back by `/api/me`;
on the island `p.look` is in `selfView`/`publicView`, so `welcome` and `join` carry it.
`215-frog-looks.js` (`UI.frogLook`; `UI.looks` is the model kit from 114) is the screen (shown right after signing up, and from *Change your look*
on the ready screen) with its own small renderer for the preview; `120-castaways.js` keeps
everyone's look (`setLook`, `lookFor(id)`) and `makeCastaway(look)` paints the skin (spots
darker, throat paler), the eye rings and the cloak; `colorFor(id)` (chat names, map dots,
pennants) is the chosen cloak. Without a look: the green frog in `CLOAKS[(id - 1) % 10]`.
Tests: `tests/server/looks.test.js`, `tests/browser/looks.test.js`.
With the `farview` flag, `125-far-view.js` draws a coarse ring of land out to 2 km (1 km on
phones) around the detailed chunks, with its own shader hole where the chunks are, and pushes
the camera range and haze out to match; the ink pass takes fog beyond its fog map from height.
With the `caves` flag (W9), caves are walked into with no loading: `server/shared/caves.js`
builds each region's cave (described in `server/regions/<id>.js`) for both sides,
`server/systems/caves.js` tracks who is underground (`p.under`), the tide in sea caves (only with
the flag `cavetide`, off: `caves()` sets each cave's `floods`, and `Caves.waterLevel` is null when
it's false, so nothing floods, blocks the way or drags you out), the
Dark, torches and muffled chat, and `135-caves.js` draws the tunnel, cuts the ground at the
mouth and keeps you (and the camera) inside it. Details: CONTRACTS.md section 18.
`137-cave-looks.js` (flag `cavelooks`, on) dresses them, all visual: a shell of rock hugging the
tunnel wherever it's above the ground (its section pushed out by a craggy thickness of at least a
metre, its front drawn in to the tunnel's edge), a heap of boulders on the shell (placed along its
outside normal and sized to its thickness, so none reaches into the tunnel), a lintel stone,
rubble, and a threshold that covers the ragged cut in the ground at the mouth; each region's
colours (`LOOK`). It tints the tunnel's corners through `UI.caveTint` (135 asks): strata, and in a
sea cave wet weedy rock below `TIDE.HIGH` with a barnacle line along it. The sea cave alone gets
an inside (the description runs 80 m: the chamber, a squeeze, and a second grotto whose middle gets a still lake and two columns; the dressing is spread by length, and each wide chamber gets its own faint fill light): kelp down the dip, barnacles, stalactites (always 2.1 m clear of the floor), tide pools
with anemones and starfish, shells, driftwood, glow-worms on the roof (MeshBasic, kept out of the
ink, with a faint point light while you're in the cave), pale fungus at the branch (the way to the
Deep) and the Crawler's lair at the chamber's end (claw marks, bones, fish skeletons, a net). The
shell's flanks are `UI.blockers` (type `cavelook`) from outside. A torch's light is 1.2 times as
bright and reaches a quarter further underground with the flag on. `UI.caveLooks()` is for tests.
Pearls (flag `pearls`, with caves): `server/systems/pearls.js`. The sea cave's description has
`pools` ([s, u] along its main way; `Caves.spotAt` turns one into a spot, the same on both sides),
137 draws a rock pool and an oyster at each, and `{ t: 'pearl', cave, pool }` (E within
`RULES.PEARLS.REACH`, in that cave) gives a `pearl` or, one time in `BLACK`, a `black_pearl` (items,
and journal finds under shells), once per pool per day (`pearlsOpen`, in memory, cleared at dawn);
`{ t: 'pearls', taken }` (and the welcome's `pearls`) says which are empty. Test: `tests/server/pearls.test.js`.
The sea cave's Crawler (C2) is a mob kind: `server/mobs/crawler.js` and
`public/js/mobs/crawler.js` (with the flag `crawler2`, on, its model and pose come from
`public/js/mobs/crawler2.js`: the "Crawler Study" model, drawn with an alpha-0 shader like the
Stilled so the ink pass leaves it pale in the dark, its colour carrying a painted skin, three
bands of shading and darker edges; small parts merged per joint); its scream plays clips from `public/sfx/crawler/` (listed in
`list.json` there) when there are any. Details: CONTRACTS.md section 8.
The Deep (C8, flag `deep`, with the big world) joins region caves underground:
`server/regions/deep.js` lists its routes (from a cave's main passage at `at` m, `side` ±1, by
way of `via` points, with `chambers`), and `Caves.generateDeep(spec, caves, heightAt)` (server
only) makes one cave of them (`deep: true`, `joins`, `exits`, `routes`, `k` on each node): the
floor level with each cave where it meets it, then under the ground with `CAVE.DEEP.COVER` of
rock over the roof and no steeper than `GRADE`. `server/systems/caves.js` builds it from the
caves that are on (`caves()`), lets you between two caves only where they join
(`Caves.joinAt`), never in from or out to the surface, and returns 'veil' under a land that
isn't open; `caveOut(p)` (`Caves.outNear`) is where an underground player is saved and their
things go if they die. `caveHit` keeps a 16 m grid of segments per cave (`_grid`, not sent),
and `caveAt`/`groundCut` leave the Deep out. Browser: `135-caves.js` draws it with coarser
rings, only while you're in it or a cave it opens into, cuts the openings both ways (the
Deep like a branch, the cave like the main way), steps you across in `caveStep` (`swap`), and
the sea plane is hidden while you're in the Deep (390); `136-the-deep.js` has the toasts
(`UI.deep.crossed`) and the glowing fungus. Tests: `tests/server/deep.test.js`,
`tests/browser/deep.test.js`.
The Stairs' pack (C3, flag `region-stair`) is the pattern for the other region packs: `server/regions/stair.js` adds
`spawnMore` rules (only while the flag is on, after the region's own rules so existing ids
never move), `server/systems/stair.js` says what E does to its things (`uses`), `WG.THINGS`
gives their starting state, regrow days and size, `server/mobs/leaning.js` is its Stilled
(the wind: `wind(now)`, the same for everyone; `sheltered()`), its cave has `flag`, its bugs
and journal entries carry `region`/`flag`, and its chain is in `server/content/sleeper.js`.
The browser side is one part, `108-the-stairs.js`, through `UI.things` (models, E labels,
solidity, swing), `UI.itemIcons` and `UI.bugLooks`, plus `public/js/mobs/leaning.js`. Tests:
`tests/server/stair.test.js`, `tests/browser/stairs.test.js`.
Its last part: the bronze tier (`bronze_pick`, `bronze_axe`: tools in `RULES.TOOLS.USES`,
`ITEM_INFO` with `tool` and, for picks, `ore` (what a swing at an ore rock gets: 2 for iron and
bronze), recipes flagged `region-stair`; models in 114, icons in 239, the grip in 122) and the
Keeper of Steps (`server/bosses/keeper.js`, `public/js/mobs/keeper.js`): at dusk on the village
terrace at (188, -1338); stone (`STONE` of a blow gets through) until it kneels; its helpers are
four `keeper_stone`s round the village (`STONE_R`), each with a mark (snapshot extra), and its
own mark (extra, +10 kneeling) changes each time it rises; a blow on the matching stone
(`onHit`, `hit.from`) puts it in `kneel`, the wrong one hurts the striker (`WRONG`). Trophies
`keeper_mark`, `keeper_chip` (the `stone_patch`: shelter from the Leaning reaches twice as far,
and they steer harder at you, `server/mobs/leaning.js`).
The Weeping Wood's pack (C4, flag `region-wood`, off) follows the same pattern:
`server/regions/wood.js` (`spawnMore`: giant, resin, vine, fruit, bigleaf, amber; the
`roothollow` cave; `requests`, `bossHint`), `server/systems/wood.js` (E: an axe hews
`RULES.WOOD.HARDWOOD` a day from a giant, the rest are picked or dug), its Stilled
`server/mobs/hung.js` (night, under giants near frogs in the Wood: `hang`, out of reach
through `adjust`; a frog in the dark within `HUNG.REACH` gets a ring (`creak`), then it
drops and knocks; not on a frog `inLight`), river fish (`fishing.js` `waterAt` gives
`'river'` near `WG.RIVERS` in the big world; fish may carry `flag`), the bow (`WEAPONS.bow`,
`ammo: 'arrow'`) and resin torches (the leaf glider item is gone: every glide opens the leaf,
flag `leafglider`). Its boss, the Hanging Mother
(`server/bosses/mother.js`, `next: 'mire'`): night only, leaves at dawn; out of reach while
up (`adjust`), her shadow (a circle telegraph) chases a frog not `inLight` and she drops;
her three vines are mob kinds of her own (`kinds: [mother_vine]`, grown in `onAppear`, cut in
`onGone`); the last one cut sets her `fallen` for `FALLEN` s (light hurts her 2x), then the
vines grow back. Trophies `mother_eye`, `mother_silk` (the `silk_patch`: climb 1.5x as fast,
`385-climbing.js`; the Hung reach 1.5 m further). Browser: `109-the-wood.js` (models, labels,
icons, the bow in hand through `UI.heldModels`, bug looks), `public/js/mobs/hung.js`,
`public/js/mobs/mother.js` (the V16.32 study's `mother()`, part for part with the `BK` kit: a
standing spider with a woman's head, two round glowing eyes and long hair, legs ending in
four-fingered hands, three vines from her back; all baked; the body group sits at 10.5 m up,
0 on a snatch, tipped over at .6 once fallen).
`RULES.TRAVEL.MAX_HEIGHT` is 95 so the giants can be climbed.
Tests: `tests/server/wood.test.js` (8), `tests/browser/wood.test.js` (3).
The Teeth's pack (C6, flag `region-teeth`, off), the same way: `server/regions/teeth.js`
(`spawnMore`: ice, crystal, pinesap, hare, icehole, silver `ore`; the `icecave`, dug into the
cliff at (-4, -2750); `requests`, `bossHint`), `server/systems/teeth.js` (E on them;
`teethBlizzard()`: up there a storm or fog storm is a blizzard, so is rain at night, and always
while the Ram fights, sent as `teeth {blizzard}`; `inTeeth`, `inSnow` (above
`RULES.TEETH.SNOW_LINE`, 260 m: above about 300 m the Teeth are nearly all cliff),
`onBareRock`, `flameNear`, `iceHoleNear`: `fishing.js` `onCast` drops the line down the hole,
water `'ice'`). Warmth is `server/systems/warmth.js`: `p.warmth` 0-100 (not saved), drained in
the Teeth by `warmthDrain(p)` (`RULES.TEETH.WARMTH`: snow, night, blizzard, hood down; a fur
cloak carried, the `fleece_patch`), given back by `p.warm` (fires, lanterns, torches) or by
leaving the cold; at 0, `FREEZE` health a second (cause `'freeze'`); `chill(p, n)`; sent as
`warmth {v}` and `welcome.warmth`. Its Stilled, `server/mobs/frozen.js`: only in blizzards above
the snow line, walk at a frog who isn't warm, in light or `onBareRock`; touch `chill`s
`FROZEN.DRAIN`; a flame near melts them. Its boss, the White Ram (model: the "White Ram V3.27" study, part for part, in `public/js/mobs/ram.js`:
body, a head part pivoting at the neck with the horns, four leg parts swinging at the hip, each merged
per material; `radius` 2.5 to match its body) (`server/bosses/ram.js`,
`next: 'ash'`, at (802, -2994): a snowfield with rock 10-28 m off in every direction): from
nightfall to daybreak; fleece lets `FLEECE` of a blow through; `stalk` then `paw` (a line
telegraph) then `charge` along it, trampling; `rockAhead` (steep ground or a boulder) ends a
charge in `dazed` (blows `SKULL` times); won't go for a frog who is warm or in light. Trophies
`ram_horn`, `ram_fleece`. Browser: `112-the-teeth.js` (models, icons, bugs, the warmth bar and
frost, falling snow and the blizzard's white fog, `UI.teeth` for tests), snow on the ground in
`040-terrain.js` and no flowers in it (`090`), `public/js/mobs/frozen.js`, `public/js/mobs/ram.js`.
The second half: the crystal lamp (`crystal_lamp`: `lampInHand`/`lampLights` in teeth.js, counted
by `lights()`, `caveLit` and combat's `inLight`; no warmth, never burns; `RULES.TEETH.LAMP`);
avalanches (`RULES.TEETH.AVALANCHE`: every `EVERY` s a frog in the snow below a slope at least
`SLOPE` steep may get one; `startAvalanche` broadcasts `avalanche {id, x, z, dx, dz, len, w,
warn, speed}`, then the front runs down the corridor and `caughtInAvalanche` knocks down, hurts
and chills anyone in it unless right beside a rock; test hook `avalanche`); the ice cave's
`branch` (the deep caverns). Browser: `117-teeth-depths.js` (the lamp's icon, fallback model and
two cold lights, `UI.lampLights` for the fog in 390; frozen falls built from
`RULES.TEETH.FROZEN_FALLS` by walking downhill from each lip; crystal clusters along the cave's
branch nodes and a faint light in the hall; the avalanche's crack, tremor, rolling snow and
powder; `UI.teethDepths` for tests); the lamp's held model is in `114-item-looks.js`.
Tests: `tests/server/teeth.test.js` (10), `tests/browser/teeth.test.js` (4).
Tree models (flag `trees2`, on): `public/js/101-tree-models.js` grows each tree from its seeded
rng: `barkTube` (a tapered tube along a curve, with ridges, a flared base and optional palm
rings; inked `barkTex`), `lumpGeo` (a lumpy sphere that keeps its uvs for the leafy texture).
`UI.trees.tree(rng, o)` (broadleaf for oak and blossom, round/tall/wide/forked; pine, bent
away from the wind on high ground and the Teeth, snowy above their snow line; the Mire's
cypress) and `UI.trees.palm(rng, o)` (returns the coconuts separately, as before) are called
from `buildMesh` in `100-plants-and-rocks.js` and baked like the old ones. Leaves stay above
2.25 m (they're solid: `leafCeiling`); anything that hangs lower (moss, dead fronds, the giants'
strands) uses a non-leafy material. About 15% more triangles than the old shapes; phones
(`coarse`) get fewer segments. The Weeping Wood's giant (`109-the-wood.js`) uses the same
helpers. The viewer study they came from: the "Unknown Island Trees" artifact.
Tree studies (flag `trees3`, on, ahead of `trees2`): `public/js/102-tree-studies.js` is the
"Unknown Island Trees" artifact's own code (its seeded rng and seed slots, bark and leaf canvases,
`tube`/`blob`/`leaf`/`grow`/`frond` and the oak, pine, giant, cypress and palm builders), minus its
ground dressing and lights, drawn with the game's toon materials (`soft`). Each kind (oak, blossom,
pine, snowy pine above the Teeth's snow line - 45, giant, cypress in the Mire, palm) is grown as 4
variants (variant 0 is the study's tree), each at 3 levels from the same seed (`LODS`: tube
radial/segment counts, blob detail, every Nth leaf card and frond leaflet; the far level keeps only
the main forms and skips twigs), merged into one mesh per material and shared by every tree of that
variant (`geometry.userData.shared`, so `disposeTree` leaves it). Beyond the third level a tree is a
picture of itself (rendered once per variant into a 256px target) on a card that turns to the camera.
`UI.onFrame` picks the level by distance (`lodDist()`: 10/24/40 m, or 0/8/22 m at Low graphics,
`lowGfx`, which never shows the full level). Leaf cards are alpha-tested, so they're in `noInk` and
carry a `customDepthMaterial`; only a shadow-only copy of the far level casts shadows. The canopy's
bottom for `leafCeiling` is the 15th percentile of the leafy vertices (`userData.leafBottom`, at least
2.1 m), read by `topOf` in `380-jumping.js`, since a few cards droop lower. Palms keep 6 coconuts
(two shown per coconut the server counts). The Wood's giant (`109-the-wood.js`) is the study giant
scaled to its height. Roughly twice the old trees' cost in a dense forest when drawn in software;
at Low graphics the browser tests' forest walks run as before.
Tree heights (flag `treeheights`, on): `maxScaleFor` gives each tree a full-grown height in m
from `RULES.TREES` (SMALL, or TALL for TALL_SHARE of them) as a size against `TREES.BASE`
(4 m), so `sizeOf`, chops and growth work as before; `WG.treeHeight` and `WG.tooBigToChop`
(NO_CHOP x `RULES.FROG_HEIGHT`, 1.86 m, or more: `gather.js` says it's too big, the client's
label and swing agree). In `102-tree-studies.js` a tree is scaled to its height exactly
(`BASE / (natural H + lift)` on the body, the size on the mesh), and its trunk is lengthened by a
`lift` (`liftFor`, in steps of a tenth of the tree) so its leaves start at least `TREES.CLEAR` m
up: `liftUp` cuts the variant low on the trunk (`natural().cut`), stretches the trunk (and ivy
up it) and moves every branch, card and lump above the cut up whole. What a builder grows inside
`onGround()` (roots over the ground, the pine's boulder, the cypress's knees) is never moved, and
what it grows inside `aloft()` (the pine's whorls) always moves up whole, however low it hangs. Lifted variants are cached
per lift, so a tree's fuller levels are only grown when it's first shown near (`fill`); its
leaf spread for bumping into leaves comes from `userData.leafR`. Far pictures are the tree's
own width and height (they no longer stick up above wide trees).
Held items (flag `items2`, on): `public/js/114-item-looks.js` builds every item the way the hand
holds it (fist at the origin, a tool's head down -y, the axe's edge toward -x, the picks' points
along z), from shared shape helpers (`tubeGeo`, `stick`, `slab` with [face, edge] materials split
into one mesh each, `rockGeo`, `lump`, `roundBox`, `wrap`) exported as `UI.looks`. heldModel
(120) asks `UI.items2.held(key)` first; fish hang by the tail, lumps sit centred in the palm, and
the result is merged with `bake` (100; `mergeGeos` now carries vertex colours). The torch keeps
its flame group (`userData.flame`, for the torchlight flicker) and the rod gives `userData.tip`
for the fishing line (393).
The Wood's finishing touches (C4, flag `region-wood`): canopy walkways from `WG.walkways(giants)`
(shared, pure: a pair of giants is linked if under `WOOD.WALKWAY.LINK` m apart, so every client builds
the same from whatever giants it has; platforms `HEIGHT` m up, bridges edge to edge with a sag;
`WG.walkwayAt` gives the deck height), drawn by `public/js/113-wood-walkways.js` (rebuilt as chunks
come and go) and stood on through `floorAt` (380); the server lets `stand` go to `MAX_STAND` in the
Wood so friends see you up there. In `109-the-wood.js`: a drizzle (the weather's rain, always on in
the Wood) and grey-green mist (fog eased in and put back), waterfalls at `WOOD.FALLS` (a scrolling
ribbon that follows the ground, bowing out where it falls sheer, a pool, foam rings and spray; built
on welcome with the big world), and `UI.grassMul`, which thins 091's grass to `WOOD.PHONE_GRASS` on
phones in the Wood.
Swords, the spear and the club (flag `swords2`, on; `UI.swords.on(key)` says which): `public/js/122-sword-moves.js`,
from the "Actual Frog + Sword" study. For the spear and club the three moves are variety only (the
server's combo is a sword's). A quick hit's move lasts the weapon's swing time, clamped to .6-.76 s. `holdIn` (120) puts a sword in a pivot (`UI.swords.grip`: the closed fist, blade forward, flat side
out) and `showGrip` swaps the right hand's open fingers for three closed round the hilt. `UI.swords.held(key)` adds the axes and pickaxes: gripped the same way (a pickaxe unspun, `grip.spinFor`, so its points stay up and down) but swung with their own chop and strike (an axe's blade turned down like the pickaxe's points; its chop stays the side sweep, the arm low and the blade turning sideways to lead). Every attack goes the way the frog faces (`face`), not the camera (`aimFace`, now only for casting and setting a raft). At rest the arm
hangs at `REST`. `startSwing(av, 'sword', t, heavy)` picks the move from the combo (quick hits within
`COMBAT.COMBO.WINDOW` run 0, 1, 2 like the server's count; heavy: 2), and `swordPose` lays the move,
posed on a plain object, over the whole frog at the end of `poseCastaway` (the legs keep walking). 392
sends your attacks and other players' `fx` through it.
World objects (flag `world2`, on): `public/js/116-world-looks.js`. Each part that draws a thing
asks `UI.world2` first and keeps its old shapes when the flag is off: bush/rock/ore/dig (100),
fireBase and pot (140), pennant (145), lantern (150, its core is the one glow mesh), carvingStone
(180, returns the face's z), board, noteMat and sackExtras (190), plantedTorch (138), washup
(160; the bell group is `userData.bell` for 390's swing), raft and zip (394), echo (396). The
regions' things are wrapped in place (`UI.things[type].make`), keeping the same `parts` so the
state code is untouched (amber lumps, ice slabs and crystal points are still one child per
piece). Springs are built at load in 040 (`springMeshes`) and swapped on welcome. Small animated
bits (pennant flag, vines, the fish under an ice hole, boss echo shells) run from one `UI.onFrame`
while in the scene and within 60 m. No additive glows, so nothing new needs `noInk`.
Grass (flag `grass2`, on): `public/js/091-grass.js` grows five kinds of clump from the tree
studies' parts (lumpy `blob`s, leaf `cards` with drawn veins, twig `stalk`s, `frond`s; canvases
`blade`, `wisp`, `needle`, `clover`): crowns, fans, meadow, ferns, carpet. Each is grown once and
drawn as instances; `MIX` says which grow in each biome (and how much of each kind's `n` per
chunk), `thickness` (fbm at ~30 m) makes bare clearings and dense patches, and each chunk gets a
random .6-1.4 multiplier. Only the chunks within `GRASS_VIEW` (1) of you have grass, built one per
0.4 s beat. Materials sway in a vertex shader (height squared, each instance on its own phase);
blobs and stalks are inked, cards are `noInk`. The old cone tufts in 090 skip themselves while
the flag is on.
Heights: each kind has a `tall` range (a y scale); `tallness` (fbm at ~20 m) makes patches of
short and tall grass, each clump jittered off it; clumps grow taller, never wider.
The grass field (flag `grass3`, on; 091's clumps and 090's tufts skip themselves while it's on):
`public/js/092-grass-field.js` covers all the grassy ground with single blades, not clumps. Cells
of `F.CELL` (4 m) round you (or the cutscene's focus) out to `F.FAR` (34 m), each grown once from its
own seed (`grow`: heights on the 1 m grid, blades on the ground's own triangles as `groundAt`;
none on sand below ~0.9 m, on slopes steeper than the cliff rock, above ~15 m, in the Teeth's snow,
round springs or in cave mouths) and packed ready to copy, a near and a far version (the far keeps
only blades ranked under `F.THIN`, 1.7x wider). One `InstancedMesh` in the toon material, filled by
copying the cells' arrays when the cells change (cells grow within 3 ms a frame); `fill()` grows the
whole field at once (tests). The vertex shader thins blades by rank between NEAR-4 and NEAR+3 m,
shrinks them to nothing towards FAR, and bends them: a slow fbm gust rolling one way, a flutter, and
away from frogs within `F.PUSH` (1.25 m, strong: capped so a blade bends to 0.95 of its height, never flat). Behind each moving frog
the last few spots it stood on (`trails`, up to 3, kept `F.TRAIL` s) push with a decaying cosine, so the
blades spring back upright, swing past and settle: a swishing trail. 12 pushes a frame in all (`MAXP`). Normals point up (and the back face isn't flipped) so a
blade is lit like the ground; colour goes the gallery meadow's deep green to soft yellow-green up the blade
(vertex colours, times `LIT` .74 since the gallery's are unlit and here the day's light falls on them) times a
per-blade, per-biome tint (`instanceColor`), warmer in big sunlit patches (fixed noise at ~30 m) and lighter where a
gust bends it. Heights are mostly short with the odd tall blade (`F.HEIGHT` .24-.84, `hv²`, more in tall patches). Blades are `noInk` and
write alpha `GRASS_ALPHA` (0.7): the ink pass draws no depth edges on those pixels, or every blade
would be outlined. `F.DENSITY` 48/m² near, times 1 on High, 0.8 Auto, 0.5 phones, 0.4 Low. With the
flag, 040's ground greens are the blades' own deeper greens (`cGrassA3`...), so the field's far edge
doesn't show.
The painted style (flag `painted`, on; Settings > Graphics "Painted look", `prefs.painted`):
`public/js/031-painted-style.js` patches three.js's own toon shader (`THREE.ShaderLib.toon` and the
`gradientmap_pars_fragment` chunk) before anything compiles, so every toon material gets it, those
with their own `onBeforeCompile` too (terrain, grass field, caves, far view). Light and shade become a
soft edge wandering with a world-space brush noise (`pBrush`), between a cool shade tint and a warm
light tint, plus a warm highlight, paint grain on every colour and a rim of sunlight round
silhouettes (stronger in the golden hours round t .28 and .72). Its uniforms (`pOn`, `pShade`,
`pLit`) are plain objects so the per-material uniform copy keeps them shared, and `pOn.x` switches it
at run time with no recompile (off = the old three-step gradient, unchanged). The ink pass (`paint`
uniform in 020, off on Low) adds a 5x5 Kuwahara brushstroke filter (`kStep` = pixel ratio), sun rays
marched over the depth buffer's open sky towards the sun, a colour grade (richer, cool shadows, warm
lights) and a vignette (all at `paint` 2; Low is 1). At `paint` 1 or 2 no ink lines are drawn and 390 skips the
normal pass, unless dread is above 0.3: then the lines fade back in with it (`smoothstep(.3, .8, dread)`).
The sky (`public/js/051-painted-sky.js`, same flag and pref): a dome (sphere scaled to half of
`camera.far`, following the camera, drawn first with no depth test or write, so the ink pass still
sees open sky) graded top/mid/low from 320's `skyCol` and `sunCol` each frame (HSL: deeper and more
saturated overhead, the horizon toward the sun's colour, peach round t .27 and .73), with the sun
as a glow in it (050's inked sun disc and rays hidden). The clouds are painted in the dome
itself: per sky pixel, where its direction meets a sheet `CLOUDS.H` m above the camera, two reads
of a 128x128 tiling noise picture (made once in JS) give the cover (`cCover`, lower in rain and
storms), a third read towards the sun lights them; `cOff` carries the camera's x/z (parallax) and
the wind; they thin out below about 11 degrees into the haze, take 050's cloud colour (`cLit`, and
`cShade` towards the sky's mid colour), and show only while 050's clouds would (`cAmt`: caves, under
water and cutscenes hide those). 050's 14 swirl cloud sprites are only drawn with the style off
(`material.visible`): as screen-aligned sprites they turned with the view. The
moon uses `moonTexture(phase, true)` (no ink ring). Mist and `scene.fog` take the horizon colour.
The stars (`public/js/052-stars.js`, any style): `public/data/sky.json` holds every star to
magnitude 5.6 (ra, dec in degrees J2000, magnitude, B-V; from XHIP via d3-celestial, BSD:
`public/data/SKY-LICENSE.txt`) and the 12 zodiac figures; drawn as one Points (size and brightness
from magnitude, colour from B-V, a twinkle, dimmed near the horizon) plus LineSegments and name
sprites (`prefs.starLines`), in a group centred on the camera whose matrix is the sky's turn. The
astronomy: the island is on the equator (east +x, north -z, so the celestial pole is on the -z
horizon); `sunAt(day, t)` puts the sun at ecliptic longitude L0 + 360 * (day + t) / YEAR (96 days, 226
degrees at day 0, where the old fixed tilt had it) and gives its declination and right ascension;
sidereal time = the sun's RA + its hour angle ((t - .5) turns); a body at hour angle H and
declination d is at (-cos d sin H, cos d cos H, -sin d). 390 takes the sun's direction from `sunAt`
and the moon's from `moonAt` (ahead of the sun by its phase, `WG.moonPhase`: new beside it, full opposite;
with both down the night light comes from overhead, `upLight`), so its noon height follows the seasons. Stars show with the dark
(`-sunDir.y`), not in rain, storms, caves or the cinematic's underwater; with no depth written the
ink pass and the painted filter still treat them as sky. The painted dome (051) darkens at night
and its cloud layer clears on clear nights (`cAmt`), staying in rain.
The sea (`public/js/139-painted-sea.js`, same flag and pref) chains onto `seaMat.onBeforeCompile`
(after 135's cave cut-out) and, at `wOn`, repaints the toon result: colour from the water's depth
(a 128x128 map at 3 m round the camera of `heightAt` below sea level, 0-8 m, double-buffered and
rebuilt 16 rows a frame once you're a quarter of the way to its edge), noise ripples for a normal,
the painted sky's horizon (`low`, 051) reflected by Fresnel, sun glints, shore foam and a wash
band, alpha lower over the shallows. Its light is the toon light divided by its own colour, so
shadow, night and fires carry over. 080's crests swap to a soft white curl texture.
Browser tests leave the flag off unless they ask (like `grass3`); the smoke test asks.
Ink distance (flag `inknear`, on): the ink pass's lines fade out between `RULES.INK.NEAR` and `FAR`
(22-34 m) of the pixel's depth (`inkFade` uniform in `020-ink-pass.js`, set each frame); off, the
old 60-120 m.
Performance (measured with `renderer.info` per pass): the normal pass draws only to
`RULES.INK.FAR` + 8 m (camera.far shortened for it, with `inknear`); the shadow map is drawn once a
frame (`shadowMap.autoUpdate` off, `needsUpdate` set before the colour pass; it used to be
redrawn for the normal pass too), over a 44 m square; a light budget (390, before drawing) lights
only the nearest, brightest point lights, Low 2, Auto 4, High 8, every point light in the scene
counted (the dock's lanterns too), and always exactly that many (spare unlit ones in `spareLights`
make up the number), so the shaders never rebuild when one comes or goes; the rest still glow, they
just don't light the ground (every light costs every pixel, and a change in their number recompiled
every shader: a stall at dusk); `381-solid-tops.js` measures the village, the projects and the
dormant wreck once each time they're (re)built (a half-metre grid of their highest point, every
vertex plus samples inside big triangles; tens of ms): their `UI.blockers` stand that high
(`blockerTop`: glide or jump over them), and every cell's top is a floor in 380's `floorAt`, so you
land on roofs and on the wreck (her walls, 398 `hullBlockers`, come from that grid too: each metre
whose shape stands above the sand and reaches below head height, so a big flat hull panel has no gap); a light coming into the budget fades up over ~0.5 s (`userData.bk`
scales the owner's own intensity, kept in `userData.base`) and lit ones hold their place unless
another is clearly nearer (x1.35). The 4 `fireLights` (fires, lanterns, village lamps) each stay
with their source (`userData.src`) while it's among the nearest, fading out there before moving to
fade in at the next, so walking never pops the light round you; the pixel ratio tops out at 1.5.
Trees (`102-tree-studies.js`) are drawn through `drawBatches()`: one InstancedMesh per part of each
variant, level and lift (and per picture, and for the shadow proxies within 24 m), filled each
frame from the live trees that pass a sphere test against the view; each tree keeps its own
meshes, hidden, so `topOf` and the leaf ceilings still measure it. The full level's crowns are one
detail step coarser, full detail within 9 m. Flowers (`090`) are merged per chunk into one mesh per
material with vertex colours. Forest: draw calls ~1,280 -> ~840, triangles ~1.17M -> ~0.89M; spawn
~1,100 -> ~630 calls.
(The start screen's "What's new" box and its Hidden Pages link were taken out on 1 Oct; the
Hidden Pages changelog is where changes are listed, linked from Settings.) With the `checkpoints` flag (P4), holding V (sit) by a lit clay hearth sleeps there (`UI.sitHold` in
`145-hearth-checkpoints.js`; a tap only sits), and 3 s asleep saves it as where you
wake (`server/systems/checkpoints.js`, `respawnPoint`; browser `145-hearth-checkpoints.js`:
the pennant, the map flag). The sleep look is in `120-castaways.js` `poseCastaway`: `sleepK`
eases in over about half a second, then the shut eyes (`av.eyesShut`), the z sprites from the top of
the head (`sleepZs`) and the blanket (`sleepBlanket`/`buildBlanket`: once the pose settles,
rays straight down measure the frog, the cloth sags from it to the ground, cloak colour). Details: CONTRACTS.md section 11.
Travelling by lantern light (W10, flag `fasttravel`): `server/systems/lanterntravel.js`
remembers the lit lanterns each player stands in the light of (`p.lanternsSeen`, saved in the
inventory JSON, sent as `welcome.lanternsSeen` and `lanternsseen`) and answers
`lanterntravel {from, to}` (both lit, you at `from`, `to` remembered, oil by
`RULES.LANTERN_TRAVEL`). The browser part is `265-lantern-travel.js`: E at a lit lantern with
somewhere to go opens its panel (`UI.lanternTravel.open`, hooked into `act()`). Tests:
`tests/server/lanterntravel.test.js`, `tests/browser/lanterntravel.test.js`.
The Hidden Pages have a search box (top of the contents; the script at the end of
`public/hiddenpages.html`): it filters sections, list items and table rows by word starts,
keeps spoilers closed (tagged), and skips text for flags that are off.
Its creature viewer (UI-15, section `#creatures`, behind a spoiler) is the game itself in a frame:
`/?mobview=<kind>` (`public/js/397-mob-viewer.js`) hides everything but the picture, never joins,
stands one creature (`MOB_KINDS[kind].make`, posed by its own `pose` with a stand-in mob) on the
title screen's spot with the props around it hidden, and turns the camera round it (drag, wheel).
The page picks the creature with `postMessage({ mobview })`; a new mob kind needs a button there
(inside its flag's `data-feature`) and, if its idle pose needs it, an entry in `POSED`.
Torches above ground (flag `torchlight`): `server/systems/torches.js` burns a torch in hand
outside caves too, adds torches (in hand and planted) to `lights()` and to warmth
(`torchWarm`), and keeps planted torches in `island.torches` (not saved: they last minutes).
G with one torch in hand (`dropitem` without `stack`) plants it (`plantTorch`); `act 't<id>'`
takes it back (`pickTorch`). Browser: `138-torches.js` (planted models, a pool of three
flickering lights on the nearest torches; with the flag on it takes over from the caves'
torchlight), plus torches in the fog map (`390-loop.js`). Tests: `tests/server/torches.test.js`,
`tests/browser/torches.test.js`.
Calling out (P11, no flag): `call` message, rate-limited in `server/systems/chat.js`
(`RULES.CALL`), broadcast as `{ t: 'call', id, name, x, z, under }`; `285-calling-out.js`
plays a panned, distance-faded call (muffled through a cave), a bubble, a compass note for
far players, and a fading ring on the map (a `UI.mapLayers` entry).
On joining, `island.safeSpot(x, z)` (players.js) puts anyone whose saved
spot is sea, behind the Veil or a cave mouth back on the beach, so flags can be switched off.
With the `mouselook` flag (P1, on since 30 Sept), `305-mouse-look.js` locks the pointer on a click on the island
(desktop mice only, `(any-pointer: fine)`) and turns `yaw`/`pitch` from `movementX/Y` with the
same sensitivity and invert settings as dragging. A frame hook frees the pointer whenever
`state !== 'play'` or `panelOpen()` (panels, chat, the intro), and after the last panel closes
tries to lock again; browsers refuse that without a click (always right after Esc), so a
"Click to continue" pill (`#lockPill`) shows instead. Esc while locked never reaches the page:
`pointerlockchange` sees an unlock we didn't ask for (`freeingByUs`) and opens settings, and
`lookFreedAt` keeps a late Esc keydown from closing it again, and `escClosedAt` (240-input.js)
keeps an Esc that closed a panel from also opening settings when the browser frees the mouse on it. The ink crosshair (`#xhair`) is
projected each frame onto `target` (what E would use), or 2.2 m in front of you, but stays
hidden (players found it in the way) unless a `UI.crosshair.hittable` function says something
you can hit is aimed at (P6). `html.inkcursor` swaps every cursor for an inked one. The wheel
cycles the hotbar (`wheelSlot`, 40 units per step) and Ctrl + wheel zooms. Zooming goes
through `zoomBy` (300): at the nearest 5 m, pushing in a little more (`FP.PUSH_IN` m of zoom)
sets `firstPerson` (flag `firstperson`), and pushing out (`PUSH_OUT`) clears it; 390 then puts the
camera at the frog's head looking along yaw and pitch (`(.35 - pitch) * 1.3`, so .35 is level) and
hides your own frog, and 135's cave camera leaves it alone. In its place 391-first-person-hands.js
draws two forearms and webbed hands (skin and cloak from `hero.look`) in a group copied to the
camera each frame, with `heldModel` in the right palm at .6 scale, turned each frame by the arm's
inverse so it stands up in view (torch, lamp and oil as built, held out in front; tools and swords
flipped up from hanging). They sway with `hero.walk`, dip on `hop.land`, rise with the jump charge
and the glide, and the right arm swings with `hero.swingT`. The torchlight (135, 138) asks
`UI.fpFlame()` for the flame in your hand and `UI.fpLight(pos)` puts the light 2.4 m ahead of
you (beside your eyes it glares off the hands), dimmed by day. With `fphands2` (on) those hands
step aside for 391-first-person-hands2.js, which looks held rather than floating: hands with
two-jointed fingers that close into a fist (`curl`); a tool, weapon, torch or the rod goes through
the fist with its head out of the thumb side (its far point turned to -y first, so the torch, built
pointing ahead, fits too), anything else is carried upright at the palm. Poses are keyframes in
camera space (`P(wrist, forearm direction, thumb direction, closed)`, turned into a hand rotation
by `quatOf`); `SWINGS` has one per job (chop, mine, slash, dig, raise, reach), picked from
`hero.swingKind` and what's held when `hero.swingT` jumps up; a middle key in each strike makes it
arc through the front rather than the short way round. Springs give the hands their lag behind
yaw and pitch and their lift and dip on take-off and landing; switching what's held drops it out
of view and raises the new one. It overrides `UI.fpFlame` and `UI.fpHands` while it's on. The leaf glider (386) belongs to your frog, which first
person hides, so after posing it each frame it's lifted into the scene where it is (`scene.attach`,
back onto the frog next frame), a little lower and further forward so its bar shows over the view. Its lines
run down to your first-person fists (`UI.leafGlider.handsAt`), raised to grip them while you glide.
The swing in first person is chosen by what's held, not by the swing's kind (an axe chops, a pickaxe
mines, a shovel digs, the rod casts); the held model is always `hero.heldKey`, never 120's stand-in
swing tool, which now only appears for an empty hand. `UI.fpRodTip` gives the rod's tip to 393's lines.
The rod is held as a sword is. Its cast, its line-out pose and the pickaxe's swing (like hammering a
nail) are made with `hinge`: the rest pose turned forwards or back in its own plane, partly at the
elbow and partly at the wrist (`w`, the tool tipped in the fist), so they never roll sideways. A spear's
thrust and the shovel's dig are posed with `PR`: given the way the tool points, the fist's grip turns
to run along it and the forearm is squared to it. Tools come back from a strike through a key in front of you, never by
the short way round, which rolls them over sideways.
The strikes (chop, mine, dig) keep the forearm pointing on into the view and the tool's head out to the
left of the fist, so the arm doesn't sweep across the screen and hide what it hits. A spear thrusts
(`thrust`, aimed along r like the rod: a swing with `aim`), a sling is thrown overarm (`throw`), a bow is
brought up ahead of you (`draw`). Eating or drinking (hold E: 255's `UI.eating`) lifts what you carry to
just under your mouth, bobbing with the bites; a bucket tips towards you. `UI.fpHandsDbg({ held, swing,
u, eat })` holds any of these still, for tests and for checking poses.
Third person is right-handed (flag `righthand`): a frog faces +z, so the arm built at +x and named `armR`
(the one that holds things) was its left. `rightHanded` (120) puts a group with `scale.x = -1` between
the root and the body, so the whole frog is drawn mirrored and every pose stays as written. Two
things allow for it through `av.flip`: the head turning to the camera (124) and the glider's lines (386). Also in
first person (390): the eye is at the frog's own eyes (`FP_EYE`, 1.72 m, measured on the model; in
a cave, kept under the roof) and follows `hop.y` exactly, so you see your own jumps (`fpEyeY`, eased on
the ground over steps), and goes down wherever the model's head goes (crouching to jump, landing, sitting on the ground or a
seat, asleep): the head's height over the root is read off the posed model each frame and compared
with where it is standing (`fpHeadRest`, followed gently while you stand or walk), and `face` follows the look (`yaw + PI`), so friends see you turn and
zooming out finds you facing the way you looked. The two were tried side by side first in a
preview page. Tests: `tests/browser/mouselook.test.js` (runs its server with `FEATURES=mouselook`).

## Swimming and diving (flag `swim`)
Deep water (`heightAt` below `RULES.SWIM.DEEP`, -1) was a wall on both sides; now it's swum in,
out to `SWIM.RANGE` m from the beach. Client, `public/js/388-swimming.js`: `swimActive()` (deep
water, not riding, flying, climbing or up on the dock) takes over the jump physics in 380's
`stepHopInner` (`stepSwim`: `hop.y` is the height from the -0.75 the sea is drawn at, `SURFACE`
floating, below it under water; Z / the Dive button down, Space up, else floating up); 390 moves
you at `swimSpeed` and lets you into `swimWater`; 385's `travelPose()` is `'swim'` or `'dive'` (more
than 0.35 m under), sent as the pose with `stand` = `hop.y`, and `travelDrain()` uses `SWIM.ENERGY`
/ `TREAD`; 120's `poseTravel` draws both (`poseSwim`: one stroke cycle `swimCycle(t, moving, dive)` 0..1, `armStroke` reach / sweep out / pull in / slide forward and `legStroke` drawn up then kicked; lying flat at 1.25 rad with the head just out of the water and the body centred on you, 1.42 under water, upright treading water when still). In first person 391's hands2 plays the same cycle in camera space (`SWIM_KEYS`, mirrored for the left hand; sculling when still), the held item put away. The
camera may go under the water when you dive; while it's under, the fog and background go sea-green,
the sea is drawn double-sided, the sky, clouds and the island's own fog (`seeFar`) are put away.
Bubbles rise from your head; the breath shows as ten bubbles (`.breath`). Server,
`server/systems/swimming.js`: `swimOk(x, z)` (players.js onPos accepts deep water with it, and only
then the poses `swim` / `dive`, snap pose 4 / 5, `stand` down to -MAX_DEPTH), `onTick`: breath down
while diving deeper than `UNDER`, back `REFILL` times as fast otherwise, sent as `{ t: 'breath', v, max }`;
at 0 health goes at `DROWN`/s, cause `'drown'`. Tests: `tests/server/swimming.test.js`; `move` and
`projects` run with `-swim` to keep checking deep water as a wall and the dock's edges.

## The Tidewife's animation
`public/js/mobs/tidewife.js`: her eight legs are each a group pivoting at the hip (`legs`), each
claw's pincer two halves hinging at its base (`arm.userData.top` / `jaw`); moss, rot and barnacles
grown on a leg, claw or pincer half are moved onto it before baking, so they go with it. `pose`:
the walk is two alternating sets of four (lift and swing from her speed, measured from where she's
drawn: `m._spd`); the claw attack winds up (drawn out and back, pincer gaping) for 0.6 s then snaps
shut across in 0.3 s (CLAW.MS 900), eased back in `recover`; rearing, both claws up with pincers
snapping; throwing, the left claw hauls back and heaves. Waking (flag settlement): `bossAppear`
spawns a woken dormant boss in its `wake` state if it has one; the Tidewife's lasts `WAKE_S` (4.2 s,
server/bosses/tidewife.js) and `wakePose` plays it: lanterns sputter and flare, she rises out of the
sand (from 398's DORM_SINK), legs unfold and stamp, claws burst up and snap twice. The creature
viewer (`/?mobview=boss_tidewife`) can hold a state at a moment: `__mobview.hold(state, s, walk, turn)`.

## Read the Tide: the fighting revamp (flag `combat2`, with `combat`)
Rules in `RULES.COMBAT2`; server `server/systems/combat2.js`, client `public/js/392-combat2.js`.
- Tells: `island.mobs.telegraph(mob, { ..., tell })` carries `'white'` (default) or `'red'`; the client
  colours the mark and flashes a glint over the creature for the last 45% of the wind-up (135).
- A blow on a player goes through `damagePlayer(p, amount, { mob })` (or `combatGuard(p, amount, { mob })`):
  with a `mob`, `answerBlow` first gives `'perfect'` (a roll started within PERFECT.WINDOW + LAG),
  `'parried'` (guard raised within PARRY.WINDOW + LAG of a white blow: `mobs.reel`, poise, riposte),
  `'blocked'` (white on a guard: energy), or null (a red blow breaks the guard, `guardBreak`).
  Bosses, the dummy and the Stilled's touch pass their mob; knocks from the Crawler, Hung and
  Leaning don't (yet), so they're dodge-only. `{ t: 'guard', on }` raises it (broadcast to others).
- Poise (server/mobs/index.js): `mobs.hit` from a player adds dealt damage x POISE.HIT (heavy x
  HEAVY) up to `poiseMax` (a boss's own `poise`, else MOB/BOSS x its health); full: `crackUntil`.
  `reelHold` freezes a reeling or cracked mob (no state function) and, when it ends, sends it to
  its `recover` state (or start). A kind's `open` states (keeper kneel, ram dazed, mother fallen)
  never crack. combat.js `strike`: a heavy blow on a cracked mob is a finisher (CRACK.FINISH x);
  a hit after a parry gets RIPOSTE x. Hits, parries, perfect rolls, finishers add Glow (`glowAdd`,
  `{ t: 'glow', v }`), which ebbs out of a fight; `{ t: 'lantern' }` spends GLOW.BURST on a burst
  (light, fire, `lantern` tags; the Tidewife's adjust burns all her kelp on `lantern`).
- Feedback: `{ t: 'cfx', k: parry | perfect | block | break | crack | finish | riposte, p, id, x, z }`:
  words over the spot, a camera jolt, a teal wash on a perfect roll, a gold ring under a cracked
  mob, the boss bar's poise strip (396, from `mobhit`'s `poise`/`pmax`).
- Hands: 392-combat2 `handsPose` lays the guard (eased `guardK`), parry snap, guard break and lantern
  raise over the frog's pose each frame (mine and friends', from `guard`/`cfx`/`burst` messages);
  391-first-person-hands2 blends `GUARD_R`/`PARRY_R`/`BREAK_R`/`LANTERN_R` (mirrored left) from
  `UI.c2Pose()`. `__dbg.c2hold` holds a pose still for checking.
- The guard needs a sword, the spear or the club in hand with flag `weaponguard` (`WG.guardsWith`,
  checked by the client's `UI.guardsNow()` and the server's `guard`). Its pose then holds the weapon:
  third person, both fists out at the chest (`WGUARD` in 392-combat2) and the held item turned about
  the forearm so the blade lies across (`bladeTwist`, restored as the guard drops or a swing starts);
  first person, `WG_FP` in 391 (`WGUARD_R`/`WGUARD_L`, the blade across the view between the arms).
  A parry with it (`parryK`, the bump over the parry's first .35 s): third person adds `WPARRY` to
  the arms and turns/tips the blade further in `bladeTwist`; first person blends `WG_FP.pr`/`pl`
  (`WPARRY_R`/`WPARRY_L`) in place of the bare-hand `PARRY_R`/`PARRY_L`.
  `UI.wguard`, `UI.wparry` and `UI.fpGuard` tune them live.
- Controls: guard = right mouse (pointer locked) or bind `guard` (X), phone Guard button; roll =
  double-tap Shift (as before); lantern = bind `lantern` (L), phone Lantern button.
  Both mouse buttons at once: a browser sends pointerdown/up only for the first button pressed and
  the last let go; the other one's press or release is only a `pointermove` (with `e.button` and
  `e.buttons`). So 392-combat2.js (guard) and 392-combat.js (the swing, `byMouse`) also watch
  pointermove, or a guard or wind-up let go mid-chord stays stuck.
- Bosses were made harder alongside (each file's header and `tune`): shorter gaps, red and white
  blows mixed, follow-ups aimed where you went (Tidewife claw2 and surge, Keeper double stamp,
  sweep into stamp and the rising quake, Mother's double drop and her thrash while fallen, Ram's
  hook and charge-back), more health on the Tidewife (520), shorter open windows.
Tests: `tests/server/combat2.test.js`.

## Creatures that fight back (flag `mobfight`, with `combat`)
- `server/mobs/fight.js` is the shared attack (the Stilled, the Frozen, the Crawler, the Hung, the Leaning) (not a kind): `Fight.begin(island, mob, p)` draws a
  white cone (`REACH`, `ARC`) or, every `GRAB_EVERY`-th attack, a red line, and returns
  `'windup'`; the kind's `windup` state calls `Fight.windup(mob, island, onHurt)`, which after
  `WIND` (`GRAB_WIND`) s runs `damagePlayer(p, DMG, { mob, knock: grab })` for everyone in the
  shape (so guard, parry and perfect rolls answer it) and returns `'recover'`, which the kind
  holds for `RECOVER` s. A parry or crack clears `mob.telegraphed`, and the blow is lost.
  Rules: `RULES.MOBFIGHT.<KIND>`. A landed blow broadcasts `cfx` `struck` (a shake for you, 392-combat2).
- The Stilled (`mobs/stilled.js`): within `NEAR` m being watched no longer holds them (they
  creep at `CREEP`); within `RANGE` they attack; they no longer knock and vanish on reaching you.
  Browser: `public/js/mobs/stilled.js` hangs the arms from shoulder pivots, and `poseStilled`
  raises them overhead in `windup` and brings them down in `recover`.
- The Frozen (`mobs/frozen.js`): within `RANGE` they swipe; a hit also takes `TEETH.FROZEN.DRAIN` warmth.
- The Crawler (`mobs/crawler.js`): within `CRAWLER.RANGE` on the floor it claws (state `claw`,
  then `recover`); its lunge's line is `tell: 'red'` and goes through `damagePlayer(..., { mob,
  knock: true })` (`LUNGE_DMG`), dragging you only if that comes back 'knocked'.
- The Hung (`mobs/hung.js`): the drop's ring is red and lands through `damagePlayer` (`DROP_DMG`,
  knocking once per the knock cooldown); down (`fallen`, timed from `mob.downAt`, `GROUND` s) it
  swipes at a frog within `RANGE` (`swipe`, then `recover` back to `fallen`).
- The Leaning (`mobs/leaning.js`): in `stand` (between gusts) it strikes at a frog within `RANGE`
  (`windup`, `recover` back to `stand`). Its gust shove is unchanged.
- Browser: the Crawler rears for `claw` as for its lunge (crawler2.js), the Hung rears up and
  throws itself forward (hung.js), the Leaning draws back and snaps forward (leaning.js).
- `Fight.open(island, p, mob)` matches the frog's cave to the mob's (`mob.cave`), and
  `Fight.nearest` picks the closest frog it can hit.
- Off (`FEATURES=-mobfight`), all of them behave as before. Tests: `tests/server/mobfight.test.js`,
  and a `(mobfight)` test each in crawler, wood and stair (`mobs.test.js` runs with the flag off).

## Health bars over creatures (flag `mobbars`)
- `Mobs.snap()` (server/mobs/index.js) appends an ordinary creature's health, `hp / maxHp`
  (0-1), as the row's 8th item (`extra` is then `null` if the kind has no `view`). Bosses and
  the helper kinds they bring (`BOSSY`: the Keeper's stones, the Mother's vines) and anything
  with 1e5+ hp are left out.
- `public/js/136-mob-bars.js`: a sprite bar per creature within `RULES.MOBBARS.NEAR` of you,
  over the top of its model (measured from its bounding box every half second, so it follows
  the Hung up into the branches and the Crawler onto the roof), fading out over the last
  `FADE` m. `mobhit` drops it at once; a pale trail eases down after. `UI.mobBars` for tests.
Tests: the `(mobbars)` test in `tests/server/mobfight.test.js`.

## Tougher creatures (flag `toughmobs`)
- `Mobs.spawn` (server/mobs/index.js) gives the Crawler, the Frozen, the Hung and the Leaning
  their health from `RULES.COMBAT.TOUGH.HP` (a spawn's own `opts.hp` still wins; needs `combat`).
  `hit()` stamps `mob.hitAt`; `Mobs.mend(mob, dt)`, run each tick, heals `TOUGH.MEND.RATE`/s once
  it has gone `TOUGH.MEND.AFTER` s unhit. (The Stilled keep their own `STILLED_HP`/`STILLED_MEND`.)
- (flag `mobspeed`) `pace()` (exported from mobs/index.js) is `RULES.COMBAT.MOB_SPEED`: the Stilled's
  stalk and creep, the Crawler's `follow`, the Leaning's gust and the Frozen's walk are multiplied by
  it. (The Hung only hangs and drops; the Stilled dousing a fire for the quest are left alone.)
Tests: `tests/server/toughmobs.test.js`.

## Taking a fire apart (flag `firetake`)
- Server `fires.js` `takeFire` (message `takefire`): the builder (`f.builtBy`, now also set on new
  fires in memory; loaded fires already had it) or an admin, or anyone once it's burnt out (fuel 0);
  never an `eternal` (village) fire. `crumbleFires` (from time.js) removes a campfire cold for
  `FIRES.campfire.crumble` s (in memory `f.coldFor`; not hearths, not with a bucket on).
  Removes it like the fog does in lanterns.js (a bucket on it to a sack, `deleteFire`, `unfire`),
  clears any online frog's checkpoint on it, and gives back `FIRES[kind].back`. `fireView` now
  carries `by` (and `eternal`).
- Browser `141-fire-take.js`: E on one of your fires waits (UI.acts) to tell a tap (fed, as
  before, on release) from a hold (`HOLD` .9 s, a ring by the crosshair: sends `takefire`). Only a
  key press starts the hold (a capture-phase keydown), so the phone's E button still just feeds it.
  The fire's prompt adds "hold E to take it apart" (230-actions.js).
Tests: `tests/server/firetake.test.js`.

## Bosses' rhythm (flag `bossrhythm`)
- `RULES.BOSSES.RHYTHM`: `GAP` stretches every boss's wait between attacks (`island.bossGap(g)`,
  used where each boss file checked `GAP[...]`); its targeted blows (the Keeper's stomps, the
  Mother's drops, the Tidewife's wreck, the Ram's charge) are aimed by `island.bossAim(p, ms)`:
  ahead of the frog by `LEAD` of how it's moving over the warning (`p.bossV`, smoothed in the boss
  system's tick for frogs in the arena), at most `LEAD_MAX` m; and in `combatGuard` a roll only
  dodges a boss's blow (`mob.bossId`) if it started within `DODGE` (+ `COMBAT.LAG`) s of the blow.
  The practice boss is left as it was.
Tests: `tests/server/bossrhythm.test.js` (on the functions themselves).

## Tougher bosses (flag `toughbosses`)
- `bossHp(def)` in `systems/bosses.js`: a boss's full health is `RULES.BOSSES.TOUGH` times its
  file's `hp` (the practice boss as it is), used wherever `def.hp` was (calling, appearing, the
  extra per frog, leaving whole). A fight resumed after a restart keeps its saved health.
Tests: the `(toughbosses)` test in `tests/server/bossrhythm.test.js`; `tidewife.test.js` allows for it.

## Bosses hit harder (flag `bosshits`)
- `damagePlayer` (systems/combat.js) multiplies a blow by `RULES.BOSSES.HIT` when its `mob` has a
  `bossId` (not the practice boss), before the guard/parry/roll checks. Blows passed without
  `mob` (the Keeper's wrong-stone jolt) are left as they were.
- (flag `mobhits`) likewise any other creature's blow (`mob` without `bossId`, not the straw
  dummy) is multiplied by `RULES.COMBAT.MOB_HIT`.
Tests: the `(bosshits)` test in `tests/server/bossrhythm.test.js` (both flags).

## Faster bosses (flag `bossspeed`)
- `island.bossPace(id)` (systems/bosses.js): `RULES.BOSSES.SPEED`, or 1 for the practice boss or
  with the flag off. `bossStep` multiplies every step by it (the Keeper's stride, the Mother's
  drift, the Tidewife's wade, the Ram's walk), and the Ram's charge (`CHARGE.SPEED`) too. Wind-ups
  and gaps between attacks are unchanged.
Tests: the `(bossspeed)` test in `tests/server/bossrhythm.test.js`.

## Bosses harder to stagger (flag `bosspoise`)
- `stagger(mob)` in mobs/index.js: `RULES.BOSSES.STAGGER` for a boss itself (its kind's def has an
  `id`; not the practice boss, not the helpers it brings), else null. `poiseMax` is multiplied by
  `STAGGER.POISE`; `reel()` (a parry, the lantern) and a crack's length by `STAGGER.TIME`.
Tests: the `(bosspoise)` test in `tests/server/bossrhythm.test.js`.

## Feature flags and migrations
- **Flags:** `RULES.FEATURES` in `world-gen.js`, read with `WG.feature(name)` on both sides.
  The `FEATURES` env var on Render overrides them (`"slots,combat"`, `"-slots"`); the server
  resolves them once at start-up (`server/index.js`) and sends them in `welcome`
  (`public/net.js` applies them). Details: `docs/roadmap/CONTRACTS.md` section 1.
- **Migrations:** numbered files in `server/migrations/` (`.sql`, or `.js` exporting
  `up(q)`), each run once in its own transaction under a transaction-level advisory lock,
  recorded in the `migrations` table. `0001-baseline` holds everything the old `migrate()`
  did (all idempotent). Default content is seeded separately on every start
  (`seedContent()` in `store.js`). Details: CONTRACTS.md section 14.

## Wildlife (flag `wildlife`)
More bugs and small animals, proper models for all of them, and loot. Still the bug system: the
server holds one spot per creature and E catches it (`systems/bugs.js`).
- **Content** (`content/bugs.js`): `BUGS` gained `hours: [from, to]` (the clock, for dawn-only
  kinds), `maxH`, `weather: 'storm'` and `animal` (journal category `animals`, the "Creatures" tab).
  `BUG_LOOT[key]` is what a catch gives (`rare: [item, n, chance]` on top). `bugKindsAt(x, z)` is
  the one place the conditions are read. With the flag on a catch gives loot instead of +6 food.
- **Items and recipes** (`world-gen.js`): glow dust, chitin, wing scales, silk, feathers, venom,
  glass shell, lizard tail; recipes with `flag: 'wildlife'` turn them into tonics (existing `fed`
  buffs), bait, rope and lamp oil. Nothing new in the effect system.
- **Models** (`171-wildlife.js`): `UI.wildLooks[key] = { make(g, K), path(b, e), shy, lift, side,
  still, r, anim }`, built from a small kit (`UI.wildKit`: `ell`, `rod`, `legs`, `feelers`, `wings`
  drawn on a canvas). `170-bugs.js` uses a wild look when the flag is on (the old sphere models and
  `UI.bugLooks` otherwise): it places the creature by `path`, adds the shy offset (animals back
  away from you, birds lift), clamps it to 1.1 m from its server spot so it can always be caught,
  turns it to face its travel, beats `userData.flap` wings and calls `anim`.
- **Glow occlusion** (`050` `glowLayer.behind(material)`): halos are drawn after the screen pass
  with no depth buffer, so the material samples the scene's depth texture itself and discards
  pixels with something nearer (18 cm margin for the glowing thing's own body).
- Tests: `tests/server/wildlife.test.js`; the hooks `bug` (put one down) and `bugKinds`.
  To look at the models: `__dbg.wild()` lists what's drawn round you.

## Tree crowns (102-tree-studies.js `blob`)
A leafy crown is a `blob` with `clump`: big soft bulges and hollows over the ball, its underside
drawn up, lit by the true normal of that bumpy surface at each corner (two more points a step away,
a cross product), shared by every triangle meeting there, so it shades as rounded masses. Oaks get
40 leaf cards a clump (was 22). The lighter level uses the same crown detail as the full one (320
triangles a clump; it had 80, which read as blocks from a few steps away) and the bare far form 80.

## Sculpted models (173-sculpted.js, 174-sculpted-folk.js)
The second, detailed pass over the reef fish and the night folk. `UI.sculpt` is the kit:
- `loft(g, rings, { col(u, a), shape(a, u), n, up })`: a skin over rings `[x, y, z, rx, ry]` along
  a spine, coloured per vertex by how far along (`u`) and round (`a`) it is (bands, ribs, bark
  grooves, countershading). Bands need rings where they change: the fish resample their profile.
- `card(g, id, draw, w, h, at, xAxis, yAxis, { bend })`: an alpha-cut card drawn on a 64 px canvas
  (`finDraw`, `tuftDraw`, `ragDraw`, `weedDraw`), hinged at its root; returns the pivot.
- `piv`, `ball`, `cone`, `eye`.
`fishLook(spec)` builds a fish from a profile (half height and width along the body) with the
rear third on a pivot so the body bends as the tail beats. 174 re-registers `shuck`, `leshy` and
`draugr` with sculpted models that keep the first models' joints (`userData.nf`: `legs`, `arms`,
`body`, `head`, `jaw`, `tail`) and add `knees` and `elbows`, bent by a wrapper round
`UI.nightfolk.pose`. 175-sculpted-creatures.js does the birds, lizards, mouse, pika, turtle, manta,
anglerfish and seahorse the same way, keeping each first model's joints (`...was` keeps its path and
anim). `loft` winds its faces outward: a first version was inside-out, which culled the near side
and showed a fish's far eye through its head. To look at any model without playing: build it in an empty scene and render
to a target (the session's `sheet.js` did this; `__dbg.renderer` and `THREE` are on the page).

## The night folk (flag `nightfolk`, with `combat`)
Four hostile kinds from one file, `server/mobs/nightfolk.js` (`defs`, registered in `mobs/index.js`
after the single-kind files): `leshy`, `shuck`, `draugr`, `fetch`. Numbers in `RULES.NIGHTFOLK`
(when they come, how many, each kind's hp, speed, biomes and drop) and `RULES.MOBFIGHT.<KIND>`
(the shared fight in `mobs/fight.js`).
- States: `lurk` (drifting, looking for a frog within NOTICE) -> `hunt` -> `windup` -> `recover`,
  `stagger` on a hit. The Fetch goes `lurk` -> `mimic` (walking up at frog pace) -> `turn` -> `hunt`.
- `stepTo` never moves a mob into `lit()` ground (a burning fire, a lit lantern, the village), so
  they stop at the edge of the light; `view()` sends 1 while one is held there.
- The spawner is the first kind's `tick`: from day FROM_DAY, night factor over NIGHT, one every
  EVERY s, the kind picked from those whose `biomes` fit the spot. All removed at dawn.
- `onDeath`: a sack of the kind's drop, the killer's journal entry (`<kind>_slain`, category
  `night`), and REST seconds with no new one.
- A carried `ward_charm` halves NOTICE for that frog.
- Client `public/js/mobs/nightfolk.js`: models from `UI.wildKit` parts on pivots, one `pose` for
  all four (walk cycle from how fast the mesh moves, wind-up and recovery from the state), eye
  glows in the glow layer (removed when the mob goes), and voices synthesised in WebAudio
  (`tone`, `hiss`): a call on arrival and every 10-19 s, a snarl on `windup`, the Fetch's screech
  on `turn`, and a distant wail now and then while any is about. `UI.nightfolk.heard` lists them.
- Tests: `tests/server/nightfolk.test.js`, and a smoke test.

## Under the sea (flag `seafloor`)
- **The floor** (`world-gen.js`): `heightAt` is now a wrapper. `landHeightAt` is the old function;
  where it had levelled out below -5.2 m, `seaFloor` adds reef banks (up to about -2.2), rolling
  sand and trenches (to about -13.5), eased in over 0.8 m so nothing above -5.2 changes at all
  (a test checks every shore and shallow is bit-for-bit the same). `seaShape(x, z)` gives
  `{ reef, trench }` (0-1). Deep water stays deep (never above -1.5), so swimming, rafts and the
  walls round the sea behave as before.
- **Scenery** (`172-sea-life.js`): corals, fans, sponges, anemones, rocks, kelp and seagrass in 8 m
  cells from the seed, within 46 m, one InstancedMesh per kind with instance colours; kelp, grass
  and the soft corals sway in the vertex shader. No collision. `UI.seaLife.count()`.
- **Creatures**: they are bugs (`content/bugs.js`) with `sea: [minDepth, maxDepth]`, `reef` or
  `trench`; journal category `sea`. Their looks have `sea: true`, which keeps them below the
  surface (170). Loot as for wildlife; `deep_scale` makes the diver's draught, a `fed` buff
  `breath` that slows breath loss to `SWIM.DRAUGHT` (swimming.js).
- Depth you can see: the painted sea's depth map runs to 14 m and the water goes navy past 7 m
  (139); under water the fog darkens and closes in with the camera's depth (388: 32 m of view at
  the surface, 11 m at 13 m down); the sea floor's own colour is pale on the reefs and dark in the
  deep (040 `colorAt`).
- From above, the painted sea (139) lets you see down into it: its alpha falls with how steeply you
  look down (`Vw.y`) and rises with depth (to .93 at 7.5 m), so the reef shows under you and the
  surface closes over towards the horizon.

## Depth, cloud shadows and life in the air (the graphics pass)
All in the screen pass (`020-ink-pass.js`) and one new part (`053-ambient-life.js`); nothing on the server.
- **Contact shading** (`ao`, `aoK` uniforms): three pairs of depth samples either side of a pixel,
  compared in 1/depth (exact for a flat surface, so sloping ground doesn't shade itself); where both
  of a pair are nearer, it's a corner, and it darkens (cool, like the painted shade). Gated to 1.2 m
  so a far background isn't a corner; fades out 35-60 m; not on the grass blades or the Stilled
  (their alpha marks). Off on Low and once Auto has cut the filters (`fxCut >= 2`). `AO_R` in 390.
- **Cloud shadows** (`cloudSh`): two noises over the world position, drifting the way the clouds do
  (051's `CLOUDS.WIND`). By day under open sky only: 390 eases it to 0 at night, in rain, underground, under water, on Low.
- **The brushstroke filter** takes 9 samples, not 25: the eight outer ones lie between pixels (so each
  is already an average) and each of the four squares is four of them. Sun rays take 12 steps, each
  pixel starting at a slightly different point. Measured alone (`__dbg.postMs()`), the pass took
  under half the time in software rendering, with the two new effects in it.
- **Paint noise** (031): three noises a pixel instead of four, each hashing its cell's eight corners
  in two vector sines. A material with the define `PAINT_PLAIN` skips it: the grass blades do.
- **The grass field in tiles** (092): 4 x 4 cells (16 m) to an instanced mesh with its own bounding
  sphere, so three.js skips tiles out of view, and a cell growing or thinning refills only its tile
  (the whole field used to be sent again). `UI.grassField.tiles()` says how many are in view.
- **The beach** (040 `colorAt`): the sand's colours are its albedo under about 1.5x light (the old
  pale sand clipped to white at noon); two dry tones mixed by noise and a damp band by the waterline.
- **Life in the air** (053): pollen and leaves (quads in a box wrapped round the camera), nine gulls
  (two triangles each, circling a middle that drifts after you) and a shooting star (clear nights,
  every 18-58 s), each one mesh moved in its vertex shader. `__dbg.ambient()`, `.shoot(true)`.
- Timing here: `__dbg.postMs()` and `__dbg.sceneMs()` draw one pass several times and wait for it.
  Whole-frame times in the tests' software Chromium vary by a quarter run to run; don't trust them.

## The model gallery (flag `gallery`)
`/gallery` serves `public/gallery.html`: a stand-alone three.js page (with
`/vendor/OrbitControls.js` from node_modules) showing the island's own models in the painted
art style being tried out (toon shading, a Kuwahara paint filter, sun rays, times of day).
The models come from `public/gallery/models.bin`, a gzipped JSON of quantized meshes made by
`node scripts/export-models.js` (it starts the game in Playwright and reads the meshes out of
the scene; re-run it when models change). Linked from Settings → Help (`#galleryNote`).

## Infrastructure

- **Neon:** project `unknown-island` (id `proud-water-43664930`), AWS Singapore,
  Postgres 18, database `unknown_island`. Schema (`db/schema.sql`) is already
  applied, with island 1 seeded (seed 7). `world_objects` only holds objects whose
  state differs from the default; defaults are deleted on save.
- **Render:** one Node web service (Singapore, free tier) serving the client and
  the WebSocket server, created from `render.yaml`. Env: `DATABASE_URL`,
  `INVITE_CODE`, `SESSION_SECRET` (generated by Render).
- **GitHub:** `thaqif0709/unknownisland` (public by choice; no secrets in it).
  Work on a branch and merge into `main`; `main` deploys.
- **Netlify:** not used in v1.

## Protocol (WebSocket `/ws`, JSON)

Client → server: `hello {token}` (first message), `pos {x,z,face,moving,sprint,cam}`
(≈15 Hz while moving, 1 Hz idle), `act {target}` where target is `o<id>`, `f<id>`
(fire), `d<id>` (sack), `l<id>` (lantern), `w<id>` (wash-up), `b<id>` (bug),
`c<id>` (carving stone offering), `spring` or `sea`, `build {recipe,x,z}`,
`respawn`, `pin {text}`, `patch {key,on}`, `intro` / `intro-seen`, `hold {key}` (item in hand, shown to others), `dropitem {key,count}` (into a sack at your feet; merges into a sack within 1.5), with `slots`: `dropitem {slot,count}`, `move {from,to,count}`, `select {slot}`, `eat {slot}`, `bucket {id, action: fill|place|drink, fire}`, `chat {text}`
(the server parses `/w`, `/whisper`, `/tell`, `/msg`, `/r`, `/who`, `/help`; plain
text is global; max 240 characters, 6 messages per 8 s; the last 30 global
messages are kept in memory and sent in `welcome.chat`; nothing is saved).

Server → client: `welcome` (you, island, objects, fires, players, rules), `snap`
(time, day, `[id,x,z,face,moving,dead]` per player), `me` (own stats ≈4 Hz),
`join`, `leave`, `objs` (object state changes), `chunk {key, objects}` / `unchunk {key}`
(streamed land, flag `streaming`), `fire` (new fire), `fires`
(fuel sync ≈1 Hz), `fx` (swing animation), `toast`, `dawn`, `died`,
`respawned`, `correct`, `kicked`, `auth-failed`, plus `knocked`, `drop`/`undrop`/
`movedrop`, `unfire`, `lanterns`, `wash`/`unwash`, `bugs`, `journal`,
`discovery`, `env` (moon, weather, Sleeper moods), `note`, `patches`, `carvings`,
`chat {kind: all|whisper|system, from, id, to, toId, text, at}`.

## Testing locally

`npm start` without `DATABASE_URL` runs an in-memory island with invite code `dev`.
To test against Postgres, create a database from `db/schema.sql` and set
`DATABASE_URL`, `INVITE_CODE` and `SESSION_SECRET`; the server runs the migrations in
`server/migrations/` on start.

## Automated tests (F4)

- `npm test` runs `tests/server/*.test.js` with `node:test`, one file at a time. Each file
  starts its own real server (`tests/helpers/server.js`: `node server/index.js` as a child
  process on a free port) and plays it over WebSocket with `TestClient`s
  (`tests/helpers/client.js`). The store is Postgres when `TEST_DATABASE_URL` is set
  (an empty database gets `db/schema.sql` first; the helper refuses to run if it's the same
  as `DATABASE_URL`), otherwise memory. GitHub Actions (`.github/workflows/test.yml`) runs it
  against a fresh Postgres 16 on every pull request and push to main, after
  `npm run roadmap -- --check`.
- `npm run test:browser` runs `tests/browser/*.test.js` with Playwright (a devDependency; no
  browser download on install): page loads without script errors, sign-up, skipping the
  intro, jumping and sitting (checked through a second, WebSocket player who sees the
  broadcasts). `CHROMIUM_PATH` points it at an existing Chromium.
- **Test hooks, no test code in the game.** The server is started with
  `-r tests/helpers/test-hooks.js`, which wraps two things from the outside: the store's
  `loadIsland` (the island always loads at time 0.51, just after noon, in clear weather, so
  the Stilled stay away and the weather can't roll for about 7 minutes) and
  `Island.prototype.onMessage`, adding a `{t:'test', do, id}` message for setup: `give`
  (items, tools), `place` (put a player anywhere), `tide`, `sleeperOffer` (carve an offering
  request), `boil` (finish every pot), `state`. It only exists when the tests preload it.
  Add a command there when a new system needs quick setup; test the system itself through
  its real messages.
- Adding tests for a feature: a new `tests/server/<feature>.test.js` with its own
  `startServer()` in `before` (pass `{ env: { FEATURES: 'flag' } }` for a flagged feature),
  `server.join()` for players, `c.test('give', ...)`/`c.test('place', ...)` for setup,
  then real messages. `tests/helpers/world.js` finds objects (`/api/world` layout plus the
  welcome's states), spots beside them, dry land and shallow sea.
- Gotchas: the server sends a toast before the `me` with the new inventory, so `c.act()`
  waits for both, and after a `build` call `c.settle()` before reading `c.me`. E is ignored
  more often than every 350 ms (`act()` spaces presses out). With a kept database, earlier
  runs have chopped trees, emptied bushes, lit lanterns and left fires, so tests pick
  objects with enough left (`chopsLeft`, `state.left`) and build away from existing fires.
  In the browser, headless rendering is slow (the sign-up to island step can take close to
  a minute), hence the long waits there.

Sounds (UI-12): `docs/SOUNDS.md` lists every sound the game wants, by name, with when each plays.
Recordings go in `public/sfx/<name>/` (the server lists them at `/api/sfx`; `Sound.loop(name)` in
`public/js/355-recorded-sounds.js` plays a loop, into a volume channel or a node of its own, and
plays `amb-landing` on the Landing, softer at night, off in caves and away from it). The ambience
(`ambience()` there, the `env` channel and its Ambience slider) mixes `amb-day`/`amb-night` by
`nightFactor` on land, `waves` by how much of sixteen spots round you (12 and 28 m) are sea, `rain` in
rain or storms and `storm` in storms, `bees` by the nearest unrobbed hive (`bees()`, from 111's
`UI.hiveNear`, panned to its side, `ENV.BEE_NEAR`-`BEE_FAR` m, mostly quiet at night), all through one low-pass (`envBus`, down to `ENV.MUFFLE` Hz
indoors) and silent in caves and the cinematic's underwater; a loop is fetched the first time
it's wanted (each decoded loop is ~15 MB, so they're mono, ~90 s). Numbers in `ENV`. One-shots: `Sound.clip(name, { vol, rate, at })`
(a random take, a little detuned; `at` an avatar, quieter with distance) — the swords' whoosh
(`UI.swingSound` from 120's `startSwing`: `sword-wood` for every sword/club/spear swing, `sword-wood-hit`
(wood, club, spear) or `sword-iron` (metal) on a `mobhit` within 0.7 s of a swing), `parry`/`riposte`/`finisher` on those `cfx`, `mine` on a
rock or ore struck (220's `fx`), the recorded `call` in 285 (`Sound.has`; the synth is the fallback),
`chop` on a tree or palm struck, the nearest lit fire's `fire` crackle (loop, panned, `ENV.FIRE_FAR`),
footsteps (`step-sand/grass/stone/wood` on each half-turn of 120's `av.walk`: beach, high ground and
caves, else grass; wood when standing on something built, `hop.y` > .25; others' within 18 m), and
`eat`/`drink`/`pickup` from the `me` message (hunger or thirst up 3+, or more in the bag),
`glider-open` when a leaf glider opens (yours on `hero.leafGlide`'s rising edge, others' from 386),
and the soft `gliding` loop while you glide. 386 opens the leaf in ~0.4 s (`dt * 2.4`). besides that, only the dread sounds, the bell, the call and the
Crawler are made in code (`public/js/350-dread-sounds.js` has the `Sound` helper).
Crafting (B, `renderBook` in `public/js/300-recipe-book-and-settings.js`): a fixed-size sheet
(`.craft`): recipe icons by kind (`CRAFT_CATS`; a recipe's kind is `CRAFT_OF[id]` or worked out
from its kind and whether it's a weapon), 15 a page, the hovered or chosen one's details and
Make button, and what you're carrying with the recipe's ingredients ringed. It only redraws when
what it shows changes (`craftKey`), so 'me' every second doesn't cut a hover or click short. A
Item icons: `public/js/239-item-icons.js` draws every item (and the fires, buckets and regional
torches) on a 64-unit square at 2x, in one style (`S`: base colour, a darker edge, a highlight,
ink round it; `bar`, `sword`, `fish`, `ore` for the families), shaped and coloured like its model
in `114-item-looks.js`. `itemIcon` (240) uses it first; an item not in it falls back to
`UI.itemIcons[key]` (a region's own), then a plain bundle. A new item: add its drawing to `D` there.
The bag (I, `public/js/255-inventory.js`) is a fixed-size page like the recipe book: the grids on
the left (`renderBag`, unchanged moves: drag, right-drag, Shift-click, tap-then-tap), and on the
right `renderBagInfo`: the last stack pointed at (or the picked one), with its kind, food value,
uses left, weapon damage, and the recipes that use it (`UI.crafting.open(id)` opens the book there).
The journal (J, `renderJournal` in `public/js/250-journal.js`) is drawn as an open book: a leather
cover (`.jrnl`), two pages with a fold (`.jL` finds, `.jR` details), and its tabs as bookmarks out
of the right edge (`.jMarks`; on a phone, a row of tabs over the page): `jTabs` gives Your cloak,
then each `JCATS` category with entries. 15 flash cards a page, and
`renderJInfo` for the card pointed at or picked (a patch's tab shows the cloak's places and
Stitch on / Unpick, sending 'patch'). It redraws only when what it shows changes (`jKey`).

## Volume channels (Settings → Sound)
Every Web Audio sound goes out through `Sound.out(ch)` (350-dread-sounds.js): three GainNodes,
`'amb'` (355's recorded loops), `'music'` (400's `bus()`: Reed, the piano, held instruments) and
`'sfx'` (everything else: 350's bursts and bell, the call 285, the intro 361, the chess tok 401),
all into a master gain `all` and then the speakers. Nothing connects to `ctx.destination` directly;
a new sound picks its channel. `prefs.vol` = `{ all, amb, music, sfx }`, 0-100 each (the gain is the
square, so the low end is fine-grained), set by the sliders in `#volumes` (300) and applied live with
`Sound.applyVol()`. `prefs.sounds === false` still silences everything. `__dbg.sound().vol` shows the gains.

## Sleeping through the night (flag `sleepskip`, Z1)
Sleep is checkpoints.js's (`sleep` message, `p.sleeping`): with `sleepskip`, any lit fire will do
(`sleepsBy`), and only a hearth is ever saved as a checkpoint (and only with `checkpoints`).
`server/systems/sleep.js`: `p.activeAt` is the last tick the player was moving; `sleepCount()`
counts the living who are asleep or active within `RULES.SLEEP.IDLE` s. All of them asleep at
night (`isNight`) for `SLEEP.WAIT` s starts `this.nightSkip`: `WG.secondsUntil(time, .25)` of clock
spread over `SLEEP.SKIP` s, a step a tick through `skipClock(sec)` (= `advance(sec, { free: true })`,
time.js: the clock only, no fuel, pots or lanterns; plus the `dawn` broadcast). Someone getting up
stops it where it is. At sunrise everyone asleep is woken. Hunger and thirst only ever change with
real seconds (players.js), so the skip is free. `{ t: 'nightsleep', asleep, of, skip }` goes out when
it changes (and in the welcome); `public/js/404-sleep.js` shows the note. Tests:
`tests/server/sleepskip.test.js` (`set` takes `idle` seconds), `tests/browser/sleepskip.test.js`.
The rest of the homestead lane (building, farming): docs/roadmap/DESIGN.md section 15.

## Building with blocks (flag `building`, B1)
Minecraft-style (DESIGN.md section 15). Rules in `server/shared/blocks.js` (Node and browser,
`window.Blocks`; its numbers are `RULES.BLOCKS` in world-gen.js): cell (i, k, j) is x i..i+1,
height k..k+1, z j..j+1; a cell holds `{ m, s, r, u }` (material, 'block'|'slab'|'stairs', which way
stairs climb, upside down); on the wire and in the database `[i, k, j, m, s, r, u]`. `boxes(b)` are a
block's solid boxes; `groundLevel` = floor of the lowest of the cell's four terrain corners (the
terrain is drawn on the same 1 m grid), so a block on a slope sinks into it. `canPlace(w, i, k, j)`
returns '' or why not (taken, too far, in the ground, nothing to put it against, the sea, the zones,
a frog or a tree/rock/fire in the way); `raycast` finds the face you look at. Items `<mat>_block`,
`_slab`, `_stairs` and their recipes are made in world-gen.js from `RULES.BLOCKS.MATS`.
Server `systems/blocks.js`: `this.blocks` (Map 'i,k,j' -> block), loaded by `Island.load` from
`store.loadBlocks`; `block-place` (the held item; refused with `block-no` + why) and `block-break`
(the browser counts the hits; the item comes back); `{ t: 'block', set | del }` to everyone, all of
them in the welcome; saved a chunk at a time 2 s after a change (`block_chunks`, migration 0016),
with `block_log` (who, when) for B2's rollback. Browser `public/js/402-blocks.js`: one mesh per
32 m chunk (faces against full blocks left out), the ghost (a ray from your frog's head along the
camera's look: in third person too it's what's in front of your frog), clicks (combat's attack and
guard step aside while a block is held), N turns stairs, Act / the sword button on a phone, item
icons and held models; `UI.blocks.floor / ceil / push` are asked by 380-jumping.js (stand on a top,
step up a slab, bump your head) and 390-loop.js (walk into a side). Players' `stand` may go up to
60 m with the flag on. Tests: `tests/server/blocks.test.js`, `tests/browser/blocks.test.js`.

B2 (same flag): `RULES.BLOCKS.SPECIAL` door, window, fence, ladder (items of those names; their cells
say m 'planks', s the kind). `boxes(b, nb)`: a door is a panel across its cell (r even: across x)
or along its side when open (`o`), two cells high (the top one u 1; placed, broken and opened as a
pair: `doorPair`); a window a panel; a fence a 1.5 m post plus a rail to each fence or full block
beside it (`nb`); a ladder nothing solid (`lookBoxes` is what you aim at). `block-use` opens or
shuts a door (E with empty hands near one, 402's `useDoor`, before the other E uses). Ladders:
`UI.blocks.floor` holds you where you are inside one, and 402 moves you up or down while forward or
back is held. Brick and packed earth are more MATS (a shovel breaks earth in one). The wire cell has
an 8th value, `o`. `/rollback name 30m` (admins): `blockRollback` undoes that player's places and
breaks, newest first, from `blockHistory` (the last day in memory) and `store.loadBlockLog`.

B3 and B4 (same flag). Furniture is more of `RULES.BLOCKS.SPECIAL` (bed, chest, table, stool, shelf,
flower_pot, rug, lamp: their boxes in blocks.js, how they're drawn in 402's `drawBoxes`; a lamp's
flame is an unlit mesh). `B.turns(s)`: what N turns. The wire cell's 9th value is the paint
(`RULES.BLOCKS.DYES` key: `block-paint`, E with a dye held); a chest's things are a 10th value only in
the database (`saved()`), sent as `{ t: 'chest', items }` on `chest-open` / `chest-put` / `chest-take`;
breaking a chest leaves them in a sack. A bed: the `sleep` message with `bed: [i, k, j]` (402 puts
you in it on E); `p.bed` (saved in the member's inventory JSON as `bedAt`) is where you wake:
`respawnPoint` asks `bedSpot` first; the latest of a hearth or a bed wins. The night skip's sunrise
(sleep.js) takes `BLOCKS.BED_CALM` dread off anyone in a bed indoors. Indoors (B4): `indoors(p)` in
blocks.js (a solid block within 8 m over your head, and something solid on 3 of your 4 sides within
4 m at body height), set as `p.indoors` once a second; players.js: `p.warm` includes it (so no night
cold, no Teeth chill), rain doesn't refill thirst, and `dd` can't be above 0 (the fire's and friends'
calm still apply: `fireWarm`). `me.indoors` hides the rain (390-loop.js). With mouse-look, a block
click no longer needs the mouse taken first (you aim with the camera).

## Farming (flag `farming`, G1 and G2; needs `building`)
Soil is a block (blocks.js keeps, saves and sends it): a plot (`s: 'plot'`, `m: 'earth'`, no item;
`plot-dig` with a shovel held, on ground no steeper than `RULES.FARM.SLOPE` across the cell) or a
`planter` (a SPECIAL block). What grows is the block's `cr { c, g, w }` (crop, days grown, watered
since sunrise), sent as the cell's 10th value `{ cr, sh }` (`sh`: a shelf's things, B3; a chest's
things moved to the 11th, database only). `server/systems/farming.js`: `plot-use` (E: plant the held
seed, water with the held bucket: seawater empties it, clean water is one drink; harvest when ripe:
`gives`, the seed back, `EXTRA_SEED` chance of two; `again`: a bush stays), `onTick` notes rain
(`rainedToday`), `onDawn` grows each crop watered or rained on by a day. Mushrooms (`shade`) need a
roof (`roofOver`). Seeds are recipes from the crop (world-gen `SEEDS`). Browser (402): crops drawn by
`cropBoxes` (bigger with each day; fruit or flowers when ripe; dull when thirsty), the plot ghost for
a held shovel, E by soil. A shelf's things are sprites of their icons (`shelfSprites`); `shelf-use`.

Bandwidth: `sendMe` (players.js, ~4 Hz) carries what you carry (inv, tools, buckets, slots: ~2 KB)
only when it changed, and in full every `ME_FULL` (8)th time; the browser (220) and the test client
keep the last one. That took a player from ~11 KB/s to ~3 KB/s; the rest is `snap` (others' moves).
