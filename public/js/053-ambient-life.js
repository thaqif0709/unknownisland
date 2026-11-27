  // ================= Life in the air: pollen, leaves on the wind, gulls, shooting stars =================
  // Small things that move when nothing else does, so the island never stands quite still:
  //  - pollen and seed fluff drifting on the wind round you by day, catching the light (brightest in
  //    the golden hours);
  //  - a few leaves and petals carried along, turning as they fall;
  //  - gulls wheeling high overhead by day, in clear weather;
  //  - a shooting star now and then on a clear night.
  // All of it is only for the eye: nothing here is on the server, and nobody sees the same leaf.
  // Each kind is one mesh built once and moved on the graphics card (a clock and the camera's place
  // are all that's sent each frame), like the rain (050). None of it on Low graphics.
  const ambientLife = (() => {
    const WIND = [-1.2, .35];   // (m/s: the way the clouds and their shadows go, 051 and 020)
    // ---- things adrift: each a small quad turned to the camera, kept in a box round it (leaving
    // one side, it comes in at the other, so they stay put in the world as you walk through them) ----
    function adrift({ n, box, size, fall, sway, leaf, seed }) {
      const geo = new THREE.BufferGeometry(), r = mulberry32(seed);
      const aSeed = new Float32Array(n * 16), aCorner = new Float32Array(n * 8), idx = new Uint16Array(n * 6);
      for (let i = 0; i < n; i++) {
        const s = [r(), r(), r(), r()];
        for (let k = 0; k < 4; k++) { aSeed.set(s, (i * 4 + k) * 4); aCorner.set([k & 1 ? 1 : -1, k < 2 ? 1 : -1], (i * 4 + k) * 2); }
        idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
      }
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3));   // (unused: the shader places each corner)
      geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 4)); geo.setAttribute('aCorner', new THREE.BufferAttribute(aCorner, 2));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const U = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) },
        uBox: { value: new THREE.Vector3(box[0], box[1], box[0]) }, uOp: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } };
      const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
        vertexShader: `attribute vec4 aSeed; attribute vec2 aCorner; uniform float uTime; uniform vec3 uCam, uRight, uUp, uBox;
          varying vec2 vC; varying float vA; varying float vK;
          void main() {
            float w = aSeed.w, tt = uTime;
            vec3 p = aSeed.xyz * uBox;
            p.xz += vec2(${WIND[0].toFixed(2)}, ${WIND[1].toFixed(2)}) * tt * (.5 + w * .8);
            p.y -= tt * ${fall.toFixed(3)} * (.6 + w * .8);
            p += vec3(sin(tt * .7 + w * 40.), sin(tt * .5 + w * 71.) * .5, cos(tt * .6 + w * 23.)) * ${sway.toFixed(2)};
            p = mod(p - uCam + uBox * .5, uBox) - uBox * .5;   // (wrapped into the box round the camera)
            float d = length(p);
            vA = smoothstep(.9, 2.2, d) * (1. - smoothstep(uBox.x * .36, uBox.x * .5, d)) * (.65 + .35 * sin(tt * 1.7 + w * 90.));
            vC = aCorner; vK = w;
            float s = ${size.toFixed(3)} * (.6 + fract(w * 7.3) * .8);
            ${leaf ? 'float sp = tt * (1.5 + w * 2.5) + w * 50.; vec2 c = vec2(aCorner.x * cos(sp) - aCorner.y * sin(sp) * .5, aCorner.y * (.35 + .65 * abs(cos(sp * .7))) + aCorner.x * sin(sp) * .5);' : 'vec2 c = aCorner;'}
            gl_Position = projectionMatrix * viewMatrix * vec4(uCam + p + (uRight * c.x + uUp * c.y) * s, 1.0);
          }`,
        fragmentShader: `uniform float uOp; uniform vec3 uTint; varying vec2 vC; varying float vA; varying float vK;
          void main() {
            ${leaf
              ? `float a = step(length(vC * vec2(1., 1.9)), 1.);
                 vec3 col = vK < .22 ? vec3(.93, .62, .68) : vK < .55 ? vec3(.36, .52, .22) : vK < .8 ? vec3(.52, .6, .25) : vec3(.72, .58, .24);   // (a petal, two greens, a yellowed leaf)`
              : `float a = smoothstep(1., .15, length(vC)); vec3 col = vec3(1., .97, .86);`}
            a *= vA * uOp; if (a < .01) discard;
            gl_FragColor = vec4(col * uTint, a);
          }`,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 4; mesh.matrixAutoUpdate = false;
      scene.add(mesh); noInk.add(mesh);
      return { mesh, U };
    }
    const pollen = adrift({ n: 220, box: [26, 9], size: .028, fall: .04, sway: .45, leaf: false, seed: 7 });
    const leaves = adrift({ n: 26, box: [38, 12], size: .085, fall: .55, sway: .8, leaf: true, seed: 11 });

    // ---- gulls: each two triangles (a wing either side of a line from beak to tail), going round a
    // wide circle high over the flock's middle, beating its wings and then gliding a while ----
    const gulls = (() => {
      const N = 9, geo = new THREE.BufferGeometry(), r = mulberry32(23);
      const aBird = new Float32Array(N * 4 * 4), aOff = new Float32Array(N * 4 * 2), aV = new Float32Array(N * 4 * 2), idx = new Uint16Array(N * 6);
      for (let i = 0; i < N; i++) {
        const g = i % 3, b = [16 + r() * 34, 26 + r() * 22, r() * 6.283, (r() < .5 ? -1 : 1) * (7 + r() * 3)];   // radius, height, where on the circle, speed (m/s, signed: which way round)
        const off = [Math.cos(g * 2.1) * 55 + (r() - .5) * 20, Math.sin(g * 2.1) * 55 + (r() - .5) * 20];       // (three loose groups round the middle)
        [[1, 0], [-1, 0], [0, -1], [0, 1]].forEach((v, k) => { aBird.set(b, (i * 4 + k) * 4); aOff.set(off, (i * 4 + k) * 2); aV.set(v, (i * 4 + k) * 2); });   // beak, tail, left tip, right tip
        idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 3, i * 4 + 1], i * 6);
      }
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 12), 3));
      geo.setAttribute('aBird', new THREE.BufferAttribute(aBird, 4)); geo.setAttribute('aOff', new THREE.BufferAttribute(aOff, 2)); geo.setAttribute('aV', new THREE.BufferAttribute(aV, 2));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const U = { uTime: { value: 0 }, uMid: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color(0x3A3F4A) }, uOp: { value: 0 } };
      const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, fog: false, side: THREE.DoubleSide,
        vertexShader: `attribute vec4 aBird; attribute vec2 aOff, aV; uniform float uTime; uniform vec3 uMid; varying float vTip;
          void main() {
            float ang = aBird.z + uTime * aBird.w / aBird.x, sg = sign(aBird.w);
            vec3 out3 = vec3(cos(ang), 0., sin(ang)), fwd = vec3(-sin(ang), 0., cos(ang)) * sg;
            vec3 c = uMid + vec3(aOff.x, aBird.y + sin(uTime * .21 + aBird.z * 3.) * 3., aOff.y) + out3 * aBird.x;
            float beat = smoothstep(-.2, .5, sin(uTime * .45 + aBird.z * 5.));   // (beating, then a glide)
            float flap = sin(uTime * 7.5 + aBird.z * 9.) * beat * .5 + .12;
            vec3 p = c + fwd * aV.x * vec3(.34) - fwd * abs(aV.y) * .1 + out3 * aV.y * .85 + vec3(0., abs(aV.y) * flap, 0.);
            vTip = abs(aV.y);
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          }`,
        fragmentShader: `uniform vec3 uCol; uniform float uOp; varying float vTip;
          void main() { gl_FragColor = vec4(mix(uCol * 1.9, uCol, smoothstep(.0, .75, vTip)), uOp); }`,   // (pale along the body, dark at the wing tips)
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false; mesh.visible = false; mesh.matrixAutoUpdate = false;
      scene.add(mesh); noInk.add(mesh);
      return { mesh, U, mid: new THREE.Vector3(), placed: false };
    })();

    // ---- a shooting star: a short bright streak, drawn with the stars (before the land, so a hill hides it) ----
    const star = (() => {
      const geo = new THREE.BufferGeometry(), pos = new Float32Array(12);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0]), 3));   // (bright at the head, nothing at the tail: it's added to the sky)
      geo.setIndex([0, 1, 2, 2, 1, 3]);
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false; mesh.visible = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = -8;
      scene.add(mesh); noInk.add(mesh);
      return { mesh, pos, mat, at: -1, next: 12, from: new THREE.Vector3(), dir: new THREE.Vector3(), seen: 0 };
    })();
    const _v = new THREE.Vector3(), _s = new THREE.Vector3(), _h = new THREE.Vector3();
    function shoot(at) {   // (at: where in the sky, a direction; left out, anywhere)
      // somewhere well up the sky, falling slantwise
      const az = Math.random() * 6.283, el = .45 + Math.random() * .7;
      if (at) star.from.copy(at).normalize(); else star.from.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      star.dir.set(Math.random() - .5, -.35 - Math.random() * .4, Math.random() - .5);
      star.dir.addScaledVector(star.from, -star.dir.dot(star.from)).normalize();   // (across the sky, not at you)
      star.at = 0; star.seen++;
    }

    let k = 0;   // how much of it is out (0-1): eased, so it doesn't pop
    UI.onFrame(dt => {
      const playing = inGame() && !lowGfx && !myCave && !(Cut.on && Cut.under > .3) && !swim.under;
      const wet = env.rain || env.storm;
      const day = clamp(sunDir.y * 5 + .2, 0, 1);
      k += ((playing ? 1 : 0) - k) * Math.min(1, dt * 1.5);
      const cam = camera.position;
      // pollen and leaves
      const gold = clamp(1 - Math.min(Math.abs(t - .28), Math.abs(t - .72)) / .08, 0, 1);
      const air = k * day * (wet ? 0 : 1);
      for (const [a, op] of [[pollen, (.34 + gold * .4) * air], [leaves, .95 * k * clamp(sunDir.y * 5 + .6, .25, 1) * (env.storm ? 1 : wet ? .5 : 1)]]) {
        a.mesh.visible = op > .02; if (!a.mesh.visible) continue;
        a.U.uTime.value = elapsed; a.U.uCam.value.copy(cam); a.U.uOp.value = op;
        a.U.uRight.value.set(1, 0, 0).applyQuaternion(camera.quaternion); a.U.uUp.value.set(0, 1, 0).applyQuaternion(camera.quaternion);
        a.U.uTint.value.copy(sun.color).multiplyScalar(a === leaves ? .55 + .45 * day : 1);
      }
      // gulls: their middle drifts after you slowly (walk on, and they're left behind for a while)
      const gOp = k * day * (wet || env.fogStorm ? 0 : 1);
      gulls.mesh.visible = gOp > .02;
      if (!gulls.placed || gulls.mid.distanceTo(cam) > 320) { gulls.mid.set(cam.x, 0, cam.z); gulls.placed = true; }
      gulls.mid.x += (cam.x - gulls.mid.x) * Math.min(1, dt * .04); gulls.mid.z += (cam.z - gulls.mid.z) * Math.min(1, dt * .04);
      if (gulls.mesh.visible) { gulls.U.uTime.value = elapsed; gulls.U.uMid.value.set(gulls.mid.x, Math.max(0, heightAt(gulls.mid.x, gulls.mid.z)) * .5, gulls.mid.z); gulls.U.uOp.value = Math.min(1, gOp * 1.5); }
      // shooting stars: a clear, dark night
      const dark = k * clamp((-sunDir.y - .1) * 6, 0, 1) * (wet || env.fogStorm ? 0 : 1);
      if (star.at < 0 && dark > .9 && (star.next -= dt) <= 0) { shoot(); star.next = 18 + Math.random() * 40; }
      if (star.at >= 0) {
        star.at += dt; const life = .75, u = star.at / life;
        if (u >= 1 || dark < .1) { star.at = -1; star.mesh.visible = false; }
        else {
          const D = camera.far * .9, len = D * .2 * Math.min(1, u * 4), wd = D * .0032;
          _h.copy(star.from).addScaledVector(star.dir, u * .34).normalize().multiplyScalar(D).add(cam);   // the head
          _v.copy(_h).sub(cam).normalize(); _s.crossVectors(_v, star.dir).normalize().multiplyScalar(wd);
          const P = star.pos, tx = _h.x - star.dir.x * len, ty = _h.y - star.dir.y * len, tz = _h.z - star.dir.z * len;
          P[0] = _h.x + _s.x; P[1] = _h.y + _s.y; P[2] = _h.z + _s.z; P[3] = _h.x - _s.x; P[4] = _h.y - _s.y; P[5] = _h.z - _s.z;
          P[6] = tx + _s.x * .2; P[7] = ty + _s.y * .2; P[8] = tz + _s.z * .2; P[9] = tx - _s.x * .2; P[10] = ty - _s.y * .2; P[11] = tz - _s.z * .2;
          star.mesh.geometry.attributes.position.needsUpdate = true;
          star.mat.opacity = dark * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** .6; star.mesh.visible = true;
        }
      }
    });
    return { pollen, leaves, gulls, star, shoot, out: () => k };
  })();
  UI.ambientLife = ambientLife;
  setTimeout(() => { if (window.__dbg) __dbg.post = () => ({ ao: inkMat.uniforms.ao.value, cloudSh: +inkMat.uniforms.cloudSh.value.toFixed(3), paint: inkMat.uniforms.paint.value }); }, 0);   // (020's contact shading and cloud shadows)
  setTimeout(() => { if (window.__dbg) __dbg.ambient = () => ({ k: +ambientLife.out().toFixed(2), pollen: ambientLife.pollen.mesh.visible, leaves: ambientLife.leaves.mesh.visible, gulls: ambientLife.gulls.mesh.visible, star: ambientLife.star.mesh.visible, stars: ambientLife.star.seen, shoot: ahead => ambientLife.shoot(ahead ? camera.getWorldDirection(new THREE.Vector3()) : null) }); }, 0);
