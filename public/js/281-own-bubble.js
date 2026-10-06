  // ================= Your own speech bubble =================
  // Friends' chat already shows in a bubble over their heads (280, renderTag); this is yours, over
  // your own frog, so you see what you said where they see it. The same rules: what you say to
  // everyone (not whispers or commands), and your call (285); it stays a few seconds, longer for
  // longer lines.
  const heroTag = document.createElement('div');
  heroTag.className = 'self'; heroTag.hidden = true;
  ui.tags.appendChild(heroTag);
  const heroSay = { text: null, until: 0 };
  function sayOverHead(text, secs) {
    heroSay.text = text; heroSay.until = performance.now() + 1000 * (secs ?? Math.min(9, 3 + text.length / 12));   // (by the clock: a slow frame rate doesn't keep it up longer)
    heroTag.innerHTML = `<span class="bubble">${esc(text)}</span>`;
    heroTag.hidden = false;
  }
  UI.net.on('chat', m => { if (me && m.id === me.id && m.kind === 'all' && m.text) sayOverHead(m.text); });
  UI.net.on('call', m => { if (me && m.id === me.id) sayOverHead('Hoo-oo!', 3); });
  UI.net.on('welcome', () => { heroSay.text = null; heroTag.hidden = true; });
  const _bv = new THREE.Vector3();
  UI.onFrame(() => {
    if (!heroSay.text) return;
    if (performance.now() > heroSay.until || !hero || !inGame()) { heroSay.text = null; heroTag.hidden = true; return; }
    _bv.set(hero.root.position.x, hero.root.position.y + 2.05, hero.root.position.z).project(camera);   // (as high as friends' bubbles sit)
    if (_bv.z > 1) { heroTag.style.display = 'none'; return; }
    heroTag.style.display = '';
    heroTag.style.transform = `translate(${(_bv.x * .5 + .5) * innerWidth}px,${(-_bv.y * .5 + .5) * innerHeight}px) translate(-50%,-100%)`;
  });
