---
id: S9
title: The Musician, music and celebrations
lane: settlement
owner: thaqif
status: done
depends: [S3]
flag: settlement
size: 1 session
---
# S9: The Musician, music and celebrations

Phase 2: the Musician arrives without an instrument; frogs find or build one; music at the fire in the evening; a celebration after each boss.

Design: DESIGN.md section 13. Questions marked (Q*n*) are listed there, with a proposed answer each.

## Scope

- Reed lost his lute: Rivet makes one (`lute`, `at: 'rivet'`), you give it to him, and he plays it at the evening fire.
- The Village Piano: a build project by the fire. Built, Reed plays it; players sit at its bench and play it live, heard by everyone nearby, one at a time.
- Players' instruments: a seed shaker and a log drum (and a held lute).
- Music near you calms dread.
- Celebrations: Reed plays, the villagers dance, sparks off the fire, a free feast from Hob.
- All sound synthesised in the browser.

## Files it touches

- `server/systems/music.js` (new), `server/systems/villagers.js`, `meals.js`, `settlement.js`, `players.js`, `server/world.js` (SYSTEMS)
- `server/content/projects.js`, `server/shared/world-gen.js` (items, recipes, `RULES.SETTLEMENT.MUSIC`, `SETTLEMENT.piano`)
- `public/js/400-music.js` (new), `399-settlement.js` (the piano's model), `392-combat.js`, `114-item-looks.js`, `239-item-icons.js`, `300-recipe-book-and-settings.js`
- `tests/server/music.test.js`, `tests/browser/music.test.js`

## Done when

- [x] Reed's lute: hinted, made by Rivet, given, played at the fire.
- [x] The Village Piano: built together, played by Reed, and by players live (notes passed to everyone near).
- [x] Seed shaker and log drum, played by clicking.
- [x] Music calms; celebrations play music, dance, sparks and a feast.
- [x] Tests, Hidden Pages, HANDOFF, README, DESIGN.

## Log

<!-- Add a dated line per PR: 2026-10-02 edvin: first half merged (#12). -->
2026-10-06 thaqif: planned from SETTLEMENT-PLAN.md.
2026-10-08 thaqif: taken over from edvin (all open tasks are thaqif's now).
2026-10-08 thaqif: done: the lute, the Village Piano, instruments, music calms, celebrations.
2026-10-08 thaqif: the piano's 61 keys and two typing layouts; the Chess Table (a project, real chess, a villager to play when you're alone).
2026-10-12 thaqif: Discord UI-20 and UI-21: a real piano (damper, sustain pedal), two octaves on four rows, Reed's real pieces; solid chess pieces, villagers at level 2 and Rivet at 3 (on a thread of their own), the board on phones; the repetition draw.
