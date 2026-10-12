  // ---- mob: the Stilled ----
  // Pale, faceless figures drawn as holes in the world: flat colour, marked
  // (alpha 0) so the ink pass leaves them without outlines or shading.
  // (The intro cutscene borrows makeStilled too.)
  const stilledMat = new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(0xE9E1CF) } },
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 col; void main(){ gl_FragColor = vec4(col, 0.); }',
    blending: THREE.NoBlending, depthWrite: false,
  });
  function makeStilled(id) {
    const g = new THREE.Group();
    const part = (geo, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, stilledMat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.renderOrder = 10; g.add(m); return m; };
    part(new THREE.SphereGeometry(.3, 12, 9), 0, 1.62, 0, 1.25, .72, 1);
    for (const sx of [-1, 1]) part(new THREE.SphereGeometry(.11, 8, 6), sx * .19, 1.78, .05);
    part(new THREE.CylinderGeometry(.14, .22, .78, 10), 0, 1.02, 0);
    const arms = [];
    for (const sx of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(sx * .27, 1.31, .06); sh.rotation.set(-.12, 0, sx * .06); g.add(sh);   // (hung from the shoulder, so it can swing)
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(.045, .04, .82, 6), stilledMat); arm.position.y = -.41; arm.renderOrder = 10; sh.add(arm);
      arms.push(sh);
      part(new THREE.CylinderGeometry(.06, .05, .64, 6), sx * .1, .32, 0);
    }
    const head = g.children[0];
    head.rotation.z = (WG.hash2(id, 3) - .5) * .5;   // a head tilted just wrong
    g.userData.stilled = { arms, head, tilt: head.rotation.z };
    scene.add(g);
    return g;
  }
  // Fighting (flag mobfight): winding up, both long arms rise over its head, trembling, its
  // head tipping back; the blow brings them down ahead of it, and they sink slowly back while
  // it stands open ('recover'). Otherwise they hang.
  const STILLED_WIND = .75;   // s (RULES.MOBFIGHT.STILLED.WIND; a grab is a little longer, held at the top)
  function poseStilled(m, dt, now) {
    const u = m.mesh.userData.stilled; if (!u) return;
    const t = (now - m.stateAt) / 1000;
    let lift = 0, shake = 0;
    if (m.state === 'windup') { lift = -2.7 * (1 - Math.pow(1 - Math.min(1, t / STILLED_WIND), 3)); shake = t > STILLED_WIND * .6 ? Math.sin(now / 22 + m.id) * .06 : 0; }
    else if (m.state === 'recover') lift = t < .1 ? -2.7 + 1.3 * (t / .1) : -1.4 * Math.max(0, 1 - (t - .1) / .9);
    const k = 1 - Math.exp(-dt * (m.state === 'recover' ? 40 : 14));
    u.arms.forEach((a, i) => { a.rotation.x += (-.12 + lift + shake * (i ? 1 : -1) - a.rotation.x) * k; a.rotation.z += ((i ? 1 : -1) * (lift ? .22 : .06) - a.rotation.z) * k; });
    u.head.rotation.x += ((m.state === 'windup' ? -.35 : m.state === 'recover' ? .25 : 0) - u.head.rotation.x) * k;
  }
  UI.mobs.register('stilled', { make: makeStilled, pose: poseStilled });
