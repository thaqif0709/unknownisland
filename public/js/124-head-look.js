  // ================= The head follows the camera (flag headlook) =================
  // Turning the camera turns your frog's head to look the same way (up to about 63° either side; with
  // the camera round in front of it, looking back at you, the head stays forward), and tilting it
  // tips the head up or down. Friends see it: the head's two angles go with your position ('pos'
  // look), and come back in everyone's snapshot row (values 9 and 10). Eased, so it turns smoothly;
  // applied after every other pose (finishPose, 120), on top of the walk's own head sway.
  (() => {
  const on = () => WG.feature('headlook');
  const H = { YAW: 1.1, BEHIND: 2.3, UP: -.45, DOWN: .3 };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  // where your own head looks: the camera's way against the way you face, and its tilt
  // (third person: the usual camera pitch, .55, is level; first person: the look itself, 390)
  function mine() {
    if (!hero || hero.sleeping) return [0, 0];
    const rel = wrap(yaw + Math.PI - face);
    const hy = Math.abs(rel) > H.BEHIND ? 0 : clamp(rel, -H.YAW, H.YAW);
    const hx = firstPerson ? clamp(-clamp((.35 - pitch) * 1.3, -1.35, 1.35) * .6, H.UP, H.DOWN) : clamp((pitch - .55) * .8, H.UP, H.DOWN);
    return [+hy.toFixed(2), +hx.toFixed(2)];
  }
  function apply(av, dt) {
    if (!on() || !av || !av.head) return;
    const want = av === hero ? mine() : av.lookTo || [0, 0];
    const L = av._look || (av._look = [0, 0]), k = Math.min(1, dt * 8);
    L[0] += (want[0] - L[0]) * k; L[1] += (want[1] - L[1]) * k;
    if (av.sleeping || av.atk) return;   // (asleep, or a sword move holding the head: as posed)
    av.head.rotation.y = (av.limbs ? av.head.rotation.y : 0) + L[0] * (av.flip || 1);   // (mirrored, right-handed: 120's rightHanded) (the frog with limbs sways its head each frame, 121; the first frog doesn't, so set, not added)
    av.head.rotation.x += L[1];
  }
  UI.net.on('snap', m => { for (const e of m.p) { const r = remotes.get(e[0]); if (r) r.av.lookTo = e.length > 10 ? [e[9], e[10]] : null; } });
  UI.headLook = { on, apply, mine };
  })();
