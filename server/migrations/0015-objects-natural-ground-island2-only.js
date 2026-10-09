// Migration 0014 moved saved objects onto their natural-ground ids on every island, but only the
// island the game runs (island 2, server/index.js DEFAULT_ISLAND) was ever played on the levelled
// layout. Any other island's rows (island 1, the small original, kept but never loaded) were still
// on their old ids, so 0014 moved them where they didn't belong. This puts them back: the exact
// reverse of 0014 for every island but 2 (a row 0014 dropped can't come back). Like 0014, a no-op
// with the settlement flag off (then the two layouts are the same and 0014 moved nothing).
const WG = require('../shared/world-gen');

const PLAYED = 2;   // the one island that ran on the levelled layout (8 to 9 October 2026)
const where = o => o.type + '@' + o.x + ',' + o.z;

module.exports = {
  async up(q) {
    const islands = (await q('SELECT id, seed FROM islands WHERE id <> $1', [PLAYED])).rows;
    for (const isl of islands) {
      const was = WG.generateObjects(isl.seed, { levelled: true }), now = WG.generateObjects(isl.seed);
      if (was.length === now.length && was.every((o, i) => where(o) === where(now[i]))) continue;
      const idWas = new Map(was.map(o => [where(o), o.id]));
      const rows = (await q('SELECT obj_id, state, chunk FROM world_objects WHERE island_id = $1 AND obj_id < $2', [isl.id, WG.CHUNK_ID_BASE])).rows;
      await q('DELETE FROM world_objects WHERE island_id = $1 AND obj_id < $2', [isl.id, WG.CHUNK_ID_BASE]);
      let back = 0;
      for (const r of rows) {
        const o = now[r.obj_id], id = o ? idWas.get(where(o)) : undefined;
        if (id === undefined) continue;   // (0014 never puts a row on such an id)
        const c = WG.chunkOf(was[id].x, was[id].z);
        await q('INSERT INTO world_objects (island_id, obj_id, state, chunk) VALUES ($1, $2, $3, $4)', [isl.id, id, r.state, WG.chunkKey(c.cx, c.cz)]);
        if (id !== r.obj_id) back++;
      }
      console.log(`[migration 0015] island ${isl.id}: ${rows.length} saved objects, ${back} put back on their old ids`);
    }
  },
};
