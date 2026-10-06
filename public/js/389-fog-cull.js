  // ================= Out of sight in the fog =================
  // Past the fog's far edge everything is drawn in the fog's own colour, so a tree or a rock out
  // there can't be seen, yet it costs as much to draw as one up close (on the Landing that was
  // nearly half of every frame's draw calls). Every other frame, each small or medium thing in the
  // scene (under CULL.MAX_R across) that sits wholly past the fog, plus a margin, is moved out of
  // the camera's layer; it comes back as soon as it's nearer. The ground, the sea and anything big
  // always stay (against the sky, fogged hills still show), and nothing's own `visible` is touched.
  // Below High, small details (flowers: `userData.cullAt`, in m) go sooner, once wholly past that.
  (() => {
  const CULL = { MAX_R: 40, MARGIN: 10, LAYER: 1 };
  const box = new THREE.Box3(), sph = new THREE.Sphere(), inv = new THREE.Matrix4(), v = new THREE.Vector3();
  let frame = 0, culled = 0;
  // Where (in its own space) and how big a thing is, worked out the first time it's seen.
  function measure(o) {
    o.updateMatrixWorld(true);
    box.setFromObject(o);
    if (box.isEmpty()) return (o.userData.cull = { skip: true });
    box.getBoundingSphere(sph);
    if (sph.radius > CULL.MAX_R) return (o.userData.cull = { skip: true });
    const s = o.matrixWorld.getMaxScaleOnAxis() || 1;
    return (o.userData.cull = { c: sph.center.clone().applyMatrix4(inv.copy(o.matrixWorld).invert()), r: sph.radius / s + 2, off: false });
  }
  function setOff(o, cu, off) {
    cu.off = off;
    o.traverse(m => { if (m.isMesh || m.isPoints || m.isLine || m.isSprite) m.layers.set(off ? CULL.LAYER : 0); });
  }
  UI.onFrame(() => {
    if ((frame++ & 1) || !scene.fog) return;
    const far = scene.fog.far + CULL.MARGIN, cam = camera.position, high = prefs.quality === 'high';
    let n = 0;
    for (const o of scene.children) {
      if (o.isLight || o.isCamera || o.isInstancedMesh || !o.frustumCulled || o.userData.noCull) continue;   // (instanced things and the like cull themselves: their template's bounds aren't theirs)
      const cu = o.userData.cull || measure(o);
      if (cu.skip) continue;
      v.copy(cu.c).applyMatrix4(o.matrixWorld);
      const off = v.distanceTo(cam) - cu.r * o.matrixWorld.getMaxScaleOnAxis() > (!high && o.userData.cullAt ? Math.min(far, o.userData.cullAt) : far);
      if (off !== cu.off) setOff(o, cu, off);
      if (off) n++;
    }
    culled = n;
  });
  UI.fogCull = { get culled() { return culled; } };   // (for tests and the console)
  })();
