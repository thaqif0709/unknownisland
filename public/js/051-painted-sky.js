  // ================= The painted sky (flag painted) =================
  // With the painted style on (031), the sky and clouds look like the model gallery's:
  //  - a sky dome graded from a deep blue overhead through the day's sky colour to a pale, warm
  //    horizon, glowing round the sun, with a little brush grain. Its colours come from the
  //    island's own sky each frame (320's skyCol and sunCol), so dawn, dusk, night, storms and
  //    cutscenes all carry over. Drawn first, without depth, so to the ink pass it's still open
  //    sky (sun rays, fog, no lines);
  //  - clouds painted into the dome itself: a layer of soft cumulus CLOUDS.H m up, seen in
  //    perspective (big overhead, thin and few towards the horizon, where they fade into the haze),
  //    drifting with the wind, lit on the sun's side with blue-grey undersides, warming at sunrise
  //    and sunset, grey at night, heavier in rain and storms. Part of the sky, they stay put when
  //    you turn (the old cloud cards always faced the screen, so they spun as you looked about);
  //    two or three reads of one small tiling noise picture per sky pixel. The inked swirl cloud
  //    cards (050) are only drawn with the painted style off;
  //  - the sun as a glow in the dome instead of an inked disc, and the moon without its ink ring;
  //  - the horizon haze and the distance fog in the horizon's colour.
  // Off, the old sky, swirl clouds, sun and moon come straight back.
  const paintedSky = (() => {
    // a tiling picture of soft noise (a few octaves that wrap at the edges), made once
    const CLOUDS = { H: 260, SCALE: 1100, WIND: [.0011, .0003], COVER: .5, RAIN_COVER: .34 };
    const cloudTex = (() => {
      const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
      const g = c.getContext('2d'), img = g.createImageData(N, N), r = mulberry32(4242);
      const octave = cells => {   // value noise on a cells x cells grid that wraps
        const v = Array.from({ length: cells * cells }, () => r()), at = (i, j) => v[((j + cells) % cells) * cells + ((i + cells) % cells)];
        return (x, y) => { const fx = x * cells, fy = y * cells, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, w = fy - j, s = t => t * t * (3 - 2 * t);
          return THREE.MathUtils.lerp(THREE.MathUtils.lerp(at(i, j), at(i + 1, j), s(u)), THREE.MathUtils.lerp(at(i, j + 1), at(i + 1, j + 1), s(u)), s(w)); };
      };
      const oct = [[4, .5], [8, .27], [16, .15], [32, .08]].map(([n, a]) => [octave(n), a]);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let v = 0; for (const [f, a] of oct) v += f(x / N, y / N) * a;
        const k = (y * N + x) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.round(v * 255); img.data[k + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
      return t;
    })();
    const U = {
      top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() },
      sunDir: { value: sunDir }, sunCol: { value: new THREE.Color() }, sunUp: { value: 1 },
      cTex: { value: cloudTex }, cOff: { value: new THREE.Vector2() }, cH: { value: CLOUDS.H }, cAmt: { value: 1 }, cCover: { value: CLOUDS.COVER },
      cLit: { value: new THREE.Color(1, 1, 1) }, cShade: { value: new THREE.Color(.7, .75, .85) },
    };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, uniforms: U,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 top, mid, low, sunDir, sunCol, cLit, cShade; uniform float sunUp, cH, cAmt, cCover; uniform vec2 cOff; uniform sampler2D cTex; varying vec3 vD;
        float sH(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float sN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(sH(i), sH(i + vec3(1,0,0)), f.x), mix(sH(i + vec3(0,1,0)), sH(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(sH(i + vec3(0,0,1)), sH(i + vec3(1,0,1)), f.x), mix(sH(i + vec3(0,1,1)), sH(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){
          vec3 d = normalize(vD); float h = clamp(d.y, -.1, 1.0);
          vec3 c = mix(low, mid, smoothstep(.0, .22, h)); c = mix(c, top, smoothstep(.22, .8, h));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          c += sunCol * (pow(s, 6.0) * .22 + pow(s, 40.0) * .3 + smoothstep(.9985, .9992, s) * .9) * sunUp;   // the glow round the sun, and the sun
          // the cloud layer: where this way up meets a sheet cH above you (cOff: where you are, and the wind)
          if (d.y > .015 && cAmt > .01) {
            vec2 p = d.xz * (cH / d.y) / ${CLOUDS.SCALE.toFixed(1)} + cOff;
            float n = texture2D(cTex, p).r * .62 + texture2D(cTex, p * 2.3 + vec2(.37, .71)).r * .38;
            float cov = smoothstep(cCover, cCover + .07, n);   // (crisp, heaped edges: cumulus, not haze)
            if (cov > .001) {
              vec2 toSun = normalize(sunDir.xz + vec2(1e-4));
              float lit = clamp(.6 + (n - texture2D(cTex, p + toSun * .01).r) * 7.0, 0.0, 1.0);   // brighter on the side towards the sun
              float body = smoothstep(cCover, cCover + .22, n);   // the thick middle of a cloud, its underside in shade
              vec3 cc = mix(cShade, cLit, clamp(lit * .65 + (1.0 - body) * .25 + .15, 0.0, 1.0));
              float far = smoothstep(.015, .2, d.y);   // thinning into the horizon haze
              c = mix(c, cc, cov * far * cAmt);
            }
          }
          c += (sN(d * 40.0) - .5) * .025;   // brush grain
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    dome.renderOrder = -10; dome.frustumCulled = false; dome.visible = false;
    scene.add(dome); noInk.add(dome);

    const hsl = {}, warm = new THREE.Color(0xFFD6A8), white = new THREE.Color(1, 1, 1), tmp = new THREE.Color(), goldLow = new THREE.Color(0xFF9E62), goldMid = new THREE.Color(0xE49BB2), goldTop = new THREE.Color(0x4A5FA6),
      goldLit = new THREE.Color(0xFFBE8E), goldShade = new THREE.Color(0x8A76AE);   // (sunrise and sunset: orange horizon, rose above it, deep blue overhead; peach clouds, lavender shade)
    UI.onFrame(() => {
      const on = paintOn();
      dome.visible = on;
      clouds.forEach(c => { c.material.visible = !on; });   // (the dome paints its own: the cards only for the inked sky)
      moonDisc.material.map = moonTexture(env.phase || 0, on);
      if (!on) return;
      // the dome's colours, from the island's sky this frame
      skyCol.getHSL(hsl);
      U.mid.value.setHSL(hsl.h, Math.min(1, hsl.s * 1.3), hsl.l * .86);
      U.top.value.setHSL(hsl.h + .015, Math.min(1, hsl.s * 1.45), hsl.l * .5);
      // the golden hours: about a quarter of the day either side of sunrise and sunset, strongest as the sun touches the sea
      const gold = Math.pow(clamp(1 - Math.min(Math.abs(t - .27), Math.abs(t - .73)) / .1, 0, 1), 1.3) * (sunDir.y > -.12 ? 1 : 0);
      U.low.value.copy(skyCol).lerp(sunCol, .5).lerp(white, .08 * (1 - gold)).lerp(goldLow, gold * .85);
      U.mid.value.lerp(goldMid, gold * .55);
      U.top.value.lerp(goldTop, gold * .45);
      // night: a deep, dark sky for the stars (052), darkest overhead
      const nightK = clamp((-sunDir.y + .06) / .22, 0, 1);
      U.top.value.multiplyScalar(1 - .7 * nightK); U.mid.value.multiplyScalar(1 - .55 * nightK); U.low.value.multiplyScalar(1 - .3 * nightK);
      const sunUp = clamp((sunDir.y + .12) / .3, 0, 1), sunI = clamp((sun.intensity - .15) / .58, 0, 1);
      U.sunUp.value = sunUp * (Cut.on && Cut.under > .5 ? 0 : 1);
      U.sunCol.value.copy(sunCol).lerp(warm, .4);
      dome.position.copy(camera.position); dome.scale.setScalar(camera.far * .5);
      sunDisc.visible = false; sunRays.visible = false;   // (the sun is the dome's own glow)
      // clouds warm at sunrise and sunset, grey-blue at night
      tmp.copy(white).lerp(warm, gold * .7).multiplyScalar(.5 + sunI * .5);
      const goldK = gold * (1 - nightK);
      if (sunI < .3) tmp.lerp(U.mid.value, (.3 - sunI) * 1.2);
      clouds.forEach(c => c.material.color.copy(tmp));
      // the dome's cloud layer: the cards' colour, shaded towards the sky's above; heavier in rain,
      // and shown whenever the cards would be (caves, under water and cutscenes hide them)
      const wet = env.storm ? 1 : env.rain ? .7 : env.fogStorm ? .4 : 0;
      U.cLit.value.copy(tmp).lerp(U.mid.value, wet * .35).lerp(goldLit, goldK * .8);
      U.cShade.value.copy(tmp).multiplyScalar(.78).lerp(U.mid.value, .35 + wet * .2).lerp(goldShade, goldK * .7);
      U.cCover.value = CLOUDS.COVER - (CLOUDS.COVER - CLOUDS.RAIN_COVER) * wet;
      U.cOff.value.set((camera.position.x + elapsed * CLOUDS.WIND[0] * CLOUDS.SCALE) / CLOUDS.SCALE, (camera.position.z + elapsed * CLOUDS.WIND[1] * CLOUDS.SCALE) / CLOUDS.SCALE);
      U.cAmt.value = clouds.some(c => c.visible) ? Math.max(wet, 1 - nightK) : 0;   // (a clear night has no cloud: the stars; rain keeps it overcast)
      // the horizon haze and the distance fog in the horizon's colour
      mist.material.color.copy(U.low.value).lerp(white, .2);
      scene.fog.color.copy(U.low.value);
    });
    return { dome, on: () => dome.visible };
  })();
