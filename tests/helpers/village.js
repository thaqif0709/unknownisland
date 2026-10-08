// Put the village back as a fresh island has it (the campfire, no projects started, no
// villagers, a clear midday), for a test file's after() that changed it. With Postgres
// (TEST_DATABASE_URL, as in CI) the island is saved between test files, so anything left
// built or brought here would still be there for the next file.
const PROJECTS = require('../../server/content/projects');

async function resetVillage(server) {
  const c = await server.join('tidyv');
  try {
    await c.test('villagers', { come: 'none', celebrate: false });
    for (const pr of PROJECTS) await c.test('projectFill', { project: pr.id, reset: true });
    await c.test('village', { stage: 'campfire' });
    await c.test('set', { time: .51, weather: 'clear' });
  } finally { c.close(); }
}

module.exports = { resetVillage };
