// Chat and whispers.
const WG = require('../shared/world-gen');

const { isAdmin } = require('./util');

const methods = {
  // ================= Chat =================
  // Plain text goes to everyone on the island. Commands:
  //   /w <name or number> <message>   whisper to one person (/whisper, /tell, /msg too)
  //   /r <message>                    reply to whoever last whispered you
  //   /who                            who's on the island, with their numbers
  //   /help                           the list of commands
  //   /tp <name or number>            go straight to someone (in creative mode, so admins only)
  // The last few global messages are kept in memory so people who join see them.
  onChat(p, { text }) {
    const clean = String(text || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240);
    if (!clean) return;
    const sys = msg => this.send(p, { t: 'chat', kind: 'system', text: msg, at: Date.now() });
    const now = Date.now();
    p.chatTimes = (p.chatTimes || []).filter(t => now - t < 8000);
    if (p.chatTimes.length >= 6) return sys('Slow down a little.');
    p.chatTimes.push(now);
    if (clean[0] === '/') {
      const [cmd0, ...rest] = clean.slice(1).split(' '), cmd = cmd0.toLowerCase();
      if (cmd === 'w' || cmd === 'whisper' || cmd === 'tell' || cmd === 'msg') {
        const who = rest.shift(), body = rest.join(' ').trim();
        if (!who || !body) return sys('To whisper: /w name message');
        return this.whisper(p, this.findPlayer(who), body, who);
      }
      if (cmd === 'r' || cmd === 'reply') {
        const body = rest.join(' ').trim();
        if (!p.lastWhisperFrom) return sys('Nobody has whispered to you yet.');
        if (!body) return sys('To reply: /r message');
        return this.whisper(p, this.players.get(p.lastWhisperFrom), body, 'them');
      }
      if (cmd === 'who' || cmd === 'online') {
        return sys('On the island: ' + [...this.players.values()].map(q => `${q.name} (#${q.id})`).join(', '));
      }
      // For whoever runs the island (usernames in the ADMINS env var): open a region by hand.
      if (cmd === 'open' && isAdmin(p)) {
        const id = String(rest[0] || '').toLowerCase();
        return sys(this.openRegion(id) ? `The Veil will lift from ${id} at the next dawn.` : `Can't open "${id}" (already open, or not a region: ${WG.REGIONS.map(r => r.id).join(', ')}).`);
      }
      // ...and spawn a creature a few steps in front of you, for trying the mob framework (P5).
      if (cmd === 'spawn' && isAdmin(p)) {
        const kind = String(rest[0] || '').toLowerCase(), kinds = this.mobs.constructor.kinds();
        if (!kinds.includes(kind)) return sys(`Spawn what? ${kinds.join(', ')}`);
        const m = this.mobs.spawn(kind, p.x + Math.sin(p.face) * 6, p.z + Math.cos(p.face) * 6, { face: p.face + Math.PI });
        return sys(`A ${kind} (#${m.id}) appears.`);
      }
      // ...and call a boss to come now, in front of you, whatever its time and wherever it is (C0): /boss practice
      if (cmd === 'boss' && isAdmin(p)) {
        const id = String(rest[0] || '').toLowerCase(), ids = Object.keys(require('../bosses').BOSSES);
        if (!WG.feature('bosses')) return sys('Bosses are switched off (the bosses flag).');
        if (!ids.includes(id)) return sys(`Which boss? ${ids.join(', ')}`);
        const b = this.bossCall(id, { x: p.x + Math.sin(p.face) * 10, z: p.z + Math.cos(p.face) * 10, face: p.face + Math.PI, again: true, now: true });
        return sys(`${require('../bosses').BOSSES[b.id].name} comes, right in front of you.`);
      }
      // ...and clear a boss left over from testing (out, waiting or mid-fight): /bossclear mother
      if (cmd === 'bossclear' && isAdmin(p)) {
        const id = String(rest[0] || '').toLowerCase(), ids = Object.keys(require('../bosses').BOSSES);
        if (!ids.includes(id)) return sys(`Which boss? ${ids.join(', ')}`);
        return sys(this.bossForget(id) ? `${require('../bosses').BOSSES[id].name} is cleared, as if it had never been called.` : `${require('../bosses').BOSSES[id].name} has nothing saved to clear.`);
      }
      // ...and start the Landing's quest over (flag settlement, S0): /questreset
      if (cmd === 'questreset' && isAdmin(p)) {
        if (!WG.feature('settlement')) return sys('The quest line is switched off (the settlement flag).');
        const key = this.questReset();
        return sys(`The Landing's quest starts again from the first step${key ? ` (${key})` : ''}, and the Tidewife sleeps.`);
      }
      // ...and undo one player's building over a stretch of time (B2): /rollback name 30m
      if (cmd === 'rollback' && isAdmin(p)) {
        if (!WG.feature('building')) return sys('Building is switched off (the building flag).');
        const who = String(rest[0] || ''), m = /^(\d+)(m|h)?$/.exec(String(rest[1] || '30m'));
        if (!who || !m) return sys('To undo someone’s building: /rollback name 30m (or 2h).');
        const minutes = +m[1] * (m[2] === 'h' ? 60 : 1);
        (async () => {
          const q = this.findPlayer(who) || await this.store.findPlayerByName(who);
          if (!q) return sys(`Nobody called ${who}.`);
          const n = await this.blockRollback(q.id, minutes), name = q.name || q.username;
          sys(n ? `Undid ${n} block${n === 1 ? '' : 's'} of ${name}'s from the last ${rest[1] || '30m'}.` : `Nothing of ${name}'s to undo from the last ${rest[1] || '30m'}.`);
        })().catch(e => sys('The rollback failed: ' + e.message));
        return;
      }
      // ...and wipe the whole island back to day 1 for a fresh playthrough: /worldreset confirm
      if (cmd === 'worldreset' && isAdmin(p)) {
        if (String(rest[0] || '').toLowerCase() !== 'confirm') return sys('This wipes the whole island back to day 1 for everyone: every character and bag, every fire, building and chopped tree, bosses, the quest and the village. Accounts and looks are kept. Everyone is sent back to the title. Type /worldreset confirm to do it.');
        this.worldReset(p).catch(e => console.error(`[island ${this.id}] world reset failed:`, e.message));
        return;
      }
      // ...and set the village's stage by hand, to try each one (flag settlement, S1): /village camp
      if (cmd === 'village' && isAdmin(p)) {
        if (!WG.feature('settlement')) return sys('The village is switched off (the settlement flag).');
        const stage = String(rest[0] || '').toLowerCase(), all = WG.RULES.SETTLEMENT.STAGES;
        if (!all.includes(stage)) return sys(`The village is at ${this.settlement.stage}. Set it to: ${all.join(', ')}`);
        this.settlementSet(stage, 'an admin');
        return sys(`The village is now at ${stage}.`);
      }
      // ...and finish the village's build projects at once, or put them back (flag settlement, S2):
      // /build dock, /build all, /unbuild cookhouse, /unbuild all
      if ((cmd === 'build' || cmd === 'unbuild') && isAdmin(p)) {
        if (!WG.feature('settlement')) return sys('The village is switched off (the settlement flag).');
        const ids = require('./settlement').PROJECTS.map(x => x.id), want = String(rest[0] || '').toLowerCase();
        if (want !== 'all' && !ids.includes(want)) return sys(`Which one? ${ids.join(', ')}, or all`);
        const done = (want === 'all' ? ids : [want]).filter(id => this.projectForce(id, cmd === 'build', p));
        if (!done.length) return sys(cmd === 'build' ? 'Already built.' : 'Nothing built to take down.');
        return sys(cmd === 'build' ? `Built: ${done.join(', ')}.` : `Back to an empty site: ${done.join(', ')}.`);
      }
      // /villager hob, /villager all, /villager none (S3)
      if (cmd === 'villager' && isAdmin(p)) {
        if (!WG.feature('settlement')) return sys('The village is switched off (the settlement flag).');
        const ids = require('./villagers').VILLAGERS.map(v => v.id), want = String(rest[0] || '').toLowerCase();
        if (want !== 'all' && want !== 'none' && !ids.includes(want)) return sys(`Who? ${ids.join(', ')}, all, or none`);
        if (!this.villagerForce(want)) return sys('Already here.');
        return sys(want === 'none' ? 'The villagers are gone (until the quest brings them back).' : `Coming up from the shore: ${want === 'all' ? 'everyone' : want}.`);
      }
      // ...and play a minigame (P8): /minigame trivia hard
      if (cmd === 'minigame' && isAdmin(p)) {
        const type = String(rest[0] || '').toLowerCase(), types = this.minigames.constructor.types();
        if (!types.includes(type)) return sys(`Which one? ${types.join(', ')}`);
        const difficulty = ['easy', 'medium', 'hard'].includes(rest[1]) ? rest[1] : 'easy';
        this.minigames.start(p, type, { difficulty }).then(r => sys(r.won ? 'You won.' : `You lost (${r.reason}).`));
        return;
      }
      // ...and creative mode, for getting around quickly while testing (double-tap Space to fly),
      // like Minecraft's: /creative, /normal (or /survival), or /gamemode creative|normal
      if (['creative', 'normal', 'survival', 'gamemode', 'gm'].includes(cmd) && isAdmin(p)) {
        const want = ['gamemode', 'gm'].includes(cmd) ? String(rest[0] || '').toLowerCase() : cmd;
        const on = ['creative', 'c', '1'].includes(want), off = ['normal', 'survival', 's', '0'].includes(want);
        if (!on && !off) return sys(`You're in ${p.creative ? 'creative' : 'normal'} mode. /gamemode creative or /gamemode normal`);
        this.setCreative(p, on);
        return sys(on ? 'Creative mode: double-tap Space to fly (Space up, Shift down), and again to stop. /normal to go back.' : 'Normal mode.');
      }
      // ...and, in creative mode, go straight to another frog: /tp name (or number)
      if (cmd === 'tp' || cmd === 'teleport') {
        if (!p.creative) return sys('/tp works in creative mode.');
        const who = rest.join(' ').trim();
        if (!who) return sys('To go to someone: /tp name');
        const q = this.findPlayer(who);
        if (!q) return sys(`${who} isn't on the island right now. Type /who to see who is.`);
        if (q === p) return sys("You're already here.");
        if (p.dead) return sys("You can't, right now.");
        this.teleportTo(p, q);
        return sys(`You go to ${q.name}.`);
      }
      if (cmd === 'help' || cmd === '?') return sys('Commands: /w name message (whisper), /r message (reply to a whisper), /who (who is here). Anything else goes to everyone.');
      return sys(`There's no /${cmd0} command. Type /help for the list.`);
    }
    const msg = { t: 'chat', kind: 'all', from: p.name, id: p.id, text: clean, at: now };
    p.lastChatAt = now;   // (in a cave, the Crawler hears it, C2)
    this.chatLog = [...(this.chatLog || []), msg].slice(-30);
    if (!p.under) return this.broadcast(msg);
    // from underground (W9): clear to whoever is in the same cave, muffled to everyone else
    const muffled = JSON.stringify({ ...msg, text: this.muffle(clean), muffled: true }), clear = JSON.stringify(msg);
    for (const q of this.players.values()) this.sendRaw(q, q.under === p.under ? clear : muffled);
  },
  // Calling out (P11): everyone is told where you called from (nearby players hear it, from
  // your direction, and it shows on everyone's map for a minute). At most one every
  // RULES.CALL.GAP seconds.
  onCall(p) {
    const now = Date.now();
    if (p.dead || now - (p.lastCallAt || 0) < WG.RULES.CALL.GAP * 1000) return;
    p.lastCallAt = now;
    this.broadcast({ t: 'call', id: p.id, name: p.name, x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, under: p.under || 0 });
  },
  // A name (any case) or a number (with or without #).
  findPlayer(who) {
    const w = String(who).replace(/^#/, '').toLowerCase();
    for (const q of this.players.values()) if (q.name.toLowerCase() === w || String(q.id) === w) return q;
    return null;
  },
  whisper(p, q, body, asked) {
    const now = Date.now();
    if (!q) return this.send(p, { t: 'chat', kind: 'system', text: `${asked} isn't on the island right now. Type /who to see who is.`, at: now });
    if (q === p) return this.send(p, { t: 'chat', kind: 'system', text: 'You whisper to yourself. Nobody answers. Probably.', at: now });
    q.lastWhisperFrom = p.id;
    this.send(q, { t: 'chat', kind: 'whisper', from: p.name, id: p.id, text: body, at: now });
    this.send(p, { t: 'chat', kind: 'whisper', to: q.name, toId: q.id, text: body, at: now });
  },
};

// Messages from the client this system answers (msg.t -> handler; `this` is the Island).
const messages = {
  chat(p, msg) { return this.onChat(p, msg); },
  call(p) { return this.onCall(p); },
};

module.exports = { methods, messages };
