  // ================= Recipe book & settings =================
  function togglePanel(which) {
    const el = ui[which];
    const opening = el.classList.contains('gone');
    closePanels();
    if (!opening) return;
    if (which !== 'map') releaseKeys();   // the map doesn't block movement, so don't drop held keys
    if (which === 'book') renderBook(true); else if (which === 'journal') renderJournal(); else if (which === 'board') renderBoard();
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
  document.querySelectorAll('.panel').forEach(p => p.addEventListener('click', e => {
    if (e.target === p || e.target.closest('[data-close]')) closePanels();
  }));

  // ---- Crafting (B): a fixed-size page. On the left, the recipes as icons by kind (tabs), a
  // page at a time; hover or click one and the right shows what it is, what it needs (with how
  // much of it you have) and the Make button; under that, everything you're carrying, with the
  // things the chosen recipe uses ringed.
  const CRAFT_CATS = [['all', 'All'], ['fire', 'Fire & light'], ['tools', 'Tools'], ['weapons', 'Weapons'], ['gear', 'Gear & travel']];
  const CRAFT_OF = { torch: 'fire', resin_torch: 'fire', pine_torch: 'fire', crystal_lamp: 'fire', oil: 'fire', rod: 'tools', bait: 'tools' };
  const craftCat = r => CRAFT_OF[r.id] || (r.kind === 'fire' ? 'fire' : r.kind === 'tool' || r.kind === 'bucket' ? 'tools'
    : WG.itemInfo(r.id).kind === 'weapon' || (RULES.COMBAT && RULES.COMBAT.WEAPONS && RULES.COMBAT.WEAPONS[r.id]) || r.id === 'arrow' ? 'weapons' : 'gear');
  const CRAFT_PAGE = 15;
  function torchBundle(tip) {
    return (g, fill) => {
      for (const [x0, x1] of [[18, 26], [30, 32], [44, 38]]) {
        g.lineWidth = 6; g.strokeStyle = '#2B211F'; g.beginPath(); g.moveTo(x0, 58); g.lineTo(x1, 24); g.stroke();
        g.lineWidth = 3.5; g.strokeStyle = '#A57A55'; g.beginPath(); g.moveTo(x0, 58); g.lineTo(x1, 24); g.stroke();
      }
      g.strokeStyle = '#2B211F'; g.lineWidth = 3;
      fill(tip, () => g.ellipse(32, 22, 13, 6, 0, 0, 7));
      fill('#F2A541', () => { g.moveTo(22, 18); g.quadraticCurveTo(24, 4, 32, 2); g.quadraticCurveTo(34, 10, 42, 12); g.quadraticCurveTo(44, 20, 36, 20); g.closePath(); });
    };
  }
  // icons for the things that aren't carried: a campfire (logs, stones, flame) and the clay hearth
  Object.assign(UI.itemIcons, {
    campfire(g, fill) {
      [[14, 50], [24, 54], [40, 54], [50, 50]].forEach(([x, y]) => fill('#A9A193', () => g.ellipse(x, y, 7, 5, 0, 0, 7)));
      g.lineWidth = 6; g.beginPath(); g.moveTo(16, 46); g.lineTo(46, 34); g.moveTo(48, 46); g.lineTo(18, 34); g.stroke();
      g.lineWidth = 3.5; g.strokeStyle = '#9A7055'; g.beginPath(); g.moveTo(16, 46); g.lineTo(46, 34); g.moveTo(48, 46); g.lineTo(18, 34); g.stroke(); g.strokeStyle = '#2B211F'; g.lineWidth = 3;
      fill('#F2A541', () => { g.moveTo(22, 38); g.quadraticCurveTo(20, 20, 32, 6); g.quadraticCurveTo(34, 18, 42, 22); g.quadraticCurveTo(46, 32, 40, 38); g.closePath(); });
      fill('#F7D36B', () => { g.moveTo(28, 38); g.quadraticCurveTo(28, 28, 33, 20); g.quadraticCurveTo(38, 30, 36, 38); g.closePath(); });
    },
    // the regions' torches: the torch, a bundle of three (resin: amber; pine: dark green tips)
    resin_torch: torchBundle('#C98A3A'), pine_torch: torchBundle('#4F6B45'),
    hearth(g, fill) {
      fill('#B8704F', () => { g.moveTo(10, 56); g.lineTo(12, 26); g.quadraticCurveTo(32, 8, 52, 26); g.lineTo(54, 56); g.closePath(); });
      fill('#3A2A24', () => { g.moveTo(22, 56); g.lineTo(22, 38); g.quadraticCurveTo(32, 28, 42, 38); g.lineTo(42, 56); g.closePath(); });
      fill('#F2A541', () => { g.moveTo(26, 56); g.quadraticCurveTo(26, 44, 32, 38); g.quadraticCurveTo(38, 46, 38, 56); g.closePath(); });
      g.lineWidth = 2; g.beginPath(); g.moveTo(14, 34); g.lineTo(24, 33); g.moveTo(40, 33); g.lineTo(50, 34); g.stroke();
    },
  });
  const craft = { cat: 'all', page: 0, sel: null, hover: null, only: false };
  const recipeIcon = r => itemIcon(r.kind === 'bucket' ? `bucket:${r.id.replace('bucket_', '')}:none` : r.id);
  const recipeState = r => {
    const owned = r.kind === 'tool' && has(r.id) && !WG.feature('tools');   // (with the tools flag, P3, they wear out: you can make another)
    const locked = !!(r.needs && !has(r.needs));
    return { owned, locked, ok: canAfford(r) && !owned && !locked };
  };
  function craftList() {
    return WG.RECIPES.filter(r => !(r.flag && !WG.feature(r.flag)) && (craft.cat === 'all' || craftCat(r) === craft.cat) && (!craft.only || recipeState(r).ok));
  }
  // (it's redrawn when what you carry changes, as 'me' comes in every second or so: only when
  // something it shows has changed, so hovering and clicking aren't cut short)
  let craftKey = '';
  function renderBook(force) {
    const key = JSON.stringify([stats.inv, stats.slots, stats.tools, stats.buckets, craft.cat, craft.page, craft.sel, craft.only]);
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
      }).join('');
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
    $('sounds').checked = prefs.sounds !== false;
  }
  $('binds').addEventListener('click', e => {
    const b = e.target.closest('[data-bind]');
    if (!b) return;
    waitingBind = waitingBind === b.dataset.bind ? null : b.dataset.bind;
    renderBinds();
  });
  $('resetKeys').addEventListener('click', () => { prefs.binds = { ...DEFAULT_BINDS }; waitingBind = null; savePrefs(); renderBinds(); });
  $('sens').addEventListener('input', e => { prefs.sens = +e.target.value; savePrefs(); });
  $('invertY').addEventListener('change', e => { prefs.invertY = e.target.checked; savePrefs(); });
  $('quality').addEventListener('change', e => { prefs.quality = e.target.value; savePrefs(); applyQuality(); });
  $('sounds').addEventListener('change', e => { prefs.sounds = e.target.checked; savePrefs(); if (prefs.sounds) Sound.init(); });
  $('resume').addEventListener('click', closePanels);
  $('rewatch').addEventListener('click', () => { closePanels(); if (state === 'play') startCutscene(true); });
  $('logout2').addEventListener('click', async () => {
    closePanels();
    leaveToTitle();
    try { await api('/api/logout', {}); } catch (e) {}
    setToken(null); memToken = null; me = null;
    showAuth();
  });

  const joyEl = $('joy'), knob = $('joyKnob');
  const joy = { id: null, sx: 0, sy: 0, x: 0, y: 0 };
  const orb = { id: null, lx: 0, ly: 0 };
  stage.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && mouseLookOn()) { lockPointer(); return; }   // mouse-look: a click locks the pointer instead of dragging
    if (e.pointerType !== 'mouse' && e.clientX < window.innerWidth * .45 && joy.id === null) {
      joy.id = e.pointerId; joy.sx = e.clientX; joy.sy = e.clientY; joy.x = joy.y = 0;
      joyEl.style.left = e.clientX + 'px'; joyEl.style.top = e.clientY + 'px'; joyEl.style.display = 'block';
      knob.style.transform = '';
    } else if (orb.id === null) { orb.id = e.pointerId; orb.lx = e.clientX; orb.ly = e.clientY; }
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
  });
  stage.addEventListener('pointermove', e => {
    if (e.pointerId === joy.id) {
      let dx = e.clientX - joy.sx, dy = e.clientY - joy.sy; const l = Math.hypot(dx, dy);
      if (l > 45) { dx *= 45 / l; dy *= 45 / l; }
      joy.x = dx / 45; joy.y = dy / 45; knob.style.transform = `translate(${dx}px,${dy}px)`;
    } else if (e.pointerId === orb.id) {
      yaw -= (e.clientX - orb.lx) * .007 * prefs.sens;
      pitch = clamp(pitch + (e.clientY - orb.ly) * .004 * prefs.sens * (prefs.invertY ? -1 : 1), -1.1, 1.15);   // below .18 you look up
      orb.lx = e.clientX; orb.ly = e.clientY;
    }
  });
  const endPtr = e => {
    if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; joyEl.style.display = 'none'; }
    if (e.pointerId === orb.id) orb.id = null;
  };
  stage.addEventListener('pointerup', endPtr); stage.addEventListener('pointercancel', endPtr);
  stage.addEventListener('wheel', e => {
    if (!mouseLookOn()) { camDist = clamp(camDist + e.deltaY * .01, 5, 16); return; }
    e.preventDefault();   // no page zoom or scrolling
    if (e.ctrlKey) camDist = clamp(camDist + e.deltaY * .03, 5, 16);   // Ctrl+wheel, or a trackpad pinch: zoom
    else wheelSlot(e.deltaY);
  }, { passive: false });

