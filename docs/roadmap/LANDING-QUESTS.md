# The Landing's quests (S0): draft 1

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

## The shape

Two acts, because finishing a chain calls its boss: act 1 is today's chain (it calls the
Tidewife); act 2 is a second chain that starts once she's beaten. On the live island the
Tidewife is already beaten, so act 1's villagers wash up over the first few days when the flag
goes on (Q3), and act 2 starts straight away.

| | Act 1: Something in the water | The Tidewife | Act 2: They built one too |
|---|---|---|---|
| Village | Campfire | → **Camp** | → **Settlement** → **Village** |
| Feeling | alone, watched from the sea | the fight | staying; finding who was here before |

## Act 1: Something in the water (calls the Tidewife)

Today's chain, kept as the backbone, with "feed the east flame" swapped for a puzzle (step 3).

| # | Stone | What it says (draft) | What you do | Kind | Brings |
|---|---|---|---|---|---|
| 1 | shore | Something is coming up out of the water. Keep two fires awake until the sun, so I can watch it. | Keep 2 fires burning to dawn (a first, easy step) | fires_dawn | the **Fisher**, clinging to driftwood at dawn |
| 2 | spring | It digs at my shore. Bring twelve stones to the spring, so I can hold the sand down. | Bring 12 stone | offer | a survivor |
| 3 | shore | **new puzzle.** The carving shows four marks: a wave, a leaf, a sun, a closed eye. *The sea keeps four colours. Give them back to me in the order I showed you.* | Find sea glass of four colours and offer them in that order: blue (wave), green (leaf), amber (sun), violet (night). A wrong colour spits the glass back out. | **offer_order** | the **Cook**, with a dented pot |
| 4 | ridge | It is louder when you are alone. Come to me together, when it is dark. | 2 frogs at the ridge stone at night | gather | a survivor |
| 5 | ridge | Light three lanterns, so it can find its way to you. Then it will come. | 3 lanterns lit at once | lanterns_lit | (the Tidewife is called) |

Beating the Tidewife: the village becomes a **Camp**: "Looks like we're staying awhile."

## Act 2: They built one too (after the Tidewife)

The frogs start finding signs that someone lived here before and built a village too, and
that they vanished. This answers Q28 for the beta: the old settlement is on the Landing.

| # | Stone | What it says (draft) | What you do | Kind | Brings |
|---|---|---|---|---|---|
| 6 | shore | The bell in the sand rang for them. Ring it when the sea is furthest away. | Find the ringing bell (a strange tide find) and ring it at the lowest tide | **ring_at** | the **Tinkerer**, who heard it from the sea |
| 7 | spring | **puzzle.** When the sun is highest, the great lantern points at what they buried. | At noon, follow the great lantern's shadow to where it ends and dig there: an old carved plank, "THEY BUILT ONE TOO" | **dig_at** (a spot and a time) | a survivor; the village becomes a **Settlement** |
| 8 | ridge | **puzzle.** Three stones remember three songs. Touch us in the order the tide comes in. | Touch the three stones in the order a rising tide would reach them, lowest first (shore, spring, ridge), within a minute | **stones_order** | a survivor |
| 9 | spring | They walked into the fog, one by one. Follow their feet, and come back. | Follow the footprints (a strange tide find) into thick fog to where they stop, stay 20 s, come back | **fog_walk** at a spot | a survivor |
| 10 | shore | There is a door in my sand. Three of you, under the full moon. Knock. | 3 frogs at the door in the sand on a full-moon night | **gather_at** (a place and a moon) | the village becomes a **Village**; what's behind the door is the end of the beta |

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
read by the village (`island.settlementStep(key)`, CONTRACTS.md section 21).

## Questions for Thaqif

1. Keep the Tidewife as the middle of the story (act 1 calls her), or move her to the end?
2. How long should it take your friends? 10 steps is at least 10 in-game days (about 3½ hours
   of play), plus waits: the full moon comes every 8 days.
3. Only three named villagers exist so far, but each step brings one (Q6). Should the other
   steps bring nameless survivors (they sit at the fire and say a line or two), or should only
   some steps bring someone?
4. Puzzles or chores: draft 1 has 4 puzzles in 10 steps. More, fewer?
5. What's behind the door in the sand (step 10)? It ends the beta, so it can be a cliffhanger.
