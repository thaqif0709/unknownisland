---
id: S0
title: The Landing's quests at the carving stones
lane: settlement
owner: thaqif
status: done
depends: [W8]
flag: settlement
size: 1 session (plus writing)
---
# S0: The Landing's quests at the carving stones

A proper quest line and puzzles at the Landing's carving stones for the friends' beta, which
plays on the Landing only. It drives the village: each step solved moves the village on (S1)
and washes a villager ashore (S4).

Design: DESIGN.md section 13 (Q5, Q6).

## Scope

- Thaqif writes the steps and puzzles; Claude sets out the structure (what kinds of request
  and puzzle the stones can already ask, and what new kinds each step needs).
- The draft: docs/roadmap/LANDING-QUESTS.md.
- Built on W8's chains (`server/regions/landing.js` `requests`, `server/content/sleeper.js` rows),
  with new request kinds where a puzzle needs one.
- Which steps open which village stage, and which villager each step brings.
- The random daily requests carry on between steps, but don't bring villagers.

## Files it touches

server/regions/landing.js, server/content/sleeper.js, server/systems/sleeper.js (new kinds),
a hook into server/systems/settlement.js (`island.settlementStep(key)`, CONTRACTS.md section 21)

## Done when

- [x] The Landing's quest line is written and can be played through.
- [x] Each step solved calls the village's step hook.
- [x] The last step wakes the Tidewife asleep on the west shore (built behind the flag).
- [x] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [x] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-06 thaqif: planned (Q5, Q6).
2026-10-07 thaqif: carving words final; the bell stands in a tide pool that's dry at the lowest tide. Done (villagers washing ashore are S4).
2026-10-13 thaqif: draft 5 after a play test: the fires defended (no wait for dawn), a shelter instead of the sea glass, the humming stones for two, the bell dug up and rung at any tide.
