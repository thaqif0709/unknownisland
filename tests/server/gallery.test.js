// The model gallery (/gallery, flag gallery): the page, its models file and its camera script.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers/server');

let server;
before(async () => { server = await startServer(); });
after(async () => { if (server) await server.stop(); });

test('the gallery page, its models and its camera script are served', async () => {
  const page = await fetch(server.base + '/gallery');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /html/);
  assert.match(await page.text(), /Model Gallery/);
  const models = await fetch(server.base + '/gallery/models.bin');
  assert.equal(models.status, 200);
  const bytes = new Uint8Array(await models.arrayBuffer());
  assert.equal(bytes[0], 0x1f); assert.equal(bytes[1], 0x8b);   // gzipped
  const orbit = await fetch(server.base + '/vendor/OrbitControls.js');
  assert.equal(orbit.status, 200);
  assert.match(await orbit.text(), /OrbitControls/);
});
