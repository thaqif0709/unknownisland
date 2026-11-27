  // ================= Recipe book & settings =================
  function togglePanel(which) {
    const el = ui[which];
    const opening = el.classList.contains('gone');
    closePanels();
    if (!opening) return;
    if (which !== 'map') releaseKeys();   // the map doesn't block movement, so don't drop held keys
    if (which === 'book') renderBook(true); else if (which === 'journal') renderJournal(true); else if (which === 'board') renderBoard();
    else if (panelHooks[which] && panelHooks[which].onOpen) panelHooks[which].onOpen();
    else if (which === 'carvingPanel') renderCarving(); else if (which === 'map') renderMap(); else renderSettings();
    el.classList.remove('gone');
    const first = el.querySelector('.x');
    if (first) first.focus({ preventScroll: true });
  }
  function closePanels() {
    waitingBind = null;
    PANELS.forEach(k => {
      if (ui[k].classList.contains('gone')) return;
      ui[k].classList.add('gone');
      if (panelHooks[k] && panelHooks[k].onClose) panelHooks[k].onClose();
    });
    if (chatOpen()) closeChat();
  }
  document.addEventListener('click', e => {   // (on the document, so panels other parts add later close too: the storehouse, 399)
    const p = e.target.closest && e.target.closest('.panel');
    if (p && (e.target === p || e.target.closest('[data-close]'))) closePanels();
  });

  // ---- Crafting (B): a fixed-size page. On the left, the recipes as icons by kind (tabs), a
  // page at a time; hover or click one and the right shows what it is, what it needs (with how
  // much of it you have) and the Make button; under that, everything you're carrying, with the
  // things the chosen recipe uses ringed.
  const CRAFT_CATS = [['all', 'All'], ['food', 'Food'], ['fire', 'Fire & light'], ['tools', 'Tools'], ['weapons', 'Weapons'], ['gear', 'Gear & travel']];
  const CRAFT_OF = { torch: 'fire', resin_torch: 'fire', pine_torch: 'fire', crystal_lamp: 'fire', oil: 'fire', rod: 'tools', bait: 'tools', mush_bait: 'tools', rivet_rod: 'tools', rivet_shovel: 'tools', rivet_pots: 'tools', feather_lure: 'tools', glow_oil: 'fire', jelly_oil: 'fire', lute: 'gear', seed_shaker: 'gear', log_drum: 'gear' };
  const craftCat = r => CRAFT_OF[r.id] || (r.gives && Object.keys(r.gives).every(k => WG.itemInfo(k).kind === 'food') ? 'food' : r.kind === 'fire' ? 'fire' : r.kind === 'tool' || r.kind === 'bucket' ? 'tools'
    : WG.itemInfo(r.id).kind === 'weapon' || (RULES.COMBAT && RULES.COMBAT.WEAPONS && RULES.COMBAT.WEAPONS[r.id]) || r.id === 'arrow' ? 'weapons' : 'gear');
  const CRAFT_PAGE = 15;
  const craft = { cat: 'all', page: 0, sel: null, hover: null, only: false };
  const recipeIcon = r => itemIcon(r.kind === 'bucket' ? `bucket:${r.mat || r.id.replace('bucket_', '')}:none` : ({ rivet_rod: 'rod', rivet_shovel: 'shovel', rivet_pots: 'crab_pot', feather_lure: 'bait', silk_rope: 'rope', glow_oil: 'oil', jelly_oil: 'oil' }[r.id] || r.id));
  const recipeState = r => {
    const owned = r.kind === 'tool' && has(r.id) && !WG.feature('tools');   // (with the tools flag, P3, they wear out: you can make another)
    const locked = !!(r.needs && !has(r.needs));
    // (flag forage: some need a drink of clean water from a bucket you carry, some the Cooking Shelter: 393)
    const water = !r.water || (stats.buckets || []).some(b => b.water === 'clean' && b.drinks > 0), place = r.at === 'rivet' ? !!(UI.villagerNear && UI.villagerNear('rivet')) : r.at !== 'cookhouse' || !!(UI.cookhouseNear && UI.cookhouseNear());
    return { owned, locked, water, place, ok: canAfford(r) && !owned && !locked && water && place };
  };
  function craftList() {
    return WG.RECIPES.filter(r => !(r.flag && !WG.feature(r.flag)) && (craft.cat === 'all' || craftCat(r) === craft.cat) && (!craft.only || recipeState(r).ok));
  }
  // (it's redrawn when what you carry changes, as 'me' comes in every second or so: only when
  // something it shows has changed, so hovering and clicking aren't cut short)
  let craftKey = '';
  function renderBook(force) {
    const key = JSON.stringify([stats.inv, stats.slots, stats.tools, stats.buckets, craft.cat, craft.page, craft.sel, craft.only, !!(UI.cookhouseNear && UI.cookhouseNear()), !!(UI.villagerNear && UI.villagerNear('rivet'))]);
    if (key === craftKey && force !== true) return;
    craftKey = key;
    const all = WG.RECIPES.filter(r => !(r.flag && !WG.feature(r.flag)));
    $('craftTabs').innerHTML = CRAFT_CATS.filter(([c]) => c === 'all' || all.some(r => craftCat(r) === c)).map(([c, name]) => {
      const n = all.filter(r => (c === 'all' || craftCat(r) === c) && recipeState(r).ok).length;
      return `<button type="button" role="tab" data-cat="${c}" aria-selected="${craft.cat === c}">${esc(name)}${n ? `<span>${n}</span>` : ''}</button>`;
    }).join('');
    $('craftOnly').checked = craft.only;
    const list = craftList(), pages = Math.max(1, Math.ceil(list.length / CRAFT_PAGE));
    craft.page = Math.min(craft.page, pages - 1);
    if (!craft.sel || !all.some(r => r.id === craft.sel)) craft.sel = (list.find(r => recipeState(r).ok) || list[0] || {}).id || null;
    const shown = list.slice(craft.page * CRAFT_PAGE, (craft.page + 1) * CRAFT_PAGE);
    $('recipes').innerHTML = shown.map(r => {
      const st = recipeState(r);
      return `<button type="button" class="ctile${st.ok ? ' can' : st.locked ? ' locked' : ' no'}${r.id === craft.sel ? ' sel' : ''}" role="option" aria-selected="${r.id === craft.sel}" data-recipe="${r.id}" title="${esc(r.name)}"><img src="${recipeIcon(r)}" alt="" draggable="false"><span>${esc(r.name)}</span></button>`;
    }).join('') + '<div class="ctile blank"></div>'.repeat(Math.max(0, CRAFT_PAGE - shown.length));
    if (!list.length) $('recipes').insertAdjacentHTML('afterbegin', `<p class="note" style="grid-column:1/-1">${craft.only ? 'Nothing you can make right now. Gather a little more.' : 'Nothing here yet.'}</p>`);
    $('craftPager').innerHTML = pages > 1 ? `<button type="button" data-page="-1" aria-label="Previous page"${craft.page ? '' : ' disabled'}>&lsaquo;</button><span>${craft.page + 1} / ${pages}</span><button type="button" data-page="1" aria-label="Next page"${craft.page < pages - 1 ? '' : ' disabled'}>&rsaquo;</button>` : '';
    renderCraftInfo();
  }
  // The right side: the hovered recipe (or the chosen one), and what you're carrying.
  function renderCraftInfo() {
    const r = WG.recipeById(craft.hover || craft.sel);
    if (!r) $('craftInfo').innerHTML = '<p class="empty">Pick something on the left to see what it needs.</p>';
    else {
      const st = recipeState(r), kind = { tool: 'Tool', fire: 'Built where you stand', bucket: 'Bucket', item: 'Item' }[r.kind] || '';
      const needs = Object.entries(r.cost).map(([k, n]) => {
        const have = stats.inv[k] || 0;
        return `<li class="${have >= n ? 'ok' : 'no'}"><img src="${itemIcon(k)}" alt="">${esc(WG.ITEMS[k])}<b>${Math.min(have, n)} / ${n}</b></li>`;
      }).join('') + (r.water ? `<li class="${st.water ? 'ok' : 'no'}"><img src="${itemIcon('bucket:wood:clean')}" alt="">A drink of clean water<b>${st.water ? 'in your bucket' : 'boil some'}</b></li>` : '')
        + (r.at === 'rivet' ? `<li class="${st.place ? 'ok' : 'no'}"><img src="${itemIcon('scrap')}" alt="">Made with Rivet<b>${st.place ? 'here' : 'by the storehouse'}</b></li>` : '')
        + (r.at === 'cookhouse' ? `<li class="${st.place ? 'ok' : 'no'}"><img src="${itemIcon('forager_stew')}" alt="">${WG.feature('settlement') ? 'At the Cooking Shelter' : 'By a lit fire'}<b>${st.place ? 'here' : 'not here'}</b></li>` : '');
      const btn = st.owned ? 'You have one' : r.kind === 'fire' ? 'Build it here' : 'Make';
      $('craftInfo').innerHTML = `<div class="ci-top"><img src="${recipeIcon(r)}" alt=""><div><h3>${esc(r.name)}</h3><span class="kind">${esc(kind)}</span></div></div>
        <p>${esc(r.desc)}</p><ul aria-label="Needs">${needs}</ul>
        ${st.locked ? `<p class="lock">You need a ${esc((WG.ITEMS[r.needs] || r.needs).toLowerCase())} first.</p>` : ''}
        ${r.id === craft.sel ? `<button type="button" class="main" data-build="${r.id}"${st.ok ? '' : ' disabled'}>${btn}</button>` : '<p class="hint">Click it to choose it.</p>'}`;
    }
    // what you're carrying: the hotbar, then the bag (with slots, P2), the things this recipe uses ringed
    const uses = new Set(r ? Object.keys(r.cost) : []);
    const mslot = s => !s ? '<div class="mslot empty"></div>' : `<div class="mslot${s.k && uses.has(s.k) ? ' want' : ''}" title="${esc(s.b != null ? 'Bucket' : WG.ITEMS[s.k] || s.k)}"><img src="${s.b != null ? itemIcon(bucketLook((stats.buckets || []).find(b => b.id === s.b) || { mat: 'wood', water: 'none' })) : itemIcon(s.k)}" alt="">${s.n > 1 ? `<b>${s.n}</b>` : ''}</div>`;
    if (slotsOn()) {
      const sl = stats.slots, row = (a, b) => `<div class="row">${Array.from({ length: b - a }, (_, i) => mslot(sl[a + i])).join('')}</div>`;
      $('craftBag').innerHTML = row(0, 8) + row(8, 18) + row(18, 28) + row(28, 38);
    } else {
      $('craftBag').innerHTML = `<div class="row">${Object.entries(stats.inv).filter(([, n]) => n > 0).map(([k, n]) => mslot({ k, n })).join('')}</div>`;
    }
  }
  $('craftTabs').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; craft.cat = b.dataset.cat; craft.page = 0; craft.sel = null; renderBook(); });
  $('craftOnly').addEventListener('change', e => { craft.only = e.target.checked; craft.page = 0; renderBook(); });
  $('craftPager').addEventListener('click', e => { const b = e.target.closest('[data-page]'); if (!b || b.disabled) return; craft.page += +b.dataset.page; renderBook(); });
  $('recipes').addEventListener('click', e => { const t = e.target.closest('[data-recipe]'); if (!t) return; craft.sel = t.dataset.recipe; craft.hover = null; renderBook(); });
  $('recipes').addEventListener('pointerover', e => { const t = e.target.closest('[data-recipe]'); if (!t || e.pointerType !== 'mouse' || craft.hover === t.dataset.recipe) return; craft.hover = t.dataset.recipe; renderCraftInfo(); });
  $('recipes').addEventListener('pointerleave', () => { if (!craft.hover) return; craft.hover = null; renderCraftInfo(); });
  $('craftInfo').addEventListener('click', e => {
    const b = e.target.closest('[data-build]');
    if (!b || b.disabled) return;
    const r = WG.recipeById(b.dataset.build);
    build(r.id);
    if (r.kind === 'fire') closePanels();   // step back and see it
  });
  // Open the recipe book on one recipe (the bag's "Used to make")
  UI.crafting = { open(id) { const r = WG.recipeById(id); if (!r) return; Object.assign(craft, { cat: 'all', only: false, sel: id, hover: null }); craft.page = Math.max(0, Math.floor(craftList().findIndex(x => x.id === id) / CRAFT_PAGE)); togglePanel('book'); } };
  // Enter makes the chosen one
  ui.book.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.target.closest('button,input')) { const b = $('craftInfo').querySelector('[data-build]'); if (b && !b.disabled) b.click(); }
  });

  function renderBinds() {
    $('binds').innerHTML = ACTIONS.filter(([, , , flag]) => !flag || WG.feature(flag)).map(([a, name]) =>
      `<div class="bind"><span>${esc(name)}</span><button type="button" data-bind="${a}" class="${waitingBind === a ? 'wait' : ''}">${waitingBind === a ? 'Press a key\u2026' : esc(keyLabel(prefs.binds[a]))}</button></div>`).join('');
  }
  function renderSettings() {
    renderBinds();
    $('chatKeyLbl').textContent = keyLabel(prefs.binds.chat);
    $('dropKeyLbl').textContent = keyLabel(prefs.binds.drop);
    $('sens').value = prefs.sens;
    $('invertY').checked = prefs.invertY;
    $('mouseNote').hidden = !mouseLookOn();
    $('quality').value = prefs.quality;
    $('painted').checked = prefs.painted !== false; $('starLines').checked = prefs.starLines !== false; $('paintedRow').hidden = !WG.feature('painted');
    $('sounds').checked = prefs.sounds !== false;
    renderVolumes();
  }
  function renderVolumes() {   // the five volume sliders (350: Sound.out); dimmed while sound is off
    document.querySelectorAll('#volumes [data-vol]').forEach(r => { r.value = prefs.vol[r.dataset.vol]; r.nextElementSibling.textContent = r.value + '%'; });
    $('volumes').classList.toggle('dim', prefs.sounds === false);
  }
  $('volumes').addEventListener('input', e => {
    const r = e.target.closest('[data-vol]'); if (!r) return;
    prefs.vol = { ...prefs.vol, [r.dataset.vol]: +r.value }; savePrefs(); renderVolumes();
    if (Sound.ctx) Sound.applyVol();
  });
  $('binds').addEventListener('click', e => {
    const b = e.target.closest('[data-bind]');
    if (!b) return;
    waitingBind = waitingBind === b.dataset.bind ? null : b.dataset.bind;
    renderBinds();
  });
  $('resetKeys').addEventListener('click', () => { prefs.binds = { ...DEFAULT_BINDS }; waitingBind = null; savePrefs(); renderBinds(); });
  $('sens').addEventListener('input', e => { prefs.sens = +e.target.value; savePrefs(); });
  $('invertY').addEventListener('change', e => { prefs.invertY = e.target.checked; savePrefs(); });
  $('quality').addEventListener('change', e => { prefs.quality = e.target.value; savePrefs(); autoLow = false; fxCut = 0; applyQuality(); });   // (Auto picked again: it may try full graphics again)
  $('painted').addEventListener('change', e => { prefs.painted = e.target.checked; savePrefs(); });
  $('starLines').addEventListener('change', e => { prefs.starLines = e.target.checked; savePrefs(); });   // (052)   // (the painted style, 031)
  $('sounds').addEventListener('change', e => { prefs.sounds = e.target.checked; savePrefs(); if (prefs.sounds) Sound.init(); renderVolumes(); });
  $('resume').addEventListener('click', closePanels);
  $('galleryNote').hidden = !WG.feature('gallery');   // the model gallery page (/gallery)
  $('rewatch').addEventListener('click', () => { closePanels(); if (state === 'play') startCutscene(true); });
  $('logout2').addEventListener('click', async () => {
    closePanels();
    leaveToTitle();
    try { await api('/api/logout', {}); } catch (e) {}
    setToken(null); memToken = null; me = null;
    showAuth();
  });

  // The stick (phones): put a thumb down anywhere on the left side and it's there; when you're not
  // touching it, it rests faintly in the bottom-left corner so you know where it is. Pushed out past
  // its ring you run. Slide it right up into the Auto-run box that shows above it and let go: you
  // keep running on your own (steer by looking) until you touch the left side again.
  const joyEl = $('joy'), knob = $('joyKnob'), runLock = $('runLock');
  const joy = { id: null, sx: 0, sy: 0, x: 0, y: 0, run: false, lock: false, hot: false };
  const JOY_R = 45, JOY_RUN = JOY_R * 1.3, LOCK_UP = 105;   // px: the ring; past it, you run; this far up, the Auto-run box
  const orb = { id: null, lx: 0, ly: 0 };
  const joyHome = () => ({ x: 16 + 55 + 10, y: window.innerHeight - 16 - 55 - 14 - (window.innerHeight > window.innerWidth ? ui.inv.offsetHeight + 10 : 0) });   // (held upright, above the hotbar)
  function stopAutoRun() { if (!joy.lock) return; joy.lock = false; joy.run = false; joy.x = joy.y = 0; runLock.classList.remove('locked'); }
  if (coarse) { const g = $('btnSettings'); if (g) $('tMenu').appendChild(g); }   // the cog joins the little buttons along the top
  stage.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && mouseLookOn()) { lockPointer(); return; }   // mouse-look: a click locks the pointer instead of dragging
    if (e.pointerType !== 'mouse' && e.clientX < window.innerWidth * .45 && joy.id === null) {
      stopAutoRun();
      joy.id = e.pointerId; joy.sx = e.clientX; joy.sy = e.clientY; joy.x = joy.y = 0; joy.run = joy.hot = false;
      joyEl.style.left = e.clientX + 'px'; joyEl.style.top = e.clientY + 'px'; joyEl.style.display = 'block'; joyEl.classList.remove('idle', 'run');
      knob.style.transform = '';
      runLock.style.left = e.clientX + 'px'; runLock.style.top = (e.clientY - LOCK_UP - 50) + 'px'; runLock.classList.add('show'); runLock.classList.remove('hot');
    } else if (orb.id === null) { orb.id = e.pointerId; orb.lx = e.clientX; orb.ly = e.clientY; }
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
  });
  stage.addEventListener('pointermove', e => {
    if (e.pointerId === joy.id) {
      const rx = e.clientX - joy.sx, ry = e.clientY - joy.sy, rl = Math.hypot(rx, ry);
      let dx = rx, dy = ry;
      if (rl > JOY_R) { dx *= JOY_R / rl; dy *= JOY_R / rl; }
      joy.x = dx / JOY_R; joy.y = dy / JOY_R; knob.style.transform = `translate(${dx}px,${dy}px)`;
      joy.run = rl > JOY_RUN;
      joy.hot = ry < -LOCK_UP && Math.abs(rx) < 55;
      joyEl.classList.toggle('run', joy.run); runLock.classList.toggle('hot', joy.hot);
    } else if (e.pointerId === orb.id) {
      yaw -= (e.clientX - orb.lx) * .007 * prefs.sens;
      pitch = clamp(pitch + (e.clientY - orb.ly) * .004 * prefs.sens * (prefs.invertY ? -1 : 1), -1.1, 1.15);   // below .18 you look up
      orb.lx = e.clientX; orb.ly = e.clientY;
    }
  });
  const endPtr = e => {
    if (e.pointerId === joy.id) {
      joy.id = null; joyEl.classList.remove('run'); runLock.classList.remove('show', 'hot');
      if (joy.hot && e.type === 'pointerup') {   // let go in the Auto-run box: keep running ahead
        joy.lock = true; joy.x = 0; joy.y = -1; joy.run = true; joy.hot = false;
        const h = joyHome(); runLock.style.left = h.x + 'px'; runLock.style.top = (h.y - 55 - 66) + 'px'; runLock.classList.add('locked');
      } else { joy.x = joy.y = 0; joy.run = joy.hot = false; }
    }
    if (e.pointerId === orb.id) orb.id = null;
  };
  // the resting stick, and Auto-run ending when you can't be walking (a panel, chat, knocked down...)
  UI.onFrame(() => {
    if (!coarse) return;
    const playing = state === 'play' && !panelOpen() && !(typeof chatOpen === 'function' && chatOpen());
    if (!playing) stopAutoRun();
    if (joy.id === null) {
      const h = joyHome();
      joyEl.style.display = playing ? 'block' : 'none';
      if (playing) { joyEl.classList.add('idle'); joyEl.classList.toggle('run', joy.lock); joyEl.style.left = h.x + 'px'; joyEl.style.top = h.y + 'px'; knob.style.transform = joy.lock ? `translate(0,${-JOY_R}px)` : ''; }
    }
  });
  stage.addEventListener('pointerup', endPtr); stage.addEventListener('pointercancel', endPtr);
  // Zooming (d in metres, + out): from 16 m in to 5 m; keep zooming in at 5 m (a notch or two) and you
  // see through the frog's own eyes (flag firstperson); zoom out from there and you're behind it again.
  const FP = { PUSH_IN: 1.2, PUSH_OUT: .6 };
  function zoomBy(d) {
    if (firstPerson) { if (d > 0 && (fpPush += d) > FP.PUSH_OUT) { firstPerson = false; fpPush = 0; camDist = 5; } else if (d < 0) fpPush = 0; return; }
    if (d < 0 && camDist <= 5.001 && WG.feature('firstperson')) { if ((fpPush += d) < -FP.PUSH_IN) { firstPerson = true; fpPush = 0; } return; }
    fpPush = 0; camDist = clamp(camDist + d, 5, 16);
  }
  // Phones (and anyone): the View button by the hood switches straight between your frog's own eyes
  // and the camera behind it (flag firstperson), as pinching all the way in or out does
  const btnView = $('btnView');
  btnView.addEventListener('click', () => {
    if (!WG.feature('firstperson')) return;
    firstPerson = !firstPerson; fpPush = 0; camDist = firstPerson ? 5 : Math.max(camDist, 7);
  });
  UI.onFrame(() => {
    btnView.hidden = !WG.feature('firstperson');
    if (btnView.classList.contains('on') !== firstPerson) { btnView.classList.toggle('on', firstPerson); btnView.setAttribute('aria-pressed', String(firstPerson)); btnView.setAttribute('aria-label', firstPerson ? 'Third person' : 'First person'); }
  });
  stage.addEventListener('wheel', e => {
    if (!mouseLookOn()) { zoomBy(e.deltaY * .01); return; }
    e.preventDefault();   // no page zoom or scrolling
    if (e.ctrlKey) zoomBy(e.deltaY * .03);   // Ctrl+wheel, or a trackpad pinch: zoom
    else wheelSlot(e.deltaY);
  }, { passive: false });

