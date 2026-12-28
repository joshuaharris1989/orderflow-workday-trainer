  /* =========================================================================
   * 4. WINDOWS DESKTOP WINDOW MANAGER (WM)
   * ========================================================================= */
  const WM = { wins: {}, z: 20, focused: '' };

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
      // Desktop icon
      const ic = document.createElement('button');
      ic.type = 'button'; ic.className = 'desk-icon'; ic.dataset.open = app.key;
      ic.innerHTML = `<span class="app-glyph ${app.cls}">${app.glyph}</span><span>${app.label}</span><span class="desk-dot" data-dot="${app.key}" hidden></span>`;
      ic.onclick = () => openApp(app.key);
      dg.append(ic);

      // Taskbar button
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

      // Window frame
      const win = document.createElement('section');
      win.className = 'win'; win.id = 'win-' + app.key; win.hidden = true;
      win.setAttribute('aria-label', app.title);
      Object.assign(win.style, layouts[app.key]);
      win.innerHTML = `<div class="win-bar"><span class="mini-glyph ${app.cls}">${app.glyph}</span><span class="win-title">${app.title}</span><div class="win-ctrls"><button type="button" data-wact="snapL" title="Snap Left">◧</button><button type="button" data-wact="snapR" title="Snap Right">◨</button><button type="button" data-wact="min" title="Minimize">─</button><button type="button" data-wact="max" title="Maximize">□</button><button type="button" data-wact="close" title="Close">×</button></div></div><div class="win-body" id="body-${app.key}"></div><div class="win-rz win-rz-n" data-rz="n" aria-hidden="true"></div><div class="win-rz win-rz-w" data-rz="w" aria-hidden="true"></div><div class="win-rz win-rz-e" data-rz="e" aria-hidden="true"></div><div class="win-rz win-rz-s" data-rz="s" aria-hidden="true"></div><div class="win-rz win-rz-se" data-rz="se" aria-hidden="true"></div>`;
      host.append(win);
      WM.wins[app.key] = win;

      win.addEventListener('pointerdown', () => focusApp(app.key));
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
        if (a === 'min' || a === 'close') hideApp(app.key);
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

  function focusApp(key) {
    const w = WM.wins[key]; if (!w || w.hidden) return;
    WM.focused = key; w.style.zIndex = ++WM.z; refreshWM();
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

  function openApp(key, snap) {
    const w = WM.wins[key]; if (!w) return;
    const wasHidden = w.hidden;
    manualUnlocked.add(key);
    w.hidden = false;
    if (snap === 'left') { w.classList.remove('maximized', 'snap-right'); w.classList.add('snap-left'); }
    else if (snap === 'right') { w.classList.remove('maximized', 'snap-left'); w.classList.add('snap-right'); }
    $('startMenu').hidden = true; $('startBtn').setAttribute('aria-expanded', 'false');
    $('prefsPopover').hidden = true; $('prefsBtn').setAttribute('aria-expanded', 'false');
    if (key === 'docker' && !S.seenLogs.docker) { S.seenLogs.docker = true; saveStorage(); }
    if (key === 'datadog') {
      if (S.mission === 13 && !S.seenLogs.perf) { S.seenLogs.perf = true; saveStorage(); }
      else if (!S.seenLogs.datadog) { S.seenLogs.datadog = true; saveStorage(); }
    }
    if (key !== 'chat' && !$('stackCard').hidden) $('stackCard').hidden = true;
    if (wasHidden && key !== 'chat') playWindowSfx(snap ? 'snap' : 'open');
    syncProgressiveDesktop(false);
    renderApp(key);
    renderRibbon();
    focusApp(key);
    updateCoachmark();
  }

  function hideApp(key) {
    const w = WM.wins[key]; if (!w) return;
    w.hidden = true;
    if (WM.focused === key) {
      const openKey = APPS.map(a => a.key).find(k => !WM.wins[k].hidden) || '';
      WM.focused = openKey;
    }
    refreshWM();
    updateCoachmark();
  }

  function snapMissionPair() {
    const [leftKey, rightKey] = MISSIONS[S.mission].pair;
    APPS.forEach(a => { if (a.key !== leftKey && a.key !== rightKey) WM.wins[a.key].hidden = true; });
    openApp(leftKey, 'left');
    openApp(rightKey, 'right');
    showToast(`◫ Snapped ${leftKey} + ${rightKey} side-by-side`);
  }

  /* =========================================================================
   * 5. ADHD ONBOARDING: MICRO-STEPS, 10s CONCEPT POPUP, SPOTLIGHT COACHMARK
   * ========================================================================= */
  function getSteps(m) {
    const def = defenseDone(m), cl = S.closed[m];
    if (m === 0) return [
      { lbl: '1. Clone', done: S.repo.cloned && S.repo.inDir },
      { lbl: '2. Branch', done: S.repo.branch !== 'main' },
      { lbl: '3. Status & Defend', done: S.verified[0] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 1) return [
      { lbl: '1. Docker Logs', done: S.seenLogs.docker || !WM.wins.docker.hidden || S.verified[1] },
      { lbl: '2. Fix & Rebuild', done: S.verified[1] },
      { lbl: '3. Defend', done: S.verified[1] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 2) return [
      { lbl: '1. Datadog Log', done: S.seenLogs.datadog || !WM.wins.datadog.hidden || S.verified[2] },
      { lbl: '2. Postman 200', done: S.verified[2] },
      { lbl: '3. Defend', done: S.verified[2] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 3) return [
      { lbl: '1. SELECT JOIN', done: S.sql.foundMaya },
      { lbl: '2. Scoped UPDATE', done: S.verified[3] },
      { lbl: '3. Defend', done: S.verified[3] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 4) return [
      { lbl: '1. 2nd-call Test', done: evalPython(S.drafts.python, S.drafts.testCart).has2 },
      { lbl: '2. Fix & Pytest', done: S.pr.pytestPassed && S.pr.testedCode === S.drafts.python },
      { lbl: '3. Merge & Deploy', done: S.verified[4] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 5) return [
      { lbl: '1. DNS/TCP', done: S.oncall.diagDone.dns && S.oncall.diagDone.tcp },
      { lbl: '2. Staging 200', done: S.verified[5] },
      { lbl: '3. Defend', done: S.verified[5] && def },
      { lbl: '4. Close', done: cl }
    ];
    if (m === 6) return [
      { lbl: '1. Repro Leak', done: S.authz.reproSeen },
      { lbl: '2. Patch 403', done: evalAuthz(S.drafts.authzCode).ok },
      { lbl: '3. Verify 403/200', done: S.verified[6] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 7) return [
      { lbl: '1. Triage P1', done: S.triage.pickedAlert === 'p1' },
      { lbl: '2. git revert', done: S.triage.reverted },
      { lbl: '3. Verify 200', done: S.verified[7] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 8) return [
      { lbl: '1. DevTools F12', done: S.browser.webAttempted || S.verified[8] },
      { lbl: '2. Fix CORS & Path', done: evalCorsWeb(S.drafts.corsConfig, S.drafts.webCheckout).ok },
      { lbl: '3. Browser 200', done: S.verified[8] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 9) return [
      { lbl: '1. Ignore .env', done: evalSecretsAndPkg(S.drafts.gitignore, S.drafts.requirements).envIgnored },
      { lbl: '2. Fix Package', done: evalSecretsAndPkg(S.drafts.gitignore, S.drafts.requirements).pkgOk },
      { lbl: '3. Verify CLI', done: S.verified[9] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 10) return [
      { lbl: '1. Read CI Logs', done: S.browser.ciRuns > 0 || S.verified[10] },
      { lbl: '2. Fix ci.yml', done: evalCIYaml(S.drafts.ciYaml).ok },
      { lbl: '3. Green CI', done: S.verified[10] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 11) return [
      { lbl: '1. Repro Breach', done: S.sqli.reproSeen || S.verified[11] },
      { lbl: '2. Parameterize', done: evalSqli(S.drafts.sqliCode).ok },
      { lbl: '3. Verify 0/1', done: S.verified[11] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    if (m === 12) return [
      { lbl: '1. Repro Double', done: S.pay.reproDup || S.verified[12] },
      { lbl: '2. Patch Cache', done: evalIdempotency(S.drafts.payCode).ok },
      { lbl: '3. Verify Replay', done: S.verified[12] },
      { lbl: '4. Defend & Close', done: cl }
    ];
    return [
      { lbl: '1. Inspect N+1', done: S.seenLogs.perf || !WM.wins.datadog.hidden || S.verified[13] },
      { lbl: '2. Write CTE/RN', done: S.verified[13] },
      { lbl: '3. Defend', done: S.verified[13] && def },
      { lbl: '4. Close', done: cl }
    ];
  }

  function showConceptPopup(mIdx) {
    clearSpotlight();
    const m = MISSIONS[mIdx], c = m.concept;
    $('conceptTitle').textContent = `${m.code} · ${c.title}`;
    let slide = 0, sel = 0, warmPicked = -1;
    const finish = launch => {
      S.seenConcepts[mIdx] = true;
      S.coachActive = true;
      saveStorage();
      $('conceptModal').classList.remove('open');
      if (launch) snapMissionPair();
      updateCoachmark();
    };
    const draw = () => {
      const dots = `<div class="primer-dots" aria-label="Primer step ${slide + 1} of 3"><span class="primer-dot ${slide >= 0 ? 'on' : ''}"></span><span class="primer-dot ${slide >= 1 ? 'on' : ''}"></span><span class="primer-dot ${slide >= 2 ? 'on' : ''}"></span></div>`;
      const labels = ['Step 1 of 3 · Plain-English Idea', 'Step 2 of 3 · Click-to-Translate Code', 'Step 3 of 3 · Zero-Penalty Warmup'];
      let body = `${dots}<div class="small muted" style="margin-bottom:6px;font-weight:700;letter-spacing:.04em">${labels[slide]}</div>`;
      if (slide === 0) {
        body += `<div class="analogy-card">${c.analogy}</div><div class="plain-tip"><b>Your goal on ${m.code}:</b> ${esc(m.desc)}</div><div class="row" style="justify-content:flex-end;margin-top:14px"><button type="button" class="btn primary" id="primerNext">Next: Translate the code →</button></div>`;
      } else if (slide === 1) {
        body += `<p style="margin:0 0 8px;font-size:14px">${c.lead}</p><div class="anatomy">${c.tokens.map((t, i) => `<button type="button" class="anat-tok ${i === sel ? 'active' : ''}" data-atok="${i}">${esc(t[0])}</button>`).join('')}</div><div class="fb fb-hint" style="margin:8px 0 10px"><b>${esc(c.tokens[sel][0])}:</b> ${esc(c.tokens[sel][1])}</div>${c.example ? `<details class="quick-drawer" style="margin-bottom:12px;border-radius:6px;border:1px solid #2b3a50"><summary>Worked example (parallel pattern)</summary><pre style="margin:6px 0 2px;font:12px/1.45 var(--mono);color:#bae6fd;white-space:pre-wrap">${esc(c.example)}</pre></details>` : ''}<div class="row" style="justify-content:space-between"><button type="button" class="btn sm" id="primerBack">← Plain English</button><button type="button" class="btn primary" id="primerNext">Next: Warmup Check →</button></div>`;
      } else {
        const w = c.warmup;
        const ok = warmPicked === w.answer;
        body += `<p style="margin:4px 0 10px;font-weight:600;font-size:14px">${esc(w.q)}</p><div class="def-opts">${w.options.map((o, i) => `<button type="button" class="btn" data-wopt="${i}" aria-pressed="${warmPicked === i}">${esc(o)}</button>`).join('')}</div>${warmPicked !== -1 ? `<div class="fb ${ok ? 'fb-good' : 'fb-bad'}" style="margin:8px 0 12px">${ok ? '✓ ' : '✗ Try the other option — '}${esc(w.explain)}</div>` : '<div class="small muted" style="margin:8px 0 12px">Pick an option to check your intuition (no score penalty).</div>'}<div class="row" style="justify-content:space-between"><button type="button" class="btn sm" id="primerBack">← Code Anatomy</button><button type="button" class="btn ${ok ? 'good' : 'primary'}" id="conceptGoBtn">${esc(c.cta)}</button></div>`;
      }
      $('conceptBody').innerHTML = body;
      $('conceptBody').querySelectorAll('[data-atok]').forEach(b => { b.onclick = () => { sel = Number(b.dataset.atok); draw(); }; });
      $('conceptBody').querySelectorAll('[data-wopt]').forEach(b => { b.onclick = () => { warmPicked = Number(b.dataset.wopt); draw(); }; });
      const sk = $('primerSkip'); if (sk) sk.onclick = () => finish(false);
      const bk = $('primerBack'); if (bk) bk.onclick = () => { slide = Math.max(0, slide - 1); draw(); };
      const nx = $('primerNext'); if (nx) nx.onclick = () => { slide = Math.min(2, slide + 1); draw(); };
      const go = $('conceptGoBtn'); if (go) go.onclick = () => finish(true);
    };
    draw();
    $('conceptModal').classList.add('open');
  }

  function clearSpotlight() {
    document.querySelectorAll('.spotlight-target').forEach(el => el.classList.remove('spotlight-target'));
    $('coachmark').hidden = true;
  }

  function getCoachStep() {
    if (!S.coachActive || $('conceptModal').classList.contains('open') || !$('stackCard').hidden) return null;
    const m = S.mission;
    if (S.closed[m]) return null;
    if (S.verified[m] && defenseDone(m)) {
      return WM.wins.chat.hidden
        ? { sel: '[data-tb="chat"]', title: 'Ready to close!', msg: `Open TeamChat to close ${MISSIONS[m].code}.` }
        : { sel: '#closeTicketBtn', title: 'Close Ticket', msg: `Optional handoff note, then click Close Ticket ${MISSIONS[m].code}!` };
    }
    if (S.verified[m]) {
      return WM.wins.chat.hidden
        ? { sel: '[data-tb="chat"]', title: 'Interview Defense Ready', msg: 'Open TeamChat to answer the 2 quick defense questions.' }
        : null;
    }
    if (m === 0) {
      if (WM.wins.vscode.hidden) return { sel: '[data-tb="vscode"]', title: 'Step 1 of 4 · Open VS Code', msg: 'Click VS Code on the taskbar (or desktop) to open your editor & terminal.' };
      return null;
    }
    if (m === 1) {
      if (WM.wins.docker.hidden) return { sel: '[data-tb="docker"]', title: 'Step 1 · Open Docker Desktop', msg: 'Open Docker Desktop to read why orderflow-api exited.' };
      if (WM.wins.vscode.hidden) return { sel: '[data-tb="vscode"]', title: 'Step 2 · Open VS Code', msg: 'Open VS Code to edit docker-compose.yml (or click ◫ Snap Pair).' };
      return null;
    }
    if (m === 2) {
      if (WM.wins.datadog.hidden) return { sel: '[data-tb="datadog"]', title: 'Step 1 · Open Datadog', msg: 'Open Datadog to read the 422 validation errors first.' };
      if (WM.wins.postman.hidden) return { sel: '[data-tb="postman"]', title: 'Step 2 · Open Postman', msg: 'Open Postman to repair customer.id and customer.email.' };
      return null;
    }
    if (m === 3) {
      if (WM.wins.supabase.hidden) return { sel: '[data-tb="supabase"]', title: 'Step 1 · Open Supabase Studio', msg: 'Open Supabase Studio to inspect users/subscriptions and run SQL.' };
      return null;
    }
    if (m === 4) {
      if (WM.wins.github.hidden) return { sel: '[data-tb="github"]', title: 'Step 1 · Open GitHub PR #184', msg: 'Open GitHub to audit the AI diff under Files changed.' };
      if (WM.wins.vscode.hidden) return { sel: '[data-tb="vscode"]', title: 'Step 2 · Open VS Code', msg: 'Open VS Code to strengthen tests/test_cart.py and fix src/cart.py.' };
      return null;
    }
    if (m === 6) {
      if (WM.wins.postman.hidden) return { sel: '[data-tb="postman"]', title: 'Step 1 · Reproduce in Postman', msg: `Open Postman to test GET /orders/${V.authz.orderId} as ${V.user.name} (user ${V.user.id}).` };
      if (WM.wins.vscode.hidden) return { sel: '[data-tb="vscode"]', title: 'Step 2 · Open VS Code', msg: 'Open VS Code to add the 403 ownership check in src/orders_get.py.' };
      return null;
    }
    if (m === 7) {
      if (S.triage.pickedAlert !== 'p1') return { sel: '[data-tb="chat"]', title: 'Step 1 · Triage Alerts', msg: 'Pick the P1 outage in TeamChat first.' };
      if (WM.wins.terminal.hidden) return { sel: '[data-tb="terminal"]', title: 'Step 2 · Open Terminal', msg: `Open Windows Terminal to inspect git log and run git revert ${V.git.sha}.` };
      return null;
    }
    return null;
  }

  function updateCoachmark() {
    clearSpotlight();
    const step = getCoachStep();
    if (!step) return;
    const target = document.querySelector(step.sel);
    if (!target || target.offsetParent === null) return;
    target.classList.add('spotlight-target');
    const cm = $('coachmark');
    cm.hidden = false;
    cm.innerHTML = `<div class="cm-head"><span>${esc(step.title)}</span><button type="button" class="btn sm ghost" id="cmHideBtn" style="padding:1px 6px">✕</button></div><div>${esc(step.msg)}</div>`;
    $('cmHideBtn').onclick = () => { S.coachActive = false; clearSpotlight(); };

    const r = target.getBoundingClientRect(), cw = Math.min(340, innerWidth - 24), ch = cm.offsetHeight || 96;
    let left = Math.max(12, Math.min(innerWidth - cw - 12, r.left));
    let top = r.top > ch + 20 ? r.top - ch - 12 : Math.min(innerHeight - ch - 58, r.bottom + 12);
    if (step.sel === '#closeTicketBtn') {
      const chatWin = WM.wins.chat;
      const anchorR = chatWin && !chatWin.hidden ? chatWin.getBoundingClientRect() : r;
      left = Math.min(innerWidth - cw - 12, anchorR.right + 12);
      top = Math.max(44, Math.min(innerHeight - ch - 58, r.top - 10));
    }
    cm.style.left = left + 'px';
    cm.style.top = Math.max(44, top) + 'px';
  }

  function renderStackNodesHtml(activeIdx, nextBrokenIdx) {
    return `<div class="stack-nodes" aria-label="OrderFlow stack progress">${MISSIONS.map((m, i) => {
      const cls = S.closed[i] ? 'done' : i === nextBrokenIdx ? 'next' : i === activeIdx ? 'now' : '';
      const mark = S.closed[i] ? '✓' : i === nextBrokenIdx ? '!' : i === activeIdx ? '●' : '○';
      return `<div class="st-node ${cls}"><span>${m.code} ${esc(m.short)}</span><span>${mark}</span></div>`;
    }).join('')}</div>`;
  }

  function showWelcomeStackCard() {
    clearSpotlight();
    const sc = $('stackCard');
    sc.hidden = false;
    sc.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:5px"><div class="row"><span class="avatar" style="background:#2563eb">S</span><div><b>Sam · Day 1 at OrderFlow</b><div class="small muted">Senior Dev · New to Git? Start with the 30s Primer</div></div></div><button type="button" class="btn sm ghost" id="scDismiss" style="padding:1px 6px">✕</button></div><p style="margin:6px 0 8px;font-size:13px;color:#dbeafe">Welcome to the team. Your first ticket (<code>#101</code>) is open in TeamChat on the left — run a quick 3-step concept walkthrough or jump straight into VS Code.</p><div class="viz-flow" style="margin-bottom:10px"><span class="viz-node">Team Repo</span><span class="viz-arrow">──clone──▶</span><span class="viz-node act">VS Code</span><span class="viz-arrow">──branch──▶</span><span class="viz-node ok">Ready ✓</span></div><div class="row" style="justify-content:space-between"><button type="button" class="btn sm ghost" id="scStartVsc">Skip to VS Code</button><button type="button" class="btn primary sm" id="scPrimerBtn">Start 3-Step Primer →</button></div>`;
    sc.querySelector('#scDismiss').onclick = () => { sc.hidden = true; S.seenConcepts[0] = true; saveStorage(); updateCoachmark(); };
    sc.querySelector('#scPrimerBtn').onclick = () => { sc.hidden = true; showConceptPopup(0); };
    sc.querySelector('#scStartVsc').onclick = () => {
      sc.hidden = true;
      S.seenConcepts[0] = true;
      S.coachActive = true;
      saveStorage();
      openApp('chat', 'left');
      openApp('vscode', 'right');
      setTimeout(() => { const el = $('vscTermIn'); if (el) el.focus(); }, 30);
    };
  }

  function showMissionBriefingCard(mIdx) {
    clearSpotlight();
    const m = MISSIONS[mIdx]; if (!m) return;
    const sc = $('stackCard');
    sc.hidden = false;
    playChime('ping');
    sc.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px"><div class="row"><span class="avatar" style="background:${m.requester.color}">${m.requester.avatar}</span><div><b>${esc(m.requester.name)} · ${m.code} ${esc(m.title)}</b><div class="small muted">${esc(m.requester.role)} · Stage Briefing</div></div></div><button type="button" class="btn sm ghost" id="scBriefX" style="padding:1px 6px">✕</button></div><div class="plain-tip" style="margin:4px 0 7px">${m.concept.analogy}</div><div style="font-size:12.5px;color:#dbeafe;margin-bottom:7px"><b>Objective:</b> ${esc(m.desc)}</div>${m.concept.example ? `<details class="quick-drawer" style="margin-bottom:9px;border-radius:6px;border:1px solid #2b3a50"><summary>Worked example (parallel pattern)</summary><pre style="margin:5px 0 2px;font:11.5px/1.4 var(--mono);color:#bae6fd;white-space:pre-wrap">${esc(m.concept.example)}</pre></details>` : ''}<div class="row" style="justify-content:space-between"><button type="button" class="btn sm" id="scFullPrimer">3-Step Primer</button><button type="button" class="btn primary sm" id="scGotIt">Begin ${m.code} →</button></div>`;
    const dismiss = () => { sc.hidden = true; S.seenConcepts[mIdx] = true; saveStorage(); updateCoachmark(); };
    sc.querySelector('#scBriefX').onclick = dismiss;
    sc.querySelector('#scGotIt').onclick = dismiss;
    sc.querySelector('#scFullPrimer').onclick = () => { sc.hidden = true; S.seenConcepts[mIdx] = true; saveStorage(); showConceptPopup(mIdx); };
  }

  function showTransitionCard(closedIdx) {
    clearSpotlight();
    const m = MISSIONS[closedIdx], hasNext = closedIdx < MISSIONS.length - 1;
    const closedTotal = S.closed.filter(Boolean).length;
    const allDone = closedTotal === MISSIONS.length;
    const nextIdx = hasNext ? closedIdx + 1 : -1;
    const nextM = hasNext ? MISSIONS[nextIdx] : null;
    const nextAppKey = nextM ? (nextM.pair.find(k => k !== 'chat') || 'chat') : '';
    const nextApp = APPS.find(a => a.key === nextAppKey);
    const summaryMsg = hasNext ? m.unlockMsg : allDone ? m.unlockMsg : `Nice work closing ${m.code}! You have ${closedTotal}/${MISSIONS.length} Sprint tickets closed — open Sprint Board for remaining tickets or Shift Debrief for your Readiness Report.`;
    syncProgressiveDesktop(true);
    const sc = $('stackCard');
    sc.hidden = false;
    sc.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:4px"><b style="color:#bbf7d0">✓ ${m.code} Complete — ${esc(m.title)}</b><button type="button" class="btn sm ghost" id="scClose" style="padding:1px 6px">✕</button></div>${renderStackNodesHtml(closedIdx, nextIdx)}<div class="plain-tip" style="margin:6px 0 10px">${esc(summaryMsg)}</div><div class="row" style="justify-content:flex-end">${hasNext ? `<button type="button" class="btn sm" id="scPeekPrimer">3-Step Primer</button><button type="button" class="btn primary sm" id="scNextBtn">Start ${nextM.code} · ${esc(nextApp ? nextApp.label : nextM.short)} →</button>` : `${!allDone ? '<button type="button" class="btn sm" id="scBoardBtn">Open Sprint Board</button>' : ''}<button type="button" class="btn good sm" id="scDebriefBtn">Open Shift Debrief &amp; Export →</button>`}</div>`;
    sc.querySelector('#scClose').onclick = () => { sc.hidden = true; updateCoachmark(); };
    const pp = sc.querySelector('#scPeekPrimer');
    if (pp) pp.onclick = () => { sc.hidden = true; switchMission(nextIdx, false); snapMissionPair(); showConceptPopup(nextIdx); };
    const nb = sc.querySelector('#scNextBtn');
    if (nb) nb.onclick = () => {
      sc.hidden = true;
      switchMission(nextIdx, false);
      snapMissionPair();
      if (!S.seenConcepts[nextIdx] && !S.closed[nextIdx]) showMissionBriefingCard(nextIdx);
    };
    const bb = sc.querySelector('#scBoardBtn');
    if (bb) bb.onclick = () => { sc.hidden = true; openApp('board'); };
    const db = sc.querySelector('#scDebriefBtn');
    if (db) db.onclick = () => { sc.hidden = true; renderDebrief(); $('debriefModal').classList.add('open'); };
  }

