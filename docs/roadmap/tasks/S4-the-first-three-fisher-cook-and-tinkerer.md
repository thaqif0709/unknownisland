---
id: S4
title: The first three: Fisher, Cook and Tinkerer
lane: settlement
owner: thaqif
status: done
depends: [S3]
flag: settlement
size: 1 session
---
# S4: The first three: Fisher, Cook and Tinkerer

The first villagers and what each one does (Q13, Q14, Q17).

Design: DESIGN.md section 13. Questions marked (Q*n*) are listed there, with a proposed answer each.

## Scope

- Each washes ashore when `island.settlementStep(key)` says a step of the Landing's quest line was solved (S0 calls it; until then an admin command can call it).
- **Hob** the Cook washes ashore at step 1, **Rivet** the Tinkerer at step 2 and **Wade** the Fisher at step 3 (Q14). Reed the Musician (step 4) and Fen the Wanderer (after the Tidewife) arrive too, as plain villagers for now.
- Wade the Fisher: fishes from the shore (from the dock once S6 is built), talks about strange things in the water and hints at the Tidewife, and tells you where fish are biting.
- Hob the Cook: keeps the central fire, takes food you give for meals (S5), talks about home.
- Rivet the Tinkerer: picks through tide finds, makes things from tide junk (recipes only they can do) and mends tools for less (Q17); the "Where did you find this?" lines.
- Each has 20–30 lines to start (Q16).

## Files it touches

server/content/villagers.js, server/systems/villagers.js (their services), public/js/399-villagers.js

## Done when

- [x] Each of the three is at the village with their own day and lines.
- [x] The Tinkerer's recipes and mending work.
- [x] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [x] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-06 thaqif: planned from SETTLEMENT-PLAN.md.
2026-10-08 thaqif: done. Hob cooks raw food held out to him (and works at the Cooking Shelter's counter; cooks there for everyone in the rain while they sit on its stools), Rivet mends for VILLAGERS.MEND of a hearth's cost and has four `at: 'rivet'` recipes from tide scrap (driftwood and crates: VILLAGERS.SCRAP), Wade fishes and gives live tips (`wadeTip`). Also: the Cooking Shelter's collision and sittable stools (WG.COOK_SEATS).
