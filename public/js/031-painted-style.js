  // ================= The painted style (flag painted) =================
  // The look tried out in the model gallery (/gallery), on the island itself. Every toon material
  // (nearly everything: 030's soft(), the terrain, the grass field...) gets, through three.js's own
  // toon shader so nothing has to opt in:
  //  - light and shade as soft brushed edges instead of three flat steps: the edge wanders with a
  //    brush noise in world space, the shade a cool blue-violet, the light warm;
  //  - a little paint grain over every colour (a material with the define PAINT_PLAIN goes without
  //    the grain and the wandering edge: the grass blades, 092, too thin for either to show and
  //    drawn many deep, so the noise was most of what a meadow cost);
  //  - a faint rim of sunlight round the silhouettes, stronger in the golden hours.
  // The ink pass (020) then draws no ink lines at all, like the gallery (and so the normal pass is
  // skipped, 390), until dread above 0.3 brings them creeping back; smooths the picture into
  // brushstrokes (a Kuwahara filter), adds sun rays through gaps in what's in front of
  // the sun, and grades the colour. Low quality keeps the painted shading but skips that filter.
  // Off (flag, or the Settings box), everything is exactly as before: the shader's switch is a uniform.
  const PAINT = {
    // plain objects, not THREE vectors: the toon shader's uniforms are copied for every material
    // (UniformsUtils.clone), and only a plain object is shared by reference, so setting it here
    // reaches them all with no recompile.
    on: { x: 0, y: 0, z: 0, w: 0 },          // x on, y golden hour (0-1), z rim strength
    shade: { x: .4, y: .46, z: .66 },         // the shade's tint
    lit: { x: 1.03, y: .99, z: .92 },         // the light's
    DAY: { shade: [.4, .46, .66], lit: [1.03, .99, .92], rim: .18 },
    GOLD: { shade: [.42, .4, .68], lit: [1.04, .95, .84], rim: .5 },
  };
  (() => {
    const T = THREE.ShaderLib.toon;
    Object.assign(T.uniforms, { pOn: { value: PAINT.on }, pShade: { value: PAINT.shade }, pLit: { value: PAINT.lit } });
    T.vertexShader = T.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPW;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { vec4 pq = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            pq = instanceMatrix * pq;
          #endif
          vPW = (modelMatrix * pq).xyz; }`);
    T.fragmentShader = T.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        #ifndef PAINT_PLAIN
        if (pOn.x > .5) {   // (the painted style, 031: paint grain, and the brush noise the light's edge follows)
          // (three noises, the middle one used twice: the edge's wobble and the fine grain don't need one each)
          float pFine = pN(vPW * 5.3) - .5;
          pBrush = (pN(vPW * 1.6) - .5) * .5 + pFine * .22;
          diffuseColor.rgb *= 1.0 + (pN(vPW * 3.5 + 7.0) - .5) * .14 - pFine * .05;
        }
        #endif`)
      .replace('vec3 outgoingLight =', `if (pOn.x > .5 && pOn.z > .001) {   // (the painted style: a rim of light round the silhouette)
          float pr = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
          reflectedLight.directDiffuse += vec3(1.0, .8, .55) * pr * pOn.z * (.5 + .5 * diffuseColor.rgb);
        }
        vec3 outgoingLight =`);
    THREE.ShaderChunk.gradientmap_pars_fragment = `
      #ifdef USE_GRADIENTMAP
        uniform sampler2D gradientMap;
      #endif
      varying vec3 vPW;
      uniform vec4 pOn; uniform vec3 pShade, pLit;
      float pBrush = 0.0;
      // (value noise: the eight corners of the cell hashed four at a time, two sines instead of eight)
      float pN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        float n = mod(dot(i, vec3(1.0, 57.0, 113.0)), 4096.0);   // (kept small: a sine of a huge number is rough on phones)
        vec4 a = fract(sin(vec4(n, n + 1.0, n + 57.0, n + 58.0)) * 43758.5453), b = fract(sin(vec4(n + 113.0, n + 114.0, n + 170.0, n + 171.0)) * 43758.5453);
        vec4 ab = mix(a, b, f.z); vec2 r = mix(ab.xz, ab.yw, f.x);
        return mix(r.x, r.y, f.y); }
      vec3 getGradientIrradiance(vec3 normal, vec3 lightDirection) {
        float dotNL = dot(normal, lightDirection);
        if (pOn.x > .5) {   // painted: a soft brushed edge, cool shade, warm light, a warm highlight
          float lit = smoothstep(-.16, .16, dotNL + pBrush);
          float hi = smoothstep(.55, .78, dotNL + pBrush * .6) * (.1 + pOn.y * .12);
          return mix(pShade, pLit, lit) + vec3(hi, hi * .85, hi * .55);
        }
        vec2 coord = vec2(dotNL * 0.5 + 0.5, 0.0);
        #ifdef USE_GRADIENTMAP
          return texture2D(gradientMap, coord).rgb;
        #else
          return (coord.x < 0.7) ? vec3(0.7) : vec3(1.0);
        #endif
      }`;
  })();
  const paintOn = () => WG.feature('painted') && prefs.painted !== false;
  // How much of the painted post filter Auto has turned down on a computer that can't keep up
  // (310-resize.js): 1 no sun rays, 2 no brushstrokes either (the painted light and shade stay).
  // Both run over every pixel of the screen, so they're the first to go, before shadows or resolution.
  let fxCut = 0;
  const _sunUv = new THREE.Vector3();
  UI.onFrame(() => {
    const on = paintOn(), U = inkMat.uniforms;
    PAINT.on.x = on ? 1 : 0;
    U.paint.value = !on ? 0 : lowGfx || fxCut >= 2 ? 1 : 2;   // (Low: no lines, but no brushstroke filter either)
    if (!on) return;
    // the golden hours: round sunrise (t .25) and sunset (.75)
    const g = clamp(1 - Math.min(Math.abs(t - .28), Math.abs(t - .72)) / .07, 0, 1) * clamp(sunDir.y * 6 + .4, 0, 1);
    const A = PAINT.DAY, B = PAINT.GOLD, mix = THREE.MathUtils.lerp;
    PAINT.on.y = g;
    PAINT.on.z = mix(A.rim, B.rim, g) * clamp(sunDir.y * 5 + .3, 0, 1);
    PAINT.shade.x = mix(A.shade[0], B.shade[0], g); PAINT.shade.y = mix(A.shade[1], B.shade[1], g); PAINT.shade.z = mix(A.shade[2], B.shade[2], g);
    PAINT.lit.x = mix(A.lit[0], B.lit[0], g); PAINT.lit.y = mix(A.lit[1], B.lit[1], g); PAINT.lit.z = mix(A.lit[2], B.lit[2], g);
    // the post filter: brush size in screen pixels, and the sun on screen for its rays
    U.kStep.value = Math.max(1, renderer.getPixelRatio());
    _sunUv.copy(sunDir).multiplyScalar(1000).add(camera.position).project(camera);
    const vis = _sunUv.z < 1 && sunDir.y > -.05 ? clamp(1.4 - Math.max(Math.abs(_sunUv.x), Math.abs(_sunUv.y)) * .55, 0, 1) * clamp(sunDir.y * 5 + .4, 0, 1) : 0;
    U.sunUv.value.set(_sunUv.x * .5 + .5, _sunUv.y * .5 + .5);
    U.sunVis.value = (Cut.on && Cut.under > .5) ? 0 : vis;
    U.rays.value = fxCut >= 1 ? 0 : .12 + g * .2;   // (gentle: strong rays washed the morning sky out white)
    U.rayCol.value.copy(sun.color).lerp(_rayWarm, .5);
  });
  const _rayWarm = new THREE.Color(0xFFD9A0);
  UI.painted = { on: () => PAINT.on.x === 1, post: () => inkMat.uniforms.paint.value === 2 };   // (for the tests)
