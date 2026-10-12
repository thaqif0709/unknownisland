---
id: G2
title: Crops and seeds
lane: homestead
owner: thaqif
status: todo
depends: [G1]
flag: farming
size: 1 session
---
# G2: Crops and seeds

What there is to grow, and where the seeds come from.

Design: DESIGN.md section 15, and the plan "Building, Farming and Sleep" (from Discord tickets UI-31 and UI-32).

## Scope

- Seven crops: berries, mint, garlic, taro, flax, mushrooms (shade only), tree saplings (a real tree).
- Seeds now and then from picking the wild plants; Hob trades seed packets for fish.

## Files it touches

server/content, server/systems/farming.js, server/systems/forage.js (seed drops), public/js/403-farming.js

## Done when

- [ ] Each crop grows, looks right at each stage, and gives what the table in the plan says.
- [ ] Hidden Pages: a section for it and its controls.
- [ ] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [ ] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
