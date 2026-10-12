---
id: B1
title: Place and break blocks
lane: homestead
owner: thaqif
status: review
depends: []
flag: building
size: 2-3 sessions
---
# B1: Place and break blocks

Minecraft-style building: 1 m blocks on one fixed grid, placed from the hotbar with a ghost block first, broken back into the bag.

Design: DESIGN.md section 15, and the plan "Building, Farming and Sleep" (from Discord tickets UI-31 and UI-32).

## Scope

- Shared rules in `server/shared/blocks.js`: the grid, block types and shapes (full, slab, stairs), the ground rule (a block on the ground goes to the level just below the lowest ground under it; red if it would be buried completely), no-build zones, reach 5 m.
- Materials: planks, log, stone, thatch, each full / slab / stairs; recipes in the book.
- Hold a block: a see-through ghost (green / red with a reason); right click places (no guard while a block is held), left click breaks (fewer hits with the right tool); N turns (R is attack); aiming at a face's top half places slabs and stairs upside down.
- Server: `block-place`, `block-break`; saved per 32 m chunk (migration `0016-blocks`), with a `block_log`; sent with streaming's chunks.
- Browser: one mesh per material per chunk with hidden faces left out; collision by grid lookup (`UI.blockAt`); block tops are floors (`UI.floorAt`), step up a slab, jump a block.
- An island budget (`BLOCKS.MAX`). No owners: anyone breaks anything.

## Files it touches

new server/shared/blocks.js, server/systems/blocks.js, server/migrations/0016-blocks.*, public/js/402-blocks.js; hooks in 390-loop.js (collision) and 380-jumping.js (floors); recipes and items in world-gen.js

## Done when

- [ ] Build a small cabin on a slope by hand in the browser: ghost, place, break, walk in and out, stand on the roof.
- [ ] Blocks are still there after a server restart.
- [ ] Hidden Pages: a section for it and its controls.
- [ ] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [ ] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-12 thaqif: merged behind `building`. Rules `server/shared/blocks.js`, server `systems/blocks.js`, migration `0016-blocks.sql`, browser `402-blocks.js`; planks, log, stone, thatch (wood + seaweed: giant leaves only grow in the Wood) as block / slab / stairs. Tests: `tests/server/blocks.test.js` (rules, place/break, zones, saved and loaded), `tests/browser/blocks.test.js` (ghost, place, stack, stand on, walk into, break). Left before `done`: a play-test building a cabin on a slope; streaming blocks with chunks (all are sent in the welcome for now).
2026-10-12 thaqif: `building` switched on (live) for play-testing.
