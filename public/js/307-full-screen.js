  // ================= Full screen =================
  // Settings' "Full screen" fills the whole screen with the island: no address bar, tabs or
  // status bar (the Fullscreen API: computers, Android, iPad). Browsers only allow it from a tap or
  // click, so with it on, the game asks again on your next tap after a reload, or after
  // the game was put away and brought back. An iPhone can't do this from a page at all: the settings say to add the game
  // to the home screen instead (manifest.webmanifest and the apple- tags in index.html), which
  // opens it with no Safari bars.
  const fsEl = document.documentElement;
  const fsCan = !!(fsEl.requestFullscreen || fsEl.webkitRequestFullscreen);
  const fsNow = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const fsApp = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
  function fsEnter() {
    if (!fsCan || fsNow()) return;
    try {
      const p = fsEl.requestFullscreen ? fsEl.requestFullscreen({ navigationUI: 'hide' }) : fsEl.webkitRequestFullscreen();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }
  function fsLeave() {
    if (!fsNow()) return;
    try { const p = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }
  const fsBox = $('fullscreen');
  function fsShow() {
    $('fsRow').hidden = !fsCan || fsApp();   // (already an app on the home screen: nothing to switch)
    $('fsNote').hidden = fsCan || fsApp();
    fsBox.checked = fsNow();
  }
  fsBox.addEventListener('change', () => {
    prefs.fullscreen = fsBox.checked; savePrefs(); fsWant = fsBox.checked;
    if (fsBox.checked) fsEnter(); else fsLeave();
  });
  // It comes back by itself (on the next tap or click) only after the game was reloaded or put
  // away and brought back; leaving it on purpose (Esc, the back gesture) keeps it off until then.
  let fsWant = !!prefs.fullscreen, fsWas = false;
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => {
    if (fsWas && !fsNow() && document.visibilityState === 'visible') fsWant = false;
    fsWas = fsNow(); fsShow();
  }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && prefs.fullscreen) fsWant = true; });
  ['pointerup', 'keydown'].forEach(ev => window.addEventListener(ev, e => {
    if (!fsWant || !prefs.fullscreen || fsNow() || (ev === 'keydown' && e.key === 'Escape')) return;
    if (e.target && e.target.id === 'fullscreen') return;   // (the box itself decides)
    fsEnter();
  }, true));
  fsShow();
  UI.net.on('welcome', fsShow);
