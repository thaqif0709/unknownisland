---
id: C8
title: The Deep
lane: content
owner: edvin
status: done
depends: [W9, C3, C4]
flag: deep
size: 1–2 sessions
---
# C8: The Deep

One cave system joining several regions, with shortcuts and the way down to the Sleeper.

## Scope

- Connects the region caves built so far; more links as later packs land.

## Files it touches

server/shared/caves.js, server/regions/*

## Done when

- [x] You can walk underground between at least two regions.
- [x] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [x] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
- 2026-10-06 edvin: behind `deep` (needs caves and bigworld). Two routes: the Landing's sea
  cave to the Stairs' old mine (about 850 m) and the old mine to the Wood's root hollow (about
  1.4 km), built from server/regions/deep.js by Caves.generateDeep; stepping between caves
  where they join; the Veil underground. Later packs add routes (the Mire, the Ashen Shore,
  the way down from the Hollow with C9).
