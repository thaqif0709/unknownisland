// The village's models outside the game: node scripts/village-models.js [out.html] writes a page that
// draws them with the game's own model code (the materials from 030, the boss kit, and PROJ_MODELS
// from 399-settlement.js, cut out as they are), on a little stage you can orbit. Open it in a browser
// (it loads three.js r128 from a CDN).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), R = path.join(ROOT, 'public', 'js') + '/';
const src = f => fs.readFileSync(R + f, 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('marker missing: ' + a); return s.slice(i, j); };
const mats = between(src('030-materials-and-lights.js'), '  const gradMap', '  const shadows');
const kit = src('mobs/boss-kit.js');
const models = between(src('399-settlement.js'), '  // ---- project models', '  // ---- end project models ----');
const ITEMS = require(path.join(ROOT, 'server', 'shared', 'world-gen')).ITEMS;
const PROJ = require(path.join(ROOT, 'server', 'content', 'projects'));
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Village Models</title>
<style>
:root{--bg:#F1E6CC;--card:#FBF4E3;--ink:#2B211F;--muted:#6B5E55;--line:rgba(43,33,31,.18);--accent:#C4574F}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#1F1D2B;--card:#2A2838;--ink:#F2EAD8;--muted:#B7B3D6;--line:rgba(242,234,216,.16);--accent:#E08078}}
:root[data-theme="dark"]{--bg:#1F1D2B;--card:#2A2838;--ink:#F2EAD8;--muted:#B7B3D6;--line:rgba(242,234,216,.16);--accent:#E08078}
*{box-sizing:border-box}html,body{margin:0;height:100%;background:var(--bg);color:var(--ink);font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
.wrap{display:grid;grid-template-columns:280px 1fr;height:100%}
aside{padding:18px 16px;border-right:1px solid var(--line);overflow:auto;background:var(--card)}
h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;margin:16px 0 6px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.pick{display:flex;flex-direction:column;gap:6px}
button{font:inherit;text-align:left;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:transparent;color:var(--ink);cursor:pointer}
button[aria-pressed="true"]{background:var(--accent);color:#fff;border-color:var(--accent)}
.muted{color:var(--muted);font-size:13px}table{border-collapse:collapse;width:100%;margin-top:6px}td{padding:3px 0;border-bottom:1px solid var(--line)}td:last-child{text-align:right}
#stage{position:relative;min-height:320px}canvas{display:block;width:100%;height:100%}
.hint{position:absolute;left:12px;bottom:10px;font-size:12px;color:#2B211F;background:rgba(251,244,227,.85);padding:3px 8px;border-radius:8px}
@media (max-width:760px){.wrap{grid-template-columns:1fr;grid-template-rows:auto 60vh}aside{border-right:0;border-bottom:1px solid var(--line)}}
</style></head><body><div class="wrap">
<aside><h1>Village Models</h1><p class="muted">The village projects, drawn by the game's own model code (399-settlement.js), outside the game. Drag to turn, scroll or pinch to zoom.</p>
<h2>Model</h2><div class="pick" id="pick"></div>
<h2>About it</h2><div id="about"></div>
<p class="muted">Without the game's ink outlines and lighting, so a touch flatter than in play.</p></aside>
<div id="stage"><span class="hint">Drag to orbit · scroll to zoom</span></div></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js"></script>
<script>
(() => {
  // what the game's code expects to find around it
  const scene = new THREE.Scene(), noInk = new Set(), frames = [];
  const UI = { onFrame: fn => frames.push(fn) };
${mats}
${kit}
  const vClothM = softShared(0xB9A784), vDriftM = softShared(0x77695C);
${models}
  // ---- the stage ----
  const ITEMS = ${JSON.stringify(ITEMS)}, PROJ = ${JSON.stringify(PROJ)};
  const stage = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.shadowMap.enabled = true;
  stage.prepend(renderer.domElement);
  scene.background = new THREE.Color(0xBFD8E6);
  scene.add(new THREE.HemisphereLight(0xFFFFFF, 0xB8A27E, .55));
  const sun = new THREE.DirectionalLight(0xFFF1D6, .75); sun.position.set(14, 22, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 }); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 400);
  const controls = new THREE.OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * .49;
  window.__view = { camera, controls };   // (for screenshots from a script)
  // the shore for the dock: sand rising out of the water on one side (the sea is "north", -z)
  const shoreY = (x, z) => z > 0 ? Math.min(1.2, .25 + z * .09) : -1.6;
  const flatY = () => 0;
  let world = null;
  const signTex = (p, built) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d');
    g.fillStyle = '#C9A77A'; g.fillRect(0, 0, 512, 320); g.strokeStyle = '#5A4632'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 310);
    g.fillStyle = '#2B211F'; g.textAlign = 'center'; g.font = 'bold 44px system-ui, sans-serif'; g.fillText(p.name, 256, 62);
    g.font = '600 36px system-ui, sans-serif';
    if (built) { g.fillText('Built by', 256, 124); g.font = '600 30px system-ui, sans-serif'; g.fillText('you and your friends', 256, 172); }
    else { let y = 124; for (const [k, n] of Object.entries(p.cost)) { g.fillText(ITEMS[k] + '  0 / ' + n, 256, y); y += 52; } }
    const t = new THREE.CanvasTexture(c); return t;
  };
  function show(id, built) {
    if (world) scene.remove(world);
    world = new THREE.Group(); scene.add(world);
    const dock = id === 'dock', y = dock ? shoreY : flatY;
    // ground (and water for the dock)
    const groundGeo = new THREE.PlaneGeometry(40, 40, 80, 80); groundGeo.rotateX(-Math.PI / 2);
    const gp = groundGeo.attributes.position; for (let i = 0; i < gp.count; i++) gp.setY(i, y(gp.getX(i), gp.getZ(i)));
    groundGeo.computeVertexNormals();
    const ground = new THREE.Mesh(groundGeo, softShared(dock ? 0xE8D7A6 : 0xA9BD84)); ground.receiveShadow = true; world.add(ground);
    if (dock) { const w = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshLambertMaterial({ color: 0x79A6C0, transparent: true, opacity: .82 })); w.rotation.x = -Math.PI / 2; w.position.set(0, 0, -10); world.add(w); }
    const p = PROJ.find(x => x.id === id) || { name: 'The storehouse', cost: {} };
    const K = { g: world, y, block() {}, fire: dock ? { x: 0, z: 20 } : { x: -9.5, z: 0 }, sea: Math.PI,
      sign(pp, x, z, face) {
        const gy = y(x, z), sx = Math.cos(face) * .82, sz = -Math.sin(face) * .82, nx = Math.sin(face), nz = Math.cos(face);   // (as the game's sign in 399)
        for (const s of [-1, 1]) BK.taperTube(world, [BK.V(x + sx * s, gy, z + sz * s), BK.V(x + sx * s, gy + 1.72, z + sz * s)], .055, .045, BK.M.wood2);
        BK.add(world, new THREE.BoxGeometry(1.62, 1.04, .06), BK.M.wood2, [x, gy + 1.15, z]).rotation.y = face;
        for (const side of [1, -1]) {
          const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .94), new THREE.MeshBasicMaterial({ map: signTex(p, built) }));
          board.position.set(x + nx * .032 * side, gy + 1.15, z + nz * .032 * side); board.rotation.y = face + (side < 0 ? Math.PI : 0); world.add(board);
        }
      } };
    if (id === 'store') PROJ_MODELS.store(K, { x: 0, z: 0 });
    else PROJ_MODELS[id](K, { x: 0, z: dock ? 0 : 0 }, built, { id });
    world.traverse(o => { if (o.isMesh && o !== ground) { o.castShadow = true; o.receiveShadow = true; } });
    const focus = dock ? new THREE.Vector3(0, .6, -2) : (id === 'store' ? new THREE.Vector3(1.3, 1.1, 0) : new THREE.Vector3(0, 1, 0));
    controls.target.copy(focus);
    camera.position.copy(focus).add(dock ? new THREE.Vector3(10, 7, 11) : id === 'store' ? new THREE.Vector3(-4.8, 3.2, 5.2) : new THREE.Vector3(6, 4.5, 6.5));
    controls.update();
    const cost = Object.entries(p.cost || {});
    document.getElementById('about').innerHTML = '<b>' + p.name + '</b>' + (built ? ' (built)' : id === 'store' ? '' : ' (the site)') + '<p class="muted">' + (p.desc || 'A little storage hut by the fire for the whole village, its chest out in front. Anyone can put things in and take them out.') + '</p>'
      + (cost.length ? '<table>' + cost.map(([k, n]) => '<tr><td>' + ITEMS[k] + '</td><td>' + n + '</td></tr>').join('') + '</table>' : '');
  }
  const choices = [['dock', false, 'Fishing Dock: the site'], ['dock', true, 'Fishing Dock: built'], ['cookhouse', false, 'Cooking Shelter: the site'], ['cookhouse', true, 'Cooking Shelter: built'], ['store', false, 'The storehouse']];
  const pick = document.getElementById('pick');
  choices.forEach(([id, built, label], i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', i === 1 ? 'true' : 'false');
    b.onclick = () => { pick.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); show(id, built); };
    pick.appendChild(b);
  });
  const resize = () => { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(stage); resize();
  show('dock', true);
  let last = performance.now();
  (function loop(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; frames.forEach(f => f(dt)); controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop); })(last);
})();
</script></body></html>`;
const out = process.argv[2] || 'village-models.html';
fs.writeFileSync(out, html);
console.log('wrote', out, html.length, 'bytes');
