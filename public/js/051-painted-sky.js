  // ================= The painted sky (flag painted) =================
  // With the painted style on (031), the sky and clouds look like the model gallery's:
  //  - a sky dome graded from a deep blue overhead through the day's sky colour to a pale, warm
  //    horizon, glowing round the sun, with a little brush grain. Its colours come from the
  //    island's own sky each frame (320's skyCol and sunCol), so dawn, dusk, night, storms and
  //    cutscenes all carry over. Drawn first, without depth, so to the ink pass it's still open
  //    sky (sun rays, fog, no lines);
  //  - soft painted cumulus (heaped puffs lit from above, blue-grey undersides, no ink) in place
  //    of the inked swirl clouds, warming at sunrise and sunset;
  //  - the sun as a glow in the dome instead of an inked disc, and the moon without its ink ring;
  //  - the horizon haze and the distance fog in the horizon's colour.
  // Off, the old sky, swirl clouds, sun and moon come straight back.
  const paintedSky = (() => {
    const U = {
      top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() },
      sunDir: { value: sunDir }, sunCol: { value: new THREE.Color() }, sunUp: { value: 1 },
    };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, uniforms: U,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 top, mid, low, sunDir, sunCol; uniform float sunUp; varying vec3 vD;
        float sH(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float sN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(sH(i), sH(i + vec3(1,0,0)), f.x), mix(sH(i + vec3(0,1,0)), sH(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(sH(i + vec3(0,0,1)), sH(i + vec3(1,0,1)), f.x), mix(sH(i + vec3(0,1,1)), sH(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){
          vec3 d = normalize(vD); float h = clamp(d.y, -.1, 1.0);
          vec3 c = mix(low, mid, smoothstep(.0, .22, h)); c = mix(c, top, smoothstep(.22, .8, h));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          c += sunCol * (pow(s, 6.0) * .22 + pow(s, 40.0) * .3 + smoothstep(.9985, .9992, s) * .9) * sunUp;   // the glow round the sun, and the sun
          c += (sN(d * 40.0) - .5) * .025;   // brush grain
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    dome.renderOrder = -10; dome.frustumCulled = false; dome.visible = false;
    scene.add(dome); noInk.add(dome);

    // ---- painted clouds (the gallery's paintCloud, at half size) ----
    function paintCloud(kind, seed) {
      const rnd = mulberry32(seed), lerp = (a, b, k) => a + (b - a) * k;
      const Wc = 512, Hc = 384, c = document.createElement('canvas'); c.width = Wc; c.height = Hc;
      const g = c.getContext('2d'); g.scale(.5, .5);
      const W = 1024, base = 768 * .8, puffs = [], tower = kind !== 'bank';
      for (let i = 0; i < 16; i++) { const t = i / 15; puffs.push({ x: lerp(.1, .9, t) * W + (rnd() - .5) * 30, y: base - 30 - rnd() * 40, r: lerp(50, 95, Math.sin(t * Math.PI)) * (.8 + rnd() * .4) }); }
      if (tower) for (let i = 0; i < 26; i++) { const t = i / 25, cx = W * (.42 + Math.sin(t * 3 + kind * 2) * .08); puffs.push({ x: cx + (rnd() - .5) * lerp(330, 120, t), y: base - 90 - t * 470 - rnd() * 30, r: lerp(92, 48, t) * (.75 + rnd() * .5) }); }
      else for (let i = 0; i < 14; i++) puffs.push({ x: W * (.2 + rnd() * .6), y: base - 90 - rnd() * 110, r: 45 + rnd() * 45 });
      const small = []; for (const p of puffs) for (let k = 0; k < 7; k++) { const a = -Math.PI * (.05 + rnd() * .9), d = p.r * (.78 + rnd() * .15); small.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: p.r * (.22 + rnd() * .2) }); }
      const all = puffs.concat(small), sil = () => { g.beginPath(); for (const p of all) { g.moveTo(p.x + p.r, Math.min(p.y, base)); g.arc(p.x, Math.min(p.y, base), p.r, 0, Math.PI * 2); } };
      g.save(); g.beginPath(); g.rect(0, 0, W, base + 6); g.clip();
      g.fillStyle = '#a9b8d8'; sil(); g.fill(); g.save(); sil(); g.clip();
      const lx = -.55, ly = -.75;
      for (const p of all.slice().sort((a, b) => b.y - a.y)) {
        const gr = g.createRadialGradient(p.x + lx * p.r * .45, p.y + ly * p.r * .45, p.r * .1, p.x, p.y, p.r * 1.05);
        gr.addColorStop(0, 'rgba(255,252,240,1)'); gr.addColorStop(.55, 'rgba(250,246,236,.95)'); gr.addColorStop(.8, 'rgba(214,222,240,.55)'); gr.addColorStop(1, 'rgba(170,186,220,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
      }
      const ub = g.createLinearGradient(0, base - 140, 0, base); ub.addColorStop(0, 'rgba(150,168,210,0)'); ub.addColorStop(1, 'rgba(140,158,205,.85)'); g.fillStyle = ub; g.fillRect(0, base - 140, W, 146);
      for (let i = 0; i < 700; i++) {
        const p = all[Math.floor(rnd() * all.length)], a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * p.r, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, lit = (Math.cos(a) * lx + Math.sin(a) * ly) > .1 && y < base - 60;
        g.fillStyle = lit ? `rgba(255,253,245,${.15 + rnd() * .3})` : `rgba(${140 + rnd() * 25},${158 + rnd() * 25},${205 + rnd() * 25},${.06 + rnd() * .1})`;
        g.beginPath(); g.ellipse(x, y, 8 + rnd() * 16, 5 + rnd() * 9, rnd() * 3, 0, 7); g.fill();
      }
      g.restore();
      for (let i = 0; i < 600; i++) { const p = small[Math.floor(rnd() * small.length)], a = rnd() * Math.PI * 2; g.fillStyle = `rgba(250,248,240,${.3 + rnd() * .5})`; g.beginPath(); g.arc(p.x + Math.cos(a) * p.r, Math.min(p.y + Math.sin(a) * p.r, base), 1.5 + rnd() * 4, 0, 7); g.fill(); }
      g.restore();
      return new THREE.CanvasTexture(c);
    }
    // Painted once the style is first on, one a frame (each is a few hundred soft puffs: all at
    // once they'd stall the start); a cloud keeps its inked look until its picture is ready.
    const KINDS = [[0, 11], [1, 12], ['bank', 13], [2, 14], ['bank', 15]], tex = [];
    const swap = on => {
      clouds.forEach((c, i) => {
        const u = c.userData;
        if (!u.inkMap) { u.inkMap = c.material.map; u.inkScale = c.scale.clone(); }
        const small = u.inkMap.userData.kind === 'small', k = small ? (i % 2 ? 2 : 4) : i % 4 === 2 ? 3 : i % 4;
        if (on && tex[k]) {
          const w = u.inkScale.x * (small ? 1.6 : 2.1);
          c.material.map = tex[k]; c.scale.set(w, w * .75, 1); c.center.set(.5, .2);
        } else { c.material.map = u.inkMap; c.scale.copy(u.inkScale); c.center.set(.5, .5); }
      });
    };
    let was = false;
    const hsl = {}, warm = new THREE.Color(0xFFD6A8), white = new THREE.Color(1, 1, 1), tmp = new THREE.Color(), goldLow = new THREE.Color(0xFFC58C), goldMid = new THREE.Color(0x8F8CC0);
    UI.onFrame(() => {
      const on = paintOn();
      if (on && tex.length < KINDS.length) { const [kind, seed] = KINDS[tex.length]; tex.push(paintCloud(kind, seed)); swap(true); was = true; }
      else if (on !== was) { swap(on); was = on; }
      dome.visible = on;
      moonDisc.material.map = moonTexture(env.phase || 0, on);
      if (!on) return;
      // the dome's colours, from the island's sky this frame
      skyCol.getHSL(hsl);
      U.mid.value.setHSL(hsl.h, Math.min(1, hsl.s * 1.3), hsl.l * .86);
      U.top.value.setHSL(hsl.h + .015, Math.min(1, hsl.s * 1.45), hsl.l * .5);
      const gold = clamp(1 - Math.min(Math.abs(t - .27), Math.abs(t - .73)) / .06, 0, 1) * (sunDir.y > -.1 ? 1 : 0);
      U.low.value.copy(skyCol).lerp(sunCol, .55).lerp(white, .12).lerp(goldLow, gold * .55);   // (sunrise and sunset: a peach horizon)
      U.mid.value.lerp(goldMid, gold * .25);
      const sunUp = clamp((sunDir.y + .12) / .3, 0, 1), sunI = clamp((sun.intensity - .15) / .58, 0, 1);
      U.sunUp.value = sunUp * (Cut.on && Cut.under > .5 ? 0 : 1);
      U.sunCol.value.copy(sunCol).lerp(warm, .4);
      dome.position.copy(camera.position); dome.scale.setScalar(camera.far * .5);
      sunDisc.visible = false; sunRays.visible = false;   // (the sun is the dome's own glow)
      // clouds warm at sunrise and sunset, grey-blue at night
      tmp.copy(white).lerp(warm, gold * .7).multiplyScalar(.5 + sunI * .5);
      if (sunI < .3) tmp.lerp(U.mid.value, (.3 - sunI) * 1.2);
      clouds.forEach(c => c.material.color.copy(tmp));
      // the horizon haze and the distance fog in the horizon's colour
      mist.material.color.copy(U.low.value).lerp(white, .2);
      scene.fog.color.copy(U.low.value);
    });
    return { dome, on: () => dome.visible };
  })();
