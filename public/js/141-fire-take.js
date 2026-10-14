  // ================= Taking a fire apart (flag firetake) =================
  // Hold E on a fire you built, or anyone's that has burnt out (not the village's), and after a moment you take it apart: its stones
  // (and a hearth's clay) come back to you, and a bucket on it is left in a sack (fires.js takeFire).
  // A quick tap still feeds it, as before. A ring by the crosshair fills while you hold.
  (() => {
  const HOLD = .9;   // s
  const on = () => WG.feature('firetake');
  const mine = f => !!f && f.type === 'fire' && !f.eternal && me && ((f.by != null && f.by === me.id) || !(f.fuel > 0));   // (yours, or anyone's burnt out)
  let hold = null, keyAt = -1e9;   // hold: { fire, at } while the key is down on one of your fires
  const ring = document.createElement('div');
  ring.className = 'takering hidden'; ring.setAttribute('aria-hidden', 'true');
  ring.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="19" class="fg" pathLength="100"/></svg>';
  document.body.appendChild(ring);
  const css = document.createElement('style');
  css.textContent = `.takering{position:fixed;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -70px;pointer-events:none;z-index:6}
  .takering.hidden{display:none}
  .takering svg{width:100%;height:100%;transform:rotate(-90deg)}
  .takering circle{fill:none;stroke:rgba(43,33,31,.25);stroke-width:5}
  .takering circle.fg{stroke:#F3EAD6;stroke-dasharray:0 100;stroke-linecap:round}`;
  document.head.appendChild(css);
  const arc = ring.querySelector('.fg');

  UI.fireTake = { can: f => on() && mine(f) };
  // (the key itself, before the game's own E: so the hold only starts from a key press, not a tap on the phone's button)
  window.addEventListener('keydown', e => { if (e.code === prefs.binds.act && !e.repeat) keyAt = performance.now(); }, true);
  // E on one of your fires: wait to see whether it's a tap (feed it) or a hold (take it apart)
  UI.acts.push(() => {
    if (!on() || !mine(target) || performance.now() - keyAt > 80 || hold) return false;
    if (typeof bucketAction === 'function' && bucketAction()) return false;   // (a bucket or something to cook in hand: that comes first)
    hold = { fire: target, at: performance.now() };
    return true;
  });
  function release() {
    if (!hold) return;
    const h = hold; hold = null; ring.classList.add('hidden');
    if (performance.now() - h.at < HOLD * 1000 && net && state === 'play') {   // a tap: feed it, as E always did
      startSwing(hero, swingKindFor(h.fire));
      net.send({ t: 'act', target: 'f' + h.fire.id });
    }
  }
  window.addEventListener('keyup', e => { if (e.code === prefs.binds.act) release(); });
  addEventListener('blur', () => { hold = null; ring.classList.add('hidden'); });
  UI.onFrame(() => {
    if (!hold) return;
    if (state !== 'play' || target !== hold.fire) { hold = null; ring.classList.add('hidden'); return; }   // walked away, or looked elsewhere
    const k = (performance.now() - hold.at) / 1000 / HOLD;
    ring.classList.toggle('hidden', k < .15);
    arc.style.strokeDasharray = `${(Math.min(1, k) * 100).toFixed(1)} 100`;
    if (k >= 1) {
      if (net) net.send({ t: 'takefire', id: hold.fire.id });
      startSwing(hero, 'mine');
      hold = null; ring.classList.add('hidden');
    }
  });
  })();
