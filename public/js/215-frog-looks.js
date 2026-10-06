  // ================= Making your frog (flag looks) =================
  // Right after signing up (and from "Change your look" on the screen before the island): pick
  // your frog's skin, eyes and cloak from RULES.LOOKS, watching it turn in a little preview of
  // its own. Saved on your account (POST /api/look); everyone sees it (`look` in welcome and
  // join, 120-castaways.js lookFor). Until you pick, you're the green frog in a cloak chosen by
  // your number, as before.
  (() => {
  const L = RULES.LOOKS, rows = { skin: ['lkSkin', L.SKIN], eyes: ['lkEyes', L.EYES], cloak: ['lkCloak', L.CLOAK] };
  let pick = null, prev = null;
  const nameOf = (list, c) => (list.find(([v]) => v === c) || [, ''])[1];

  // ---- the preview: its own small renderer, the frog turning slowly ----
  function startPreview() {
    const canvas = $('lookPrev');
    if (!prev) {
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 50);
      s.add(new THREE.HemisphereLight(0xFFF6E0, 0x8A7A66, .9));
      const sunL = new THREE.DirectionalLight(0xFFFFFF, .8); sunL.position.set(2, 4, 3); s.add(sunL);
      cam.position.set(0, 1.05, 3.8); cam.lookAt(0, .9, 0);   // (the whole frog, hood to toes, even in the short phone preview)
      prev = { renderer, scene: s, cam, av: null, on: false, spin: .5 };
    }
    prev.on = true;
    const loop = () => {
      if (!prev.on) return;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (w && (canvas.width !== Math.round(w * devicePixelRatio) || canvas.height !== Math.round(h * devicePixelRatio))) {
        prev.renderer.setPixelRatio(devicePixelRatio); prev.renderer.setSize(w, h, false); prev.cam.aspect = w / h; prev.cam.updateProjectionMatrix();
      }
      prev.spin += .012;
      if (prev.av) prev.av.root.rotation.y = Math.sin(prev.spin) * .9;
      prev.renderer.render(prev.scene, prev.cam);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  function showFrog() {
    if (!prev) return;
    if (prev.av) prev.scene.remove(prev.av.root);
    const av = makeCastaway(pick);
    scene.remove(av.root);   // (makeCastaway puts it in the island's scene)
    prev.scene.add(av.root);
    prev.av = av;
  }

  // ---- the swatches ----
  function render() {
    for (const [key, [id, list]] of Object.entries(rows)) {
      const box = $(id);
      if (!box.children.length) {
        for (const [c, name] of list) {
          const b = document.createElement('button');
          b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', name); b.title = name;
          b.style.background = hex(c); b.dataset.c = c;
          b.addEventListener('click', () => { pick[key] = c; render(); showFrog(); });
          box.appendChild(b);
        }
      }
      for (const b of box.children) b.setAttribute('aria-checked', String(+b.dataset.c === pick[key]));
    }
    $('lookName').textContent = `${nameOf(L.SKIN, pick.skin)} skin, ${nameOf(L.EYES, pick.eyes).toLowerCase()} eyes, a ${nameOf(L.CLOAK, pick.cloak).toLowerCase()} cloak`;
  }
  const any = list => list[(Math.random() * list.length) | 0][0];
  $('lookRandom').addEventListener('click', () => { pick = { skin: any(L.SKIN), eyes: any(L.EYES), cloak: any(L.CLOAK) }; render(); showFrog(); });
  $('lookDone').addEventListener('click', async () => {
    const btn = $('lookDone');
    btn.disabled = true; $('lookErr').textContent = '';
    try {
      const r = await api('/api/look', pick);
      if (r.status === 401) { close(); return showAuth(); }
      if (!r.ok) { $('lookErr').textContent = r.data.error || 'That didn’t save. Try again.'; return; }
      me.look = r.data.look;
      close();
      showReady();
    } catch (e) {
      $('lookErr').textContent = 'Couldn’t reach the island. Check your connection.';
    } finally { btn.disabled = false; }
  });
  function close() { if (prev) prev.on = false; }
  $('changeLook').addEventListener('click', () => UI.frogLook.open(false));

  UI.frogLook = {   // (not UI.looks: that's the model kit, 114-item-looks.js)
    // fresh: just signed up
    open(fresh) {
      pick = { ...(me.look || lookFor(me.id)) };
      $('lookText').textContent = fresh ? 'Make your frog. It’s how your friends will know you out there.' : 'Change your frog. Friends see it the next time you go out to the island.';
      showView('vLook', fresh ? 'Your frog' : 'Your look');
      render();
      startPreview();
      showFrog();
      $('lookDone').focus({ preventScroll: true });
    },
    get pick() { return pick; },   // (for tests)
  };
  })();
