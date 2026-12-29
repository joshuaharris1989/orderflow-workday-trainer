  /* =========================================================================
   * 8. SWITCHING, EVENTS, CLOCK & INIT
   * ========================================================================= */
  function switchMission(idx, showConcept) {
    S.mission = Math.max(0, Math.min(MISSIONS.length - 1, idx));
    S.boardSel = S.mission;
    S.incident = '';
    if (S.blindMode && S.mission >= 3 && S.mission <= 15) {
      // True Blind Exam Mode: don't hand the learner the exact buggy file! Make them find it via logs or Search (⌕).
      S.vscFile = 'README.md';
      if (S.mission === 4) { S.api.activeReq = 'local'; S.api.ddService = 'orderflow-api'; }
      else if (S.mission === 6) S.browser.tab = 'pr';
      else if (S.mission === 7) { S.api.activeReq = 'staging'; S.api.ddService = 'orderflow-stg'; }
      else if (S.mission === 8) S.api.activeReq = 'security';
      else if (S.mission === 10) S.browser.tab = 'web';
      else if (S.mission === 12) S.browser.tab = 'ci';
      else if (S.mission === 13) S.api.activeReq = 'sqli';
      else if (S.mission === 14) S.api.activeReq = 'payments';
      else if (S.mission === 15) { S.api.ddService = 'orderflow-api'; const pi = S.api.logs.findIndex(l => l.id === 'perf-114'); if (pi !== -1) S.api.selectedLog = pi; }
    } else if (S.mission === 1) S.vscFile = 'Dockerfile';
    else if (S.mission === 2) S.api.activeReq = 'fresh';
    else if (S.mission === 3) S.vscFile = 'docker-compose.yml';
    else if (S.mission === 4) { S.api.activeReq = 'local'; S.api.ddService = 'orderflow-api'; }
    else if (S.mission === 6) { S.vscFile = 'src/cart.py'; S.browser.tab = 'pr'; }
    else if (S.mission === 7) { S.api.activeReq = 'staging'; S.api.ddService = 'orderflow-stg'; }
    else if (S.mission === 8) { S.vscFile = 'src/orders_get.py'; S.api.activeReq = 'security'; }
    else if (S.mission === 10) { S.vscFile = 'src/cors_config.py'; S.browser.tab = 'web'; }
    else if (S.mission === 11) S.vscFile = '.gitignore';
    else if (S.mission === 12) { S.vscFile = '.github/workflows/ci.yml'; S.browser.tab = 'ci'; }
    else if (S.mission === 13) { S.vscFile = 'src/user_search.py'; S.api.activeReq = 'sqli'; }
    else if (S.mission === 14) { S.vscFile = 'src/payments.py'; S.api.activeReq = 'payments'; }
    else if (S.mission === 15) { S.vscFile = 'src/order_report.py'; S.api.ddService = 'orderflow-api'; const pi = S.api.logs.findIndex(l => l.id === 'perf-114'); if (pi !== -1) S.api.selectedLog = pi; }
    else if (S.mission === 16) { S.vscFile = 'src/order_report.py'; }
    else if (S.mission === 17) { S.vscFile = S.blindMode ? 'README.md' : 'src/auth.py'; }
    else if (S.mission === 18) { S.vscFile = S.blindMode ? 'README.md' : 'node/checkout_service.js'; }
    else if (S.mission === 19) { S.vscFile = S.blindMode ? 'README.md' : 'src/plan_cache.py'; S.api.activeReq = 'redis'; }
    else if (S.mission === 20) { S.vscFile = S.blindMode ? 'README.md' : 'infra/s3_policy.json'; S.api.activeReq = 'iam'; }
    else if (S.mission === 21) { S.vscFile = S.blindMode ? 'README.md' : 'web/CartPanel.js'; }
    else if (S.mission === 22) { S.vscFile = S.blindMode ? 'README.md' : 'node/api_router.js'; }
    else if (S.mission === 23) { S.vscFile = S.blindMode ? 'README.md' : 'migrations/004_add_phone.sql'; }
    else if (S.mission === 24) { S.vscFile = S.blindMode ? 'README.md' : 'ts/order_total.ts'; }
    saveStorage();
    renderAll();
    if (showConcept && !S.seenConcepts[S.mission] && !S.closed[S.mission]) showConceptPopup(S.mission);
  }

  function renderAll() {
    renderRibbon();
    renderOpenApps();
    updateCoachmark();
  }

  $('startBtn').onclick = () => {
    const sm = $('startMenu'); sm.hidden = !sm.hidden;
    $('startBtn').setAttribute('aria-expanded', String(!sm.hidden));
    if (!sm.hidden) renderStartMenu();
  };
  function renderPrefsPopover() {
    const pop = $('prefsPopover');
    pop.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px"><b>Display &amp; Audio</b><button type="button" class="btn sm ghost" id="prefClose" style="padding:1px 6px">✕</button></div><div class="pref-row"><span>UI Text Size</span><div class="seg">${[['sm', 'S'], ['md', 'M'], ['lg', 'L']].map(([k, l]) => `<button type="button" class="${PREFS.uiSize === k ? 'on' : ''}" data-pui="${k}">${l}</button>`).join('')}</div></div><div class="pref-row"><span>Code &amp; Terminal</span><div class="seg">${[['sm', '12'], ['md', '13'], ['lg', '15'], ['xl', '17']].map(([k, l]) => `<button type="button" class="${PREFS.codeSize === k ? 'on' : ''}" data-pcode="${k}">${l}px</button>`).join('')}</div></div><div class="pref-row"><span>Wide Line Spacing</span><button type="button" class="btn sm" id="prefWide" aria-pressed="${PREFS.wideLines}">${PREFS.wideLines ? 'On' : 'Off'}</button></div><div class="pref-row"><span>Volume (${Math.round(PREFS.volume * 100)}%)</span><input type="range" id="prefVol" class="vol-range" min="0" max="100" step="5" value="${Math.round(PREFS.volume * 100)}"></div><div class="pref-row"><span>UI &amp; Feedback Chimes</span><button type="button" class="btn sm" id="prefSfx" aria-pressed="${PREFS.sfx}">${PREFS.sfx ? 'On' : 'Off'}</button></div><div class="pref-row"><span>Soft Keystroke Taps</span><button type="button" class="btn sm" id="prefKeys" aria-pressed="${PREFS.keys}">${PREFS.keys ? 'On' : 'Off'}</button></div><div class="pref-row"><span>Quiet Focus Hum</span><button type="button" class="btn sm" id="prefAmb" aria-pressed="${PREFS.ambient}">${PREFS.ambient ? 'On' : 'Off'}</button></div><div class="row" style="justify-content:space-between;margin-top:8px"><button type="button" class="btn sm" id="prefTestBtn">Test Chime</button><span class="small muted">Ctrl+K for Quick Palette</span></div>`;
    pop.querySelector('#prefClose').onclick = () => { pop.hidden = true; $('prefsBtn').setAttribute('aria-expanded', 'false'); };
    pop.querySelectorAll('[data-pui]').forEach(b => { b.onclick = () => { PREFS.uiSize = b.dataset.pui; savePrefs(); applyDisplayPrefs(); renderPrefsPopover(); }; });
    pop.querySelectorAll('[data-pcode]').forEach(b => { b.onclick = () => { PREFS.codeSize = b.dataset.pcode; savePrefs(); applyDisplayPrefs(); renderPrefsPopover(); }; });
    pop.querySelector('#prefWide').onclick = () => { PREFS.wideLines = !PREFS.wideLines; savePrefs(); applyDisplayPrefs(); renderPrefsPopover(); };
    pop.querySelector('#prefVol').oninput = e => { PREFS.volume = Number(e.target.value) / 100; savePrefs(); syncAmbientHum(); pop.querySelector('.pref-row:nth-of-type(4) span').textContent = `Volume (${e.target.value}%)`; };
    pop.querySelector('#prefSfx').onclick = () => { PREFS.sfx = !PREFS.sfx; savePrefs(); syncAmbientHum(); renderRibbon(); renderPrefsPopover(); };
    pop.querySelector('#prefKeys').onclick = () => { PREFS.keys = !PREFS.keys; savePrefs(); renderPrefsPopover(); };
    pop.querySelector('#prefAmb').onclick = () => { PREFS.ambient = !PREFS.ambient; savePrefs(); syncAmbientHum(); renderPrefsPopover(); };
    pop.querySelector('#prefTestBtn').onclick = () => playChime('good');
  }

  let cmdSel = 0, cmdItems = [];
  function getCommandEntries() {
    const acts = [
      { cat: 'Action', title: 'Snap Mission App Pair Side-by-Side', run: snapMissionPair },
      { cat: 'Action', title: 'Open 🐧 Real Linux Lab (Docker Container Shell)', kw: 'linux docker ps ss chmod grep awk sadservers', run: () => { S.linuxLab.tab = 'linux'; openApp('terminal'); renderTerminalApp(); } },
      { cat: 'Action', title: 'Open 🧠 Workplace DSA Patterns (10 Real Python Drills)', kw: 'dsa algorithms interview leetcode hashmap sliding window bfs big o', run: () => { drMode = 'dsa'; renderDrills(); $('drillsModal').classList.add('open'); } },
      { cat: 'Action', title: 'Open Interview & Outlier AI Eval Arena', run: () => { renderDrills(); $('drillsModal').classList.add('open'); } },
      { cat: 'Action', title: 'Open Shift Debrief & Readiness Report', run: () => { renderDebrief(); $('debriefModal').classList.add('open'); } },
      { cat: 'Action', title: 'Open Engineering Runbook', run: () => { renderRunbook(); $('runbookModal').classList.add('open'); } },
      { cat: 'Action', title: 'Display, Font Size & Audio Settings', run: () => { $('prefsPopover').hidden = false; $('prefsBtn').setAttribute('aria-expanded', 'true'); renderPrefsPopover(); } },
      { cat: 'Action', title: 'Start New Randomized Shift / Reset', run: openResetModal },
      { cat: 'Display', title: 'Increase Code Font Size', run: () => { const ord = ['sm', 'md', 'lg', 'xl']; PREFS.codeSize = ord[Math.min(3, ord.indexOf(PREFS.codeSize) + 1)]; savePrefs(); applyDisplayPrefs(); showToast('Code font: ' + PREFS.codeSize.toUpperCase()); } },
      { cat: 'Display', title: 'Decrease Code Font Size', run: () => { const ord = ['sm', 'md', 'lg', 'xl']; PREFS.codeSize = ord[Math.max(0, ord.indexOf(PREFS.codeSize) - 1)]; savePrefs(); applyDisplayPrefs(); showToast('Code font: ' + PREFS.codeSize.toUpperCase()); } }
    ];
    const apps = APPS.map(a => ({ cat: 'App', title: `Open ${a.label} (${a.title})`, run: () => openApp(a.key) }));
    const tix = MISSIONS.map((m, i) => ({ cat: S.closed[i] ? 'Ticket ✓' : 'Ticket', title: `${m.code} · ${m.short} — ${m.title}`, kw: m.desc, run: () => { switchMission(i, false); openMissionWorkspace(i); } }));
    return [...acts, ...apps, ...tix];
  }

  function renderCmdList() {
    const q = ($('cmdIn').value || '').trim().toLowerCase();
    cmdItems = getCommandEntries().filter(x => !q || (x.title + ' ' + x.cat + ' ' + (x.kw || '')).toLowerCase().includes(q)).slice(0, 12);
    cmdSel = Math.max(0, Math.min(cmdItems.length - 1, cmdSel));
    $('cmdList').innerHTML = cmdItems.length
      ? cmdItems.map((x, i) => `<button type="button" class="cmd-item ${i === cmdSel ? 'sel' : ''}" data-ci="${i}"><span>${esc(x.title)}</span><span class="cmd-cat">${esc(x.cat)}</span></button>`).join('')
      : '<div class="small muted" style="padding:10px">No matching commands.</div>';
    $('cmdList').querySelectorAll('[data-ci]').forEach(b => {
      b.onclick = () => { const it = cmdItems[Number(b.dataset.ci)]; closeCmdPalette(); if (it) it.run(); };
    });
    const selEl = $('cmdList').querySelector('.cmd-item.sel');
    if (selEl && selEl.scrollIntoView) selEl.scrollIntoView({ block: 'nearest' });
  }

  function openCmdPalette() {
    $('startMenu').hidden = true; $('prefsPopover').hidden = true;
    $('cmdPaletteBg').classList.add('open');
    $('cmdIn').value = ''; cmdSel = 0; renderCmdList();
    setTimeout(() => $('cmdIn').focus(), 10);
  }
  function closeCmdPalette() { $('cmdPaletteBg').classList.remove('open'); }

  $('cmdPaletteBg').addEventListener('pointerdown', e => { if (e.target === $('cmdPaletteBg')) closeCmdPalette(); });
  $('cmdIn').addEventListener('input', () => { cmdSel = 0; renderCmdList(); });
  $('cmdIn').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); cmdSel = (cmdSel + 1) % Math.max(1, cmdItems.length); renderCmdList(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); cmdSel = (cmdSel - 1 + Math.max(1, cmdItems.length)) % Math.max(1, cmdItems.length); renderCmdList(); }
    else if (e.key === 'Enter' && cmdItems[cmdSel]) { e.preventDefault(); const it = cmdItems[cmdSel]; closeCmdPalette(); it.run(); }
  });

  $('prefsBtn').onclick = () => {
    const pop = $('prefsPopover'); pop.hidden = !pop.hidden;
    $('prefsBtn').setAttribute('aria-expanded', String(!pop.hidden));
    if (!pop.hidden) { $('startMenu').hidden = true; renderPrefsPopover(); }
  };

  $('desktop').addEventListener('pointerdown', () => {
    $('startMenu').hidden = true; $('startBtn').setAttribute('aria-expanded', 'false');
    $('prefsPopover').hidden = true; $('prefsBtn').setAttribute('aria-expanded', 'false');
    if ($('livePopover')) $('livePopover').hidden = true;
  });
  $('liveBadgeBtn').onclick = () => {
    const pop = $('livePopover');
    pop.hidden = !pop.hidden;
    if (!pop.hidden) { $('prefsPopover').hidden = true; $('startMenu').hidden = true; renderLivePopover(); }
  };
  $('modeToggleBtn').onclick = () => {
    const wasGuided = !S.blindMode;
    S.blindMode = !S.blindMode;
    // Lifetime assistance tracking: if user already opened/verified the current ticket in Guided Mode,
    // toggling to Blind Mode mid-attempt must never grant independent Blind credit on this ticket.
    const workOpen = APPS.some(a => a.key !== 'board' && WM.wins[a.key] && !WM.wins[a.key].hidden);
    if (wasGuided && S.blindMode && (S.verified[S.mission] || workOpen)) {
      S.assisted[S.mission] = true;
    }
    saveStorage();
    renderAll();
    showToast(S.blindMode
      ? (S.assisted[S.mission]
        ? '⚡ Blind Exam Mode ON (this ticket already used Guided mode — independent Blind credit starts on your next fresh ticket).'
        : '⚡ Blind Exam Mode ON: vague tickets, no file spoilers, no Tab autocomplete!')
      : 'Guided Mode ON: step-by-step micro-guidance & Tab autocomplete restored.');
  };
  $('snapPairBtn').onclick = () => { playWindowSfx('snap'); snapMissionPair(); };
  $('closeConceptBtn').onclick = () => { S.seenConcepts[S.mission] = true; saveStorage(); $('conceptModal').classList.remove('open'); renderMissionBar(); };
  $('runbookBtn').onclick = () => { renderRunbook(); $('runbookModal').classList.add('open'); };
  $('closeRbBtn').onclick = () => $('runbookModal').classList.remove('open');
  $('drillsBtn').onclick = () => { renderDrills(); $('drillsModal').classList.add('open'); };
  $('closeDrBtn').onclick = () => { if (typeof stopVoiceDictation === 'function') stopVoiceDictation(); $('drillsModal').classList.remove('open'); };
  $('debriefBtn').onclick = () => { renderDebrief(); $('debriefModal').classList.add('open'); };
  $('closeDbBtn').onclick = () => $('debriefModal').classList.remove('open');
  $('soundBtn').onclick = () => { PREFS.sfx = !PREFS.sfx; savePrefs(); syncAmbientHum(); renderRibbon(); if (!$('prefsPopover').hidden) renderPrefsPopover(); };
  async function resetToShift(nextSeed) {
    try {
      if (LIVE.active) {
        try {
          await fetch('/api/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clearProgress: true }) });
        } catch (_) {}
      }
      [STORAGE_V2, STORAGE_V1, HANDOFF_V1, 'it-trainer-first-shift-v1', 'it-trainer-study-v1', 'it-trainer-gh-v1'].forEach(k => localStorage.removeItem(k));
      localStorage.setItem(SEED_KEY, String(nextSeed));
      location.reload();
    } catch (_) {}
  }

  function openResetModal() {
    const nextN = SHIFT_SEED + 1;
    const nxt = getShiftVariant(nextN);
    $('rsBody').innerHTML = `<div class="small muted" style="margin-bottom:8px">Current run: <b style="color:#e2e8f0">${esc(V.label)}</b> · Port <code>${V.docker.port}</code> · Customer <code>${esc(V.user.email)}</code> (id ${V.user.id}) · SHA <code>${V.git.sha}</code></div><p style="margin:0 0 10px;font-size:13.5px;color:#cbd5e1">Starting a new shift clears saved ticket progress in this browser. Choose a <b>Randomized Variant Shift</b> to practice with fresh ports, env vars, customer IDs, ZIPs, commit SHAs, and payment keys — locked consistently until your next reset.</p><div class="chat-msg" style="margin-bottom:10px"><div class="small" style="color:#93c5fd;font-weight:700;margin-bottom:4px">Preview · Shift #${nextN + 1} (Fresh Values)</div><div class="small muted">Docker: <code>${nxt.docker.port}→${nxt.docker.freePort}</code> &amp; <code>${nxt.docker.env}</code> · SQL/Authz: <code>${esc(nxt.user.email)}</code> (id ${nxt.user.id}) · Staging ZIP: <code>"${nxt.stg.zip}"</code> · Git SHA: <code>${nxt.git.sha}</code> · Payment Key: <code>${nxt.pay.key}</code></div></div><div class="row" style="justify-content:space-between"><button type="button" class="btn primary" id="rsRandBtn">🎲 New Randomized Shift (Shift #${nextN + 1})</button><button type="button" class="btn sm" id="rsCanonBtn">↺ Reset to Shift #1 (Default)</button></div>`;
    $('rsRandBtn').onclick = () => resetToShift(nextN);
    $('rsCanonBtn').onclick = () => resetToShift(0);
    $('resetModal').classList.add('open');
  }

  $('closeRsBtn').onclick = () => $('resetModal').classList.remove('open');
  $('newShiftBtn').onclick = openResetModal;

  document.addEventListener('keydown', e => {
    if (e.altKey && ['1', '2', '3', '4'].includes(e.key) && !$('narrowTabs').hidden) {
      const tabs = $('narrowTabs').querySelectorAll('[data-ntab]');
      const idx = Number(e.key) - 1;
      if (tabs[idx]) { e.preventDefault(); tabs[idx].click(); return; }
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if ($('cmdPaletteBg').classList.contains('open')) closeCmdPalette();
      else openCmdPalette();
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) {
      playKeyClick();
    }
    if (e.key !== 'Escape') return;
    if (activeTour) { endAppTour(true); return; }
    if ($('cmdPaletteBg').classList.contains('open')) { closeCmdPalette(); return; }
    if (!$('prefsPopover').hidden) { $('prefsPopover').hidden = true; $('prefsBtn').setAttribute('aria-expanded', 'false'); return; }
    if ($('livePopover') && !$('livePopover').hidden) { $('livePopover').hidden = true; return; }
    if (!$('stackCard').hidden) { $('stackCard').hidden = true; renderMissionBar(); return; }
    for (const id of ['conceptModal', 'runbookModal', 'drillsModal', 'debriefModal', 'resetModal']) {
      if ($(id).classList.contains('open')) { if (id === 'drillsModal' && typeof stopVoiceDictation === 'function') stopVoiceDictation(); $(id).classList.remove('open'); updateCoachmark(); return; }
    }
    if (!$('startMenu').hidden) { $('startMenu').hidden = true; $('startBtn').setAttribute('aria-expanded', 'false'); }
  });
  document.addEventListener('click', e => {
    if (!PREFS.sfx || e.target.id === 'soundBtn') return;
    const t = e.target.closest('button,summary'); if (t && !t.disabled) tick();
  }, true);

  const updateClock = () => { $('tbClock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · SIM'; };
  updateClock(); setInterval(updateClock, 30000);
  addEventListener('resize', () => { clampAllWindows(); renderNarrowTabs(); if (activeTour) renderAppTourStep(); else updateCoachmark(); });

  applyDisplayPrefs();
  buildDesktopShell();
  loadStorage();
  detectLiveBridge();
  if (!S.resumed && !S.seenConcepts[0]) {
    renderAll();
    showTicketIntroCard(0);
  } else {
    const savedFile = S.vscFile;
    if (!savedFile || savedFile === 'README.md') {
      const defaults = { 1: 'Dockerfile', 3: 'docker-compose.yml', 6: 'src/cart.py', 8: 'src/orders_get.py', 10: 'src/cors_config.py', 11: '.gitignore', 12: '.github/workflows/ci.yml', 13: 'src/user_search.py', 14: 'src/payments.py', 17: 'src/auth.py', 18: 'node/checkout_service.js', 19: 'src/plan_cache.py', 20: 'infra/s3_policy.json', 21: 'web/CartPanel.js', 22: 'node/api_router.js', 23: 'migrations/004_add_phone.sql', 24: 'ts/order_total.ts' };
      if (!S.blindMode && defaults[S.mission]) S.vscFile = defaults[S.mission];
    }
    openMissionWorkspace(S.mission);
    renderAll();
  }
