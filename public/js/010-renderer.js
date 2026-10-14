  // ================= Renderer =================
  // Most of the island never moves, yet three.js rebuilds every object's matrix every frame (and
  // then every child's under it). Here an object's matrix is only rebuilt when its position,
  // rotation or scale actually changed since the last time, and only then are its children's
  // world matrices worked out again: the same result, without the work for what stood still.
  // Moving an object to a new parent rebuilds it once (`add`). Hidden things (a tree's unused
  // levels of detail, its shadow shapes, a picked bush's berries) aren't walked at all: they're
  // marked to be worked out afresh the moment they're shown again.
  (() => {
    const O = THREE.Object3D.prototype, add = O.add;
    O.updateMatrixWorld = function (force) {
      if (this.matrixAutoUpdate) this.updateMatrix();
      if (this.matrixWorldNeedsUpdate || force) {
        if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
        this.matrixWorldNeedsUpdate = false;
        force = true;
      }
      const ch = this.children;
      for (let i = 0, l = ch.length; i < l; i++) {
        const c = ch[i];
        if (c.visible) c.updateMatrixWorld(force);
        else if (c._mc) c._mc[0] = NaN;   // (hidden: skipped, and rebuilt once it's shown)
      }
    };
    O.updateMatrix = function () {
      const p = this.position, q = this.quaternion, s = this.scale;
      let c = this._mc;
      if (c && c[0] === p.x && c[1] === p.y && c[2] === p.z && c[3] === q._x && c[4] === q._y && c[5] === q._z && c[6] === q._w && c[7] === s.x && c[8] === s.y && c[9] === s.z) return;
      if (!c) c = this._mc = new Float64Array(10);
      c[0] = p.x; c[1] = p.y; c[2] = p.z; c[3] = q._x; c[4] = q._y; c[5] = q._z; c[6] = q._w; c[7] = s.x; c[8] = s.y; c[9] = s.z;
      this.matrix.compose(p, q, s);
      this.matrixWorldNeedsUpdate = true;
    };
    // Every node's world matrix under `o`, hidden ones too (the patched walk above skips those).
    const fullUpdate = (o, pw) => {
      o.updateMatrix();
      if (pw) o.matrixWorld.multiplyMatrices(pw, o.matrix); else o.matrixWorld.copy(o.matrix);
      o.matrixWorldNeedsUpdate = false;
      for (const c of o.children) fullUpdate(c, o.matrixWorld);
    };
    const frozenUpdate = function (force) {
      if (this.matrixAutoUpdate) this.updateMatrix();
      if (!force && !this.matrixWorldNeedsUpdate) return;   // (it hasn't moved: nothing under it has either)
      fullUpdate(this, this.parent && this.parent.matrixWorld);
    };
    // A world object whose parts never move on their own (they may be shown and hidden): walked as
    // one thing, its parts only worked out again when it moves. Not one with animated parts.
    window.freezeParts = root => {
      let animated = false;
      root.traverse(n => { if (n.userData.animated) animated = true; });
      if (animated) return false;
      fullUpdate(root, root.parent && root.parent.matrixWorld);
      root.updateMatrixWorld = frozenUpdate;
      return true;
    };
    O.add = function (...objs) {
      for (const o of objs) if (o && o._mc) o._mc[0] = NaN;   // (a new parent: its world matrix must be worked out again)
      return add.apply(this, objs);
    };
  })();
  const stage = document.getElementById('stage');
  const coarse = matchMedia('(pointer: coarse)').matches;
  // No WebGL at all (switched off, or a very old browser): say so on the page before the game stops.
  if (!(() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })()) {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-items:center;background:#F4ECD8;color:#2B211F;font:500 16px/1.5 sans-serif;padding:24px;text-align:center';
    d.innerHTML = '<div style="max-width:520px"><h2 style="margin:0 0 8px">Your browser can\'t draw 3D</h2>Unknown Island needs WebGL, and this browser has it switched off or doesn\'t have it. Turn on <b>graphics acceleration</b> in your browser\'s settings (in Chrome or Edge: Settings &rarr; System), restart it, and come back; or try another up-to-date browser.</div>';
    document.body.appendChild(d);
  }
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });   // (on a computer with two graphics chips, the strong one)
  // Which graphics card the browser draws with (the perf line shows it, 315). With hardware
  // acceleration off, or the card blocked by the browser, WebGL is drawn on the processor instead
  // ("SwiftShader", "llvmpipe", "Microsoft Basic Render"): a few frames a second on any computer.
  const gpuName = (() => { try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch (e) { return ''; } })();
  // ...and the browser's own word on it: a context that must not be slow is refused when WebGL would
  // be drawn in software or on a blocked card (failIfMajorPerformanceCaveat), whatever it's called.
  const gpuSoftware = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpuName) || (() => {
    try { const c = document.createElement('canvas'), o = { failIfMajorPerformanceCaveat: true }; return !(c.getContext('webgl2', o) || c.getContext('webgl', o)); } catch (e) { return false; }
  })();
  let PR = Math.min(window.devicePixelRatio || 1, 1.5);   // (at most 1.5x the screen's pixels: the ink look needs no more; lowered by the Low graphics setting)
  renderer.setPixelRatio(PR);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;   // (the loop asks for it once a frame, before the colour pass: 390-loop.js)
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.autoUpdate = false;   // (the loop updates every object's place once a frame, not once per pass: 390-loop.js)
  scene.fog = new THREE.Fog(0xEFE3C8, 50, 125);
  const camera = new THREE.PerspectiveCamera(55, 1, .1, 400);

