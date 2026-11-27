  // ================= Loop =================
  const clock = new THREE.Clock();
  const tagV = new THREE.Vector3();
  let elapsed = 0, lastDayLabel = '', growTimer = 0, pooledLights = null, seaWasHidden = false, frameNo = 0;
  // The sea's swell, worked out on the graphics card from where each corner of the sea is (it used to
  // be 12,800 corners worked out and sent to it every frame): chained on after the caves' cut-out
  // (135) and the painted sea (139), for the sea and its flat ink colour alike.
  const seaWave = { sTime: { value: 0 }, sAmp: { value: 1 } };
  for (const m of [seaMat, seaInkMat]) {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      prev.call(m, sh, r);
      Object.assign(sh.uniforms, seaWave);
      sh.vertexShader = 'uniform float sTime, sAmp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec4 sw = modelMatrix * vec4(transformed, 1.0); transformed.y += (sin(sw.x * .25 + sTime * 1.1) * .09 + cos(sw.z * .3 + sTime * .9) * .09) * sAmp; }`);
    };
    m.needsUpdate = true;
  }
  let lightScanAt = 0; const spareLights = [], _lightAt = new THREE.Vector3();   // (the light budget, before the render)
  const inGame = () => state === 'play' || state === 'dead';

  const upLight = new THREE.Vector3(0, 1, .25).normalize();   // (night light with the moon down: 390 tick)
  function tick() {
    const raw = clock.getDelta(), dt = Math.min(raw, .05); elapsed += dt;
    if (window.__dbg) renderer.info.reset();
    // Everything around this point is loaded: you in the game, the title view otherwise.
    if (Cut.on) updateCutscene(Math.min(raw, .25));   // real time, so slow devices don't stretch it
    const focusX = Cut.on ? Cut.focus.x : inGame() ? px : TITLE.x, focusZ = Cut.on ? Cut.focus.z : inGame() ? pz : TITLE.z;
    if (Cut.on && Cut.view) updateChunks(focusX, focusZ, 12, Cut.view, Cut.propView); else updateChunks(focusX, focusZ);

    // Time runs locally between server snapshots.
    if (inGame()) { t = WG.advanceT(t, dt); if (t >= 1) t -= 1; }
    else if (state === 'title' || state === 'connecting') t = .3 + Math.sin(elapsed * .02) * .02;
    if (Cut.on && Cut.tod != null) {   // t holds the island's real time here (snaps keep it right)
      const d = ((t - Cut.tod) % 1 + 1.5) % 1 - .5;   // shortest way round the clock
      t = (Cut.tod + d * (Cut.blend || 0) + 1) % 1;
    }
    if (window.__dbg && __dbg.t != null) t = __dbg.t;   // debug only

    let sunI = sky(t);
    const grey = Cut.on && Cut.grey ? Cut.grey : inGame() ? (env.storm ? .6 : env.rain ? .42 : env.fogStorm ? .2 : 0) : 0;
    // how far into the night (from the sun's height, last frame's: near enough): the sky, its haze,
    // the fog and the light all go properly dark, a deep blue rather than black
    const nightDark = clamp((-sunDir.y + .06) / .22, 0, 1);
    if (grey) { skyCol.lerp(cA.setRGB(.55, .55, .56).multiplyScalar(1 - .8 * nightDark), grey); sunI *= 1 - grey * .6; }   // (rain cloud is dark at night, not grey)
    skyCol.multiplyScalar(1 - .5 * nightDark);
    if (inGame() && env.storm && (nextFlash -= dt) <= 0) { nextFlash = 6 + Math.random() * 14; flash = .25; }
    if (flash > 0) { flash -= dt; skyCol.lerp(cA.setRGB(1, 1, .96), Math.max(0, flash) * 3); sunI = Math.max(sunI, flash * 3); }
    if (Cut.on) {   // under the waves: dark water closes in
      const k = Cut.under || 0; skyCol.lerp(teal, k); sunI *= 1 - k * .8;
      scene.fog.near = Cut.fogNear ?? lerp(50, 4, k); scene.fog.far = Cut.fogFar ?? lerp(125, 62, k);   // (or the cutscene's own haze: 361's open sea and its view from the air)
      const dry = k < .5; clouds.forEach(c2 => { c2.visible = dry; }); mist.visible = dry;
      const far = Cut.far || (dry ? 400 : 58);   // underwater you can't see the island at all
      if (camera.far !== far) { camera.far = far; camera.updateProjectionMatrix(); inkMat.uniforms.far.value = far; }
    }
    scene.background = skyCol; scene.fog.color.copy(skyCol).lerp(cB.set(0xEFE6D2), .35 * sunI);
    const ang = (t - .25) * Math.PI * 2;
    // the sun's path through the year: its declination from where it is on the ecliptic (052; on the
    // equator it always rises due east and sets due west, a little north or south of overhead at noon)
    const dec = UI.stars ? UI.stars.sunAt(day, t).dec : -Math.atan(SUN_TILT), cd = Math.cos(dec);
    sunDir.set(cd * Math.cos(ang), cd * Math.sin(ang), -Math.sin(dec));
    if (UI.stars) { const m = UI.stars.moonAt(day, t); UI.stars.dirOf(m.ra, m.dec, UI.stars.lstAt(day, t), moonDir); }   // (where its phase puts it: 052)
    else moonDir.set(-cd * Math.cos(ang), -cd * Math.sin(ang), Math.sin(dec));
    const lightDir = sunDir.y > -.05 ? sunDir : moonDir.y > .05 ? moonDir : upLight;   // shadows follow whichever is up (with neither, from overhead)
    sun.position.set(px + lightDir.x * 50, Math.max(lightDir.y, .12) * 50, pz + lightDir.z * 50);
    sun.target.position.set(px, 0, pz);
    // the sun and moon sit just inside the camera's far limit (2 km with the far view), so far-off
    // hills never rise in front of them; scaled to look the same size as at 300 m
    const skyD = Math.max(300, camera.far * .92), skyK = skyD / 300;
    sunDisc.position.copy(camera.position).addScaledVector(sunDir, skyD); sunDisc.visible = sunDir.y > -.12;
    moonDisc.position.copy(camera.position).addScaledVector(moonDir, skyD); moonDisc.visible = moonDir.y > -.12;
    sunDisc.scale.set(46 * skyK, 46 * skyK, 1); moonDisc.scale.set(34 * skyK, 34 * skyK, 1);
    // their glow: brightest high in a clear sky, dimmer low down (and the moon's with its phase);
    // the halo breathes a little and the sun's beams turn slowly
    const sunUp = clamp((sunDir.y + .12) / .3, 0, 1), moonUp = clamp((moonDir.y + .12) / .3, 0, 1);
    const clear = env.weather === 'storm' || env.weather === 'fogstorm' ? .25 : env.weather === 'rain' ? .5 : 1, breathe = 1 + Math.sin(elapsed * .9) * .05;
    for (const [s, d, k] of [[sunGlow, sunDir, 190], [sunRays, sunDir, 150], [moonGlow, moonDir, 170]]) {
      s.position.copy(camera.position).addScaledVector(d, skyD * 1.002); s.scale.set(k * skyK * breathe, k * skyK * breathe, 1);
    }
    const moonLit = 1 - Math.abs(((env.phase || 0) % 8) - 4) / 4;   // 1 full, 0 new
    sunGlow.material.opacity = .85 * sunUp * clear; sunRays.material.opacity = .45 * sunUp * clear;
    // by day the moon is pale: only its lit part shows against the blue (the dark side lets the sky through), no glow
    const dayMoon = clamp((sunDir.y + .05) / .25, 0, 1);
    moonGlow.material.opacity = (.25 + .75 * moonLit) * moonUp * clear * (1 - dayMoon);
    moonDisc.material.blending = dayMoon > .05 ? THREE.AdditiveBlending : THREE.NormalBlending; moonDisc.material.opacity = 1 - .45 * dayMoon;
    sunRays.material.rotation = elapsed * .03;
    sunGlow.visible = sunRays.visible = sunDisc.visible; moonGlow.visible = moonDisc.visible;
    if (Cut.on && Cut.under > .5) sunDisc.visible = moonDisc.visible = false;
    mist.position.copy(camera.position); mist.position.y = camera.position.y + 12;
    mist.rotation.y = elapsed * .004;
    // the haze takes on the sky's colour (lighter), and thins out by day so the blue shows
    mist.material.color.copy(skyCol).lerp(cB.setRGB(1, 1, 1), .45 * (1 - nightDark)).multiplyScalar((.6 + sunI * .4) * (1 - .4 * nightDark));
    mist.material.opacity = .85 - sunI * .45;
    rain.update(elapsed, inGame() && !!env.rain && !(Cut.on && Cut.under > .5) && !stats.indoors, !!env.storm, camera.position.x, camera.position.y, camera.position.z);
    sun.color.copy(sunCol); sun.intensity = (.15 + sunI * .58) * (1 - (.6 - .4 * moonLit) * nightDark);   // (at night: the moon's light, enough to see by, more at full moon)
    hemi.intensity = (.35 + sunI * .2) * (1 - .5 * nightDark);
    hemi.color.set(sunI < .2 ? 0x7A8AB6 : 0xFFF6E6);
    const night = isNight(t);

    // fog map and the ink shader's fog/dread inputs
    if ((fogTimer -= dt) <= 0) {
      fogTimer = .25;
      const lights = [], k = env.lightMul || 1;   // rain shrinks every light
      fires.forEach(f => { if (f.fuel > 0) lights.push({ x: f.x, z: f.z, r: WG.FIRES[f.kind].warm * 1.4 * k }); });
      lanterns.forEach(l => { if (l.clear > 0) lights.push({ x: l.x, z: l.z, r: l.clear * k }); });   // shrinks as the fog reclaims it
      if (inGame() && myPatches.includes('firefly_jar')) lights.push({ x: px, z: pz, r: 3.5 });
      if (Cut.on && Cut.light) lights.push(Cut.light);
      if (WG.feature('torchlight') && inGame()) {   // torches: yours, friends', planted (138-torches.js; the server agrees)
        const R = RULES.TORCH.LIGHT;
        if (torchOf(hero) && !myCave) lights.push({ x: px, z: pz, r: R });
        remotes.forEach(r => { if (torchOf(r.av) && !r.dead && !r.av.under) { const q = r.remote.sample(); lights.push({ x: q.x, z: q.z, r: R }); } });
        UI.torches.planted().forEach(p => lights.push({ x: p.x, z: p.z, r: R }));
      }
      if (UI.lampLights) UI.lampLights(lights);   // crystal lamps in hand (117-teeth-depths.js; the server agrees)
      remotes.forEach(r => { if (r.patches && r.patches.includes('firefly_jar') && !r.dead) { const q = r.remote.sample(); lights.push({ x: q.x, z: q.z, r: 3.5 }); } });
      updateFogMap(focusX, focusZ, t, lights);
    }
    if ((mapTimer -= dt) <= 0) {
      mapTimer = .3;
      if (!ui.map.classList.contains('gone')) renderMap();
      if (!ui.minimap.classList.contains('hidden')) renderMinimap();
    }
    if (window.__dbg && __dbg.forceDread != null) stats.dread = __dbg.forceDread;   // debug only
    dreadShown += ((inGame() ? stats.dread / 100 : 0) - dreadShown) * Math.min(1, dt * 1.5);
    inkMat.uniforms.dread.value = dreadShown;
    inkMat.uniforms.seeFar.value = inGame() && (myPatches.includes('moon_wing') || (UI.fed && UI.fed() === 'sight')) ? .65 : 1;   // (a glowcap broth, flag forage: 393)
    inkMat.uniforms.night.value = WG.nightFactor(t);
    inkMat.uniforms.time.value = elapsed;
    {   // contact shading and cloud shadows (020): not on Low, nor once Auto has cut the screen filters back (031 fxCut)
      const U = inkMat.uniforms, pe = camera.projectionMatrix.elements, AO_R = .55;   // (how far round a pixel it looks, m)
      U.ao.value = lowGfx || fxCut >= 2 ? 0 : .55;
      U.aoK.value.set(.5 * AO_R * pe[0], .5 * AO_R * pe[5]);
      // cloud shadows: under an open sky by day only (rain cloud shades everything alike), not underground or under water
      const open = inGame() && !myCave && !(typeof swim !== 'undefined' && swim.under) && !(Cut.on && Cut.under > .3);
      const want = open && !lowGfx ? clamp(sunDir.y * 4, 0, 1) * (env.storm || env.rain ? 0 : env.fogStorm ? .4 : 1) * .24 : 0;
      U.cloudSh.value += (want - U.cloudSh.value) * Math.min(1, dt * .8);
    }
    if (knockT > 0) knockT -= dt;
    updatePhantom(dt);
    updateExtra(dt);
    Sound.update(dt);
    const cloudTint = .35 + sunI * .65;
    updateCrests(elapsed, cloudTint);
    updatePuffs(dt, elapsed);
    updateChips(dt);
    clouds.forEach(c => {
      // drift east with the wind; wrap within 260 units of you so the sky is never empty
      const u = c.userData, W = 260, wx = u.bx + elapsed * u.speed;
      c.position.set(focusX + ((((wx - focusX) % W) + W * 1.5) % W) - W / 2, u.y, focusZ + ((((u.bz - focusZ) % W) + W * 1.5) % W) - W / 2);
      c.material.color.setRGB(cloudTint, cloudTint, Math.min(1, cloudTint * 1.08));
    });
    const cell = SEA_W / SEA_SEG;
    sea.position.set(Math.round(camera.position.x / cell) * cell, 0, Math.round(camera.position.z / cell) * cell);
    seaWave.sTime.value = elapsed; seaWave.sAmp.value = seaAmp;   // (the swell itself is the vertex shader's: below)

    // Fires: burn down locally, the server corrects about once a second.
    const lit = [];
    fires.forEach(f => {
      if (inGame()) f.fuel = Math.max(0, f.fuel - dt * WG.FIRES[f.kind].burn);
      const on = f.fuel > 0, s = on ? clamp(f.fuel / 40, .35, 1) * (f.kind === 'hearth' ? 1.3 : 1) * (f.id === RULES.SETTLEMENT.FIRE_ID && UI.villageFireLevel ? UI.villageFireLevel() : 1) : 0;   // (the village's fire burns low by day: 399)
      f.flameGroup.scale.setScalar(s || 1);
      f.flames.forEach(fl => {
        if (fl.ember) { fl.m.visible = true; fl.m.material = on && Math.sin(elapsed * 2 + fl.ph) > -.6 ? emberM : charM; return; }
        fl.m.visible = on;
        if (!on) return;
        const k = Math.sin(elapsed * fl.sp + fl.ph), k2 = Math.sin(elapsed * fl.sp * .63 + fl.ph * 2);
        fl.m.scale.set(1 - k * .08, 1 + k * .22 + k2 * .1, 1 - k * .08);
        fl.m.rotation.y += .6 / 60;
      });
      if (on) lit.push({ f, s, d: Math.hypot(f.x - px, f.z - pz) });
    });
    if ((puffNext -= dt) <= 0) {
      puffNext = lowGfx ? .5 : .22;
      for (const e of lit) if (Math.hypot(e.f.x - camera.position.x, e.f.z - camera.position.z) < 50) emitPuff(e.f);
    }
    lanterns.forEach(l => {
      if (l.lit && inGame()) { l.fuel = Math.max(0, l.fuel - dt); }
      if (l.lit) lit.push({ f: l, s: 1, d: Math.hypot(l.x - px, l.z - pz), lantern: true });
    });
    if (UI.villageLamps) for (const l of UI.villageLamps()) lit.push({ f: l, s: 1, d: Math.hypot(l.x - px, l.z - pz), lamp: true });   // the village's lamp posts (399-settlement.js)
    lit.sort((a, b) => a.d - b.d);
    // The few lights go to the nearest fires and lamps, but each stays with its own as you walk:
    // one no longer among the nearest fades out where it is, and only then moves on to fade in at
    // the next (no lamp going suddenly dark while another lights up at once).
    const near = new Map(); for (const e of lit.slice(0, fireLights.length)) near.set(e.f, e);
    const lightHeld = new Set(fireLights.map(l => l.userData.src).filter(Boolean));
    const lightFree = fireLights.filter(l => !l.userData.src);
    for (const [f, e] of near) if (!lightHeld.has(f) && lightFree.length) { const u = lightFree.shift().userData; u.src = f; u.k = 0; u.e = e; }
    const ease = Math.min(1, dt * 2.5);
    fireLights.forEach((l, i) => {
      const u = l.userData;
      if (!u.src) { l.intensity = 0; return; }
      const e = near.get(u.src);
      if (e) u.e = e;
      u.k = (u.k || 0) + ((e ? 1 : 0) - (u.k || 0)) * ease;
      if (!e && u.k < .02) { u.src = null; l.intensity = 0; return; }
      const E = u.e, h = E.lamp ? E.f.y - groundAt(E.f.x, E.f.z) : E.lantern ? (E.f.big ? 2.8 : 1.6) : 1.1;
      l.position.set(E.f.x, groundAt(E.f.x, E.f.z) + h, E.f.z);
      l.distance = E.lamp ? 12 : E.lantern ? (E.f.big ? 30 : 18) : 14;
      l.intensity = u.k * (E.lamp ? 1.25 + Math.sin(elapsed * 4 + i) * .06 : E.lantern ? 1.4 + Math.sin(elapsed * 3 + i) * .1 : (1.5 + Math.sin(elapsed * 11 + i) * .25) * E.s);
    });

    // Your own castaway: moved locally, reported to the server.
    let moving = false, wantSprint = false;
    if (state === 'play') {
      const free = !blocksInput() && knockT <= 0 && !stats.down;
      let ix = free ? (held('right') || keys.ArrowRight ? 1 : 0) - (held('left') || keys.ArrowLeft ? 1 : 0) + joy.x : 0;
      let iz = free ? (held('forward') || keys.ArrowUp ? 1 : 0) - (held('back') || keys.ArrowDown ? 1 : 0) - joy.y : 0;
      const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
      wantSprint = free && l > .08 && (held('sprint') || runToggle || joy.run) && !flying;   // (flying: Shift sinks instead)
      running = WG.stepEnergy(nrg, dt, wantSprint, travelDrain());   // (climbing and gliding use energy too)
      if (UI.ride) moving = UI.ride.step(dt, ix, iz);   // on a raft or a zip line: it carries you (394-rafts.js)
      else if (flying) moving = flyStep(dt, ix, iz);   // creative mode (387-creative.js)
      else if (climb) { stepClimb(dt, ix, iz); moving = climbMoving; }   // on a trunk or a cliff (385-climbing.js)
      else if (glide) { const [gx, gz] = glideDir(ix, iz); hop.fwd = RULES.TRAVEL.GLIDE_SPEED; hop.fx = gx; hop.fz = gz; }
      const leaping = !climb && !flying && !UI.ride && hop.air && hop.fwd > 0;
      if (!climb && !flying && !UI.ride && (l > .08 || leaping)) {
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
        const dx = rx * ix + fx * iz, dz = rz * ix + fz * iz;
        // a bit slower through the air, so you can land on the rock you jumped at instead of sailing past it
        // (and none while gliding: the glide's drift carries you, steered by the keys)
        const spd = glide ? 0 : swim.on ? swimSpeed(running) * Math.min(1, l) * (swim.level || 1) : ((myCave ? caveDepth() > CAVE.WADE : heightAt(px, pz) < .1 && !onDeck()) && !myPatches.includes('tide_shell') ? RULES.WADE_SPEED : RULES.WALK_SPEED) * WG.speedMult(running, nrg.exhausted) * Math.min(1, l) * (hop.air ? .6 : 1) * (UI.guarding && UI.guarding() ? .5 : 1);   // (behind your guard you walk slowly: 392-combat2.js)
        let nx = px + dx * spd * dt, nz = pz + dz * spd * dt;
        if (l > .08 && (!leaping || jumpClimb()) && tryGrab(dx / l, dz / l)) { nx = px; nz = pz; }   // walked (or, with jumpclimb, jumped) into a climbable trunk or cliff: grab it
        else if (cliffBlocks(nx, nz)) { nx = px; nz = pz; if (l > .08) climbHintAt(dx / l, dz / l); }   // too steep to walk up
        else if (l > .08 && !hop.air) climbHintAt(dx / l, dz / l);   // (with jumpclimb: walking at a tall palm says how to climb it)
        if (leaping) { nx += hop.fx * hop.fwd * dt; nz += hop.fz * hop.fwd * dt; }   // a charged jump carries you forward
        // caves (W9): their walls, and the way in and out at the mouth; slide along walls
        let cs = caveStep(nx, nz);
        if (cs.k === 'block') { if (caveStep(nx, pz).k !== 'block') nz = pz; else if (caveStep(px, nz).k !== 'block') nx = px; cs = caveStep(nx, nz); }
        // the Veil: you can't walk into land that isn't open yet; it turns you around
        const veiled = cs.k === 'surface' && veilBlocks(nx, nz) && !veilBlocks(px, pz);
        if (veiled) veilTurn();
        if (cs.k !== 'block' && (cs.k === 'in' || heightAt(nx, nz) > -1 || swimWater(nx, nz) || (dockTop(nx, nz) != null && hop.y >= dockTop(nx, nz) - RULES.SETTLEMENT.DOCK_DECK.STEP)) && !veiled) {
          const under = cs.k === 'in';   // in a cave, the things up on the ground aren't in your way
          const push = o => {
            if (o.state.gone || o.type === 'dig' || (UI.things[o.type] && UI.things[o.type].solid === false)) return;
            const bt = o.type === 'village' || o.type === 'project' || o.type === 'wreck' ? blockerTop(o) : o.top;   // (the village, projects and the wreck: as high as their models stand there, 381)
            const top = bt != null ? bt - Math.max(groundAt(nx, nz), -.75) : topOf(o);   // (a blocker with its own top: a height over the sea, e.g. a crate on the dock)
            if (hop.y > 0 && hop.y >= top - .05) return;   // high enough (or standing on top): pass over it
            if (o.base != null && hop.y + FROG_H < o.base - Math.max(groundAt(nx, nz), -.75)) return;   // (and wading under the dock, the things on it are over your head)
            // off the ground (jumping, or standing on something) and up among the leaves: they're solid.
            // On foot you walk under and around trees as before, so palms and their coconuts stay reachable.
            if ((o.type === 'tree' || o.type === 'palm') && o.mesh && hop.y > .05 && hop.y + FROG_H > o._leafBottom && hop.y < o._top) {
              const ox = nx - o.x, oz = nz - o.z, d = Math.hypot(ox, oz), min = o._leafR + .25;   // up among the leaves: they're solid
              if (d < min && d > 0) { nx = o.x + ox / d * min; nz = o.z + oz / d * min; }
              return;
            }
            const ox = nx - o.x, oz = nz - o.z, d = Math.hypot(ox, oz), min = radius(o) + .3;
            if (d < min && d > 0) { nx = o.x + ox / d * min; nz = o.z + oz / d * min; }
          };
          if (!under) { nearbyObjects(nx, nz, push); fires.forEach(push); lanterns.forEach(push); carvings.forEach(push); if (board) push(board); UI.blockers.forEach(push); if (UI.blocks) { const q = UI.blocks.push(nx, nz, hop.y); nx = q[0]; nz = q[1]; } }   // (blocks: 402-blocks.js)
          // other frogs are solid too (unless you jump clean over one)
          if (hop.y < 1.5) remotes.forEach(r => {
            if (r.dead || (r.av.under || 0) !== (under ? cs.cave.id : 0)) return;
            const q = r.remote.sample(), ox = nx - q.x, oz = nz - q.z, d = Math.hypot(ox, oz), min = .7;
            if (d < min && d > 0) { nx = q.x + ox / d * min; nz = q.z + oz / d * min; }
          });
          px = nx; pz = nz;
          caveCommit(cs);
        }
        if (l > .08) {
          const tf = Math.atan2(dx, dz);
          let df = tf - face; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
          face += df * Math.min(1, dt * 12);
          moving = true;
          if (sitting) setSitting(false);   // walking off stands you up
        }
      }
      if (!climb && !UI.ride) slideOffCliff(dt);   // on a cliff without holding on: down you go
      // in first person you face where you look, so friends see you turn and zooming back out finds
      // your frog facing the way you were looking (not where you last walked)
      if (firstPerson && WG.feature('firstperson') && !climb && !UI.ride && !sitting && !flying) face = Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
      const now = performance.now();
      const cam = Math.atan2(px - camera.position.x, pz - camera.position.z);   // which way you're looking
      const pose = travelPose(), standNow = pose ? hop.y : (hop.floor || 0);   // how high you are, for friends
      const look = UI.headLook && UI.headLook.on() ? UI.headLook.mine() : null;   // (where your head looks: 124)
      const changed = Math.abs(px - lastSent.x) > .01 || Math.abs(pz - lastSent.z) > .01 || Math.abs(face - lastSent.face) > .02
        || (look && (!lastSent.look || Math.abs(look[0] - lastSent.look[0]) > .04 || Math.abs(look[1] - lastSent.look[1]) > .04))
        || moving !== lastSent.moving || wantSprint !== lastSent.sprint || Math.abs(cam - lastSent.cam) > .04 || Math.abs(standNow - (lastSent.stand || 0)) > .05 || pose !== lastSent.pose;
      if (net && net.open && !(window.__dbg && __dbg.noSend) && ((changed && now - lastSent.at > 66) || now - lastSent.at > 1000)) {
        net.send({ t: 'pos', x: px, z: pz, face, moving, sprint: wantSprint, cam, stand: +standNow.toFixed(2), pose: pose || undefined, under: myCave ? myCave.id : undefined, look: look || undefined });
        lastSent = { at: now, x: px, z: pz, face, moving, sprint: wantSprint, cam, stand: standNow, pose, look };
      }
    }
    stepHop(hop, dt);
    if (hero) {
      hero.bench = sitting && (hop.floor || 0) > .2;   // (sitting up on a seat: legs hang, 120-castaways.js)
      poseCastaway(hero, px, pz, face, moving ? (running ? 2 : 1) : 0, state === 'dead' || knockT > 0, dt, elapsed); applyHop(hero, hop.y, hop.air, hop.land, hop.charge >= 0 ? hop.charge / CHARGE_FULL : 0);
      if (travelPose()) poseTravel(hero, travelPose(), elapsed, moving);
      hero.leafGlide = travelPose() === 'glide' && UI.leafGlider && UI.leafGlider.on();
      finishPose(hero, dt, elapsed, moving);
    }

    animateBugs(elapsed);
    updatePots(dt);
    pulseDrops(elapsed);
    animateCarvings(dt);
    if (state === 'play' && env.drowning && isNight(t) && (nextTremor -= dt) <= 0) { nextTremor = 25 + Math.random() * 35; tremor = 1.6; Sound.rumble(); }
    washups.forEach(w => { if (w.mesh.userData.bell) w.mesh.userData.bell.rotation.z = Math.sin(elapsed * 3 + w.id) * .25; if (w.mesh.userData.pool) tidePool(w.mesh.userData.pool); });

    // Other castaways, played back smoothly.
    remotes.forEach(r => {
      const s = r.remote.sample();
      if (r.knockT > 0) r.knockT -= dt;
      if (r.bubble && (r.bubbleT -= dt) <= 0) { r.bubble = null; renderTag(r); }
      r.av.bench = (r.stand || 0) > .2;   // (sitting up on something: legs hang, 120-castaways.js)
      poseCastaway(r.av, s.x, s.z, s.face, s.moving, !!s.dead || r.knockT > 0, dt, elapsed);
      r.standS = (r.standS || 0) + ((r.stand || 0) - (r.standS || 0)) * Math.min(1, dt * 8);   // standing on a rock
      r.av.root.position.y += r.standS;
      if (r.pose) poseTravel(r.av, r.pose === 1 ? 'climb' : r.pose === 4 ? 'swim' : r.pose === 5 ? 'dive' : 'glide', elapsed, s.moving);   // climbing or gliding (P9); swimming or under water (388)
      if (r.chargeAt && !r.hop) applyHop(r.av, 0, false, 0, Math.min(1, (performance.now() - r.chargeAt) / 1000 / CHARGE_FULL));   // crouching to jump
      if (r.hop) { r.chargeAt = 0; const A = airTime(r.hop.mul); r.hop.t += dt; const air = r.hop.t < A; applyHop(r.av, air ? hopHeight(r.hop.t, r.hop.mul) : 0, air, air ? 0 : .18 - (r.hop.t - A)); if (r.hop.t > A + .18) r.hop = null; }
      r.av.leafGlide = r.pose === 2 && UI.leafGlider && UI.leafGlider.on();   // (gliding: the leaf opens overhead)
      finishPose(r.av, dt, elapsed, s.moving);
      tagV.set(s.x, r.av.root.position.y + 2.05, s.z).project(camera);   // over the frog wherever it is: on a rock, mid-jump, flying (UI-7)
      const dist = Math.hypot(s.x - camera.position.x, s.z - camera.position.z);
      if (tagV.z > 1 || dist > 45) r.tag.style.display = 'none';
      else {
        r.tag.style.display = '';
        r.tag.style.transform = `translate(${(tagV.x * .5 + .5) * innerWidth}px,${(-tagV.y * .5 + .5) * innerHeight}px) translate(-50%,-100%)`;
      }
    });
    if ((growTimer -= dt) <= 0) { growTimer = 1; objects.forEach(o => { if (o.mesh) resize1(o); }); chunkObjs.forEach(o => { if (o.mesh) resize1(o); }); }
    nearbyObjects(px, pz, o => { if (o.mesh && o.mesh.rotation.z > 0) o.mesh.rotation.z = Math.max(0, o.mesh.rotation.z - dt * .4); });

    // HUD
    if (state === 'play') {
      cooldown = Math.max(0, cooldown - dt);
      if (warnedNightDay !== day && t > .72 && t < .8) {
        warnedNightDay = day;
        if (env.drowning) toast('The Drowning Moon tonight. The fog will come in thick, and the lanterns will drink their oil fast.');
        else toast([...fires.values()].some(f => f.fuel > 0) ? 'Night is coming. Keep a fire fed.' : 'It’s getting dark and cold. A fire would help.');
      }
      target = Cut.on ? null : findTarget();
      const ba = bucketAction();
      const food = !target && !ba && UI.consumable && UI.consumable();
      const lab = ba && ba.label ? ba.label : food ? `Hold to eat the ${WG.ITEMS[food.key.replace(/\d+$/, '')].toLowerCase()}` : label(target);
      if (lab) { ui.prompt.innerHTML = `<kbd>${esc(keyLabel(prefs.binds.act))}</kbd>${esc(lab)}`; ui.prompt.classList.remove('hidden'); $('btnAct').textContent = lab.split(' ').slice(0, 2).join(' ').replace(/[:,]$/, ''); }
      else { ui.prompt.classList.add('hidden'); $('btnAct').textContent = 'Act'; }

      $('bHealth').style.setProperty('--v', stats.health + '%');
      updateHurt(dt);
      $('bFood').style.setProperty('--v', stats.hunger + '%');
      $('bWater').style.setProperty('--v', stats.thirst + '%');
      $('bEnergy').style.setProperty('--v', nrg.energy + '%');
      $('bDread').style.setProperty('--v', stats.dread + '%');
      $('energyBar').classList.toggle('tired', nrg.exhausted);
      const wx = { rain: ' \u00b7 rain', storm: ' \u00b7 storm', fogstorm: ' \u00b7 fog storm' }[env.weather] || '';
      // countdown to the next nightfall or dawn (real minutes:seconds)
      const toT = target => WG.secondsUntil(t, target);
      const left = night ? toT(.22) : toT(.8), mm = Math.floor(left / 60), ss = Math.floor(left % 60);
      const clock = `<span class="timer${night ? ' night' : left < 30 ? ' soon' : ''}">${night ? '\u263e Dawn in' : '\u2600 Night in'} ${mm}:${String(ss).padStart(2, '0')}</span>`;
      const dl = `Day ${day} <small>${phaseName(t)}</small>${clock}<span class="sky${env.drowning ? ' drown' : ''}">${esc(WG.MOON_NAMES[env.phase || 0])}${wx}</span>`;
      if (dl !== lastDayLabel) { $('dayLabel').innerHTML = dl; lastDayLabel = dl; }
      const temp = $('temp');
      if (knockT > 0 || stats.down) { temp.textContent = 'Knocked down\u2026'; temp.className = 'temp cold'; }
      else if (nrg.exhausted) { temp.textContent = 'Exhausted. Catch your breath.'; temp.className = 'temp cold'; }
      else if (stats.fog > .5) { temp.textContent = 'The fog is thick here.'; temp.className = 'temp cold'; }
      else if (night) { temp.textContent = stats.warm ? (UI.inVillage && UI.inVillage(px, pz) && ![...fires.values()].some(f => f.fuel > 0 && Math.hypot(f.x - px, f.z - pz) < WG.FIRES[f.kind].warm) ? 'Warm in the village' : WG.feature('torchlight') && torchOf(hero) && ![...fires.values()].some(f => f.fuel > 0 && Math.hypot(f.x - px, f.z - pz) < WG.FIRES[f.kind].warm) ? 'Warm by your torch' : 'Warm by the fire') : 'Cold'; temp.className = 'temp ' + (stats.warm ? 'warm' : 'cold'); }
      else { temp.textContent = ''; temp.className = 'temp'; }
      renderInventory();
    }

    if (state === 'dead') {
      deadT += dt;
      if (deadT > 1.4 && ui.overlay.classList.contains('gone')) showDeath();
    }

    if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) ui.toast.classList.remove('on'); }

    // Camera
    if (!inGame()) {
      const a = elapsed * .05;
      camera.position.set(TITLE.x + Math.sin(a) * 60, 30, TITLE.z + Math.cos(a) * 60);
      camera.lookAt(TITLE.x, 2, TITLE.z);
    } else {
      // Past the lowest orbit angle the camera stops sinking, comes in closer
      // behind the frog and tilts up, so you can look at the sky and treetops.
      // follow you up onto a rock (or a trunk, or a glide), smoothly; and down a long fall (higher
      // above the ground than any jump goes), so the view stays on you instead of the ground below
      const liftTo = (climb || glide || flying || UI.ride || swim.on) ? hop.y : hop.air ? Math.max(hop.floor || 0, hop.y - JUMP_TOP) : (hop.floor || 0);
      camLift += (liftTo - camLift) * Math.min(1, dt * (hop.air && hop.y > JUMP_TOP ? 12 : 6));
      const base = myCave ? myFloor() : Math.max(heightAt(px, pz), -.75), LOW = .18;   // in a cave: its floor (W9)
      // flying (creative mode) keeps your height against the sea, not the ground racing by below,
      // so the view follows that straight (smoothing it against the ground made it bob over every bump)
      if (flying) camLift = hop.y;
      const py = base + camLift;
      if (firstPerson && WG.feature('firstperson') && state === 'play') {
        // through the frog's own eyes: at its head, looking where the camera faces (pitch .35, a little
        // above the third-person default, is level), the frog itself hidden so it isn't in the way
        // The eye goes up and down with you, every jump included (the third-person camera smooths small
        // jumps away, camLift): on the ground it eases over steps (onto a rock, down off it); in the air
        // it's exact. At the frog's own eyes (FP_EYE: 1.72 m up, measured on the model; in a cave, under
        // its roof), and down wherever its head goes down: crouching to jump, landing, sitting down (V,
        // on the ground or a seat) and getting up again. That's read off the model itself (posed just
        // above, hidden or not): how far the head is below where it is when you stand (fpHeadRest, kept
        // up to date whenever you're simply standing or walking, so the walk's own bob doesn't count)
        let drop = 0;
        if (hero && hero.head) {
          hero.head.getWorldPosition(fpV); const rel = fpV.y - hero.root.position.y;
          const upright = !hop.air && hop.charge < 0 && !(hop.land > 0) && !(hero.sit > .05) && !sitting && !(hero.benchK > .05) && !climb && !UI.ride && !(hero.sleepK > .05);
          if (fpHeadRest == null) fpHeadRest = rel;
          else if (upright) fpHeadRest += (rel - fpHeadRest) * Math.min(1, dt * 3);   // (followed gently: no step as the last of sitting settles)
          drop = Math.max(0, fpHeadRest - rel);
        }
        let want = base + hop.y + FP_EYE - drop;
        const roof = myCave ? Caves.caveHit(myCave, px, pz) : null;
        if (roof) want = Math.min(want, roof.roof - .25);
        fpEyeY = fpEyeY == null || hop.air || climb || glide || UI.ride ? want : fpEyeY + (want - fpEyeY) * Math.min(1, dt * 18);
        const a = clamp((.35 - pitch) * 1.3, -1.35, 1.35), fx = -Math.sin(yaw), fz = -Math.cos(yaw), ey = fpEyeY;
        camera.position.set(px + fx * .12, ey, pz + fz * .12);
        if (tremor > 0) { tremor -= dt; const k = Math.min(1, tremor) * .05; camera.position.x += (Math.random() - .5) * k; camera.position.y += (Math.random() - .5) * k; }
        camera.lookAt(camera.position.x + fx * Math.cos(a), ey + Math.sin(a), camera.position.z + fz * Math.cos(a));
        if (hero && hero.root.visible) { hero.root.visible = false; fpHid = true; }
      } else {
      if (fpHid && hero) { hero.root.visible = true; fpHid = false; }
      fpEyeY = null;
      const up = Math.max(0, LOW - pitch), orbit = Math.max(pitch, LOW - up * .12);
      const dist = camDist * (1 - Math.min(up, 1) * .45);
      const cx = px + Math.sin(yaw) * Math.cos(orbit) * dist;
      const cz = pz + Math.cos(yaw) * Math.cos(orbit) * dist;
      let cy = py + 1.2 + Math.sin(orbit) * dist;
      cy = Math.max(cy, heightAt(cx, cz) + .8, swim.on && hop.y < SW().SURFACE - .6 ? -99 : .8);   // (diving: the camera comes under the water with you)
      camera.position.set(cx, cy, cz);
      if (tremor > 0) { tremor -= dt; const k = Math.min(1, tremor) * .07; camera.position.x += (Math.random() - .5) * k; camera.position.y += (Math.random() - .5) * k; }
      camera.lookAt(px, py + 1.3 + Math.tan(Math.min(up * 1.1, 1.3)) * dist, pz);
      }
    }

    for (const fn of UI.frameFns) {   // (one part that throws doesn't stop the frame: reported once, the rest still run)
      try { fn(dt); } catch (e) { if (!fn.failed) { fn.failed = true; console.error('[frame]', e); } }
    }
    if (Cut.on) { camera.position.copy(cutCam); camera.lookAt(cutLook); if (Cut.roll) camera.rotateZ(Cut.roll); }   // (roll: the opening cinematic's swell, 361)
    if (window.__dbg && __dbg.camOverride) { const c = __dbg.camOverride; camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); camera.updateMatrixWorld(); }   // debug only
    // A light budget: every point light in the scene is worked out for every pixel of every object
    // (wherever it is: the dock's lanterns lit the whole island's shading), and when the number lit
    // changes every shader in the game is rebuilt (a stall: a fire going out, a lamp at dusk). So only
    // the LIGHT_BUDGET nearest and brightest are lit, and always exactly that many (spare unlit ones
    // make up the number): fires, torches, lanterns further off still glow, they just don't light the
    // ground round them. Looked for anew every second (lights come and go with chunks and builds).
    if (!pooledLights || performance.now() > lightScanAt) {
      lightScanAt = performance.now() + 1000; pooledLights = [];
      scene.traverse(o => { if (o.isPointLight && !o.userData.spare) pooledLights.push(o); });
      while (spareLights.length < 8) { const l = new THREE.PointLight(0x000000, 0, 1); l.position.set(0, -2000, 0); l.userData.spare = true; scene.add(l); spareLights.push(l); }
    }
    // A light coming into the budget fades up (and one dropping out of it fades from what it was),
    // over about half a second, and one already lit keeps its place unless another is clearly nearer,
    // so walking about never makes the ground round you jump brighter or darker. The owner's own
    // intensity (fires flicker, torches burn down) is kept in userData.base; we scale it by userData.k.
    const budget = prefs.quality === 'high' ? 8 : lowGfx ? 2 : 4, wanted = [];
    for (const l of pooledLights) {
      const u = l.userData;
      if (u.set == null || l.intensity !== u.set) u.base = l.intensity;   // (its owner wrote a new one this frame)
      const was = l.visible; l.visible = false;
      if (!(u.base > .001) || !l.parent) { u.bk = 0; continue; }
      let shown = true; for (let p = l.parent; p; p = p.parent) if (!p.visible) { shown = false; break; }
      if (!shown) { u.bk = 0; continue; }
      const d = l.getWorldPosition(_lightAt).distanceTo(camera.position);
      if (l.distance && d > l.distance + 45) { u.bk = 0; continue; }   // (too far to light anything you can see)
      wanted.push([u.base / (1 + d * d * .02) * (was ? 1.35 : 1), l]);   // (the lit ones hold their place)
    }
    wanted.sort((a, b) => b[0] - a[0]);
    const fade = Math.min(1, dt * 3);
    let lightsLit = 0; for (const [, l] of wanted) {
      const u = l.userData;
      if (lightsLit >= budget) { u.bk = 0; continue; }
      l.visible = true; lightsLit++;
      u.bk = (u.bk || 0) + (1 - (u.bk || 0)) * fade;
    }
    for (const l of pooledLights) { const u = l.userData; if (u.base != null) { l.intensity = u.base * (l.visible ? u.bk : 1); u.set = l.intensity; } }
    for (let i = 0; i < spareLights.length; i++) spareLights[i].visible = i < budget - lightsLit;
    // Shadows: drawn with the colour pass (not again for the normal pass). With Auto quality, every
    // other frame: they barely move from one frame to the next, and they cost a pass of their own.
    renderer.shadowMap.needsUpdate = prefs.quality === 'high' || (frameNo & 1) === 0;
    frameNo++;
    scene.updateMatrixWorld();   // (once for all three passes: scene.autoUpdate is off, 010)
    // in the Deep (C8) the sea, one plane at sea level, would show through the tunnel where it dips under it
    const seaHide = !!(myCave && myCave.deep);
    if (seaHide) { sea.visible = false; seaWasHidden = true; } else if (seaWasHidden) { sea.visible = true; seaWasHidden = false; }
    renderer.setRenderTarget(colorRT); renderer.render(scene, camera);
    // (the painted style draws no ink lines, 031: no normal pass, until dread brings the lines back)
    const noLines = inkMat.uniforms.paint.value > .5 && inkMat.uniforms.dread.value <= .3;
    const overlays = () => { if (glowLayer.scene.children.length) { renderer.autoClear = false; renderer.render(glowLayer.scene, camera); renderer.autoClear = true; } };   // (on top of the ink: 170's glowing bugs, 050)
    if (lowGfx || noLines) { renderer.setRenderTarget(null); renderer.render(inkScene, inkCam); overlays(); requestAnimationFrame(tick); return; }
    const bg = scene.background, fog = scene.fog;
    scene.background = null; scene.fog = null; scene.overrideMaterial = normalMat;
    noInk.forEach(o => { o.visible = false; });
    const inkLite = prefs.quality !== 'high', liteHid = [];   // (below High, the small and busy things' creases aren't drawn: inkHighOnly, 020)
    if (inkLite) inkHighOnly.forEach(o => { if (o.visible) { o.visible = false; liteHid.push(o); } });
    sea.visible = false;
    // The normal pass only needs what the ink reaches (flag inknear: RULES.INK.FAR), so it stops just past it.
    const nearFar = WG.feature('inknear') ? RULES.INK.FAR + 8 : 0, fullFar = camera.far;
    if (nearFar && nearFar < fullFar) { camera.far = nearFar; camera.updateProjectionMatrix(); }
    renderer.setRenderTarget(normalRT); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
    scene.overrideMaterial = null;
    // The sea goes into the normal buffer in a flat odd colour, so the shoreline reads as a crease and gets inked.
    if (!seaHide) {
      sea.visible = true; sea.material = seaInkMat;
      renderer.autoClear = false; renderer.render(sea, camera); renderer.autoClear = true;
      sea.material = seaMat;
    }
    if (camera.far !== fullFar) { camera.far = fullFar; camera.updateProjectionMatrix(); }
    noInk.forEach(o => { o.visible = true; });
    for (const o of liteHid) o.visible = true;
    scene.background = bg; scene.fog = fog;
    renderer.setRenderTarget(null); renderer.render(inkScene, inkCam); overlays();
    requestAnimationFrame(tick);
  }

  boot();
  tick();
