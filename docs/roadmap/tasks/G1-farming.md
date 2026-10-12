---
id: G1
title: Farming
lane: homestead
owner: thaqif
status: todo
depends: [B1]
flag: farming
size: 2 sessions
---
# G1: Farming

Plant seeds, water them, harvest what grows over island days (UI-32).

Design: DESIGN.md section 15, and the plan "Building, Farming and Sleep" (from Discord tickets UI-31 and UI-32).

## Scope

- Soil: dig a 1 x 1 m plot with the shovel on gentle grass, or a planter block anywhere a block goes.
- Plant (E with a seed), water once a day (bucket, or rain), growth by island days on the server (so through catch-up), three looks; unwatered stops but never dies.
- Harvest with E: the crop and a seed back (sometimes two). Anyone can harvest.

## Files it touches

new server/systems/farming.js, public/js/403-farming.js; `RULES.FARM`; planters in server/shared/blocks.js

## Done when

- [ ] A plot planted, watered and harvested across days skipped by the test clock.
- [ ] Hidden Pages: a section for it and its controls.
- [ ] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [ ] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
