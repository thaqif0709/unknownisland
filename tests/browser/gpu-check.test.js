// The graphics-card check (316): drawn without the graphics card (hardware acceleration off, or the
// card blocked), a panel says so over whatever screen is up, with the steps for this browser first,
// the others a tap away, the settings address to copy, and Play anyway / Don't show this again. The
// test browser always draws in software, so the panel is forced on here (?gpucheck=force).
// Needs Chromium like smoke.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { startServer } = require('../helpers/server');

let server, browser, page;
const errors = [];

before(async () => {
  server = await startServer();
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: server.base });
  page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
});
after(async () => {
  if (browser) await browser.close();
  if (server) await server.stop();
});

test('without the graphics card: the panel, your browser\'s steps first, the address to copy; Play anyway closes it', async () => {
  await page.goto(server.base + '/?gpucheck=force', { waitUntil: 'load' });
  await page.waitForSelector('#gpuCheck', { timeout: 10000 });
  assert.match(await page.textContent('#gpuCheckTitle'), /graphics acceleration/i);
  assert.match(await page.textContent('#gpuCheck .gpuTabs [aria-selected=true]'), /Chrome \(yours\)/, 'this browser first');
  assert.match(await page.textContent('#gpuSteps'), /Use graphics acceleration when available/);
  assert.equal(await page.textContent('#gpuAddrText'), 'chrome://settings/system');
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/gpu-check.png` });
  await page.click('#gpuCopy');
  await page.waitForFunction(() => document.getElementById('gpuCopy').textContent === 'Copied', null, { timeout: 4000 });
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'chrome://settings/system');
  // another browser's steps
  await page.click('#gpuCheck .gpuTabs [data-b=firefox]');
  assert.match(await page.textContent('#gpuSteps'), /hardware acceleration/);
  assert.equal(await page.textContent('#gpuAddrText'), 'about:preferences');
  await page.click('#gpuCheck .gpuTabs [data-b=safari]');
  assert.equal(await page.isVisible('#gpuAddr'), false, 'Safari has no settings address to copy');
  await page.click('#gpuPlay');
  assert.equal(await page.$('#gpuCheck'), null, 'Play anyway: gone');
  assert.deepEqual(errors, []);
});

test('Don\'t show this again: remembered on this device', async () => {
  await page.goto(server.base + '/?gpucheck=force', { waitUntil: 'load' });
  await page.waitForSelector('#gpuCheck', { timeout: 10000 });
  await page.click('#gpuNever');
  assert.equal(await page.$('#gpuCheck'), null);
  assert.equal(await page.evaluate(() => localStorage.getItem('unknown-island-gpu-ok')), '1');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1500);
  assert.equal(await page.$('#gpuCheck'), null, 'not shown again, even forced');
});
