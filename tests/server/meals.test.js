// Shared meals (S5, flag settlement): ready-to-eat food handed to Hob goes in the village's pot; with
// enough, at a mealtime he sets out bowls; one each; eaten in company it leaves you well fed.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { resetVillage } = require('../helpers/village');
const { WG } = require('../helpers/world');

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'chains,settlement,bosses,slots' } }); });
after(async () => {
  if (!server) return;
  try { await resetVillage(server); } catch (e) {}   // (the village back as it was: with Postgres it carries over to the next file)
  await server.stop();
});

const M = WG.RULES.SETTLEMENT.MEAL, V = WG.RULES.VILLAGERS;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const find = (r, id) => r.list.find(v => v.id === id);
const talk = (c, id) => { const said = c.next(m => m.t === 'villager-say' && m.id === id, { timeout: 3000 }); c.send({ t: 'villager-talk', id }); return said; };

test('food for the pot, a meal at mealtime, a bowl each, and well fed in company', async () => {
  const c = await server.join('diner'), d = await server.join('friend');
  try {
    await c.test('village', { stage: 'settlement' });
    await c.test('set', { time: .35, weather: 'clear' });
    const h = find(await c.test('villagers', { come: 'hob', steps: 200, celebrate: false }), 'hob');
    await c.test('place', { x: h.x + 1, z: h.z });
    await c.test('give', { inv: { berries: M.COST } }); await c.settle();
    c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === 'berries') }); await sleep(150);
    let last;
    for (let i = 0; i < M.COST; i++) { last = (await talk(c, 'hob')).text; await sleep(120); }
    assert.match(last, /enough for a meal/);
    await c.settle();
    assert.equal(c.me.inv.berries || 0, 0);
    const meal0 = c.next(m => m.t === 'village' && m.meal && m.meal.portions === M.PORTIONS, { timeout: 4000 });
    await c.test('set', { time: .52 });   // lunch
    await c.test('villagers', { steps: 50, celebrate: false });
    const meal = (await meal0).meal;
    // take a bowl, and not a second from the same meal
    await c.test('place', { x: meal.x + .8, z: meal.z });
    const took = c.next(m => m.t === 'toast' && /bowl of Hob/.test(m.msg));
    c.send({ t: 'meal-take' }); await took; await c.settle();
    assert.equal(c.me.inv.village_meal, 1);
    const again = c.next(m => m.t === 'toast' && /had your bowl/.test(m.msg));
    c.send({ t: 'meal-take' }); await again;
    // eaten next to a friend: well fed
    await d.test('place', { x: meal.x + 1.5, z: meal.z });
    await c.test('set', { hunger: 30 });
    const ate = c.next(m => m.t === 'toast' && /eat the village meal\./i.test(m.msg));
    c.send({ t: 'eat', slot: c.me.slots.findIndex(s => s && s.k === 'village_meal') });
    await ate; await c.settle();
    assert.equal(c.me.fed && c.me.fed.k, 'full');
    // the friend takes theirs and eats it far from anyone: only food
    const took2 = d.next(m => m.t === 'toast' && /bowl of Hob/.test(m.msg));
    d.send({ t: 'meal-take' }); await took2; await d.settle();
    await d.test('place', { x: meal.x + 80, z: meal.z + 80 });
    await d.test('set', { hunger: 30 });
    const alone = d.next(m => m.t === 'toast' && /on your own/.test(m.msg));
    d.send({ t: 'eat', slot: d.me.slots.findIndex(s => s && s.k === 'village_meal') });
    await alone; await d.settle();
    assert.ok(!d.me.fed, 'not well fed alone');
  } finally { c.close(); d.close(); }
});
