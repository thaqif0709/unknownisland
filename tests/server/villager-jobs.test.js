// The first three villagers' jobs (S4, flag settlement): Hob cooks raw food you hold out (and works
// behind the Cooking Shelter's counter once it's built), Rivet mends worn tools for less than a hearth
// and makes his own recipes from tide scrap (only beside him), and Wade tells you what's biting.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { resetVillage } = require('../helpers/village');
const { WG } = require('../helpers/world');

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'chains,settlement,bosses,slots,tools,fishing,forage' } }); });
after(async () => {
  if (!server) return;
  try { await resetVillage(server); } catch (e) {}   // (the village back as it was: with Postgres it carries over to the next file)
  await server.stop();
});

const V = WG.RULES.VILLAGERS, SITE = WG.SETTLEMENT;
const find = (r, id) => r.list.find(v => v.id === id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
// someone standing beside a villager, at work (mid-morning, dry), with `inv` in the bag
async function beside(name, id, inv) {
  const c = await server.join(name);
  await c.test('village', { stage: 'settlement' });
  await c.test('set', { time: .35, weather: 'clear' });
  const v = find(await c.test('villagers', { come: id, steps: 200, celebrate: false }), id);
  await c.test('place', { x: v.x + 1, z: v.z });
  if (inv) await c.test('give', { inv });
  await c.settle();
  return { c, v };
}
const hold = async (c, k) => { c.send({ t: 'select', slot: c.me.slots.findIndex(s => s && s.k === k) }); await sleep(150); };
const talk = (c, id) => { const said = c.next(m => m.t === 'villager-say' && m.id === id, { timeout: 3000 }); c.send({ t: 'villager-talk', id }); return said; };

test('Hob cooks what you hold out to him, no fire needed', async () => {
  const { c } = await beside('hungry', 'hob', { silverfin: 2 });
  await hold(c, 'silverfin');
  assert.match((await talk(c, 'hob')).text, /cooked fish|Here you are|Next/i);
  await c.settle();
  assert.equal(c.me.inv.silverfin, 1);
  assert.equal(c.me.inv.cooked_fish, 1);
  c.close();
});

test('Rivet mends a worn tool for half what a hearth asks', async () => {
  const { c } = await beside('fixer', 'rivet', { pickaxe: 1 });
  const slot = c.me.slots.findIndex(s => s && s.k === 'pickaxe');
  await c.test('wear', { slot, d: 3 });
  await hold(c, 'pickaxe');
  assert.match((await talk(c, 'rivet')).text, /Bring me 1 wood and 1 stone/, 'he says what it costs');
  await c.test('give', { inv: { wood: 1, stone: 1 } }); await c.settle();
  assert.match((await talk(c, 'rivet')).text, /as good as new/);
  await c.settle();
  assert.equal(c.me.slots[slot].d, WG.RULES.TOOLS.USES.pickaxe);
  assert.equal(c.me.inv.wood || 0, 0);
  c.close();
});

test('Rivet’s recipes: made beside Rivet, from tide scrap', async () => {
  const { c, v } = await beside('tinker', 'rivet', { wood: 4, scrap: 4 });
  const made = c.next(m => m.t === 'toast' && /You made/.test(m.msg));
  c.send({ t: 'build', recipe: 'rivet_rod' }); await made; await c.settle();
  assert.equal(c.me.inv.rod, 1);
  await c.test('place', { x: v.x + 12, z: v.z });
  const far = c.next(m => m.t === 'toast' && /standing with Rivet/.test(m.msg));
  c.send({ t: 'build', recipe: 'rivet_pots' }); await far;
  c.close();
});

test('Wade says what’s biting, every other time you ask', async () => {
  const { c } = await beside('angler2', 'wade');
  const lines = [];
  for (let i = 0; i < 4; i++) { lines.push((await talk(c, 'wade')).text); await sleep(150); }
  assert.ok(lines.some(t => /bite|biting|crab|squid|trout|eel|Silverfin|Pufferfish|Lantern/i.test(t)), lines.join(' | '));
  c.close();
});

test('Hob works behind the Cooking Shelter’s counter once it’s built', async () => {
  const c = await server.join('regular');
  await c.test('village', { stage: 'settlement' });
  await c.test('set', { time: .35, weather: 'clear' });
  let h = find(await c.test('villagers', { come: 'hob', steps: 200, celebrate: false }), 'hob');
  const before = { x: h.x, z: h.z };
  await c.test('projectFill', { project: 'cookhouse', build: true });
  await sleep(V.TALK * 1000 + 200);   // (he may still be turned to someone who talked to him, in the first test)
  h = find(await c.test('villagers', { steps: 300, celebrate: false }), 'hob');
  assert.equal(h.pose, 'work');
  assert.ok(Math.hypot(h.x - SITE.table.x, h.z - SITE.table.z) < 3 && Math.hypot(h.x - before.x, h.z - before.z) > 2, `at the counter: ${JSON.stringify(h)}`);
  c.close();
});

test('in the rain, with the Cooking Shelter built: the others sit on its stools, Hob cooks behind the counter', async () => {
  const c = await server.join('rainy');
  await c.test('village', { stage: 'village' });
  await c.test('projectFill', { project: 'cookhouse', build: true });
  await c.test('set', { time: .45, weather: 'rain' });
  await sleep(V.TALK * 1000 + 200);
  const r = await c.test('villagers', { come: 'all', steps: 400, celebrate: false });
  const seats = WG.COOK_SEATS.seats;
  for (const v of r.list) {
    if (v.id === 'hob') { assert.equal(v.pose, 'work'); assert.ok(Math.hypot(v.x - WG.COOK_SEATS.aisle.x, v.z - WG.COOK_SEATS.aisle.z) < .1, 'behind the counter'); continue; }
    assert.equal(v.pose, 'sit', v.id);
    assert.ok(seats.some(s => Math.hypot(s.x - v.x, s.z - v.z) < .05), `${v.id} on a stool`);
  }
  assert.equal(new Set(r.list.filter(v => v.pose === 'sit').map(v => `${v.x},${v.z}`)).size, r.list.length - 1, 'one to a stool');
  await c.test('set', { weather: 'clear' });
  c.close();
});

test('one to a seat: a villager won’t sit where a player is sitting', async () => {
  const c = await server.join('sitter');
  await c.test('village', { stage: 'village' });
  await c.test('projectFill', { project: 'cookhouse', build: true });
  await c.test('set', { time: .45, weather: 'rain' });
  const s0 = WG.COOK_SEATS.seats[0];
  await c.test('place', { x: s0.x, z: s0.z });
  c.send({ t: 'pos', x: s0.x, z: s0.z, face: s0.face, moving: false, sprint: false, cam: 0 });
  c.send({ t: 'sit', on: true });
  await sleep(300);
  const r = await c.test('villagers', { come: 'all', steps: 400, celebrate: false });
  const sat = r.list.filter(v => v.pose === 'sit');
  assert.ok(sat.length >= 4, 'they still find stools');
  assert.ok(!sat.some(v => Math.hypot(v.x - s0.x, v.z - s0.z) < .3), 'nobody on the player’s stool');
  assert.equal(new Set(sat.map(v => `${v.x},${v.z}`)).size, sat.length, 'and never two on one');
  c.send({ t: 'sit', on: false });
  await c.test('set', { weather: 'clear' });
  c.close();
});
