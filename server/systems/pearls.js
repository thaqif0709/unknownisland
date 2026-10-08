// Pearls (flag pearls, with caves): an oyster in each of the sea cave's rock pools
// (`pools` in its description, server/regions/landing.js; drawn by public/js/137-cave-looks.js).
// E beside one opens it: a pearl in your bag (one time in RULES.PEARLS.BLACK a black pearl), and
// a journal find. Each oyster gives one a day; by the next it has grown another. Which oysters
// are empty today is the island's, kept in memory (a restart grows them all back).
const WG = require('../shared/world-gen');
const Caves = require('../shared/caves');
const { RULES } = WG;
const { REACH_SLACK } = require('./util');

const on = () => WG.feature('pearls') && WG.feature('caves');
const P = () => RULES.PEARLS;

const methods = {
  // the oysters opened today, as [cave id, pool index]
  pearlsTaken() {
    if (!this.pearlDay || this.pearlDay !== this.day) { this.pearlDay = this.day; this.pearlsOpen = new Set(); }
    return [...this.pearlsOpen].map(k => { const [cave, i] = k.split(':'); return [cave, +i]; });
  },
  pearlsBroadcast() { this.broadcast({ t: 'pearls', taken: this.pearlsTaken() }); },
};

const messages = {
  // { t: 'pearl', cave, pool }: open that oyster
  pearl(p, { cave, pool }) {
    if (!on() || p.dead || p.knockedUntil > Date.now()) return;
    const c = p.under && p.under === cave && this.caveById(cave), spec = c && c.pools && c.pools[pool];
    if (!spec) return;
    const at = Caves.spotAt(c, spec[0], spec[1]);
    if (!at || Math.hypot(at.x - p.x, at.z - p.z) > P().REACH + REACH_SLACK) return;
    const lv = Caves.waterLevel(c, this.time);
    if (lv != null && lv - at.floor > .4) return this.send(p, { t: 'toast', msg: 'The sea is over the pool. Wait for the tide to go out.' });
    this.pearlsTaken();
    const k = `${cave}:${pool}`;
    if (this.pearlsOpen.has(k)) return this.send(p, { t: 'toast', msg: 'This oyster is empty. It will have grown another pearl by tomorrow.' });
    this.pearlsOpen.add(k);
    const black = Math.random() < 1 / P().BLACK, item = black ? 'black_pearl' : 'pearl';
    this.give(p, item, 1);
    this.sendMe(p);
    this.discover(p, item);
    this.send(p, { t: 'toast', msg: black ? 'You prise the oyster open: a black pearl!' : 'You prise the oyster open: a pearl.' });
    this.pearlsBroadcast();
  },
};

// at dawn every oyster has grown another
function onDawn() { if (on()) { this.pearlDay = null; this.pearlsBroadcast(); } }
function onJoin() { return on() ? { pearls: this.pearlsTaken() } : {}; }

module.exports = { methods, messages, onDawn, onJoin };
