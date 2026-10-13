---
id: B4
title: Indoors: shelter from rain, warmth, calm
lane: homestead
owner: thaqif
status: done
depends: [B1]
flag: building
size: 1 session
---
# B4: Indoors: shelter from rain, warmth, calm

A roof and walls make a real shelter: dry, warm, and somewhere dread can't build.

Design: DESIGN.md section 15, and the plan "Building, Farming and Sleep" (from Discord tickets UI-31 and UI-32).

## Scope

- Indoors = a block overhead and blocks on 3 or more sides (grid lookups, once a second).
- No rain on you, and warmth like being near a fire.
- No dread gained indoors: it never rises while you're inside (Thaqif, 2026-10-13).

## Files it touches

server/systems/blocks.js (an `indoors(p)` method) and the places rain, warmth and dread are worked out (players.js, warmth.js)

## Done when

- [x] Standing in a closed hut in the rain: dry and warm.
- [x] Hidden Pages: a section for it and its controls.
- [x] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [x] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-13 thaqif: indoors(p) once a second: warm (no night cold), no rain (thirst, and none drawn), and no dread gained at all (Thaqif's call). Tests in tests/server/blocks.test.js and tests/browser/blocks.test.js.
