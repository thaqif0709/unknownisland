---
id: B2
title: More blocks, rollback and the budget
lane: homestead
owner: thaqif
status: done
depends: [B1]
flag: building
size: 2 sessions
---
# B2: More blocks, rollback and the budget

The rest of the first block set, and the safety net that replaces owners.

Design: DESIGN.md section 15, and the plan "Building, Farming and Sleep" (from Discord tickets UI-31 and UI-32).

## Scope

- Brick and packed earth; doors (2 tall, E opens, anyone), windows, fences (1.5 m), ladders.
- `/rollback name 30m` for admins from `block_log`.
- The island budget tuned after measuring the frame rate; a message when it's full.

## Files it touches

server/shared/blocks.js, server/systems/blocks.js, public/js/402-blocks.js; ladders in 385-climbing.js

## Done when

- [x] Doors open and close for everyone and block the way when shut.
- [x] A rollback puts back what one player broke.
- [x] Hidden Pages: a section for it and its controls.
- [x] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [x] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-13 thaqif: doors (two high, E for anyone, solid shut), windows (frame and glass), fences (1.5 m, joining), ladders (walk in to climb), brick and packed earth; `/rollback name 30m` from block_log. Tests in `tests/server/blocks.test.js` (door pair open/shut/break, fence joins, rollback) and `tests/browser/blocks.test.js`. The block budget stays 50,000 until it can be measured on the live island.
