  // ================= Recorded sounds and ambience (UI-12) =================
  // Clips dropped into public/sfx/<name>/ (docs/SOUNDS.md lists the names) are found by name:
  // /api/sfx says which folders hold which files. Sound.loop(name) gives a looping track whose
  // volume is eased towards what you set (0..1); a name with no recording stays silent. `to` is
  // where it plays: a volume channel (350's Sound.out, 'amb' unless said) or a node of its own.
  // Below: the Landing's background music (`amb-landing`), quieter at night, gone in caves and away
  // from the Landing; and the ambience (the 'env' slider), mixed from where you are, the hour and
  // the weather: `amb-day` and `amb-night` on land, `waves` louder the more sea there is round you,
  // `rain` in rain and storms and `storm` over it in storms; all muffled indoors (a low-pass, B4)
  // and gone in caves; `bees` near a beehive that hasn't been robbed, from its side, softer at night. A loop is only fetched the first time it's wanted (rain only once it rains):
  // each one decoded is some 15 MB of memory.
  const clipList = fetch('/api/sfx').then(r => r.json()).catch(() => ({}));
  const buffers = new Map();   // name -> Promise<AudioBuffer[]>
  function clipBuffers(name) {
    if (!buffers.has(name)) buffers.set(name, clipList.then(list => Promise.all((list[name] || []).map(url =>
      fetch(url).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => Sound.ctx.decodeAudioData(b, ok, no))).catch(() => null))))
      .then(bs => bs.filter(Boolean)));
    return buffers.get(name);
  }
  const loops = new Map();   // name -> { gain, want, src }
  Sound.loop = function (name, to = 'amb') {
    let l = loops.get(name);
    if (l || !this.ctx) return l || null;
    const c = this.ctx, gain = c.createGain();
    gain.gain.value = 0; gain.connect(typeof to === 'string' ? this.out(to) : to);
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
  // A recorded clip played once (one of the folder's takes at random, a little higher or lower):
  // `vol` 0..1, `rate` its speed, `at` where it happens (an avatar, or { x, z }) when it isn't you:
  // quieter with distance, gone by CLIP_FAR m. Out through the 'sfx' channel, or `to` a node of
  // its own. Short clips are fetched when first wanted: Sound.preload. Sound.has(name): is there a
  // recording (once /api/sfx has answered), so a sound made in code can step aside for one.
  const CLIP_FAR = 30;
  let clipNames = null; clipList.then(l => { clipNames = l; });
  Sound.has = name => !!(clipNames && clipNames[name] && clipNames[name].length);
  Sound.preload = names => names.forEach(clipBuffers);
  Sound.clip = function (name, { vol = 1, rate = 1, at = null, to = null } = {}) {
    if (!this.ctx || prefs.sounds === false) return;
    const q = at && at !== hero ? (at.root ? at.root.position : at) : null;
    if (q) vol *= Math.max(0, 1 - Math.hypot(q.x - px, q.z - pz) / CLIP_FAR) ** 2;
    if (vol < .01) return;
    clipBuffers(name).then(bs => {
      if (!bs.length) return;
      const c = this.ctx, src = c.createBufferSource(), g = c.createGain();
      src.buffer = bs[Math.floor(Math.random() * bs.length)]; src.playbackRate.value = rate * (.94 + Math.random() * .12);
      g.gain.value = vol; src.connect(g); g.connect(to || this.out('sfx')); src.start();
      if (window.__dbg) (__dbg.clips = __dbg.clips || []).push(name);
    });
  };
  // a sword's swing (any sword, the club, the spear) whooshes (`sword-wood`), a heavy blow lower; a
  // blow that lands on a creature, if a swing went just before, thunks (`sword-wood-hit`: the wooden
  // sword, the club and the spear) or rings (`sword-iron`: a metal blade), heard from the creature
  const WOOD = new Set(['sword_wood', 'club', 'spear']);
  let lastSwing = -1e9, lastSwingKey = null;
  UI.swingSound = (av, heavy) => { lastSwing = performance.now(); lastSwingKey = av.heldKey; Sound.clip('sword-wood', { vol: .7, rate: heavy ? .85 : 1, at: av }); };
  UI.net.on('mobhit', m => {
    if (!(m.dmg > 0) || performance.now() - lastSwing > 700) return;
    const mob = mobs.get(m.id); if (!mob) return;
    Sound.clip(WOOD.has(lastSwingKey) ? 'sword-wood-hit' : 'sword-iron', { vol: .75, at: { x: mob.mesh.position.x, z: mob.mesh.position.z } });
  });
  // the leaf glider: the snap of it opening (anyone's), and a soft rush of air while you glide
  UI.gliderSound = av => { if (av !== hero) Sound.clip('glider-open', { vol: .6, at: av }); };   // (others' leaves, as they open: 386)
  // the fight's big moments (combat2's answers, everyone's, nearer louder): a parry's clang, the
  // riposte after it, the finisher on a cracked creature
  const CFX = { parry: ['parry', .8], riposte: ['riposte', .75], finish: ['finisher', .9] };
  UI.net.on('cfx', m => {
    const c = CFX[m.k]; if (!c || !me) return;
    Sound.clip(c[0], { vol: c[1], at: m.p === me.id ? null : { x: m.x, z: m.z } });
  });
  // a pickaxe (or anything) striking rock or ore (220 tells us each blow that lands)
  UI.mineSound = o => Sound.clip('mine', { vol: .55, at: { x: o.x, z: o.z } });
  let warmed = false, glidingWas = false;
  UI.onFrame(() => {
    if (!Sound.ctx) return;
    if (!warmed) { warmed = true; Sound.preload(['sword-wood', 'sword-wood-hit', 'sword-iron', 'glider-open', 'parry', 'riposte', 'finisher', 'mine', 'call', 'chop', 'eat', 'drink', 'pickup', 'step-grass', 'step-sand', 'step-stone', 'step-wood']); }   // (small: ready for the first swing)
    const g = !!(hero && hero.leafGlide) && (state === 'play');
    if (g && !glidingWas) Sound.clip('glider-open', { vol: .6 });   // (yours, the moment it opens)
    glidingWas = g;
    const l = loops.get('gliding') || (g ? Sound.loop('gliding', 'sfx') : null);
    if (l) l.want = g ? .4 : 0;
  });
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
    ambience(dt, playing, duck);
    easeLoops(dt);
  });

  // ---- the ambience ----
  const ENV = { DAY: .5, NIGHT: .55, WAVES: .75, RAIN: .6, STORM: .7, ALL: .75, FIRE: .75, FIRE_FAR: 12, BEES: .9, BEE_NEAR: 2.5, BEE_FAR: 16, INDOORS: .45, MUFFLE: 700, HIGH: 25 };   // (ALL: the whole ambience, a quarter down from the first mix)
  let envBus = null, seaNear = 0, seaAt = 0;
  // How much sea there is round you (0..1): sixteen spots at 12 and 28 m, looked at twice a second.
  function seaAround() {
    let n = 0;
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; for (const r of [12, 28]) if (heightAt(px + Math.sin(a) * r, pz + Math.cos(a) * r) < 0) n++; }
    return n / 16;
  }
  function ambience(dt, playing, duck) {
    const c = Sound.ctx;
    if (!envBus) { envBus = c.createBiquadFilter(); envBus.type = 'lowpass'; envBus.frequency.value = 20000; envBus.Q.value = .5; envBus.connect(Sound.out('env')); }
    const out = playing && !myCave && !(Cut.on && Cut.under > .5);
    if ((seaAt -= dt) <= 0) { seaAt = .5; seaNear = out ? seaAround() : 0; }
    const night = WG.nightFactor(t), high = clamp((heightAt(px, pz) - 6) / ENV.HIGH, 0, 1), cold = WG.regionAt(px, pz) === 'teeth' ? .4 : 1;
    const land = 1 - seaNear * .6, inside = !!(stats && stats.indoors), wet = !!env.rain || !!env.storm, keep = 1 - duck * .5;
    const want = {
      'amb-day': ENV.DAY * (1 - night) * land * cold,
      'amb-night': ENV.NIGHT * night * land * cold,
      waves: ENV.WAVES * Math.min(1, seaNear * 1.8) * (1 - high),
      rain: wet ? ENV.RAIN : 0,
      storm: env.storm ? ENV.STORM : 0,
    };
    for (const [name, v0] of Object.entries(want)) {
      const v = out ? v0 * ENV.ALL * keep * (inside ? ENV.INDOORS : 1) : 0;
      const l = loops.get(name) || (v > .01 ? Sound.loop(name, envBus) : null);   // (fetched the first time it's wanted)
      if (l) l.want = v;
    }
    bees(dt, out, night, keep, inside);
    fireCrackle(dt, out, keep);
    // indoors the outside comes through the walls: muffled
    const f = inside ? ENV.MUFFLE : 20000;
    envBus.frequency.value += (f - envBus.frequency.value) * Math.min(1, dt * 2);
  }
  // a beehive's hum: louder as you get close (from where you stand; gone by ENV.BEE_FAR), heard from its side, mostly
  // quiet at night when the bees are in; robbed, the bees are gone (111-forage.js: UI.hiveNear)
  let beePan = null, beeD = null;
  function bees(dt, out, night, keep, inside) {
    const h = out && UI.hiveNear ? UI.hiveNear(px, pz) : null;
    beeD = h ? +h.d.toFixed(1) : null;
    const near = h ? Math.pow(clamp((ENV.BEE_FAR - h.d) / (ENV.BEE_FAR - ENV.BEE_NEAR), 0, 1), 2) : 0;
    const v = ENV.BEES * near * (1 - .85 * night) * ENV.ALL * keep * (inside ? ENV.INDOORS : 1);
    if (!beePan && v > .01) { beePan = Sound.ctx.createStereoPanner(); beePan.connect(envBus); }
    const l = loops.get('bees') || (beePan ? Sound.loop('bees', beePan) : null);
    if (l) l.want = v;
    if (beePan && h) {   // left or right of where the camera faces
      const e = camera.matrixWorld.elements, dx = h.x - camera.position.x, dz = h.z - camera.position.z, m = Math.hypot(dx, dz) || 1;
      const side = (dx * e[0] + dz * e[2]) / m;
      beePan.pan.value += (side * .7 - beePan.pan.value) * Math.min(1, dt * 4);
    }
  }
  if (window.__dbg) __dbg.bees = () => beeD;

  // ---- a fire's crackle: the nearest lit fire (or hearth), louder close, from its side ----
  let firePan = null;
  function fireCrackle(dt, out, keep) {
    let best = null, bd = ENV.FIRE_FAR;
    if (out) fires.forEach(f => { if (!(f.fuel > 0)) return; const d = Math.hypot(f.x - px, f.z - pz); if (d < bd) { bd = d; best = f; } });
    const v = best ? ENV.FIRE * Math.pow(clamp((ENV.FIRE_FAR - bd) / (ENV.FIRE_FAR - 1.5), 0, 1), 2) * ENV.ALL * keep : 0;
    if (!firePan && v > .01) { firePan = Sound.ctx.createStereoPanner(); firePan.connect(envBus); }
    const l = loops.get('fire') || (firePan ? Sound.loop('fire', firePan) : null);
    if (l) l.want = v;
    if (firePan && best) {
      const e = camera.matrixWorld.elements, dx = best.x - camera.position.x, dz = best.z - camera.position.z, m = Math.hypot(dx, dz) || 1;
      firePan.pan.value += ((dx * e[0] + dz * e[2]) / m * .6 - firePan.pan.value) * Math.min(1, dt * 4);
    }
  }

  // ---- footsteps: each time a foot comes down (the walk cycle, 120's av.walk), by the ground ----
  // sand on the beach and in the shallows, stone up high (the Stairs, the peaks, the Teeth) and in
  // caves, wood on anything built (a deck, the dock, blocks), grass everywhere else. Yours, and
  // other frogs' near you, quieter further off.
  const STEP = { VOL: .18, RUN: 1.25, FAR: 18, SOFT: { 'step-grass': .3 } };   // (grass: a whisper next to sand, stone and wood)   // (subtle: a soft patter under everything else)
  const STONE = new Set(['highland', 'peak', 'stair', 'ash', 'teeth']);
  const groundStep = (x, z, up, cave) => cave ? 'step-stone' : up ? 'step-wood' : (() => {
    const b = WG.biomeAt(x, z, heightAt(x, z)); return b === 'beach' || b === 'sea' ? 'step-sand' : STONE.has(b) ? 'step-stone' : 'step-grass'; })();
  const lastFoot = new WeakMap();
  function footfall(av, x, z, up, cave, running, at) {
    const k = Math.floor((av.walk || 0) / Math.PI), was = lastFoot.get(av);
    lastFoot.set(av, k);
    if (was == null || k <= was) return;
    const step = groundStep(x, z, up, cave);
    Sound.clip(step, { vol: STEP.VOL * (STEP.SOFT[step] || 1) * (running ? STEP.RUN : 1), at });
  }
  UI.onFrame(() => {
    if (!Sound.ctx || !hero || state !== 'play') return;
    const walking = (typeof travelPose !== 'function' || !travelPose()) && !hop.air && !sitting;
    if (walking) footfall(hero, px, pz, hop.y > .25, !!myCave, false, null);
    else lastFoot.delete(hero);
    remotes.forEach(r => {
      if (!r.av || r.dead || r.av.under) return;
      const q = r.av.root.position;
      if (Math.hypot(q.x - px, q.z - pz) > STEP.FAR) { lastFoot.delete(r.av); return; }
      footfall(r.av, q.x, q.z, q.y - groundAt(q.x, q.z) > .25, false, false, r.av);
    });
  });

  // ---- eating, drinking, picking up: from what the server says you have ----
  // (hunger up a few points: a bite; thirst: a sip; more in your bag: you picked something up)
  let lastMe = null, quietUntil = 0;
  const bagCount = m => Object.values(m.inv || {}).reduce((a, b) => a + (+b || 0), 0) + (m.tools || []).length + (m.buckets || []).length;
  UI.net.on('me', m => {
    const now = performance.now(), cur = { hunger: m.hunger, thirst: m.thirst, bag: m.inv ? bagCount(m) : (lastMe ? lastMe.bag : 0), dead: m.dead };   // (the bag only comes when it changed)
    const prev = lastMe; lastMe = cur;
    if (!prev || prev.dead || cur.dead || now < quietUntil || state !== 'play') return;
    if (cur.hunger - prev.hunger >= 3) Sound.clip('eat', { vol: .7 });
    else if (cur.thirst - prev.thirst >= 3) Sound.clip('drink', { vol: .7 });
    else if (cur.bag > prev.bag) Sound.clip('pickup', { vol: .2 });   // (soft: it happens a lot)
  });
  ['respawned', 'welcome', 'died'].forEach(t => UI.net.on(t, () => { quietUntil = performance.now() + 2500; }));   // (a fresh start isn't a meal)
  // an axe (or anything) into a tree or palm (220 tells us each blow that lands)
  UI.chopSound = o => Sound.clip('chop', { vol: .6, at: { x: o.x, z: o.z } });
  if (window.__dbg) __dbg.sound = () => ({ ctx: !!Sound.ctx, loops: [...loops].map(([n, l]) => ({ n, want: l.want, gain: l.gain.gain.value, playing: !!l.src })),
    vol: Sound.chans ? Object.fromEntries(Object.entries(Sound.chans).map(([k, g]) => [k, +g.gain.value.toFixed(3)])) : null });
