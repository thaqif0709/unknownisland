// Character looks (flag looks): a player saves the frog they made (skin, eyes, cloak, each one of
// RULES.LOOKS's), it comes back with /api/me, and on the island they and their friends see it.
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
  assert.equal((await server.api('/api/look', { ...look, skin: 0x123456 }, auth(acct.token))).status, 400, 'not a colour of our own');
  assert.equal((await server.api('/api/look', { skin: look.skin }, auth(acct.token))).status, 400, 'all three');
  const r = await server.api('/api/look', { ...look, extra: 'x' }, auth(acct.token));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.look, look);
  assert.deepEqual((await server.api('/api/me', undefined, auth(acct.token))).body.player.look, look);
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
