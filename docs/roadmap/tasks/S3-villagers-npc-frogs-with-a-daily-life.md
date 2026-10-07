---
id: S3
title: Villagers: NPC frogs with a daily life
lane: settlement
owner: thaqif
status: done
depends: [S1]
flag: settlement
size: 1–2 sessions
---
# S3: Villagers: NPC frogs with a daily life

A system for NPC frogs that live at the village: characters first, services second.

Design: DESIGN.md section 13. Questions marked (Q*n*) are listed there, with a proposed answer each.

## Scope

- `server/systems/villagers.js`: each villager has an id, name, look, home spot and a schedule by time of day (wake, work, eat, gather at the fire, sleep).
- The schedule bends to the weather (rain and storms: under shelter; fog: inside, lanterns lit, nervous lines) and to events (a boss beaten: they celebrate).
- They walk paths round the village (never hurt, never dying: Q19), sit on the seats, sleep in the lean-to.
- E to talk: a line in a bubble from `server/content/villagers.js`, picked by time, weather, stage and what you've done (Q15, Q16).
- Browser: drawn with `makeCastaway(look)`, a name tag in their own colour (Q18), walking and sitting poses; sent only near players like the creatures are.

## Files it touches

new server/systems/villagers.js, new server/content/villagers.js, new public/js/399-villagers.js, `RULES.VILLAGERS` in world-gen.js

## Done when

- [x] A villager follows the day and the weather, and talks when you press E.
- [x] Villagers aren't sent to players far away, and cost little on the server.
- [x] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [x] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-06 thaqif: planned from SETTLEMENT-PLAN.md.
2026-10-07 thaqif: built: the five villagers arrive with the quest steps, keep a day, shelter, celebrate and talk (draft lines for Thaqif to edit); sent only near the village.
