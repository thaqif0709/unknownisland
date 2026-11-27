  // ================= Ink pass =================
  // Illustration look: the scene is drawn once for colour + depth and once for
  // normals; a full-screen pass then inks every silhouette and crease with a
  // thick dark line and adds a little paper grain.
  const GRASS_ALPHA = .7;   // the field of grass blades (092) writes this alpha: no ink lines on its pixels (each blade would get one)
  const colorRT = new THREE.WebGLRenderTarget(2, 2);
  colorRT.depthTexture = new THREE.DepthTexture(2, 2);
  colorRT.depthTexture.type = THREE.UnsignedIntType;
  const normalRT = new THREE.WebGLRenderTarget(2, 2);
  const normalMat = new THREE.MeshNormalMaterial();
  // Fog map: a small texture around you holding fog density (0-1) from the
  // shared fog rule, so the fog drawn here is the same fog the server uses.
  const FOG_N = 64, FOG_CELL = 4, FOG_SIZE = FOG_N * FOG_CELL;
  const fogData = new Uint8Array(FOG_N * FOG_N * 4);
  const fogTex = new THREE.DataTexture(fogData, FOG_N, FOG_N, THREE.RGBAFormat);
  fogTex.magFilter = fogTex.minFilter = THREE.LinearFilter;
  const fogOrigin = new THREE.Vector2();
  const inkMat = new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: colorRT.texture }, tDepth: { value: colorRT.depthTexture }, tNormal: { value: normalRT.texture },
      res: { value: new THREE.Vector2(1, 1) }, width: { value: 2 }, near: { value: camera.near }, far: { value: camera.far },
      useNormals: { value: 1 },
      ink: { value: new THREE.Color(0x2B211F) },
      fogTex: { value: fogTex }, fogOrigin: { value: fogOrigin }, fogSize: { value: FOG_SIZE },
      invProj: { value: camera.projectionMatrixInverse }, camWorld: { value: camera.matrixWorld }, camPos: { value: camera.position },
      night: { value: 0 }, time: { value: 0 }, dread: { value: 0 }, seeFar: { value: 1 },
      farFog: { value: 0 }, fogFrontU: { value: -2 },   // far view (W3): fog beyond the fog map from height
      inkFade: { value: new THREE.Vector2(60, 120) },
      // the painted style (flag painted, 031): 1 no ink lines; 2 also brushstrokes, sun rays, a colour grade
      paint: { value: 0 }, ao: { value: 0 }, aoK: { value: new THREE.Vector2(.3, .5) }, cloudSh: { value: 0 }, kStep: { value: 1 }, sunUv: { value: new THREE.Vector2(.5, .5) }, sunVis: { value: 0 }, rays: { value: 0 }, rayCol: { value: new THREE.Color(0xFFD9A0) },   // lines fade out between these distances (m): near ones only with the inknear flag (RULES.INK)
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D tColor, tDepth, tNormal, fogTex;
      uniform vec2 res, fogOrigin, inkFade, sunUv, aoK; uniform float width, near, far, useNormals, fogSize, night, time, dread, seeFar, farFog, fogFrontU, paint, kStep, sunVis, rays, ao, cloudSh;
      uniform vec3 ink, camPos, rayCol; uniform mat4 invProj, camWorld;
      varying vec2 vUv;
      float lin(vec2 uv){ float z = texture2D(tDepth, uv).x * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
      vec3 nrm(vec2 uv){ return texture2D(tNormal, uv).rgb * 2. - 1.; }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
      float b2(vec2 a){ a = floor(a); return fract(dot(a, vec2(.5, a.y * .75))); }
      float bayer(vec2 a){ return b2(.5 * a) * .25 + b2(a); }
      float fogField(vec3 wp){
        vec2 f = (wp.xz - fogOrigin) / fogSize;
        if (f.x < 0. || f.y < 0. || f.x > 1. || f.y > 1.) {
          if (farFog < .5) return 1.;   // beyond the map: assume the worst
          // far view: the same rule as the fog map (low ground fills first), from the height of what you see
          return clamp(max(smoothstep(-1.5, -4.5, wp.y), smoothstep(fogFrontU + 2.5, fogFrontU - 1.5, wp.y)), 0., 1.);
        }
        return texture2D(fogTex, f).r;
      }
      void main(){
        // dread: the lines start to tremble
        vec2 jit = vec2(sin(time * 23. + vUv.y * 90.), cos(time * 19. + vUv.x * 70.)) * dread * dread * 1.6 / res;
        vec2 uv = vUv + jit;
        vec4 c4 = texture2D(tColor, uv);
        vec3 col = c4.rgb;
        float raw = texture2D(tDepth, uv).x;
        float d0 = lin(uv);
        bool sky = d0 >= far * .98;
        vec3 wp = camPos;
        if (!sky) { vec4 v = invProj * vec4(uv * 2. - 1., raw * 2. - 1., 1.); v /= v.w; wp = (camWorld * v).xyz; }
        float shade = 0.;   // how much this pixel is darkened: by what stands close round it, and by a cloud passing over
        // ---- contact shading: where things meet (a trunk and the ground, a wall and its floor, a rock
        // in the sand) the corner is a little darker. Three pairs of points either side of the pixel: on
        // a flat surface the two are as much nearer as further, in a corner both are nearer.
        // (not the Stilled, not the grass blades: every blade would shade its neighbour) ----
        if (ao > .01 && !sky && c4.a > .85 && d0 < 60.) {
          float w0 = 1. / d0, occ = 0.;
          for (int i = 0; i < 3; i++) {
            vec2 o = (i == 0 ? vec2(1., .0) : i == 1 ? vec2(.5, .866) * .7 : vec2(-.5, .866) * .45) * aoK / max(d0, 1.2);   // (right up close, your own hands in first person, it looks no wider)
            float d1 = lin(uv + o), d2 = lin(uv - o);
            float g = step(abs(d1 - d0), 1.2) * step(abs(d2 - d0), 1.2);   // (something far in front or far behind is not a corner)
            occ += max(0., (1. / d1 + 1. / d2 - 2. * w0) * d0 * d0) * g;
          }
          shade = clamp(occ * 1.6, 0., 1.) * ao * (1. - smoothstep(35., 60., d0));
        }
        // ---- cloud shadows: soft patches of shade drifting over the land and the sea with the wind ----
        if (cloudSh > .01 && !sky) {
          vec2 cp = wp.xz * .009 + time * vec2(.011, .004);
          float cn = noise(cp) * .62 + noise(cp * 2.7 + 13.) * .38;
          shade = 1. - (1. - shade) * (1. - smoothstep(.5, .7, cn) * cloudSh);
        }
        if (paint > 1.5) {
          // ---- painted: brushstrokes (a Kuwahara filter: each pixel takes the calmest of the four
          // squares round it, so flat patches of colour with crisp edges between them) ----
          // (nine taps, not twenty-five: the eight round the middle are taken between pixels, so each is
          // already the average of the pixels it lies across, and each square is four of them)
          if (!sky) {
            vec2 ks = kStep * 1.5 / res;
            vec3 k00 = texture2D(tColor, uv + vec2(-ks.x, -ks.y)).rgb, k10 = texture2D(tColor, uv + vec2(0., -ks.y)).rgb, k20 = texture2D(tColor, uv + vec2(ks.x, -ks.y)).rgb;
            vec3 k01 = texture2D(tColor, uv + vec2(-ks.x, 0.)).rgb, k21 = texture2D(tColor, uv + vec2(ks.x, 0.)).rgb;
            vec3 k02 = texture2D(tColor, uv + vec2(-ks.x, ks.y)).rgb, k12 = texture2D(tColor, uv + vec2(0., ks.y)).rgb, k22 = texture2D(tColor, uv + vec2(ks.x, ks.y)).rgb;
            vec3 kc = col, kq = kc * kc, m, v; float vv, best;
            m = (k00 + k10 + k01 + kc) * .25; v = abs((k00 * k00 + k10 * k10 + k01 * k01 + kq) * .25 - m * m); best = v.r + v.g + v.b; col = m;
            m = (k20 + k10 + k21 + kc) * .25; v = abs((k20 * k20 + k10 * k10 + k21 * k21 + kq) * .25 - m * m); vv = v.r + v.g + v.b; if (vv < best) { best = vv; col = m; }
            m = (k02 + k12 + k01 + kc) * .25; v = abs((k02 * k02 + k12 * k12 + k01 * k01 + kq) * .25 - m * m); vv = v.r + v.g + v.b; if (vv < best) { best = vv; col = m; }
            m = (k22 + k12 + k21 + kc) * .25; v = abs((k22 * k22 + k12 * k12 + k21 * k21 + kq) * .25 - m * m); vv = v.r + v.g + v.b; if (vv < best) { col = m; }
          }
          // ---- sun rays: open sky between here and the sun, carried along the line ----
          if (sunVis > .01 && rays > .01) {
            // (twelve steps towards the sun, each pixel starting a little further along than its neighbour, so the steps don't show as bands)
            vec2 dl = (sunUv - uv) / 12., su = uv + dl * (hash(gl_FragCoord.xy) - .5); float acc = 0., w = 1.;
            for (int k = 0; k < 12; k++) { su += dl; acc += step(far * .98, lin(su)) * w; w *= .88; }
            col += rayCol * acc / 12. * rays * sunVis * .8;
            col += rayCol * smoothstep(.55, .0, length((uv - sunUv) * vec2(res.x / res.y, 1.))) * .14 * rays * sunVis;
          }
          // ---- the grade: a little richer, cool in the shadows, warm in the lights ----
          float gl = dot(col, vec3(.299, .587, .114));
          col = mix(vec3(gl), col, 1.1);
          col = mix(col, col * vec3(.92, .98, 1.08), (1. - smoothstep(.2, .55, gl)) * .45);
          col = mix(col, col * vec3(1.05, 1.02, .94), smoothstep(.6, .95, gl) * .4);
        }
        col *= mix(vec3(1.), vec3(.6, .64, .78), shade);   // (shade is cool, as the painted shadows are)
        // ---- fog: density along the view, from where you stand and where you look ----
        float fCam = fogField(camPos);
        float fog = fCam * .85;
        if (!sky) {
          float fPix = fogField(wp);
          fog = max(max(fPix * smoothstep(1.5, 18., d0), fCam * smoothstep(2., 16., d0)), fPix * .35);
        }
        if (sky) {   // the fog lies on the ground: thick towards the horizon, thinning as you look up, so the stars show overhead (052)
          vec4 sv = invProj * vec4(uv * 2. - 1., 1., 1.); sv /= sv.w;
          float up = normalize((camWorld * vec4(sv.xyz, 0.)).xyz).y;
          fog *= mix(1., .25, smoothstep(.1, .55, up));
        }
        fog = clamp(fog * (.85 + noise(gl_FragCoord.xy * .015 + time * .06) * .3) * seeFar, 0., 1.);
        float bay = bayer(floor(gl_FragCoord.xy / 2.));
        // ---- ink lines (they blow out wider as dread rises) ----
        float e = 0.;
        // (painted: no ink lines, like the gallery; only as dread rises do they creep back in)
        if (!sky && abs(c4.a - ${GRASS_ALPHA.toFixed(2)}) > .05 && (paint < .5 || dread > .3)) {   // (not on the grass blades: 092)
          vec3 n0 = nrm(uv);
          vec2 o = width * (1. + dread * 1.3) / res;
          for (int i = 0; i < 4; i++) {
            vec2 dir = i == 0 ? vec2(1., 0.) : i == 1 ? vec2(-1., 0.) : i == 2 ? vec2(0., 1.) : vec2(0., -1.);
            vec2 suv = uv + dir * o;
            float d = lin(suv);
            e = max(e, smoothstep(.03, .06, (d - d0) / d0));
            if (useNormals > .5) e = max(e, smoothstep(.45, .7, 1. - dot(n0, nrm(suv))));
          }
          e *= 1. - smoothstep(inkFade.x, inkFade.y, d0);   // far off, no lines
          if (paint > .5) e *= smoothstep(.3, .8, dread);
          e *= mix(1., step(fog * .95, bay), fog);   // in fog, the linework dissolves into dots
        }
        col = mix(col, ink, e * .92);
        // ---- fog is drawn as stipple and cross-hatching that swallows the design ----
        vec3 fogTint = mix(vec3(.66, .63, .58), vec3(.07, .08, .12), night);   // (dark blue at night, not grey)
        col = mix(col, fogTint, fog * .62);   // the fog itself: a soft haze
        float dk = smoothstep(.55, .9, dread);   // dots and hatching only come in at high dread
        vec2 fp = gl_FragCoord.xy;
        float stip = bay < fog * .85 ? 1. : 0.;
        float h1 = step(.8, fract((fp.x + fp.y) / 6.)) * smoothstep(.45, .6, fog);
        float h2 = step(.8, fract((fp.x - fp.y) / 6.)) * smoothstep(.7, .85, fog);
        float mark = max(stip * .75, max(h1, h2));
        col = mix(col, mix(vec3(.45, .42, .4), ink, .2 + night * .8), mark * .45 * dk);
        // ---- dread: colour drains, stippling spreads, ink creeps in from the edges ----
        float l = dot(col, vec3(.299, .587, .114));
        col = mix(col, vec3(l), dread * .85);
        col = mix(col, ink, (bay < dread * .45 ? 1. : 0.) * step(l, .6) * smoothstep(.6, .85, dread) * .6);
        vec2 q = (vUv - .5) * vec2(res.x / res.y, 1.);
        float edge = length(q) * 1.1 + (noise(vUv * 5. + time * .04) - .5) * .4;
        col = mix(col, ink, smoothstep(.0, .04, edge - (1.3 - dread * .8)));
        // The Stilled: negative space. No outline, no shading, no fog tint, only
        // a little of the fog's stipple nibbling at them so they're half seen.
        if (c4.a < .5) col = mix(c4.rgb, vec3(.55, .52, .48), mark * .35);
        col *= .96 + hash(floor(gl_FragCoord.xy / 2.)) * .06;           // paper grain
        if (paint > 1.5) { vec2 vq = vUv - .5; col *= 1. - dot(vq, vq) * .32; }   // (painted: a soft vignette)
        gl_FragColor = vec4(col, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  // Rebuild the fog map around a point (a few times a second).
  const fogHeights = new Map();
  let fogEnv = {};
  function updateFogMap(cx, cz, tt, lights) {
    const ox = Math.floor(cx / FOG_CELL) * FOG_CELL - FOG_SIZE / 2, oz = Math.floor(cz / FOG_CELL) * FOG_CELL - FOG_SIZE / 2;
    fogOrigin.set(ox, oz);
    if (fogHeights.size > 30000) fogHeights.clear();
    for (let j = 0; j < FOG_N; j++) for (let i = 0; i < FOG_N; i++) {
      const x = ox + (i + .5) * FOG_CELL, z = oz + (j + .5) * FOG_CELL, k = x + ',' + z;
      let h = fogHeights.get(k); if (h === undefined) { h = heightAt(x, z); fogHeights.set(k, h); }
      fogData[(j * FOG_N + i) * 4] = WG.fogAt(x, z, h, tt, lights, fogEnv) * 255;
    }
    fogTex.needsUpdate = true;
  }
  // Only what's near you is inked (flag inknear): lines fade out between RULES.INK.NEAR and FAR m.
  UI.onFrame(() => {
    if (Cut.on && Cut.inkFade) { inkMat.uniforms.inkFade.value.set(Cut.inkFade[0], Cut.inkFade[1]); return; }   // (a cutscene's own: 361 at sea)
    const I = WG.feature('inknear') ? RULES.INK : { NEAR: 60, FAR: 120 }; inkMat.uniforms.inkFade.value.set(I.NEAR, I.FAR);
  });
  const inkScene = new THREE.Scene();
  inkScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), inkMat));
  const inkCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const noInk = new Set();   // things drawn with their own outlines (clouds), hidden from the normal pass
  const inkHighOnly = new Set();   // things in the normal pass only on High quality (small or busy ones: grass, soft soil); below it, their outline still comes from depth

