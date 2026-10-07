---
id: S1
title: The village site and its central fire
lane: settlement
owner: thaqif
status: done
depends: [F1, F2, F3]
flag: settlement
size: 1 session
---
# S1: The village site and its central fire

The place frogs come home to: a site on the Landing with a central fire, log seats and a ring of village lanterns, and the village's stage as island state.

Design: DESIGN.md section 13. Questions marked (Q*n*) are listed there, with a proposed answer each.

## Scope

- A fixed site on the Landing (Q1: in the end the north-east cove, by the sea for the dock), kept clear of trees and rocks by the seed.
- The central fire: lit from Camp on, it never goes out; it warms, clears fog and calms like any fire.
- Log seats round it (V sits on them, facing the fire).
- A ring of village lanterns that never goes out once built (Q22): the village is always safe.
- The village's stage (`campfire` → `camp` → `settlement` → `village` → `home`) saved per island (a migration; Q4), moved on by the Landing's quest steps (S0, Q5), starting at Campfire when the flag goes on (Q3).
- What shows at each stage (the site grows: a lean-to, a pile of driftwood, more seats).
- The map shows the village once you've seen it.

## Files it touches

new server/systems/settlement.js, new public/js/399-settlement.js (398 was taken by the dormant bosses), migration 0012, `RULES.SETTLEMENT` in world-gen.js, `SETTLEMENT` site in world-gen.js (kept clear in the object seed)

## Done when

- [x] The site, fire, seats and lanterns stand on the Landing behind the flag.
- [x] The stage is saved per island and moves on with the Landing's quest steps.
- [x] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [x] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-06 thaqif: planned from SETTLEMENT-PLAN.md.
2026-10-07 thaqif: built: the site on the north-east cove (moved from inland so the dock can stand beside it; picked from five coastal sites on a map), its stages tied to the quest steps (watch, glass, bell; the Tidewife for Home), the fire that never goes out, seats you sit on, the lanterns (placed about it, not a ring: its edge is felt as the fog-free area), the map mark.
