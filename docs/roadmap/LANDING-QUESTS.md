# The Landing's quests (S0): draft 5 (built)

The quest line at the Landing's three carving stones for the friends' beta (Landing only).
It drives the village (DESIGN.md section 13): steps move the village's stage on, and each step
solved washes a villager ashore (Q6). The texts are Thaqif's (2026-10-07).

## How the stones work today

- Three stones: **shore**, **spring** and **ridge**. One request at a time, carved at **dawn**,
  with a few **days** to answer (a day is 20 minutes). Answered: its reward, and the next step is
  carved at the next dawn. Ignored: its penalty, and the same step comes back next dawn.
- A region's **chain** is a list of steps in order (`server/regions/landing.js`), and finishing
  the list calls the region's boss. Between chains the stones ask random requests from the pool.
- What a step can ask (`conditions.type`): **offer** (bring items to the stone), **lanterns_lit**,
  **lantern_fed**, **gather** (frogs at the stone at night), **fires_dawn** (fires burning at
  sunrise), **fog_walk**, **bugs**, **find** (someone finds a journal entry), **in_cave**.
- Rewards: calm (the fog draws back), gift, relic, note (a page on the driftwood board), light.
  Penalties: press (the fog leans in), dread, douse (fires go out).

All of these are chores: do a thing, count it. A **puzzle** needs something to work out
first, so draft 1 adds a few new kinds (marked **new**).

## The Tidewife, asleep (built, flag `settlement`)

She doesn't come out of the sea any more. **She's on the island from day one: the old wreck
half sunk in the sand on the west shore** (-187, -12), far from the spawn beach and the village,
lanterns cold. Players walk past her, climb round her, and take her for a wreck.

- **The last quest wakes her.** Its carving asks for the wreck's lanterns to be lit; lamp oil in
  them (E beside her) wakes her, and that's the fight. Before then, her lanterns won't take.
- **No tide.** Once she's awake the fight goes on until she's beaten, inside her arena (40 m round
  where she lay); she never wanders the island.
- **Left, she sleeps again.** If everyone leaves the arena or is knocked down, she sinks back
  where she lay, lanterns dark, and has to be lit again.
- **Glimpses.** Now and then at night one of her lanterns flickers in its sleep.
- **Beaten,** her broken shell stays on the shore (lower, no kelp or sail). Her lantern eyes as a
  trophy by the village fire, and the village becoming Home, come with S1.

## The quest line (built, flag `settlement`)

About **an hour of play**, the Tidewife fight included: five steps, each carved about a minute
after the last is answered (not at the next dawn). **No timer and no punishment**: a quest step
waits on its stone until it's answered (a timer felt like rushing the players; it can be switched
back on with `RULES.SLEEPER.QUEST.TIME`). When a step is carved everyone hears where ("Far off, by
the spring, stone scrapes on stone"), and the stone glows, with a ring on the map, until you've
read it. The ridge stone moved to the west shore, 48 m up the beach from the sleeping Tidewife (just outside her arena).

Draft 5 (2026-10-13, after a play test: "most of the quest is just us standing and waiting for
dawn"): every step is something to do, at any time of day, and none waits on dawn, night or the tide.
The sea glass is replaced by building a shelter.

| # | Stone | What it says | What you do | Kind |
|---|---|---|---|---|
| 1 | shore | Something is coming up out of the water. Light two fires near me, and keep them burning while it tries. | Two lit fires near the stone start it at once: for 2 minutes pale things climb out of the surf (by day too) and go for the fires; one that reaches a fire puts part of it out. The fires burn 3x as fast. Fight and feed them; a fire out and it's over, light two again to retry | **defend_fires** |
| 2 | spring | Rain is coming, and the wind with it. Build a roof near me, with walls around it, and stand under it. | Build a shelter (a roof, walls on three sides) within 24 m of the stone and stand in it | **shelter** |
| 3 | ridge | It is louder when you are alone. Come to me together, and listen to the stones sing. | Two frogs at the stone wake three humming stones around it; the stones play a tune, touched (E) in that order, each within 1.6 s of the last: too far apart for one frog, so take turns | **hum** |
| 4 | spring | A bell lies in the west sand, where three sticks stand. It rang for the ones who were here before you. Dig it up, and ring it. | Three driftwood stakes by the wreck; a shovel in hand, E between them digs up the bell; rung (any tide), the sea draws back and the wreck stirs | **bell_dig** |
| 5 | ridge | There is an old wreck on the west sand. Its lanterns have been dark a long time. Light them, so I can see. | Lamp oil in the wreck's lanterns: **the Tidewife wakes; the fight is the end** | **wake** |

Each step solved washes a named villager ashore (S3, S4; DESIGN.md Q14): step 1 **Hob** the Cook,
step 2 **Rivet** the Tinkerer, step 3 **Wade** the Fisher, step 4 **Reed** the Musician, and after
the Tidewife **Fen** the Wanderer. The live island
restarts the quest from step 1 when it's finished changing (not yet).

## Decided (2026-10-06)

- **The live island** restarts the Landing's quests and the Tidewife from step 1 for the beta,
  but only when the quests are finished (not while they're still changing).
- **Length:** about **2 hours of play**, the Tidewife fight included. A day is 20 minutes and
  today the next step is only carved at the next dawn, so 2 hours allows about 6 steps; the
  draft's 10 would take 3½ hours or more. Either fewer steps, or the next step comes a short
  while after the last is answered instead of at dawn (see below).
- **Every villager has a name**, the ones beyond the first three too.
- **Puzzles:** Thaqif asked how long the four take; estimate below.

## How long the steps take (estimate)

| Step | Doing it | Waiting it can need |
|---|---|---|
| Fires to dawn, stones, together at night | 5–10 min | up to a night (the dawn, the dark) |
| Sea glass in order | 5 min at the stone | finding four colours: sea glass washes up with the tides, a few days at worst |
| The bell at the lowest tide | 5 min | up to about 10 min for the tide |
| Dig at noon by the shadow | 5–10 min | up to 20 min for noon |
| The stones in tide order | 5 min | none |
| Footprints into the fog | 5–10 min | none (they're a tide find, so finding them first) |
| The door, 3 frogs, full moon | 5 min | up to 8 days for the moon: too long |
| The Tidewife | 10–15 min | none |

So the four puzzles are about 40–70 minutes of the 2 hours, most of it waiting for the right
time. Suggestion to land on 2 hours: about 7 steps (3 quick ones, 3 puzzles, then the
Tidewife), the next step carved a few minutes after the last is answered (not at dawn), the
door on the lowest tide instead of the full moon, and sea glass that can always be found (one
of each colour placed on the beach once the step is carved).

## Questions for Thaqif (answered above)

1. How long should it take your friends? 10 steps is at least 10 in-game days (about 3½ hours
   of play), plus waits: the full moon comes every 8 days, so step 9 can mean a wait.
2. Only three named villagers exist so far, but each step brings one (Q6). Should the other
   steps bring nameless survivors (they sit at the fire and say a line or two), or should only
   some steps bring someone?
3. Puzzles or chores: 4 puzzles in 10 steps. More, fewer?
4. The live island: start the Landing's quests and the Tidewife again from step 1 for the beta
   (recommended), or start the beta on a fresh island?

(Built so far: step 10 and the sleeping Tidewife. Until the other new steps are built, the
flag's quest line is today's first four steps, then step 10.)
