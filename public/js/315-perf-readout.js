  // ================= How it's running (Settings: "Show how the game is running") =================
  // A small line at the top of the screen, refreshed twice a second: frames a second (and the
  // slowest frame in that half second), draws and triangles a frame, the resolution it's drawing
  // at (Auto and Low lower it when frames come slowly: DYN above) and the quality setting. For
  // telling, on a real phone, what's slow there.
  (() => {
  const el = document.createElement('div');
  el.id = 'perf'; el.className = 'perf'; el.hidden = true; el.setAttribute('aria-live', 'off');
  document.body.appendChild(el);
  const box = $('perfShow');
  let on = false, frames = 0, worst = 0, last = performance.now(), since = last, calls = 0, tris = 0;
  function show(v) {
    on = v; el.hidden = !v;
    renderer.info.autoReset = !v && !window.__dbg;   // (counted over the whole frame: several passes)
    if (v) renderer.info.reset();
    frames = worst = calls = tris = 0; since = last = performance.now();
  }
  box.checked = !!prefs.perf;
  box.addEventListener('change', e => { prefs.perf = e.target.checked; savePrefs(); show(prefs.perf); });
  UI.onFrame(() => {
    if (!on) return;
    const now = performance.now();
    worst = Math.max(worst, now - last); last = now; frames++;
    if (!window.__dbg) { calls += renderer.info.render.calls; tris += renderer.info.render.triangles; renderer.info.reset(); }   // (?debug resets it itself, each frame)
    if (now - since < 500) return;
    const fps = frames * 1000 / (now - since), q = prefs.quality === 'high' ? 'High' : prefs.quality === 'low' ? 'Low' : lowGfx ? 'Auto (Low)' : fxCut ? `Auto (lighter ${fxCut})` : 'Auto';
    const drawn = window.__dbg ? '' : ` · ${Math.round(calls / frames)} draws · ${Math.round(tris / frames / 1000)}k tris`;
    el.textContent = `${Math.round(fps)} fps · slowest ${Math.round(worst)} ms${drawn} · ${Math.round(PR / fullPR * 100)}% res · ${q} · ${gpuShort}`;
    frames = worst = calls = tris = 0; since = now;
  });
  show(!!prefs.perf);
  })();
  // The graphics card, shortened for the perf line ("ANGLE (NVIDIA, NVIDIA GeForce GTX 1070 Direct3D11 ...)": "GeForce GTX 1070").
  const gpuShort = gpuSoftware ? 'NO GRAPHICS CARD (software)' : (() => {
    const inner = (/^ANGLE \((?:[^,]*), ([^,]*)/.exec(gpuName) || [, gpuName])[1];   // ("ANGLE (vendor, the card ..., D3D11)")
    return inner.replace(/\s*(Direct3D|OpenGL|vs_|ps_|\(0x).*$/i, '').replace(/^NVIDIA |\(R\)|\(TM\)/g, '').trim().slice(0, 40) || 'graphics card unknown';
  })();
  // Drawn without the graphics card: say so, once a visit, with how to fix it (not in the browser
  // tests, which always draw in software).
  if (gpuSoftware && !navigator.webdriver) {
    const note = document.createElement('div');
    note.className = 'gpuNote'; note.setAttribute('role', 'alert');
    note.innerHTML = `<b>The game is running without your graphics card</b>, so it will be slow (a few frames a second) on any computer. ` +
      `Your browser has hardware acceleration switched off, or has blocked the graphics card. In Chrome or Edge: Settings &rarr; System &rarr; turn on ` +
      `<i>Use graphics acceleration when available</i>, then restart the browser. (Drawing with: ${esc(gpuName || 'unknown')}.) <button type="button">OK</button>`;
    const css = document.createElement('style');
    css.textContent = `.gpuNote{position:fixed;left:50%;top:max(12px,env(safe-area-inset-top));transform:translateX(-50%);z-index:60;max-width:min(640px,calc(100vw - 32px));background:#F4ECD8;color:#2B211F;border:3px solid #2B211F;border-radius:14px;padding:10px 14px;font:500 14px/1.45 sans-serif;box-shadow:0 4px 0 #2B211F}
.gpuNote button{margin-left:8px;font:600 13px sans-serif;padding:3px 12px;border-radius:999px;border:2px solid #2B211F;background:#FFD27A;cursor:pointer}`;
    document.head.appendChild(css); document.body.appendChild(note);
    note.querySelector('button').addEventListener('click', () => note.remove());
  }
