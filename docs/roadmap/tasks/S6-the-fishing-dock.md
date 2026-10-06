---
id: S6
title: The Fishing Dock
lane: settlement
owner: thaqif
status: todo
depends: [S2, S4]
flag: settlement
size: 1 session
---
# S6: The Fishing Dock

The first build project and what it unlocks.

Design: DESIGN.md section 13. Questions marked (Q*n*) are listed there, with a proposed answer each.

## Scope

- The dock as a project (S2): its materials (Q8, Q9) and its site on the shore by the village.
- Built: a wooden dock out into the sea, walked on like ground, with seats.
- Fishing from its end reaches deeper water, with its own fish (Q23); rafts can be launched from it.
- The Fisher moves there.

## Files it touches

server/content/projects.js, server/content/fish.js (the dock's fish), public/js/398-settlement.js (the dock model), fishing reads `island.onDock(p)` (CONTRACTS.md section 21)

## Done when

- [ ] The dock can be built together, walked on, fished from (with its own fish) and launched from.
- [ ] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [ ] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-06 thaqif: planned from SETTLEMENT-PLAN.md.
