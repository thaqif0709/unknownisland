// The Landing's trees, rocks, bushes and forage are scattered on the island's natural ground again,
// not on the Cooking Shelter's levelled ground (world-gen.js, generateObjects). From 8 to 9 October
// 2026 the server scattered them on the levelled ground (with the settlement flag on), which gave
// most of them other ids. Here what was saved in that time moves to each thing's id on the natural
// ground: the same thing (its type, at the same spot) keeps its state. A saved thing that no longer
// grows anywhere is dropped (it's as the seed made it). The old stone lanterns likewise, if their ids
// moved too. With the settlement flag off the two layouts are the same and nothing moves.
const WG = require('../shared/world-gen');

const where = o => o.type + '@' + o.x + ',' + o.z;

module.exports = {
  async up(q) {
    const islands = (await q('SELECT id, seed FROM islands')).rows;
    for (const isl of islands) {
      // the objects
      const was = WG.generateObjects(isl.seed, { levelled: true }), now = WG.generateObjects(isl.seed);
      if (was.some((o, i) => !now[i] || where(o) !== where(now[i])) || was.length !== now.length) {
        const idNow = new Map(now.map(o => [where(o), o]));
        const rows = (await q('SELECT obj_id, state FROM world_objects WHERE island_id = $1 AND obj_id < $2', [isl.id, WG.CHUNK_ID_BASE])).rows;
        await q('DELETE FROM world_objects WHERE island_id = $1 AND obj_id < $2', [isl.id, WG.CHUNK_ID_BASE]);
        let moved = 0, dropped = 0;
        for (const r of rows) {
          const o = was[r.obj_id] && idNow.get(where(was[r.obj_id]));
          if (!o) { dropped++; continue; }
          const c = WG.chunkOf(o.x, o.z);
          await q('INSERT INTO world_objects (island_id, obj_id, state, chunk) VALUES ($1, $2, $3, $4)', [isl.id, o.id, r.state, WG.chunkKey(c.cx, c.cz)]);
          if (o.id !== r.obj_id) moved++;
        }
        console.log(`[migration 0014] island ${isl.id}: ${rows.length} saved objects, ${moved} moved to their natural-ground id, ${dropped} dropped`);
      }
      // the lanterns
      const lw = WG.generateLanterns(isl.seed, { levelled: true }), ln = WG.generateLanterns(isl.seed);
      if (lw.length !== ln.length || lw.some((l, i) => l.x !== ln[i].x || l.z !== ln[i].z)) {
        const at = new Map(ln.map(l => [l.x + ',' + l.z, l.id]));
        await q('UPDATE lanterns SET lantern_id = -1 - lantern_id WHERE island_id = $1', [isl.id]);   // (out of the way first: the ids swap round)
        for (const l of lw) {
          const to = at.get(l.x + ',' + l.z);
          if (to === undefined) await q('DELETE FROM lanterns WHERE island_id = $1 AND lantern_id = $2', [isl.id, -1 - l.id]);
          else await q('UPDATE lanterns SET lantern_id = $3 WHERE island_id = $1 AND lantern_id = $2', [isl.id, -1 - l.id, to]);
        }
        await q('DELETE FROM lanterns WHERE island_id = $1 AND lantern_id < 0', [isl.id]);
        console.log(`[migration 0014] island ${isl.id}: the lanterns moved to their natural-ground ids`);
      }
    }
  },
};
