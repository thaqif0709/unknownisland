---
id: S5
title: Shared meals and Well Fed
lane: settlement
owner: thaqif
status: done
depends: [S1, S4]
flag: settlement
size: ½ session
---
# S5: Shared meals and Well Fed

Eating together at the village (Q20, Q21).

Design: DESIGN.md section 13. Questions marked (Q*n*) are listed there, with a proposed answer each.

## Scope

- Give food to the Cook; from enough, the Cook sets out a meal on the table by the central fire with a few portions.
- E at the table takes a portion. Eating with another frog or a villager nearby gives Well Fed: hunger drains slower for a while.
- Well Fed shows by the hunger bar; meals and portions are shown to everyone.
- A small timed-effect helper on the server other effects can use later.

## Files it touches

server/systems/settlement.js (meals), server/systems/players.js (hunger drain reads the effect), public/js/398-settlement.js (table, portions), the hunger bar in the HUD, `RULES.SETTLEMENT.MEAL`

## Done when

- [x] A meal can be made, shared and eaten; Well Fed slows hunger and runs out.
- [x] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [x] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-06 thaqif: planned from SETTLEMENT-PLAN.md.
2026-10-08 thaqif: done. server/systems/meals.js: ready-to-eat food handed to Hob fills `settlement.meal.pot`; at the villagers' eat or fire part he sets out MEAL.PORTIONS bowls (`village_meal`) at the Cooking Shelter's counter (WG.COOK_SEATS.counter) or by the fire; `meal-take`, one each per meal; eaten in company (MEAL.TOGETHER) it gives forage.js's well fed ('full', MEAL.FED). The timed-effect helper is forage.js `feed`/`fedBy` (shared with the foraging dishes). Browser: 399-villagers.js (bowls, steam, prompts).
