  /* =========================================================================
   * 6. RENDERING: RIBBON, START MENU, AND AUTHENTIC WINDOWS APPS
   * ========================================================================= */
  function renderRibbon() {
    const m = MISSIONS[S.mission];
    const closedCount = S.closed.filter(Boolean).length;
    $('ribbonTicket').textContent = `${m.code} ${m.short}`;
    $('uptimeVal').textContent = S.uptime + '%';
    $('trustVal').textContent = S.trust + '%';
    const hs = $('healthStat');
    if (hs) hs.hidden = S.uptime === 100 && S.trust === 100;
    $('shiftCount').textContent = SHIFT_SEED > 0 ? `#${SHIFT_SEED + 1} · ${closedCount}/${MISSIONS.length}` : `${closedCount}/${MISSIONS.length}`;
    const fill = $('shiftBarFill');
    fill.style.width = Math.round((closedCount / MISSIONS.length) * 100) + '%';
    fill.parentElement.setAttribute('aria-valuenow', String(closedCount));

    const steps = getSteps(S.mission);
    let hitNow = false;
    $('stepPills').innerHTML = steps.map(s => {
      const now = !s.done && !hitNow; if (now) hitNow = true;
      return `<span class="step-pill ${s.done ? 'done' : now ? 'now' : ''}">${s.done ? '✓' : now ? '●' : '○'} ${esc(s.lbl)}</span>`;
    }).join('');

    $('soundBtn').textContent = soundOn ? '🔊' : '🔇';
    $('soundBtn').setAttribute('aria-pressed', String(soundOn));

    // Sync progressive desktop unlocks, live notification dots & Mission Action Bar
    syncProgressiveDesktop(false);
    renderMissionBar();
  }

  const vizState = { p0: 0, p1: 'copy', p2: 'json', p3: 'busy', p4: 'str', p5: 'join', p6: 'bug', p8: 'maya', p9: 'revert', p10: 'cors', p11: 'env', p12: 'install', p13: 'sqli', p14: 'dup', p15: 'n1', mode: {} };

  function buildVizStrip(mIdx) {
    const box = document.createElement('div');
    box.className = 'viz-strip';
    const titles = {
      0: 'Git Clone & Feature Branches',
      1: 'Dockerfile & Git Commit Loop',
      2: 'Blank-Slate JSON & SQL SELECT',
      3: 'Docker Port Mapping (HOST:CONTAINER)',
      4: 'JSON Types (String vs Number)',
      5: 'SQL SELECT vs UPDATE Blast Radius',
      6: 'Python Mutable Default Leak',
      7: '3-Layer Outage Triage',
      8: '401 Authentication vs 403 Ownership',
      9: 'Safe git revert vs git reset --hard',
      10: 'Browser CORS vs HTML 404 Trap',
      11: '.gitignore & Dependency Hygiene',
      12: 'Why Clean CI Runners Fail',
      13: 'SQL String Interpolation vs Parameters',
      14: 'Idempotency Keys & Safe Replay',
      15: 'N+1 Loop vs Single Set-Based Query'
    };
    const render = () => {
      const mode = vizState.mode[mIdx] || 'closed'; // 'closed' | 'syntax' | 'viz'
      const ex = MISSIONS[mIdx]?.concept?.example || '';
      const hdr = `<div class="viz-head" style="${mode === 'closed' ? 'margin-bottom:0' : ''}"><span>Helper · ${titles[mIdx] || 'Concept'}</span><div class="row" style="gap:4px">${ex ? `<button type="button" class="btn sm ${mode === 'syntax' ? 'primary' : 'ghost'}" data-vmode="syntax" style="padding:1px 7px">📖 Syntax Pattern ${mode === 'syntax' ? '▴' : '▾'}</button>` : ''}<button type="button" class="btn sm ${mode === 'viz' ? 'primary' : 'ghost'}" data-vmode="viz" style="padding:1px 7px">💡 Visual Hint ${mode === 'viz' ? '▴' : '▾'}</button></div></div>`;
      if (mode === 'closed') {
        box.innerHTML = hdr;
        box.querySelectorAll('[data-vmode]').forEach(b => { b.onclick = () => { vizState.mode[mIdx] = b.dataset.vmode; render(); }; });
        return;
      }
      if (mode === 'syntax') {
        box.innerHTML = `${hdr}<div class="small muted" style="margin-bottom:4px">Parallel pattern (different table/service — translate this structure to your current ticket):</div><pre style="margin:0;padding:8px 10px;border-radius:6px;background:#08101c;border:1px solid #263d5c;font:12px/1.45 var(--mono);color:#bae6fd;white-space:pre-wrap;overflow:auto;max-height:165px">${esc(ex)}</pre>`;
        box.querySelectorAll('[data-vmode]').forEach(b => { b.onclick = () => { vizState.mode[mIdx] = (vizState.mode[mIdx] === b.dataset.vmode ? 'closed' : b.dataset.vmode); render(); }; });
        return;
      }
      let flow = '', cap = '';
      if (mIdx === 0) {
        const r = S.repo;
        const caps = [
          'Team Repo (Cloud): Master copy everyone shares — never edit live main directly.',
          'Your PC (git clone): Downloads all project files into C:\\work\\orderflow.',
          'Feature Branch (git switch -c): Your safe personal workspace isolated from main.'
        ];
        flow = `<button type="button" class="viz-node ${vizState.p0 === 0 ? 'act' : 'ok'}" data-vp="0">☁ Team Repo</button><span class="viz-arrow">──clone──▶</span><button type="button" class="viz-node ${r.cloned ? 'ok' : vizState.p0 === 1 ? 'act' : ''}" data-vp="1">💻 Your PC ${r.cloned ? '✓' : ''}</button><span class="viz-arrow">──branch──▶</span><button type="button" class="viz-node ${r.branch !== 'main' ? 'ok' : vizState.p0 === 2 ? 'act' : ''}" data-vp="2">⎇ ${esc(r.branch !== 'main' ? r.branch + ' ✓' : V.branch)}</button>`;
        cap = caps[vizState.p0];
      } else if (mIdx === 1) {
        const v = vizState.p1;
        flow = `<button type="button" class="viz-node ${v === 'copy' ? 'act' : ''}" data-vp="copy">1. FROM/COPY/RUN</button><span class="viz-arrow">→</span><button type="button" class="viz-node ${v === 'build' ? 'act' : ''}" data-vp="build">2. docker build</button><span class="viz-arrow">→</span><button type="button" class="viz-node ${v === 'git' ? 'ok' : ''}" data-vp="git">3. git add/commit/push</button>`;
        cap = v === 'copy' ? 'Copy requirements.txt & RUN pip install BEFORE COPY . . so Docker caches installed packages.' : v === 'build' ? 'docker build -t local/orderflow-api . reads Dockerfile and builds a runnable container image.' : 'Stage only intended files (git add Dockerfile — never .env!), commit with -m "...", and push your branch.';
      } else if (mIdx === 2) {
        const isJson = vizState.p2 === 'json';
        flow = `<button type="button" class="viz-node ${isJson ? 'act' : ''}" data-vp="json">1. Write JSON POST</button><span class="viz-arrow">──▶</span><button type="button" class="viz-node ${!isJson ? 'ok' : ''}" data-vp="sql">2. SELECT ... WHERE</button>`;
        cap = isJson ? 'JSON uses double quotes around keys/strings, bare digits for integers, and no trailing commas.' : 'SQL strings use single quotes: SELECT order_id, user_id, status FROM orders WHERE order_id = \'...\';';
      } else if (mIdx === 3) {
        const fixed = vizState.p3 === 'open';
        flow = `<button type="button" class="viz-node ${!fixed ? 'bad' : ''}" data-vp="busy">${V.docker.port}:${V.docker.port} ❌</button><button type="button" class="viz-node ${fixed ? 'ok' : ''}" data-vp="open">${V.docker.freePort}:${V.docker.port} ✓</button><span class="viz-arrow">|</span><span class="viz-node ${fixed ? 'ok' : 'bad'}">Laptop :${fixed ? V.docker.freePort : V.docker.port}</span><span class="viz-arrow">──▶</span><span class="viz-node ok">Container :${V.docker.port}</span>`;
        cap = fixed ? `✓ Left (${V.docker.freePort}) is free on your laptop and forwards to Right (${V.docker.port}) where the app listens inside Docker.` : `✗ Laptop port ${V.docker.port} is already busy! Keep :${V.docker.port} on the right and switch the left side to ${V.docker.freePort}.`;
      } else if (mIdx === 4) {
        const ok = vizState.p4 === 'num';
        flow = `<button type="button" class="viz-node ${!ok ? 'bad' : ''}" data-vp="str">"id": "${V.api.custId}" (Text)</button><button type="button" class="viz-node ${ok ? 'ok' : ''}" data-vp="num">"id": ${V.api.custId} (Number)</button><span class="viz-arrow">──▶</span><span class="viz-node ${ok ? 'ok' : 'bad'}">${ok ? 'API 200 OK ✓' : 'API 422 Error ✗'}</span>`;
        cap = ok ? `✓ No quotes = real integer number. Also add "email": "..." inside the "customer": { } braces!` : `✗ Quotes turn "${V.api.custId}" into text (string). Remove quotes around ${V.api.custId} and add "email" inside "customer".`;
      } else if (mIdx === 5) {
        const v = vizState.p5;
        flow = `<button type="button" class="viz-node ${v === 'join' ? 'act' : ''}" data-vp="join">SELECT JOIN (Read)</button><button type="button" class="viz-node ${v === 'wipe' ? 'bad' : ''}" data-vp="wipe">UPDATE (No WHERE ❌)</button><button type="button" class="viz-node ${v === 'safe' ? 'ok' : ''}" data-vp="safe">UPDATE WHERE id=${V.user.id} ✓</button>`;
        cap = v === 'join' ? `Read-only: links users (id=${V.user.id}) + subscriptions (user_id=${V.user.id}) to confirm ${V.user.name} before editing.` : v === 'wipe' ? '✗ DANGER: Without WHERE, UPDATE modifies ALL customers at once!' : `✓ Safety fence: WHERE id = ${V.user.id} unlocks ONLY ${V.user.name} (1 row) while other accounts stay untouched.`;
      } else if (mIdx === 6) {
        const fixed = vizState.p6 === 'fix';
        flow = `<button type="button" class="viz-node ${!fixed ? 'bad' : ''}" data-vp="bug">items=[] (Bug)</button><button type="button" class="viz-node ${fixed ? 'ok' : ''}" data-vp="fix">items=None (Fix)</button><span class="viz-arrow">→</span><span class="viz-node ok">Call 1: ["sku-1"]</span><span class="viz-node ${fixed ? 'ok' : 'bad'}">Call 2: ${fixed ? '["sku-2"] ✓' : '["sku-1","sku-2"] ✗'}</span>`;
        cap = fixed ? '✓ items=None allocates a brand-new list on every call. Add a 2nd-call test in tests/test_cart.py to prove it!' : '✗ Call 1 passes the AI\'s weak test, but Call 2 leaks shopper #1\'s item into shopper #2\'s cart!';
      } else if (mIdx === 7) {
        const d = S.oncall.diagDone;
        flow = `<span class="viz-node ${d.dns ? 'ok' : ''}">1. DNS nslookup ${d.dns ? '✓' : ''}</span><span class="viz-arrow">→</span><span class="viz-node ${d.tcp ? 'ok' : ''}">2. TCP :${V.docker.freePort} ${d.tcp ? '✓' : ''}</span><span class="viz-arrow">→</span><span class="viz-node ${S.verified[7] ? 'ok' : 'warn'}">3. HTTP 401/422 ${S.verified[7] ? '✓' : ''}</span>`;
        cap = 'Rule out layers bottom-up: DNS → TCP port → Datadog logs & Postman headers/body.';
      } else if (mIdx === 8) {
        const v = vizState.p8;
        flow = `<button type="button" class="viz-node ${v === 'none' ? 'warn' : ''}" data-vp="none">No Token → 401</button><button type="button" class="viz-node ${v === 'maya' ? 'bad' : ''}" data-vp="maya">${V.user.name}(${V.user.id}) → #${V.authz.orderId} → 403 🛡</button><button type="button" class="viz-node ${v === 'leo' ? 'ok' : ''}" data-vp="leo">${V.owner.name}(${V.owner.id}) → #${V.authz.orderId} → 200 ✓</button>`;
        cap = v === 'none' ? '401 Unauthorized: No valid login token ("Who are you?").' : v === 'maya' ? `403 Forbidden: ${V.user.name} is authenticated, but order #${V.authz.orderId} belongs to user_id ${V.owner.id} — block with 403.` : `200 OK: ${V.owner.name} (${V.owner.id}) owns order #${V.authz.orderId} (user_id ${V.owner.id}), so access is allowed.`;
      } else if (mIdx === 9) {
        const safe = vizState.p9 === 'revert';
        flow = `<button type="button" class="viz-node ${safe ? 'ok' : ''}" data-vp="revert">git revert ${V.git.sha} ✓</button><button type="button" class="viz-node ${!safe ? 'bad' : ''}" data-vp="reset">git reset --hard ❌</button><span class="viz-arrow">→</span><span class="viz-node ${safe ? 'ok' : 'bad'}">${safe ? `[81d] → [${V.git.sha.slice(0, 3)}] → [${V.git.rev.slice(0, 3)} Undo ✓]` : '[81d] (erased shared history!)'}</span>`;
        cap = safe ? '✓ Safe on shared main: adds an auditable undo commit without breaking teammates.' : '✗ Dangerous on shared main: rewrites history and forces teammates into broken merges.';
      } else if (mIdx === 10) {
        const isCors = vizState.p10 === 'cors';
        flow = `<button type="button" class="viz-node ${isCors ? 'bad' : ''}" data-vp="cors">CORS Origin Mismatch</button><button type="button" class="viz-node ${!isCors ? 'warn' : ''}" data-vp="html">404 HTML ("&lt;") Trap</button><span class="viz-arrow">→</span><span class="viz-node ok">Allow :3000 + /orders ✓</span>`;
        cap = isCors ? 'Browser checks ALLOWED_ORIGINS (Postman ignores CORS!). Add "http://shop.orderflow.local:3000" to src/cors_config.py.' : 'res.json() fails with Unexpected token "<" when a typo (/ordres) returns an HTML 404 page instead of JSON!';
      } else if (mIdx === 11) {
        const isEnv = vizState.p11 === 'env';
        flow = `<button type="button" class="viz-node ${isEnv ? 'bad' : ''}" data-vp="env">.env in .gitignore</button><button type="button" class="viz-node ${!isEnv ? 'warn' : ''}" data-vp="pkg">reqeusts ❌ → requests ✓</button>`;
        cap = isEnv ? 'Add .env to .gitignore so secrets stay off Git. If a key is ever pushed, rotate/revoke it immediately!' : 'AI hallucinated a typosquatted package ("reqeusts"). Fix it to "requests" in requirements.txt!';
      } else if (mIdx === 12) {
        const isInst = vizState.p12 === 'install', ciOk = evalCIYaml(S.drafts.ciYaml).ok;
        flow = `<button type="button" class="viz-node ${ciOk ? 'ok' : isInst ? 'bad' : ''}" data-vp="install">1. pip install -r requirements.txt</button><button type="button" class="viz-node ${ciOk ? 'ok' : !isInst ? 'warn' : ''}" data-vp="env">2. env: ${V.docker.env}</button><span class="viz-arrow">→</span><span class="viz-node ok">CI Green ✓</span>`;
        cap = isInst ? 'GitHub Actions starts on a clean Ubuntu runner: install requirements.txt before running pytest.' : `Tests require ${V.docker.env} in env: (use a safe dummy token such as ci-test-token, never a production secret).`;
      } else if (mIdx === 13) {
        const safe = vizState.p13 === 'param';
        flow = `<button type="button" class="viz-node ${!safe ? 'bad' : ''}" data-vp="sqli">f"... '{email}'" ❌</button><button type="button" class="viz-node ${safe ? 'ok' : ''}" data-vp="param">execute("... %s", (email,)) ✓</button><span class="viz-arrow">→</span><span class="viz-node ${safe ? 'ok' : 'bad'}">${safe ? '0 rows leaked ✓' : '4 rows dumped ❌'}</span>`;
        cap = safe ? 'Parameterized placeholders (%s or ?) bind untrusted input as literal text so \' OR \'1\'=\'1 cannot execute as SQL.' : 'Direct string formatting lets quotes break out of the string literal and dump every row in users.';
      } else if (mIdx === 14) {
        const safe = vizState.p14 === 'replay';
        flow = `<button type="button" class="viz-node ${!safe ? 'bad' : ''}" data-vp="dup">Retry without key check ❌</button><button type="button" class="viz-node ${safe ? 'ok' : ''}" data-vp="replay">PROCESSED_KEYS[key] ✓</button><span class="viz-arrow">→</span><span class="viz-node ${safe ? 'ok' : 'bad'}">${safe ? '1 charge · Replay 200 ✓' : '2 duplicate charges ❌'}</span>`;
        cap = safe ? 'Checking PROCESSED_KEYS replays the stored receipt on retries (0 duplicate charges). On HTTP 429, honor Retry-After.' : 'Without caching by Idempotency-Key, every network retry bills the customer again.';
      } else {
        const fast = vizState.p15 === 'cte';
        flow = `<button type="button" class="viz-node ${!fast ? 'bad' : ''}" data-vp="n1">N+1 Loop (101 queries · 3,840 ms)</button><button type="button" class="viz-node ${fast ? 'ok' : ''}" data-vp="cte">WITH + ROW_NUMBER (1 query · 14 ms) ✓</button>`;
        cap = fast ? 'A single CTE with ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY order_id DESC) and WHERE rn = 1 fetches each user\'s latest order in 14 ms.' : 'Running 1 SELECT for users followed by N separate SELECT queries inside a loop adds seconds of network round-trip latency.';
      }
      box.innerHTML = `${hdr}<div class="viz-flow">${flow}</div><div class="viz-cap">${cap}</div>`;
      box.querySelectorAll('[data-vmode]').forEach(b => { b.onclick = () => { vizState.mode[mIdx] = (vizState.mode[mIdx] === b.dataset.vmode ? 'closed' : b.dataset.vmode); render(); }; });
      box.querySelectorAll('[data-vp]').forEach(b => {
        b.onclick = () => {
          const val = b.dataset.vp;
          if (mIdx === 0) vizState.p0 = Number(val);
          else vizState['p' + mIdx] = val;
          render();
        };
      });
    };
    render();
    return box;
  }

  function renderStartMenu() {
    const sm = $('startMenu');
    const chapters = [
      { title: 'Chapter 1 · Setup & Build From Scratch', range: [0, 3] },
      { title: 'Chapter 2 · Core Debugging (Docker, API, SQL, AI PR)', range: [3, 7] },
      { title: 'Chapter 3 · On-Call, Security, Browser & CI/CD', range: [7, 13] },
      { title: 'Chapter 4 · Hiring Bar (SQLi, Idempotency, CTE/N+1)', range: [13, 16] }
    ];
    sm.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px"><b>OrderFlow Curriculum (${S.closed.filter(Boolean).length}/${MISSIONS.length} closed)</b><span class="small muted">4 Chapters</span></div>`
      + chapters.map(ch => `<div class="small muted" style="font-weight:700;letter-spacing:.03em;margin:6px 0 4px">${ch.title}</div><div class="start-grid" style="margin:0 0 8px">${MISSIONS.slice(ch.range[0], ch.range[1]).map(m => `<button type="button" class="start-ticket ${m.id === S.mission ? 'active' : ''} ${S.closed[m.id] ? 'closed' : ''}" data-sm="${m.id}"><span>${m.code} · ${esc(m.short)}</span><span>${S.closed[m.id] ? '✓' : ''}</span></button>`).join('')}</div>`).join('')
      + `<div class="small muted" style="margin:6px 0">All ${APPS.length} Workstation Apps</div><div class="row">${APPS.map(a => `<button type="button" class="btn sm" data-slaunch="${a.key}">${a.glyph} ${a.label}</button>`).join('')}</div>`;
    sm.querySelectorAll('[data-sm]').forEach(b => { b.onclick = () => { const i = Number(b.dataset.sm); sm.hidden = true; $('startBtn').setAttribute('aria-expanded', 'false'); switchMission(i, false); if (!S.closed[i]) showTicketIntroCard(i); else openMissionWorkspace(i); }; });
    sm.querySelectorAll('[data-slaunch]').forEach(b => { b.onclick = () => { sm.hidden = true; $('startBtn').setAttribute('aria-expanded', 'false'); openApp(b.dataset.slaunch); }; });
  }

  function renderApp(key) {
    if (key === 'chat') renderTeamChat();
    else if (key === 'board') renderSprintBoard();
    else if (key === 'vscode') renderVSCode();
    else if (key === 'docker') renderDocker();
    else if (key === 'postman') renderPostman();
    else if (key === 'datadog') renderDatadog();
    else if (key === 'supabase') renderSupabase();
    else if (key === 'github') renderGitHub();
    else if (key === 'terminal') renderTerminalApp();
  }

  // --- DAILY TEAM SYSTEM: LINEAR / JIRA-STYLE SPRINT BOARD (KANBAN) ---
  function renderSprintBoard() {
    const host = $('body-board');
    const doneCount = S.closed.filter(Boolean).length;
    const prio = i => (i === 9 || i === 13) ? 'P1' : (i === 3 || i === 4 || i === 8 || i === 11 || i === 12 || i === 14 || i === 15) ? 'High' : 'Med';
    const week = i => i < 3 ? 'Ch 1 · Build' : i < 7 ? 'Ch 2 · Debug' : i < 13 ? 'Ch 3 · Prod' : 'Ch 4 · Hiring';
    const todo = MISSIONS.filter((_, i) => !S.closed[i] && i !== S.mission);
    const inProg = [MISSIONS[S.mission]].filter(m => !S.closed[m.id]);
    const done = MISSIONS.filter((_, i) => S.closed[i]);
    const selM = MISSIONS[S.boardSel] || MISSIONS[S.mission];

    const cardHtml = m => {
      const i = m.id, isDone = S.closed[i], isAct = i === S.mission;
      const ft = Object.values(S.defenseFirstTry[i] || {}).filter(Boolean).length === 2;
      const pr = prio(i);
      return `<button type="button" class="kb-card ${isDone ? 'done' : isAct ? 'active' : ''}" data-kbsel="${i}"><div class="row" style="justify-content:space-between"><span class="small" style="font-weight:700;color:#93c5fd">${m.code}</span><div class="row" style="gap:4px"><span class="badge ${pr === 'P1' ? 'bad' : pr === 'High' ? 'warn' : ''}" style="font-size:10px;padding:1px 5px">${pr}</span><span class="badge" style="font-size:10px;padding:1px 5px">${week(i)}</span></div></div><div style="font-weight:600;font-size:12.5px">${esc(m.title)}</div><div class="small muted">${esc(m.requester.name)}${isDone ? (ft ? ' · ★ Gold' : ' · ✓ Done') : isAct ? ' · Active' : ''}</div></button>`;
    };

    host.innerHTML = `<div class="kb-shell"><div class="kb-hdr"><div class="row"><b>OrderFlow · Engineering Sprint Board</b><span class="badge info">${doneCount}/${MISSIONS.length} Done</span></div><div class="row"><span class="small muted">Ch 1 Build (#101–#103) · Ch 2 Debug (#104–#107) · Ch 3 Prod (#108–#113) · Ch 4 Hiring (#114–#116)</span><button type="button" class="btn sm good" id="kbOncallBtn">⚡ Endless On-Call</button></div></div><div class="kb-cols"><div class="kb-col"><div class="kb-col-hdr"><span>TO DO</span><span>${todo.length}</span></div>${todo.map(cardHtml).join('') || '<div class="small muted" style="padding:6px">Queue clear!</div>'}</div><div class="kb-col"><div class="kb-col-hdr"><span style="color:#60a5fa">IN PROGRESS</span><span>${inProg.length}</span></div>${inProg.map(cardHtml).join('') || '<div class="small muted" style="padding:6px">Pick a ticket from To Do</div>'}</div><div class="kb-col"><div class="kb-col-hdr"><span style="color:#4ade80">DONE ✓</span><span>${done.length}</span></div>${done.map(cardHtml).join('') || '<div class="small muted" style="padding:6px">Close tickets to move them here</div>'}</div></div><div class="kb-detail"><div style="min-width:0;flex:1"><div class="row" style="margin-bottom:3px"><b style="color:#93c5fd">${selM.code} · ${esc(selM.title)}</b><span class="badge">${week(selM.id)}</span><span class="small muted">Assigned: You · Reporter: ${esc(selM.requester.name)}</span></div><div class="small" style="color:#cbd5e1">${esc(selM.desc)}</div></div><button type="button" class="btn primary sm" id="kbLaunchBtn">Work on ${selM.code} →</button></div></div>`;

    host.querySelectorAll('[data-kbsel]').forEach(b => { b.onclick = () => { S.boardSel = Number(b.dataset.kbsel); renderSprintBoard(); }; });
    host.querySelector('#kbLaunchBtn').onclick = () => { switchMission(selM.id, false); if (!S.closed[selM.id]) showTicketIntroCard(selM.id); else openMissionWorkspace(selM.id); };
    host.querySelector('#kbOncallBtn').onclick = () => { drMode = 'oncall'; renderDrills(); $('drillsModal').classList.add('open'); };
  }

  function renderOpenApps() {
    APPS.forEach(a => { if (!WM.wins[a.key].hidden) renderApp(a.key); });
  }

  // --- APP 1: TEAMCHAT (#incidents, Clarify, Hints, Defense, Closeout) ---
  function renderTeamChat() {
    const host = $('body-chat');
    const m = MISSIONS[S.mission];
    const ready = S.verified[S.mission] && defenseDone(S.mission);
    const closed = S.closed[S.mission];
    const hCount = S.hintsShown[S.mission];

    let html = `<div class="chat-ch-hdr"><span># incidents-training</span><span class="small muted">OrderFlow · LOCAL SIM</span></div><div class="chat-wrap">`;
    if (S.incident) {
      html += `<div class="fb fb-bad" role="alert"><b>✗ PRODUCTION INCIDENT:</b> ${esc(S.incident)}<div class="row" style="margin-top:6px"><button type="button" class="btn primary sm" id="chatRollbackBtn">Rollback &amp; Retry</button></div></div>`;
    }
    html += `<div class="chat-msg"><div class="chat-hdr"><span class="avatar" style="background:${m.requester.color}">${m.requester.avatar}</span><div><b>${esc(m.requester.name)}</b> <span class="small muted">· ${esc(m.requester.role)}</span></div><span class="badge ${closed || ready ? 'good' : ''}" style="margin-left:auto">${closed ? 'Closed ✓' : ready ? 'Ready' : m.code}</span></div><div style="font-weight:700;margin-bottom:4px">${esc(m.title)}</div><p style="margin:0;color:#cbd5e1;font-size:13.5px">${esc(m.desc)}</p>`;

    // Quick app launch pills: only primary blue when that app is closed (never duplicate CTA when already open!)
    html += `<div class="row" style="margin-top:9px">${m.pair.filter(k => k !== 'chat').map(k => { const a = APPS.find(x => x.key === k); const isOpen = WM.wins[k] && !WM.wins[k].hidden; return `<button type="button" class="btn ${isOpen ? 'ghost' : 'primary'} sm" data-copen="${k}">${isOpen ? `✓ ${a.label} open` : `Open ${a.label} →`}</button>`; }).join('')}<button type="button" class="btn sm" id="chatHintBtn">${hCount >= m.hints.length ? 'All hints shown' : `Hint (${hCount}/${m.hints.length})`}</button></div>`;
    if (m.concept.glossary && m.concept.glossary.length) {
      html += `<details class="quick-drawer" style="margin-top:8px;border-radius:6px;border:1px solid #2b3a50"><summary>? Plain-English terms for ${m.code}</summary><div style="margin-top:6px;display:grid;gap:4px;font-size:12px;color:#cbd5e1">${m.concept.glossary.map(([t, d]) => `<div><b style="color:#93c5fd">${esc(t)}:</b> ${esc(d)}</div>`).join('')}</div></details>`;
    }
    if (hCount > 0) {
      html += `<div class="fb fb-hint" style="margin-top:8px">${m.hints.slice(0, hCount).map((h, i) => `<div><b>Hint ${i + 1}:</b> ${esc(h.text)}</div>`).join('')}</div>`;
    }
    html += `</div>`;

    // Clarify with requester (#104, #106)
    const cl = CLARIFY[S.mission];
    if (cl) {
      const p = S.clarifyChoice[S.mission];
      html += `<div class="chat-msg"><div class="small" style="color:#93c5fd;font-weight:700;margin-bottom:5px">${esc(cl.prompt)}</div><div class="def-opts">${cl.options.map((o, i) => `<button type="button" class="btn sm" data-clopt="${i}" aria-pressed="${p === i}">${esc(o.label)}</button>`).join('')}</div>${p !== undefined ? `<div class="fb ${cl.options[p].good ? 'fb-good' : 'fb-bad'}">${esc(cl.options[p].reply)}</div>` : ''}</div>`;
    }

    // P1 vs P3 Alert Triage (#110)
    if (S.mission === 9) {
      const tr = S.triage;
      html += `<div class="chat-msg"><div class="small" style="color:#fda4af;font-weight:700;margin-bottom:6px">INCOMING PRODUCTION ALERTS — PICK PRIORITY FIRST</div><div class="alert-grid"><div class="alert-card ${tr.pickedAlert === 'p3' ? 'picked' : ''}"><b>Alert A · P3</b><p class="small muted" style="margin:4px 0">/favicon.ico 404 on docs</p><button type="button" class="btn sm" data-palert="p3">Handle first</button></div><div class="alert-card p1 ${tr.pickedAlert === 'p1' ? 'picked' : ''}"><b>Alert B · P1 Critical</b><p class="small muted" style="margin:4px 0">Prod POST /orders 500 after ${V.git.sha}</p><button type="button" class="btn primary sm" data-palert="p1">Prioritize P1</button></div></div>${tr.pickedAlert ? `<div class="fb ${tr.pickedAlert === 'p1' ? 'fb-good' : 'fb-bad'}">${tr.pickedAlert === 'p1' ? `✓ Right. Open Terminal to run git log and git revert ${V.git.sha}.` : '✗ Defer cosmetic P3 noise while checkout is down. Prioritize P1.'}</div>` : ''}</div>`;
    }

    // 2-Question Interview Defense (only appears once verified!)
    if (S.verified[S.mission] && !S.incident) {
      const ans = S.defenseAns[S.mission] || {};
      const ft = S.defenseFirstTry[S.mission] || {};
      const allFirstTry = defenseDone(S.mission) && m.defense.every((_, i) => ft[i] === true);
      html += `<div class="chat-msg" id="chatDefense" style="border-color:#3b82f6"><div class="row" style="justify-content:space-between;margin-bottom:6px"><b style="color:#93c5fd">PR / INTERVIEW DEFENSE</b><span class="badge ${defenseDone(S.mission) ? 'good' : 'info'}">${allFirstTry ? '★ First-Try Gold' : defenseDone(S.mission) ? '✓ 2/2 Passed' : '2 Quick Qs'}</span></div>`;
      m.defense.forEach((q, qi) => {
        const order = [0, 1, 2].map((_, k) => (k + S.mission + qi) % 3);
        const picked = ans[qi];
        html += `<div style="margin-bottom:10px"><div style="font-weight:600;font-size:13px">Q${qi + 1}: ${esc(q.q)}</div><div class="def-opts">${order.map(oi => `<button type="button" class="btn sm" data-dq="${qi}" data-do="${oi}" aria-pressed="${picked === oi}">${esc(q.options[oi])}</button>`).join('')}</div>${picked !== undefined ? `<div class="fb ${picked === q.answer ? 'fb-good' : 'fb-bad'}">${picked === q.answer ? '✓ Correct. ' + esc(q.explain) : '✗ Not quite. ' + esc(q.wrong[picked] || q.explain)}</div>` : ''}</div>`;
      });
      html += `</div>`;
    }

    // Progressive Disclosure: Closeout Card ONLY appears once defense passes (or ticket is already closed)!
    if (ready || closed) {
      const rub = rubricOf(S.handoffs[S.mission]);
      html += `<div class="chat-msg" style="border-color:#22c55e"><div class="row" style="justify-content:space-between;margin-bottom:6px"><b style="color:#bbf7d0">HANDOFF &amp; CLOSEOUT</b><span class="small muted">Local only</span></div><textarea id="ticketHandoff" class="handoff" maxlength="1000" placeholder="Optional note: evidence, root cause, scoped fix, verification..."></textarea><div class="rubric" id="chatRubric">${[['evidence', 'Evidence'], ['cause', 'Root cause'], ['change', 'Fix'], ['verify', 'Verified']].map(([k, l]) => `<span class="${rub[k] ? 'met' : ''}">${rub[k] ? '✓' : '○'} ${l}</span>`).join('')}</div><div class="row" style="margin-top:8px"><button type="button" class="btn ${closed ? '' : 'good'}" id="closeTicketBtn" ${closed ? 'disabled' : ''}>${closed ? `Closed ${m.code} ✓` : `Close Ticket ${m.code}`}</button>${!closed ? `<button type="button" class="btn sm" id="skipCloseBtn">Skip closeout →</button>` : (S.mission < MISSIONS.length - 1 ? `<button type="button" class="btn primary sm" id="goNextBtn">Start ${MISSIONS[S.mission + 1].code} →</button>` : '')}</div></div>`;
    }

    html += `</div>`;
    host.innerHTML = html;

    const rb = host.querySelector('#chatRollbackBtn'); if (rb) rb.onclick = rollbackMission;
    host.querySelectorAll('[data-copen]').forEach(b => { b.onclick = () => openApp(b.dataset.copen); });
    host.querySelector('#chatHintBtn').onclick = () => {
      if (S.hintsShown[S.mission] < m.hints.length) {
        const h = m.hints[S.hintsShown[S.mission]];
        S.hintsShown[S.mission]++;
        renderTeamChat();
        if (h.ping) {
          const el = document.querySelector(h.ping);
          if (el) { el.classList.add('spotlight-target'); setTimeout(() => el.classList.remove('spotlight-target'), 3000); }
        }
      }
    };
    host.querySelectorAll('[data-clopt]').forEach(b => { b.onclick = () => { S.clarifyChoice[S.mission] = Number(b.dataset.clopt); renderTeamChat(); }; });
    host.querySelectorAll('[data-palert]').forEach(b => {
      b.onclick = () => {
        S.triage.pickedAlert = b.dataset.palert;
        if (S.triage.pickedAlert === 'p1') showToast('✓ P1 prioritized! Open Terminal next.');
        saveStorage(); renderAll();
      };
    });
    host.querySelectorAll('[data-dq]').forEach(b => {
      b.onclick = () => {
        const qi = Number(b.dataset.dq), opt = Number(b.dataset.do);
        if (S.defenseFirstTry[S.mission][qi] === undefined) {
          S.defenseFirstTry[S.mission][qi] = (opt === m.defense[qi].answer);
        }
        S.defenseAns[S.mission][qi] = opt;
        playChime(opt === m.defense[qi].answer ? 'good' : 'bad');
        saveStorage(); renderAll();
      };
    });
    const ho = host.querySelector('#ticketHandoff');
    if (ho) {
      ho.value = S.handoffs[S.mission];
      ho.oninput = () => {
        S.handoffs[S.mission] = ho.value;
        const r = rubricOf(ho.value);
        const cr = host.querySelector('#chatRubric');
        if (cr) cr.innerHTML = [['evidence', 'Evidence'], ['cause', 'Root cause'], ['change', 'Fix'], ['verify', 'Verified']].map(([k, l]) => `<span class="${r[k] ? 'met' : ''}">${r[k] ? '✓' : '○'} ${l}</span>`).join('');
        saveStorage();
      };
    }
    const cb = host.querySelector('#closeTicketBtn');
    if (cb) cb.onclick = () => {
      if (!ready || closed) return;
      S.closed[S.mission] = true;
      playChime('close');
      saveStorage(); renderAll();
      showToast(`✓ Ticket ${m.code} closed!`);
      showTransitionCard(S.mission);
    };
    const sk = host.querySelector('#skipCloseBtn');
    if (sk) sk.onclick = () => switchMission((S.mission + 1) % MISSIONS.length, false);
    const gn = host.querySelector('#goNextBtn');
    if (gn) gn.onclick = () => { const nxt = S.mission + 1; $('stackCard').hidden = true; switchMission(nxt, false); showTicketIntroCard(nxt); };
  }

  // --- APP 2: AUTHENTIC VS CODE (Explorer, Working Find-in-Files Search, Multi-File Editor, Terminal) ---
  function getLiveRepoMap() {
    const map = {
      ...REPO_FILES,
      'Dockerfile': S.drafts.dockerfile,
      'docker-compose.yml': S.drafts.compose,
      'src/cart.py': S.drafts.python,
      'tests/test_cart.py': S.drafts.testCart,
      'src/orders_get.py': S.drafts.authzCode,
      'src/cors_config.py': S.drafts.corsConfig,
      'web/checkout.js': S.drafts.webCheckout,
      '.gitignore': S.drafts.gitignore,
      'requirements.txt': S.drafts.requirements,
      '.github/workflows/ci.yml': S.drafts.ciYaml,
      'src/user_search.py': S.drafts.sqliCode,
      'src/payments.py': S.drafts.payCode
    };
    if (S.build.envCopied) map['.env'] = S.drafts.localEnv || REPO_FILES['.env.example'];
    return map;
  }

  function renderVSCode() {
    const host = $('body-vscode');
    const m = S.mission;
    const fileSets = {
      0: S.repo.cloned ? ['README.md', '.env.example', 'Dockerfile', 'docker-compose.yml', 'src/routes.py', 'src/schema.py'] : [],
      1: S.build.envCopied ? ['Dockerfile', '.env', '.env.example', 'requirements.txt', 'README.md'] : ['Dockerfile', '.env.example', 'requirements.txt', 'README.md'],
      2: ['src/schema.py', 'src/routes.py', '.env.example'],
      3: ['docker-compose.yml', '.env.example', 'Dockerfile', 'README.md'],
      6: ['src/cart.py', 'tests/test_cart.py', 'src/routes.py'],
      8: ['src/orders_get.py', 'src/auth.py', 'src/orders_repo.py', 'tests/test_authz.py'],
      10: ['src/cors_config.py', 'web/checkout.js', 'src/routes.py'],
      11: ['.gitignore', 'requirements.txt', '.env.example'],
      12: ['.github/workflows/ci.yml', 'requirements.txt', 'tests/test_cart.py'],
      13: ['src/user_search.py', 'src/routes.py'],
      14: ['src/payments.py', 'src/routes.py'],
      15: ['src/order_report.py', 'src/routes.py']
    };
    const files = fileSets[m] || Object.keys(REPO_FILES).slice(0, 8);
    if (files.length && !files.includes(S.vscFile) && !getLiveRepoMap()[S.vscFile]) S.vscFile = files[0];

    const isEditable = f => ((f === 'Dockerfile' || (f === '.env' && S.build.envCopied)) && m === 1) || (f === 'docker-compose.yml' && m === 3) || ((f === 'src/cart.py' || f === 'tests/test_cart.py') && m === 6) || (f === 'src/orders_get.py' && m === 8) || ((f === 'src/cors_config.py' || f === 'web/checkout.js') && m === 10) || ((f === '.gitignore' || f === 'requirements.txt') && m === 11) || (f === '.github/workflows/ci.yml' && m === 12) || (f === 'src/user_search.py' && m === 13) || (f === 'src/payments.py' && m === 14);
    const editable = isEditable(S.vscFile);
    const crumbs = files.length ? `orderflow › ${S.vscFile.split('/').join(' › ')}` : 'No folder opened';
    const lang = !files.length ? 'Plain Text' : S.vscFile === 'Dockerfile' ? 'Dockerfile' : S.vscFile.endsWith('.py') ? 'Python' : S.vscFile.endsWith('.js') ? 'JavaScript' : S.vscFile.endsWith('.yml') ? 'YAML' : S.vscFile.endsWith('.md') ? 'Markdown' : 'Config';

    let sideHtml = '';
    if (S.vscMode === 'search') {
      const q = (S.vscSearchQ || '').trim().toLowerCase();
      const repoMap = getLiveRepoMap();
      const hits = [];
      if (q) {
        for (const [fn, content] of Object.entries(repoMap)) {
          content.split('\n').forEach((ln, idx) => {
            if (ln.toLowerCase().includes(q) && hits.length < 18) hits.push({ fn, line: idx + 1, txt: ln.trim().slice(0, 44) });
          });
        }
      }
      sideHtml = `<div class="vsc-side-hdr">SEARCH · REPO</div><input id="vscSearchIn" class="pm-url" style="width:100%;font-size:11.5px;padding:4px 6px;margin-bottom:6px" placeholder="Find in files..." value="${esc(S.vscSearchQ)}">${q ? (hits.length ? hits.map(h => `<button type="button" class="srch-hit" data-vhit="${h.fn}"><b style="color:#7dd3fc">${h.fn}:${h.line}</b><br><span class="muted">${esc(h.txt)}</span></button>`).join('') : '<div class="small muted" style="padding:4px">No matches.</div>') : `<div class="small muted" style="padding:4px">Search across all ${Object.keys(REPO_FILES).length} repo files (e.g. CORS, ${V.docker.env}, reqeusts, 403).</div>`}`;
    } else {
      sideHtml = `<div class="vsc-side-hdr">EXPLORER · ORDERFLOW</div>${files.length ? files.map(f => `<button type="button" class="tree-btn ${f === S.vscFile ? 'active' : ''}" data-vf="${f}">${isEditable(f) ? '✏️' : '📄'} ${f}</button>`).join('') : '<div class="small muted" style="padding:6px">Empty folder.<br>Clone repo below.</div>'}`;
    }

    host.innerHTML = `<div class="vsc-shell ${S.vscShowSide ? 'force-side' : ''}"><div class="vsc-act"><button type="button" class="${S.vscMode === 'explorer' ? 'on' : ''}" data-vact="explorer" title="Explorer">❐</button><button type="button" class="${S.vscMode === 'search' ? 'on' : ''}" data-vact="search" title="Search (Find in Files)">⌕</button><span title="Source Control">⎇</span><span title="Run & Debug">▷</span><span title="Extensions">⊞</span></div><div class="vsc-side">${sideHtml}</div><div class="vsc-center"><div class="vsc-tabs" data-tour="vsc-tabs"><button type="button" class="vsc-side-tog" id="vscSideToggle" title="Toggle Explorer &amp; Search sidebar">${S.vscShowSide ? '✕' : '❐ ⌕'}</button>${files.length ? Array.from(new Set([S.vscFile, ...files])).slice(0, 4).map(f => `<button type="button" class="vsc-tab ${f === S.vscFile ? 'active' : ''}" data-vf="${f}">${f.split('/').pop()}</button>`).join('') : '<button type="button" class="vsc-tab active">Welcome</button>'}</div><div class="vsc-crumbs">${esc(crumbs)}</div><div class="vsc-editor" id="vscEditor" data-tour="vsc-editor"></div><div id="vscBottom" data-tour="vsc-bottom"></div><div class="vsc-status"><span class="vsc-branch">⎇ ${esc(S.repo.branch)}</span><span>UTF-8 · ${lang} · ${editable ? 'Editable' : 'Read-only'} · Local Sim</span></div></div></div>`;

    const stog = host.querySelector('#vscSideToggle');
    if (stog) stog.onclick = () => { S.vscShowSide = !S.vscShowSide; renderVSCode(); };
    host.querySelectorAll('[data-vact]').forEach(b => { b.onclick = () => { S.vscMode = b.dataset.vact; renderVSCode(); if (S.vscMode === 'search') { const s = $('vscSearchIn'); if (s) s.focus(); } }; });
    const srch = host.querySelector('#vscSearchIn');
    if (srch) srch.oninput = () => { S.vscSearchQ = srch.value; renderVSCode(); const n = $('vscSearchIn'); if (n) { n.focus(); n.setSelectionRange(S.vscSearchQ.length, S.vscSearchQ.length); } };
    host.querySelectorAll('[data-vhit]').forEach(b => { b.onclick = () => { S.vscFile = b.dataset.vhit; renderVSCode(); }; });
    host.querySelectorAll('[data-vf]').forEach(b => { b.onclick = () => { S.vscFile = b.dataset.vf; renderVSCode(); }; });
    const edHost = host.querySelector('#vscEditor'), botHost = host.querySelector('#vscBottom');
    if ([0, 1, 3, 6, 8, 10, 11, 12, 13, 14, 15].includes(m)) edHost.append(buildVizStrip(m));

    if (!files.length) {
      const ro = document.createElement('div'); ro.className = 'code-wrap';
      const welcomeLine = SHIFT_SEED === 0
        ? `# Welcome to OrderFlow — Ticket #101 (Workspace & Repo Setup)\n# Run these 4 commands in the bottom Terminal (press Tab ↹ anytime to autocomplete):\n#\n#   -> 1. git clone https://git.local/team/orderflow.git   (download the team repo)\n#      2. cd orderflow                                     (enter the new folder)\n#      3. git switch -c ${V.branch}                         (create your own feature branch)\n#      4. git status                                       (confirm clean workspace)`
        : `# OrderFlow Workspace (Shift #${SHIFT_SEED + 1} Recall Mode)\n# In the bottom Terminal, complete your 4-step local setup:\n#   1. Clone the OrderFlow repository (https://git.local/team/orderflow.git)\n#   2. Enter the orderflow/ folder\n#   3. Create & switch to branch ${V.branch}\n#   4. Verify your clean working tree`;
      ro.innerHTML = `<div class="code-area"><pre class="ro"><code>${highlight(welcomeLine)}</code></pre></div>`;
      edHost.append(ro);
    } else if (S.vscFile === 'Dockerfile' && m === 1) {
      const df = evalDockerfile(S.drafts.dockerfile);
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:5px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span class="badge ${df.ok ? 'good' : 'warn'}">${df.ok ? '✓ Dockerfile ready — run docker build below!' : 'Complete Dockerfile (COPY, RUN pip install, COPY . ., CMD)'}</span>`;
      edHost.append(bar, makeEditor('dockerfileEd', S.drafts.dockerfile, v => {
        S.drafts.dockerfile = v; S.build.imageBuilt = false; S.build.staged = false; S.build.committed = false; S.build.pushed = false; S.verified[1] = false; saveStorage();
        const cur = evalDockerfile(v);
        bar.querySelector('.badge').className = 'badge ' + (cur.ok ? 'good' : 'warn');
        bar.querySelector('.badge').textContent = cur.ok ? '✓ Dockerfile ready — run docker build below!' : 'Complete Dockerfile (COPY, RUN pip install, COPY . ., CMD)';
        renderRibbon();
      }, 170));
    } else if (S.vscFile === '.env' && m === 1 && S.build.envCopied) {
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:5px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = '<span class="badge good">✓ Local .env created from .env.example (keep untracked — never git add .env!)</span>';
      edHost.append(bar, makeEditor('localEnvEd', S.drafts.localEnv || REPO_FILES['.env.example'], v => { S.drafts.localEnv = v; saveStorage(); }, 165));
    } else if (S.vscFile === 'docker-compose.yml' && m === 3) {
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:6px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<button type="button" class="btn primary sm" id="rebuildBtn" ${S.incident ? 'disabled title="Click Rollback &amp; Retry in TeamChat first"' : ''}>Rebuild &amp; Up (Docker)</button><span class="small muted">${S.incident ? 'Incident active — Rollback &amp; Retry in TeamChat first' : 'Mapping (KEY: val) or list (- KEY=val) syntax supported'}</span>`;
      edHost.append(bar, makeEditor('compose', S.drafts.compose, v => { S.drafts.compose = v; S.verified[3] = false; S.defenseAns[3] = {}; saveStorage(); renderRibbon(); renderTeamChat(); }, 180));
      bar.querySelector('#rebuildBtn').onclick = () => {
        if (S.incident) { showToast('Resolve the active Production Incident (Rollback & Retry in TeamChat) first.'); openApp('chat'); return; }
        const res = evalCompose(S.drafts.compose);
        if (!res.ok) {
          S.docker.status = 'Exited (1)'; S.docker.health = 'unhealthy'; S.docker.logs = '✗ Startup failed:\n- ' + res.reasons.join('\n- ');
          triggerIncident('Rebuild left orderflow-api down: ' + res.reasons.join('; ')); return;
        }
        S.docker.status = 'Running'; S.docker.health = 'healthy'; S.docker.port = `${res.hp}:${V.docker.port}`;
        S.docker.logs = `INFO config loaded (${V.docker.env} verified)\nINFO binding 0.0.0.0:${V.docker.port} -> host :${res.hp}\n✓ HEALTHCHECK GET /health -> 200 OK (19ms)`;
        S.verified[3] = true; playChime('good'); saveStorage(); showToast('✓ orderflow-api is Running & healthy!'); openApp('chat'); renderAll();
      };
    } else if (S.vscFile === 'src/cart.py' && m === 6) {
      edHost.append(makeEditor('python', S.drafts.python, v => { S.drafts.python = v; S.pr.pytestPassed = false; S.verified[6] = false; S.defenseAns[6] = {}; saveStorage(); renderRibbon(); renderTeamChat(); }, 165));
    } else if (S.vscFile === 'tests/test_cart.py' && m === 6) {
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:5px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = '<span class="small muted">AI test only checks 1 call!</span><button type="button" class="btn sm" id="uncommentTestBtn">Add 2nd-call regression check</button>';
      edHost.append(bar, makeEditor('testCart', S.drafts.testCart, v => { S.drafts.testCart = v; S.pr.pytestPassed = false; S.verified[6] = false; saveStorage(); renderRibbon(); }, 155));
      bar.querySelector('#uncommentTestBtn').onclick = () => {
        S.drafts.testCart = 'from cart import add_item\n\ndef test_single_call():\n    assert add_item("sku-1") == ["sku-1"]\n\ndef test_independent_second_call():\n    assert add_item("sku-2") == ["sku-2"]\n';
        S.pr.pytestPassed = false; saveStorage(); showToast('✓ Added 2nd-call regression test!'); renderAll();
      };
    } else if (S.vscFile === 'src/orders_get.py' && m === 8) {
      const ok = evalAuthz(S.drafts.authzCode).ok;
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:5px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span class="badge ${ok ? 'good' : 'warn'}">${ok ? '✓ Ownership guard verified — re-test in Postman!' : 'Authorization check missing — inspect src/orders_repo.py & Postman'}</span>`;
      edHost.append(bar, makeEditor('authzCode', S.drafts.authzCode, v => {
        S.drafts.authzCode = v; S.authz.mayaBlocked = false; S.authz.leoAllowed = false; S.verified[8] = false; S.defenseAns[8] = {}; saveStorage();
        const nowOk = evalAuthz(v).ok;
        bar.querySelector('.badge').className = 'badge ' + (nowOk ? 'good' : 'warn');
        bar.querySelector('.badge').textContent = nowOk ? '✓ Ownership guard verified — re-test in Postman!' : 'Authorization check missing — inspect src/orders_repo.py & Postman';
        renderRibbon();
      }, 185));
    } else if (S.vscFile === 'src/cors_config.py' && m === 10) {
      const st = evalCorsWeb(S.drafts.corsConfig, S.drafts.webCheckout);
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:5px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span class="badge ${st.corsOk ? 'good' : 'warn'}">${st.corsOk ? '✓ Web origin permitted' : 'CORS policy rejecting browser origin — check DevTools Console'}</span><button type="button" class="btn sm" id="vscOpenWeb">Test in Browser DevTools →</button>`;
      edHost.append(bar, makeEditor('corsConfig', S.drafts.corsConfig, v => { S.drafts.corsConfig = v; S.verified[10] = false; saveStorage(); const c = evalCorsWeb(v, S.drafts.webCheckout); bar.querySelector('.badge').className = 'badge ' + (c.corsOk ? 'good' : 'warn'); bar.querySelector('.badge').textContent = c.corsOk ? '✓ Web origin permitted' : 'CORS policy rejecting browser origin — check DevTools Console'; renderRibbon(); }, 165));
      bar.querySelector('#vscOpenWeb').onclick = () => { S.browser.tab = 'web'; openApp('github', 'left'); };
    } else if (S.vscFile === 'web/checkout.js' && m === 10) {
      const st = evalCorsWeb(S.drafts.corsConfig, S.drafts.webCheckout);
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:5px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span class="badge ${st.pathOk ? 'good' : 'warn'}">${st.pathOk ? '✓ Checkout endpoint path valid' : 'Fetch URL returning 404 HTML — inspect DevTools Network tab'}</span><button type="button" class="btn sm" id="vscOpenWeb2">Test in Browser DevTools →</button>`;
      edHost.append(bar, makeEditor('webCheckout', S.drafts.webCheckout, v => { S.drafts.webCheckout = v; S.verified[10] = false; saveStorage(); const c = evalCorsWeb(S.drafts.corsConfig, v); bar.querySelector('.badge').className = 'badge ' + (c.pathOk ? 'good' : 'warn'); bar.querySelector('.badge').textContent = c.pathOk ? '✓ Checkout endpoint path valid' : 'Fetch URL returning 404 HTML — inspect DevTools Network tab'; renderRibbon(); }, 165));
      bar.querySelector('#vscOpenWeb2').onclick = () => { S.browser.tab = 'web'; openApp('github', 'left'); };
    } else if (S.vscFile === '.gitignore' && m === 11) {
      const st = evalSecretsAndPkg(S.drafts.gitignore, S.drafts.requirements);
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:5px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span class="badge ${st.envIgnored ? 'good' : 'bad'}">${st.envIgnored ? '✓ Local secret file ignored' : '✗ Untracked secret file exposed in git status'}</span>`;
      edHost.append(bar, makeEditor('gitignore', S.drafts.gitignore, v => { S.drafts.gitignore = v; S.verified[11] = false; saveStorage(); const c = evalSecretsAndPkg(v, S.drafts.requirements); bar.querySelector('.badge').className = 'badge ' + (c.envIgnored ? 'good' : 'bad'); bar.querySelector('.badge').textContent = c.envIgnored ? '✓ Local secret file ignored' : '✗ Untracked secret file exposed in git status'; renderRibbon(); }, 165));
    } else if (S.vscFile === 'requirements.txt' && m === 11) {
      const st = evalSecretsAndPkg(S.drafts.gitignore, S.drafts.requirements);
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:5px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span class="badge ${st.pkgOk ? 'good' : 'bad'}">${st.pkgOk ? '✓ Pinned dependencies clean' : '✗ Dependency audit flagged a suspicious package — run pip check'}</span>`;
      edHost.append(bar, makeEditor('requirements', S.drafts.requirements, v => { S.drafts.requirements = v; S.verified[11] = false; saveStorage(); const c = evalSecretsAndPkg(S.drafts.gitignore, v); bar.querySelector('.badge').className = 'badge ' + (c.pkgOk ? 'good' : 'bad'); bar.querySelector('.badge').textContent = c.pkgOk ? '✓ Pinned dependencies clean' : '✗ Dependency audit flagged a suspicious package — run pip check'; renderRibbon(); }, 165));
    } else if (S.vscFile === '.github/workflows/ci.yml' && m === 12) {
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:6px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<button type="button" class="btn ghgreen sm" id="vscRunCiBtn">▶ Re-run GitHub Actions CI</button><span class="small muted">Inspect failed CI job logs in Browser → Actions</span>`;
      edHost.append(bar, makeEditor('ciYaml', S.drafts.ciYaml, v => { S.drafts.ciYaml = v; S.verified[12] = false; saveStorage(); renderRibbon(); }, 190));
      bar.querySelector('#vscRunCiBtn').onclick = () => { S.browser.tab = 'ci'; openApp('github', 'left'); runSimulatedCI(); };
    } else if (S.vscFile === 'src/user_search.py' && m === 13) {
      const st = evalSqli(S.drafts.sqliCode);
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:5px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span class="badge ${st.ok ? 'good' : 'bad'}">${st.ok ? '✓ Parameterized query ready — verify in Postman!' : '✗ Unsafe SQL construction detected — parameterize user input'}</span><button type="button" class="btn sm" id="vscTestSqli">Test in Postman →</button>`;
      edHost.append(bar, makeEditor('sqliCode', S.drafts.sqliCode, v => {
        S.drafts.sqliCode = v; S.sqli.attackSafe = false; S.sqli.normalOk = false; S.verified[13] = false; S.defenseAns[13] = {}; saveStorage();
        const cur = evalSqli(v);
        bar.querySelector('.badge').className = 'badge ' + (cur.ok ? 'good' : 'bad');
        bar.querySelector('.badge').textContent = cur.ok ? '✓ Parameterized query ready — verify in Postman!' : '✗ Unsafe SQL construction detected — parameterize user input';
        renderRibbon();
      }, 175));
      bar.querySelector('#vscTestSqli').onclick = () => { S.api.activeReq = 'sqli'; openApp('postman', 'left'); };
    } else if (S.vscFile === 'src/payments.py' && m === 14) {
      const st = evalIdempotency(S.drafts.payCode);
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:5px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span class="badge ${st.ok ? 'good' : 'warn'}">${st.ok ? '✓ Idempotency guard verified — test replay in Postman!' : 'Duplicate charges not prevented yet — inspect Postman behavior'}</span><button type="button" class="btn sm" id="vscTestPay">Test in Postman →</button>`;
      edHost.append(bar, makeEditor('payCode', S.drafts.payCode, v => {
        S.drafts.payCode = v; S.pay.count = 0; S.pay.replayOk = false; S.verified[14] = false; S.defenseAns[14] = {}; saveStorage();
        const cur = evalIdempotency(v);
        bar.querySelector('.badge').className = 'badge ' + (cur.ok ? 'good' : 'warn');
        bar.querySelector('.badge').textContent = cur.ok ? '✓ Idempotency guard verified — test replay in Postman!' : 'Duplicate charges not prevented yet — inspect Postman behavior';
        renderRibbon();
      }, 175));
      bar.querySelector('#vscTestPay').onclick = () => { S.api.activeReq = 'payments'; openApp('postman', 'left'); };
    } else {
      const ro = document.createElement('div'); ro.className = 'code-wrap';
      ro.innerHTML = `<div class="code-area"><pre class="ro"><code>${highlight(getLiveRepoMap()[S.vscFile] || '')}</code></pre></div>`;
      edHost.append(ro);
    }

    // Integrated Bottom Panel: #101 Ghost-Autocomplete Git Terminal OR #105 Pytest Runner
    if (m === 0) {
      const r = S.repo;
      const useGhost = SHIFT_SEED === 0;
      const expected = !r.cloned ? 'git clone https://git.local/team/orderflow.git' : !r.inDir ? 'cd orderflow' : r.branch === 'main' ? `git switch -c ${V.branch}` : !r.checkedStatus ? 'git status' : '';
      const stepGuide = !r.cloned ? (useGhost ? '1/4: git clone ... (Tab ↹)' : '1/4: Clone orderflow repo') : !r.inDir ? (useGhost ? '2/4: cd orderflow' : '2/4: Enter repo folder') : r.branch === 'main' ? (useGhost ? `3/4: git switch -c ${V.branch}` : `3/4: Create branch ${V.branch}`) : !r.checkedStatus ? (useGhost ? '4/4: git status' : '4/4: Verify git status') : '✓ Verified!';
      const prompt = r.inDir ? 'PS C:\\work\\orderflow>' : 'PS C:\\work>';
      botHost.innerHTML = `<div class="term-panel"><div class="term-hdr"><div class="panel-tabs"><span>Problems</span><span>Output</span><span class="on">Terminal</span></div><div class="row" style="flex-wrap:nowrap"><span class="badge ${expected ? 'info' : 'good'}" id="vscStepBadge">${esc(stepGuide)}</span><button type="button" class="btn sm ghost" id="vscTermReset" style="padding:1px 6px">Reset</button></div></div><pre class="term-out" id="vscTermOut"></pre><div class="term-in-wrap"><span class="term-prompt">${prompt}</span><div class="ghost-box" id="vscGhostBox"><div class="ghost-layer" id="vscGhostLayer">${useGhost ? esc(expected) : ''}</div><input id="vscTermIn" class="ghost-in" type="text" autocomplete="off" spellcheck="false" aria-label="VS Code terminal command" placeholder="${useGhost ? '' : 'Type Git command (Shift #2+ Recall Mode)...'}"></div>${expected && useGhost ? '<button type="button" class="tab-hint" id="vscTabFill" title="Complete command (Tab)">Tab ↹</button>' : ''}<button type="button" class="btn primary sm" id="vscTermRun">Run</button></div><details class="quick-drawer"><summary>Stuck? Quick insert ▸</summary><div class="row" style="margin-top:5px"><button type="button" class="btn sm" data-qcmd="git clone https://git.local/team/orderflow.git">git clone ...</button><button type="button" class="btn sm" data-qcmd="cd orderflow">cd orderflow</button><button type="button" class="btn sm" data-qcmd="git switch -c ${V.branch}">git switch -c ${V.branch}</button><button type="button" class="btn sm" data-qcmd="git status">git status</button></div></details></div>`;
      const out = botHost.querySelector('#vscTermOut'); out.textContent = r.log.join('\n'); requestAnimationFrame(() => { out.scrollTop = out.scrollHeight; });
      const inp = botHost.querySelector('#vscTermIn'), gl = botHost.querySelector('#vscGhostLayer'), gb = botHost.querySelector('#vscGhostBox');
      let hIdx = r.history.length;
      const syncGhost = () => {
        const v = inp.value;
        if (!expected || !useGhost) { gl.textContent = ''; gb.className = 'ghost-box'; return; }
        if (!v) { gl.textContent = expected; gb.className = 'ghost-box'; return; }
        const trimmedStart = v.trimStart();
        if (expected.toLowerCase().startsWith(trimmedStart.toLowerCase())) {
          const pad = v.slice(0, v.length - trimmedStart.length);
          gl.textContent = pad + trimmedStart + expected.slice(trimmedStart.length);
          gb.className = 'ghost-box match';
        } else {
          gl.textContent = '';
          gb.className = 'ghost-box typo';
        }
      };
      inp.addEventListener('input', syncGhost);
      const tf = botHost.querySelector('#vscTabFill');
      if (tf) tf.onclick = () => { inp.value = expected; syncGhost(); inp.focus(); };
      const run = () => {
        const raw = inp.value.trim();
        if (!raw) {
          showToast(useGhost && expected ? 'Type the command (or press Tab ↹ to autocomplete) before clicking Run.' : 'Type a command before clicking Run.');
          inp.focus();
          return;
        }
        const cmd = raw.replace(/\s+/g, ' '), low = cmd.toLowerCase();
        r.history.push(cmd); hIdx = r.history.length; r.log.push(`${prompt} ${cmd}`);
        let resp = '';
        if (low === 'help') resp = 'Commands: git clone https://git.local/team/orderflow.git | cd orderflow | git switch -c <branch> | git status | ls';
        else if (low === 'git clone') resp = 'fatal: You must specify a repository URL to clone.\nTip: Run git clone https://git.local/team/orderflow.git (or press Tab ↹)';
        else if (/^git\s+clone\s+(?:https:\/\/git\.local\/team\/orderflow(?:\.git)?|orderflow(?:\.git)?)$/i.test(cmd)) {
          if (r.cloned) resp = 'Already cloned.'; else { r.cloned = true; playChime('good'); resp = `✓ Cloned orderflow/ (${Object.keys(REPO_FILES).length} files). Now run: cd orderflow`; showToast('✓ Repo cloned!'); }
        } else if (low === 'cd') resp = 'Specify a folder name. Tip: Run cd orderflow';
        else if (/^cd\s+orderflow\/?$/i.test(cmd)) {
          if (!r.cloned) resp = '✗ Clone orderflow first.'; else { r.inDir = true; playChime('good'); resp = '✓ Inside C:\\work\\orderflow. Now create a branch!'; showToast('✓ Entered orderflow/'); }
        } else if (low === 'git switch' || low === 'git checkout') resp = `Specify a new branch flag and name. Tip: Run git switch -c ${V.branch}`;
        else if (/^git\s+(?:switch\s+-c|checkout\s+-b)\s+([a-z0-9._\/-]+)$/i.test(cmd)) {
          const bn = cmd.match(/^git\s+(?:switch\s+-c|checkout\s+-b)\s+([a-z0-9._\/-]+)$/i)[1];
          if (!r.inDir) resp = '✗ Run cd orderflow first.'; else if (bn === 'main') resp = '✗ Pick a feature branch name, not main.';
          else { r.branch = bn; playChime('good'); resp = `✓ Switched to new branch '${bn}'. Run git status to verify!`; showToast(`✓ On branch ${bn}!`); }
        } else if (low === 'git status') {
          if (!r.inDir) resp = '✗ Run cd orderflow first.';
          else {
            resp = `On branch ${r.branch}\nnothing to commit, working tree clean`;
            if (r.branch !== 'main') { r.checkedStatus = true; S.verified[0] = true; playChime('good'); resp += '\n✓ Setup verified! Answer the 2 quick defense Qs in TeamChat.'; showToast('✓ Workspace setup complete!'); openApp('chat'); }
          }
        } else if (low === 'ls' || low === 'dir') resp = r.inDir ? Object.keys(REPO_FILES).slice(0, 6).join('  ') : (r.cloned ? 'orderflow/' : '(empty)');
        else resp = `✗ Unrecognized command: "${cmd}". Type help or use Quick insert.`;
        r.log.push(resp); inp.value = ''; saveStorage(); renderAll();
        setTimeout(() => { const ni = $('vscTermIn'); if (ni && !S.verified[0]) ni.focus(); }, 15);
      };
      botHost.querySelector('#vscTermRun').onclick = run;
      botHost.querySelector('#vscTermReset').onclick = () => { S.repo = { cloned: false, inDir: false, branch: 'main', checkedStatus: false, selectedFile: 'README.md', log: ['PS C:\\work> # Reset.'], history: [] }; S.verified[0] = false; S.defenseAns[0] = {}; saveStorage(); renderAll(); };
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); run(); }
        else if (e.key === 'Tab' && useGhost && expected && inp.value.trim() !== expected) { e.preventDefault(); inp.value = expected; syncGhost(); }
        else if (e.key === 'ArrowUp' && hIdx > 0) { e.preventDefault(); inp.value = r.history[--hIdx]; syncGhost(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); hIdx = Math.min(r.history.length, hIdx + 1); inp.value = r.history[hIdx] || ''; syncGhost(); }
      });
      botHost.querySelectorAll('[data-qcmd]').forEach(b => { b.onclick = () => { inp.value = b.dataset.qcmd; syncGhost(); inp.focus(); }; });
    } else if (m === 1) {
      // #102 Build & Commit Terminal (cp .env.example .env, docker build, git add, git commit, git push)
      const b = S.build;
      const useGhost = SHIFT_SEED === 0;
      const dfOk = evalDockerfile(S.drafts.dockerfile).ok;
      const brName = S.repo.branch !== 'main' ? S.repo.branch : V.branch;
      const expected = !b.envCopied ? 'cp .env.example .env' : !b.imageBuilt ? 'docker build -t local/orderflow-api .' : !b.staged ? 'git add Dockerfile' : !b.committed ? 'git commit -m "Add API Dockerfile"' : !b.pushed ? `git push -u origin ${brName}` : '';
      const stepGuide = !b.envCopied ? '1/5: cp .env.example .env' : !b.imageBuilt ? (dfOk ? '2/5: docker build -t local/orderflow-api .' : '2/5: Complete Dockerfile above first') : !b.staged ? '3/5: git add Dockerfile' : !b.committed ? '4/5: git commit -m "..."' : !b.pushed ? `5/5: git push -u origin ${brName}` : '✓ Pushed!';
      const prompt = 'PS C:\\work\\orderflow>';
      botHost.innerHTML = `<div class="term-panel"><div class="term-hdr"><div class="panel-tabs"><span>Problems</span><span>Output</span><span class="on">Terminal · Build &amp; Git</span></div><div class="row" style="flex-wrap:nowrap"><span class="badge ${expected ? 'info' : 'good'}">${esc(stepGuide)}</span><button type="button" class="btn sm ghost" id="bTermReset" style="padding:1px 6px">Reset</button></div></div><pre class="term-out" id="bTermOut"></pre><div class="term-in-wrap"><span class="term-prompt">${prompt}</span><div class="ghost-box" id="bGhostBox"><div class="ghost-layer" id="bGhostLayer">${useGhost ? esc(expected) : ''}</div><input id="bTermIn" class="ghost-in" type="text" autocomplete="off" spellcheck="false" aria-label="Build terminal command" placeholder="${useGhost ? '' : 'Type Docker or Git command (Shift #2+ Recall Mode)...'}"></div>${expected && useGhost ? '<button type="button" class="tab-hint" id="bTabFill" title="Complete command (Tab)">Tab ↹</button>' : ''}<button type="button" class="btn primary sm" id="bTermRun">Run</button></div><details class="quick-drawer"><summary>Stuck? Quick insert ▸</summary><div class="row" style="margin-top:5px"><button type="button" class="btn sm" data-bcmd="cp .env.example .env">cp .env.example .env</button><button type="button" class="btn sm" data-bcmd="docker build -t local/orderflow-api .">docker build ...</button><button type="button" class="btn sm" data-bcmd="git add Dockerfile">git add Dockerfile</button><button type="button" class="btn sm" data-bcmd='git commit -m "Add API Dockerfile"'>git commit -m ...</button><button type="button" class="btn sm" data-bcmd="git push -u origin ${brName}">git push</button></div></details></div>`;
      const out = botHost.querySelector('#bTermOut'); out.textContent = b.log.join('\n'); requestAnimationFrame(() => { out.scrollTop = out.scrollHeight; });
      const inp = botHost.querySelector('#bTermIn'), gl = botHost.querySelector('#bGhostLayer'), gb = botHost.querySelector('#bGhostBox');
      const syncGhost = () => {
        const v = inp.value;
        if (!expected || !useGhost) { gl.textContent = ''; gb.className = 'ghost-box'; return; }
        if (!v) { gl.textContent = expected; gb.className = 'ghost-box'; return; }
        if (expected.toLowerCase().startsWith(v.toLowerCase())) { gl.textContent = v + expected.slice(v.length); gb.className = 'ghost-box match'; }
        else { gl.textContent = ''; gb.className = 'ghost-box typo'; }
      };
      inp.addEventListener('input', syncGhost);
      const btf = botHost.querySelector('#bTabFill');
      if (btf) btf.onclick = () => { inp.value = expected; syncGhost(); inp.focus(); };
      const runB = () => {
        const raw = inp.value.trim();
        if (!raw) { showToast(useGhost && expected ? 'Type the command (or press Tab ↹) before clicking Run.' : 'Type a command before clicking Run.'); inp.focus(); return; }
        const cmd = raw.replace(/\s+/g, ' '), low = cmd.toLowerCase();
        b.log.push(`${prompt} ${cmd}`);
        let resp = '';
        if (low === 'cp' || low === 'copy') resp = 'Specify source and destination files. Tip: Run cp .env.example .env';
        else if (/^(?:cp|copy)\s+\.env\.example\s+\.env$/i.test(cmd)) {
          b.envCopied = true; S.drafts.localEnv = REPO_FILES['.env.example']; playChime('good');
          resp = '✓ Created local .env from .env.example (now visible in Explorer — keep it untracked!).\nNext: complete Dockerfile above, then run docker build -t local/orderflow-api .';
          showToast('✓ Created local .env!');
        } else if (low === 'git add') resp = 'Nothing specified, nothing added. Tip: Run git add Dockerfile';
        else if (low === 'git commit') resp = 'Aborting commit due to empty commit message. Tip: Run git commit -m "Add API Dockerfile"';
        else if (/^docker\s+build\b/i.test(cmd)) {
          const res = evalDockerfile(S.drafts.dockerfile);
          if (!res.ok) { playChime('bad'); resp = '✗ docker build failed:\n- ' + res.reasons.join('\n- '); }
          else {
            b.imageBuilt = true; playChime('good');
            resp = '[1/5] FROM python:3.12-slim\n[2/5] WORKDIR /app\n[3/5] COPY requirements.txt . && RUN pip install -r requirements.txt\n[4/5] COPY . .\n[5/5] CMD set\n✓ Successfully built & tagged local/orderflow-api:latest!';
            showToast('✓ Docker image built!');
          }
        } else if (low === 'git status') {
          resp = `On branch ${brName}\nChanges not staged for commit:\n  modified:   Dockerfile\nUntracked files:\n  .env   (local secrets — do NOT stage!)`;
        } else if (/^git\s+add\s+(\.|-a|--all)$/i.test(cmd)) {
          playChime('bad');
          resp = '✗ Careful! "git add ." would stage untracked .env secrets! Stage only Dockerfile: git add Dockerfile';
        } else if (/^git\s+add\s+(?:\.\/)?dockerfile$/i.test(cmd)) {
          if (!b.imageBuilt) { playChime('bad'); resp = '✗ Build and verify Dockerfile with "docker build -t local/orderflow-api ." before staging it.'; }
          else { b.staged = true; playChime('good'); resp = '✓ Staged Dockerfile (leaving local .env safely untracked). Next: git commit -m "Add API Dockerfile"'; showToast('✓ Staged Dockerfile!'); }
        } else if (/^git\s+commit\s+-m\s+["'][^"']{3,}["']$/i.test(cmd)) {
          if (!b.staged) { playChime('bad'); resp = '✗ Nothing staged yet! Run: git add Dockerfile'; }
          else { b.committed = true; playChime('good'); resp = `[${brName} 3a9f10c] Committed Dockerfile cleanly (1 file changed). Next: git push -u origin ${brName}`; showToast('✓ Committed locally!'); }
        } else if (/^git\s+push(?:\s+-u\s+origin\s+\S+|\s+origin\s+\S+)?$/i.test(cmd)) {
          if (!b.committed) { playChime('bad'); resp = '✗ Commit your staged Dockerfile first with git commit -m "...".'; }
          else {
            b.pushed = true; S.verified[1] = true; playChime('good');
            resp = `✓ Pushed branch ${brName} to origin! Open TeamChat to answer 2 quick defense questions.`;
            showToast('✓ Image built & commit pushed!');
            openApp('chat');
          }
        } else {
          resp = `✗ Unrecognized command. Try: cp .env.example .env | docker build -t local/orderflow-api . | git add Dockerfile | git commit -m "Add API Dockerfile" | git push -u origin ${brName}`;
        }
        b.log.push(resp); inp.value = ''; saveStorage(); renderAll();
        setTimeout(() => { const ni = $('bTermIn'); if (ni && !S.verified[1]) ni.focus(); }, 15);
      };
      botHost.querySelector('#bTermRun').onclick = runB;
      botHost.querySelector('#bTermReset').onclick = () => { S.build = { envCopied: false, imageBuilt: false, staged: false, committed: false, pushed: false, log: ['PS C:\\work\\orderflow> # Reset.'], history: [] }; S.verified[1] = false; saveStorage(); renderAll(); };
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); runB(); }
        else if (e.key === 'Tab' && useGhost && expected && inp.value.trim() !== expected) { e.preventDefault(); inp.value = expected; syncGhost(); }
      });
      botHost.querySelectorAll('[data-bcmd]').forEach(btn => { btn.onclick = () => { inp.value = btn.dataset.bcmd; syncGhost(); inp.focus(); }; });
    } else if (m === 6) {
      const pr = S.pr;
      botHost.innerHTML = `<div class="term-panel"><div class="term-hdr"><div class="panel-tabs"><span>Problems</span><span>Output</span><span class="on">Terminal · Pytest</span></div><div class="row"><button type="button" class="btn primary sm" id="pytestBtn">Run Pytest</button><button type="button" class="btn good sm" id="deployBtn" ${S.incident ? 'disabled title="Click Rollback &amp; Retry in TeamChat first"' : ''}>Deploy PR</button></div></div><pre class="term-out" id="pyTermOut" style="height:120px"></pre></div>`;
      botHost.querySelector('#pyTermOut').textContent = pr.terminal;
      botHost.querySelector('#pytestBtn').onclick = () => {
        const res = evalPython(S.drafts.python, S.drafts.testCart);
        pr.pytestPassed = res.allPass; pr.testedCode = res.allPass ? S.drafts.python : ''; pr.testedTestCode = res.allPass ? S.drafts.testCart : '';
        pr.terminal = '$ pytest -v tests/test_cart.py\n' + res.results.map(x => `${x.pass ? '✓ PASS' : '✗ FAIL'} ${x.name}\n       ${x.detail}`).join('\n') + '\n' + (res.allPass ? `${res.results.length} passed! Push, approve & merge PR #184 in GitHub.` : 'Tests failed.');
        S.verified[6] = false; S.defenseAns[6] = {};
        playChime(res.allPass ? 'good' : 'bad');
        if (res.allPass) showToast(`✓ ${res.results.length}/${res.results.length} Pytest passed!`);
        saveStorage(); renderAll();
      };
      botHost.querySelector('#deployBtn').onclick = () => {
        if (S.incident) { showToast('Resolve the active Production Incident (Rollback & Retry in TeamChat) first.'); openApp('chat'); return; }
        const okTest = pr.pytestPassed && pr.testedCode === S.drafts.python && pr.testedTestCode === S.drafts.testCart;
        if (!okTest) { triggerIncident('Unverified PR deployed! Conflict markers, weak tests, or shared defaults can break checkout.'); return; }
        if (!pr.merged || pr.pushed !== S.drafts.python) { pr.terminal += '\n✗ Deployment blocked: push & merge this exact tested revision in GitHub PR #184 first.'; pr.ghNotice = '✗ Merge this exact tested revision before deploying.'; saveStorage(); renderOpenApps(); return; }
        pr.terminal += '\n✓ Simulated deployment complete!'; S.verified[6] = true; saveStorage(); showToast('✓ Patch deployed!'); openApp('chat'); renderAll();
      };
    }
  }

  // --- APP 3: AUTHENTIC DOCKER DESKTOP ---
  function renderDocker() {
    const host = $('body-docker'), dk = S.docker, up = dk.status === 'Running';
    host.innerHTML = `<div class="dk-shell"><div class="dk-nav"><div class="dk-nav-item active">▣ Containers</div><div class="dk-nav-item">◫ Images</div><div class="dk-nav-item">▤ Volumes</div><div class="dk-nav-item">⚙ Builds</div></div><div class="dk-main"><div class="row" style="justify-content:space-between;margin-bottom:10px"><b style="font-size:15px">Containers</b><span class="badge ${up ? 'good' : 'bad'}">Engine: ${up ? 'Healthy' : 'Attention needed'}</span></div><table class="dk-tbl" data-tour="dk-table"><thead><tr><th>Name</th><th>Image</th><th>Status</th><th>Port(s)</th><th>Actions</th></tr></thead><tbody><tr><td><span class="dot ${up ? 'good' : 'bad'}"></span> <b>orderflow-api</b></td><td class="small muted">local/orderflow-api</td><td><span class="badge ${up ? 'good' : 'bad'}">${esc(dk.status)}</span></td><td><code>${esc(dk.port)}</code></td><td><button type="button" class="btn primary sm" id="dkEditBtn" data-tour="dk-edit">Edit Compose →</button></td></tr><tr><td><span class="dot good"></span> <span class="muted">orderflow-db</span></td><td class="small muted">postgres:16-sim</td><td><span class="badge good">Running</span></td><td><code>5432:5432</code></td><td><span class="small muted">Healthy</span></td></tr></tbody></table><div class="subtabs" style="margin-bottom:8px"><button type="button" class="subtab ${dk.tab === 'logs' ? 'active' : ''}" data-dkt="logs">Logs</button><button type="button" class="subtab ${dk.tab === 'env' ? 'active' : ''}" data-dkt="env">Environment</button><button type="button" class="subtab ${dk.tab === 'inspect' ? 'active' : ''}" data-dkt="inspect">Health</button></div><pre class="term-out" data-tour="dk-logs" style="height:200px;border:1px solid #2b3746;border-radius:6px">${esc(dk.tab === 'logs' ? dk.logs : dk.tab === 'env' ? (up ? `NODE_ENV=production\n${V.docker.env}=******** (set)` : `NODE_ENV=production\n${V.docker.env}=<missing — required!>`) : `Port: ${dk.port}\nInternal: 0.0.0.0:${V.docker.port}\nHealth: ${dk.health}`)}</pre></div></div>`;
    host.querySelector('#dkEditBtn').onclick = () => { S.seenLogs.docker = true; S.vscFile = 'docker-compose.yml'; saveStorage(); openApp('vscode', 'right'); renderRibbon(); };
    host.querySelectorAll('[data-dkt]').forEach(b => { b.onclick = () => { S.seenLogs.docker = true; dk.tab = b.dataset.dkt; saveStorage(); renderDocker(); renderRibbon(); }; });
    const dkLogs = host.querySelector('[data-tour="dk-logs"]');
    if (dkLogs) dkLogs.onclick = () => { if (!S.seenLogs.docker) { S.seenLogs.docker = true; saveStorage(); renderRibbon(); } };
  }

  // --- APP 4: AUTHENTIC POSTMAN v11 (Blank #103, Local #105, Staging #108, Security #109, SQLi #114, Payments #115) ---
  function renderPostman() {
    const host = $('body-postman');
    const reqKey = S.api.activeReq || 'local';
    const reqs = [
      ['fresh', 'POST', '/orders (Blank Slate)'],
      ['local', 'POST', '/orders (Local)'],
      ['staging', 'POST', '/orders (Staging)'],
      ['security', 'GET', `/orders/${V.authz.orderId} (Authz)`],
      ['sqli', 'GET', '/users/search (SQLi)'],
      ['payments', 'POST', '/payments (Idempotency)']
    ];
    host.innerHTML = `<div class="pm-shell"><div class="pm-side"><div class="vsc-side-hdr">Collections · OrderFlow</div>${reqs.map(([k, met, lbl]) => `<button type="button" class="pm-req-btn ${k === reqKey ? 'active' : ''}" data-pmr="${k}"><span class="small" style="color:${met === 'GET' ? '#6bdd9a' : '#ffe47e'};font-weight:700">${met}</span><span>${lbl}</span></button>`).join('')}</div><div class="pm-main" id="pmMain"></div></div>`;
    host.querySelectorAll('[data-pmr]').forEach(b => {
      b.onclick = () => {
        S.api.activeReq = b.dataset.pmr;
        renderPostman();
      };
    });
    const main = host.querySelector('#pmMain');

    if (reqKey === 'fresh') {
      const au = S.author;
      const sz = new Blob([au.resp || '']).size;
      main.innerHTML = `<div id="pmFreshViz"></div><div class="pm-urlbar" data-tour="pm-urlbar"><span class="pm-method">POST</span><input class="pm-url" value="http://localhost:${V.docker.freePort}/orders" readonly><button type="button" class="btn orange" id="pmFreshSend">Send</button></div><div class="subtabs" data-tour="pm-tabs"><button type="button" class="subtab active">Body (raw · JSON)</button><button type="button" class="subtab" disabled>Authorization ✓</button></div><div class="small muted">Contract: <code>order_id</code> (string, e.g. <code>"${V.api.freshOrderId}"</code>) + nested <code>customer</code> object with <code>id</code> (integer <code>${V.user.id}</code>) and <code>email</code> (<code>"${V.user.email}"</code>).</div><div id="pmFreshSlot"></div><div class="row" style="justify-content:space-between"><span class="small muted">Response · Pretty JSON</span><div class="pm-resp-meta"><span class="badge ${au.postOk ? 'good' : au.status.includes('422') ? 'bad' : ''}">${esc(au.status)}</span><span>36 ms</span><span>${sz} B</span></div></div><pre class="term-out" data-tour="pm-resp" style="height:105px;border:1px solid #333;border-radius:6px">${esc(au.resp)}</pre>`;
      main.querySelector('#pmFreshViz').append(buildVizStrip(2));
      const sendFresh = () => {
        const res = evalBlankJsonOrder(S.drafts.freshApiBody);
        if (!res.ok) {
          au.postOk = false; au.status = '422 Unprocessable Entity';
          au.resp = JSON.stringify({ error: 'validation failed', details: res.errors }, null, 2);
          playChime('bad'); saveStorage(); renderAll(); return;
        }
        const oid = res.data.order_id.trim();
        au.createdOrderId = oid; au.postOk = true; au.status = '201 Created · Saved to public.orders ✓';
        if (!S.sql.orders.some(o => o.order_id === oid)) S.sql.orders.push({ order_id: oid, user_id: res.data.customer.id, status: 'created' });
        au.resp = JSON.stringify({ ok: true, order_id: oid, user_id: res.data.customer.id, db_table: 'public.orders', next: `Now query SELECT ... FROM orders WHERE order_id = '${oid}'; in Supabase!` }, null, 2);
        playChime('good'); saveStorage(); showToast(`✓ 201 Created! Order ${oid} saved — verify it in Supabase.`); renderAll();
      };
      const ed = makeEditor('freshApiBody', S.drafts.freshApiBody, v => { S.drafts.freshApiBody = v; saveStorage(); renderRibbon(); }, 130);
      ed.querySelector('textarea').placeholder = '{\n  "order_id": "...",\n  ...\n}';
      ed.querySelector('textarea').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); sendFresh(); } });
      main.querySelector('#pmFreshSlot').append(ed);
      main.querySelector('#pmFreshSend').onclick = sendFresh;
      return;
    }

    if (reqKey === 'sqli') {
      const sq = S.sqli;
      const sz = new Blob([sq.lastResp || '']).size;
      main.innerHTML = `<div id="pmSqliViz"></div><div class="pm-urlbar" data-tour="pm-urlbar"><span class="pm-method get">GET</span><input class="pm-url" id="pmSqliUrl" value="http://localhost:${V.docker.freePort}/users/search?email=${esc(sq.input)}" readonly><button type="button" class="btn orange" id="pmSqliSend">Send</button></div><div class="row" data-tour="pm-tabs"><span class="small muted">Query param <code>email</code>:</span><input id="pmSqliIn" class="pm-url" style="max-width:220px;font-size:12px;padding:4px 8px" value="${esc(sq.input)}"><button type="button" class="btn sm" data-sqp="' OR '1'='1">Attack Payload</button><button type="button" class="btn sm" data-sqp="${V.user.email}">Normal User</button></div><div class="small muted"><span class="badge ${sq.reproSeen ? 'good' : ''}">${sq.reproSeen ? '✓' : '○'} Breach seen</span> <span class="badge ${sq.attackSafe ? 'good' : ''}">${sq.attackSafe ? '✓' : '○'} Attack blocked (0 rows)</span> <span class="badge ${sq.normalOk ? 'good' : ''}">${sq.normalOk ? '✓' : '○'} ${V.user.name} found (1 row)</span></div><div class="row" style="justify-content:space-between"><span class="small muted">Response · Pretty JSON</span><div class="pm-resp-meta"><span class="badge ${sq.lastStatus.includes('✓') ? 'good' : sq.lastStatus.includes('BREACH') ? 'bad' : ''}">${esc(sq.lastStatus)}</span><span>24 ms</span><span>${sz} B</span></div></div><pre class="term-out" data-tour="pm-resp" style="height:135px;border:1px solid #333;border-radius:6px">${esc(sq.lastResp)}</pre>`;
      main.querySelector('#pmSqliViz').append(buildVizStrip(13));
      const inp = main.querySelector('#pmSqliIn');
      inp.oninput = () => { sq.input = inp.value; main.querySelector('#pmSqliUrl').value = `http://localhost:${V.docker.freePort}/users/search?email=` + sq.input; };
      main.querySelectorAll('[data-sqp]').forEach(b => { b.onclick = () => { sq.input = b.dataset.sqp; renderPostman(); }; });
      main.querySelector('#pmSqliSend').onclick = () => {
        const val = (sq.input || '').trim(), safe = evalSqli(S.drafts.sqliCode).ok;
        const isAttack = /'|or\s+['"]?1['"]?\s*=\s*['"]?1/i.test(val);
        if (!safe && isAttack) {
          sq.reproSeen = true; sq.attackSafe = false;
          sq.lastStatus = '200 OK · SQLi BREACH (4 rows dumped!)';
          sq.lastResp = JSON.stringify({ rows: S.sql.users.map(u => ({ id: u.id, email: u.email })), executed_sql: `SELECT id, email FROM users WHERE email = '${val}'`, warning: 'CRITICAL: Injected OR clause bypassed WHERE and exposed all users!' }, null, 2);
          playChime('bad'); showToast('SQLi breach reproduced! Patch src/user_search.py in VS Code.');
        } else if (safe && isAttack) {
          sq.attackSafe = true;
          sq.lastStatus = '200 OK · 0 rows (SQLi blocked ✓)';
          sq.lastResp = JSON.stringify({ rows: [], bound_param: val, note: `Input bound safely as literal text — now verify normal query ${V.user.email}.` }, null, 2);
          playChime('good'); showToast(`✓ Attack payload safely returned 0 rows! Now test ${V.user.email}.`);
        } else {
          const matched = S.sql.users.filter(u => u.email === val).map(u => ({ id: u.id, email: u.email }));
          if (safe && val === V.user.email && matched.length === 1) sq.normalOk = true;
          sq.lastStatus = safe ? `200 OK · ${matched.length} row ✓` : `200 OK · ${matched.length} row (Still vulnerable!)`;
          sq.lastResp = JSON.stringify({ rows: matched }, null, 2);
        }
        if (safe && sq.attackSafe && sq.normalOk) {
          S.verified[13] = true; playChime('good'); showToast('✓ SQL Injection patched & verified!'); openApp('chat');
        }
        saveStorage(); renderAll();
      };
      return;
    }

    if (reqKey === 'payments') {
      const py = S.pay;
      const sz = new Blob([py.lastResp || '']).size;
      main.innerHTML = `<div id="pmPayViz"></div><div class="pm-urlbar" data-tour="pm-urlbar"><span class="pm-method">POST</span><input class="pm-url" value="http://localhost:${V.docker.freePort}/payments" readonly><button type="button" class="btn orange" id="pmPaySend">Send Payment</button><button type="button" class="btn sm" id="pmPayBurst" title="Simulate rapid retry burst">Simulate Burst (429)</button></div><div class="row" data-tour="pm-tabs"><span class="small muted">Header <code>Idempotency-Key</code>:</span><input id="pmPayKey" class="pm-url" style="max-width:190px;font-size:12px;padding:4px 8px" value="${esc(py.key)}"><span class="small muted">Sends with key: <b>${py.count}</b></span><button type="button" class="btn sm" id="pmPayReset">New Key</button></div><div class="small muted"><span class="badge ${py.reproDup ? 'good' : ''}">${py.reproDup ? '✓' : '○'} Duplicate seen</span> <span class="badge ${py.rateHit ? 'good' : ''}">${py.rateHit ? '✓' : '○'} 429 inspected</span> <span class="badge ${py.replayOk ? 'good' : ''}">${py.replayOk ? '✓' : '○'} Idempotent replay verified</span></div><div class="row" style="justify-content:space-between"><span class="small muted">Response · Pretty JSON</span><div class="pm-resp-meta"><span class="badge ${py.lastStatus.includes('✓') ? 'good' : py.lastStatus.includes('DUPLICATE') || py.lastStatus.includes('429') ? 'bad' : ''}">${esc(py.lastStatus)}</span><span>31 ms</span><span>${sz} B</span></div></div><pre class="term-out" data-tour="pm-resp" style="height:135px;border:1px solid #333;border-radius:6px">${esc(py.lastResp)}</pre>`;
      main.querySelector('#pmPayViz').append(buildVizStrip(14));
      main.querySelector('#pmPayKey').oninput = e => { py.key = e.target.value; py.count = 0; };
      main.querySelector('#pmPayReset').onclick = () => { py.key = 'pay-' + (9043 + Math.floor(Math.random() * 50)); py.count = 0; renderPostman(); };
      main.querySelector('#pmPayBurst').onclick = () => {
        py.rateHit = true;
        py.lastStatus = '429 Too Many Requests (Retry-After: 5)';
        py.lastResp = JSON.stringify({ error: 'rate_limit_exceeded', status: 429, retry_after_seconds: 5, guidance: 'Honor Retry-After: 5 header with exponential backoff instead of tight retries.' }, null, 2);
        const now = new Date().toTimeString().slice(0, 8);
        S.api.logs.push({ id: 'pay-429', time: now, level: 'WARN', status: '429', service: 'orderflow-api', msg: 'POST /payments -> 429 rate limit exceeded (Retry-After: 5)', detail: 'request_id: pay-429\nClient sent 12 retries in 1s without backoff.\nReturned HTTP 429 Too Many Requests with Retry-After: 5.' });
        S.api.selectedLog = S.api.logs.length - 1;
        playChime('bad'); saveStorage(); showToast('HTTP 429 logged · Honor Retry-After: 5'); renderAll();
      };
      main.querySelector('#pmPaySend').onclick = () => {
        const safe = evalIdempotency(S.drafts.payCode).ok;
        py.count++;
        if (!safe) {
          if (py.count === 1) {
            py.lastStatus = '200 OK · Charge #1 created';
            py.lastResp = JSON.stringify({ ok: true, charge_id: 'chg-' + py.key.slice(0, 6) + '-1', amount_cents: V.pay.amount, note: 'Click Send Payment a 2nd time with the same key to reproduce the double-charge!' }, null, 2);
          } else {
            py.reproDup = true;
            py.lastStatus = `200 OK · DUPLICATE CHARGE #${py.count}!`;
            py.lastResp = JSON.stringify({ ok: true, charge_id: 'chg-' + py.key.slice(0, 6) + '-' + py.count, amount_cents: V.pay.amount, total_billed_cents: V.pay.amount * py.count, bug: 'Customer was billed multiple times for the same Idempotency-Key! Patch src/payments.py.' }, null, 2);
            playChime('bad'); showToast('Double-charge reproduced! Patch src/payments.py in VS Code.');
          }
        } else {
          if (py.count === 1) {
            py.lastStatus = '200 OK · Charge #1 cached';
            py.lastResp = JSON.stringify({ ok: true, charge_id: 'chg-' + py.key.slice(0, 6), amount_cents: V.pay.amount, cached: true, note: 'Send once more with the same key to verify idempotent replay.' }, null, 2);
          } else {
            py.replayOk = true;
            py.lastStatus = '200 OK · Idempotent Replay (0 duplicate charges ✓)';
            py.lastResp = JSON.stringify({ ok: true, charge_id: 'chg-' + py.key.slice(0, 6), amount_cents: V.pay.amount, idempotent_replay: true, total_charges: 1 }, null, 2);
            S.verified[14] = true; playChime('good'); showToast('✓ Idempotent replay verified — 0 duplicate charges!'); openApp('chat');
          }
        }
        saveStorage(); renderAll();
      };
      return;
    }

    if (reqKey === 'security') {
      const az = S.authz, toks = { maya: 'Bearer ' + V.user.token, leo: 'Bearer ' + V.owner.token, none: '(none)' };
      const sz = new Blob([az.lastResp || '']).size;
      main.innerHTML = `<div class="pm-urlbar" data-tour="pm-urlbar"><span class="pm-method get">GET</span><input class="pm-url" value="http://localhost:${V.docker.freePort}/orders/${V.authz.orderId}" readonly><button type="button" class="btn orange" id="pmSecSend">Send</button></div><div class="subtabs" data-tour="pm-tabs"><button type="button" class="subtab active">Authorization</button><button type="button" class="subtab" disabled>Headers (1)</button></div><div class="row"><span class="small muted">Caller:</span><button type="button" class="btn sm" data-act="maya" aria-pressed="${az.actor === 'maya'}">${V.user.name} (user ${V.user.id})</button><button type="button" class="btn sm" data-act="leo" aria-pressed="${az.actor === 'leo'}">${V.owner.name} (owner ${V.owner.id})</button><button type="button" class="btn sm" data-act="none" aria-pressed="${az.actor === 'none'}">No Token</button></div><div class="small muted">Authorization: <code>${toks[az.actor]}</code> · <span class="badge ${az.reproSeen ? 'good' : ''}">${az.reproSeen ? '✓' : '○'} Leak seen</span> <span class="badge ${az.mayaBlocked ? 'good' : ''}">${az.mayaBlocked ? '✓' : '○'} ${V.user.name} 403</span> <span class="badge ${az.leoAllowed ? 'good' : ''}">${az.leoAllowed ? '✓' : '○'} ${V.owner.name} 200</span></div><div class="row" style="justify-content:space-between"><span class="small muted">Response · Body (Pretty JSON)</span><div class="pm-resp-meta"><span class="badge ${az.lastStatus.includes('403') || az.lastStatus.includes('Owner') ? 'good' : az.lastStatus.includes('LEAK') ? 'bad' : ''}">${esc(az.lastStatus)}</span><span>28 ms</span><span>${sz} B</span></div></div><pre class="term-out" data-tour="pm-resp" style="height:130px;border:1px solid #333;border-radius:6px">${esc(az.lastResp)}</pre>`;
      main.querySelectorAll('[data-act]').forEach(b => { b.onclick = () => { az.actor = b.dataset.act; renderPostman(); }; });
      main.querySelector('#pmSecSend').onclick = () => {
        const ok = evalAuthz(S.drafts.authzCode).ok;
        if (az.actor === 'none') { az.lastStatus = '401 Unauthorized'; az.lastResp = '{"error":"unauthorized"}'; }
        else if (az.actor === 'maya') {
          if (!ok) { az.reproSeen = true; az.mayaBlocked = false; az.lastStatus = '200 OK · SECURITY LEAK (IDOR)!'; az.lastResp = `{"id":${V.authz.orderId},"user_id":${V.owner.id},"item":"Pro Keyboard","total":149}\n# BUG: ${V.user.name} (${V.user.id}) read ${V.owner.name}'s (${V.owner.id}) private order!`; showToast('Leak reproduced! Patch src/orders_get.py in VS Code.'); }
          else { az.mayaBlocked = true; az.lastStatus = '403 Forbidden ✓'; az.lastResp = `{"error":"forbidden"}\n# ${V.user.name} blocked with 403! Now verify ${V.owner.name} (owner) gets 200.`; showToast(`✓ ${V.user.name} blocked (403)! Now verify ${V.owner.name} gets 200.`); }
        } else {
          az.leoAllowed = ok;
          az.lastStatus = ok ? '200 OK (Owner ✓)' : '200 OK (Owner)';
          az.lastResp = `{"id":${V.authz.orderId},"user_id":${V.owner.id},"item":"Pro Keyboard","total":149}`;
        }
        if (az.mayaBlocked && az.leoAllowed && ok) { S.verified[8] = true; showToast('✓ IDOR fixed & verified!'); openApp('chat'); }
        saveStorage(); renderAll();
      };
      return;
    }

    const isStg = reqKey === 'staging';
    const st = isStg ? S.oncall : S.api;
    const hdrs = isStg ? S.drafts.oncallHeaders : S.drafts.apiHeaders;
    const url = isStg ? `http://staging.orderflow.local:${V.docker.freePort}/orders` : `http://localhost:${V.docker.freePort}/orders`;
    const respSize = new Blob([st.response || '']).size;
    main.innerHTML = `<div id="pmVizHost"></div><div class="pm-urlbar" data-tour="pm-urlbar"><span class="pm-method">POST</span><input class="pm-url" value="${url}" readonly><button type="button" class="btn orange" id="pmSendBtn" title="Send Request (Ctrl+Enter)">Send</button></div><div class="subtabs" data-tour="pm-tabs"><button type="button" class="subtab" disabled>Params</button><button type="button" class="subtab ${st.subtab === 'headers' ? 'active' : ''}" data-pst="headers">Headers (${hdrs.length})</button><button type="button" class="subtab ${st.subtab === 'body' ? 'active' : ''}" data-pst="body">Body</button></div>${st.subtab === 'body' ? '<div class="pm-radios"><span>○ none</span><span>○ form-data</span><span class="on">● raw</span><span class="badge info" style="padding:1px 6px">JSON</span><span class="small muted" style="margin-left:auto">Ctrl+Enter to Send</span></div>' : ''}<div id="pmSlot"></div><div class="row" style="justify-content:space-between"><span class="small muted">Response · Pretty JSON</span><div class="pm-resp-meta"><span class="badge ${st.ok ? 'good' : 'bad'}">${esc(st.status)}</span><span>42 ms</span><span>${respSize} B</span></div></div><pre class="term-out" data-tour="pm-resp" style="height:105px;border:1px solid #333;border-radius:6px">${esc(st.response)}</pre>`;
    if (!isStg) main.querySelector('#pmVizHost').append(buildVizStrip(4));

    const sendReq = () => {
      const auth = hdrs.find(h => h.k.trim().toLowerCase() === 'authorization')?.v.trim() || '';
      const now = new Date().toTimeString().slice(0, 8);
      if (isStg) {
        const rid = 'stg-' + (401 + S.oncall.logs.length);
        if (auth !== `Bearer ${V.stg.token}`) {
          st.status = '401 Unauthorized'; st.ok = false; st.response = `{"error":"unauthorized","hint":"Expected Bearer ${V.stg.token}"}`;
          S.oncall.logs.push({ id: rid, time: now, level: 'WARN', status: '401', service: 'orderflow-stg', msg: 'POST /orders -> 401 unauthorized', detail: `request_id: ${rid}\nInvalid Authorization header.` });
          S.oncall.selectedLog = S.oncall.logs.length - 1; S.verified[7] = false; saveStorage(); renderAll(); return;
        }
        let d = null, errs = []; try { d = JSON.parse(S.drafts.oncallBody); } catch (e) { errs.push('Invalid JSON: ' + e.message); }
        if (!errs.length && (typeof d?.shipping?.zip !== 'string' || !/^\d{5}$/.test(d.shipping.zip.trim()))) errs.push(`shipping.zip must be a 5-digit string (e.g. "${V.stg.zip}")`);
        if (errs.length) {
          st.status = '422 Unprocessable Entity'; st.ok = false; st.response = JSON.stringify({ error: 'validation failed', details: errs }, null, 2);
          S.oncall.logs.push({ id: rid, time: now, level: 'ERROR', status: '422', service: 'orderflow-stg', msg: 'POST /orders -> 422 validation failed', detail: `request_id: ${rid}\n${errs.join('\n')}` });
          S.oncall.selectedLog = S.oncall.logs.length - 1; S.verified[7] = false; saveStorage(); renderAll(); return;
        }
        st.status = '200 OK'; st.ok = true; st.response = JSON.stringify({ ok: true, env: 'staging', shipping_zip: d.shipping.zip }, null, 2);
        S.oncall.logs.push({ id: rid, time: now, level: 'INFO', status: '200', service: 'orderflow-stg', msg: 'POST /orders -> 200 staging healthy', detail: `request_id: ${rid}\n✓ Auth & schema passed.` });
        S.oncall.selectedLog = S.oncall.logs.length - 1; S.verified[7] = true; saveStorage(); showToast('✓ Staging checkout 200 OK!'); openApp('chat'); renderAll(); return;
      }
      const rid = 'req-' + (101 + S.api.logs.length);
      if (auth !== `Bearer ${V.api.token}`) {
        st.status = '401 Unauthorized'; st.ok = false; st.response = `{"error":"unauthorized","hint":"Expected Bearer ${V.api.token}"}`;
        S.api.logs.push({ id: rid, time: now, level: 'WARN', status: '401', service: 'orderflow-api', msg: 'POST /orders -> 401 unauthorized', detail: `request_id: ${rid}\nMissing/invalid Authorization header.` });
        S.api.selectedLog = S.api.logs.length - 1; S.verified[4] = false; saveStorage(); renderAll(); return;
      }
      let d = null, errs = []; try { d = JSON.parse(S.drafts.apiBody); } catch (e) { errs.push('Invalid JSON: ' + e.message); }
      if (!errs.length) {
        const c = d?.customer;
        if (!c || typeof c !== 'object' || Array.isArray(c)) errs.push('customer must be an object');
        else { if (!Number.isInteger(c.id)) errs.push('customer.id must be an integer'); if (typeof c.email !== 'string' || !c.email.trim()) errs.push('customer.email is required (string)'); }
      }
      if (errs.length) {
        st.status = '422 Unprocessable Entity'; st.ok = false; st.response = JSON.stringify({ error: 'validation failed', details: errs }, null, 2);
        S.api.logs.push({ id: rid, time: now, level: 'ERROR', status: '422', service: 'orderflow-api', msg: 'POST /orders -> 422 validation failed', detail: `request_id: ${rid}\n${errs.map(x => 'ValidationError: ' + x).join('\n')}\n  at validate_customer (src/schema.py:41)` });
        S.api.selectedLog = S.api.logs.length - 1; S.verified[4] = false; saveStorage(); renderAll(); return;
      }
      const oid = (typeof d.order_id === 'string' && d.order_id.trim()) ? d.order_id.trim() : 'A-102';
      if (!S.sql.orders.some(o => o.order_id === oid)) S.sql.orders.push({ order_id: oid, user_id: d.customer.id, status: 'queued' });
      st.status = '200 OK'; st.ok = true; st.response = JSON.stringify({ ok: true, order_id: oid, request_id: rid, db_table: 'public.orders' }, null, 2);
      S.api.logs.push({ id: rid, time: now, level: 'INFO', status: '200', service: 'orderflow-api', msg: `POST /orders -> 200 order ${oid} queued`, detail: `request_id: ${rid}\n✓ Auth & schema passed · Inserted ${oid} into public.orders (live in Supabase!)` });
      S.api.selectedLog = S.api.logs.length - 1; S.verified[4] = true; playChime('good'); saveStorage(); showToast(`✓ 200 OK · ${oid} added to public.orders!`); openApp('chat'); renderAll();
    };

    const slot = main.querySelector('#pmSlot');
    if (st.subtab === 'body') {
      const ed = makeEditor(isStg ? 'oncallBody' : 'payload', isStg ? S.drafts.oncallBody : S.drafts.apiBody, v => {
        if (isStg) { S.drafts.oncallBody = v; S.verified[7] = false; S.defenseAns[7] = {}; }
        else { S.drafts.apiBody = v; S.verified[4] = false; S.defenseAns[4] = {}; }
        saveStorage(); renderRibbon(); renderTeamChat();
      }, 130);
      ed.querySelector('textarea').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); sendReq(); } });
      slot.append(ed);
    } else {
      const tbl = document.createElement('table'); tbl.className = 'kv-tbl';
      tbl.innerHTML = '<tr><th>Key</th><th>Value</th></tr>' + hdrs.map((h, i) => `<tr><td><input data-hk="${i}" value="${esc(h.k)}"></td><td><input data-hv="${i}" value="${esc(h.v)}" placeholder="e.g. Bearer ..."></td></tr>`).join('');
      slot.append(tbl);
      tbl.addEventListener('input', e => {
        if (e.target.dataset.hk !== undefined) hdrs[Number(e.target.dataset.hk)].k = e.target.value;
        if (e.target.dataset.hv !== undefined) hdrs[Number(e.target.dataset.hv)].v = e.target.value;
        saveStorage();
        renderRibbon();
      });
    }
    main.querySelectorAll('[data-pst]').forEach(b => { b.onclick = () => { st.subtab = b.dataset.pst; renderPostman(); }; });
    main.querySelector('#pmSendBtn').onclick = sendReq;
  }

  // --- APP 5: AUTHENTIC DATADOG LOG EXPLORER (Facets + Histogram + Search) ---
  function renderDatadog() {
    const host = $('body-datadog');
    const svc = S.api.ddService || 'orderflow-api';
    const logs = svc === 'orderflow-stg' ? S.oncall.logs : S.api.logs;
    const selIdx = svc === 'orderflow-stg' ? S.oncall.selectedLog : S.api.selectedLog;
    const q = S.api.ddQuery.trim().toLowerCase();
    const errCnt = logs.filter(r => r.level === 'ERROR').length;
    const warnCnt = logs.filter(r => r.level === 'WARN').length;
    const infoCnt = logs.filter(r => r.level === 'INFO').length;
    const list = logs.map((r, i) => ({ r, i })).filter(({ r }) => (S.api.ddFilter === 'ALL' || (S.api.ddFilter === 'ERR' ? r.level !== 'INFO' : r.level === S.api.ddFilter)) && (!q || (r.msg + r.detail + r.id + r.status).toLowerCase().includes(q))).reverse();

    // Build realistic 14-bucket log volume histogram from real session logs
    const bars = Array.from({ length: 14 }, (_, idx) => {
      const sample = logs[idx % logs.length];
      const h = idx >= 14 - logs.length ? 30 : (idx % 3 === 0 ? 12 : 6);
      const cls = idx >= 14 - logs.length ? (sample.level === 'ERROR' ? 'err' : sample.level === 'WARN' ? 'warn' : 'info') : 'info';
      return `<span class="dd-bar ${cls}" style="height:${h}px" title="${sample.level} ${sample.status}"></span>`;
    }).join('');

    host.innerHTML = `<div class="dd-shell"><div class="dd-nav" data-tour="dd-nav"><div class="dd-brand">Datadog · Logs</div><div class="dd-facet-hdr">Status Facets</div><label class="dd-facet"><span><input type="radio" name="ddfl" value="ALL" ${S.api.ddFilter === 'ALL' ? 'checked' : ''}> All</span><span class="muted">${logs.length}</span></label><label class="dd-facet"><span><input type="radio" name="ddfl" value="ERROR" ${S.api.ddFilter === 'ERROR' ? 'checked' : ''}> Error</span><span style="color:#fda4af">${errCnt}</span></label><label class="dd-facet"><span><input type="radio" name="ddfl" value="WARN" ${S.api.ddFilter === 'WARN' ? 'checked' : ''}> Warn</span><span style="color:#fde68a">${warnCnt}</span></label><label class="dd-facet"><span><input type="radio" name="ddfl" value="INFO" ${S.api.ddFilter === 'INFO' ? 'checked' : ''}> Info</span><span style="color:#86efac">${infoCnt}</span></label><div class="dd-facet-hdr">Service</div><label class="dd-facet"><span><input type="radio" name="ddsvc" value="orderflow-api" ${svc === 'orderflow-api' ? 'checked' : ''}> orderflow-api</span></label><label class="dd-facet"><span><input type="radio" name="ddsvc" value="orderflow-stg" ${svc === 'orderflow-stg' ? 'checked' : ''}> orderflow-stg</span></label></div><div class="dd-main"><div class="row"><input id="ddSearchIn" class="pm-url" style="font-size:12px;padding:5px 8px" value="${esc(S.api.ddQuery)}" placeholder="Search logs (e.g. 422, email, 401, req-101)..."><span class="badge" style="white-space:nowrap">Past 15 Minutes</span></div><div class="dd-hist" aria-label="Log volume histogram">${bars}</div><div class="dd-list" data-tour="dd-list">${list.map(({ r, i }) => `<div class="dd-row ${i === selIdx ? 'sel' : ''}"><button type="button" class="dd-row-btn" data-ddi="${i}"><span>${r.time}</span><span class="dd-lvl ${r.level}">${r.level}</span><span>${r.status}</span><span>${esc(r.msg)} <span class="muted">[${r.id}]</span></span></button>${i === selIdx ? `<div class="dd-detail ${r.level === 'INFO' ? 'info' : ''}" data-tour="dd-detail">${esc(r.detail)}</div>` : ''}</div>`).join('') || '<div class="small muted" style="padding:10px">No matching logs.</div>'}</div></div></div>`;

    host.querySelectorAll('input[name="ddsvc"]').forEach(r => { r.onchange = () => { S.api.ddService = r.value; renderDatadog(); }; });
    host.querySelectorAll('input[name="ddfl"]').forEach(r => { r.onchange = () => { S.api.ddFilter = r.value; renderDatadog(); }; });
    const si = host.querySelector('#ddSearchIn');
    if (si) si.oninput = () => { S.api.ddQuery = si.value; renderDatadog(); const n = $('ddSearchIn'); if (n) { n.focus(); n.setSelectionRange(S.api.ddQuery.length, S.api.ddQuery.length); } };
    host.querySelectorAll('[data-ddi]').forEach(b => {
      b.onclick = () => {
        const idx = Number(b.dataset.ddi);
        if (svc === 'orderflow-stg') S.oncall.selectedLog = idx;
        else S.api.selectedLog = idx;
        const picked = logs[idx];
        if (picked && picked.id === 'perf-114') S.seenLogs.perf = true;
        else S.seenLogs.datadog = true;
        saveStorage();
        renderDatadog();
        renderRibbon();
      };
    });
  }

  // --- APP 6: AUTHENTIC SUPABASE STUDIO (#103 Blank Author, #106 SQL Hotfix, #116 CTE/Window) ---
  function renderSupabase() {
    const host = $('body-supabase'), sq = S.sql, isAuthor = S.mission === 2, isPerf = S.mission === 15;
    const uRows = sq.users.map(u => `<tr class="${sq.wiped ? 'wiped' : (sq.unlocked && u.id === V.user.id ? 'changed' : '')}"><td>${u.id}</td><td>${u.email === null ? 'NULL' : esc(u.email)}</td><td>${u.locked}</td></tr>`).join('');
    const sRows = sq.subs.map(s => `<tr><td>${s.user_id}</td><td>${s.plan}</td><td>${s.status}</td></tr>`).join('');
    const oRows = sq.orders.map(o => `<tr class="${o.order_id !== 'A-101' && o.order_id !== 'A-100' && o.order_id !== 'A-099' ? 'changed' : ''}"><td>${esc(o.order_id)}</td><td>${o.user_id}</td><td>${esc(o.status)}</td></tr>`).join('');

    const topTools = isAuthor
      ? '<span class="small muted">Blank-slate SQL: write <code>SELECT ... FROM orders WHERE order_id = \'...\'</code></span>'
      : isPerf
        ? '<button type="button" class="btn sm" id="sqlLoadCte">Load CTE Template</button>'
        : '<button type="button" class="btn sm" id="sqlLoadSel">Load SELECT JOIN</button><button type="button" class="btn sm" id="sqlLoadUpd">Load Unsafe Draft</button>';
    const statusBadge = isAuthor
      ? `<span class="badge ${S.author.sqlVerified ? 'good' : ''}">${S.author.sqlVerified ? '✓ Order verified in public.orders' : (S.author.postOk ? `Verify order '${S.author.createdOrderId}' with SELECT` : 'Create order in Postman first')}</span>`
      : `<span class="badge ${(isPerf ? S.verified[15] : sq.foundMaya) ? 'good' : ''}">${isPerf ? (S.verified[15] ? '✓ 14 ms CTE Verified' : 'Goal: 1 latest order per user (rn = 1)') : (sq.foundMaya ? `✓ ${V.user.name} verified (id=${V.user.id})` : 'Preview pending')}</span>`;

    host.innerHTML = `<div class="sb-shell"><div class="sb-side" data-tour="sb-side"><div class="vsc-side-hdr">Schema · public</div><div class="schema-box"><h4>users <span class="small muted">${sq.users.length} rows</span></h4><table class="data-tbl"><tr><th>id <span class="muted">PK</span></th><th>email</th><th>locked</th></tr>${uRows}</table></div><div class="schema-box"><h4>subscriptions</h4><table class="data-tbl"><tr><th>user_id <span class="muted">FK</span></th><th>plan</th><th>status</th></tr>${sRows}</table></div><div class="schema-box"><h4>orders <span class="badge info">Live</span></h4><table class="data-tbl"><tr><th>order_id</th><th>user_id</th><th>status</th></tr>${oRows}</table></div></div><div class="sb-main"><div id="sbVizHost"></div><div class="row" style="justify-content:space-between"><div class="row">${topTools}</div>${statusBadge}</div><div class="sb-ed-box" data-tour="sb-ed"><div id="sbEdSlot"></div><div class="sb-ed-foot"><span class="small muted">${S.incident ? 'Incident active — Rollback &amp; Retry in TeamChat first' : 'SQL Editor · public · Ctrl+Enter to Run'}</span><button type="button" class="btn emerald sm" id="sqlRunBtn" ${S.incident ? 'disabled title="Click Rollback &amp; Retry in TeamChat first"' : ''}>▶ Run (Ctrl+Enter)</button></div></div><div class="small muted" style="font-weight:700;letter-spacing:.05em;text-transform:uppercase">Results</div><div id="sbOutSlot" data-tour="sb-out"></div></div></div>`;
    host.querySelector('#sbVizHost').append(buildVizStrip(isAuthor ? 2 : isPerf ? 15 : 5));

    const runSql = () => {
      if (S.incident) { showToast('Resolve the active Production Incident (Rollback & Retry in TeamChat) first.'); openApp('chat'); return; }
      const activeSql = isAuthor ? S.drafts.freshSql : isPerf ? S.drafts.perfSql : S.drafts.sql;
      const res = evalSQL(activeSql);
      if (res.kind === 'err') { sq.lastResult = { type: 'bad', text: res.msg }; renderSupabase(); return; }
      if (res.kind === 'tx') { sq.lastResult = { type: 'good', text: res.msg }; renderSupabase(); return; }
      if (res.kind === 'select') {
        if (isAuthor) {
          if (!S.author.postOk) {
            sq.lastResult = { type: 'table', cols: res.cols, rows: res.rows, verifiedMaya: false, text: `Returned ${res.rows.length} row(s). First create your new order in Postman (left), then filter orders with WHERE order_id = '...'` };
            saveStorage(); renderAll(); return;
          }
          const oid = S.author.createdOrderId;
          const hit = res.rows.length === 1 && Object.values(res.rows[0]).includes(oid);
          if (hit) {
            S.author.sqlVerified = true; S.verified[2] = true; playChime('good');
            sq.lastResult = { type: 'table', cols: res.cols, rows: res.rows, verifiedMaya: true, text: `✓ Verified! Found your newly created order '${oid}' in public.orders (1 row).` };
            saveStorage(); showToast(`✓ Blank-slate JSON + SQL verified (${oid})!`); openApp('chat'); renderAll(); return;
          }
          sq.lastResult = { type: 'table', cols: res.cols, rows: res.rows, verifiedMaya: false, text: `Returned ${res.rows.length} row(s). Filter specifically for your new order: SELECT order_id, user_id, status FROM orders WHERE order_id = '${oid}';` };
          saveStorage(); renderAll(); return;
        }
        if (isPerf) {
          const perf = evalPerfSql(activeSql, res, S.sql.orders);
          if (perf.ok) {
            S.verified[15] = true;
            playChime('good');
            sq.lastResult = { type: 'table', cols: res.cols, rows: res.rows, verifiedMaya: true, text: `✓ Query ran in 14 ms (down from 3,840 ms N+1)! Returned ${res.rows.length} latest order(s) (1 per user).` };
            saveStorage(); showToast('✓ N+1 eliminated — 14 ms query verified!'); openApp('chat'); renderAll(); return;
          }
          sq.lastResult = { type: 'table', cols: res.cols, rows: res.rows, verifiedMaya: false, text: perf.usesSetBased ? `Returned ${res.rows.length} row(s). Filter the outer SELECT with WHERE rn = 1 to return exactly 1 latest order per user (${perf.expectedCount} rows).` : `Returned ${res.rows.length} row(s). Use WITH ... AS (SELECT ..., ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY order_id DESC) AS rn FROM orders) SELECT ... WHERE rn = 1;` };
          saveStorage(); renderAll(); return;
        }
        if (res.verifiedMaya) { sq.foundMaya = true; showToast(`✓ ${V.user.name} verified (id = ${V.user.id})!`); }
        sq.lastResult = { type: 'table', cols: res.cols, rows: res.rows, verifiedMaya: res.verifiedMaya, text: res.verifiedMaya ? `✓ Verified: 1 row (user_id=${V.user.id}, ${V.user.email}, active). Now run scoped UPDATE.` : `Returned ${res.rows.length} row(s).` };
        saveStorage(); renderAll(); return;
      }
      if (res.kind === 'incident') {
        if (res.wipeAll) { sq.wiped = true; sq.users.forEach(u => { u.email = null; u.locked = false; }); }
        sq.lastResult = { type: 'bad', text: '✗ ' + res.msg };
        triggerIncident(res.msg); return;
      }
      if (res.kind === 'update_ok') {
        const u = sq.users.find(x => x.id === V.user.id); if (u) u.locked = false;
        sq.unlocked = true; sq.lastResult = { type: 'good', text: res.msg }; S.verified[5] = true;
        saveStorage(); showToast(`✓ ${V.user.name} unlocked cleanly!`); openApp('chat'); renderAll();
      }
    };

    const sqlEd = makeEditor('sqlInput', isAuthor ? S.drafts.freshSql : isPerf ? S.drafts.perfSql : S.drafts.sql, v => { if (isAuthor) S.drafts.freshSql = v; else if (isPerf) S.drafts.perfSql = v; else S.drafts.sql = v; saveStorage(); }, 135);
    if (isAuthor) sqlEd.querySelector('textarea').placeholder = "SELECT order_id, user_id, status\nFROM orders\nWHERE order_id = '...';";
    sqlEd.querySelector('textarea').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runSql(); } });
    host.querySelector('#sbEdSlot').append(sqlEd);
    const r = sq.lastResult, out = host.querySelector('#sbOutSlot');
    if (r.type === 'table') {
      out.innerHTML = `<div class="fb ${r.verifiedMaya ? 'fb-good' : ''}" style="margin-top:0;margin-bottom:6px">${esc(r.text)}</div><table class="data-tbl"><tr>${r.cols.map(c => `<th>${c}</th>`).join('')}</tr>${r.rows.length ? r.rows.map(rw => '<tr>' + r.cols.map(c => `<td>${rw[c] === null ? 'NULL' : esc(rw[c])}</td>`).join('') + '</tr>').join('') : `<tr><td colspan="${r.cols.length}" class="muted">(0 rows)</td></tr>`}</table>`;
    } else {
      out.innerHTML = `<div class="fb ${r.type === 'good' ? 'fb-good' : r.type === 'bad' ? 'fb-bad' : ''}" style="margin-top:0">${esc(r.text)}</div>`;
    }
    const lbCte = host.querySelector('#sqlLoadCte');
    if (lbCte) lbCte.onclick = () => { S.drafts.perfSql = DEFAULT_DRAFTS.perfSql; renderSupabase(); };
    const lbSel = host.querySelector('#sqlLoadSel');
    if (lbSel) lbSel.onclick = () => { S.drafts.sql = DEFAULT_DRAFTS.sql; renderSupabase(); };
    const lbUpd = host.querySelector('#sqlLoadUpd');
    if (lbUpd) lbUpd.onclick = () => { S.drafts.sql = 'UPDATE users SET email = NULL, locked = false;'; renderSupabase(); };
    host.querySelector('#sqlRunBtn').onclick = runSql;
  }

  // --- APP 7: MULTI-TAB BROWSER (GitHub PR #184 + GitHub Actions CI #111 + OrderFlow Web + Chrome DevTools F12 #109) ---
  function runSimulatedCI() {
    const res = evalCIYaml(S.drafts.ciYaml);
    S.browser.ciRuns++;
    S.browser.ciLogs = [
      { name: 'Checkout repository (actions/checkout@v4)', ok: res.hasCheckout, log: res.hasCheckout ? '✓ Synced orderflow/backend @ HEAD (ubuntu-latest)' : '✗ actions/checkout@v4 missing' },
      { name: 'Setup Python 3.12 (actions/setup-python@v5)', ok: res.hasPy, log: res.hasPy ? '✓ Python 3.12.4 ready (clean environment — 0 local packages pre-installed)' : '✗ actions/setup-python missing' },
      { name: 'Install dependencies (pip install -r requirements.txt)', ok: res.hasInstallBeforeTest, log: res.hasInstallBeforeTest ? '✓ Successfully installed flask-3.0.3 pytest-8.2.0 requests-2.31.0' : '✗ SKIPPED / MISSING! Run pip install -r requirements.txt before pytest.' },
      { name: 'Run pytest -q', ok: res.ok, log: !res.hasInstallBeforeTest ? 'Traceback:\n  /bin/sh: 1: pytest: not found\n  ModuleNotFoundError: No module named \'pytest\'\nError: Process completed with exit code 127.' : !res.hasToken ? `FAILED tests/test_config.py::test_env\n  KeyError: '${V.docker.env}'\nHint: Add env:\n  ${V.docker.env}: ci-test-token\nError: Process completed with exit code 1.` : `✓ 4 passed in 0.42s (${V.docker.env} set, clean runner verified!)\nExit code 0.` }
    ];
    playChime(res.ok ? 'good' : 'bad');
    if (res.ok) {
      S.verified[12] = true;
      showToast('✓ GitHub Actions CI pipeline GREEN!');
      openApp('chat');
    }
    saveStorage(); renderAll();
  }

  function renderGitHub() {
    const host = $('body-github'), pr = S.pr, br = S.browser;
    const urls = {
      pr: 'https://github.local/orderflow/backend/pull/184',
      ci: 'https://github.local/orderflow/backend/actions/runs/9184',
      web: 'http://shop.orderflow.local:3000/checkout'
    };
    const chromeTabs = `<div class="br-tabs" data-tour="gh-brtabs"><button type="button" class="br-tab ${br.tab === 'pr' ? 'active' : ''}" data-brt="pr">🐙 GitHub · PR #184</button><button type="button" class="br-tab ${br.tab === 'ci' ? 'active' : ''}" data-brt="ci">⚙ Actions · CI Run #9184</button><button type="button" class="br-tab ${br.tab === 'web' ? 'active' : ''}" data-brt="web">🛒 OrderFlow Web + DevTools (F12)</button></div><div class="gh-browser"><span>← → ↻</span><span class="gh-addr">🔒 ${urls[br.tab]}</span></div>`;

    if (br.tab === 'web') {
      const st = evalCorsWeb(S.drafts.corsConfig, S.drafts.webCheckout);
      host.innerHTML = `${chromeTabs}<div class="web-stage" data-tour="gh-stage"><div class="web-card"><div class="row" style="justify-content:space-between;margin-bottom:6px"><b>OrderFlow Checkout · Live Web UI</b><span class="badge ${S.verified[10] ? 'good' : 'info'}">${S.verified[10] ? '✓ Order Confirmed' : 'Origin :3000'}</span></div><div class="small muted" style="margin-bottom:8px">Item: Pro Mechanical Keyboard ($149) · Caller: http://shop.orderflow.local:3000</div><div class="row"><button type="button" class="btn primary sm" id="webPlaceBtn">Place Test Order (fetch POST)</button><button type="button" class="btn sm" id="webFixBtn">Open VS Code →</button></div></div></div><div class="dt-panel"><div class="dt-hdr" data-tour="gh-tabs"><span class="small muted" style="margin-right:6px">DevTools (F12)</span><button type="button" class="dt-tab ${br.dtTab === 'console' ? 'active' : ''}" data-dtt="console">Console (${br.webConsole.length})</button><button type="button" class="dt-tab ${br.dtTab === 'network' ? 'active' : ''}" data-dtt="network">Network (${br.webNet.length})</button></div><div class="dt-body" id="dtBody"></div></div>`;
      const dtb = host.querySelector('#dtBody');
      if (br.dtTab === 'console') {
        dtb.innerHTML = br.webConsole.length ? br.webConsole.map(c => `<div class="${c.ok ? 'dt-ok' : 'dt-err'}">${esc(c.txt)}</div>`).join('') : '<div class="muted">Click "Place Test Order" above to inspect live Chrome Console errors.</div>';
      } else {
        dtb.innerHTML = br.webNet.length ? `<table class="data-tbl"><tr><th>Name</th><th>Status</th><th>Type</th><th>Response / Header</th></tr>${br.webNet.map(n => `<tr><td>${esc(n.url)}</td><td><span class="badge ${n.ok ? 'good' : 'bad'}">${esc(n.status)}</span></td><td>${esc(n.type)}</td><td>${esc(n.detail)}</td></tr>`).join('')}</table>` : '<div class="muted">No network requests captured yet. Click "Place Test Order".</div>';
      }
      host.querySelectorAll('[data-brt]').forEach(b => { b.onclick = () => { br.tab = b.dataset.brt; renderGitHub(); }; });
      host.querySelectorAll('[data-dtt]').forEach(b => { b.onclick = () => { br.dtTab = b.dataset.dtt; renderGitHub(); }; });
      host.querySelector('#webFixBtn').onclick = () => { S.vscFile = !st.corsOk ? 'src/cors_config.py' : 'web/checkout.js'; openApp('vscode', 'right'); };
      host.querySelector('#webPlaceBtn').onclick = () => {
        br.webAttempted = true;
        const cur = evalCorsWeb(S.drafts.corsConfig, S.drafts.webCheckout);
        if (!cur.corsOk) {
          br.webConsole = [{ ok: false, txt: `Access to fetch at '${cur.url || `http://localhost:${V.docker.freePort}/api/v1/ordres`}' from origin 'http://shop.orderflow.local:3000' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header matches origin.\n  Fix: add "http://shop.orderflow.local:3000" to ALLOWED_ORIGINS in src/cors_config.py.` }];
          br.webNet = [{ url: cur.url || '/api/v1/ordres', status: 'CORS error', type: 'fetch', ok: false, detail: 'Blocked by browser preflight (Access-Control-Allow-Origin mismatch)' }];
          playChime('bad');
        } else if (!cur.pathOk) {
          br.webConsole = [{ ok: false, txt: `POST ${cur.url} 404 (Not Found)\nUncaught (in promise) SyntaxError: Unexpected token '<', "<html><h1>404"... is not valid JSON\n  at submitOrder (web/checkout.js:8) — check URL typo (/ordres -> /orders)!` }];
          br.webNet = [{ url: cur.url, status: '404 Not Found', type: 'text/html', ok: false, detail: '<html><h1>404 Not Found</h1></html> (HTML instead of JSON!)' }];
          playChime('bad');
        } else {
          br.webConsole = [{ ok: true, txt: `✓ POST ${cur.url} -> 200 OK · Access-Control-Allow-Origin: http://shop.orderflow.local:3000\n✓ JSON parsed: {"ok": true, "order_id": "W-209"}` }];
          br.webNet = [{ url: cur.url, status: '200 OK', type: 'application/json', ok: true, detail: '{"ok":true,"order_id":"W-209"} (CORS + JSON clean!)' }];
          S.verified[10] = true; playChime('good'); showToast('✓ Browser Checkout 200 OK (CORS + Path fixed)!'); openApp('chat');
        }
        saveStorage(); renderAll();
      };
      return;
    }

    if (br.tab === 'ci') {
      if (!br.ciLogs) {
        const initRes = evalCIYaml(S.drafts.ciYaml);
        br.ciLogs = [
          { name: 'Checkout repository (actions/checkout@v4)', ok: initRes.hasCheckout, log: '✓ Synced orderflow/backend @ HEAD (ubuntu-latest)' },
          { name: 'Setup Python 3.12 (actions/setup-python@v5)', ok: initRes.hasPy, log: '✓ Python 3.12.4 ready (clean environment)' },
          { name: 'Install dependencies (pip install -r requirements.txt)', ok: initRes.hasInstallBeforeTest, log: initRes.hasInstallBeforeTest ? '✓ Installed dependencies' : '✗ MISSING STEP: requirements.txt was never installed on the CI runner!' },
          { name: 'Run pytest -q', ok: initRes.ok, log: initRes.ok ? '✓ 4 passed' : `/bin/sh: 1: pytest: not found (ModuleNotFoundError) · Also check ${V.docker.env} env!` }
        ];
      }
      const allGreen = br.ciLogs.every(x => x.ok);
      host.innerHTML = `${chromeTabs}<div class="gh-topbar" data-tour="gh-tabs"><b>orderflow / backend</b><span class="muted">› Actions › OrderFlow CI #9184</span></div><div class="gh-content" data-tour="gh-stage"><div class="row" style="justify-content:space-between;margin-bottom:10px"><div class="row"><span class="badge ${allGreen ? 'good' : 'bad'}">${allGreen ? '✓ Passing' : '✗ Failed'}</span><b>Job: test (ubuntu-latest)</b></div><div class="row"><button type="button" class="btn sm" id="ciEditBtn">Edit ci.yml →</button><button type="button" class="btn ghgreen sm" id="ciRerunBtn">▶ Re-run CI Pipeline</button></div></div>${br.ciLogs.map((s, i) => `<details class="ci-step" ${!s.ok || i === 3 ? 'open' : ''}><summary><span>${s.ok ? '✓' : '✗'} ${esc(s.name)}</span><span class="badge ${s.ok ? 'good' : 'bad'}">${s.ok ? '0s' : 'Failed'}</span></summary><pre>${esc(s.log)}</pre></details>`).join('')}</div>`;
      host.querySelectorAll('[data-brt]').forEach(b => { b.onclick = () => { br.tab = b.dataset.brt; renderGitHub(); }; });
      host.querySelector('#ciEditBtn').onclick = () => { S.vscFile = '.github/workflows/ci.yml'; openApp('vscode', 'right'); };
      host.querySelector('#ciRerunBtn').onclick = runSimulatedCI;
      return;
    }

    const same = pr.pushed === S.drafts.python;
    const okTest = pr.pytestPassed && pr.testedCode === S.drafts.python && pr.testedTestCode === S.drafts.testCart;
    const checksOk = same && okTest && !/<<<<<<<|=======|>>>>>>>/.test(pr.pushed);
    const rows = diffLines(REPO_FILES['src/cart.py'], pr.pushed);
    const adds = rows.filter(x => x.type === 'add').length, dels = rows.filter(x => x.type === 'del').length;

    const tabCounts = { Conversation: '', 'Files changed': '1', Checks: checksOk ? '4' : '1', 'AI Brief Lab': '' };
    host.innerHTML = `${chromeTabs}<div class="gh-topbar"><b>orderflow / backend</b><span class="muted">› Pull requests › #184</span></div><div class="gh-content"><div class="row" style="justify-content:space-between"><h3 style="margin:0;font-size:17px;color:#f0f6fc">Fix cart item isolation <span class="muted">#184</span></h3><span class="badge ${pr.merged ? 'purple' : 'good'}">${pr.merged ? '⎇ Merged' : '● Open'}</span></div><div class="small muted" style="margin-top:3px"><b>agent</b> wants to merge 1 commit into <code>main</code> from <code>feature/cart</code></div><div class="gh-tabs" data-tour="gh-tabs">${['Conversation', 'Files changed', 'Checks', 'AI Brief Lab'].map(t => `<button type="button" class="gh-tab ${pr.ghTab === t ? 'active' : ''}" data-ght="${t}">${t}${tabCounts[t] ? `<span class="gh-cnt">${tabCounts[t]}</span>` : ''}</button>`).join('')}</div><div class="gh-pr-grid"><div id="ghSlot" data-tour="gh-stage"></div><aside class="gh-meta-side"><div class="gh-meta-sec"><div class="small muted">Reviewers</div><div style="margin-top:3px">You (${esc(pr.review)})</div></div><div class="gh-meta-sec"><div class="small muted">Assignees</div><div style="margin-top:3px">@ravi · @agent</div></div><div class="gh-meta-sec"><div class="small muted">Labels</div><div class="row" style="margin-top:4px"><span class="badge bad" style="font-size:10.5px">bug</span><span class="badge purple" style="font-size:10.5px">ai-pr</span></div></div><div class="gh-meta-sec" style="border-bottom:0"><div class="small muted">Linked Ticket</div><div style="margin-top:3px;color:#79c0ff">#105 Cart leak</div></div></aside></div></div>`;
    host.querySelectorAll('[data-brt]').forEach(b => { b.onclick = () => { br.tab = b.dataset.brt; renderGitHub(); }; });
    const slot = host.querySelector('#ghSlot');

    if (pr.ghTab === 'Conversation') {
      slot.innerHTML = `<div class="gh-card"><b>agent</b> <span class="muted">commented:</span><p style="margin:5px 0">"Conflict resolved. Tests pass. Ready to merge."</p><div class="small muted">Audit Files changed &amp; tests/test_cart.py before trusting this claim.</div></div><div class="gh-card"><div class="row" style="margin-bottom:8px">${/<<<<<<<|=======|>>>>>>>/.test(pr.pushed) ? '<span class="badge bad">✗ Conflict markers</span>' : '<span class="badge good">✓ No conflict markers</span>'}${checksOk ? '<span class="badge good">✓ 4/4 checks match pushed code</span>' : '<span class="badge warn">○ Push 4/4 tested code</span>'}<span class="badge">Review: ${esc(pr.review)}</span></div><div class="row">${pr.merged ? '<span class="badge purple">✓ Merged into main</span>' + (same ? '' : '<button type="button" class="btn sm" data-gha="restore">Restore merged snapshot</button>') : '<button type="button" class="btn ghgreen sm" data-gha="merge">Merge pull request</button>' + (pr.pendingMerge ? '<button type="button" class="btn primary sm" data-gha="confirm">Confirm merge</button>' : '')}</div></div>`;
    } else if (pr.ghTab === 'Files changed') {
      const sqs = '<span class="diff-sq" style="background:#3fb950"></span>'.repeat(Math.min(3, adds)) + '<span class="diff-sq" style="background:#f85149"></span>'.repeat(Math.min(3, dels));
      slot.innerHTML = `<div class="gh-card"><div class="row" style="justify-content:space-between;margin-bottom:6px"><div class="row"><b>src/cart.py</b><span class="diff-stat"><span style="color:#3fb950">+${adds}</span><span style="color:#f85149;margin-right:3px">-${dels}</span>${sqs}</span></div><span class="small muted">${same ? 'Synced · click lines to flag' : 'Unpushed VS Code edits'}</span></div><div style="overflow:auto;margin-bottom:8px"><table class="diff-tbl">${rows.map((r, i) => r.type === 'hunk' ? `<tr class="diff-hunk"><td class="diff-ln"></td><td class="diff-ln"></td><td>${esc(r.text)}</td></tr>` : `<tr class="${r.type === 'del' ? 'diff-del' : r.type === 'add' ? 'diff-add' : ''} clickable ${pr.diffFlags[i] ? 'flagged' : ''}" data-dl="${i}"><td class="diff-ln">${r.l1 || ''}</td><td class="diff-ln">${r.l2 || ''}</td><td>${esc(r.text)}</td></tr>${pr.diffFlags[i] ? `<tr class="diff-note"><td colspan="3">🚩 ${esc(pr.diffFlags[i])}</td></tr>` : ''}`).join('')}</table></div><div class="row"><button type="button" class="btn primary sm" data-gha="push">Push local edit</button>${pr.merged && !same ? '<button type="button" class="btn sm" data-gha="restore">Restore merged</button>' : ''}<button type="button" class="btn sm" data-gha="changes">Request changes</button><button type="button" class="btn ghgreen sm" data-gha="approve">Approve</button></div></div>`;
      slot.querySelectorAll('[data-dl]').forEach(tr => {
        tr.onclick = () => {
          const i = Number(tr.dataset.dl), tx = rows[i]?.text || '';
          if (pr.diffFlags[i]) delete pr.diffFlags[i];
          else if (/items\s*=\s*\[\]/.test(tx)) pr.diffFlags[i] = 'Good catch! Mutable default list leaks state across calls.';
          else if (/<<<<<<<|=======|>>>>>>>/.test(tx)) pr.diffFlags[i] = 'Good catch! Unresolved conflict marker breaks Python.';
          else pr.diffFlags[i] = 'Flagged for review—verify against tests/test_cart.py.';
          renderGitHub();
        };
      });
    } else if (pr.ghTab === 'Checks') {
      slot.innerHTML = `<div class="gh-card"><b>Simulated CI · Behavioral Pytest</b><p style="margin:6px 0">${checksOk ? '<span class="badge good">✓ 4/4 passed (including 2nd-call &amp; explicit-list tests)</span>' : '<span class="badge bad">✗ No passing 4/4 check for current pushed code</span>'}</p></div>`;
    } else {
      const c = pr.aiChecks;
      slot.innerHTML = `<div class="gh-card"><b>1 / Scope the AI brief</b><div class="plain-tip">Plain English: Give AI clear rules (what to fix, which files to touch, what to test) and always keep a human in charge of merging.</div><div style="display:grid;gap:5px;margin:7px 0;font-size:12.5px"><label><input type="checkbox" data-ac="beh" ${c.beh ? 'checked' : ''}> Resolve conflicts &amp; keep <code>add_item</code> calls independent.</label><label><input type="checkbox" data-ac="files" ${c.files ? 'checked' : ''}> Limit to <code>src/cart.py</code> &amp; tests.</label><label><input type="checkbox" data-ac="tests" ${c.tests ? 'checked' : ''}> Check repeated calls &amp; report results.</label><label><input type="checkbox" data-ac="human" ${c.human ? 'checked' : ''}> Leave merge/deploy to human review.</label><label><input type="checkbox" data-ac="broad" ${c.broad ? 'checked' : ''}> Rewrite the entire repo.</label><label><input type="checkbox" data-ac="auto" ${c.auto ? 'checked' : ''}> Auto-deploy if confident.</label></div><button type="button" class="btn primary sm" id="aiChk">Check brief</button><div class="fb ${pr.aiBriefPassed ? 'fb-good' : pr.aiFeedback ? 'fb-bad' : ''}">${esc(pr.aiFeedback)}</div>${pr.aiBriefPassed ? `<p style="margin:8px 0 5px"><b>2 / Agent says "Tests pass, merge it." Next?</b></p><div class="row"><button type="button" class="btn sm" id="aiMrg">Merge on claim</button><button type="button" class="btn sm" id="aiRev">Inspect diff &amp; run tests</button></div><div class="fb ${pr.aiReviewPassed ? 'fb-good' : pr.aiReviewFeedback ? 'fb-bad' : ''}">${esc(pr.aiReviewFeedback)}</div>` : ''}</div>`;
      slot.querySelectorAll('[data-ac]').forEach(ch => { ch.onchange = () => { pr.aiChecks[ch.dataset.ac] = ch.checked; }; });
      slot.querySelector('#aiChk').onclick = () => {
        pr.aiReviewPassed = false; pr.aiReviewFeedback = '';
        if (c.broad || c.auto) { pr.aiBriefPassed = false; pr.aiFeedback = '✗ Uncheck broad rewrite / auto-deploy.'; }
        else if (!c.beh || !c.files || !c.tests || !c.human) { pr.aiBriefPassed = false; pr.aiFeedback = '✗ Select behavior, files, tests, and human boundary.'; }
        else { pr.aiBriefPassed = true; pr.aiFeedback = '✓ Good bounded brief! Now evaluate the claim.'; }
        renderGitHub();
      };
      const am = slot.querySelector('#aiMrg'); if (am) am.onclick = () => { pr.aiReviewPassed = false; pr.aiReviewFeedback = '✗ Never merge on an unverified claim.'; renderGitHub(); };
      const ar = slot.querySelector('#aiRev'); if (ar) ar.onclick = () => { pr.aiReviewPassed = true; pr.aiReviewFeedback = '✓ Inspect diff & run pytest in VS Code first.'; renderGitHub(); };
    }
    if (pr.ghNotice) slot.innerHTML += `<div class="fb ${pr.ghNotice.startsWith('✓') ? 'fb-good' : pr.ghNotice.startsWith('✗') ? 'fb-bad' : ''}">${esc(pr.ghNotice)}</div>`;

    host.querySelectorAll('[data-ght]').forEach(b => { b.onclick = () => { pr.ghTab = b.dataset.ght; if (pr.ghTab === 'Files changed') { pr.seenDiff = true; saveStorage(); } pr.ghNotice = ''; renderGitHub(); renderRibbon(); }; });
    host.querySelectorAll('[data-gha]').forEach(b => {
      b.onclick = () => {
        const a = b.dataset.gha;
        if (a === 'push') { if (pr.merged) pr.ghNotice = '✗ Already merged.'; else { pr.pushed = S.drafts.python; pr.seenDiff = true; pr.review = 'none'; pr.pendingMerge = false; pr.diffFlags = {}; pr.ghNotice = '✓ Pushed local src/cart.py.'; } }
        else if (a === 'restore') { S.drafts.python = pr.pushed; pr.pytestPassed = false; pr.ghNotice = '✓ Restored merged snapshot. Rerun Pytest.'; }
        else if (a === 'changes') { pr.review = 'changes requested'; pr.pendingMerge = false; pr.ghNotice = 'Changes requested.'; }
        else if (a === 'approve') { if (pr.seenDiff && checksOk) { pr.review = 'approved'; pr.ghNotice = '✓ Approved! Switch to Conversation to merge.'; } else pr.ghNotice = '✗ Pass 4/4 pytest, push, and inspect diff first.'; }
        else if (a === 'merge') { if (checksOk && pr.review === 'approved') { pr.pendingMerge = true; pr.ghNotice = 'Click Confirm merge.'; } else pr.ghNotice = '✗ Push tested code & approve first.'; }
        else if (a === 'confirm') { if (pr.pendingMerge && checksOk && pr.review === 'approved') { pr.merged = true; pr.pendingMerge = false; pr.ghNotice = '✓ Merged into main! Now click Deploy PR in VS Code.'; showToast('✓ PR #184 merged!'); } }
        saveStorage(); renderAll();
      };
    });
  }

  // --- APP 8: WINDOWS TERMINAL (Tab Strip + Diagnostics #108 + Prod Revert #110 + Secret/Package Check #112) ---
  function renderTerminalApp() {
    const host = $('body-terminal');
    const isProd = S.mission === 9, isSec = S.mission === 11;
    const useGhost = SHIFT_SEED === 0;
    const log = isProd ? S.triage.log : isSec ? S.secrets.log : S.oncall.diagLog;
    const prompt = isProd ? 'PS C:\\prod\\orderflow>' : isSec ? 'PS C:\\work\\orderflow>' : 'PS C:\\oncall>';
    const expected = isProd
      ? (!S.triage.inspectedLog ? 'git log --oneline' : !S.triage.reverted ? `git revert ${V.git.sha}` : '')
      : isSec
        ? (!S.secrets.checkedGit ? 'git status' : 'pip check')
        : (!S.oncall.diagDone.dns ? 'nslookup staging.orderflow.local' : !S.oncall.diagDone.tcp ? `Test-NetConnection staging.orderflow.local -Port ${V.docker.freePort}` : 'cat .env.example');
    const chips = isProd ? ['git log --oneline', 'git diff HEAD~1', `git revert ${V.git.sha}`, 'git status'] : isSec ? ['git status', 'pip check'] : ['ipconfig', 'nslookup staging.orderflow.local', `Test-NetConnection staging.orderflow.local -Port ${V.docker.freePort}`, 'cat .env.example'];

    host.innerHTML = `<div style="display:flex;flex-direction:column;flex:1;background:#0c0c0c"><div class="wt-tabs"><span class="wt-tab"><span>&gt;_</span><span>Windows PowerShell</span><span class="muted">×</span></span><span class="small muted" style="padding:0 6px">+</span></div><div id="wtVizHost"></div><div class="term-hdr" data-tour="wt-hdr"><span>${isProd ? 'Prod Recovery (main)' : isSec ? 'Pre-Push Secret & Package Audit' : 'Staging Network Diagnostics'}</span>${isProd ? '<button type="button" class="btn good sm" id="trVerifyBtn">Verify Prod Checkout</button>' : isSec ? '<button type="button" class="btn good sm" id="secVerifyBtn">Verify Pre-Push Hygiene</button>' : '<span class="small muted">Simulated · no real network</span>'}</div><pre class="term-out" id="wtOut" data-tour="wt-out" style="flex:1;height:auto"></pre><div class="term-in-wrap" data-tour="wt-in"><span class="term-prompt">${prompt}</span><div class="ghost-box" id="wtGb"><div class="ghost-layer" id="wtGl">${useGhost ? esc(expected) : ''}</div><input id="wtIn" class="ghost-in" type="text" autocomplete="off" spellcheck="false" aria-label="Windows Terminal command" placeholder="${useGhost ? '' : 'Type command (Shift #2+ Recall Mode)...'}"></div>${expected && useGhost ? '<button type="button" class="tab-hint" id="wtTabFill" title="Complete command (Tab)">Tab ↹</button>' : ''}<button type="button" class="btn primary sm" id="wtRun">Run</button></div><details class="quick-drawer"><summary>Stuck? Quick insert ▸</summary><div class="row" style="margin-top:5px">${chips.map(c => `<button type="button" class="btn sm" data-wtc="${esc(c)}">${esc(c)}</button>`).join('')}</div></details></div>`;
    host.querySelector('#wtVizHost').append(buildVizStrip(isProd ? 9 : isSec ? 11 : 7));
    const out = host.querySelector('#wtOut'); out.textContent = log.join('\n'); requestAnimationFrame(() => { out.scrollTop = out.scrollHeight; });
    const inp = host.querySelector('#wtIn'), gl = host.querySelector('#wtGl'), gb = host.querySelector('#wtGb');
    const sync = () => {
      const v = inp.value;
      if (!expected || !useGhost) { gl.textContent = ''; gb.className = 'ghost-box'; return; }
      if (!v) { gl.textContent = expected; gb.className = 'ghost-box'; return; }
      if (expected.toLowerCase().startsWith(v.toLowerCase())) { gl.textContent = v + expected.slice(v.length); gb.className = 'ghost-box match'; }
      else { gl.textContent = ''; gb.className = 'ghost-box typo'; }
    };
    inp.addEventListener('input', sync);
    const wtf = host.querySelector('#wtTabFill');
    if (wtf) wtf.onclick = () => { inp.value = expected; sync(); inp.focus(); };
    const run = () => {
      const raw = inp.value.trim();
      if (!raw) {
        showToast(useGhost && expected ? 'Type the command (or press Tab ↹ to autocomplete) before clicking Run.' : 'Type a command before clicking Run.');
        inp.focus();
        return;
      }
      const low = raw.replace(/\s+/g, ' ').toLowerCase();
      log.push(`${prompt} ${raw}`);
      if (isProd) {
        if (low === 'git log --oneline' || low === 'git log') { S.triage.inspectedLog = true; log.push(S.triage.reverted ? `${V.git.rev} Revert "Optimize tax divisor" (HEAD -> main)\n${V.git.full} Optimize tax divisor` : `${V.git.full} Optimize tax divisor (HEAD -> main)\n81d02b1 Merge PR #184 Fix cart item isolation`); }
        else if (low === 'git diff head~1' || low === `git show ${V.git.sha}`) { S.triage.inspectedLog = true; log.push('- return round(subtotal * rate, 2)\n+ return round(subtotal / (rate - rate), 2)  # ZeroDivisionError!'); }
        else if (/^git\s+reset\s+--hard\b/.test(low)) log.push(`✗ BLOCKED (Unsafe on shared main!): rewrites shared history. Use: git revert ${V.git.sha}`);
        else if (new RegExp(`^git\\s+revert\\s+${V.git.sha}[0-9a-f]?$`).test(low)) { S.triage.reverted = true; playChime('good'); log.push(`✓ [main ${V.git.rev}] Revert "Optimize tax divisor"\nClick Verify Prod Checkout above!`); showToast('✓ Safe git revert committed!'); }
        else if (low === 'git status') log.push('On branch main — working tree clean');
        else log.push(`✗ Try: git log --oneline | git diff HEAD~1 | git revert ${V.git.sha}`);
      } else if (isSec) {
        const st = evalSecretsAndPkg(S.drafts.gitignore, S.drafts.requirements);
        if (low === 'git status') {
          S.secrets.checkedGit = true;
          log.push(st.envIgnored ? `On branch ${V.branch}\nmodified: .gitignore, requirements.txt\n✓ .env is safely ignored (zero secrets staged!)` : `On branch ${V.branch}\nUntracked files:\n  .env   <-- DANGER! Contains STRIPE_LIVE_KEY! Add .env to .gitignore!`);
        } else if (low === 'pip check' || low.startsWith('pip install')) {
          S.secrets.checkedPip = true;
          log.push(st.pkgOk ? '✓ All packages verified: flask==3.0.3, pytest==8.2.0, requests==2.31.0 (0 typosquats!)' : '✗ WARNING: "reqeusts==2.31.0" flagged as suspected typosquatted/AI-hallucinated package! Fix to requests==2.31.0.');
        } else log.push('✗ Try: git status | pip check');
      } else {
        if (low === 'ipconfig' || low === 'ipconfig /all') { S.oncall.diagDone.ip = true; log.push('IPv4: 192.0.2.10 /24 · Gateway: 192.0.2.1 · DNS: 192.0.2.53'); }
        else if (low === 'nslookup staging.orderflow.local') { S.oncall.diagDone.dns = true; log.push('Name: staging.orderflow.local · Address: 192.0.2.25 (✓ DNS OK)'); }
        else if (low === `test-netconnection staging.orderflow.local -port ${V.docker.freePort}`) { S.oncall.diagDone.tcp = true; log.push(`RemotePort: ${V.docker.freePort} · TcpTestSucceeded: True (✓ Port reachable — inspect Datadog!)`); }
        else if (low === 'cat .env.example') log.push(REPO_FILES['.env.example'].trim());
        else log.push(`✗ Try: ipconfig | nslookup staging.orderflow.local | Test-NetConnection staging.orderflow.local -Port ${V.docker.freePort} | cat .env.example`);
      }
      inp.value = ''; saveStorage(); renderAll();
    };
    host.querySelector('#wtRun').onclick = run;
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); run(); }
      else if (e.key === 'Tab' && useGhost && expected && inp.value.trim() !== expected) { e.preventDefault(); inp.value = expected; sync(); }
    });
    host.querySelectorAll('[data-wtc]').forEach(b => { b.onclick = () => { inp.value = b.dataset.wtc; sync(); inp.focus(); }; });
    const vb = host.querySelector('#trVerifyBtn');
    if (vb) vb.onclick = () => {
      if (S.triage.pickedAlert !== 'p1') { log.push('✗ Prioritize Alert B (P1) in TeamChat first.'); renderTerminalApp(); return; }
      if (!S.triage.reverted) { log.push(`✗ POST /orders -> 500 ZeroDivisionError. Run git revert ${V.git.sha} first!`); renderTerminalApp(); return; }
      S.triage.prodHealthy = true; S.verified[9] = true; playChime('good'); log.push('✓ POST /orders -> 200 OK · Prod checkout recovered!'); saveStorage(); showToast('✓ Prod checkout 200 OK!'); openApp('chat'); renderAll();
    };
    const sb = host.querySelector('#secVerifyBtn');
    if (sb) sb.onclick = () => {
      const st = evalSecretsAndPkg(S.drafts.gitignore, S.drafts.requirements);
      if (!st.envIgnored) { log.push('✗ Blocked: .env is still NOT listed in .gitignore!'); playChime('bad'); renderTerminalApp(); return; }
      if (!st.pkgOk) { log.push('✗ Blocked: requirements.txt still contains typosquatted "reqeusts" (or missing requests/flask/pytest).'); playChime('bad'); renderTerminalApp(); return; }
      S.verified[11] = true; playChime('good'); log.push('✓ Pre-push security audit PASSED! .env ignored & dependencies clean.'); saveStorage(); showToast('✓ Pre-push security audit passed!'); openApp('chat'); renderAll();
    };
  }

