  /* =========================================================================
   * 4. WINDOWS DESKTOP WINDOW MANAGER (WM)
   * ========================================================================= */
  const WM = { wins: {}, z: 20, focused: '' };
  const TOURABLE_APPS = new Set(['vscode', 'docker', 'datadog', 'postman', 'supabase', 'github', 'terminal']);
  let activeTour = null; // { appKey, step }

  function buildDesktopShell() {
    const dg = $('deskGrid'), tb = $('taskbarApps'), host = $('windowsHost');
    const layouts = {
      chat: { left: '96px', top: '12px', width: '360px', height: 'calc(100% - 24px)' },
      board: { left: '120px', top: '18px', width: 'calc(100% - 144px)', height: 'calc(100% - 36px)' },
      vscode: { left: '466px', top: '12px', width: 'calc(100% - 480px)', height: 'calc(100% - 24px)' },
      docker: { left: '96px', top: '12px', width: 'calc(48% - 104px)', height: 'calc(100% - 24px)' },
      postman: { left: 'calc(48% + 6px)', top: '12px', width: 'calc(52% - 18px)', height: 'calc(100% - 24px)' },
      datadog: { left: '96px', top: '12px', width: 'calc(48% - 104px)', height: 'calc(100% - 24px)' },
      supabase: { left: '466px', top: '12px', width: 'calc(100% - 480px)', height: 'calc(100% - 24px)' },
      github: { left: '96px', top: '12px', width: 'calc(48% - 104px)', height: 'calc(100% - 24px)' },
      terminal: { left: '466px', top: '12px', width: 'calc(100% - 480px)', height: 'calc(100% - 24px)' }
    };

    APPS.forEach(app => {
      const ic = document.createElement('button');
      ic.type = 'button'; ic.className = 'desk-icon'; ic.dataset.open = app.key;
      ic.innerHTML = `<span class="app-glyph ${app.cls}">${app.glyph}</span><span>${app.label}</span><span class="desk-dot" data-dot="${app.key}" hidden></span>`;
      ic.onclick = () => openApp(app.key);
      dg.append(ic);

      const tbtn = document.createElement('button');
      tbtn.type = 'button'; tbtn.className = 'tb-btn'; tbtn.dataset.tb = app.key; tbtn.dataset.open = app.key;
      tbtn.title = app.title;
      tbtn.innerHTML = `<span class="app-glyph ${app.cls}">${app.glyph}</span><span class="tb-lbl">${app.label}</span><span class="tb-dot" data-tbdot="${app.key}" hidden></span>`;
      tbtn.onclick = () => {
        const w = WM.wins[app.key];
        if (!w.hidden && WM.focused === app.key) hideApp(app.key);
        else openApp(app.key);
      };
      tb.append(tbtn);

      const win = document.createElement('section');
      win.className = 'win'; win.id = 'win-' + app.key; win.hidden = true;
      win.setAttribute('aria-label', app.title);
      Object.assign(win.style, layouts[app.key]);
      const tourBtn = TOURABLE_APPS.has(app.key) ? '<button type="button" data-wact="tour" title="3-step interactive tour of this app">?</button>' : '';
      win.innerHTML = `<div class="win-bar"><span class="mini-glyph ${app.cls}">${app.glyph}</span><span class="win-title">${app.title}</span><div class="win-ctrls">${tourBtn}<button type="button" data-wact="snapL" title="Snap Left">◧</button><button type="button" data-wact="snapR" title="Snap Right">◨</button><button type="button" data-wact="min" title="Minimize">─</button><button type="button" data-wact="max" title="Maximize">□</button><button type="button" data-wact="close" title="Close">×</button></div></div><div class="win-body" id="body-${app.key}"></div><div class="win-rz win-rz-n" data-rz="n" aria-hidden="true"></div><div class="win-rz win-rz-w" data-rz="w" aria-hidden="true"></div><div class="win-rz win-rz-e" data-rz="e" aria-hidden="true"></div><div class="win-rz win-rz-s" data-rz="s" aria-hidden="true"></div><div class="win-rz win-rz-se" data-rz="se" aria-hidden="true"></div>`;
      host.append(win);
      WM.wins[app.key] = win;

      win.addEventListener('pointerdown', () => focusApp(app.key, true));
      win.querySelectorAll('.win-rz').forEach(hdl => {
        hdl.addEventListener('pointerdown', e => {
          if (e.button !== 0 || win.classList.contains('maximized')) return;
          e.stopPropagation();
          const dir = hdl.dataset.rz, deskR = $('desktop').getBoundingClientRect(), r = win.getBoundingClientRect();
          const startX = e.clientX, startY = e.clientY, startW = r.width, startH = r.height;
          const offL = r.left - deskR.left, offT = r.top - deskR.top;
          win.classList.remove('snap-left', 'snap-right');
          win.style.left = offL + 'px'; win.style.top = offT + 'px';
          win.style.width = startW + 'px'; win.style.height = startH + 'px';
          hdl.setPointerCapture(e.pointerId);
          const mv = ev => {
            if (dir === 'n') {
              const dy = ev.clientY - startY;
              const nt = Math.max(0, Math.min(offT + startH - 220, offT + dy));
              win.style.top = nt + 'px';
              win.style.height = (offT + startH - nt) + 'px';
            }
            if (dir === 'w') {
              const dx = ev.clientX - startX;
              const nl = Math.max(0, Math.min(offL + startW - 300, offL + dx));
              win.style.left = nl + 'px';
              win.style.width = (offL + startW - nl) + 'px';
            }
            if (dir === 'e' || dir === 'se') {
              const nw = Math.max(300, Math.min(deskR.width - offL - 4, startW + (ev.clientX - startX)));
              win.style.width = nw + 'px';
            }
            if (dir === 's' || dir === 'se') {
              const nh = Math.max(220, Math.min(deskR.height - offT - 4, startH + (ev.clientY - startY)));
              win.style.height = nh + 'px';
            }
          };
          const up = () => { hdl.removeEventListener('pointermove', mv); hdl.removeEventListener('pointerup', up); hdl.removeEventListener('pointercancel', up); };
          hdl.addEventListener('pointermove', mv); hdl.addEventListener('pointerup', up); hdl.addEventListener('pointercancel', up);
        });
      });
      const bar = win.querySelector('.win-bar');
      bar.addEventListener('dblclick', e => { if (!e.target.closest('button')) { win.classList.remove('snap-left', 'snap-right'); win.classList.toggle('maximized'); } });
      bar.addEventListener('pointerdown', e => {
        if (e.button !== 0 || e.target.closest('button') || win.classList.contains('maximized')) return;
        win.classList.remove('snap-left', 'snap-right');
        const deskR = $('desktop').getBoundingClientRect(), r = win.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
        const curW = Math.min(r.width, deskR.width - 8), curH = Math.min(r.height, deskR.height - 8);
        win.style.width = curW + 'px'; win.style.height = curH + 'px';
        bar.setPointerCapture(e.pointerId);
        const mv = ev => {
          const maxL = Math.max(0, deskR.width - Math.min(curW, 140));
          const maxT = Math.max(0, deskR.height - curH);
          win.style.left = Math.max(0, Math.min(maxL, ev.clientX - deskR.left - dx)) + 'px';
          win.style.top = Math.max(0, Math.min(maxT, ev.clientY - deskR.top - dy)) + 'px';
        };
        const up = () => { bar.removeEventListener('pointermove', mv); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); };
        bar.addEventListener('pointermove', mv); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
      });
      bar.addEventListener('click', e => {
        const a = e.target.closest('[data-wact]')?.dataset.wact;
        if (!a) return;
        if (a === 'tour') startAppTour(app.key, true);
        else if (a === 'min' || a === 'close') hideApp(app.key);
        else if (a === 'max') { win.classList.remove('snap-left', 'snap-right'); win.classList.toggle('maximized'); }
        else if (a === 'snapL') { win.classList.remove('maximized', 'snap-right'); win.classList.toggle('snap-left'); }
        else if (a === 'snapR') { win.classList.remove('maximized', 'snap-left'); win.classList.toggle('snap-right'); }
      });
    });
  }

  function clampAllWindows() {
    const desk = $('desktop'); if (!desk) return;
    const deskR = desk.getBoundingClientRect();
    if (deskR.width < 100 || deskR.height < 100) return;
    APPS.forEach(a => {
      const w = WM.wins[a.key];
      if (!w || w.hidden || w.classList.contains('maximized') || w.classList.contains('snap-left') || w.classList.contains('snap-right')) return;
      const r = w.getBoundingClientRect();
      const nw = Math.min(r.width, Math.max(300, deskR.width - 8));
      const nh = Math.min(r.height, Math.max(220, deskR.height - 8));
      const nl = Math.max(0, Math.min(deskR.width - Math.min(nw, 140), r.left - deskR.left));
      const nt = Math.max(0, Math.min(deskR.height - nh, r.top - deskR.top));
      w.style.width = nw + 'px';
      w.style.height = nh + 'px';
      w.style.left = nl + 'px';
      w.style.top = nt + 'px';
    });
  }

  function refreshWM() {
    APPS.forEach(a => {
      const w = WM.wins[a.key], open = !w.hidden, foc = open && WM.focused === a.key;
      w.classList.toggle('focused', foc);
      const tb = document.querySelector(`[data-tb="${a.key}"]`);
      if (tb) { tb.classList.toggle('open', open); tb.classList.toggle('focused', foc); }
    });
  }

  function focusApp(key, fromUserClick) {
    const w = WM.wins[key]; if (!w || w.hidden) return;
    WM.focused = key; w.style.zIndex = ++WM.z; refreshWM(); renderMissionBar();
    if (fromUserClick && SHIFT_SEED === 0 && TOURABLE_APPS.has(key) && !S.touredApps[key] && !activeTour && !anyModalOpen() && $('stackCard').hidden) {
      startAppTour(key, false);
    }
  }

  const manualUnlocked = new Set();
  function maxUnlockedStage() {
    let highestClosed = -1;
    S.closed.forEach((c, i) => { if (c) highestClosed = i; });
    return Math.min(MISSIONS.length - 1, Math.max(S.mission, highestClosed + 1));
  }

  function nextTargetAppKey() {
    const m = S.mission;
    if (S.closed[m]) return '';
    if (S.verified[m]) return WM.wins.chat.hidden ? 'chat' : '';
    const pair = MISSIONS[m].pair;
    for (const k of pair) {
      if (k !== 'chat' && WM.wins[k].hidden) return k;
    }
    return '';
  }

  function syncProgressiveDesktop(animateStage) {
    const maxS = maxUnlockedStage();
    const targetApp = nextTargetAppKey();
    APPS.forEach(a => {
      const unlocked = a.unlockAt <= maxS || manualUnlocked.has(a.key) || !WM.wins[a.key].hidden;
      const ic = document.querySelector(`.desk-icon[data-open="${a.key}"]`);
      const tb = document.querySelector(`.tb-btn[data-tb="${a.key}"]`);
      const wasLocked = ic && ic.classList.contains('locked-app');
      if (ic) {
        ic.classList.toggle('locked-app', !unlocked);
        if (unlocked && wasLocked && animateStage) {
          ic.classList.add('just-unlocked');
          setTimeout(() => ic.classList.remove('just-unlocked'), 700);
        }
      }
      if (tb) {
        tb.classList.toggle('locked-app', !unlocked);
        if (unlocked && wasLocked && animateStage) {
          tb.classList.add('just-unlocked');
          setTimeout(() => tb.classList.remove('just-unlocked'), 700);
        }
      }
      const needDot = (a.key === targetApp) || (a.key === 'chat' && S.verified[S.mission] && !S.closed[S.mission]);
      const dd = document.querySelector(`[data-dot="${a.key}"]`);
      const td = document.querySelector(`[data-tbdot="${a.key}"]`);
      if (dd) dd.hidden = !needDot;
      if (td) td.hidden = !needDot;
    });
  }

  function anyModalOpen() {
    return ['conceptModal', 'runbookModal', 'drillsModal', 'debriefModal', 'resetModal', 'cmdPaletteBg']
      .some(id => $(id) && $(id).classList.contains('open'));
  }

  function openApp(key, snap, suppressTour) {
    const w = WM.wins[key]; if (!w) return;
    const wasHidden = w.hidden;
    manualUnlocked.add(key);
    w.hidden = false;
    if (snap === 'left') { w.classList.remove('maximized', 'snap-right'); w.classList.add('snap-left'); }
    else if (snap === 'right') { w.classList.remove('maximized', 'snap-left'); w.classList.add('snap-right'); }
    $('startMenu').hidden = true; $('startBtn').setAttribute('aria-expanded', 'false');
    $('prefsPopover').hidden = true; $('prefsBtn').setAttribute('aria-expanded', 'false');
    if (!$('stackCard').hidden) $('stackCard').hidden = true;
    if (wasHidden && key !== 'chat') playWindowSfx(snap ? 'snap' : 'open');
    if (key !== 'board' && !S.blindMode && SHIFT_SEED === 0 && !S.assisted[S.mission]) {
      S.assisted[S.mission] = true;
      saveStorage();
    }
    syncProgressiveDesktop(false);
    renderApp(key);
    renderRibbon();
    focusApp(key, false);
    if (!suppressTour && SHIFT_SEED === 0 && TOURABLE_APPS.has(key) && !S.touredApps[key] && !activeTour && !anyModalOpen() && $('stackCard').hidden) {
      setTimeout(() => startAppTour(key, false), 60);
    } else {
      updateCoachmark();
    }
  }

  function hideApp(key) {
    const w = WM.wins[key]; if (!w) return;
    if (activeTour && activeTour.appKey === key) endAppTour(false);
    w.hidden = true;
    if (WM.focused === key) {
      const openKey = APPS.map(a => a.key).find(k => !WM.wins[k].hidden) || '';
      WM.focused = openKey;
    }
    refreshWM();
    renderMissionBar();
    updateCoachmark();
  }

  function closeAllApps() {
    endAppTour(false);
    APPS.forEach(a => { if (WM.wins[a.key]) WM.wins[a.key].hidden = true; });
    WM.focused = '';
    refreshWM();
  }

  function openMissionWorkspace(mIdx) {
    const idx = mIdx !== undefined ? mIdx : S.mission;
    const narrow = typeof isNarrowViewport === 'function' && isNarrowViewport();
    // Single-focus solo workspace for code/SQL-first tickets until verified -> TeamChat pings in!
    if ((idx === 0 || idx === 1 || idx === 5 || idx === 16 || idx === 17 || idx === 18 || idx === 21 || idx === 22 || idx === 23 || idx === 24) && !S.verified[idx]) {
      const soloKey = (idx === 5 || idx === 16) ? 'supabase' : 'vscode';
      closeAllApps();
      const w = WM.wins[soloKey];
      w.classList.remove('maximized', 'snap-left', 'snap-right', 'narrow-full');
      if (narrow) {
        w.classList.add('narrow-full');
      } else {
        w.style.left = '96px';
        w.style.top = '12px';
        w.style.width = 'calc(100% - 112px)';
        w.style.height = 'calc(100% - 24px)';
      }
      openApp(soloKey, undefined, true);
      if (typeof renderNarrowTabs === 'function') renderNarrowTabs();
      if (SHIFT_SEED === 0 && !S.blindMode && TOURABLE_APPS.has(soloKey) && !S.touredApps[soloKey] && !activeTour && !anyModalOpen() && $('stackCard').hidden) {
        setTimeout(() => startAppTour(soloKey, false), 80);
      }
      return;
    }
    snapMissionPair();
  }

  function snapMissionPair() {
    const [leftKey, rightKey] = MISSIONS[S.mission].pair;
    const narrow = typeof isNarrowViewport === 'function' && isNarrowViewport();
    if (narrow) {
      APPS.forEach(a => { if (WM.wins[a.key]) WM.wins[a.key].hidden = true; });
      openApp(leftKey, undefined, true);
      if (WM.wins[leftKey]) {
        WM.wins[leftKey].classList.remove('maximized', 'snap-left', 'snap-right');
        WM.wins[leftKey].classList.add('narrow-full');
      }
      if (typeof renderNarrowTabs === 'function') renderNarrowTabs();
      showToast(`◫ Half-screen Tab Mode: switch between ${leftKey} & ${rightKey} above (Alt+1 / Alt+2)`);
    } else {
      APPS.forEach(a => {
        if (WM.wins[a.key]) WM.wins[a.key].classList.remove('narrow-full');
        if (a.key !== leftKey && a.key !== rightKey) WM.wins[a.key].hidden = true;
      });
      openApp(leftKey, 'left', true);
      openApp(rightKey, 'right', true);
      if (typeof renderNarrowTabs === 'function') renderNarrowTabs();
      showToast(`◫ Snapped ${leftKey} + ${rightKey} side-by-side`);
    }
    // Auto-launch first-time 3-step UI tour on the primary unseen tool app (never two at once!)
    const firstUnseen = [leftKey, rightKey].find(k => TOURABLE_APPS.has(k) && !S.touredApps[k]);
    if (SHIFT_SEED === 0 && !S.blindMode && firstUnseen && !activeTour && !anyModalOpen() && $('stackCard').hidden) {
      setTimeout(() => startAppTour(firstUnseen, false), 80);
    }
  }

  /* =========================================================================
   * 5. FIRST-TIME 3-STOP INTERACTIVE APP TOURS, MISSION BAR & PLAYBOOK GUIDE
   * ========================================================================= */
  const APP_TOURS = {
    vscode: {
      name: 'VS Code',
      stops: [
        { sel: '[data-tour="vsc-tabs"]', title: '1 / 3 · Project Files & Tabs', body: 'This is VS Code. Click files in the left Explorer (or tabs here) to inspect repo files. Editable files show a pencil icon; others are read-only reference files.' },
        { sel: '[data-tour="vsc-editor"]', title: '2 / 3 · Live Code Editor', body: 'Existing project files are preloaded here so you can fix broken config or code directly. Tab indents 4 spaces; click "📖 Worked Example ▾" above if you want a parallel pattern.' },
        { sel: '[data-tour="vsc-bottom"]', title: '3 / 3 · Integrated Terminal', body: 'Run Git commands or pytest right here at the bottom—just like a real developer workstation. Replay this tour anytime with ? in the window bar.' }
      ]
    },
    docker: {
      name: 'Docker Desktop',
      stops: [
        { sel: '[data-tour="dk-table"]', title: '1 / 3 · Local Containers Table', body: 'Docker Desktop lists every service running on your machine. Check STATUS (Exited vs Running) and PORT(S) to see which service is down.' },
        { sel: '[data-tour="dk-logs"]', title: '2 / 3 · Container Startup Logs', body: 'Always read the Logs tab first—before a container crashes, it prints the exact port conflict or missing environment variable right here.' },
        { sel: '[data-tour="dk-edit"]', title: '3 / 3 · Edit Compose & Rebuild', body: 'Click Edit Compose → to jump straight to docker-compose.yml in VS Code, fix the errors, and click Rebuild & Up.' }
      ]
    },
    datadog: {
      name: 'Datadog Log Explorer',
      stops: [
        { sel: '[data-tour="dd-nav"]', title: '1 / 3 · Status & Service Filters', body: 'Datadog collects live server logs. Filter by Error/Warn or switch between local (orderflow-api) and staging (orderflow-stg) services on the left.' },
        { sel: '[data-tour="dd-list"]', title: '2 / 3 · Clickable Request Logs', body: 'Each row is an HTTP request with time, severity, status code, and summary. Click any row to expand the full server error trace.' },
        { sel: '[data-tour="dd-detail"]', title: '3 / 3 · Error Stack Trace', body: 'Read the exact failing field paths and file lines here before editing anything—never guess when logs tell you the exact error.' }
      ]
    },
    postman: {
      name: 'Postman',
      stops: [
        { sel: '[data-tour="pm-urlbar"]', title: '1 / 3 · Endpoint URL & Send', body: 'Postman lets you test API endpoints directly. Check the HTTP method (POST/GET) and URL, then click Send (or press Ctrl+Enter).' },
        { sel: '[data-tour="pm-tabs"]', title: '2 / 3 · Headers & Preloaded Body', body: 'Headers hold your Authorization token. Body is preloaded with the failing JSON payload captured from checkout—edit it here to fix validation errors.' },
        { sel: '[data-tour="pm-resp"]', title: '3 / 3 · Server Response', body: 'Watch the HTTP status badge (401/422 error vs 200 OK) and JSON response body to verify your fix worked.' }
      ]
    },
    supabase: {
      name: 'Supabase Studio',
      stops: [
        { sel: '[data-tour="sb-side"]', title: '1 / 3 · Live Database Tables', body: 'Your live database tables (users, subscriptions, orders) and exact SQL column names (id, email, locked, user_id) are shown here in real time.' },
        { sel: '[data-tour="sb-ed"]', title: '2 / 3 · SQL Editor & Run', body: 'A starter query is preloaded here. Edit it and click ▶ Run (or Ctrl+Enter) to preview rows with SELECT before running any scoped UPDATE.' },
        { sel: '[data-tour="sb-out"]', title: '3 / 3 · Query Results', body: 'Returned rows and row-count confirmations appear here. Always verify a customer\'s exact primary key id before updating.' }
      ]
    },
    github: {
      name: 'Developer Browser',
      stops: [
        { sel: '[data-tour="gh-brtabs"]', title: '1 / 3 · PRs, Actions CI & DevTools', body: 'Use these top browser tabs to switch between GitHub PR #184 (code review), Actions CI runs, and OrderFlow Web + Chrome DevTools (F12).' },
        { sel: '[data-tour="gh-tabs"]', title: '2 / 3 · Review & Inspector Tabs', body: 'In GitHub PRs, inspect Files changed before approving AI code. In Web Checkout, watch Chrome DevTools Console and Network tabs.' },
        { sel: '[data-tour="gh-stage"]', title: '3 / 3 · Diffs, Logs & Live Actions', body: 'Click red/green diff lines to flag bugs, inspect failed CI steps, or click Place Test Order to reproduce live browser CORS/404 errors.' }
      ]
    },
    terminal: {
      name: 'Windows Terminal',
      stops: [
        { sel: '[data-tour="wt-out"]', title: '1 / 3 · PowerShell Output', body: 'Windows Terminal runs network diagnostics (nslookup, Test-NetConnection), pre-push hygiene checks, and safe Git rollbacks (git revert).' },
        { sel: '[data-tour="wt-in"]', title: '2 / 3 · Command Prompt', body: 'Type commands here and press Enter (in Shift #1, press Tab ↹ to autocomplete; Shift #2+ tests pure recall).' },
        { sel: '[data-tour="wt-hdr"]', title: '3 / 3 · Verification Actions', body: 'Once your CLI checks or revert are done, use the green Verify button on the top right (when present) to confirm production recovery.' }
      ]
    }
  };

  function endAppTour(markDone) {
    if (activeTour && markDone) {
      S.touredApps[activeTour.appKey] = true;
      saveStorage();
    }
    activeTour = null;
    const tp = $('tourPop');
    if (tp) tp.hidden = true;
    document.querySelectorAll('.spotlight-target').forEach(el => el.classList.remove('spotlight-target'));
    updateCoachmark();
  }

  function renderAppTourStep() {
    const tp = $('tourPop');
    if (!activeTour || !tp) return;
    const def = APP_TOURS[activeTour.appKey];
    if (!def || WM.wins[activeTour.appKey]?.hidden) { endAppTour(false); return; }
    const win = WM.wins[activeTour.appKey];
    const stop = def.stops[activeTour.step];
    if (!stop) { endAppTour(true); return; }

    document.querySelectorAll('.spotlight-target').forEach(el => el.classList.remove('spotlight-target'));
    const target = win.querySelector(stop.sel) || win.querySelector('.win-bar');
    if (target) {
      if (target.scrollIntoView) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      target.classList.add('spotlight-target');
    }

    const isLast = activeTour.step >= def.stops.length - 1;
    tp.hidden = false;
    tp.innerHTML = `<div class="tour-head"><span>${esc(def.name)} · ${esc(stop.title)}</span><button type="button" class="btn sm ghost" id="tourSkipX" style="padding:1px 6px">✕</button></div><div>${esc(stop.body)}</div><div class="tour-foot"><button type="button" class="btn sm ghost" id="tourSkipBtn">Skip tour</button><div class="row">${activeTour.step > 0 ? '<button type="button" class="btn sm" id="tourBackBtn">← Back</button>' : ''}<button type="button" class="btn primary sm" id="tourNextBtn">${isLast ? 'Got it ✓' : 'Next →'}</button></div></div>`;

    const r = (target || win).getBoundingClientRect();
    const tw = Math.min(340, innerWidth - 24), th = tp.offsetHeight || 132;
    let left = Math.max(12, Math.min(innerWidth - tw - 12, r.left + 8));
    let top = r.bottom + 12;
    if (top + th > innerHeight - 56) top = Math.max(74, r.top - th - 12);
    // If target fills most of the window height, dock popover cleanly beside the window or bottom-left of viewport
    if (r.height > innerHeight * 0.55) {
      if (r.left > tw + 20) { left = r.left - tw - 12; top = Math.max(78, r.top + 16); }
      else if (innerWidth - r.right > tw + 20) { left = r.right + 12; top = Math.max(78, r.top + 16); }
      else { top = Math.min(innerHeight - th - 58, Math.max(78, r.top + 24)); }
    }
    tp.style.left = left + 'px';
    tp.style.top = top + 'px';

    tp.querySelector('#tourSkipX').onclick = () => endAppTour(true);
    tp.querySelector('#tourSkipBtn').onclick = () => endAppTour(true);
    const bk = tp.querySelector('#tourBackBtn');
    if (bk) bk.onclick = () => { activeTour.step = Math.max(0, activeTour.step - 1); renderAppTourStep(); };
    tp.querySelector('#tourNextBtn').onclick = () => {
      if (isLast) endAppTour(true);
      else { activeTour.step++; renderAppTourStep(); }
    };
  }

  function startAppTour(appKey, force) {
    if (!APP_TOURS[appKey]) return;
    if (!force && S.touredApps[appKey]) return;
    clearSpotlight();
    if (WM.wins[appKey]?.hidden) openApp(appKey, undefined, true);
    else focusApp(appKey, false);
    activeTour = { appKey, step: 0 };
    renderAppTourStep();
  }

  function getPlaybook(mIdx) {
    const p = [
      {
        story: 'You just joined OrderFlow on Day 1. Your local C:\\work folder is empty, so you need to download ("clone") the team repo and create your own branch before editing anything.',
        steps: [
          { lbl: 'Open VS Code and run git clone + cd orderflow in the bottom terminal (press Tab ↹ in Shift #1).', done: S.repo.cloned && S.repo.inDir },
          { lbl: `Create your personal feature branch with git switch -c ${V.branch}.`, done: S.repo.branch !== 'main' },
          { lbl: 'Run git status to verify your clean workspace, then answer 2 quick defense questions in TeamChat.', done: S.verified[0] && defenseDone(0) }
        ]
      },
      {
        story: 'Before debugging containers later, build one yourself: copy .env.example into a local .env file, finish the Dockerfile that packages the Python API, build the image, and push your first Git commit.',
        steps: [
          { lbl: 'VS Code Terminal: Run cp .env.example .env to create your untracked local .env file.', done: S.build.envCopied },
          { lbl: 'VS Code Editor (Dockerfile): Add COPY, RUN pip install -r requirements.txt, COPY . ., and CMD, then run docker build -t local/orderflow-api .', done: S.build.imageBuilt },
          { lbl: `VS Code Terminal: Stage, commit & push with git add Dockerfile → git commit -m "..." → git push -u origin ${V.branch}.`, done: S.verified[1] }
        ]
      },
      {
        story: 'Now practice writing clean JSON and SQL from a blank editor (no pre-filled templates): send a fresh nested POST /orders request in Postman, then verify your brand-new row in Supabase Studio.',
        steps: [
          { lbl: `Postman (left): Write a valid nested JSON payload (order_id "${V.api.freshOrderId}", customer { id: ${V.user.id}, email: "${V.user.email}" }) and click Send for 200 OK.`, done: S.author.postOk },
          { lbl: 'Supabase Studio (right): From the empty SQL editor, write SELECT order_id, user_id, status FROM orders WHERE order_id = \'...\' and click ▶ Run.', done: S.verified[2] },
          { lbl: 'Open TeamChat to answer 2 defense questions and close #103.', done: S.verified[2] && defenseDone(2) }
        ]
      },
      {
        story: 'The existing docker-compose.yml in the repo is failing to start orderflow-api locally. Read the exact crash reason in Docker Desktop before editing the YAML file.',
        steps: [
          { lbl: 'Docker Desktop (left): Read the 2 errors in the Logs tab (a busy host port and a missing env variable).', done: S.seenLogs.docker || S.verified[3] },
          { lbl: 'VS Code (right): Click Edit Compose → to fix the host port and add the missing env var in docker-compose.yml, then click Rebuild & Up.', done: S.verified[3] },
          { lbl: 'Open TeamChat to answer 2 defense questions and close #104.', done: S.verified[3] && defenseDone(3) }
        ]
      },
      {
        story: 'Checkout just sent a POST /orders request that the server rejected with HTTP 422. The failing JSON payload is preloaded in Postman—read the Python traceback in Datadog bottom-up first.',
        steps: [
          { lbl: 'Datadog (left): Click the red 422 ERROR log row to read the Python traceback and see the 2 failing JSON fields.', done: S.seenLogs.datadog || S.verified[4] },
          { lbl: 'Postman (right): Edit the preloaded JSON in Body to fix both fields, then click Send (or Ctrl+Enter) for 200 OK.', done: S.verified[4] },
          { lbl: 'Open TeamChat to answer 2 defense questions and close #105.', done: S.verified[4] && defenseDone(4) }
        ]
      },
      {
        story: `Support escalated that customer ${V.user.name} (${V.user.email}) is locked out. A starter SELECT JOIN is preloaded in Supabase Studio—preview first so you only unlock that 1 row.`,
        steps: [
          { lbl: `Supabase: Finish the preloaded SELECT JOIN with a WHERE filter for ${V.user.email} and click ▶ Run to confirm their exact id.`, done: S.sql.foundMaya },
          { lbl: `Supabase: Now run a primary-key scoped UPDATE users SET locked = false WHERE ... to unlock only ${V.user.name}.`, done: S.verified[5] },
          { lbl: 'Answer 2 defense questions in TeamChat and close #106.', done: S.verified[5] && defenseDone(5) }
        ]
      },
      {
        story: 'An AI coding agent opened PR #184 claiming tests pass, but left unresolved Git conflict markers, a mutable-default Python bug, and a weak 1-call test.',
        steps: [
          { lbl: 'Browser -> GitHub PR #184 (left): Open Files changed to inspect the AI diff and spot the bugs.', done: S.pr.seenDiff || S.verified[6] },
          { lbl: 'VS Code (right): Strengthen tests/test_cart.py with a 2nd-call test, fix src/cart.py, and click Run Pytest (4/4 pass).', done: S.pr.pytestPassed && S.pr.testedCode === S.drafts.python },
          { lbl: 'GitHub -> Files changed: Push local edit → Approve → Conversation → Merge & Confirm → Deploy PR in VS Code.', done: S.verified[6] }
        ]
      },
      {
        story: 'Staging checkout broke after a config push. Work bottom-up like an on-call engineer: verify DNS & TCP in Terminal, read Datadog logs, then fix the preloaded Staging request in Postman.',
        steps: [
          { lbl: 'Terminal (left): Run nslookup, Test-NetConnection, and cat .env.example to confirm the network is up and find the staging token.', done: S.oncall.diagDone.dns && S.oncall.diagDone.tcp },
          { lbl: 'Postman (right): Select POST /orders (Staging), fix the Authorization header and shipping.zip type in Body, and click Send for 200 OK.', done: S.verified[7] },
          { lbl: 'Open TeamChat to answer 2 defense questions and close #108.', done: S.verified[7] && defenseDone(7) }
        ]
      },
      {
        story: `A security audit flagged an IDOR leak: logged-in user ${V.user.name} can read ${V.owner.name}'s private order #${V.authz.orderId}. The vulnerable handler is open in VS Code.`,
        steps: [
          { lbl: `Postman (left): Click Send as ${V.user.name} to reproduce the 200 OK security leak on ${V.owner.name}'s order.`, done: S.authz.reproSeen },
          { lbl: 'VS Code (right): Edit src/orders_get.py to return 403 Forbidden when the order owner does not match the logged-in user.', done: evalAuthz(S.drafts.authzCode).ok },
          { lbl: `Postman (left): Re-test ${V.user.name} (expect 403) AND ${V.owner.name} (expect 200) to verify the patch.`, done: S.verified[8] }
        ]
      },
      {
        story: `Two production alerts fired at once after commit ${V.git.sha} hit main. Triage the customer-blocking P1 alert first, then roll back safely without rewriting shared Git history.`,
        steps: [
          { lbl: 'TeamChat (left): Prioritize the P1 checkout outage over the cosmetic P3 favicon 404.', done: S.triage.pickedAlert === 'p1' },
          { lbl: `Terminal (right): Inspect git log --oneline and undo the bad commit safely with git revert ${V.git.sha}.`, done: S.triage.reverted },
          { lbl: 'Terminal (right): Click Verify Prod Checkout to confirm 200 OK, then defend and close in TeamChat.', done: S.verified[9] }
        ]
      },
      {
        story: 'Checkout works in Postman but fails in Chrome. Trigger the live web checkout button to read Chrome DevTools Console & Network errors, then fix both backend CORS and the frontend URL typo.',
        steps: [
          { lbl: 'Browser -> OrderFlow Web + DevTools (left): Click Place Test Order and read the red error in DevTools Console/Network.', done: S.browser.webAttempted || S.verified[10] },
          { lbl: 'VS Code (right): Fix the allowed origin in src/cors_config.py AND the mistyped URL path in web/checkout.js.', done: evalCorsWeb(S.drafts.corsConfig, S.drafts.webCheckout).ok },
          { lbl: 'Browser (left): Click Place Test Order again to verify 200 OK JSON.', done: S.verified[10] }
        ]
      },
      {
        story: 'Before pushing your branch, a pre-push audit spotted an untracked .env file with secrets and an AI-suggested typosquatted package in requirements.txt.',
        steps: [
          { lbl: 'Terminal (right): Run git status and pip check to see the exposed secret file and suspicious package.', done: S.secrets.checkedGit && S.secrets.checkedPip },
          { lbl: 'VS Code (left): Ignore .env in .gitignore and fix the typosquatted package name in requirements.txt.', done: evalSecretsAndPkg(S.drafts.gitignore, S.drafts.requirements).ok },
          { lbl: 'Terminal (right): Click Verify Pre-Push Hygiene to confirm both checks pass.', done: S.verified[11] }
        ]
      },
      {
        story: 'Pytest passes on your laptop, but GitHub Actions CI is red because clean Linux runners have neither your local packages nor your environment variables.',
        steps: [
          { lbl: 'Browser -> Actions CI (left): Expand the failed steps to see why pytest failed on the clean runner.', done: S.browser.ciRuns > 0 || S.verified[12] },
          { lbl: 'VS Code (right): Edit .github/workflows/ci.yml to install requirements.txt before pytest and supply the required test env var.', done: evalCIYaml(S.drafts.ciYaml).ok },
          { lbl: 'Click ▶ Re-run GitHub Actions CI to confirm all 4 steps turn green.', done: S.verified[12] }
        ]
      },
      {
        story: 'GET /users/search builds a SQL string with an f-string, letting an attacker dump all users with \' OR \'1\'=\'1. Reproduce the breach in Postman, then switch to a parameterized query.',
        steps: [
          { lbl: 'Postman (left): Click Send with the preloaded SQLi payload (\' OR \'1\'=\'1) to see all 4 user rows leak.', done: S.sqli.reproSeen || S.verified[13] },
          { lbl: 'VS Code (right): Refactor src/user_search.py to use a parameterized query instead of f-string interpolation.', done: evalSqli(S.drafts.sqliCode).ok },
          { lbl: `Postman (left): Re-test both the attack payload (0 rows) and ${V.user.email} (1 row) to verify.`, done: S.verified[13] }
        ]
      },
      {
        story: 'When a mobile client retries POST /payments after a timeout, OrderFlow charges the customer twice. Reproduce the double-charge in Postman, then enforce Idempotency-Key caching.',
        steps: [
          { lbl: 'Postman (left): Click Send Payment twice with the same Idempotency-Key to reproduce the duplicate charge (and try Simulate Burst 429).', done: S.pay.reproDup || S.verified[14] },
          { lbl: 'VS Code (right): Update src/payments.py to check PROCESSED_KEYS before creating a new charge, and cache the receipt.', done: evalIdempotency(S.drafts.payCode).ok },
          { lbl: 'Postman (left): Send twice with the same key to verify idempotent replay (0 duplicate charges).', done: S.verified[14] }
        ]
      },
      {
        story: 'GET /reports/latest-orders takes 3,840 ms because Python runs 101 queries in an N+1 loop. A starter CTE template is loaded in Supabase Studio to replace it with 1 fast set-based query.',
        steps: [
          { lbl: 'Datadog (left): Click the WARN 3,840 ms N+1 trace row to inspect the latency alert.', done: S.seenLogs.perf || S.verified[15] },
          { lbl: 'Supabase (right): Complete the preloaded CTE query (or subquery / DISTINCT ON) to return 1 latest order per user, then press ▶ Run.', done: S.verified[15] },
          { lbl: 'Open TeamChat to answer 2 defense questions and close #116.', done: S.verified[15] && defenseDone(15) }
        ]
      },
      {
        story: `Customer order history queries (WHERE user_id = ${V.user.id}) take 412 ms across 120,000 rows. Profile the query plan with EXPLAIN ANALYZE in Supabase Studio, add a B-tree index on orders(user_id), and re-verify it drops to 0.42 ms.`,
        steps: [
          { lbl: 'Supabase: Run the preloaded EXPLAIN ANALYZE query to observe the 412 ms Seq Scan.', done: S.dbIndex.ranSeqScan || S.verified[16] },
          { lbl: 'Supabase: Run CREATE INDEX idx_orders_user_id ON orders (user_id);', done: S.dbIndex.hasIndex || S.verified[16] },
          { lbl: 'Supabase: Re-run EXPLAIN ANALYZE to confirm Index Scan (0.42 ms), then defend & close #117.', done: S.verified[16] }
        ]
      },
      {
        story: 'Final capstone across 3 files in VS Code: enforce JWT expiry (exp <= now -> 401) in src/auth.py, implement cursor pagination (id > cursor) in src/orders_repo.py, add tests in tests/test_orders_api.py, and run pytest -v.',
        steps: [
          { lbl: 'VS Code (src/auth.py): Enforce exp <= now -> return 401 in verify_jwt_claims.', done: evalMultiFileFeature(S.drafts.mfAuth, S.drafts.mfRepo, S.drafts.mfTests).authOk },
          { lbl: 'VS Code (src/orders_repo.py): Filter rows with id > cursor before [:limit] in list_orders_page.', done: evalMultiFileFeature(S.drafts.mfAuth, S.drafts.mfRepo, S.drafts.mfTests).repoOk },
          { lbl: 'VS Code (tests/test_orders_api.py): Add expired-JWT & cursor tests, then run pytest -v in Terminal.', done: S.verified[17] }
        ]
      },
      {
        story: 'Our Node.js checkout worker returns totalCents: undefined and crashes on upstream timeouts. Fix the missing await and add try/catch in node/checkout_service.js, then run node --test.',
        steps: [
          { lbl: 'VS Code (node/checkout_service.js): Add await before fetchOrderAsync(orderId) and wrap in try/catch returning { ok: false, status: 502 }.', done: S.nodeTask.passed || S.verified[18] },
          { lbl: 'VS Code Terminal: Run node --test (and optionally npm ci) to verify both async tests pass.', done: S.verified[18] },
          { lbl: 'Defend & close #119 in TeamChat.', done: S.closed[18] }
        ]
      },
      {
        story: `Customer ${V.user.name} upgraded to Pro in Postgres, yet GET /users/${V.user.id}/plan keeps returning stale "free" from Redis! Reproduce in Postman, add a TTL + redis.delete() in src/plan_cache.py, and re-verify.`,
        steps: [
          { lbl: 'Postman (left): Click GET Plan -> POST Upgrade -> GET Plan to reproduce stale X-Cache: HIT.', done: S.redis.reproStale || S.verified[19] },
          { lbl: 'VS Code (right, src/plan_cache.py): Add TTL (setex / ex=300) and redis.delete(f"plan:{user_id}") on upgrade.', done: evalRedisCache(S.drafts.redisCache).ok },
          { lbl: 'Postman (left): Upgrade + GET Plan to confirm fresh "pro" with TTL 300s, then defend & close #120.', done: S.verified[19] }
        ]
      },
      {
        story: 'Invoice PDF downloads fail with AWS S3 403 AccessDenied. Reproduce in Postman, fix the explicit Deny and least-privilege s3:GetObject rule in infra/s3_policy.json, and re-verify 200 OK.',
        steps: [
          { lbl: 'Postman (left): Click Send on GET /invoices/inv-402.pdf to inspect the 403 AccessDenied error.', done: S.iam.reproDenied || S.verified[20] },
          { lbl: 'VS Code (right, infra/s3_policy.json): Remove the explicit Deny and allow exact s3:GetObject on arn:aws:s3:::orderflow-invoices/receipts/* (no wildcards *).', done: evalCloudIam(S.drafts.cloudIam).ok },
          { lbl: 'Postman (left): Re-send to confirm 200 OK Presigned PDF Ready, then defend & close #121.', done: S.verified[20] }
        ]
      },
      {
        story: 'React CartPanel is hammering /api/orders in an infinite useEffect loop AND mutating state with items.push() so the UI never updates. Fix both in web/CartPanel.js and run React tests.',
        steps: [
          { lbl: 'VS Code (web/CartPanel.js): Add `[]` dependency array to `useEffect(..., [])` to stop the infinite loop.', done: /useEffect\s*\([\s\S]*,\s*\[\s*\]\s*\)/.test(S.drafts.reactCode || '') },
          { lbl: 'VS Code (web/CartPanel.js): Replace `items.push(...)` with immutable `setItems(prev => [...prev, newItem])`.', done: S.reactTask.passed || S.verified[21] },
          { lbl: 'Click ▶ Run React Tests, then defend & close #122 in TeamChat.', done: S.verified[21] }
        ]
      },
      {
        story: 'Unauthenticated POST /api/orders requests bypass auth AND req.body is undefined because Express middleware is mounted after the route (and requireAuth forgets `return`). Fix node/api_router.js and run tests.',
        steps: [
          { lbl: 'VS Code (node/api_router.js): Add `return` before `res.status(401).json(...)` in `requireAuth`.', done: /\breturn\s+res\.status\s*\(\s*401\s*\)/.test(S.drafts.expressCode || '') },
          { lbl: 'VS Code (node/api_router.js): Move `app.use(jsonParser)` and `app.use(requireAuth)` ABOVE `app.post("/api/orders", ...)`.', done: S.mwTask.passed || S.verified[22] },
          { lbl: 'Click ▶ Run Middleware Tests, then defend & close #123 in TeamChat.', done: S.verified[22] }
        ]
      },
      {
        story: 'Deploying migrations/004_add_phone.sql crashed staging because adding NOT NULL with no DEFAULT fails on existing rows! Make the SQL migration backward-compatible and test it on a populated DB.',
        steps: [
          { lbl: 'VS Code (migrations/004_add_phone.sql): Click ▶ Test Migration to observe the real NOT NULL error on populated rows.', done: S.migTask.log.length > 1 || S.verified[23] },
          { lbl: 'VS Code: Add `DEFAULT \'\'` (or make `phone TEXT` nullable) without dropping data.', done: evalDbMigration(S.drafts.migrationSql).ok },
          { lbl: 'Click ▶ Test Migration to verify all 4 rows survive cleanly, then defend & close #124.', done: S.verified[23] }
        ]
      },
      {
        story: 'Billing totals crashed on missing optional discounts AND counted refunded orders as revenue because netPaidCents(order: any) bypassed TypeScript! Fix ts/order_total.ts with strict OrderInput types, optional chaining (?. / ?? 0), and union narrowing.',
        steps: [
          { lbl: 'VS Code (ts/order_total.ts): Replace `order: any` with `order: OrderInput` (zero `any`).', done: !/:\s*any\b/.test(S.drafts.tsCode || '') && /OrderInput/.test(S.drafts.tsCode || '') },
          { lbl: 'VS Code: Narrow `order.status !== "paid"` -> `0` and safely read `order.discount?.percent ?? 0`.', done: S.tsTask.passed || S.verified[24] },
          { lbl: 'Click ▶ Run TypeScript Tests, then defend & close #125 in TeamChat.', done: S.verified[24] }
        ]
      }
    ];
    return p[mIdx] || p[0];
  }

  function getNextAction() {
    const m = S.mission, mis = MISSIONS[m];
    if (S.incident) {
      return { cls: 'incident', tag: `INCIDENT · ${mis.code}`, text: S.incident, cta: 'Rollback in TeamChat →', onCta: () => openApp('chat') };
    }
    if (S.closed[m]) {
      const hasNext = m < MISSIONS.length - 1;
      return {
        cls: 'done', tag: `DONE · ${mis.code}`,
        text: hasNext ? `${mis.code} closed! Ready for ${MISSIONS[m + 1].code} (${MISSIONS[m + 1].title}).` : 'All tickets closed! Open Shift Debrief to view your Readiness Report.',
        cta: hasNext ? `Start ${MISSIONS[m + 1].code} →` : 'Open Shift Debrief →',
        onCta: () => {
          if (hasNext) { switchMission(m + 1, false); showTicketIntroCard(m + 1); }
          else { renderDebrief(); $('debriefModal').classList.add('open'); }
        }
      };
    }
    if (S.verified[m] && defenseDone(m)) {
      return {
        cls: 'done', tag: `CLOSE · ${mis.code}`,
        text: WM.wins.chat.hidden ? 'Fix & defense passed! Open TeamChat to add an optional handoff note and close the ticket.' : `Click Close Ticket ${mis.code} in TeamChat to finish this stage.`,
        cta: WM.wins.chat.hidden ? 'Open TeamChat →' : '',
        onCta: () => openApp('chat')
      };
    }
    if (S.verified[m]) {
      return {
        cls: '', tag: `DEFEND · ${mis.code}`,
        text: WM.wins.chat.hidden ? 'Fix verified! Open TeamChat to answer 2 quick interview defense questions.' : 'Answer the 2 quick PR / Interview Defense questions in TeamChat.',
        cta: WM.wins.chat.hidden ? 'Open TeamChat →' : '',
        onCta: () => openApp('chat')
      };
    }
    // Blind Exam Mode OR Shift #2+ Recall Mode: realistic ambiguous coworker symptom without file/bug spoilers!
    if (S.blindMode || SHIFT_SEED > 0) {
      const blindPrompts = [
        'Clone the OrderFlow repo, enter the folder, create your personal feature branch, and verify status.',
        'Set up local .env from .env.example, write a working Python API Dockerfile, build local/orderflow-api, and commit/push only Dockerfile.',
        'Create a new order via POST /orders from scratch and verify the row landed in public.orders.',
        'orderflow-api is crashing on startup. Investigate why, fix configuration, and bring the container healthy.',
        'Local POST /orders checkout is failing validation. Inspect server logs, fix the request, and verify 200 OK.',
        'Support says a paid customer is locked out. Verify their exact account in SQL and safely unlock only their row.',
        'An AI agent opened PR #184 claiming tests pass, but carts are leaking across users. Audit, strengthen tests, fix, merge, and deploy.',
        'Staging checkout is failing. Triage network -> auth -> payload before changing anything.',
        'Security reports a customer can read another user\'s order. Reproduce, enforce ownership, and verify both users.',
        'Multiple production alerts just fired. Prioritize the customer-blocking outage and safely recover main.',
        'Checkout works in Postman but fails in Chrome. Reproduce in Browser DevTools and fix the root causes.',
        'Pre-push audit flagged security/dependency risks in the repo. Investigate in Terminal and clean up before pushing.',
        'GitHub Actions CI is red on a clean Linux runner. Read the failing job logs and fix the pipeline.',
        'User email lookup is vulnerable to SQL injection. Reproduce the breach, patch it safely, and re-verify.',
        'Retries on POST /payments are double-charging customers. Reproduce, make it idempotent, and verify replay.',
        'GET /reports/latest-orders takes 3.8s. Inspect the slow trace and replace the N+1 pattern with 1 fast query.',
        'Order history lookups take 412 ms on 120k rows. Profile the SQL query plan, index it, and verify Index Scan.',
        'Ship the 3-file auth + pagination capstone (JWT expiry, cursor paging, regression tests) and pass pytest -v.',
        'Our Node.js checkout worker returns undefined totals and crashes on upstream rejections. Diagnose and pass node --test.',
        'Upgraded customers still see Free plan responses from the API. Reproduce stale caching, fix TTL + invalidation, and verify.',
        'S3 invoice PDF downloads return 403 AccessDenied. Fix the IAM policy with least privilege and verify 200 OK.',
        'React CartPanel hammers /api/orders endlessly and ignores Add Item clicks. Fix web/CartPanel.js and pass React tests.',
        'POST /api/orders leaks past auth and crashes on req.body. Fix Express middleware order & return in node/api_router.js.',
        'Schema migration 004_add_phone.sql crashes on existing production users. Make it backward-compatible and verify on a populated DB.',
        'Billing totals crash when optional discounts are missing and count refunded orders. Fix strict TypeScript types and narrowing in ts/order_total.ts.'
      ];
      return {
        cls: '', tag: `${S.blindMode ? '⚡ BLIND EXAM' : 'RECALL'} · ${mis.code}`,
        text: blindPrompts[m] || `${mis.title} — ${mis.desc}`,
        cta: 'Playbook',
        onCta: () => showConceptPopup(m)
      };
    }
    // Granular 1-action-at-a-time What & Why across ALL 14 tickets (#101-#114)!
    const targetApp = nextTargetAppKey();
    const appMeta = targetApp ? APPS.find(a => a.key === targetApp) : null;
    const stepObj = (tag, text, ctaOverride, onCtaOverride) => ({
      cls: '',
      tag,
      text,
      cta: ctaOverride !== undefined ? ctaOverride : (appMeta ? `Open ${appMeta.label} →` : 'Playbook'),
      onCta: onCtaOverride || (() => { if (appMeta) openApp(appMeta.key); else showConceptPopup(m); })
    });

    if (m === 0) {
      if (WM.wins.vscode.hidden) return stepObj('STEP 1/4 · #101', 'Open VS Code to download ("clone") the OrderFlow repository to your workstation.', 'Open VS Code →', () => openMissionWorkspace(0));
      if (!S.repo.cloned) return stepObj('STEP 1/4 · CLONE', 'In the bottom terminal, run `git clone https://git.local/team/orderflow.git` (or press `Tab ↹` + `Enter`) to download the team codebase.');
      if (!S.repo.inDir) return stepObj('STEP 2/4 · ENTER FOLDER', 'You downloaded `orderflow/` — now run `cd orderflow` to step inside it so Git knows which project you are working in.');
      if (S.repo.branch === 'main') return stepObj('STEP 3/4 · SAFE BRANCH', `Never edit shared main directly — run \`git switch -c ${V.branch}\` to create your own isolated working branch.`);
      return stepObj('STEP 4/4 · CHECK STATUS', `Run \`git status\` to confirm you are on branch \`${S.repo.branch}\` with a clean working tree.`);
    }
    if (m === 1) {
      const brName = S.repo.branch !== 'main' ? S.repo.branch : V.branch;
      if (!S.build.envCopied) return stepObj('STEP 1/6 · CREATE .ENV', 'In VS Code Terminal, run `cp .env.example .env` to create your local environment file (never committed to Git).');
      if (!evalDockerfile(S.drafts.dockerfile).ok) return stepObj('STEP 2/6 · WRITE DOCKERFILE', 'In `Dockerfile` above, add `COPY requirements.txt .`, `RUN pip install -r requirements.txt`, `COPY . .`, and `CMD` (mirror the Worked Example right above the editor).');
      if (!S.build.imageBuilt) return stepObj('STEP 3/6 · BUILD IMAGE', 'Dockerfile looks valid! Run `docker build -t local/orderflow-api .` in the terminal to package the Python API into an image.');
      if (!S.build.staged) return stepObj('STEP 4/6 · STAGE FILE', 'Image built! Stage ONLY Dockerfile with `git add Dockerfile` (avoid `git add .` so your local `.env` stays untracked).');
      if (!S.build.committed) return stepObj('STEP 5/6 · COMMIT', 'Record a snapshot on your branch with `git commit -m "Add API Dockerfile"`.');
      return stepObj('STEP 6/6 · PUSH BRANCH', `Upload your commit to the shared remote with \`git push -u origin ${brName}\`.`);
    }
    if (m === 2) {
      if (!S.author.postOk) {
        if (!evalBlankJsonOrder(S.drafts.freshApiBody).ok) return stepObj('STEP 1/3 · WRITE JSON BODY', `Postman (left): Write a nested JSON payload from scratch with order_id ("${V.api.freshOrderId}") and customer { id: ${V.user.id}, email: "${V.user.email}" } (mirror the Worked Example above).`);
        return stepObj('STEP 2/3 · SEND POST', 'Valid JSON! Click Send (or Ctrl+Enter) in Postman to create your new order in public.orders.');
      }
      return stepObj('STEP 3/3 · VERIFY WITH SQL', `Order '${S.author.createdOrderId}' saved! In Supabase (right), write SELECT order_id, user_id, status FROM orders WHERE order_id = '${S.author.createdOrderId}'; and click ▶ Run.`);
    }
    if (m === 3) {
      if (!S.seenLogs.docker) return stepObj('STEP 1/4 · READ LOGS', 'Docker Desktop (left): Read the 2 startup errors in Logs, then click Edit Compose → to open docker-compose.yml in VS Code.');
      const dkRes = evalCompose(S.drafts.compose);
      const portBad = dkRes.reasons.some(r => /port/i.test(r));
      const envBad = dkRes.reasons.some(r => new RegExp(V.docker.env, 'i').test(r));
      if (portBad) return stepObj('STEP 2/4 · FIX PORT', `VS Code (docker-compose.yml): Host port ${V.docker.port} is busy — remap the left HOST port while keeping container port :${V.docker.port} on the right.`);
      if (envBad) return stepObj('STEP 3/4 · ADD ENV VAR', `Port mapping looks good! Now add a non-empty ${V.docker.env} under api-service.environment: so the server can start.`);
      return stepObj('STEP 4/4 · REBUILD', 'Both port and env var are ready — click Rebuild & Up (Docker) in VS Code to boot orderflow-api and verify it turns Healthy.');
    }
    if (m === 4) {
      if (!S.seenLogs.datadog) return stepObj('STEP 1/3 · READ TRACEBACK', 'Datadog (left): Click the red 422 ERROR log row and read the Python traceback bottom-up to see the 2 failing JSON fields.');
      let jsonOk = false;
      try { const d = JSON.parse(S.drafts.apiBody); jsonOk = Number.isInteger(d?.customer?.id) && typeof d?.customer?.email === 'string' && !!d.customer.email.trim(); } catch (_) {}
      if (!jsonOk) return stepObj('STEP 2/3 · FIX JSON BODY', 'Postman (right): Edit the preloaded failing checkout JSON in Body to fix both fields flagged in Datadog.');
      return stepObj('STEP 3/3 · SEND REQUEST', 'JSON looks valid! Click Send (or Ctrl+Enter) in Postman to verify 200 OK and write the order to public.orders.');
    }
    if (m === 5) {
      if (!S.sql.foundMaya) return stepObj('STEP 1/2 · PREVIEW WITH SELECT', `Supabase Studio: Finish the preloaded SELECT JOIN with a WHERE filter for ${V.user.email} and click ▶ Run to verify their exact primary key id.`);
      return stepObj('STEP 2/2 · SCOPED UPDATE', `${V.user.name} is verified (id = ${V.user.id}). Now run a primary-key scoped UPDATE users SET locked = false WHERE ... and click ▶ Run so only 1 row changes.`);
    }
    if (m === 6) {
      const pyRes = evalPython(S.drafts.python, S.drafts.testCart);
      const testedOk = S.pr.pytestPassed && S.pr.testedCode === S.drafts.python && S.pr.testedTestCode === S.drafts.testCart;
      const synced = S.pr.pushed === S.drafts.python;
      if (!S.pr.seenDiff) return stepObj('STEP 1/7 · AUDIT DIFF', 'Browser -> GitHub PR #184 (left): Click Files changed to inspect the AI diff and spot the conflict markers & bug.');
      if (!pyRes.has2) return stepObj('STEP 2/7 · STRENGTHEN TEST', 'VS Code (right): Open tests/test_cart.py and add a 2nd independent add_item(...) assertion so tests can catch state leaks.');
      if (!testedOk) return stepObj('STEP 3/7 · FIX & RUN PYTEST', 'VS Code (right): Open src/cart.py, remove conflict markers & mutable items=[], then click Run Pytest (expect 4/4 pass).');
      if (!synced) return stepObj('STEP 4/7 · PUSH EDIT', 'GitHub PR #184 (left) -> Files changed: Click Push local edit so the PR reflects your exact tested revision.');
      if (S.pr.review !== 'approved') return stepObj('STEP 5/7 · APPROVE PR', '4/4 checks match your pushed code! Click Approve in GitHub -> Files changed.');
      if (!S.pr.merged) return stepObj('STEP 6/7 · MERGE PR', 'Switch to GitHub -> Conversation and click Merge pull request (then Confirm merge) to land the fix on main.');
      return stepObj('STEP 7/7 · DEPLOY', 'PR #184 is merged! Back in VS Code (right), click Deploy PR to ship the verified revision.');
    }
    if (m === 7) {
      if (!S.oncall.diagDone.dns) return stepObj('STEP 1/4 · CHECK DNS', 'Terminal (left): Run nslookup staging.orderflow.local first to verify DNS resolves before blaming the app.');
      if (!S.oncall.diagDone.tcp) return stepObj('STEP 2/4 · CHECK TCP PORT', `DNS works! Run Test-NetConnection staging.orderflow.local -Port ${V.docker.freePort} to verify the port (and cat .env.example for the staging token).`);
      const stgAuth = (S.drafts.oncallHeaders.find(h => h.k.trim().toLowerCase() === 'authorization')?.v || '').trim();
      if (stgAuth !== `Bearer ${V.stg.token}`) return stepObj('STEP 3/4 · SET AUTH HEADER', 'Network is up! In Postman (right) -> Headers, set Authorization to Bearer <STAGING_API_TOKEN> from .env.example.');
      return stepObj('STEP 4/4 · FIX ZIP & SEND', 'In Postman (right) -> Body, ensure shipping.zip is a quoted 5-digit string (preserving leading zeros), then click Send for 200 OK.');
    }
    if (m === 8) {
      if (!S.authz.reproSeen) return stepObj('STEP 1/4 · REPRODUCE LEAK', `Postman (left): Click Send as ${V.user.name} to reproduce the 200 OK IDOR leak on ${V.owner.name}'s private order #${V.authz.orderId}.`);
      if (!evalAuthz(S.drafts.authzCode).ok) return stepObj('STEP 2/4 · ADD 403 GUARD', 'VS Code (right, src/orders_get.py): Return 403 Forbidden whenever the order\'s user_id does not match the logged-in user\'s id.');
      if (!S.authz.mayaBlocked) return stepObj('STEP 3/4 · VERIFY BLOCK (403)', `Guard looks ready! In Postman (left), click Send as ${V.user.name} to confirm unauthorized access now returns 403 Forbidden.`);
      return stepObj('STEP 4/4 · VERIFY OWNER (200)', `${V.user.name} is blocked! Switch Caller to ${V.owner.name} and click Send to confirm the real owner still receives 200 OK.`);
    }
    if (m === 9) {
      if (S.triage.pickedAlert !== 'p1') return stepObj('STEP 1/4 · TRIAGE P1', 'TeamChat (left): Prioritize the customer-blocking P1 checkout 500 outage over the cosmetic P3 favicon 404.');
      if (!S.triage.inspectedLog) return stepObj('STEP 2/4 · INSPECT GIT LOG', 'Terminal (right): Run git log --oneline to identify the bad commit deployed right before checkout broke.');
      if (!S.triage.reverted) return stepObj('STEP 3/4 · SAFE REVERT', `Undo commit ${V.git.sha} safely on shared main with git revert ${V.git.sha} (never git reset --hard).`);
      return stepObj('STEP 4/4 · VERIFY PROD', 'Revert committed! Click Verify Prod Checkout (top right of Terminal) to confirm live POST /orders returns 200 OK.');
    }
    if (m === 10) {
      if (!S.browser.webAttempted) return stepObj('STEP 1/4 · REPRODUCE IN BROWSER', 'Browser -> OrderFlow Web + DevTools (left): Click Place Test Order and read the red error in DevTools Console & Network.');
      const cw = evalCorsWeb(S.drafts.corsConfig, S.drafts.webCheckout);
      if (!cw.corsOk) return stepObj('STEP 2/4 · ALLOW ORIGIN (CORS)', 'VS Code (right): Open src/cors_config.py and allow the frontend web origin (http://shop.orderflow.local:3000) so Chrome stops blocking requests.');
      if (!cw.pathOk) return stepObj('STEP 3/4 · FIX URL TYPO', 'CORS is fixed! Now open web/checkout.js in VS Code and fix the mistyped endpoint path returning an HTML 404 page.');
      return stepObj('STEP 4/4 · RE-TEST CHECKOUT', 'Both files are fixed! Click Place Test Order in Browser (left) to verify 200 OK JSON.');
    }
    if (m === 11) {
      if (!S.secrets.checkedGit) return stepObj('STEP 1/5 · CHECK GIT STATUS', 'Terminal (right): Run git status to see the untracked secret file (.env) about to be committed.');
      if (!S.secrets.checkedPip) return stepObj('STEP 2/5 · AUDIT PACKAGES', 'Terminal (right): Run pip check to spot the AI-hallucinated typosquatted package in requirements.txt.');
      const sp = evalSecretsAndPkg(S.drafts.gitignore, S.drafts.requirements);
      if (!sp.envIgnored) return stepObj('STEP 3/5 · IGNORE .ENV', 'VS Code (left): Open .gitignore and add .env so local credentials are never tracked by Git.');
      if (!sp.pkgOk) return stepObj('STEP 4/5 · FIX TYPOSQUAT', 'VS Code (left): Open requirements.txt and fix the misspelled dependency name.');
      return stepObj('STEP 5/5 · VERIFY HYGIENE', 'Both files are clean! Click Verify Pre-Push Hygiene in Terminal (right) to pass the security audit.');
    }
    if (m === 12) {
      const ci = evalCIYaml(S.drafts.ciYaml);
      if (S.browser.ciRuns === 0 && !ci.hasInstallBeforeTest && !ci.hasToken) return stepObj('STEP 1/4 · INSPECT CI RUN', 'Browser -> Actions CI (left): Read the failed step logs (or click ▶ Re-run CI Pipeline) to see what is missing on the clean Linux runner.');
      if (!ci.hasInstallBeforeTest) return stepObj('STEP 2/4 · INSTALL DEPS', 'VS Code (right, .github/workflows/ci.yml): Add a step installing requirements.txt before pytest runs.');
      if (!ci.hasToken) return stepObj('STEP 3/4 · SET TEST ENV', `Deps install cleanly! Now provide a safe dummy ${V.docker.env} under env: for the job or pytest step (never a real prod secret).`);
      return stepObj('STEP 4/4 · RE-RUN CI', 'Workflow looks solid! Click ▶ Re-run GitHub Actions CI to confirm all 4 pipeline steps turn green.');
    }
    if (m === 13) {
      if (!S.sqli.reproSeen) return stepObj('STEP 1/4 · REPRODUCE BREACH', 'Postman (left): Click Send with the preloaded SQLi payload (\' OR \'1\'=\'1) to see all 4 user rows dump.');
      if (!evalSqli(S.drafts.sqliCode).ok) return stepObj('STEP 2/4 · PARAMETERIZE SQL', 'VS Code (right, src/user_search.py): Replace string interpolation with a parameterized cursor.execute(...) query.');
      if (!S.sqli.attackSafe) return stepObj('STEP 3/4 · VERIFY ATTACK BLOCKED', 'Patch ready! In Postman (left), click Send with \' OR \'1\'=\'1 again to confirm 0 rows leak.');
      return stepObj('STEP 4/4 · VERIFY NORMAL USER', `Attack blocked! Click Normal User (${V.user.email}) and Send to confirm normal lookups still return 1 row.`);
    }
    if (m === 14) {
      if (!S.pay.reproDup) return stepObj('STEP 1/4 · REPRODUCE DOUBLE-CHARGE', 'Postman (left): Click Send Payment twice with the same Idempotency-Key to reproduce a duplicate charge (and try Simulate Burst 429).');
      if (!evalIdempotency(S.drafts.payCode).ok) return stepObj('STEP 2/4 · CACHE BY KEY', 'VS Code (right, src/payments.py): Check PROCESSED_KEYS before creating a new charge, and store the first receipt by key.');
      if (S.pay.count < 1) return stepObj('STEP 3/4 · SEND FIRST CHARGE', 'Patch ready! In Postman (left), click Send Payment once to create and cache the initial receipt.');
      return stepObj('STEP 4/4 · VERIFY REPLAY', 'Click Send Payment a 2nd time with the same Idempotency-Key to confirm idempotent replay (0 duplicate charges).');
    }
    if (m === 15) {
      if (!S.seenLogs.perf) return stepObj('STEP 1/2 · INSPECT N+1 TRACE', 'Datadog (left): Click the WARN 3,840 ms N+1 trace row to see why the Python report loop is slow.');
      return stepObj('STEP 2/2 · WRITE 1 SET-BASED QUERY', 'Supabase Studio (right): Complete the preloaded CTE query (or subquery / DISTINCT ON) to return 1 latest order per user, then click ▶ Run.');
    }
    if (m === 16) {
      if (!S.dbIndex.ranSeqScan) return stepObj('STEP 1/3 · PROFILE QUERY PLAN', `Supabase Studio: Click ▶ Run on the preloaded \`EXPLAIN ANALYZE\` query to observe the 412 ms full-table Seq Scan.`);
      if (!S.dbIndex.hasIndex) return stepObj('STEP 2/3 · CREATE B-TREE INDEX', 'Run `CREATE INDEX idx_orders_user_id ON orders (user_id);` in Supabase Studio to index the filtered foreign key.');
      return stepObj('STEP 3/3 · VERIFY INDEX SCAN', `Click Load EXPLAIN ANALYZE and ▶ Run again to confirm Postgres switches to \`Index Scan\` (0.42 ms).`);
    }
    if (m === 17) {
      const mf = evalMultiFileFeature(S.drafts.mfAuth, S.drafts.mfRepo, S.drafts.mfTests);
      if (!mf.authOk) return stepObj('STEP 1/4 · JWT EXPIRY (src/auth.py)', 'VS Code (`src/auth.py`): In `verify_jwt_claims(claims, now)`, return `401` when `exp` is missing or `<= now` (see Worked Example above).');
      if (!mf.repoOk) return stepObj('STEP 2/4 · CURSOR PAGING (src/orders_repo.py)', 'VS Code (`src/orders_repo.py`): In `list_orders_page`, filter `[r for r in rows if r["id"] > cursor][:limit]` so deep pages never drift.');
      if (!mf.testsOk) return stepObj('STEP 3/4 · ADD REGRESSION TESTS', 'VS Code (`tests/test_orders_api.py`): Add assertions testing BOTH expired JWT (`401`) and cursor pagination (`list_orders_page`).');
      return stepObj('STEP 4/4 · RUN PYTEST -V', 'All 3 files look ready! Run `pytest -v` (or click ▶ Run pytest -v) in the bottom VS Code Terminal.');
    }
    if (m === 18) {
      return stepObj('STEP 1/2 · FIX ASYNC & RUN NODE --TEST', 'VS Code (`node/checkout_service.js`): Add `await` before `fetchOrderAsync(orderId)` inside a `try/catch` returning `{ ok: false, status: 502 }`, then run `node --test`.');
    }
    if (m === 19) {
      if (!S.redis.reproStale && !evalRedisCache(S.drafts.redisCache).ok) return stepObj('STEP 1/3 · REPRODUCE STALE CACHE', 'Postman (left): Click `GET Plan` -> `POST Upgrade → Pro` -> `GET Plan` again to reproduce stale `"free"` (`X-Cache: HIT`).');
      if (!evalRedisCache(S.drafts.redisCache).ok) return stepObj('STEP 2/3 · ADD TTL & INVALIDATE', 'VS Code (`src/plan_cache.py`): Use `redis.setex(key, 300, plan)` (or `ex=300`) and call `redis.delete(f"plan:{user_id}")` inside `upgrade_user_plan`.');
      return stepObj('STEP 3/3 · VERIFY FRESH PRO', 'Cache code ready! In Postman (left), click `POST Upgrade → Pro` then `GET Plan` to confirm fresh `"pro"` (TTL 300s).');
    }
    if (m === 20) {
      if (!S.iam.reproDenied && !evalCloudIam(S.drafts.cloudIam).ok) return stepObj('STEP 1/3 · REPRODUCE 403', 'Postman (left): Click `Send` on `GET /invoices/inv-402.pdf` to see the AWS S3 `403 AccessDenied` error.');
      if (!evalCloudIam(S.drafts.cloudIam).ok) return stepObj('STEP 2/3 · FIX LEAST-PRIVILEGE IAM', 'VS Code (`infra/s3_policy.json`): Remove the explicit `Deny` statement and allow exact `"s3:GetObject"` on `"arn:aws:s3:::orderflow-invoices/receipts/*"` (no `*` wildcards).');
      return stepObj('STEP 3/3 · VERIFY 200 OK', 'IAM policy looks clean! Click `Send` in Postman (left) to verify `200 OK · Presigned PDF Ready`.');
    }
    if (m === 21) return stepObj('STEP 1/2 · FIX REACT HOOKS & STATE', 'VS Code (`web/CartPanel.js`): Stop the infinite `useEffect` fetch loop and make `addItem` update state immutably, then click `▶ Run React Tests`.');
    if (m === 22) return stepObj('STEP 1/2 · FIX MIDDLEWARE ORDER & RETURN', 'VS Code (`node/api_router.js`): Short-circuit `requireAuth` on 401 and mount middleware before the route, then click `▶ Run Middleware Tests`.');
    if (m === 23) return stepObj('STEP 1/2 · MAKE MIGRATION SAFE', 'VS Code (`migrations/004_add_phone.sql`): Make adding `phone` backward-compatible for populated rows without dropping data, then click `▶ Test Migration on Populated DB`.');
    return stepObj('STEP 1/2 · ENFORCE STRICT TYPESCRIPT', 'VS Code (`ts/order_total.ts`): Replace `any` with `OrderInput`, narrow the discriminated union to `"paid"`, and handle optional `discount?`, then click `▶ Run TypeScript Tests`.');
  }

  function renderMissionBar() {
    const el = $('missionBar'); if (!el) return;
    // Keep desktop 100% calm while centered Ticket Intro Card is displayed
    if (!$('stackCard').hidden) { el.hidden = true; return; }
    el.hidden = false;
    if (!S.blindMode && SHIFT_SEED === 0 && !S.assisted[S.mission]) {
      S.assisted[S.mission] = true;
      saveStorage();
    }
    const act = getNextAction();
    el.className = 'mission-bar' + (act.cls ? ' ' + act.cls : '');
    const focusedTour = TOURABLE_APPS.has(WM.focused) && !WM.wins[WM.focused]?.hidden ? WM.focused : '';
    const tourChip = focusedTour ? `<button type="button" class="btn sm ghost" id="mbTourBtn" title="3-step interactive UI tour of ${APPS.find(a => a.key === focusedTour)?.label}">? Tour ${esc(APPS.find(a => a.key === focusedTour)?.label || '')}</button>` : '';
    const ctaBtn = act.cta ? `<button type="button" class="btn sm ${act.cls === 'incident' || act.cls === 'done' ? 'primary' : ''}" id="mbCtaBtn">${esc(act.cta)}</button>` : '';
    const narrow = typeof isNarrowViewport === 'function' && isNarrowViewport();
    const displayTxt = narrow ? act.text.replace(/\s*\((?:left|right)\)/gi, '') : act.text;
    const formatBarText = txt => esc(txt).replace(/`([^`]+)`/g, '<code>$1</code>');
    const tagPrefix = act.cls === 'done' ? '✓ ' : act.cls === 'incident' ? '⚠ ' : '👉 ';
    el.innerHTML = `<div class="mb-left"><span class="mb-tag">${tagPrefix}${esc(act.tag)}</span><span class="mb-text">${formatBarText(displayTxt)}</span></div><div class="mb-actions">${tourChip}${ctaBtn}</div>`;
    const cb = el.querySelector('#mbCtaBtn'); if (cb) cb.onclick = act.onCta;
    const tb = el.querySelector('#mbTourBtn'); if (tb) tb.onclick = () => startAppTour(focusedTour, true);
  }

  function getSteps(m) {
    const def = defenseDone(m), cl = S.closed[m];
    if (m === 0) return [
      { lbl: '1. Clone', done: S.repo.cloned && S.repo.inDir },
      { lbl: '2. Branch', done: S.repo.branch !== 'main' },
      { lbl: '3. Status & Defend', done: S.verified[0] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 1) return [
      { lbl: '1. Local .env', done: S.build.envCopied },
      { lbl: '2. Build Image', done: S.build.imageBuilt },
      { lbl: '3. Commit & Push', done: S.verified[1] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 2) return [
      { lbl: '1. Write JSON', done: S.author.postOk },
      { lbl: '2. Verify SQL', done: S.verified[2] },
      { lbl: '3. Defend', done: S.verified[2] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 3) return [
      { lbl: '1. Docker Logs', done: S.seenLogs.docker || S.verified[3] },
      { lbl: '2. Fix & Rebuild', done: S.verified[3] },
      { lbl: '3. Defend', done: S.verified[3] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 4) return [
      { lbl: '1. Datadog Log', done: S.seenLogs.datadog || S.verified[4] },
      { lbl: '2. Postman 200', done: S.verified[4] },
      { lbl: '3. Defend', done: S.verified[4] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 5) return [
      { lbl: '1. SELECT JOIN', done: S.sql.foundMaya },
      { lbl: '2. Scoped UPDATE', done: S.verified[5] },
      { lbl: '3. Defend', done: S.verified[5] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 6) return [
      { lbl: '1. 2nd-call Test', done: evalPython(S.drafts.python, S.drafts.testCart).has2 },
      { lbl: '2. Fix & Pytest', done: S.pr.pytestPassed && S.pr.testedCode === S.drafts.python },
      { lbl: '3. Merge & Deploy', done: S.verified[6] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 7) return [
      { lbl: '1. DNS/TCP', done: S.oncall.diagDone.dns && S.oncall.diagDone.tcp },
      { lbl: '2. Staging 200', done: S.verified[7] },
      { lbl: '3. Defend', done: S.verified[7] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 8) return [
      { lbl: '1. Repro Leak', done: S.authz.reproSeen },
      { lbl: '2. Patch 403', done: evalAuthz(S.drafts.authzCode).ok },
      { lbl: '3. Verify 403/200', done: S.verified[8] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 9) return [
      { lbl: '1. Triage P1', done: S.triage.pickedAlert === 'p1' },
      { lbl: '2. git revert', done: S.triage.reverted },
      { lbl: '3. Verify 200', done: S.verified[9] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 10) return [
      { lbl: '1. DevTools F12', done: S.browser.webAttempted || S.verified[10] },
      { lbl: '2. Fix CORS & Path', done: evalCorsWeb(S.drafts.corsConfig, S.drafts.webCheckout).ok },
      { lbl: '3. Browser 200', done: S.verified[10] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 11) return [
      { lbl: '1. Ignore .env', done: evalSecretsAndPkg(S.drafts.gitignore, S.drafts.requirements).envIgnored },
      { lbl: '2. Fix Package', done: evalSecretsAndPkg(S.drafts.gitignore, S.drafts.requirements).pkgOk },
      { lbl: '3. Verify CLI', done: S.verified[11] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 12) return [
      { lbl: '1. Read CI Logs', done: S.browser.ciRuns > 0 || S.verified[12] },
      { lbl: '2. Fix ci.yml', done: evalCIYaml(S.drafts.ciYaml).ok },
      { lbl: '3. Green CI', done: S.verified[12] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 13) return [
      { lbl: '1. Repro Breach', done: S.sqli.reproSeen || S.verified[13] },
      { lbl: '2. Parameterize', done: evalSqli(S.drafts.sqliCode).ok },
      { lbl: '3. Verify 0/1', done: S.verified[13] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 14) return [
      { lbl: '1. Repro Double', done: S.pay.reproDup || S.verified[14] },
      { lbl: '2. Patch Cache', done: evalIdempotency(S.drafts.payCode).ok },
      { lbl: '3. Verify Replay', done: S.verified[14] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 15) return [
      { lbl: '1. Inspect N+1', done: S.seenLogs.perf || S.verified[15] },
      { lbl: '2. Write CTE/RN', done: S.verified[15] },
      { lbl: '3. Defend', done: S.verified[15] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 16) return [
      { lbl: '1. EXPLAIN Seq', done: S.dbIndex.ranSeqScan || S.verified[16] },
      { lbl: '2. CREATE INDEX', done: S.dbIndex.hasIndex || S.verified[16] },
      { lbl: '3. Index Scan', done: S.verified[16] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 17) {
      const mf = evalMultiFileFeature(S.drafts.mfAuth, S.drafts.mfRepo, S.drafts.mfTests);
      return [
        { lbl: '1. auth.py JWT', done: mf.authOk },
        { lbl: '2. repo Cursor', done: mf.repoOk },
        { lbl: '3. Tests & Pytest', done: S.verified[17] },
        { lbl: '4. Defend & Close', done: cl }
      ];
    }
    if (m === 18) return [
      { lbl: '1. Fix Async/Catch', done: S.nodeTask.passed || S.verified[18] },
      { lbl: '2. node --test', done: S.verified[18] },
      { lbl: '3. Defend', done: S.verified[18] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 19) return [
      { lbl: '1. Repro Stale HIT', done: S.redis.reproStale || S.verified[19] },
      { lbl: '2. TTL & Delete', done: evalRedisCache(S.drafts.redisCache).ok },
      { lbl: '3. Verify Fresh', done: S.verified[19] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 20) return [
      { lbl: '1. Repro 403', done: S.iam.reproDenied || S.verified[20] },
      { lbl: '2. Least-Priv IAM', done: evalCloudIam(S.drafts.cloudIam).ok },
      { lbl: '3. Verify 200', done: S.verified[20] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 21) return [
      { lbl: '1. Fix useEffect & State', done: S.reactTask.passed || S.verified[21] },
      { lbl: '2. React Tests', done: S.verified[21] },
      { lbl: '3. Defend', done: S.verified[21] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 22) return [
      { lbl: '1. Order & Return', done: S.mwTask.passed || S.verified[22] },
      { lbl: '2. MW Tests', done: S.verified[22] },
      { lbl: '3. Defend', done: S.verified[22] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 23) return [
      { lbl: '1. Safe ALTER SQL', done: evalDbMigration(S.drafts.migrationSql).ok },
      { lbl: '2. Run Migration', done: S.verified[23] },
      { lbl: '3. Defend', done: S.verified[23] && def },
      { lbl: '4. Close', done: cl }
    ];
    return [
      { lbl: '1. Strict TS & Narrow', done: S.tsTask.passed || S.verified[24] },
      { lbl: '2. TS Tests', done: S.verified[24] },
      { lbl: '3. Defend', done: S.verified[24] && def },
      { lbl: '4. Close', done: cl }
    ];
  }

  function showConceptPopup(mIdx, initialTab) {
    clearSpotlight();
    endAppTour(false);
    S.assisted[mIdx] = true; saveStorage();
    const m = MISSIONS[mIdx], c = m.concept, pb = getPlaybook(mIdx);
    const primaryTool = m.pair.find(k => TOURABLE_APPS.has(k)) || '';
    $('conceptTitle').textContent = `${m.code} Guide · ${m.title}`;
    let tab = initialTab || 'playbook', sel = 0, warmPicked = -1;
    const finish = (launch, runTour) => {
      S.seenConcepts[mIdx] = true;
      S.coachActive = true;
      saveStorage();
      $('conceptModal').classList.remove('open');
      if (launch) openMissionWorkspace(mIdx);
      if (runTour && primaryTool) setTimeout(() => startAppTour(primaryTool, true), 90);
      renderMissionBar();
    };
    const draw = () => {
      const tabBar = `<div class="subtabs" style="margin-bottom:12px"><button type="button" class="subtab ${tab === 'playbook' ? 'active' : ''}" data-gtab="playbook">1. Action Playbook (How to Solve)</button><button type="button" class="subtab ${tab === 'concepts' ? 'active' : ''}" data-gtab="concepts">2. Syntax &amp; Concepts Refresher</button></div>`;
      let body = tabBar;
      if (tab === 'playbook') {
        body += `<div class="analogy-card" style="margin-top:4px"><b style="color:#93c5fd">What's happening:</b> ${esc(pb.story)}</div>`
          + `<div class="small muted" style="font-weight:700;letter-spacing:.05em;text-transform:uppercase;margin:8px 0 6px">Your 3-Step Workflow</div>`
          + pb.steps.map((st, idx) => `<div class="playbook-step ${st.done ? 'done' : ''}"><span class="playbook-num">${st.done ? '✓' : idx + 1}</span><div>${esc(st.lbl)}</div></div>`).join('')
          + `<div class="row" style="justify-content:space-between;margin-top:14px"><div class="row"><button type="button" class="btn sm" id="guideSyntaxBtn">New to this syntax? →</button>${primaryTool ? `<button type="button" class="btn sm" id="guideTourBtn">? Tour ${esc(APP_TOURS[primaryTool].name)}</button>` : ''}</div><button type="button" class="btn primary" id="conceptGoBtn">${esc(c.cta)}</button></div>`;
      } else {
        const w = c.warmup, ok = warmPicked === w.answer;
        body += `<div class="analogy-card" style="margin-top:4px">${c.analogy}</div>`
          + `<p style="margin:0 0 6px;font-size:13.5px;font-weight:600">${c.lead}</p>`
          + `<div class="anatomy">${c.tokens.map((t, i) => `<button type="button" class="anat-tok ${i === sel ? 'active' : ''}" data-atok="${i}">${esc(t[0])}</button>`).join('')}</div>`
          + `<div class="fb fb-hint" style="margin:6px 0 10px"><b>${esc(c.tokens[sel][0])}:</b> ${esc(c.tokens[sel][1])}</div>`
          + (c.example ? `<details class="quick-drawer" style="margin-bottom:10px;border-radius:6px;border:1px solid #2b3a50" open><summary>Parallel worked example (same pattern, different system)</summary><pre style="margin:6px 0 2px;font:12px/1.45 var(--mono);color:#bae6fd;white-space:pre-wrap">${esc(c.example)}</pre></details>` : '')
          + `<div class="chat-msg" style="margin-bottom:12px"><div style="font-weight:600;font-size:13px;margin-bottom:6px">${esc(w.q)}</div><div class="def-opts">${w.options.map((o, i) => `<button type="button" class="btn sm" data-wopt="${i}" aria-pressed="${warmPicked === i}">${esc(o)}</button>`).join('')}</div>${warmPicked !== -1 ? `<div class="fb ${ok ? 'fb-good' : 'fb-bad'}" style="margin:6px 0 0">${ok ? '✓ ' : '✗ Try the other option — '}${esc(w.explain)}</div>` : '<div class="small muted">Zero-penalty intuition check.</div>'}</div>`
          + `<div class="row" style="justify-content:space-between"><button type="button" class="btn sm" id="guideBackPb">← Back to Playbook</button><button type="button" class="btn ${ok ? 'good' : 'primary'}" id="conceptGoBtn">${esc(c.cta)}</button></div>`;
      }
      $('conceptBody').innerHTML = body;
      $('conceptBody').querySelectorAll('[data-gtab]').forEach(b => { b.onclick = () => { tab = b.dataset.gtab; draw(); }; });
      $('conceptBody').querySelectorAll('[data-atok]').forEach(b => { b.onclick = () => { sel = Number(b.dataset.atok); draw(); }; });
      $('conceptBody').querySelectorAll('[data-wopt]').forEach(b => { b.onclick = () => { warmPicked = Number(b.dataset.wopt); draw(); }; });
      const sb = $('guideSyntaxBtn'); if (sb) sb.onclick = () => { tab = 'concepts'; draw(); };
      const bp = $('guideBackPb'); if (bp) bp.onclick = () => { tab = 'playbook'; draw(); };
      const tb = $('guideTourBtn'); if (tb) tb.onclick = () => finish(true, true);
      const go = $('conceptGoBtn'); if (go) go.onclick = () => finish(true, false);
    };
    draw();
    $('conceptModal').classList.add('open');
  }

  function clearSpotlight() {
    if (!activeTour) document.querySelectorAll('.spotlight-target').forEach(el => el.classList.remove('spotlight-target'));
  }

  function updateCoachmark() {
    clearSpotlight();
  }

  function renderStackNodesHtml(activeIdx, nextBrokenIdx) {
    return `<div class="stack-nodes" aria-label="OrderFlow stack progress">${MISSIONS.map((m, i) => {
      const cls = S.closed[i] ? 'done' : i === nextBrokenIdx ? 'next' : i === activeIdx ? 'now' : '';
      const mark = S.closed[i] ? '✓' : i === nextBrokenIdx ? '!' : i === activeIdx ? '●' : '○';
      return `<div class="st-node ${cls}"><span>${m.code} ${esc(m.short)}</span><span>${mark}</span></div>`;
    }).join('')}</div>`;
  }

  function showTicketIntroCard(mIdx, prevClosedIdx) {
    closeAllApps();
    const m = MISSIONS[mIdx], pb = getPlaybook(mIdx);
    const sc = $('stackCard');
    sc.hidden = false;
    renderMissionBar();
    if (typeof renderNarrowTabs === 'function') renderNarrowTabs();
    const chapterEnds = { 2: 'Chapter 1 · Setup & Build Complete! (Great 30-min milestone)', 6: 'Chapter 2 · Core Debugging Complete! (Great stopping point or keep rolling)', 12: 'Chapter 3 · Production, Security & CI Complete!', 17: 'Chapter 4 · Backend Hiring Bar Complete!', 24: 'Chapter 5 · Modern Full-Stack & Cloud Systems Complete — All 25/25 Tickets Done!' };
    const milestoneHtml = prevClosedIdx !== undefined && chapterEnds[prevClosedIdx]
      ? `<div class="milestone-banner"><b>🏆 ${chapterEnds[prevClosedIdx]}</b><div class="small" style="opacity:.9">You've locked in a full chapter milestone — take a breather or dive into ${m.code} below.</div></div>`
      : '';
    const doneBanner = prevClosedIdx !== undefined
      ? `<div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="badge good">✓ ${MISSIONS[prevClosedIdx].code} Complete</span><span class="small muted">${S.closed.filter(Boolean).length}/${MISSIONS.length} tickets closed</span></div>${milestoneHtml}${renderStackNodesHtml(prevClosedIdx, mIdx)}`
      : `<div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="badge info">${mIdx === 0 ? 'Day 1 at OrderFlow' : `Ticket ${m.code}`}</span><span class="small muted">${esc(V.label)}</span></div>`;
    const recall = typeof pickSpacedRecallCard === 'function' ? pickSpacedRecallCard(mIdx) : null;
    const recallHtml = recall
      ? `<div class="recall-box" id="recallCard"><div class="row" style="justify-content:space-between;margin-bottom:4px"><span class="badge info">🧠 30s Spaced Recall · ${esc(recall.tag)}</span><span class="small muted" id="recallStreakLbl">Streak: ${S.recallStreak}</span></div><div style="font-size:12.5px;margin-bottom:6px;color:#e2e8f0">${esc(recall.q)}</div><div class="row"><input id="recallIn" class="pm-url" style="font-size:12px;padding:4px 8px" autocomplete="off" spellcheck="false" placeholder="Type from memory (optional)..."><button type="button" class="btn sm primary" id="recallChk">Check</button></div><div class="fb" id="recallFb" style="margin:6px 0 0"></div></div>`
      : '';
    sc.innerHTML = `${doneBanner}<div class="row" style="margin-bottom:8px"><span class="avatar" style="background:${m.requester.color}">${m.requester.avatar}</span><div><b style="font-size:16px;color:#fff">${m.code} · ${esc(m.title)}</b><div class="small muted">From ${esc(m.requester.name)} (${esc(m.requester.role)})</div></div></div><div class="analogy-card" style="margin:6px 0 10px">${esc(pb.story)}</div>${recallHtml}<div class="small muted" style="margin-bottom:12px">Click below to open the workspace. New apps start with a quick 3-step UI tour, and the top bar will guide you one step at a time.</div><div class="row" style="justify-content:space-between"><button type="button" class="btn sm ghost" id="scSyntaxBtn">New to this concept? (Syntax Refresher)</button><button type="button" class="btn primary" id="scLaunchBtn">${esc(m.concept.cta)}</button></div>`;
    if (recall) {
      const rIn = sc.querySelector('#recallIn'), rFb = sc.querySelector('#recallFb'), rBtn = sc.querySelector('#recallChk'), rSt = sc.querySelector('#recallStreakLbl');
      const runRecall = () => {
        const val = (rIn.value || '').trim();
        if (!val) return;
        const ok = recall.check(val);
        if (ok) {
          S.recallDone[recall.m] = true; S.recallStreak++;
          if (rSt) rSt.textContent = `Streak: ${S.recallStreak}`;
          playChime('good'); saveStorage();
          rFb.className = 'fb fb-good'; rFb.textContent = `✓ Nailed from memory! (${recall.ans}) — Recall streak: ${S.recallStreak}`;
          rBtn.disabled = true;
        } else {
          playChime('bad');
          rFb.className = 'fb fb-bad'; rFb.textContent = `✗ Close! Answer: ${recall.ans} — type it once to lock it in.`;
        }
      };
      rBtn.onclick = runRecall;
      rIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runRecall(); } });
    }
    sc.querySelector('#scSyntaxBtn').onclick = () => { sc.hidden = true; showConceptPopup(mIdx, 'concepts'); };
    sc.querySelector('#scLaunchBtn').onclick = () => {
      sc.hidden = true;
      S.seenConcepts[mIdx] = true;
      saveStorage();
      openMissionWorkspace(mIdx);
      renderMissionBar();
    };
  }

  function showTransitionCard(closedIdx) {
    const hasNext = closedIdx < MISSIONS.length - 1;
    const closedTotal = S.closed.filter(Boolean).length;
    const allDone = closedTotal === MISSIONS.length;
    syncProgressiveDesktop(true);
    if (hasNext) {
      const nextIdx = closedIdx + 1;
      switchMission(nextIdx, false);
      showTicketIntroCard(nextIdx, closedIdx);
      return;
    }
    closeAllApps();
    const m = MISSIONS[closedIdx];
    const sc = $('stackCard');
    sc.hidden = false;
    renderMissionBar();
    const summaryMsg = allDone ? m.unlockMsg : `Nice work closing ${m.code}! You have ${closedTotal}/${MISSIONS.length} Sprint tickets closed — open Sprint Board for remaining tickets or Shift Debrief for your Readiness Report.`;
    sc.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px"><b style="color:#bbf7d0;font-size:15px">✓ ${m.code} Complete — ${esc(m.title)}</b><button type="button" class="btn sm ghost" id="scClose" style="padding:1px 6px">✕</button></div>${renderStackNodesHtml(closedIdx, -1)}<div class="plain-tip" style="margin:8px 0 12px">${esc(summaryMsg)}</div><div class="row" style="justify-content:flex-end">${!allDone ? '<button type="button" class="btn sm" id="scBoardBtn">Open Sprint Board</button>' : ''}<button type="button" class="btn good" id="scDebriefBtn">Open Shift Debrief &amp; Export →</button></div>`;
    sc.querySelector('#scClose').onclick = () => { sc.hidden = true; renderMissionBar(); };
    const bb = sc.querySelector('#scBoardBtn');
    if (bb) bb.onclick = () => { sc.hidden = true; openApp('board'); renderMissionBar(); };
    const db = sc.querySelector('#scDebriefBtn');
    if (db) db.onclick = () => { sc.hidden = true; renderDebrief(); $('debriefModal').classList.add('open'); renderMissionBar(); };
  }
