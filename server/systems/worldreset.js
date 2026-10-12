// The whole island from the start (an admin's /worldreset confirm), for a fresh playthrough.
// Everyone on it is sent back to the title, the loop stops, the store forgets everything kept
// for the island (store.resetIsland: characters, bags, objects, fires, lanterns, bosses, regions,
// the quest and the village, the map, finds), and the server drops this Island (onReset, set by
// server/index.js, called before the wipe so joins wait for it), so the next person to join loads a
// brand new one on day 1. Accounts,
// passwords and frog looks stay; everyone sees the opening film again.

const REASON = 'The island has been reset to day 1. Join again to wake up on the beach, as if for the first time.';

const methods = {
  async worldReset(by) {
    if (this.resetting) return false;
    this.resetting = true;
    console.log(`[island ${this.id}] world reset by ${by ? by.name : 'the server'}`);
    this.stop();
    const who = [...this.players.values()];
    this.players.clear();   // (so leaving saves nothing: players.js leave)
    const wipe = this.saving.then(() => this.store.resetIsland(this.id));
    if (this.onReset) this.onReset(wipe);   // (first: whoever joins from now on waits for the wipe, then gets the new island)
    for (const p of who) this.send(p, { t: 'kicked', reason: REASON });
    try { await wipe; } finally {
      for (const p of who) { try { p.ws.close(4002, 'world reset'); } catch (e) {} }
    }
    return true;
  },
};

module.exports = { methods };
