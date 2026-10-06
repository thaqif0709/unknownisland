// Speech bubbles (281-own-bubble.js): what you say in chat pops up in a bubble over your own
// frog, as a friend's does over theirs; whispers don't.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { readyAfterSignup } = require('../helpers/browser');
const { startServer, INVITE } = require('../helpers/server');

let server, browser, page, bot;
const errors = [];

before(async () => {
  server = await startServer();
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: 640, height: 480 } });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await page.goto(server.base + '/?debug', { waitUntil: 'load' });
  await page.click('#tabSignup');
  await page.fill('#inName', 'talk' + Date.now().toString(36).slice(-6));
  await page.fill('#inPass', 'password123');
  await page.fill('#inInvite', INVITE);
  await page.click('#fAuth button[type=submit]');
  await readyAfterSignup(page);
  await page.click('#goIsland');
  await page.click('#cutSkip', { timeout: 90000 });
  await page.waitForSelector('#hud:not(.hidden)', { timeout: 90000 });
  bot = await server.join('pal');
});
after(async () => {
  if (bot) bot.close();
  if (browser) await browser.close();
  if (server) await server.stop();
});

const say = async text => { await page.keyboard.press('Enter'); await page.fill('#chatInput', text); await page.keyboard.press('Enter'); };

test('what you say shows in a bubble over your own head, then goes', async () => {
  await say('Ahoy from the beach!');
  await page.waitForFunction(() => { const b = document.querySelector('#tags div.self:not([hidden]) .bubble'); return b && b.textContent === 'Ahoy from the beach!'; }, null, { timeout: 10000 });
  await page.waitForFunction(() => document.querySelector('#tags div.self').hidden, null, { timeout: 15000 });
});

test('a whisper makes no bubble; a friend\'s line shows over their head', async () => {
  const name = bot.welcome.you.name;
  await say(`/w ${name} just between us`);
  await page.waitForTimeout(1500);
  assert.ok(await page.evaluate(() => document.querySelector('#tags div.self').hidden), 'no bubble for a whisper');
  bot.send({ t: 'chat', text: 'Hello over there' });
  await page.waitForFunction(() => [...document.querySelectorAll('#tags div:not(.self) .bubble')].some(b => b.textContent === 'Hello over there'), null, { timeout: 10000 });
  assert.deepEqual(errors, []);
});
