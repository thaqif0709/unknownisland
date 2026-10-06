// For the browser tests: what happens between signing up and the "Go to the island" screen.
// A new account makes its frog first (flag looks, 215-frog-looks.js): take the frog it offers.
async function readyAfterSignup(page, timeout = 15000) {
  await page.waitForSelector('#vLook.on, #vReady.on', { timeout });
  if (await page.isVisible('#vLook.on')) await page.click('#lookDone');
  await page.waitForSelector('#vReady.on', { timeout });
}
module.exports = { readyAfterSignup };
