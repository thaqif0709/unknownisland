  // ================= Music (S9, flag settlement) =================
  // Everything you hear is made here, no sound files: a plucked lute, a piano, a seed shaker and a
  // log drum, from oscillators and filtered noise (350-dread-sounds.js's Sound.ctx). The server says
  // who has what (server/systems/music.js): `music` in the village message (Reed has his lute back,
  // the piano is built, who's at it) and `note` messages (a note someone near you played).
  // - Reed plays when the server has him in his 'play' pose and he has something to play: his tunes,
  //   on the lute or (sitting at it) the piano, each from a little song book below.
  // - The piano: sit on its bench (V) and press E, and a keyboard comes up: two octaves on the keys
  //   (A S D F G H J K L ; ' white, W E T Y U O P black; Z and X shift the octave), or tap/click it.
  //   Every note goes to the server, which passes it to everyone near.
  // - An instrument in your hand (lute, seed shaker, log drum): click to play it (392-combat.js lets
  //   the click through), right-click for another note.
  // - A celebration (the villagers dancing): sparks fly up from the fire.
  const musOn = () => WG.feature('settlement');
  const MU = () => RULES.SETTLEMENT.MUSIC;
  const music = { view: null };
  UI.net.on('welcome', m => { music.view = m.village && m.village.music || null; });
  UI.net.on('village', m => { music.view = m.music || null; });

  // ---- the synth ----
  const freq = midi => 440 * Math.pow(2, (midi - 69) / 12);
  function out(vol, x, z) {   // a gain (by distance), panned toward where the sound is, into the speakers
    const c = Sound.ctx, g = c.createGain(); g.gain.value = vol;
    if (x != null && c.createStereoPanner) {
      const p = c.createStereoPanner(), a = Math.atan2(x - camera.position.x, z - camera.position.z) - Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
      p.pan.value = Math.max(-.8, Math.min(.8, -Math.sin(a))); g.connect(p); p.connect(c.destination);
    } else g.connect(c.destination);
    return g;
  }
  const loud = (x, z) => (x == null ? 1 : Math.max(0, 1 - Math.hypot(x - px, z - pz) / MU().HEAR) ** 1.4);
  const ready = () => { if (!Sound.ctx || prefs.sounds === false) return false; if (Sound.ctx.state === 'suspended') Sound.ctx.resume(); return true; };
  const SYN = {
    // a piano: a few partials, a hammer's click, a long fading tail (shorter up high)
    piano(midi, t, vol, x, z) {
      const c = Sound.ctx, f = freq(midi), len = Math.max(.9, 3.2 - (midi - 48) * .05), o = out(vol * .22, x, z);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, f * 7); lp.connect(o);
      [[1, 1], [2, .45], [3, .22], [4, .1], [5.03, .05]].forEach(([h, g], k) => {
        const os = c.createOscillator(), gn = c.createGain(); os.type = k ? 'sine' : 'triangle'; os.frequency.value = f * h; os.detune.value = (k % 2 ? 3 : -2);
        gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(g, t + .006); gn.gain.exponentialRampToValueAtTime(g * .35, t + .25); gn.gain.exponentialRampToValueAtTime(.0001, t + len / (1 + k * .4));
        os.connect(gn); gn.connect(lp); os.start(t); os.stop(t + len + .1);
      });
      if (Sound.noise) { const n = c.createBufferSource(), hp = c.createBiquadFilter(), gn = c.createGain(); n.buffer = Sound.noise; hp.type = 'bandpass'; hp.frequency.value = 2500; gn.gain.setValueAtTime(.12, t); gn.gain.exponentialRampToValueAtTime(.0001, t + .03); n.connect(hp); hp.connect(gn); gn.connect(o); n.start(t, Math.random() * .5, .05); }
    },
    // a plucked string: bright at first, the brightness falling away fast
    lute(midi, t, vol, x, z) {
      const c = Sound.ctx, f = freq(midi), o = out(vol * .2, x, z), os = c.createOscillator(), lp = c.createBiquadFilter(), gn = c.createGain();
      os.type = 'sawtooth'; os.frequency.value = f; lp.type = 'lowpass'; lp.Q.value = 2;
      lp.frequency.setValueAtTime(f * 12, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + .35);
      gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(1, t + .004); gn.gain.exponentialRampToValueAtTime(.0001, t + 1.3);
      os.connect(lp); lp.connect(gn); gn.connect(o); os.start(t); os.stop(t + 1.4);
    },
    // seeds rattling in a coconut
    seed_shaker(n, t, vol, x, z) {
      if (!Sound.noise) return;
      const c = Sound.ctx, o = out(vol * .3, x, z), len = n ? .22 : .09;
      for (let i = 0; i < (n ? 3 : 1); i++) {
        const src = c.createBufferSource(), hp = c.createBiquadFilter(), gn = c.createGain(), t0 = t + i * .05;
        src.buffer = Sound.noise; hp.type = 'highpass'; hp.frequency.value = 4500; gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(1, t0 + .01); gn.gain.exponentialRampToValueAtTime(.0001, t0 + len);
        src.connect(hp); hp.connect(gn); gn.connect(o); src.start(t0, Math.random() * .5, len + .05);
      }
    },
    // a hollow log: a thump that drops in pitch
    log_drum(n, t, vol, x, z) {
      const c = Sound.ctx, o = out(vol * .5, x, z), os = c.createOscillator(), gn = c.createGain(), f0 = n ? 260 : 130;
      os.type = 'sine'; os.frequency.setValueAtTime(f0, t); os.frequency.exponentialRampToValueAtTime(f0 * .55, t + .25);
      gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(1, t + .005); gn.gain.exponentialRampToValueAtTime(.0001, t + .45);
      os.connect(gn); gn.connect(o); os.start(t); os.stop(t + .5);
    },
  };
  const BASE = { piano: 48, lute: 52 };   // what a note number (0-36) means, as a midi note
  function sound(i, n, x, z, vol = 1, t) {
    if (!ready() || !SYN[i]) return;
    const v = vol * loud(x, z); if (v <= .01) return;
    const at = t || Sound.ctx.currentTime;
    if (BASE[i] != null) SYN[i](BASE[i] + n, at, v, x, z); else SYN[i](n, at, v, x, z);
  }
  function floatNote(x, y, z) {   // a ♪ drifting up (399-villagers.js moves and fades them)
    if (typeof villNotes === 'undefined') return;
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex, transparent: true, depthWrite: false }));
    m.scale.setScalar(.3); m.position.set(x + (Math.random() - .5) * .4, y, z + (Math.random() - .5) * .4);
    scene.add(m); noInk.add(m); villNotes.push({ m, t: 0, dx: (Math.random() - .5) * .25 });
  }
  UI.net.on('note', m => {
    if (!musOn()) return;
    sound(m.i, m.n, m.x, m.z);
    if (Math.random() < .5) floatNote(m.x, groundAt(m.x, m.z) + (m.i === 'piano' ? 2 : 1.8), m.z);
  });

  // ---- Reed's song book: [semitones from middle C, beats] for the tune, a chord a bar under it ----
  const SONGS = {
    evening: { bpm: 84, tune: [[4, 1], [7, 1], [9, 2], [7, 1], [4, 1], [2, 2], [0, 1], [2, 1], [4, 1], [7, 1], [4, 3], [-1, 1], [0, 1], [4, 1], [7, 2], [9, 1], [12, 1], [9, 2], [7, 1], [4, 1], [2, 1], [4, 1], [0, 4]],
      chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]] },
    tide: { bpm: 76, tune: [[0, 1], [2, 1], [4, 1], [7, 1], [9, 2], [7, 2], [4, 1], [2, 1], [0, 1], [2, 1], [4, 4], [7, 1], [9, 1], [12, 2], [14, 1], [12, 1], [9, 2], [7, 1], [9, 1], [7, 1], [4, 1], [2, 4]],
      chords: [[-7, -3, 0], [0, 4, 7], [-5, -1, 2], [-3, 0, 4]] },
    rain: { bpm: 70, tune: [[9, 2], [12, 1], [11, 1], [9, 2], [7, 2], [5, 1], [4, 1], [2, 2], [4, 4], [9, 2], [12, 1], [14, 1], [16, 2], [14, 1], [12, 1], [11, 2], [9, 4]],
      chords: [[-3, 0, 4], [-7, -3, 0], [0, 4, 7], [-5, -1, 2]] },
    party: { bpm: 132, tune: [[0, .5], [4, .5], [7, .5], [12, .5], [7, .5], [4, .5], [7, 1], [5, .5], [9, .5], [12, .5], [9, .5], [7, 1], [4, .5], [7, .5], [11, .5], [14, .5], [12, 2],
      [12, .5], [11, .5], [9, .5], [7, .5], [9, .5], [7, .5], [5, .5], [4, .5], [2, .5], [4, .5], [5, .5], [7, .5], [12, 2]],
      chords: [[0, 4, 7], [-7, -3, 0], [-5, -1, 2], [0, 4, 7]] },
  };
  const LUTE_LAP = { pos: [.05, .95, .45], rot: [0, 0, -1], s: 1.8 };   // where Reed's lute sits on him
  const LUTE_ARMS = { R: [-.6, -.55], L: [-1.2, 0] };   // and his arms on it
  const reed = { song: null, beat: 0, at: 0, rest: 0, chordAt: 0 };
  let reedT = 0;
  UI.onFrame(dt => {
    if (!musOn() || typeof vill === 'undefined') return;
    const v = vill.get('reed'), mv = music.view;
    if (!v || !mv) { reed.song = null; return; }
    const B = VSITE.piano && VSITE.piano.bench, atPiano = !!(mv.piano && B && Math.hypot(v.x - B.x, v.z - B.z) < .4);
    const plays = v.av.root.visible && v.pose === 'play' && (mv.lute || atPiano);
    // the lute when he plays it, across his lap (on his body, so it stays put while he strums); nothing at the piano
    const want = plays && !atPiano;
    if (want && !v.reedLute) { const g = heldModel('lute'), T = LUTE_LAP; g.position.set(...T.pos); g.rotation.set(...T.rot); g.scale.setScalar(T.s); (v.av.body || v.av.root).add(g); v.reedLute = g; }
    if (v.reedLute) v.reedLute.visible = want;
    if (plays && atPiano) {   // both hands on the keys
      const t = elapsed; v.av.armL.rotation.x = -1.2 + Math.sin(t * 9) * .12; v.av.armR.rotation.x = -1.2 + Math.cos(t * 7.5) * .12; v.av.armL.rotation.z = -.35; v.av.armR.rotation.z = .35;
    } else if (plays) {   // the right hand strums over the bowl, the left holds the neck
      const t = elapsed, A = LUTE_ARMS, a = v.av;
      a.armR.rotation.x = A.R[0] + Math.sin(t * 12) * .12; a.armR.rotation.z = A.R[1]; a.armL.rotation.x = A.L[0]; a.armL.rotation.z = A.L[1];
    }
    if (!plays || !Sound.ctx || Math.hypot(v.x - px, v.z - pz) > MU().HEAR) { reed.song = null; return; }
    // the next song, after a little rest between them
    const now = Sound.ctx.currentTime, dancing = [...vill.values()].some(q => q.pose === 'dance');
    if (!reed.song) {
      if (now < reed.rest) return;
      const pick = dancing ? 'party' : env.rain ? 'rain' : ['evening', 'tide'][Math.floor(now / 97) % 2];
      Object.assign(reed, { song: SONGS[pick], name: pick, i: 0, at: now + .2, chordAt: now + .2, bar: 0 });
    }
    // schedule the notes due in the next fifth of a second
    const S = reed.song, beat = 60 / S.bpm, inst = atPiano ? 'piano' : 'lute', base = BASE[inst], vol = .9;
    while (reed.i < S.tune.length && reed.at < now + .2) {
      const [semi, len] = S.tune[reed.i];
      if (reed.at >= now - .05) {
        SYN[inst](60 + semi + (inst === 'lute' ? 0 : 0), reed.at, vol * loud(v.x, v.z), v.x, v.z);
        if (Math.random() < .35) setTimeout(() => floatNote(v.x, (v.av.root.position.y || 0) + 1.7, v.z), Math.max(0, (reed.at - now) * 1000));
      }
      reed.at += len * beat; reed.i++;
    }
    while (reed.chordAt < reed.at && reed.chordAt < now + .2) {   // the left hand (or a strum): a chord each bar
      const ch = S.chords[reed.bar % S.chords.length];
      if (reed.chordAt >= now - .05) ch.forEach((c, k) => SYN[inst](48 + c + 12 * (inst === 'lute' ? 1 : 0), reed.chordAt + (inst === 'lute' ? k * .03 : 0), vol * .45 * loud(v.x, v.z), v.x, v.z));
      reed.chordAt += 4 * beat; reed.bar++;
    }
    if (reed.i >= S.tune.length && reed.at < now) { reed.song = null; reed.rest = now + 3 + Math.random() * 3; }
    void base; void dt;
  });

  // ---- playing the piano yourself ----
  const WHITE = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'];
  const WHITE_N = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17];
  const BLACK = { KeyW: 1, KeyE: 3, KeyT: 6, KeyY: 8, KeyU: 10, KeyO: 13, KeyP: 15 };
  let played = 0;   // (notes you've played, for the tests)
  const piano = { open: false, oct: 1, down: new Set() };   // oct: which octave the A key starts on (0-2: n = oct * 12 + ...)
  const pianoEl = document.createElement('div');
  pianoEl.className = 'panel gone'; pianoEl.id = 'pianoPanel';
  pianoEl.setAttribute('role', 'dialog'); pianoEl.setAttribute('aria-label', 'The village piano');
  const pianoCss = document.createElement('style');
  pianoCss.textContent = `#pianoPanel.panel{background:none;place-items:end center;padding-bottom:calc(env(safe-area-inset-bottom,0px) + 18px);pointer-events:none}
#pianoPanel .pkeys{pointer-events:auto;position:relative;display:flex;background:#3b2a1e;border:3px solid #2B211F;border-radius:12px;padding:10px 10px 12px;box-shadow:0 6px 0 rgba(43,33,31,.35)}
#pianoPanel .pw{position:relative;width:46px;height:170px;margin:0 1px;background:#F4ECD8;border:2px solid #2B211F;border-radius:0 0 7px 7px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:6px;font:700 12px sans-serif;color:#8a7a5a;cursor:pointer;user-select:none;touch-action:none}
#pianoPanel .pb{position:absolute;top:10px;width:30px;height:104px;background:#1d1a19;border:2px solid #2B211F;border-radius:0 0 5px 5px;z-index:2;display:flex;align-items:flex-end;justify-content:center;padding-bottom:5px;font:700 10px sans-serif;color:#9a8a6a;cursor:pointer;user-select:none;touch-action:none}
#pianoPanel .on{background:#F2C14E!important}
#pianoPanel .pbar{pointer-events:auto;margin-bottom:8px;display:flex;gap:10px;align-items:center;justify-content:center;background:#F4ECD8;border:2px solid #2B211F;border-radius:10px;padding:5px 12px;font:700 13px sans-serif;color:#2B211F}
#pianoPanel .pbar button{font:700 13px sans-serif;border:2px solid #2B211F;border-radius:8px;background:#fff;padding:2px 10px;cursor:pointer}
#pianoPanel .pwrap{display:flex;flex-direction:column;align-items:center}
@media (max-width:760px){#pianoPanel .pw{width:calc((100vw - 60px) / 11 - 2px);height:130px}#pianoPanel .pb{width:calc((100vw - 60px) / 18);height:80px}}`;
  document.head.appendChild(pianoCss);
  const keyNames = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'"], blackNames = { 1: 'W', 3: 'E', 6: 'T', 8: 'Y', 10: 'U', 13: 'O', 15: 'P' };
  pianoEl.innerHTML = `<div class="pwrap"><div class="pbar"><span>The village piano</span><button type="button" data-oct="-1" aria-label="Octave down">Z ◀</button><span id="pianoOct"></span><button type="button" data-oct="1" aria-label="Octave up">▶ X</button><button type="button" data-close aria-label="Stop playing">Esc: stop</button></div>
    <div class="pkeys">${WHITE_N.map((n, i) => `<div class="pw" data-n="${n}">${keyNames[i]}</div>`).join('')}${Object.entries(blackNames).map(([n, k]) => { const wi = WHITE_N.indexOf(+n - 1); return `<div class="pb" data-n="${n}" style="left:${10 + (wi + 1) * 48 - 16}px">${k}</div>`; }).join('')}</div></div>`;
  document.body.appendChild(pianoEl);
  const octLabel = () => { pianoEl.querySelector('#pianoOct').textContent = `Octave ${piano.oct + 3}`; };
  function pianoPlay(rel) {
    const n = Math.max(0, Math.min(36, piano.oct * 12 + rel));
    sound('piano', n, VSITE.piano.x, VSITE.piano.z, 1);
    if (net) net.send({ t: 'note', i: 'piano', n }); played++;
    const el = pianoEl.querySelector(`[data-n="${rel}"]`); if (el) { el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 160); }
    if (Math.random() < .3) floatNote(VSITE.piano.x, groundAt(VSITE.piano.x, VSITE.piano.z) + 2, VSITE.piano.z);
  }
  UI.panels.register('piano', {
    el: pianoEl,
    onOpen() { piano.open = true; Sound.init(); octLabel(); if (net) net.send({ t: 'piano', on: true }); },
    onClose() { piano.open = false; piano.down.clear(); if (net) net.send({ t: 'piano', on: false }); },
  });
  pianoEl.addEventListener('pointerdown', e => {
    const k = e.target.closest('[data-n]'); if (k) { e.preventDefault(); pianoPlay(+k.dataset.n); return; }
    const o = e.target.closest('[data-oct]'); if (o) { piano.oct = Math.max(0, Math.min(2, piano.oct + +o.dataset.oct)); octLabel(); }
  });
  // while it's open the keys are the piano's, not walking's (caught before the game's own key handling)
  window.addEventListener('keydown', e => {
    if (!piano.open) return;
    if (e.code === 'Escape' || e.code === prefs.binds.sit || e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); UI.panels.close('piano'); return; }
    let rel = null;
    if (WHITE.includes(e.code)) rel = WHITE_N[WHITE.indexOf(e.code)]; else if (BLACK[e.code] != null) rel = BLACK[e.code];
    else if (e.code === 'KeyZ' || e.code === 'KeyX') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { piano.oct = Math.max(0, Math.min(2, piano.oct + (e.code === 'KeyX' ? 1 : -1))); octLabel(); } return; }
    if (rel == null) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat || piano.down.has(e.code)) return;
    piano.down.add(e.code); pianoPlay(rel);
  }, true);
  window.addEventListener('keyup', e => { piano.down.delete(e.code); }, true);
  UI.onFrame(() => {   // your hands on the keys while you play
    if (!piano.open || !hero || !hero.armL) return;
    const t = elapsed, busy = piano.down.size ? 1 : .4;
    hero.armL.rotation.x = -1.2 + Math.sin(t * 9) * .1 * busy; hero.armR.rotation.x = -1.2 + Math.cos(t * 8) * .1 * busy; hero.armL.rotation.z = -.35; hero.armR.rotation.z = .35;
  });
  // by the bench: E sits you at it (Reed, if he's playing, steps aside) and opens the keyboard
  const benchNear = r => musOn() && music.view && music.view.piano && VSITE.piano && Math.hypot(VSITE.piano.bench.x - px, VSITE.piano.bench.z - pz) < r;
  const onBench = () => sitting && benchNear(.5);
  UI.acts.unshift(() => {
    if (!benchNear(1.6) || piano.open) return false;
    if (music.view.pianist && me && music.view.pianist !== me.id) { toast('Someone’s already playing the piano.'); return true; }
    const B = VSITE.piano.bench; px = B.x; pz = B.z; face = B.face;
    setSitting(true); const top = UI.floorAt ? UI.floorAt(B.x, B.z) : null; if (top != null) hop.y = hop.floor = top;
    if (net) net.send({ t: 'pos', x: px, z: pz, face, moving: false, sprint: false, cam: yaw });
    UI.panels.open('piano'); return true;
  });
  const benchTag = document.createElement('div');
  benchTag.className = 'revivetag hidden';
  document.body.appendChild(benchTag);
  UI.onFrame(() => {
    const B = musOn() && music.view && music.view.piano && VSITE.piano ? VSITE.piano.bench : null, near = B && state === 'play' && !panelOpen() && Math.hypot(B.x - px, B.z - pz) < 1.6;
    benchTag.classList.toggle('hidden', !near);
    if (near) { benchTag.textContent = `Press ${keyLabel(prefs.binds.act)} to sit and play the piano`; if (typeof villPrompt !== 'undefined') villPrompt.classList.add('hidden'); }
    if (piano.open && !onBench()) UI.panels.close('piano');   // (got up, or was moved)
  });

  // ---- an instrument in your hand: click to play it ----
  const HELD = { lute: 1, seed_shaker: 1, log_drum: 1 };
  const instrumentHeld = () => { const s = slotsOn() && selSlot >= 0 && stats.slots ? stats.slots[selSlot] : null; return s && HELD[s.k] ? s.k : null; };
  UI.music = { held: instrumentHeld, open: () => piano.open };
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];   // a lute in your hand wanders a pentatonic scale, so it's always tuneful
  let luteAt = 4;
  function playHeld(alt) {
    const i = instrumentHeld(); if (!i || !musOn()) return;
    Sound.init();
    let n = alt ? 1 : 0;
    if (i === 'lute') { luteAt = Math.max(0, Math.min(SCALE.length - 1, luteAt + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)])); n = SCALE[luteAt] + (alt ? 0 : 0); if (alt) { [0, 4, 7].forEach((c, k) => setTimeout(() => sound('lute', c + 8, px, pz), k * 35)); } }
    if (!(i === 'lute' && alt)) sound(i, n + (i === 'lute' ? 8 : 0), px, pz);
    if (net) net.send({ t: 'note', i, n: i === 'lute' ? n + 8 : n }); played++;
    if (Math.random() < .4) floatNote(px, groundAt(px, pz) + 1.8, pz);
    startSwing(hero);
  }
  stage.addEventListener('pointerdown', e => { if (state !== 'play' || panelOpen() || !instrumentHeld()) return; if (e.button === 0 || e.button === 2) playHeld(e.button === 2); });
  stage.addEventListener('contextmenu', e => { if (instrumentHeld()) e.preventDefault(); });

  // ---- a celebration: sparks fly up off the fire while the villagers dance ----
  const sparkM = new THREE.MeshBasicMaterial({ color: 0xFFC46B }), sparkGeo = new THREE.SphereGeometry(.05, 5, 4), sparks = [];
  let sparkT = 0;
  UI.onFrame(dt => {
    if (!musOn() || typeof vill === 'undefined') return;
    const dancing = [...vill.values()].some(q => q.pose === 'dance' && q.av.root.visible);
    if (dancing && (sparkT -= dt) <= 0 && sparks.length < 60) {
      sparkT = .06;
      const F = VSITE.fire, m = new THREE.Mesh(sparkGeo, sparkM); m.position.set(F.x + (Math.random() - .5) * .5, groundAt(F.x, F.z) + .6, F.z + (Math.random() - .5) * .5);
      scene.add(m); noInk.add(m); sparks.push({ m, vx: (Math.random() - .5) * 1.2, vy: 2.5 + Math.random() * 2.5, vz: (Math.random() - .5) * 1.2, t: 0 });
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.t += dt; s.vy -= 1.2 * dt;
      s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt; s.m.scale.setScalar(Math.max(.1, 1 - s.t / 2));
      if (s.t > 2) { scene.remove(s.m); noInk.delete(s.m); sparks.splice(i, 1); }
    }
  });
  if (window.__dbg) window.__dbg.music = () => ({ view: music.view, reed: reed.song ? reed.name : null, piano: piano.open, held: instrumentHeld(), played, me: me && me.id });
