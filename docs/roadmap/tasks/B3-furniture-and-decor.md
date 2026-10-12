---
id: B3
title: Furniture and decoration
lane: homestead
owner: thaqif
status: todo
depends: [B2, Z1]
flag: building
size: 2 sessions
---
# B3: Furniture and decoration

Things to put in a house, and paint to make it your own.

Design: DESIGN.md section 15, and the plan "Building, Farming and Sleep" (from Discord tickets UI-31 and UI-32).

## Scope

- Bed (sleep, as Z1, and where you wake), chest (20 slots, shared), table, stool (sit with V), shelf, flower pot, rug, lamp, clay hearth from the book.
- Dyes from berries, squid ink, mint or seaweed: E with a dye tints a block, saved per block.
- A bed under a roof: 20 less dread on waking.

## Files it touches

server/systems/blocks.js (block-use, block-paint), public/js/402-blocks.js; beds hooking into systems/sleep.js and checkpoints.js

## Done when

- [ ] Sleep in a bed and wake there after a knockdown.
- [ ] A painted wall stays painted after a restart.
- [ ] Hidden Pages: a section for it and its controls.
- [ ] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [ ] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
