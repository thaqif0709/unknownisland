---
id: Z1
title: Sleeping through the night
lane: homestead
owner: thaqif
status: done
depends: []
flag: sleepskip
size: 1 session
---
# Z1: Sleeping through the night

When every frog that's active is asleep at night, the night passes in a few seconds, for free.

Design: DESIGN.md section 15, and the plan "Building, Farming and Sleep" (from Discord tickets UI-31 and UI-32).

## Scope

- Sleep by any lit fire (hold V, as at a hearth); only a hearth is remembered as a checkpoint.
- Active = moved in the last `SLEEP.IDLE` s, or asleep. All of them asleep at night for `SLEEP.WAIT` s: the clock runs to sunrise over `SLEEP.SKIP` s, then everyone wakes.
- Costs nothing: hunger and thirst only move with real time; fires, pots and lanterns don't burn the skipped hours (`advance(sec, { free: true })`).
- A note while you sleep: "2 of 3 asleep"; "The night passes…" during the skip.
- Beds come with B3 (they use the same sleep).

## Files it touches

new server/systems/sleep.js, public/js/404-sleep.js; `free` in systems/time.js `advance`; sleeping by any fire in systems/checkpoints.js and 145-hearth-checkpoints.js; `RULES.SLEEP`

## Done when

- [x] Two players: one asleep holds nothing up while the other is awake; both asleep and morning comes in seconds.
- [x] An idle player doesn't hold the night up; by day sleeping is only a rest.
- [x] Hidden Pages: a section for it and its controls.
- [x] `npm test` passes; Hidden Pages, its changelog, HANDOFF.md and README.md updated where players or developers would notice.
- [x] This file's `status` set to `done` in the PR that finishes it.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-12 thaqif: done and on (`sleepskip`). Sleep by any lit fire (hold V); a hearth still sets the checkpoint (only with `checkpoints`). `server/systems/sleep.js`: everyone active (moved in the last 3 min, or asleep) asleep at night for 3 s, and the clock runs to sunrise over 6 s with `advance(sec, { free: true })` (no fuel, pots or lanterns burned; hunger and thirst only ever move with real time), then all wake ("The night passes. Morning."). `nightsleep` to everyone; `404-sleep.js` shows "2 of 3 asleep". Tests: `tests/server/sleepskip.test.js` (2), `tests/browser/sleepskip.test.js`.
