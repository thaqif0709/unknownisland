  // ================= Music (S9, flag settlement) =================
  // Everything you hear is made here, no sound files: a plucked lute, a piano, a seed shaker and a
  // log drum, from oscillators and filtered noise (350-dread-sounds.js's Sound.ctx). The server says
  // who has what (server/systems/music.js): `music` in the village message (Reed has his lute back,
  // the piano is built, who's at it) and `note` messages (a note someone near you played).
  // - Reed plays when the server has him in his 'play' pose and he has something to play: his tunes,
  //   on the lute or (sitting at it) the piano, each from a little song book below.
  // - The piano: E by its bench sits you at it and a keyboard comes up: 61 keys to tap or click, or
  //   type in one of two layouts (Tab switches: a music app's, or virtualpiano.net's; see below).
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
  // all the music goes through one limiter on its way out, so a big chord (or two players at once)
  // gets louder without distorting
  let musicBus = null;
  function bus() {
    const c = Sound.ctx;
    if (!musicBus || musicBus.context !== c) {
      musicBus = c.createDynamicsCompressor();
      musicBus.threshold.value = -14; musicBus.knee.value = 10; musicBus.ratio.value = 6; musicBus.attack.value = .003; musicBus.release.value = .25;
      musicBus.connect(Sound.out('music'));
    }
    return musicBus;
  }
  function out(vol, x, z) {   // a gain (by distance), panned toward where the sound is, into the speakers
    const c = Sound.ctx, g = c.createGain(); g.gain.value = vol;
    if (x != null && c.createStereoPanner) {
      const p = c.createStereoPanner(), a = Math.atan2(x - camera.position.x, z - camera.position.z) - Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
      p.pan.value = Math.max(-.8, Math.min(.8, -Math.sin(a))); g.connect(p); p.connect(bus());
    } else g.connect(bus());
    return g;
  }
  const loud = (x, z) => (x == null ? 1 : Math.max(0, 1 - Math.hypot(x - px, z - pz) / MU().HEAR) ** 1.4);
  const ready = () => { if (!Sound.ctx || prefs.sounds === false) return false; if (Sound.ctx.state === 'suspended') Sound.ctx.resume(); return true; };
  const SYN = {
    // a piano: a few partials, a hammer's click, a long fading tail: left alone a note rings about
    // 6 s (8 down at C2, 2.5 up at C7), like a real string. Returns { stop(at) }: the damper, a quick
    // soft fade, for when the key is let go (and the pedal isn't down)
    piano(midi, t, vol, x, z) {
      const c = Sound.ctx, f = freq(midi), len = Math.max(2.5, 8 - (midi - 36) * .09), o = out(vol * .22, x, z), oscs = [];
      const damp = c.createGain(); damp.connect(o);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, f * 7); lp.connect(damp);
      [[1, 1], [2, .45], [3, .22], [4, .1], [5.03, .05]].forEach(([h, g], k) => {
        const os = c.createOscillator(), gn = c.createGain(); os.type = k ? 'sine' : 'triangle'; os.frequency.value = f * h; os.detune.value = (k % 2 ? 3 : -2);
        gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(g, t + .006); gn.gain.exponentialRampToValueAtTime(g * .35, t + .25); gn.gain.exponentialRampToValueAtTime(.0001, t + len / (1 + k * .5));
        os.connect(gn); gn.connect(lp); os.start(t); os.stop(t + len + .1); oscs.push(os);
      });
      if (Sound.noise) { const n = c.createBufferSource(), hp = c.createBiquadFilter(), gn = c.createGain(); n.buffer = Sound.noise; hp.type = 'bandpass'; hp.frequency.value = 2500; gn.gain.setValueAtTime(.12, t); gn.gain.exponentialRampToValueAtTime(.0001, t + .03); n.connect(hp); hp.connect(gn); gn.connect(o); n.start(t, Math.random() * .5, .05); }
      let stopped = false;
      return { stop(at = c.currentTime) {
        if (stopped) return; stopped = true;
        at = Math.max(at, c.currentTime);
        damp.gain.setValueAtTime(1, at); damp.gain.exponentialRampToValueAtTime(.001, at + .16);
        for (const os of oscs) try { os.stop(at + .2); } catch (e) {}
      } };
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
  const BASE = { piano: 36, lute: 52 };   // what a note number means, as a midi note (the piano's 0-60: C2 to C7)
  function sound(i, n, x, z, vol = 1, t) {
    if (!ready() || !SYN[i]) return;
    const v = vol * loud(x, z); if (v <= .01) return;
    const at = t || Sound.ctx.currentTime;
    return BASE[i] != null ? SYN[i](BASE[i] + n, at, v, x, z) : SYN[i](n, at, v, x, z);   // (the piano's: { stop } for its damper)
  }
  function floatNote(x, y, z) {   // a ♪ drifting up (399-villagers.js moves and fades them)
    if (typeof villNotes === 'undefined') return;
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex, transparent: true, depthWrite: false }));
    m.scale.setScalar(.3); m.position.set(x + (Math.random() - .5) * .4, y, z + (Math.random() - .5) * .4);
    scene.add(m); noInk.add(m); villNotes.push({ m, t: 0, dx: (Math.random() - .5) * .25 });
  }
  // Near the piano being played the background (355-recorded-sounds.js) gives way to it: gone while
  // you're at it, and for everyone else fading out the closer they are to it (to nothing within a
  // third of MUSIC.HEAR), for a few seconds after its last note. Reed playing it counts too.
  const heardPiano = { at: -1e9, x: 0, z: 0 };
  const pianoHeard = (x, z) => { heardPiano.at = performance.now(); heardPiano.x = x; heardPiano.z = z; };
  UI.musicDuck = () => {
    if (piano.open) return 1;
    if (performance.now() - heardPiano.at > 4000) return 0;
    return Math.max(0, Math.min(1, (1 - Math.hypot(heardPiano.x - px, heardPiano.z - pz) / MU().HEAR) * 1.5));
  };
  const heldFar = new Map();   // someone else's piano notes still sounding: "id:n" -> { stop }
  UI.net.on('note', m => {
    if (!musOn()) return;
    const k = m.id + ':' + m.n;
    if (m.off) { const h = heldFar.get(k); if (h) { h.stop(); heldFar.delete(k); } return; }   // (they let go: the damper)
    if (m.i === 'piano') pianoHeard(m.x, m.z);
    const h = sound(m.i, m.n, m.x, m.z);
    if (m.i === 'piano') { const was = heldFar.get(k); if (was) was.stop(); if (h) heldFar.set(k, h); }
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
    if (!v || !mv) { reed.song = reed.piece = null; return; }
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
    if (!plays || !Sound.ctx || Math.hypot(v.x - px, v.z - pz) > MU().HEAR) { reed.song = reed.piece = null; return; }
    const now = Sound.ctx.currentTime, dancing = [...vill.values()].some(q => q.pose === 'dance');
    // at the piano: real pieces (400-music-songs.js), each note let go of when it ends, as written
    if (atPiano) {
      if (reed.song) reed.song = null;
      if (!reed.piece) {
        if (now < reed.rest) return;
        const order = ['elise', 'entertainer', 'gymnopedie'], pick = dancing ? 'entertainer' : env.rain ? 'gymnopedie' : order[(reed.played = (reed.played || 0) + 1) % order.length];
        Object.assign(reed, { piece: PIANO_SONGS[pick], name: pick, k: 0, t0: now + .3 });
      }
      const P = reed.piece, beat = 60 / P.bpm, vol = .85 * loud(v.x, v.z);
      while (reed.k < P.notes.length && reed.t0 + P.notes[reed.k][0] * beat < now + .2) {
        const [b, midi, len, loudness] = P.notes[reed.k++], at = reed.t0 + b * beat;
        if (at < now - .05) continue;
        const h = SYN.piano(midi, at, vol * (.45 + loudness * .06), v.x, v.z);
        if (h) h.stop(at + Math.max(.12, len * beat - .02));
        pianoHeard(v.x, v.z);
        if (Math.random() < .12) setTimeout(() => floatNote(v.x, (v.av.root.position.y || 0) + 1.7, v.z), Math.max(0, (at - now) * 1000));
      }
      if (reed.k >= P.notes.length && now > reed.t0 + P.beats * beat + 1.5) { reed.piece = null; reed.rest = now + 4 + Math.random() * 4; }
      return;
    }
    if (reed.piece) reed.piece = null;
    // on the lute: his own little tunes, after a little rest between them
    if (!reed.song) {
      if (now < reed.rest) return;
      const pick = dancing ? 'party' : env.rain ? 'rain' : ['evening', 'tide'][Math.floor(now / 97) % 2];
      Object.assign(reed, { song: SONGS[pick], name: pick, i: 0, at: now + .2, chordAt: now + .2, bar: 0 });
    }
    // schedule the notes due in the next fifth of a second
    const S = reed.song, beat = 60 / S.bpm, vol = .9;
    while (reed.i < S.tune.length && reed.at < now + .2) {
      const [semi, len] = S.tune[reed.i];
      if (reed.at >= now - .05) {
        SYN.lute(60 + semi, reed.at, vol * loud(v.x, v.z), v.x, v.z);
        if (Math.random() < .35) setTimeout(() => floatNote(v.x, (v.av.root.position.y || 0) + 1.7, v.z), Math.max(0, (reed.at - now) * 1000));
      }
      reed.at += len * beat; reed.i++;
    }
    while (reed.chordAt < reed.at && reed.chordAt < now + .2) {   // a strum each bar
      const ch = S.chords[reed.bar % S.chords.length];
      if (reed.chordAt >= now - .05) ch.forEach((c, k) => SYN.lute(60 + c, reed.chordAt + k * .03, vol * .45 * loud(v.x, v.z), v.x, v.z));
      reed.chordAt += 4 * beat; reed.bar++;
    }
    if (reed.i >= S.tune.length && reed.at < now) { reed.song = null; reed.rest = now + 3 + Math.random() * 3; }
  });

  // ---- playing the piano yourself ----
  // 61 keys, C2 to C7 (n 0-60, n 24 middle C). Any key can be clicked or tapped, and the computer
  // keyboard plays it in one of two layouts (Tab switches, remembered in prefs.pianoLayout):
  // - 'daw' (as in FL Studio): two octaves on four rows, both hands at once: the Z row the white keys
  //   and the A row the black of the lower octave, the Q row the white and the number row the black
  //   of the upper (Q is the C above Z); shown on the keys; the arrow keys slide them an octave.
  // - 'vp' (as on virtualpiano.net, whose song sheets people share): every key is one of the 61, no
  //   sliding: 1-0, Q-P, A-L, Z-M the 36 white keys low to high, Shift with one the black key above it.
  // As on a real piano a note rings while its key is held, and letting go damps it, unless the
  // sustain pedal (Space, or the Pedal button held down) is down: then it rings on until the pedal
  // comes up. Every note, and every note let go of, goes to the island and on to everyone near.
  const PIANO_LOW = { KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11, Comma: 12, KeyL: 13, Period: 14, Semicolon: 15, Slash: 16 };
  const PIANO_HIGH = { KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23, KeyI: 24, Digit9: 25, KeyO: 26, Digit0: 27, KeyP: 28, BracketLeft: 29, Equal: 30, BracketRight: 31 };
  const KEY_CAP = { Comma: ',', Period: '.', Semicolon: ';', Slash: '/', BracketLeft: '[', BracketRight: ']', Equal: '=' }, keyCap = code => KEY_CAP[code] || code.replace(/^(Key|Digit)/, '');
  const LETTER = {};   // rel (0-31 from the bottom of the window) -> its key's name (the upper row's where the rows overlap)
  for (const [code, r] of Object.entries(PIANO_LOW)) LETTER[r] = keyCap(code);
  for (const [code, r] of Object.entries(PIANO_HIGH)) LETTER[r] = keyCap(code);
  const DAW = { ...PIANO_LOW, ...PIANO_HIGH }, SPAN = 31;
  const VP = '1234567890qwertyuiopasdfghjklzxcvbnm'.split(''), VP_CODE = VP.map(c => /\d/.test(c) ? 'Digit' + c : 'Key' + c.toUpperCase());
  const VP_SHIFT = { 1: '!', 2: '@', 3: '#', 4: '$', 5: '%', 6: '^', 7: '&', 8: '*', 9: '(', 0: ')' }, vpShift = c => VP_SHIFT[c] || c.toUpperCase();
  const KEYS = 61, IS_BLACK = n => [1, 3, 6, 8, 10].includes(n % 12), WHITES = [...Array(KEYS).keys()].filter(n => !IS_BLACK(n)).length;
  const NOTE = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], noteName = n => NOTE[n % 12] + (Math.floor(n / 12) + 2);
  let played = 0;   // (notes you've played, for the tests)
  const WHITE_AT = [];   // the n of each white key, low to high (36 of them)
  // oct: where the letters start, n = oct * 12 (0-3: at 3 they run from C5 up to the top C7, the rest silent).
  // down: key code (or pointer) -> the note it holds; voices: note -> its sound ({ stop }); held by the pedal: sustained
  const piano = { open: false, oct: 1, down: new Map(), voices: new Map(), sustained: new Set(), pedal: false, layout: prefs.pianoLayout === 'vp' ? 'vp' : 'daw' };
  const pianoEl = document.createElement('div');
  pianoEl.className = 'panel gone'; pianoEl.id = 'pianoPanel';
  pianoEl.setAttribute('role', 'dialog'); pianoEl.setAttribute('aria-label', 'The village piano');
  const pianoCss = document.createElement('style');
  pianoCss.textContent = `#pianoPanel.panel{background:none;place-items:end center;padding-bottom:calc(env(safe-area-inset-bottom,0px) + 14px);pointer-events:none}
#pianoPanel .pwrap{display:flex;flex-direction:column;align-items:center;width:min(98vw,1240px)}
#pianoPanel .pbar{pointer-events:auto;margin-bottom:8px;display:flex;gap:10px;align-items:center;justify-content:center;background:#F4ECD8;border:2px solid #2B211F;border-radius:10px;padding:5px 12px;font:700 13px sans-serif;color:#2B211F}
#pianoPanel .poct{display:flex;gap:10px;align-items:center}#pianoPanel .poct.gone{display:none}
#pianoPanel .pbar button{font:700 13px sans-serif;border:2px solid #2B211F;border-radius:8px;background:#fff;padding:2px 10px;cursor:pointer}
#pianoPanel .pcase{pointer-events:auto;width:100%;background:#3b2a1e;border:3px solid #2B211F;border-radius:12px;padding:10px 8px 10px;box-shadow:0 6px 0 rgba(43,33,31,.35);overflow-x:auto;overscroll-behavior:contain}
#pianoPanel .pkeys{position:relative;display:flex;min-width:860px;height:170px}
#pianoPanel .pw{position:relative;flex:1;margin:0 .5px;background:#F4ECD8;border:1.5px solid #2B211F;border-radius:0 0 5px 5px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:5px;font:700 11px sans-serif;color:#8a7a5a;cursor:pointer;user-select:none;touch-action:none;gap:2px}
#pianoPanel .pw.win{background:#FFF8E6;box-shadow:inset 0 -5px 0 #F2C14E}
#pianoPanel .pw i{font-style:normal;font-size:9px;color:#b4a27e}
#pianoPanel .pb{position:absolute;top:0;height:62%;background:#1d1a19;border:1.5px solid #2B211F;border-radius:0 0 4px 4px;z-index:2;display:flex;align-items:flex-end;justify-content:center;padding-bottom:4px;font:700 9px sans-serif;color:#d8c48a;cursor:pointer;user-select:none;touch-action:none}
#pianoPanel .pb.win{background:#33291f;box-shadow:inset 0 -4px 0 #F2C14E}
#pianoPanel .on{background:#F2C14E!important}
#pianoPanel .pbar button.down{background:#F2C14E}
body.pianoOn #inv{opacity:.22;pointer-events:none;transition:opacity .25s}
@media (max-width:760px){#pianoPanel .pkeys{height:130px}}`;
  document.head.appendChild(pianoCss);
  {
    let w = 0, keys = '';
    for (let n = 0; n < KEYS; n++) if (!IS_BLACK(n)) WHITE_AT.push(n);
    for (let n = 0; n < KEYS; n++) {
      if (IS_BLACK(n)) keys += `<div class="pb" data-n="${n}" style="left:calc(${(w / WHITES * 100).toFixed(3)}% - ${(100 / WHITES * .32).toFixed(3)}%);width:${(100 / WHITES * .64).toFixed(3)}%"><b></b></div>`;
      else { keys += `<div class="pw" data-n="${n}"><b></b>${n % 12 === 0 ? `<i>C${n / 12 + 2}</i>` : ''}</div>`; w++; }
    }
    pianoEl.innerHTML = `<div class="pwrap"><div class="pbar"><span>The village piano</span><button type="button" data-layout aria-label="Switch keyboard layout" id="pianoLayout"></button><span class="poct"><button type="button" data-oct="-1" aria-label="Octave down">◀ ←</button><span id="pianoOct"></span><button type="button" data-oct="1" aria-label="Octave up">→ ▶</button></span><button type="button" data-pedal aria-label="Sustain pedal (hold)" id="pianoPedal">Pedal (Space)</button><button type="button" data-close aria-label="Stop playing">Esc: stop</button></div>
    <div class="pcase"><div class="pkeys">${keys}</div></div></div>`;
  }
  document.body.appendChild(pianoEl);
  // the letters on the keys they play just now, and that stretch of the keyboard lit
  // the letter (or Shift symbol) that plays each key, in the virtual piano layout
  const vpLabel = n => { if (!IS_BLACK(n)) return VP[WHITE_AT.indexOf(n)]; return vpShift(VP[WHITE_AT.indexOf(n - 1)]); };
  function octLabel() {
    const lo = piano.oct * 12, vp = piano.layout === 'vp';
    pianoEl.querySelector('#pianoLayout').textContent = vp ? 'Keys: Virtual Piano (Tab ⇄)' : 'Keys: Music app (Tab ⇄)';
    pianoEl.querySelector('.poct').classList.toggle('gone', vp);
    pianoEl.querySelector('#pianoOct').textContent = `Letters: ${noteName(lo)} to ${noteName(Math.min(lo + SPAN, KEYS - 1))}`;
    pianoEl.querySelectorAll('[data-n]').forEach(k => {
      const n = +k.dataset.n, r = n - lo, l = vp ? vpLabel(n) : r >= 0 && r <= SPAN ? LETTER[r] : null;
      k.classList.toggle('win', !vp && !!l); k.querySelector('b').textContent = l || '';
    });
    if (vp) return;
    const first = pianoEl.querySelector(`[data-n="${lo}"]`), cs = pianoEl.querySelector('.pcase');   // (on a narrow screen, scroll to it)
    if (first && cs.scrollWidth > cs.clientWidth) cs.scrollLeft = first.offsetLeft - 20;
  }
  function pianoSwapLayout() {
    piano.layout = piano.layout === 'vp' ? 'daw' : 'vp'; prefs.pianoLayout = piano.layout;
    savePrefs();
    releaseAll(); octLabel();
  }
  const setOct = d => { piano.oct = Math.max(0, Math.min(3, piano.oct + d)); octLabel(); };
  const keyEl = n => pianoEl.querySelector(`[data-n="${n}"]`);
  // a key down: the note sounds (struck again if it was still ringing)
  function pianoPlay(n) {
    if (n < 0 || n >= KEYS) return;
    const was = piano.voices.get(n); if (was) was.stop();
    const h = sound('piano', n, VSITE.piano.x, VSITE.piano.z, 1); pianoHeard(VSITE.piano.x, VSITE.piano.z);
    if (h) piano.voices.set(n, h); else piano.voices.delete(n);
    piano.sustained.delete(n);
    if (net) net.send({ t: 'note', i: 'piano', n }); played++;
    const el = keyEl(n); if (el) el.classList.add('on');
    if (Math.random() < .3) floatNote(VSITE.piano.x, groundAt(VSITE.piano.x, VSITE.piano.z) + 2, VSITE.piano.z);
  }
  const heldNow = n => [...piano.down.values()].includes(n);
  // the note stops (the damper): for you, and for everyone who heard it
  function pianoDamp(n) {
    const h = piano.voices.get(n); if (h) h.stop();
    piano.voices.delete(n); piano.sustained.delete(n);
    if (net) net.send({ t: 'note', i: 'piano', n, off: 1 });
  }
  // a key (or a finger) let go of: damped, or left ringing while the pedal is down
  function pianoLift(n) {
    const el = keyEl(n); if (el && !heldNow(n)) el.classList.remove('on');
    if (heldNow(n) || !piano.voices.has(n)) return;
    if (piano.pedal) piano.sustained.add(n); else pianoDamp(n);
  }
  function pianoPedal(on) {
    if (piano.pedal === on) return;
    piano.pedal = on;
    const b = pianoEl.querySelector('#pianoPedal'); if (b) b.classList.toggle('down', on);
    if (!on) for (const n of [...piano.sustained]) if (!heldNow(n)) pianoDamp(n);
  }
  // everything let go of at once (the panel closed, the window lost, the layout switched)
  function releaseAll() {
    piano.down.clear(); piano.pedal = false;
    const b = pianoEl.querySelector('#pianoPedal'); if (b) b.classList.remove('down');
    for (const n of [...piano.voices.keys()]) { pianoDamp(n); const el = keyEl(n); if (el) el.classList.remove('on'); }
  }
  UI.panels.register('piano', {
    el: pianoEl,
    onOpen() { piano.open = true; document.body.classList.add('pianoOn'); Sound.init(); octLabel(); if (net) net.send({ t: 'piano', on: true }); },
    onClose() { releaseAll(); piano.open = false; document.body.classList.remove('pianoOn'); if (net) net.send({ t: 'piano', on: false }); },
  });
  pianoEl.addEventListener('pointerdown', e => {
    const k = e.target.closest('[data-n]');
    if (k) { e.preventDefault(); const n = +k.dataset.n; piano.down.set('p' + e.pointerId, n); pianoPlay(n); return; }   // (held as long as the finger or button is down)
    if (e.target.closest('[data-pedal]')) { e.preventDefault(); piano.down.set('pedal' + e.pointerId, -1); pianoPedal(true); return; }
    const o = e.target.closest('[data-oct]'); if (o) setOct(+o.dataset.oct);
    if (e.target.closest('[data-layout]')) pianoSwapLayout();
  });
  const pointerUp = e => {
    const id = 'p' + e.pointerId, n = piano.down.get(id);
    if (n != null) { piano.down.delete(id); pianoLift(n); }
    if (piano.down.has('pedal' + e.pointerId)) { piano.down.delete('pedal' + e.pointerId); pianoPedal(false); }
  };
  window.addEventListener('pointerup', pointerUp); window.addEventListener('pointercancel', pointerUp);
  // while it's open the keys are the piano's, not walking's (caught before the game's own key handling)
  window.addEventListener('keydown', e => {
    if (!piano.open) return;
    const vp = piano.layout === 'vp', stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    // (every letter is a key in both layouts, so only Esc gets you up)
    if (e.code === 'Escape') { stop(); escClosedAt = performance.now(); UI.panels.close('piano'); return; }   // (that Esc is the piano's: it doesn't also open settings, 240-input.js)
    if (e.code === 'Tab') { stop(); if (!e.repeat) pianoSwapLayout(); return; }
    if (e.code === 'Space') { stop(); if (!e.repeat) { piano.down.set('Space', -1); pianoPedal(true); } return; }
    if (!vp && (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowDown' || e.code === 'ArrowUp')) { stop(); if (!e.repeat) setOct(e.code === 'ArrowRight' || e.code === 'ArrowUp' ? 1 : -1); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    let n = null;
    if (vp) {
      const w = VP_CODE.indexOf(e.code);
      if (w >= 0) { n = WHITE_AT[w]; if (e.shiftKey && n + 1 < KEYS && IS_BLACK(n + 1)) n++; }
    } else if (DAW[e.code] != null) n = piano.oct * 12 + DAW[e.code];
    if (n == null) return;
    stop();
    if (e.repeat || piano.down.has(e.code)) return;
    if (n >= KEYS) return;   // (past the top C)
    piano.down.set(e.code, n); pianoPlay(n);
  }, true);
  window.addEventListener('keyup', e => {
    if (e.code === 'Space' && piano.down.has('Space')) { piano.down.delete('Space'); pianoPedal(false); return; }
    const n = piano.down.get(e.code);
    if (n == null) return;
    piano.down.delete(e.code); pianoLift(n);
  }, true);
  window.addEventListener('blur', () => { if (piano.open) releaseAll(); else piano.down.clear(); });   // (a key let go while the game wasn't looking would stay held, and never play again)
  UI.onFrame(() => {   // your hands on the keys while you play
    if (!piano.open || !hero || !hero.armL) return;
    const t = elapsed, busy = piano.voices.size ? 1 : .4;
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
  if (window.__dbg) window.__dbg.music = () => ({ view: music.view, reed: reed.piece || reed.song ? reed.name : null, piano: piano.open, held: instrumentHeld(), played, me: me && me.id, ringing: [...piano.voices.keys()].sort((a, b) => a - b), pedal: piano.pedal });
