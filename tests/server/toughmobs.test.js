// Tougher creatures (flag toughmobs): the Crawler, the Hung, the Leaning and the Frozen take many
// more blows (RULES.COMBAT.TOUGH.HP), and one left unhit a while mends itself.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const WG = require('../../server/shared/world-gen');
const { Mobs, KINDS } = require('../../server/mobs');
const T = WG.RULES.COMBAT.TOUGH;
const mobs = () => new Mobs({ broadcast() {} });

test('each of them comes with its tougher health', () => {
  const m = mobs();
  for (const kind of Object.keys(T.HP)) {
    const mob = m.spawn(kind, 0, 0);
    assert.equal(mob.hp, T.HP[kind], kind);
    assert.ok(T.HP[kind] > KINDS[kind].hp, `${kind}: tougher than before`);
  }
  assert.equal(m.spawn('hung', 0, 0, { hp: 5 }).hp, 5, 'a spawn can still ask for its own');
});

test('hurt and left alone, it mends; while it is being hit, it does not', () => {
  const m = mobs(), mob = m.spawn('frozen', 0, 0);
  m.hit(mob, { amount: 10 });
  const hurt = mob.hp;
  m.mend(mob, 1, mob.hitAt + 500);
  assert.equal(mob.hp, hurt, 'just hit: no mending yet');
  m.mend(mob, 1, mob.hitAt + (T.MEND.AFTER + 1) * 1000);
  assert.equal(mob.hp, hurt + T.MEND.RATE, 'mends RATE a second');
  m.mend(mob, 100, mob.hitAt + (T.MEND.AFTER + 1) * 1000);
  assert.equal(mob.hp, mob.maxHp, 'never past whole');
});

test('(mobspeed) the creatures move MOB_SPEED times as fast', () => {
  const { pace } = require('../../server/mobs');
  assert.equal(pace(), WG.feature('mobspeed') ? WG.RULES.COMBAT.MOB_SPEED : 1);
  assert.ok(pace() > 1, 'faster');
});
