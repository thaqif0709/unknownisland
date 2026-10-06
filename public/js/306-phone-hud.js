  // ================= Phone HUD helpers =================
  // Two classes on <html> the phone styles in index.html use: `panelup` while a dialog is open
  // (the touch buttons and the stick step aside), and `nodread` while there's no dread to show (its
  // bar is hidden on phones until there is some).
  UI.onFrame(() => {
    const root = document.documentElement;
    root.classList.toggle('panelup', !!document.querySelector('.panel:not(.gone)'));   // (the bag and the minigames too)
    root.classList.toggle('nodread', !(stats.dread > 0.5));
  });
