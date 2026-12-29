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
    const mt = $('modeToggleBtn');
    if (mt) {
      mt.textContent = S.blindMode ? '⚡ Blind Exam' : 'Guided';
      mt.className = 'btn sm ' + (S.blindMode ? 'blind-on' : 'ghost');
      mt.setAttribute('aria-pressed', String(S.blindMode));
    }

    // Sync progressive desktop unlocks, live notification dots, Mission Bar & Narrow Tab Bar
    syncProgressiveDesktop(false);
    renderMissionBar();
    renderNarrowTabs();
  }

  function isNarrowViewport() {
    const desk = $('desktop');
    const w = Math.min(window.innerWidth || 1280, desk && desk.clientWidth ? desk.clientWidth : 1280);
    return w < 1120;
  }

  function renderNarrowTabs() {
    const bar = $('narrowTabs'); if (!bar) return;
    const openKeys = APPS.map(a => a.key).filter(k => WM.wins[k] && !WM.wins[k].hidden);
    if (!isNarrowViewport() || !openKeys.length || !$('stackCard').hidden) {
      bar.hidden = true;
      if (!isNarrowViewport()) APPS.forEach(a => { if (WM.wins[a.key]) WM.wins[a.key].classList.remove('narrow-full'); });
      return;
    }
    const activeKey = (WM.focused && openKeys.includes(WM.focused)) ? WM.focused : openKeys[0];
    openKeys.forEach(k => {
      const w = WM.wins[k]; if (!w) return;
      w.classList.remove('snap-left', 'snap-right', 'maximized');
      w.classList.add('narrow-full');
      if (k !== activeKey) w.hidden = true;
    });
    const pair = MISSIONS[S.mission].pair || [];
    const tabKeys = Array.from(new Set([...pair, ...openKeys, 'chat']));
    bar.hidden = false;
    bar.innerHTML = `<span class="small muted" style="white-space:nowrap">Half-Screen Tabs:</span>` + tabKeys.map((k, idx) => {
      const a = APPS.find(x => x.key === k); if (!a) return '';
      const active = WM.focused === k && !WM.wins[k].hidden;
      return `<button type="button" class="ntab ${active ? 'active' : ''}" data-ntab="${k}">${idx + 1}. ${a.label}</button>`;
    }).join('');
    bar.querySelectorAll('[data-ntab]').forEach(b => {
      b.onclick = () => {
        const k = b.dataset.ntab;
        APPS.forEach(a => { if (a.key !== k && WM.wins[a.key]) WM.wins[a.key].hidden = true; });
        openApp(k, undefined, true);
        if (WM.wins[k]) { WM.wins[k].classList.remove('snap-left', 'snap-right', 'maximized'); WM.wins[k].classList.add('narrow-full'); }
        renderNarrowTabs();
      };
    });
  }

  function pickSpacedRecallCard(targetIdx) {
    const closedCount = S.closed.filter(Boolean).length;
    if (closedCount < 2) return null;
    const eligible = RECALL_CARDS.filter(c => c.m !== targetIdx && S.closed[c.m] && !S.recallDone[c.m]);
    if (!eligible.length) return null;
    // Prioritize topics where the learner missed a defense question on their first try!
    eligible.sort((a, b) => {
      const aMiss = Object.values(S.defenseFirstTry[a.m] || {}).some(v => v === false) ? 0 : 1;
      const bMiss = Object.values(S.defenseFirstTry[b.m] || {}).some(v => v === false) ? 0 : 1;
      return aMiss - bMiss;
    });
    return eligible[0];
  }

  const vizState = { p0: 0, p1: 'copy', p2: 'json', p3: 'busy', p4: 'str', p5: 'join', p6: 'bug', p8: 'maya', p9: 'revert', p10: 'cors', p11: 'env', p12: 'install', p13: 'sqli', p14: 'dup', p15: 'n1', p16: 'seq', p17: 'auth', p18: 'await', p19: 'stale', p20: 'deny', mode: {} };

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
      15: 'N+1 Loop vs Single Set-Based Query',
      16: 'Seq Scan vs B-Tree Index Scan',
      17: 'Multi-File Flow: JWT + Cursor + Tests',
      18: 'Node.js Promises, await & try/catch',
      19: 'Redis Cache-Aside, TTL & Invalidation',
      20: 'Cloud IAM Explicit Deny vs Least Privilege',
      21: 'React Hooks & Immutable State',
      22: 'Express Middleware Pipeline & 401 Return',
      23: 'Zero-Downtime SQL Schema Migrations',
      24: 'Strict TypeScript & Discriminated Unions'
    };
    const render = () => {
      const ex = MISSIONS[mIdx]?.concept?.example || '';
      const toks = MISSIONS[mIdx]?.concept?.tokens || [];
      const compactHeight = (window.innerHeight || 900) <= 820;
      const defaultMode = (!S.blindMode && SHIFT_SEED === 0 && !compactHeight && ex) ? 'syntax' : 'closed';
      const mode = vizState.mode[mIdx] !== undefined ? vizState.mode[mIdx] : defaultMode; // 'closed' | 'syntax' | 'viz'
      const hdr = `<div class="viz-head" style="${mode === 'closed' ? 'margin-bottom:0' : ''}"><span>Pattern Guide · ${titles[mIdx] || 'Concept'}</span><div class="row" style="gap:5px">${ex ? `<button type="button" class="btn sm ${mode === 'syntax' ? 'primary' : ''}" data-vmode="syntax" style="padding:2px 8px">📖 Worked Example ${mode === 'syntax' ? '▴' : '▾'}</button>` : ''}<button type="button" class="btn sm ${mode === 'viz' ? 'primary' : 'ghost'}" data-vmode="viz" style="padding:2px 8px">💡 Visual Diagram ${mode === 'viz' ? '▴' : '▾'}</button>${mode !== 'closed' ? '<button type="button" class="btn sm ghost" data-vmode="closed" style="padding:2px 7px">Hide</button>' : ''}</div></div>`;
      const bindTogs = () => {
        box.querySelectorAll('[data-vmode]').forEach(b => {
          b.onclick = () => {
            const want = b.dataset.vmode;
            const nextM = (want === 'closed' || mode === want) ? 'closed' : want;
            vizState.mode[mIdx] = nextM;
            if (nextM !== 'closed' && (S.blindMode || SHIFT_SEED > 0)) { S.assisted[mIdx] = true; saveStorage(); }
            render();
          };
        });
      };
      if (mode === 'closed') {
        box.innerHTML = hdr;
        bindTogs();
        return;
      }
      if (mode === 'syntax') {
        const keyRows = toks.map(t => `<div class="pattern-key-row"><code>${esc(t[0])}</code> ${esc(t[1])}</div>`).join('');
        box.innerHTML = `${hdr}<div class="pattern-grid"><div><div class="small muted" style="margin-bottom:3px">Parallel example (different service/table — mirror this pattern in your editor below ↓):</div><pre class="pattern-code"><code>${highlight(ex)}</code></pre></div>${keyRows ? `<div><div class="small muted" style="margin-bottom:3px">Line-by-line key:</div><div class="pattern-keys">${keyRows}</div></div>` : ''}</div>`;
        bindTogs();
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
      } else if (mIdx === 15) {
        const fast = vizState.p15 === 'cte';
        flow = `<button type="button" class="viz-node ${!fast ? 'bad' : ''}" data-vp="n1">N+1 Loop (101 queries · 3,840 ms)</button><button type="button" class="viz-node ${fast ? 'ok' : ''}" data-vp="cte">WITH + ROW_NUMBER (1 query · 14 ms) ✓</button>`;
        cap = fast ? 'A single CTE with ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY order_id DESC) and WHERE rn = 1 fetches each user\'s latest order in 14 ms.' : 'Running 1 SELECT for users followed by N separate SELECT queries inside a loop adds seconds of network round-trip latency.';
      } else if (mIdx === 16) {
        const idx = vizState.p16 === 'idx';
        flow = `<button type="button" class="viz-node ${!idx ? 'bad' : ''}" data-vp="seq">Seq Scan (120k rows · 412 ms)</button><button type="button" class="viz-node ${idx ? 'ok' : ''}" data-vp="idx">B-Tree Index Scan (0.42 ms) ✓</button>`;
        cap = idx ? 'CREATE INDEX idx_orders_user_id ON orders (user_id) lets Postgres jump straight to matching rows in O(log N).' : 'Without an index on orders(user_id), Postgres scans all 120,000 rows on every customer history lookup.';
      } else if (mIdx === 17) {
        const v = vizState.p17;
        flow = `<button type="button" class="viz-node ${v === 'auth' ? 'act' : ''}" data-vp="auth">1. src/auth.py (JWT exp)</button><span class="viz-arrow">→</span><button type="button" class="viz-node ${v === 'repo' ? 'act' : ''}" data-vp="repo">2. src/orders_repo.py (Cursor)</button><span class="viz-arrow">→</span><button type="button" class="viz-node ${v === 'test' ? 'ok' : ''}" data-vp="test">3. tests/test_orders_api.py</button>`;
        cap = v === 'auth' ? 'Enforce exp <= now -> 401 server-side so expired JWTs cannot be replayed.' : v === 'repo' ? 'Filter id > cursor before [:limit] to eliminate OFFSET slowness and duplicate-item drift.' : 'Add regression assertions for both expired tokens (401) and cursor paging, then run pytest -v.';
      } else if (mIdx === 18) {
        const ok = vizState.p18 === 'fixed';
        flow = `<button type="button" class="viz-node ${!ok ? 'bad' : ''}" data-vp="await">No await ❌ -> Promise { pending }</button><button type="button" class="viz-node ${ok ? 'ok' : ''}" data-vp="fixed">try { await ... } catch -> 200 / 502 ✓</button>`;
        cap = ok ? 'await unwraps the resolved order object, and try/catch turns rejected promises into clean 502 responses.' : 'Calling an async function without await returns a Promise object (totalCents: undefined) and unhandled rejections crash Node.';
      } else if (mIdx === 19) {
        const ok = vizState.p19 === 'del';
        flow = `<button type="button" class="viz-node ${!ok ? 'bad' : ''}" data-vp="stale">DB=pro, Redis="free" (No DEL ❌)</button><button type="button" class="viz-node ${ok ? 'ok' : ''}" data-vp="del">setex(TTL) + redis.delete() on write ✓</button>`;
        cap = ok ? 'Deleting the Redis key on Postgres update forces the next GET to fetch fresh "pro" data and re-cache it with a TTL.' : 'Updating Postgres without invalidating Redis leaves customers stuck seeing stale "free" responses forever.';
      } else if (mIdx === 20) {
        const ok = vizState.p20 === 'allow';
        flow = `<button type="button" class="viz-node ${!ok ? 'bad' : ''}" data-vp="deny">Explicit Deny > Allow -> 403 ❌</button><button type="button" class="viz-node ${ok ? 'ok' : ''}" data-vp="allow">Least-Privilege s3:GetObject -> 200 ✓</button>`;
        cap = ok ? 'Granting exact s3:GetObject on arn:aws:s3:::orderflow-invoices/receipts/* with no conflicting Deny or wildcards passes security review.' : 'Any explicit Deny statement overrides Allow in AWS IAM, and wildcard "*" violates least privilege.';
      } else if (mIdx === 21) {
        const ok = vizState.p21 === 'fix';
        flow = `<button type="button" class="viz-node ${!ok ? 'bad' : ''}" data-vp="bug">No [] + items.push() ❌</button><button type="button" class="viz-node ${ok ? 'ok' : ''}" data-vp="fix">useEffect(..., []) + [...prev, item] ✓</button>`;
        cap = ok ? 'Empty [] runs fetch once on mount, and [...prev, item] creates a new array reference so React re-renders cleanly.' : 'Omitting [] causes an infinite fetch loop on every render, and items.push() mutates the same reference so React skips re-rendering.';
      } else if (mIdx === 22) {
        const ok = vizState.p22 === 'order';
        flow = `<button type="button" class="viz-node ${!ok ? 'bad' : ''}" data-vp="bug">Route -> Auth (No return) ❌</button><button type="button" class="viz-node ${ok ? 'ok' : ''}" data-vp="order">jsonParser -> return 401 Auth -> Route ✓</button>`;
        cap = ok ? 'Registering jsonParser and requireAuth (with `return` on 401) BEFORE routes parses req.body and blocks unauthorized callers cleanly.' : 'Mounting middleware after routes leaves routes unprotected and req.body undefined; omitting return causes ERR_HTTP_HEADERS_SENT.';
      } else if (mIdx === 23) {
        const ok = vizState.p23 === 'safe';
        flow = `<button type="button" class="viz-node ${!ok ? 'bad' : ''}" data-vp="crash">NOT NULL (No Default) -> Crash ❌</button><button type="button" class="viz-node ${ok ? 'ok' : ''}" data-vp="safe">ADD COLUMN ... DEFAULT '' -> 4/4 Rows Safe ✓</button>`;
        cap = ok ? 'Adding DEFAULT \'\' (or nullable-first) lets existing populated rows migrate cleanly with zero downtime.' : 'Adding NOT NULL with no DEFAULT fails immediately on any populated production table.';
      } else {
        const ok = vizState.p24 === 'strict';
        flow = `<button type="button" class="viz-node ${!ok ? 'bad' : ''}" data-vp="any">order: any + discount.percent ❌</button><button type="button" class="viz-node ${ok ? 'ok' : ''}" data-vp="strict">order: OrderInput + ?. ?? 0 + status === "paid" ✓</button>`;
        cap = ok ? 'Strict OrderInput typing + optional chaining (`?.`) + union narrowing stops null crashes and refunded revenue leaks before deploy.' : '`any` hides missing-property bugs until production throws TypeError on undefined `discount`.';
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
      { title: 'Chapter 4 · Backend Hiring Bar (SQLi, Idempotency, CTE, Index, Multi-File)', range: [13, 18] },
      { title: 'Chapter 5 · Modern Full-Stack & Cloud (Node, Redis, IAM, React, Express, Migrations, TypeScript)', range: [18, 25] }
    ];
    sm.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px"><b>OrderFlow Curriculum (${S.closed.filter(Boolean).length}/${MISSIONS.length} closed)</b><span class="small muted">5 Chapters</span></div>`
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
    const week = i => i < 3 ? 'Ch 1 · Build' : i < 7 ? 'Ch 2 · Debug' : i < 13 ? 'Ch 3 · Prod' : i < 18 ? 'Ch 4 · Hiring' : 'Ch 5 · Cloud';
    const todo = MISSIONS.filter((_, i) => !S.closed[i] && i !== S.mission);
    const inProg = [MISSIONS[S.mission]].filter(m => !S.closed[m.id]);
    const done = MISSIONS.filter((_, i) => S.closed[i]);
    const selM = MISSIONS[S.boardSel] || MISSIONS[S.mission];

    const cardHtml = m => {
      const i = m.id, isDone = S.closed[i], isAct = i === S.mission;
      const ft = Object.values(S.defenseFirstTry[i] || {}).filter(Boolean).length === 2;
      const pr = prio(i);
      return `<button type="button" class="kb-card ${isDone ? 'done' : isAct ? 'active' : ''}" data-kbsel="${i}"><div class="row" style="justify-content:space-between"><span class="small" style="font-weight:700;color:#93c5fd">${m.code}</span><div class="row" style="gap:4px"><span class="badge ${pr === 'P1' ? 'bad' : pr === 'High' ? 'warn' : ''}" style="font-size:10px;padding:1px 5px">${pr}</span><span class="badge" style="font-size:10px;padding:1px 5px">${week(i)}</span></div></div><div style="font-weight:600;font-size:12.5px">${esc(m.title)}</div><div class="small muted">${esc(m.requester.name)}${isDone ? (S.blindSolves[i] ? ' · ⚡ Blind' : ft ? ' · ★ Gold' : ' · ✓ Done') : isAct ? ' · Active' : ''}</div></button>`;
    };

    host.innerHTML = `<div class="kb-shell"><div class="kb-hdr"><div class="row"><b>OrderFlow · Engineering Sprint Board</b><span class="badge info">${doneCount}/${MISSIONS.length} Done</span></div><div class="row"><span class="small muted">5 Chapters (#101–#125) · ~25–30 min each</span><button type="button" class="btn sm good" id="kbOncallBtn">⚡ Endless On-Call</button></div></div><div class="kb-cols"><div class="kb-col"><div class="kb-col-hdr"><span>TO DO</span><span>${todo.length}</span></div>${todo.map(cardHtml).join('') || '<div class="small muted" style="padding:6px">Queue clear!</div>'}</div><div class="kb-col"><div class="kb-col-hdr"><span style="color:#60a5fa">IN PROGRESS</span><span>${inProg.length}</span></div>${inProg.map(cardHtml).join('') || '<div class="small muted" style="padding:6px">Pick a ticket from To Do</div>'}</div><div class="kb-col"><div class="kb-col-hdr"><span style="color:#4ade80">DONE ✓</span><span>${done.length}</span></div>${done.map(cardHtml).join('') || '<div class="small muted" style="padding:6px">Close tickets to move them here</div>'}</div></div><div class="kb-detail"><div style="min-width:0;flex:1"><div class="row" style="margin-bottom:3px"><b style="color:#93c5fd">${selM.code} · ${esc(selM.title)}</b><span class="badge">${week(selM.id)}</span><span class="small muted">Assigned: You · Reporter: ${esc(selM.requester.name)}</span></div><div class="small" style="color:#cbd5e1">${esc(selM.desc)}</div></div><button type="button" class="btn primary sm" id="kbLaunchBtn">Work on ${selM.code} →</button></div></div>`;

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
        const perms = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [1, 0, 2], [2, 1, 0]];
        const order = perms[((S.mission * 5) + (qi * 3) + 1) % perms.length];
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
        S.assisted[S.mission] = true;
        saveStorage();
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
      if ((S.blindMode || SHIFT_SEED > 0) && !S.assisted[S.mission]) S.blindSolves[S.mission] = true;
      playChime('close');
      saveStorage(); renderAll();
      showToast(`✓ Ticket ${m.code} closed!${S.blindSolves[S.mission] ? ' (⚡ Blind Solve!)' : ''}`);
      showTransitionCard(S.mission);
    };
    const sk = host.querySelector('#skipCloseBtn');
    if (sk) sk.onclick = () => switchMission((S.mission + 1) % MISSIONS.length, false);
    const gn = host.querySelector('#goNextBtn');
    if (gn) gn.onclick = () => { const nxt = S.mission + 1; $('stackCard').hidden = true; switchMission(nxt, false); showTicketIntroCard(nxt); };
  }

