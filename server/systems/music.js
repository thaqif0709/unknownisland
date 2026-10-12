// Music (task S9, flag settlement; DESIGN.md section 13): the Musician, music and celebrations.
// - Reed the Musician washes up without his lute (he lost it in the wreck). Rivet can make one
//   (the `lute` recipe, crafting.js `at: 'rivet'`); hold it and press E beside Reed to give it to him
//   (villagers.js villagerJob asks reedTakeLute). From then on he plays it of an evening, and at
//   every celebration. The browser makes the sound (393-music.js: a plucked lute, a piano).
// - The Village Piano is a build project (content/projects.js `piano`, at WG.SETTLEMENT.piano). Built,
//   Reed plays it instead; and anyone can sit on its bench and play it ({ t: 'piano', on }): one at a
//   time, and Reed steps aside. Each key played ({ t: 'note', i, n }) is passed to everyone within
//   MUSIC.HEAR m, so the whole village hears the song as it's played. Notes can come from the piano
//   (sitting at it) or the instrument in your hand (lute, seed shaker, log drum).
// - Music calms: within MUSIC.RADIUS m of Reed playing, or of anyone who's played in the last
//   MUSIC.HEARD s, dread falls MUSIC.CALM a second more (players.js asks musicCalm).
// - Celebrations (a project built, a boss beaten): Reed plays, the others dance (villagers.js), and
//   Hob sets out a free feast (meals.js mealFeast).
const WG = require('../shared/world-gen');
const { RULES, SETTLEMENT: SITE } = WG;
const { REACH_SLACK } = require('./util');

const on = () => WG.feature('settlement');
const MU = () => RULES.SETTLEMENT.MUSIC;
const INSTRUMENTS = { piano: 1, lute: 1, seed_shaker: 1, log_drum: 1 };

const methods = {
  musicView() {
    const s = this.settlement;
    if (!on() || !s) return null;
    return { lute: !!s.lute, piano: !!(this.projectBuiltOn && this.projectBuiltOn('piano')), pianist: this.pianist || null };
  },
  // Reed takes the lute you hold out (villagers.js villagerJob). Returns his line, or null.
  reedTakeLute(p) {
    const s = this.settlement;
    if (s.lute) return null;
    if (!this.take(p, 'lute', 1)) return null;
    s.lute = true;
    this.sendMe(p);
    this.villageChanged();
    if (this.players && this.players.size) this.broadcast({ t: 'toast', msg: `${p.name} gave Reed a lute! There’ll be music at the fire tonight.` });
    return 'My... is this for me? Coconut and coir and a scrap of wire. It’s perfect. It’s better than the old one. Listen!';
  },
  // Reed with something to play (his lute, or the piano), so he plays rather than hums
  reedPlays() { return !!(this.settlement && (this.settlement.lute || (this.projectBuiltOn && this.projectBuiltOn('piano')))); },
  // Where Reed plays when he's playing: at the piano (if it's built and nobody else is on its bench),
  // or null (a log seat, as before)
  reedAtPiano() { return this.projectBuiltOn && this.projectBuiltOn('piano') && !this.pianist ? SITE.piano.bench : null; },

  // { t: 'piano', on }: sit at the piano (beside its bench) to play it, or get up
  pianoSit(p, { on: sit }) {
    const say = msg => this.send(p, { t: 'toast', msg });
    if (!on() || p.dead) return;
    if (!sit) { if (this.pianist === p.id) { this.pianist = null; this.villageChanged(); } return; }
    if (!(this.projectBuiltOn && this.projectBuiltOn('piano'))) return say('There’s no piano yet. Build it together at its site by the fire.');
    const B = SITE.piano.bench;
    if (Math.hypot(B.x - p.x, B.z - p.z) > MU().BENCH + REACH_SLACK) return;
    if (this.pianist && this.pianist !== p.id && this.players.has(this.pianist)) return say('Someone’s already at the piano.');
    this.pianist = p.id;
    this.villageChanged();
  },
  // { t: 'note', i, n }: a note played (n 0-60: the piano's 61 keys, C2 to C7) (the piano if you're at it, else the instrument in your hand)
  // { t: 'note', i, n, off }: off, the key let go of (the piano's damper), passed on the same way
  playNote(p, { i, n, off }) {
    if (!on() || p.dead || !INSTRUMENTS[i] || !Number.isInteger(n) || n < 0 || n > 60) return;
    if (i === 'piano') {
      if (this.pianist !== p.id) return;
      const B = SITE.piano.bench;
      if (Math.hypot(B.x - p.x, B.z - p.z) > MU().BENCH + 1 + REACH_SLACK) { this.pianist = null; this.villageChanged(); return; }
    } else { const h = this.held(p); if (!h || h.key !== i) return; }
    const now = Date.now(), key = off ? 'offTimes' : 'noteTimes';   // (not too many at once: a held key or a stuck finger; notes and lets-go each)
    p[key] = (p[key] || []).filter(t => now - t < 1000);
    if (p[key].length >= MU().RATE) return;
    p[key].push(now); if (!off) p.lastNoteAt = now;
    const x = i === 'piano' ? SITE.piano.x : p.x, z = i === 'piano' ? SITE.piano.z : p.z, msg = JSON.stringify(off ? { t: 'note', id: p.id, i, n, x, z, off: 1 } : { t: 'note', id: p.id, i, n, x, z });
    for (const q of this.players.values()) if (q !== p && Math.hypot(q.x - x, q.z - z) < MU().HEAR) this.sendRaw(q, msg);
  },
  // Is there music close enough to p to calm them? (players.js)
  musicCalm(p) {
    if (!on() || !this.settlement) return false;
    const R = MU().RADIUS, now = Date.now();
    const reed = this.villagers && this.villagers.get('reed');
    if (reed && reed.pose === 'play' && this.reedPlays() && Math.hypot(reed.x - p.x, reed.z - p.z) < R) return true;
    for (const q of this.players.values()) if (q.lastNoteAt && now - q.lastNoteAt < MU().HEARD * 1000 && Math.hypot(q.x - p.x, q.z - p.z) < R) return true;
    return false;
  },
};

const messages = {
  piano(p, msg) { return this.pianoSit(p, msg); },
  note(p, msg) { return this.playNote(p, msg); },
};

// the pianist walks off, or leaves: the bench is free again
function onTick() {
  if (!this.pianist) return;
  const p = this.players.get(this.pianist), B = SITE.piano.bench;
  if (!p || p.dead || Math.hypot(B.x - p.x, B.z - p.z) > MU().BENCH + 1.5) { this.pianist = null; this.villageChanged(); }
}

module.exports = { methods, messages, onTick };
