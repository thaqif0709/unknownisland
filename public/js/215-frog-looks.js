  // ================= Making your frog (flag looks) =================
  // Right after signing up (and from "Change your look" on the screen before the island): pick
  // your frog's skin, eyes and cloak from RULES.LOOKS, watching it turn in a little preview of
  // its own. Saved on your account (POST /api/look); everyone sees it (`look` in welcome and
  // join, 120-castaways.js lookFor). Until you pick, you're the green frog in a cloak chosen by
  // your number, as before.
  (() => {
  const L = RULES.LOOKS, rows = { skin: ['lkSkin', L.SKIN], eyes: ['lkEyes', L.EYES], cloak: ['lkCloak', L.CLOAK] };
  let pick = null, prev = null;
  // a swatch's name; a colour from the wheel is named after the swatch nearest it ("Moss-ish")
  const near = (list, c) => {
    const d = v => ((v >> 16) - (c >> 16)) ** 2 + ((v >> 8 & 255) - (c >> 8 & 255)) ** 2 + ((v & 255) - (c & 255)) ** 2;
    return list.reduce((a, b) => d(b[0]) < d(a[0]) ? b : a);
  };
  const nameOf = (list, c) => { const f = list.find(([v]) => v === c); return f ? f[1] : near(list, c)[1] + '-ish'; };
  const inList = (list, c) => list.some(([v]) => v === c);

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

  // ---- the swatches, and the colour wheel for a colour of your own ----
  function render() {
    for (const [key, [id, list]] of Object.entries(rows)) {
      const box = $(id);
      if (!box.children.length) {
        for (const [c, name] of list) {
          const b = document.createElement('button');
          b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', name); b.title = name;
          b.style.background = hex(c); b.dataset.c = c;
          b.addEventListener('click', () => { pick[key] = c; closeWheel(); render(); showFrog(); });
          box.appendChild(b);
        }
        const w = document.createElement('button');
        w.type = 'button'; w.className = 'own'; w.setAttribute('role', 'radio'); w.setAttribute('aria-label', 'Your own colour'); w.title = 'Your own colour (colour wheel)';
        w.addEventListener('click', () => openWheel(key));
        box.appendChild(w);
      }
      const own = !inList(list, pick[key]);
      for (const b of box.children) b.setAttribute('aria-checked', String(b.classList.contains('own') ? own : +b.dataset.c === pick[key]));
      box.lastChild.style.setProperty('--own', own ? hex(pick[key]) : 'transparent');
      box.lastChild.setAttribute('aria-expanded', String(wheel.key === key));
    }
    $('lookName').textContent = `${nameOf(L.SKIN, pick.skin)} skin, ${nameOf(L.EYES, pick.eyes).toLowerCase()} eyes, a ${nameOf(L.CLOAK, pick.cloak).toLowerCase()} cloak`;
  }
  // The wheel: hue round it, strength out from the middle (up to WHEEL.SAT_MAX), and a slider for
  // how light (WHEEL.LIGHT_MIN..MAX), so every colour it gives is one the island takes
  // (WG.wheelColourOk). It opens under the row it's for; dragging changes the frog as you go.
  const W = L.WHEEL, wheel = { key: null, h: 0, s: .5, l: .5 };
  const wheelBox = $('lookWheel'), wcv = $('lkWheel'), wctx = wcv.getContext('2d'), wl = $('lkLight');
  wl.min = W.LIGHT_MIN; wl.max = W.LIGHT_MAX; wl.step = .01;
  const col = new THREE.Color();
  const wheelColour = () => col.setHSL(wheel.h, wheel.s, wheel.l).getHex();
  function drawWheel() {
    const n = wcv.width, r = n / 2, img = wctx.createImageData(n, n), d = img.data;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = x + .5 - r, dy = y + .5 - r, k = Math.hypot(dx, dy) / (r - 1), i = (y * n + x) * 4;
      if (k > 1) continue;
      col.setHSL((Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1, k * W.SAT_MAX, wheel.l);
      d[i] = col.r * 255; d[i + 1] = col.g * 255; d[i + 2] = col.b * 255; d[i + 3] = 255;
    }
    wctx.putImageData(img, 0, 0);
    const a = wheel.h * Math.PI * 2, k = wheel.s / W.SAT_MAX * (r - 1), mx = r + Math.cos(a) * k, my = r + Math.sin(a) * k;
    wctx.lineWidth = 3; wctx.strokeStyle = '#2B211F'; wctx.beginPath(); wctx.arc(mx, my, 7, 0, Math.PI * 2); wctx.stroke();
    wctx.lineWidth = 2; wctx.strokeStyle = '#FBF4E3'; wctx.beginPath(); wctx.arc(mx, my, 4.5, 0, Math.PI * 2); wctx.stroke();
    const hs = `${Math.round(wheel.h * 360)} ${Math.round(wheel.s * 100)}%`;   // (the slider shows this colour, dark to light)
    wl.style.background = `linear-gradient(to right, hsl(${hs} ${W.LIGHT_MIN * 100}%), hsl(${hs} ${(W.LIGHT_MIN + W.LIGHT_MAX) * 50}%), hsl(${hs} ${W.LIGHT_MAX * 100}%))`;
  }
  function applyWheel() { pick[wheel.key] = wheelColour(); drawWheel(); render(); showFrog(); }
  function openWheel(key) {
    if (wheel.key === key) return closeWheel();
    wheel.key = key;
    // start from the colour it has now, brought inside what the wheel can give
    const hsl = {}; col.setHex(pick[key]).getHSL(hsl);
    wheel.h = hsl.h; wheel.s = Math.min(hsl.s, W.SAT_MAX); wheel.l = Math.min(W.LIGHT_MAX, Math.max(W.LIGHT_MIN, hsl.l)); wl.value = wheel.l;
    $(rows[key][0]).closest('.lookRow').after(wheelBox);
    wheelBox.hidden = false; wheelBox.setAttribute('aria-label', `Your own ${key === 'eyes' ? 'eye' : key} colour`);
    drawWheel(); render();   // (the colour only changes when you touch the wheel)
  }
  function closeWheel() { if (!wheel.key) return; wheel.key = null; wheelBox.hidden = true; render(); }
  const wheelAt = e => {
    const b = wcv.getBoundingClientRect(), dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2;
    wheel.h = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1; wheel.s = Math.min(1, Math.hypot(dx, dy) / (b.width / 2)) * W.SAT_MAX;
    applyWheel();
  };
  wcv.addEventListener('pointerdown', e => { wcv.setPointerCapture(e.pointerId); wheelAt(e); });
  wcv.addEventListener('pointermove', e => { if (wcv.hasPointerCapture(e.pointerId)) wheelAt(e); });
  wcv.addEventListener('keydown', e => {   // arrows: round the wheel, and in or out
    const k = { ArrowLeft: [-1 / 72, 0], ArrowRight: [1 / 72, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] }[e.key];
    if (!k) return;
    e.preventDefault();
    wheel.h = (wheel.h + k[0] + 1) % 1; wheel.s = Math.max(0, Math.min(W.SAT_MAX, wheel.s + k[1] * W.SAT_MAX));
    applyWheel();
  });
  wl.addEventListener('input', () => { wheel.l = +wl.value; applyWheel(); });
  $('lkWheelDone').addEventListener('click', closeWheel);

  const any = list => list[(Math.random() * list.length) | 0][0];
  $('lookRandom').addEventListener('click', () => { closeWheel(); pick = { skin: any(L.SKIN), eyes: any(L.EYES), cloak: any(L.CLOAK) }; render(); showFrog(); });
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
  function close() { closeWheel(); if (prev) prev.on = false; }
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
    wheel: () => ({ ...wheel, colour: wheel.key ? wheelColour() : null }),
  };
  })();
