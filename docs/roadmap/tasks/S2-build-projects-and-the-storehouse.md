---
id: S2
title: Build projects and the storehouse
lane: settlement
owner: thaqif
status: done
depends: [S1]
flag: settlement
size: 1 session
---
# S2: Build projects and the storehouse

Community construction: a project site with a list of materials everyone can give to; when it's full, it's built and the world changes.

Design: DESIGN.md section 13. Questions marked (Q*n*) are listed there, with a proposed answer each.

## Scope

- Projects listed in `server/content/projects.js`: id, name, stage it opens at, materials, what it unlocks.
- A project site in the world (stakes, a frame, a sign). E at the site gives what you carry towards it (only what it still needs).
- Everyone sees the totals live ("Wood 179 / 250") on the sign and in a small panel.
- Fixed costs from the plan (Q8), kept in `projects.js` so they're easy to change; frogs can give to any project from the start (Q7).
- A new rope made from something on the Landing, for the dock (Q9).
- The storehouse: a shared chest at the village anyone can put into and take from, from the start (Q11).
- Givers' names are kept and carved on the finished building (Q10).
- Built: saved, broadcast, the site turns into the building for everyone, and its unlock switches on.

## Files it touches

server/systems/settlement.js (projects), new server/content/projects.js, public/js/399-settlement.js (site, sign, panel), the migration from S1 (the projects and storehouse are saved with the village's stage)

## Done when

- [x] Two frogs can give to one project and both see the totals change.
- [x] Finishing a project builds it for everyone, survives a restart, and records the givers.
- [x] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [x] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-06 thaqif: planned from SETTLEMENT-PLAN.md.
2026-10-07 thaqif: built: the Fishing Dock and the Cooking Shelter as projects (sites, live signs, built for everyone with the givers' names), the storehouse chest and panel, coir rope from a coconut. The journal line for givers (Q10) waits for S10's trophies.
