  // ================= The night sky: the real stars =================
  // Every star to magnitude 5.6 (3,232 of them: public/data/sky.json, from the Hipparcos survey via
  // d3-celestial) at its true place in the sky, its true brightness and colour, and the twelve
  // zodiac constellations drawn in faint lines with their names (Settings: Constellation lines).
  // The island lies on the equator (the sun has always risen due east and set due west, east +x,
  // north -z): the celestial poles sit on the north and south horizons, and every star rises in the
  // east and sets in the west. A year is YEAR days (twelve moon cycles of 8: a month per sign): the
  // sun moves along the ecliptic through the zodiac, its height at noon changing with the season
  // (390 takes the sun's path from sunAt), and the stars turn with it at the sidereal rate, so the
  // constellation behind the sun is hidden by day and the one opposite is high at midnight. The moon
  // goes round with its phase (moonAt): new beside the sun, full opposite it. Day 0
  // puts the sun where it always stood (17 degrees south of overhead, ecliptic longitude L0).
  // Drawn after the sky dome and before anything else, with no depth written, so the painted filter
  // and the ink pass still see open sky round them (031, 020). They fade in as the sun goes down,
  // dim near the horizon, and hide behind cloud: rain and storms cover them.
  const STARS = (() => {
    const YEAR = 96, D = Math.PI / 180, OBLIQ = 23.44 * D, L0 = 226 * D;
    // the sun on the ecliptic (longitude), as right ascension and declination, at day d, time tt
    function sunAt(d, tt) {
      const lam = L0 + 2 * Math.PI * ((d || 0) + tt) / YEAR;
      return { lam, dec: Math.asin(Math.sin(OBLIQ) * Math.sin(lam)), ra: Math.atan2(Math.cos(OBLIQ) * Math.sin(lam), Math.cos(lam)) };
    }
    // the moon: on the ecliptic (its 5-degree tilt left out), ahead of the sun by its phase (WG.moonPhase:
    // 0 new, 4 full, a phase a day), moving on through the day as it does: right beside the sun when
    // new, a crescent low in the west after sunset, high at sunset at first quarter, opposite when full
    function moonAt(d, tt) {
      const s = sunAt(d, tt), lam = s.lam + 2 * Math.PI * (WG.moonPhase(d || 0) + tt) / RULES.MOON_CYCLE;
      return { lam, dec: Math.asin(Math.sin(OBLIQ) * Math.sin(lam)), ra: Math.atan2(Math.cos(OBLIQ) * Math.sin(lam), Math.cos(lam)) };
    }
    // the sky's turn: local sidereal time is the sun's right ascension plus its hour angle (noon: 0)
    const lstAt = (d, tt) => sunAt(d, tt).ra + (tt - .5) * Math.PI * 2;
    // a body at right ascension a, declination dc, seen from the island at sidereal time th: world
    // direction (x east, y up, z south). At the equator, hour angle H: (-cos dc sin H, cos dc cos H, -sin dc)
    const dirOf = (a, dc, th, out = new THREE.Vector3()) => { const H = th - a; return out.set(-Math.cos(dc) * Math.sin(H), Math.cos(dc) * Math.cos(H), -Math.sin(dc)); };

    const group = new THREE.Group();
    group.matrixAutoUpdate = false; group.visible = false; group.renderOrder = -9;
    scene.add(group); noInk.add(group);
    const U = { uVis: { value: 0 }, uPx: { value: 1 }, uTime: { value: 0 } };
    const starMat = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `attribute float aMag; attribute vec3 aCol; attribute float aSeed; uniform float uVis, uPx, uTime;
        varying vec3 vCol; varying float vB;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float alt = normalize(wp.xyz - cameraPosition).y;
          float b = clamp(pow(10.0, -0.4 * (aMag - 2.2)), 0.3, 1.8);   // brightness from magnitude
          b *= smoothstep(-0.02, 0.18, alt);   // dimmed by the thick air near the horizon
          b *= 0.82 + 0.18 * sin(uTime * (2.0 + fract(aSeed * 7.3) * 3.0) + aSeed * 40.0);   // a little twinkle
          vB = b * uVis; vCol = aCol;
          gl_PointSize = clamp(1.8 + (4.6 - aMag) * 0.75, 1.4, 6.5) * uPx;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `varying vec3 vCol; varying float vB;
        void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d) * vB; if (a < 0.01) discard; gl_FragColor = vec4(vCol * a, a); }`,
    });
    const lineMat = new THREE.LineBasicMaterial({ color: 0x9FB8D8, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const labels = [];
    // a star's colour from its B-V index: blue-white, white, yellow, orange, red
    const colOf = bv => { const k = THREE.MathUtils.clamp((bv + .3) / 2.1, 0, 1), c = new THREE.Color();
      return k < .35 ? c.setRGB(.72 + k * .8, .82 + k * .5, 1) : k < .6 ? c.setRGB(1, .98 - (k - .35) * .3, .94 - (k - .35) * .9) : c.setRGB(1, .9 - (k - .6) * .9, .72 - (k - .6) * 1.1); };
    const unit = (raDeg, decDeg) => { const a = raDeg * D, dc = decDeg * D; return [Math.cos(dc) * Math.cos(a), Math.cos(dc) * Math.sin(a), Math.sin(dc)]; };
    let ready = false;
    fetch('/data/sky.json').then(r => r.json()).then(sky => {
      const n = sky.stars.length, pos = new Float32Array(n * 3), mag = new Float32Array(n), col = new Float32Array(n * 3), seed = new Float32Array(n);
      sky.stars.forEach(([ra, dec, m, bv], i) => { pos.set(unit(ra, dec), i * 3); mag[i] = m; const c = colOf(bv); col.set([c.r, c.g, c.b], i * 3); seed[i] = (i * .6180339) % 1; });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
      g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
      const pts = new THREE.Points(g, starMat); pts.frustumCulled = false; pts.renderOrder = -9; group.add(pts);
      // the zodiac: lines between its stars, and its name at the middle of them
      const lp = [];
      for (const c of sky.zodiac) {
        let sx = 0, sy = 0, sz = 0, k = 0;
        for (const ls of c.lines) for (let i = 0; i < ls.length; i++) {
          const p = unit(ls[i][0], ls[i][1]); sx += p[0]; sy += p[1]; sz += p[2]; k++;
          if (i) lp.push(...unit(ls[i - 1][0], ls[i - 1][1]), ...p);
        }
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
        const x = cv.getContext('2d'); x.font = '600 30px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#C9D8EC'; x.fillText(c.name, 128, 32);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, depthWrite: false, fog: false }));
        const m = Math.hypot(sx, sy, sz); sp.position.set(sx / m, sy / m, sz / m).multiplyScalar(.97); sp.scale.set(.14, .035, 1); sp.renderOrder = -9;
        group.add(sp); labels.push(sp);
      }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lp), 3));
      const lines = new THREE.LineSegments(lg, lineMat); lines.frustumCulled = false; lines.renderOrder = -9; group.add(lines);
      ready = true;
    }).catch(() => { /* (no stars: the sky as before) */ });

    const M = new THREE.Matrix4();
    UI.onFrame(dt => {
      U.uTime.value += dt;
      // how dark it is, and how clear: none by day, under cloud, in a cave or under the waves
      const dark = clamp((-sunDir.y + .06) / .22, 0, 1), wet = env.storm ? 1 : env.rain ? .9 : env.fogStorm ? .5 : 0;
      const vis = ready && !myCave && !(Cut.on && Cut.under > .5) ? dark * (1 - wet) : 0;
      group.visible = vis > .005;
      if (!group.visible) return;
      U.uVis.value = vis; U.uPx.value = renderer.getPixelRatio();
      const lineK = prefs.starLines === false ? 0 : vis;
      lineMat.opacity = .3 * lineK; labels.forEach(s => { s.material.opacity = .7 * lineK; s.visible = lineK > .01; });
      // turned for the hour and the day (the sky's rotation round the pole), centred on the camera
      const th = lstAt(day, t), s = Math.sin(th), c = Math.cos(th), R = Math.max(300, camera.far * .9);
      M.set(-s * R, c * R, 0, camera.position.x, c * R, s * R, 0, camera.position.y, 0, 0, -R, camera.position.z, 0, 0, 0, 1);
      group.matrix.copy(M); group.matrixWorldNeedsUpdate = true;
    });
    return { sunAt, moonAt, lstAt, dirOf, YEAR, get visible() { return group.visible; }, get vis() { return U.uVis.value; } };
  })();
  UI.stars = STARS;
