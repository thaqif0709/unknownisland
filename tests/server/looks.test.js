// Character looks (flag looks): a player saves the frog they made (skin, eyes, cloak, each one of
// RULES.LOOKS's swatches or from its colour wheel), it comes back with /api/me, and on the island
// they and their friends see it.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');
const { TestClient } = require('../helpers/client');
const WG = require('../../server/shared/world-gen');

let server;
before(async () => { server = await startServer({ env: { FEATURES: 'looks' } }); });
after(async () => { if (server) await server.stop(); });

const L = WG.RULES.LOOKS;
const auth = t => ({ Authorization: 'Bearer ' + t });

test('a look is saved only when every colour is one of the swatches, and /api/me has it', async () => {
  const acct = await server.signup('lk');
  assert.equal((await server.api('/api/me', undefined, auth(acct.token))).body.player.look, null, 'none yet');
  const look = { skin: L.SKIN[3][0], eyes: L.EYES[4][0], cloak: L.CLOAK[12][0] };
  assert.equal((await server.api('/api/look', look)).status, 401, 'not without logging in');
  for (const bad of [0x123456, 0xFF00FF, 0xFAFAFA, -1, 0x1000000, 1.5, '0x3A7A5A'])   // too dark, neon, too pale, not a colour
    assert.equal((await server.api('/api/look', { ...look, skin: bad }, auth(acct.token))).status, 400, `not ${bad}`);
  assert.equal((await server.api('/api/look', { skin: look.skin }, auth(acct.token))).status, 400, 'all three');
  const r = await server.api('/api/look', { ...look, extra: 'x' }, auth(acct.token));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.look, look);
  assert.deepEqual((await server.api('/api/me', undefined, auth(acct.token))).body.player.look, look);
});

test('a colour of your own from the wheel is saved, inside its limits (RULES.LOOKS.WHEEL)', async () => {
  const acct = await server.signup('lkw');
  const W = L.WHEEL, own = { skin: 0x3A7A5A, eyes: L.EYES[0][0], cloak: 0xB08060 };
  for (const c of [own.skin, own.cloak]) { const [, s, l] = WG.colourHSL(c); assert.ok(s <= W.SAT_MAX && l >= W.LIGHT_MIN && l <= W.LIGHT_MAX); }
  const r = await server.api('/api/look', own, auth(acct.token));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.look, own);
  assert.deepEqual((await server.api('/api/me', undefined, auth(acct.token))).body.player.look, own);
});

test('on the island: you and your friends see the frog you made', async () => {
  const friend = await server.join('lkf');
  const acct = await server.signup('lkm');
  const look = { skin: L.SKIN[6][0], eyes: L.EYES[1][0], cloak: L.CLOAK[11][0] };
  await server.api('/api/look', look, auth(acct.token));
  const joined = friend.next(m => m.t === 'join' && m.player.name === acct.username);
  const c = new TestClient(`ws://127.0.0.1:${server.port}/ws`, acct);
  await c.open();
  await c.hello();
  try {
    assert.deepEqual(c.welcome.you.look, look, 'in your welcome');
    assert.deepEqual((await joined).player.look, look, 'and your friend sees it when you arrive');
    assert.equal(c.welcome.players.find(p => p.id === friend.id).look, null, 'a friend who never chose: no look (the old frog)');
  } finally { c.close(); }
});
