  // ================= The painted sea (flag painted) =================
  // With the painted style on (031), the sea is painted to match the gallery's look:
  //  - its colour from how deep the water is: clear turquoise over the sand, teal over the reef
  //    banks, deep blue over the open floor, dark navy over the trenches (a small depth map round the camera, `heightAt` under the sea,
  //    redrawn a few rows a frame when you've moved on);
  //  - brushed ripples and long streaks along the swell, the sky's own horizon colour
  //    reflected where you look across it, and sun glints that sparkle;
  //  - soft white foam where it meets the shore, washing in and out;
  //  - water you can see into: the sand through the shallows, and looking down from above, the
  //    reefs and the sea floor several metres under.
  // Its light (sun, shadows, night, fires) is the toon light the sea already gets, so it darkens
  // with everything else. 080's inked wave crests become soft white curls. Off, the old sea.
  (() => {
    const N = 128, CELL = 3, SIZE = N * CELL, DEEP = 14;   // the map: 384 m round the camera; depths up to 14 m (the trenches: SWIM.MAX_DEPTH)
    const maps = [0, 1].map(() => { const d = new Uint8Array(N * N * 4); const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; return t; });
    const W = {
      wOn: { value: 0 }, wTime: { value: 0 }, wMap: { value: maps[0] }, wBox: { value: new THREE.Vector3(-1e5, -1e5, 1) },
      wSun: { value: sunDir }, wSunCol: { value: new THREE.Color(1, .95, .85) }, wSky: { value: new THREE.Color(.75, .85, .95) },
    };
    let cur = 0, build = null;   // build: { tex, x0, z0, row }
    const startBuild = (cx, cz) => { build = { k: 1 - cur, x0: Math.round(cx / CELL) * CELL - SIZE / 2, z0: Math.round(cz / CELL) * CELL - SIZE / 2, row: 0 }; };
    const stepBuild = rows => {
      const b = build, d = maps[b.k].image.data;
      for (const end = Math.min(N, b.row + rows); b.row < end; b.row++) for (let i = 0; i < N; i++) {
        const h = heightAt(b.x0 + (i + .5) * CELL, b.z0 + (b.row + .5) * CELL);
        d[(b.row * N + i) * 4] = clamp(-h / DEEP, 0, 1) * 255;
      }
      if (b.row < N) return;
      maps[b.k].needsUpdate = true; cur = b.k; W.wMap.value = maps[cur]; W.wBox.value.set(b.x0, b.z0, SIZE); build = null;
    };

    const prev = seaMat.onBeforeCompile;   // (135: the sea is cut away inside caves)
    seaMat.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      Object.assign(sh.uniforms, W);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float wOn, wTime; uniform sampler2D wMap; uniform vec3 wBox, wSun, wSunCol, wSky;')
        .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `gl_FragColor = vec4( outgoingLight, diffuseColor.a );
          if (wOn > .5) {   // (the painted sea, 139)
            vec2 wu = (vPW.xz - wBox.xy) / wBox.z;
            float dep = (wu.x > 0. && wu.y > 0. && wu.x < 1. && wu.y < 1.) ? texture2D(wMap, wu).r * ${DEEP.toFixed(1)} : ${DEEP.toFixed(1)};
            // the light it gets (sun, shade, night, fires): the toon light over its own colour
            float lum = clamp(dot(outgoingLight, vec3(.333)) / max(dot(diffuseColor.rgb, vec3(.333)), .01), .08, 1.5);
            // brushed ripples: a normal from noise drifting with the swell
            vec3 q = vec3(vPW.x * .32 + wTime * .05, wTime * .22, vPW.z * .32);
            float n0 = pN(q), nx = pN(q + vec3(.2, 0., 0.)), nz = pN(q + vec3(0., 0., .2));
            vec3 Nw = normalize(vec3((n0 - nx) * 1.4, 1., (n0 - nz) * 1.4));
            vec3 Vw = normalize(cameraPosition - vPW);
            float fres = pow(1. - max(dot(Nw, Vw), 0.), 3.);
            vec3 wc = mix(vec3(.45, .82, .76), vec3(.16, .57, .68), smoothstep(.15, 1.8, dep));
            wc = mix(wc, vec3(.07, .3, .52), smoothstep(1.8, 6.5, dep));
            wc = mix(wc, vec3(.025, .1, .27), smoothstep(7., 12.5, dep));   // over the trenches, a dark navy: you can read the sea floor's shape from the colour of the water
            float st = pN(vec3(vPW.x * .035 + wTime * .015, 3., vPW.z * .45));   // long streaks along the swell
            wc *= (.88 + st * .24) * lum * .95;
            wc = mix(wc, wSky * min(lum * 1.2, 1.1), clamp(fres * .7, 0., .75));   // the sky, across it
            vec3 Rw = reflect(-Vw, Nw);
            float glint = pow(max(dot(Rw, normalize(wSun)), 0.), 220.) * step(.58, pN(vec3(vPW.x * 1.7, vPW.z * 1.7, wTime * 1.3)));
            wc += wSunCol * glint * 2.2 * step(0., wSun.y);
            // foam at the shore, washing in and out
            float fb = pN(vec3(vPW.x * .45, vPW.z * .45, wTime * .3));
            float foam = smoothstep(.36, .06, dep + (fb - .5) * .4);
            float wash = smoothstep(.65, 1., sin(dep * 8. - wTime * 1.5 + fb * 4.)) * smoothstep(1.3, .35, dep);
            float fk = clamp(foam * .9 + wash * .55, 0., 1.);
            wc = mix(wc, vec3(.97, .97, .93) * clamp(lum, .25, 1.05), fk);
            // how much you see through it: looking down into it, the bottom shows a long way down (the reefs,
            // the weed, what swims there: 172); looking across it, the surface takes over as it does on real water
            float down = clamp(Vw.y, 0., 1.), clear = mix(.5, .93, smoothstep(.15, 7.5, dep));
            float a = mix(max(clear, mix(.55, .96, smoothstep(.15, 2.4, dep))), clear, smoothstep(.25, .7, down));
            gl_FragColor = vec4(wc, max(a, fk * .95) * diffuseColor.a / .92);
          }`);
    };
    seaMat.customProgramCacheKey = () => 'paintedsea';
    seaMat.needsUpdate = true;

    // ---- 080's crests, as soft white curls ----
    const softCrest = (() => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 96;
      const g = c.getContext('2d');
      g.beginPath(); g.moveTo(14, 70); g.bezierCurveTo(60, 28, 150, 20, 196, 44);
      for (let a = 0; a < Math.PI * 2.4; a += .12) { const r = 22 * (1 - a / (Math.PI * 2.9)); g.lineTo(196 + 4 - Math.cos(a) * r, 44 + 22 - Math.sin(a + Math.PI / 2) * r - 22 + r); }
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.filter = 'blur(3px)'; g.lineWidth = 14; g.strokeStyle = 'rgba(200,226,232,.55)'; g.stroke();
      g.filter = 'blur(1px)'; g.lineWidth = 7; g.strokeStyle = 'rgba(252,252,246,.95)'; g.stroke();
      return new THREE.CanvasTexture(c);
    })();
    const inkCrest = crestMat.map;

    UI.onFrame(dt => {
      const on = paintOn();
      W.wOn.value = on ? 1 : 0;
      for (const m of crests) { const want = on ? softCrest : inkCrest; if (m.material.map !== want) m.material.map = want; }
      if (!on) return;
      W.wTime.value += dt;
      W.wSky.value.copy(paintedSky.dome.material.uniforms.low.value);   // (the painted sky's horizon, 051)
      W.wSunCol.value.copy(sun.color).lerp(_seaWarm, .3);
      // the depth map: started afresh when you've moved a quarter of the way to its edge
      const cx = camera.position.x, cz = camera.position.z, B = W.wBox.value;
      if (!build && (Math.abs(cx - (B.x + SIZE / 2)) > SIZE / 4 || Math.abs(cz - (B.y + SIZE / 2)) > SIZE / 4)) startBuild(cx, cz);
      if (build) stepBuild(B.x < -1e4 ? N : 16);   // (the very first at once, then 16 rows a frame)
    });
    UI.paintedSea = { box: () => W.wBox.value.toArray() };   // (for the tests)
  })();
  const _seaWarm = new THREE.Color(0xFFF2D8);
