// Export the island's models for the model gallery (/gallery, public/gallery.html): the frog, its trees,
// plants, rocks, things frogs make, creatures and bosses, each built by the game's own code in a real
// browser and saved, as drawn, into public/gallery/models.bin (gzipped JSON; positions in 16 bits across
// each model's box, normals in 8, triangles as indices). Run it again after changing a model:
//
//   node scripts/export-models.js            (needs Playwright's Chromium, as the browser tests do;
//                                              or set CHROMIUM_PATH to a Chromium already installed)
//
// It starts its own server (as the tests do), joins as a new frog, and builds each model off to one side.
const path = require('path');
const ROOT = path.join(__dirname, '..');
const { chromium } = require('playwright');
const { startServer, INVITE } = require(path.join(ROOT, 'tests/helpers/server'));
const { readyAfterSignup } = require(path.join(ROOT, 'tests/helpers/browser'));
const fs = require('fs'), zlib = require('zlib');
const OUT = path.join(ROOT, 'public/gallery/models.bin');
(async () => {
  const server = await startServer({ env: { FEATURES: '' } });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  await page.route('**/game.js', async r => { const res = await r.fetch(); let body = await res.text(); const i = body.lastIndexOf('})();');
    body = body.slice(0, i) + `\nwindow.__ex = { buildMesh, objects: () => objects, makeCastaway, MOB_KINDS, UI, scene, mulberry32, RULES };\n` + body.slice(i);
    r.fulfill({ response: res, body }); });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => { try { localStorage.setItem('unknown-island-prefs', JSON.stringify({ quality: 'high' })); } catch (e) {} });
  await page.goto(server.base + '/?debug', { waitUntil: 'load' });
  await page.click('#tabSignup'); await page.fill('#inName', 'ex' + Date.now().toString(36).slice(-6)); await page.fill('#inPass', 'password123'); await page.fill('#inInvite', INVITE);
  await page.click('#fAuth button[type=submit]'); await readyAfterSignup(page); await page.click('#goIsland');
  await page.click('#cutSkip', { timeout: 90000 }).catch(() => {}); await page.waitForSelector('#hud:not(.hidden)', { timeout: 90000 });
  await page.waitForTimeout(2000);
  // the trees show their full model only up close (102-tree-studies.js picks a level by distance)
  const treeIds = await page.evaluate(() => { const E = window.__ex, list = [...E.objects().values()], out = {};
    for (const [t, sp] of [['tree', 'oak'], ['tree', 'blossom'], ['tree', 'pine'], ['palm', 'palm']]) { const o = list.find(q => q.type === t && q.species === sp && Math.abs(q.x) < 200 && Math.abs(q.z) < 200); if (o) out[sp] = { id: o.id, x: o.x, z: o.z }; }
    return out; });
  const trees = [];
  for (const [sp, o] of Object.entries(treeIds)) {
    // (the level shown goes by distance from the camera: bring the tree to the camera for a moment)
    await page.evaluate(id => { const E = window.__ex, q = [...E.objects().values()].find(r => r.id === id); if (q && !q.mesh) E.buildMesh(q); if (q && q.mesh) { q.mesh.userData.home = q.mesh.position.clone(); q.mesh.position.set(window.__dbg.camera.position.x + 2, q.mesh.position.y, window.__dbg.camera.position.z + 2); } }, o.id);
    await page.waitForFunction(id => { const q = [...window.__ex.objects().values()].find(r => r.id === id); return q && q.mesh && q.mesh.userData.level === 0; }, o.id, { timeout: 20000 }).catch(() => {});
    trees.push(await page.evaluate(([id, sp]) => { const E = window.__ex, o = [...E.objects().values()].find(q => q.id === id); return o && o.mesh ? { sp, level: o.mesh.userData.level } : { sp, none: true }; }, [o.id, sp]));
  }
  if (trees.some(t => t.level !== 0)) console.warn('some trees were not at their nearest level:', JSON.stringify(trees));
  const out = await page.evaluate((treeIds) => {
    const E = window.__ex, T = THREE, list = [...E.objects().values()];
    const res = [], log = [], texIds = new Map(), textures = [];
    const texOf = t => {
      if (!t || !t.image) return -1;
      if (texIds.has(t.uuid)) return texIds.get(t.uuid);
      const img = t.image, w = img.width || img.naturalWidth, h = img.height || img.naturalHeight; if (!w) return -1;
      const k = Math.min(1, 256 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      try { c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); } catch (e) { return -1; }
      const id = textures.length; textures.push({ src: c.toDataURL('image/png'), wrap: t.wrapS === T.RepeatWrapping, flipY: t.flipY }); texIds.set(t.uuid, id); return id;
    };
    const b64 = arr => { const u = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    function pack(name, cat, obj, force) {
      try {
        const p0 = obj.position.clone(), r0 = obj.rotation.clone();
        obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); obj.updateMatrixWorld(true);
        const inv = new T.Matrix4().copy(obj.matrixWorld).invert(), groups = new Map(), m4 = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3(), n = new T.Vector3(), im = new T.Matrix4();
        obj.traverse(o => {
          if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
          if (!force) { for (let q = o; q && q !== obj.parent; q = q.parent) if (q.visible === false) return; }
          else { for (let q = o; q && q !== obj.parent; q = q.parent) if (q.visible === false && !force(q)) return; }
          const mats = Array.isArray(o.material) ? o.material : [o.material], mat = mats[0];
          if (!mat || mat.colorWrite === false || mat.visible === false) return;
          const sh = mat.isShaderMaterial, col = sh ? (mat.uniforms && (mat.uniforms.diffuse || mat.uniforms.color || mat.uniforms.c)) : null;
          const color = mat.color ? mat.color.getHex() : col && col.value && col.value.getHex ? col.value.getHex() : 0xcccccc;
          const key = [color, mat.map ? mat.map.uuid : '', mat.vertexColors && !!o.geometry.attributes.color, mat.alphaTest || 0, mat.side, mat.transparent ? +mat.opacity.toFixed(2) : 1, mat.emissive ? mat.emissive.getHex() : 0].join('|');
          let g = groups.get(key);
          if (!g) { g = { color, map: texOf(mat.map), vc: !!(mat.vertexColors && o.geometry.attributes.color), alphaTest: mat.alphaTest || 0, side: mat.side, opacity: mat.transparent ? mat.opacity : 1, emissive: mat.emissive ? mat.emissive.getHex() : 0, emissiveI: mat.emissiveIntensity || 0, pos: [], nrm: [], colr: [], uv: [], idx: [], nv: 0 }; groups.set(key, g); }
          const geo = o.geometry, P = geo.attributes.position, N = geo.attributes.normal, CL = geo.attributes.color, UV = geo.attributes.uv, I = geo.index;
          const count = o.isInstancedMesh ? Math.min(o.count, 4000) : 1;
          for (let k = 0; k < count; k++) {
            m4.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, im); m4.multiply(im); } m4.premultiply(inv); nm.getNormalMatrix(m4);
            const base = g.nv;
            for (let i = 0; i < P.count; i++) {
              v.fromBufferAttribute(P, i).applyMatrix4(m4); g.pos.push(v.x, v.y, v.z);
              if (N) { n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); g.nrm.push(n.x, n.y, n.z); } else g.nrm.push(0, 1, 0);
              if (g.vc) g.colr.push(CL.getX(i), CL.getY(i), CL.getZ(i));
              if (g.map >= 0) { if (UV) g.uv.push(UV.getX(i), UV.getY(i)); else g.uv.push(0, 0); }
            }
            // (a mirrored part, scale -1: its triangles wound the other way round, or its outside would face in)
            const flip = m4.determinant() < 0, tri = I ? I.count : P.count, at = j => (I ? I.getX(j) : j);
            for (let i = 0; i + 2 < tri; i += 3) { if (flip) g.idx.push(base + at(i), base + at(i + 2), base + at(i + 1)); else g.idx.push(base + at(i), base + at(i + 1), base + at(i + 2)); }
            g.nv += P.count;
          }
        });
        obj.position.copy(p0); obj.rotation.copy(r0); obj.updateMatrixWorld(true);
        // quantize: positions to 16 bits across the model's box, normals and colours to 8
        let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
        for (const g of groups.values()) for (let i = 0; i < g.pos.length; i += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], g.pos[i + a]); hi[a] = Math.max(hi[a], g.pos[i + a]); }
        const parts = [];
        let verts = 0;
        for (const g of groups.values()) {
          if (!g.nv) continue;
          verts += g.nv;
          const q = new Uint16Array(g.pos.length); for (let i = 0; i < g.pos.length; i++) { const a = i % 3, s = hi[a] - lo[a] || 1; q[i] = Math.round((g.pos[i] - lo[a]) / s * 65535); }
          const nq = new Int8Array(g.nrm.length); for (let i = 0; i < g.nrm.length; i++) nq[i] = Math.round(g.nrm[i] * 127);
          const cq = g.vc ? Uint8Array.from(g.colr, x => Math.round(Math.min(1, Math.max(0, x)) * 255)) : null;
          const idx = g.nv > 65535 ? Uint32Array.from(g.idx) : Uint16Array.from(g.idx);
          parts.push({ color: g.color, map: g.map, alphaTest: g.alphaTest, side: g.side, opacity: g.opacity, emissive: g.emissive, emissiveI: g.emissiveI,
            pos: b64(q), nrm: b64(nq), col: cq ? b64(cq) : null, uv: g.map >= 0 ? b64(Float32Array.from(g.uv)) : null, idx: b64(idx), i32: g.nv > 65535 });
        }
        res.push({ name, cat, lo, hi, parts, verts });
      } catch (e) { log.push(name + ': ' + e.message); }
    };
    const first = (type, species) => list.find(o => o.type === type && (!species || o.species === species || o.ore === species));
    // trees: their nearest level (0), whose meshes are kept unseen (drawn in batches in the game)
    for (const [sp, n] of [['oak', 'Oak'], ['blossom', 'Blossom tree'], ['pine', 'Pine'], ['palm', 'Palm']]) {
      const t = treeIds[sp], o = t && list.find(q => q.id === t.id); if (!o || !o.mesh) { log.push('no tree ' + sp); continue; }
      const L = o.mesh.userData.levels, lv0 = L && L[0];
      pack(n, 'Trees', o.mesh, q => q === lv0 || (lv0 && q.parent === lv0) || q.userData.batched);
    }
    const rng = E.mulberry32(5);
    for (const [sp, n] of [['berry', 'Berry bush'], ['blueberry', 'Blueberry bush']]) { const o = first('bush', sp); try { pack(n, 'Plants', E.UI.world2.bush(rng, o).g); } catch (e) { log.push(n + ' ' + e.message); } }
    for (const [sp, n, s] of [['granite', 'Granite boulder', 1.4], ['mossy', 'Mossy rock', 1.2], ['pebble', 'Pebbles', 1]]) { try { pack(n, 'Rocks', E.UI.world2.rock(rng, s, sp)); } catch (e) { log.push(n + ' ' + e.message); } }
    for (const [ore, n] of [['copper', 'Copper ore'], ['iron', 'Iron ore']]) { try { pack(n, 'Rocks', E.UI.world2.ore(rng, 1, ore)); } catch (e) { log.push(n + ' ' + e.message); } }
    for (const [k, n] of [['mushroom', 'Mushrooms'], ['hive', 'Bee hive'], ['nest', 'Bird nest'], ['mint', 'Mint'], ['garlic', 'Garlic'], ['taro', 'Taro'], ['glowcap', 'Glowcaps'], ['shells', 'Shells'], ['ruin', 'Ruin'], ['standing', 'Standing stone'], ['bigleaf', 'Big-leaf plant'], ['crystal', 'Crystal'], ['flax', 'Flax'], ['herb', 'Herbs'], ['fruit', 'Fruit bush']]) {
      const o = first(k) || { id: 77, type: k, x: 0, z: 0, s: 1 };
      try { const t = E.UI.things[k].make(rng, o); pack(n, k === 'ruin' || k === 'standing' ? 'Structures' : 'Plants', t.g); } catch (e) { log.push(n + ' ' + e.message); }
    }
    const W2 = E.UI.world2;
    for (const [k, n, args] of [['pot', 'Cooking pot', []], ['lantern', 'Stone lantern', [true]], ['raft', 'Raft', []]]) {
      try { let g = W2[k](...args); if (g && g.g) g = g.g; pack(n, 'Structures', g); } catch (e) { log.push(n + ' ' + e.message); }
    }
    // (these draw into a group they're given)
    for (const [k, n, extra] of [['fireBase', 'Campfire', ['fire']], ['carvingStone', 'Carving stone', []], ['board', 'Driftwood board', []], ['pennant', 'Pennant', [0xc9533a]]]) {
      try { const g = new T.Group(); W2[k](g, ...extra); pack(n, 'Structures', g); } catch (e) { log.push(n + ' ' + e.message); }
    }
    for (const key of ['crate_small', 'barrel', 'driftwood']) { try { const g = W2.washup({ id: 3, key, x: 0, z: 0 }, new T.MeshBasicMaterial({ color: 0x5a4a3a })); if (g) pack('Washed-up ' + key.replace('_small', '').replace('_', ' '), 'Structures', g); } catch (e) { log.push(key + ' ' + e.message); } }
    const looks = [undefined, { skin: 0x6fb0c8, eyes: 0x6a4a2a, cloak: 0x4f6f9a }, { skin: 0xd9a84a, eyes: 0x3a6a3a, cloak: 0x7a4f8a }];
    looks.forEach((L, i) => { try { const av = E.makeCastaway(L); pack(['Your frog', 'A blue frog', 'A golden frog'][i], 'Frogs', av.root); E.scene.remove(av.root); } catch (e) { log.push('frog ' + e.message); } });
    const names = { stilled: 'The Stilled', crawler: 'The Crawler', hung: 'The Hung', frozen: 'The Frozen', leaning: 'The Leaning', dummy: 'Practice dummy', boss_tidewife: 'The Tidewife', boss_keeper: 'The Keeper of Steps', boss_mother: 'The Mother', boss_ram: 'The Ram' };
    for (const [k, n] of Object.entries(names)) { try { const m = E.MOB_KINDS[k].make(1); pack(n, k.startsWith('boss') ? 'Bosses' : 'Creatures', m); if (m.parent) m.parent.remove(m); } catch (e) { log.push(n + ' ' + e.message); } }
    return { res, log, textures };
  }, treeIds);
  if (out.log.length) console.warn('not exported:', out.log.join(' | '));
  const raw = JSON.stringify({ models: out.res, textures: out.textures });
  const gz = zlib.gzipSync(raw, { level: 9 });
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, gz);
  console.log(`wrote ${path.relative(ROOT, OUT)}: ${out.res.length} models, ${Math.round(gz.length / 1024)} KB`, errs.length ? '\npage errors: ' + errs.join(' | ') : '');
  await browser.close(); await server.stop();
})().catch(e => { console.error(e); process.exit(1); });
