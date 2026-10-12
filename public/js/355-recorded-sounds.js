  // ================= Recorded sounds and ambience (UI-12) =================
  // Clips dropped into public/sfx/<name>/ (docs/SOUNDS.md lists the names) are found by name:
  // /api/sfx says which folders hold which files. Sound.loop(name) gives a looping track whose
  // volume is eased towards what you set (0..1); a name with no recording stays silent.
  // The ambience below picks the loops for where you are: for now the Landing's own background
  // (`amb-landing`), quieter at night, gone in caves and away from the Landing.
  const clipList = fetch('/api/sfx').then(r => r.json()).catch(() => ({}));
  const buffers = new Map();   // name -> Promise<AudioBuffer[]>
  function clipBuffers(name) {
    if (!buffers.has(name)) buffers.set(name, clipList.then(list => Promise.all((list[name] || []).map(url =>
      fetch(url).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => Sound.ctx.decodeAudioData(b, ok, no))).catch(() => null))))
      .then(bs => bs.filter(Boolean)));
    return buffers.get(name);
  }
  const loops = new Map();   // name -> { gain, want, src }
  Sound.loop = function (name) {
    let l = loops.get(name);
    if (l || !this.ctx) return l || null;
    const c = this.ctx, gain = c.createGain();
    gain.gain.value = 0; gain.connect(this.out('amb'));
    l = { gain, want: 0, src: null };
    loops.set(name, l);
    clipBuffers(name).then(bs => {
      if (!bs.length) return;
      const src = c.createBufferSource(), b = bs[Math.floor(Math.random() * bs.length)];
      src.buffer = b; src.loop = true;
      // (an mp3 starts and ends with a few ms of the encoder's silence: skip them so the loop has no gap)
      if (b.duration > 1) { src.loopStart = .06; src.loopEnd = b.duration - .06; }
      src.connect(gain); src.start(0, Math.random() * b.duration * .8);   // somewhere in, not always the same start
      l.src = src;
    });
    return l;
  };
  // Ease every loop towards the volume it wants (no clicks, gentle fades).
  function easeLoops(dt) {
    const on = prefs.sounds !== false;
    loops.forEach(l => {
      const g = l.gain.gain, to = on ? l.want : 0;
      g.value += (to - g.value) * Math.min(1, dt * 1.2);
      if (Math.abs(g.value - to) < .002) g.value = to;
    });
  }

  // ---- ambience: what you hear around you ----
  const AMB = { LANDING: .55, NIGHT: .45 };   // the Landing's loudness, and how much of it is left at night
  let lastLand = 'landing';
  UI.onFrame(dt => {
    if (!Sound.ctx) return;
    const playing = state === 'play' || state === 'dead';
    if (playing && Sound.ctx.state === 'suspended' && prefs.sounds !== false) Sound.ctx.resume();
    const here = playing ? WG.regionAt(px, pz) : null;
    if (here && here !== 'sea') lastLand = here;   // (wading off its shore still counts as the Landing)
    const landing = playing && !myCave && lastLand === 'landing';
    const l = Sound.loop('amb-landing');
    const duck = UI.musicDuck ? UI.musicDuck() : 0;   // (quieter, to nothing, as you get close to someone playing the piano: 400-music.js)
    if (l) l.want = landing ? AMB.LANDING * (1 - (1 - AMB.NIGHT) * WG.nightFactor(t)) * (1 - duck) : 0;
    easeLoops(dt);
  });
  if (window.__dbg) __dbg.sound = () => ({ ctx: !!Sound.ctx, loops: [...loops].map(([n, l]) => ({ n, want: l.want, gain: l.gain.gain.value, playing: !!l.src })),
    vol: Sound.chans ? Object.fromEntries(Object.entries(Sound.chans).map(([k, g]) => [k, +g.gain.value.toFixed(3)])) : null });
