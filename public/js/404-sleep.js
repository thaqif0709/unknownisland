  // ================= Sleeping through the night (task Z1, flag `sleepskip`) =================
  // While you sleep at night a small note says how many are asleep ("2 of 3 asleep"); once
  // everyone is, the night runs on to morning in a few seconds (server/systems/sleep.js: the sky
  // just follows the clock). Sleeping itself is 145-hearth-checkpoints.js's: hold V by a lit fire.
  const sleepCss = document.createElement('style');
  sleepCss.textContent = `#sleepNote{position:fixed;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);z-index:30;
background:rgba(43,33,31,.78);color:#F4ECD8;font:600 13px sans-serif;padding:6px 12px;border-radius:999px;pointer-events:none;white-space:nowrap}
#sleepNote.hidden{display:none}`;
  document.head.appendChild(sleepCss);
  const sleepNote = document.createElement('div');
  sleepNote.id = 'sleepNote'; sleepNote.className = 'hidden'; sleepNote.setAttribute('role', 'status');
  document.body.appendChild(sleepNote);
  let nightSleep = { asleep: 0, of: 0, skip: false };
  function showSleepNote() {
    const mine = !!(hero && hero.sleeping), night = WG.isNight(t);
    let text = '';
    if (nightSleep.skip) text = 'The night passes…';
    else if (mine && night) text = nightSleep.asleep >= nightSleep.of ? 'Everyone is asleep…' : `${nightSleep.asleep} of ${nightSleep.of} asleep. The night passes when everyone sleeps.`;
    sleepNote.textContent = text;
    sleepNote.classList.toggle('hidden', !text || !WG.feature('sleepskip') || state !== 'play');
  }
  UI.net.on('welcome', m => { nightSleep = m.nightsleep || { asleep: 0, of: 0, skip: false }; showSleepNote(); });
  UI.net.on('nightsleep', m => { nightSleep = m; showSleepNote(); });
  UI.net.on('sleep', () => showSleepNote());
  let sleepNoteAt = 0;
  UI.onFrame(() => { if ((sleepNoteAt += 1) % 30 === 0) showSleepNote(); });   // (night falling or ending while you lie there)
  if (window.__dbg) __dbg.nightSleep = () => ({ ...nightSleep, note: sleepNote.classList.contains('hidden') ? '' : sleepNote.textContent });
