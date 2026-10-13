---
id: B3
title: Furniture and decoration
lane: homestead
owner: thaqif
status: done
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

- [x] Sleep in a bed and wake there after a knockdown.
- [x] A painted wall stays painted after a restart.
- [x] Hidden Pages: a section for it and its controls.
- [x] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [x] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-13 thaqif: bed (E: sleep, where you wake, counts for the night skip; a night in a bed indoors takes BED_CALM dread), chest (20 stacks for anyone; a sack when broken), table, stool, shelf, flower pot, rug, lamp (glows); paint with berries, squid ink, mint, seaweed, clay or salt. Tests in tests/server/blocks.test.js and tests/browser/blocks.test.js. Items on shelves for show: left for later.
2026-10-13 thaqif: shelves hold up to four things for show (their icons; E puts one on, empty-handed E takes it back).
