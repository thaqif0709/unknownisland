  // ================= Terrain (streamed in chunks) =================
  // The island is big, so only the area around you is built: square chunks of
  // terrain (1-unit grid) load as you approach and unload behind you.
  const CH = 32, VIEW = 4, PROP_VIEW = 3, DECOR_VIEW = 2;
  const C = h => new THREE.Color(h);
  // (the sand's colours are what it is in shade: the sun and the sky together light it half as bright
  // again, and a paler sand came out white at midday)
  const cReefSand = C(0xC9C2A2), cAbyss = C(0x2A3F52);
  const cSand = C(0xB09C76), cSandB = C(0xBFAE8B), cWet = C(0x8F7C5B), cDeep = C(0x7E9EAE), cGrassA = C(0xA3B27E), cGrassB = C(0x7F9A64),
    cForest = C(0x6F8A5A), cHigh = C(0x9AA283), cRock = C(0xA9A193), cMoss = C(0x7C9A6B), cSnow = C(0xF1F4F6);
  // (flag grass3: the ground under the field of blades, 092, is the blades' own deep greens, so where
  // the field thins out far off the land carries on the same colour: matched to the blades as they
  // look in the sun, measured off the screen, as the blades' colours are scaled down for the light)
  const cGrassA3 = C(0x468B2E), cGrassB3 = C(0x2D6B28), cForest3 = C(0x3A6B26);
  const tmp = new THREE.Color();
  function smoothT(a, b, x) { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }
  function colorAt(x, z, h) {
    if (h < .05) {
      tmp.copy(cWet).lerp(cDeep, clamp(-h / 2.5, 0, 1));
      if (h < -1.5 && WG.feature('seafloor')) {   // the sea floor: pale coral sand on the reef banks, darker and bluer the deeper it lies
        tmp.lerp(cReefSand, WG.seaShape(x, z).reef * .7 * (1 - smoothT(5, 7, -h)));
        tmp.lerp(cAbyss, smoothT(6.5, 13, -h) * .85);
      }
      return tmp;
    }
    const g3 = WG.feature('grass3'), gA = g3 ? cGrassA3 : cGrassA;
    if (h < .95) {
      // the beach: paler and darker drifts of dry sand, and a damp band along the waterline
      tmp.copy(cSand).lerp(cSandB, smoothT(.3, .7, fbm(x * .09 + 31, z * .09 + 7)));
      tmp.lerp(cWet, 1 - smoothT(.08, .42, h + (fbm(x * .35, z * .35 + 3) - .5) * .12));
      return tmp.lerp(gA, smoothT(.75, .95, h));
    }
    tmp.copy(gA).lerp(g3 ? cGrassB3 : cGrassB, fbm(x * .12 + 5, z * .12));
    tmp.lerp(g3 ? cForest3 : cForest, smoothT(.46, .56, WG.forestMask(x, z)) * .7);
    tmp.lerp(cHigh, smoothT(8, 11, h));
    tmp.lerp(cRock, smoothT(14, 18, h) * .9);
    const sp = WG.nearestSpring(x, z); if (Math.hypot(x - sp.x, z - sp.z) < 6) tmp.lerp(cMoss, .4);
    // snow on the Teeth (C6, flag region-teeth), above RULES.TEETH.SNOW_LINE
    const SL = RULES.TEETH.SNOW_LINE;
    if (h > SL - 30 && WG.feature('region-teeth') && WG.regionAt(x, z) === 'teeth') tmp.lerp(cSnow, smoothT(SL - 30, SL + 10, h) * .92);
    return tmp;
  }
  // Ground height on the drawn triangles (same split as PlaneGeometry), so feet
  // and props sit exactly on what you see.
  function groundAt(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const ha = heightAt(ix, iz), hb = heightAt(ix, iz + 1), hc = heightAt(ix + 1, iz + 1), hd = heightAt(ix + 1, iz);
    return fx + fz <= 1 ? ha + (hd - ha) * fx + (hb - ha) * fz : hc + (hb - hc) * (1 - fx) + (hd - hc) * (1 - fz);
  }
  const terrainMat = soft(0xffffff, { vertexColors: true });
  // Rock on the cliffs (flag cliffrock): wherever the ground is steep, the colour it would have
  // (grass, sand) gives way to stone, worked out per pixel from where it is and which way it faces:
  // layers of rock (strata, gently wavy, each its own shade in the toon's few steps), a dark seam
  // at the foot of each layer, and cracks that run up through some layers and stop at others.
  // Gentle slopes keep their colour, so the grass lip stays on top of a cliff.
  const CLIFF = { STEEP: [.8, .56], LAYER: .6, CRACKS: .2 };   // steep: from this slope (the normal's y) to fully rock; layers about 1.7 m; cracks every ~5 m
  const cliffU = { cliffOn: { value: 1 } };
  terrainMat.onBeforeCompile = sh => {
    sh.uniforms.cliffOn = cliffU.cliffOn;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNrm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNrm = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWPos; varying vec3 vWNrm; uniform float cliffOn;
      float cH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float cN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(cH(i), cH(i + vec2(1., 0.)), f.x), mix(cH(i + vec2(0., 1.)), cH(i + vec2(1., 1.)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float steep = cliffOn * smoothstep(${CLIFF.STEEP[0].toFixed(2)}, ${CLIFF.STEEP[1].toFixed(2)}, normalize(vWNrm).y);
      if (steep > .001) {
        vec2 hd = normalize(vec2(-vWNrm.z, vWNrm.x) + 1e-4);   // along the face
        float u = dot(vWPos.xz, hd), wob = cN(vec2(u * .12, vWPos.y * .08)) * 1.4;
        float ly = vWPos.y * ${CLIFF.LAYER.toFixed(2)} + wob, layer = floor(ly), band = fract(ly);
        float tone = floor(cN(vec2(u * .07, layer * 3.7)) * 3.) / 2.;   // each layer its own shade (three steps)
        vec3 rock = mix(vec3(.70, .65, .56), vec3(.55, .52, .46), tone);
        rock = mix(rock, vec3(.60, .63, .52), step(.82, cH(vec2(layer, 7.))) * .6);   // a mossy layer now and then
        rock *= 1. - .32 * (1. - smoothstep(.0, .09, band));   // the seam at each layer's foot
        float cu = u * ${CLIFF.CRACKS.toFixed(2)} + cN(vec2(vWPos.y * .3, u * .05)) * .9;
        float crack = (1. - smoothstep(.012, .03, .5 - abs(fract(cu) - .5))) * step(.45, cH(vec2(floor(cu + .5), layer)));   // (a thin line where cu crosses a whole number)
        rock = mix(rock, vec3(.30, .26, .24), crack * .75);
        diffuseColor.rgb = mix(diffuseColor.rgb, rock, steep);
      }`);
  };
  UI.onFrame(() => { cliffU.cliffOn.value = WG.feature('cliffrock') ? 1 : 0; });
  let caveList = [];   // the caves (W9, 135-caves.js): the ground is cut away where a cave's mouth comes up through it
  function buildTerrain(cx, cz) {
    const x0 = cx * CH, z0 = cz * CH, N = CH + 1;
    // heights with a one-cell border so normals match across chunk edges
    const H = new Float32Array((N + 2) * (N + 2));
    let any = false;
    for (let j = 0; j < N + 2; j++) for (let i = 0; i < N + 2; i++) {
      const h = heightAt(x0 + i - 1, z0 + j - 1); H[j * (N + 2) + i] = h; if (h > -4) any = true;
    }
    if (!any) return null;   // open sea: nothing to draw under the water
    const geo = new THREE.PlaneGeometry(CH, CH, CH, CH);
    geo.rotateX(-Math.PI / 2); geo.translate(x0 + CH / 2, 0, z0 + CH / 2);
    const pos = geo.attributes.position, nrm = geo.attributes.normal, cols = new Float32Array(pos.count * 3);
    for (let v = 0; v < pos.count; v++) {
      const i = Math.round(pos.getX(v) - x0) + 1, j = Math.round(pos.getZ(v) - z0) + 1, h = H[j * (N + 2) + i];
      pos.setY(v, h);
      const dx = H[j * (N + 2) + i + 1] - H[j * (N + 2) + i - 1], dz = H[(j + 1) * (N + 2) + i] - H[(j - 1) * (N + 2) + i];
      const l = Math.hypot(dx, 2, dz); nrm.setXYZ(v, -dx / l, 2 / l, -dz / l);
      const c = colorAt(pos.getX(v), pos.getZ(v), h); cols[v * 3] = c.r; cols[v * 3 + 1] = c.g; cols[v * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    // a cave mouth: leave out the triangles where the tunnel comes up through the ground
    if (caveList.some(c => !c.deep && c.bbox[0] < x0 + CH && c.bbox[2] > x0 && c.bbox[1] < z0 + CH && c.bbox[3] > z0)) {
      const idx = geo.index.array, keep = [];
      for (let k = 0; k < idx.length; k += 3) {
        const a = idx[k], b = idx[k + 1], c = idx[k + 2];
        const x = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, z = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3, y = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
        if (!Caves.groundCut(caveList, x, z, y)) keep.push(a, b, c);
      }
      geo.setIndex(keep);
    }
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, terrainMat); m.receiveShadow = true; m.userData.noCull = true;   // (the ground stays, fogged, against the sky: 389-fog-cull.js)
    return m;
  }

  // The sea is a big plane that follows the camera; its swell is the vertex shader's (390), in world space.
  const SEA_W = 560, SEA_SEG = 112;
  const seaGeo = new THREE.PlaneGeometry(SEA_W, SEA_W, SEA_SEG, SEA_SEG); seaGeo.rotateX(-Math.PI / 2);
  const seaMat = soft(0x6F8FA3, { transparent: true, opacity: .92 });
  const seaInkMat = new THREE.MeshBasicMaterial({ color: 0xFF0000 });
  const sea = new THREE.Mesh(seaGeo, seaMat);
  sea.receiveShadow = true; sea.frustumCulled = false;
  scene.add(sea);

  // Springs: a pool ringed with stones in each basin.
  const pondMat = soft(0x8FB3BF), pondRock = soft(0xB3AC9F);
  const springMeshes = [];   // (with world2 they're swapped for the remade springs: 116-world-looks.js)
  for (const sp of WG.SPRINGS) {
    const pond = new THREE.Mesh(new THREE.CircleGeometry(2.25, 40), pondMat);
    pond.rotation.x = -Math.PI / 2; pond.position.set(sp.x, 1.72, sp.z); pond.receiveShadow = true;
    scene.add(pond); springMeshes.push(pond);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + .2, r = 2.45;
      const m = ball(.35 + (i % 3) * .1, pondRock, 12, 10); m.scale.y = .7;
      const x = sp.x + Math.cos(a) * r, z = sp.z + Math.sin(a) * r;
      m.position.set(x, heightAt(x, z) + .1, z); m.castShadow = true;
      scene.add(m); springMeshes.push(m);
    }
  }

