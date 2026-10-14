// Bosses' rhythm (flag bossrhythm): longer waits between attacks, blows aimed where you're going,
// and a roll that only saves you from a boss's blow when it's timed close to it. Checked on the
// systems' own functions (the roll's window is a tenth of a second: too fine to time over the wire).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const WG = require('../../server/shared/world-gen');
const bosses = require('../../server/systems/bosses').methods;
const combat = require('../../server/systems/combat').methods;
const R = WG.RULES.BOSSES.RHYTHM, LAG = WG.RULES.COMBAT.LAG;

test('the wait between attacks is stretched', () => {
  assert.equal(bosses.bossGap(2), 2 * R.GAP);
});

test('a blow is aimed ahead of a moving frog, not too far, and right at a still one', () => {
  assert.deepEqual(bosses.bossAim({ x: 10, z: 5, bossV: { x: 2, z: 0 } }, 1000), { x: 10 + 2 * R.LEAD, z: 5 });
  const far = bosses.bossAim({ x: 0, z: 0, bossV: { x: 0, z: 40 } }, 1000);
  assert.ok(Math.abs(far.z - R.LEAD_MAX) < .01, `at most LEAD_MAX ahead (${far.z})`);
  assert.deepEqual(bosses.bossAim({ x: 3, z: 4 }, 1000), { x: 3, z: 4 });
});

test('against a boss, only a roll started just before the blow saves you', () => {
  const island = Object.assign(Object.create(null), combat, { send() {}, goDown() {} });
  const now = Date.now(), boss = { bossId: 'tidewife' }, beast = { kind: 'crawler' };
  const frog = since => ({ health: 100, lastDodgeAt: now - since, dodgeUntil: now - since + (WG.RULES.COMBAT.DODGE.TIME + LAG) * 1000 });
  const early = (R.DODGE + LAG) * 1000 + 60;   // still rolling, but started too soon
  assert.equal(island.combatGuard(frog(early), 20, { mob: boss }), null, 'rolled too early: the boss’s blow lands');
  assert.equal(island.combatGuard(frog(80), 20, { mob: boss }), 'dodged', 'rolled just before it: clear');
  assert.equal(island.combatGuard(frog(early), 20, { mob: beast }), 'dodged', 'other creatures: the whole roll still counts');
});

test('(toughbosses) a boss has TOUGH times its own health; the practice one as it is', () => {
  const island = Object.assign(Object.create(null), bosses, { bossState: new Map(), bossesReady() {}, bossSave() {}, bossTell() {}, store: null });
  const { BOSSES } = require('../../server/bosses');
  assert.equal(island.bossCall('tidewife', {}).maxHp, BOSSES.tidewife.hp * WG.RULES.BOSSES.TOUGH);
  assert.equal(island.bossCall('practice', {}).maxHp, BOSSES.practice.hp);
});

test('(bosshits) a boss’s blow lands HIT times as hard; the practice one’s as it was', () => {
  const island = Object.assign(Object.create(null), combat, { send() {}, sendMe() {}, goDown() {} });
  const took = mob => { const p = { health: 100 }; island.damagePlayer(p, 20, { mob }); return 100 - p.health; };
  assert.equal(took({ bossId: 'tidewife' }), 20 * WG.RULES.BOSSES.HIT);
  assert.equal(took({ bossId: 'practice' }), 20);
  assert.equal(took({ kind: 'crawler' }), 20 * (WG.feature('mobhits') ? WG.RULES.COMBAT.MOB_HIT : 1));
  assert.equal(took({ kind: 'dummy' }), 20, 'the straw dummy as it was');
});

test('(bossspeed) a boss moves SPEED times as far each step; the practice one as it was', () => {
  const S = WG.RULES.BOSSES.SPEED;
  const { x, z } = WG.SPAWN;   // (on land)
  const step = id => { const mob = { x, z }; bosses.bossStep.call(bosses, { id, x, z }, mob, 0, 1); return mob.z - z; };
  assert.ok(Math.abs(step('keeper') - S) < 1e-9, 'faster');
  assert.equal(step('practice'), 1);
});

test('(bosspoise) a boss has STAGGER.POISE times the poise, and reels and stays cracked STAGGER.TIME as long', () => {
  const { Mobs } = require('../../server/mobs');
  const S = WG.RULES.BOSSES.STAGGER, C2 = WG.RULES.COMBAT2, m = new Mobs({ broadcast() {} });
  const keeper = m.spawn('boss_keeper', 0, 0, { bossId: 'keeper' }), straw = m.spawn('boss_practice', 0, 0, { bossId: 'practice' });
  const { BOSSES } = require('../../server/bosses');
  assert.equal(m.poiseMax(keeper), BOSSES.keeper.poise * S.POISE);
  assert.equal(m.poiseMax(straw), BOSSES.practice.poise || straw.maxHp * C2.POISE.BOSS, 'the practice one as it was');
  const t0 = Date.now();
  m.reel(keeper, 1); assert.ok(Math.abs(keeper.reelUntil - t0 - S.TIME * 1000) < 50, 'a shorter reel');
  m.poise(keeper, 1e6); assert.ok(Math.abs(keeper.crackUntil - t0 - C2.CRACK.TIME * S.TIME * 1000) < 50, 'cracked for less long');
});
