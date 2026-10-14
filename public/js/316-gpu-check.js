  // ================= Is the graphics card being used? =================
  // With hardware acceleration switched off, or the graphics card blocked by the browser, WebGL is
  // drawn on the processor (010: gpuSoftware): a few frames a second on any computer, however good
  // its card. Then this panel opens over whatever screen you're on, with the steps for your browser
  // first (the others a tap away), the settings address to copy (a page can't open chrome:// links
  // itself), and Play anyway / Don't show this again (kept on this device). Not in the browser tests,
  // which always draw in software, unless asked for: ?gpucheck=force.
  (() => {
    const forced = /[?&]gpucheck=force/.test(location.search);
    const DISMISS = 'unknown-island-gpu-ok';
    let dismissed = false; try { dismissed = localStorage.getItem(DISMISS) === '1'; } catch (e) { /* (private window) */ }
    if (dismissed || (!forced && (!gpuSoftware || navigator.webdriver))) return;

    const ua = navigator.userAgent;
    const mine = navigator.brave ? 'brave' : /Edg\//.test(ua) ? 'edge' : /OPR\/|Opera/.test(ua) ? 'opera' : /Firefox\//.test(ua) ? 'firefox'
      : /Chrome\//.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : 'chrome';
    const STEPS = {
      chrome: { name: 'Chrome', addr: 'chrome://settings/system', steps: ['Open <b>Settings</b> (⋮ menu, top right) &rarr; <b>System</b>, or paste the address below into the address bar.', 'Turn on <b>Use graphics acceleration when available</b>.', 'Press <b>Relaunch</b>, then come back to the island.'] },
      edge: { name: 'Edge', addr: 'edge://settings/system', steps: ['Open <b>Settings</b> (··· menu) &rarr; <b>System and performance</b>, or paste the address below into the address bar.', 'Turn on <b>Use graphics acceleration when available</b>.', 'Press <b>Restart</b>, then come back to the island.'] },
      brave: { name: 'Brave', addr: 'brave://settings/system', steps: ['Open <b>Settings</b> &rarr; <b>System</b>, or paste the address below into the address bar.', 'Turn on <b>Use graphics acceleration when available</b>.', 'Press <b>Relaunch</b>, then come back to the island.'] },
      opera: { name: 'Opera', addr: 'opera://settings/system', steps: ['Open <b>Settings</b> &rarr; <b>Advanced</b> &rarr; <b>System</b>, or paste the address below into the address bar.', 'Turn on <b>Use graphics acceleration when available</b>.', 'Restart Opera, then come back to the island.'] },
      firefox: { name: 'Firefox', addr: 'about:preferences', steps: ['Open <b>Settings</b> (☰ menu) &rarr; <b>General</b>, or paste the address below into the address bar, and scroll to <b>Performance</b>.', 'Untick <b>Use recommended performance settings</b>, then tick <b>Use hardware acceleration when available</b>.', 'Restart Firefox, then come back to the island.'] },
      safari: { name: 'Safari', addr: '', steps: ['Safari always uses the graphics card, so something else is in the way: quit other heavy apps and tabs, and make sure macOS is up to date.', 'Or try Chrome or Edge, with graphics acceleration on.'] },
    };
    const css = document.createElement('style');
    css.textContent = `#gpuCheck{position:fixed;inset:0;z-index:70;display:grid;place-items:center;background:rgba(43,33,31,.55);padding:16px}
#gpuCheck .card{max-width:560px;width:100%;max-height:calc(100vh - 32px);overflow:auto;background:#F4ECD8;color:#2B211F;border:3px solid #2B211F;border-radius:16px;box-shadow:0 5px 0 #2B211F;padding:18px 20px;font:500 15px/1.5 sans-serif}
#gpuCheck h2{margin:0 0 6px;font:700 22px/1.2 Fredoka,sans-serif}
#gpuCheck .why{margin:0 0 12px}
#gpuCheck button{all:revert;box-sizing:border-box;width:auto;min-width:0;margin:0;color:#2B211F;font:600 13px sans-serif;line-height:1.3;text-shadow:none;cursor:pointer}
#gpuCheck .gpuTabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
#gpuCheck .gpuTabs button{font:600 13px sans-serif;padding:4px 12px;border-radius:999px;border:2px solid #2B211F;background:#FFFBF0;cursor:pointer}
#gpuCheck .gpuTabs button[aria-selected=true]{background:#FFD27A}
#gpuCheck ol{margin:0 0 10px;padding-left:22px}
#gpuCheck li{margin:3px 0}
#gpuCheck .gpuAddr{display:flex;gap:8px;align-items:center;margin:0 0 10px}
#gpuCheck .gpuAddr code{flex:1;min-width:0;display:block;color:#2B211F;background:#FFFBF0;border:2px solid #2B211F;border-radius:8px;padding:5px 10px;font:600 14px monospace;user-select:all;overflow:auto;white-space:nowrap}
#gpuCheck .gpuAddr.gone{display:none}
#gpuCheck .more{font-size:13px;color:#5A4A44;margin:0 0 12px}
#gpuCheck .gpuRow{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin:0}
#gpuCheck .gpuRow button,#gpuCheck .gpuAddr button{flex:none;font:600 14px sans-serif;padding:6px 16px;border-radius:999px;border:2px solid #2B211F;background:#FFFBF0;cursor:pointer}
#gpuCheck .gpuRow .go{background:#FFD27A}`;
    document.head.appendChild(css);
    const el = document.createElement('div');
    el.id = 'gpuCheck'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'gpuCheckTitle');
    el.innerHTML = `<div class="card">
      <h2 id="gpuCheckTitle">Turn on graphics acceleration</h2>
      <p class="why">Your browser is drawing Unknown Island <b>without your graphics card</b>, so it will crawl along at a few frames a second, however good your computer is. Switch on hardware acceleration and restart your browser, and it runs smoothly.</p>
      <div class="gpuTabs" role="tablist">${Object.entries(STEPS).map(([k, s]) => `<button type="button" role="tab" data-b="${k}" aria-selected="${k === mine}">${s.name}${k === mine ? ' (yours)' : ''}</button>`).join('')}</div>
      <ol id="gpuSteps"></ol>
      <div class="gpuAddr" id="gpuAddr"><code id="gpuAddrText"></code><button type="button" id="gpuCopy">Copy</button></div>
      <p class="more">Already on? Update your graphics driver, or check <b>chrome://gpu</b> (WebGL should say "Hardware accelerated"). Drawing with: ${esc(gpuName || 'unknown')}.</p>
      <div class="gpuRow"><button type="button" id="gpuNever">Don't show this again</button><button type="button" class="go" id="gpuPlay">Play anyway</button></div>
    </div>`;
    document.body.appendChild(el);
    const show = k => {
      const s = STEPS[k];
      el.querySelectorAll('.gpuTabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.b === k)));
      el.querySelector('#gpuSteps').innerHTML = s.steps.map(x => `<li>${x}</li>`).join('');
      el.querySelector('#gpuAddr').classList.toggle('gone', !s.addr);
      el.querySelector('#gpuAddrText').textContent = s.addr;
      el.querySelector('#gpuCopy').textContent = 'Copy';
    };
    show(mine);
    el.querySelector('.gpuTabs').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b) show(b.dataset.b); });
    el.querySelector('#gpuCopy').addEventListener('click', () => {
      const text = el.querySelector('#gpuAddrText').textContent, done = () => { el.querySelector('#gpuCopy').textContent = 'Copied'; };
      try { navigator.clipboard.writeText(text).then(done, () => { /* (select it instead) */ }); } catch (e) { /* (select it by hand) */ }
      const r = document.createRange(); r.selectNodeContents(el.querySelector('#gpuAddrText')); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    });
    const close = () => el.remove();
    el.querySelector('#gpuPlay').addEventListener('click', close);
    el.querySelector('#gpuNever').addEventListener('click', () => { try { localStorage.setItem(DISMISS, '1'); } catch (e) { /* (only this visit) */ } close(); });
    el.querySelector('#gpuPlay').focus();
  })();
