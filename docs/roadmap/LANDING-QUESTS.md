# The Landing's quests (S0): draft 3

The quest line at the Landing's three carving stones for the friends' beta (Landing only).
It drives the village (DESIGN.md section 13): steps move the village's stage on, and each step
solved washes a villager ashore (Q6). **Draft for Thaqif to rewrite**: the texts are in the
Sleeper's voice as placeholders, and every step can change.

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

## The shape

**One quest line, one step after another, and the last quest is fighting the Tidewife.** Each
step is carved at the dawn after the one before it is done. The last step calls her, and
beating her finishes the Landing's quests (and the beta).

The story: something is coming up out of the sea; the frogs find out that others lived here
before them, built a village too, and vanished; the clues say the sea took them; and the last
step calls up what took them.

The village grows along the way: Campfire at the start, **Camp** after step 3, **Settlement**
after step 6, **Village** after step 9, and **Home** once the Tidewife is beaten.

## The quest line

| # | Stone | What it says (draft) | What you do | Kind | After it |
|---|---|---|---|---|---|
| 1 | shore | Something is coming up out of the water. Keep two fires awake until the sun, so I can watch it. | Keep 2 fires burning to dawn (an easy first step) | fires_dawn | the **Fisher** washes up, clinging to driftwood |
| 2 | spring | It digs at my shore. Bring twelve stones to the spring, so I can hold the sand down. | Bring 12 stone | offer | a survivor |
| 3 | shore | **puzzle.** The carving shows four marks: a wave, a leaf, a sun, a closed eye. *The sea keeps four colours. Give them back to me in the order I showed you.* | Offer sea glass in that order: blue (wave), green (leaf), amber (sun), violet (night). A wrong colour is handed back and the order starts again. | **offer_order** | the **Cook**, with a dented pot; the village becomes a **Camp** |
| 4 | ridge | It is louder when you are alone. Come to me together, when it is dark. | 2 frogs at the ridge stone at night | gather | a survivor |
| 5 | shore | The bell in the sand rang for the ones before you. Ring it when the sea is furthest away. | Find the ringing bell (a strange tide find) and ring it at the lowest tide | **ring_at** | the **Tinkerer**, who heard it from the sea |
| 6 | spring | **puzzle.** When the sun is highest, the great lantern points at what they buried. | At noon, follow the great lantern's shadow to its end and dig there: an old carved plank, "THEY BUILT ONE TOO" | **dig_at** | a survivor; the village becomes a **Settlement** |
| 7 | ridge | **puzzle.** We remember the water coming in. Touch us in the order it reached us. | Touch the three stones in the order a rising tide reaches them, lowest first (shore, spring, ridge), within a minute | **stones_order** | a survivor |
| 8 | spring | They walked into the fog, one by one. Follow their feet, and come back. | Follow the footprints (a strange tide find) into thick fog to where they stop, wait there, come back | **fog_walk** at a spot | a survivor |
| 9 | shore | There is a door in my sand. Three of you, under the full moon. Knock. | 3 frogs at the door in the sand on a full-moon night. Behind it, a drowned room and the last thing the old settlers carved: "SHE CAME AT THE LOWEST TIDE" | **gather_at** | a survivor; the village becomes a **Village** |
| 10 | ridge | There is an old wreck on the west sand. Its lanterns have been dark a long time. Light them, so I can see. | Pour lamp oil into the wreck's two lanterns: **she wakes, and the final quest is the fight** | **wake** (built) | beaten, the village becomes **Home** |

(Today's "feed the east flame" step is dropped; its idea could come back as a random request.)

**The live island** has already finished today's 5-step chain and beaten the Tidewife. A chain's
progress is only a count of steps done, so a new 10-step list would pick up at step 6 in the
wrong place. For the beta, the Landing's quests and the Tidewife start again from step 1 when
the flag goes on (see question 4).

## New kinds to build (Claude)

- **offer_order** `{ items: [...] }`: the stone takes the items one at a time in that order; a
  wrong one is handed back and the order starts again.
- **ring_at** `{ what: 'bell', when: 'lowest-tide' }`: use a thing in the world at a time of
  tide, day or moon.
- **dig_at** `{ x, z, r, when: 'noon' }`: dig with a shovel at a spot (shown only by the clue)
  within a window; it turns up the step's relic.
- **stones_order** `{ order: ['shore', 'spring', 'ridge'], within: 60 }`: hit the stones (E or a
  blow) in order.
- **gather_at** `{ x, z, r, count, moon: 'full' }`: like gather, at a place, on a moon.
- **fog_walk** grows an optional spot.

Each step also gets `brings` (who washes ashore) and `stage` (the village stage it opens),
read by the village (`island.settlementStep(key)`, CONTRACTS.md section 21). The Tidewife being
beaten moves the village to Home.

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
