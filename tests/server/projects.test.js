// The village's build projects and storehouse (flag settlement, S2): two frogs give to one project
// and both see the totals; the last of what it needs builds it for everyone, with its givers kept;
// it all survives being saved and loaded; the storehouse is one chest anyone can put into and take
// from. Coir rope is made from a coconut.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { WG } = require('../helpers/world');
const PROJECTS = require('../../server/content/projects');

const ADMIN = 'builder' + require('crypto').randomBytes(3).toString('hex'), WALKER = 'walker' + require('crypto').randomBytes(3).toString('hex');
let server;
before(async () => { server = await startServer({ env: { FEATURES: 'settlement,-swim', ADMINS: `${ADMIN},${WALKER}` } }); });
after(async () => {
  if (!server) return;
  try { const c = await server.join('tidy2'); for (const pr of PROJECTS) await c.test('projectFill', { project: pr.id, reset: true }); c.close(); } catch (e) {}
  await server.stop();
});

const SITE = WG.SETTLEMENT;
const dock = PROJECTS.find(p => p.id === 'dock');
const view = (m, id) => m.projects.find(p => p.id === id);

test('two frogs give to the dock and both see the totals; the last of it builds it for everyone', async () => {
  const a = await server.join('giver1'), b = await server.join('giver2');
  try {
    assert.deepEqual(view(a.welcome.village, 'dock'), { id: 'dock', open: false, have: {}, need: dock.cost, built: false, givers: [] }, 'everyone is told what it needs');
    for (const c of [a, b]) await c.test('place', { x: SITE.dock.x, z: SITE.dock.z + 3 });
    await a.test('give', { inv: { wood: 30, stone: 5 } });
    // no site until Wade the Fisher has come: then he stakes it out
    a.send({ t: 'project-give', id: 'dock' });
    await new Promise(r => setTimeout(r, 300));
    assert.equal((await a.test('state')).inv.wood, 30, 'nothing to give to yet');
    const staked = b.next(m => m.t === 'toast' && /Wade has staked out a site/.test(m.msg), { timeout: 3000 });
    const open = b.next(m => m.t === 'village' && view(m, 'dock').open, { timeout: 3000 });
    await a.test('villagers', { come: 'wade' });
    await staked; await open;
    // a gives: b sees the totals change
    const seen = b.next(m => m.t === 'village' && view(m, 'dock').have.wood === 30, { timeout: 3000 });
    a.send({ t: 'project-give', id: 'dock' });
    const m = await seen;
    assert.equal(view(m, 'dock').have.stone, 5);
    assert.deepEqual(view(m, 'dock').givers.map(n => n.slice(0, 6)), ['giver1']);
    assert.equal((await a.test('state')).inv.wood || 0, 0, 'what it needed was taken');
    // too far away: nothing happens
    await b.test('give', { inv: { wood: 10 } });
    await b.test('place', { x: SITE.dock.x + 30, z: SITE.dock.z + 3 });
    b.send({ t: 'project-give', id: 'dock' });
    await new Promise(r => setTimeout(r, 300));
    assert.equal((await b.test('state')).inv.wood, 10);
    // nearly there; b brings the last of it: built, for everyone, with both givers
    await b.test('place', { x: SITE.dock.x, z: SITE.dock.z + 3 });
    await b.test('projectFill', { project: 'dock', left: 1 });
    await b.test('give', { inv: { wood: 5, stone: 5, rope: 5 } });
    const built = a.next(m => m.t === 'village' && view(m, 'dock').built, { timeout: 3000 });
    const said = a.next(m => m.t === 'toast' && /Fishing Dock is built/.test(m.msg), { timeout: 3000 });
    b.send({ t: 'project-give', id: 'dock' });
    const done = view(await built, 'dock');
    assert.deepEqual(done.givers.map(n => n.slice(0, 6)).sort(), ['giver1', 'giver2']);
    assert.doesNotMatch((await said).msg, /giver/, 'just that it’s built');
    const inv = (await b.test('state')).inv;
    assert.deepEqual([inv.wood, inv.stone, inv.rope], [14, 4, 4], 'only what it still needed (and the 10 wood from before)');
    // saved and loaded back: still built, with its givers
    const back = await a.test('villageReload', {});
    assert.equal(view(back, 'dock').built, true);
    assert.deepEqual(view(back, 'dock').givers.map(n => n.slice(0, 6)).sort(), ['giver1', 'giver2']);
  } finally { a.close(); b.close(); }
});

test('the storehouse: anyone puts in and takes out, and everyone sees it', async () => {
  const a = await server.join('keeper1'), b = await server.join('keeper2');
  try {
    for (const c of [a, b]) await c.test('place', { x: SITE.store.x + 1, z: SITE.store.z });
    await a.test('give', { inv: { stone: 6 } });
    const seen = b.next(m => m.t === 'village' && m.store.stone === 6, { timeout: 3000 });
    a.send({ t: 'store', item: 'stone', n: 6, put: true });
    await seen;
    assert.equal((await a.test('state')).inv.stone || 0, 0);
    b.send({ t: 'store', item: 'stone', n: 4 });
    await b.next(m => m.t === 'village' && m.store.stone === 2, { timeout: 3000 });
    assert.equal((await b.test('state')).inv.stone, 4);
    assert.equal((await b.test('villageReload', {})).store.stone, 2, 'kept when saved');
    b.send({ t: 'store', item: 'stone', n: 2 });
    await b.next(m => m.t === 'village' && !m.store.stone, { timeout: 3000 });
  } finally { a.close(); b.close(); }
});

test('coir rope: a coconut makes two', async () => {
  const r = WG.recipeById('rope');
  assert.deepEqual([r.cost, r.gives, r.flag], [{ coconut: 1 }, { rope: 2 }, 'settlement']);
  const a = await server.join('twister');
  try {
    await a.test('give', { inv: { coconut: 1 } });
    a.send({ t: 'build', recipe: 'rope' });
    await new Promise(r => setTimeout(r, 400));
    const inv = (await a.test('state')).inv;
    assert.equal(inv.rope, 2); assert.equal(inv.coconut || 0, 0);
  } finally { a.close(); }
});

test('/build and /unbuild (an admin): every project finished at once, and back to empty sites', async () => {
  const a = await server.join(ADMIN, { username: ADMIN });
  try {
    await a.request({ t: 'chat', text: '/unbuild all' }, m => m.t === 'chat' && m.kind === 'system');   // (the first test left the dock built)
    let said = await a.request({ t: 'chat', text: '/build all' }, m => m.t === 'chat' && m.kind === 'system');
    assert.match(said.text, /Built: dock, cookhouse/);
    const v = await a.test('villageReload', {});
    for (const pr of PROJECTS) assert.equal(view(v, pr.id).built, true, `${pr.id} built`);
    said = await a.request({ t: 'chat', text: '/build dock' }, m => m.t === 'chat' && m.kind === 'system');
    assert.match(said.text, /Already built/);
    said = await a.request({ t: 'chat', text: '/unbuild all' }, m => m.t === 'chat' && m.kind === 'system');
    assert.match(said.text, /empty site/);
    for (const pr of PROJECTS) assert.equal(view(await a.test('villageReload', {}), pr.id).built, false);
  } finally { a.close(); }
  const b = await server.join('notadmin');
  try {
    b.send({ t: 'chat', text: '/build all' });
    await new Promise(r => setTimeout(r, 400));
    assert.equal(view(await b.test('villageReload', {}), 'dock').built, false, 'only admins');
  } finally { b.close(); }
});

// (without swimming, flag swim off for this file: deep water off the dock is a wall, so the deck's edges show)
test('once the dock is built you can walk out along it over the sea (and not before, nor off its side)', async () => {
  const a = await server.join(WALKER, { username: WALKER });
  const D = SITE.dock, out = (along, side = 0) => ({ x: D.x + Math.sin(D.face) * along + Math.cos(D.face) * side, z: D.z + Math.cos(D.face) * along - Math.sin(D.face) * side });
  const corrected = async (to) => {   // step there from just short of it: is the step refused?
    const from = { x: to.x - Math.sin(D.face) * .3, z: to.z - Math.cos(D.face) * .3 };
    await a.test('place', from); await new Promise(r => setTimeout(r, 120));
    const c = a.next(m => m.t === 'correct', { timeout: 500 }).then(() => true, () => false);
    a.send({ t: 'pos', ...to, face: D.face, moving: true, sprint: false, cam: 0, stand: 1.3 });
    return c;
  };
  try {
    assert.ok(WG.heightAt(out(7).x, out(7).z) <= -1, 'the dock’s far end is over deep water');
    await a.request({ t: 'chat', text: '/unbuild all' }, m => m.t === 'chat' && m.kind === 'system');
    assert.equal(await corrected(out(7)), true, 'no dock yet: open sea');
    await a.request({ t: 'chat', text: '/build dock' }, m => m.t === 'chat' && m.kind === 'system');
    assert.equal(WG.dockDeckAt(out(7).x, out(7).z), WG.RULES.SETTLEMENT.DOCK_DECK.TOP);
    assert.equal(await corrected(out(7)), false, 'on the deck');
    assert.equal(await corrected(out(9.5, 1.2)), false, 'near its end, by the edge');
    assert.equal(await corrected(out(7, 3.5)), true, 'off its side: the sea again');
    await a.request({ t: 'chat', text: '/unbuild all' }, m => m.t === 'chat' && m.kind === 'system');
  } finally { a.close(); }
});
