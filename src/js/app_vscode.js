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
      'src/payments.py': S.drafts.payCode,
      'src/auth.py': S.drafts.mfAuth,
      'src/orders_repo.py': S.drafts.mfRepo,
      'tests/test_orders_api.py': S.drafts.mfTests,
      'node/checkout_service.js': S.drafts.nodeAsync,
      'src/plan_cache.py': S.drafts.redisCache,
      'infra/s3_policy.json': S.drafts.cloudIam,
      'web/CartPanel.js': S.drafts.reactCode,
      'node/api_router.js': S.drafts.expressCode,
      'migrations/004_add_phone.sql': S.drafts.migrationSql,
      'ts/order_total.ts': S.drafts.tsCode
    };
    if (S.build.envCopied) map['.env'] = S.drafts.localEnv || REPO_FILES['.env.example'];
    return map;
  }

  function renderVSCode() {
    const host = $('body-vscode');
    const m = S.mission;
    const fileSets = {
      0: S.repo.cloned ? ['README.md', '.env.example', '.dockerignore', 'Dockerfile', 'docker-compose.yml', 'src/routes.py', 'src/schema.py'] : [],
      1: S.build.envCopied ? ['Dockerfile', '.dockerignore', '.env', '.env.example', 'requirements.txt', 'README.md'] : ['Dockerfile', '.dockerignore', '.env.example', 'requirements.txt', 'README.md'],
      2: ['src/schema.py', 'src/routes.py', '.env.example'],
      3: ['docker-compose.yml', '.env.example', 'Dockerfile', 'README.md'],
      6: ['src/cart.py', 'tests/test_cart.py', 'src/routes.py'],
      8: ['src/orders_get.py', 'src/auth.py', 'src/orders_repo.py', 'tests/test_authz.py'],
      10: ['src/cors_config.py', 'web/checkout.js', 'src/routes.py'],
      11: ['.gitignore', 'requirements.txt', '.env.example'],
      12: ['.github/workflows/ci.yml', 'requirements.txt', 'tests/test_cart.py'],
      13: ['src/user_search.py', 'src/routes.py'],
      14: ['src/payments.py', 'src/routes.py'],
      15: ['src/order_report.py', 'src/routes.py'],
      17: ['src/auth.py', 'src/orders_repo.py', 'tests/test_orders_api.py', 'src/routes.py'],
      18: ['node/checkout_service.js', 'node/package.json', 'README.md'],
      19: ['src/plan_cache.py', 'src/routes.py'],
      20: ['infra/s3_policy.json', '.env.example'],
      21: ['web/CartPanel.js', 'web/checkout.js'],
      22: ['node/api_router.js', 'node/package.json'],
      23: ['migrations/004_add_phone.sql', 'src/schema.py'],
      24: ['ts/order_total.ts', 'node/package.json']
    };
    const files = fileSets[m] || Object.keys(REPO_FILES).slice(0, 8);
    if (files.length && !files.includes(S.vscFile) && !getLiveRepoMap()[S.vscFile]) S.vscFile = files[0];

    const isEditable = f => ((f === 'Dockerfile' || (f === '.env' && S.build.envCopied)) && m === 1) || (f === 'docker-compose.yml' && m === 3) || ((f === 'src/cart.py' || f === 'tests/test_cart.py') && m === 6) || (f === 'src/orders_get.py' && m === 8) || ((f === 'src/cors_config.py' || f === 'web/checkout.js') && m === 10) || ((f === '.gitignore' || f === 'requirements.txt') && m === 11) || (f === '.github/workflows/ci.yml' && m === 12) || (f === 'src/user_search.py' && m === 13) || (f === 'src/payments.py' && m === 14) || ((f === 'src/auth.py' || f === 'src/orders_repo.py' || f === 'tests/test_orders_api.py') && m === 17) || (f === 'node/checkout_service.js' && m === 18) || (f === 'src/plan_cache.py' && m === 19) || (f === 'infra/s3_policy.json' && m === 20) || (f === 'web/CartPanel.js' && m === 21) || (f === 'node/api_router.js' && m === 22) || (f === 'migrations/004_add_phone.sql' && m === 23) || (f === 'ts/order_total.ts' && m === 24);
    const editable = isEditable(S.vscFile);
    const crumbs = files.length ? `orderflow › ${S.vscFile.split('/').join(' › ')}` : 'No folder opened';
    const lang = !files.length ? 'Plain Text' : S.vscFile === 'Dockerfile' ? 'Dockerfile' : S.vscFile.endsWith('.py') ? 'Python' : S.vscFile.endsWith('.ts') ? 'TypeScript' : S.vscFile.endsWith('.js') ? 'JavaScript' : S.vscFile.endsWith('.sql') ? 'SQL' : S.vscFile.endsWith('.yml') ? 'YAML' : S.vscFile.endsWith('.md') ? 'Markdown' : 'Config';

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

    host.innerHTML = `<div class="vsc-shell ${S.vscShowSide ? 'force-side' : ''}"><div class="vsc-act"><button type="button" class="${S.vscMode === 'explorer' ? 'on' : ''}" data-vact="explorer" title="Explorer">❐</button><button type="button" class="${S.vscMode === 'search' ? 'on' : ''}" data-vact="search" title="Search (Find in Files)">⌕</button></div><div class="vsc-side">${sideHtml}</div><div class="vsc-center"><div class="vsc-tabs" data-tour="vsc-tabs"><button type="button" class="vsc-side-tog" id="vscSideToggle" title="Toggle Explorer &amp; Search sidebar">${S.vscShowSide ? '✕' : '❐ ⌕'}</button>${files.length ? Array.from(new Set([S.vscFile, ...files])).slice(0, 4).map(f => `<button type="button" class="vsc-tab ${f === S.vscFile ? 'active' : ''}" data-vf="${f}">${f.split('/').pop()}</button>`).join('') : '<button type="button" class="vsc-tab active">Welcome</button>'}</div><div class="vsc-crumbs">${esc(crumbs)}</div><div class="vsc-editor" id="vscEditor" data-tour="vsc-editor"></div><div id="vscBottom" data-tour="vsc-bottom"></div><div class="vsc-status"><span class="vsc-branch">⎇ ${esc(S.repo.branch)}</span><span>UTF-8 · ${lang} · ${editable ? 'Editable' : 'Read-only'} · Local Sim</span></div></div></div>`;

    const stog = host.querySelector('#vscSideToggle');
    if (stog) stog.onclick = () => { S.vscShowSide = !S.vscShowSide; renderVSCode(); };
    host.querySelectorAll('[data-vact]').forEach(b => { b.onclick = () => { S.vscMode = b.dataset.vact; renderVSCode(); if (S.vscMode === 'search') { const s = $('vscSearchIn'); if (s) s.focus(); } }; });
    const srch = host.querySelector('#vscSearchIn');
    if (srch) srch.oninput = () => { S.vscSearchQ = srch.value; renderVSCode(); const n = $('vscSearchIn'); if (n) { n.focus(); n.setSelectionRange(S.vscSearchQ.length, S.vscSearchQ.length); } };
    host.querySelectorAll('[data-vhit]').forEach(b => { b.onclick = () => { S.vscFile = b.dataset.vhit; saveStorage(); renderVSCode(); }; });
    host.querySelectorAll('[data-vf]').forEach(b => { b.onclick = () => { S.vscFile = b.dataset.vf; saveStorage(); renderVSCode(); }; });
    const edHost = host.querySelector('#vscEditor'), botHost = host.querySelector('#vscBottom');
    if ([0, 1, 3, 6, 8, 10, 11, 12, 13, 14, 15, 17, 18, 19, 20, 21, 22, 23, 24].includes(m)) edHost.append(buildVizStrip(m));

    if (!files.length) {
      const ro = document.createElement('div'); ro.className = 'code-wrap';
      const welcomeLine = (SHIFT_SEED === 0 && !S.blindMode)
        ? `# Welcome to OrderFlow — Ticket #101 (Workspace & Repo Setup)\n# Run these 4 commands in the bottom Terminal (press Tab ↹ anytime to autocomplete):\n#\n#   -> 1. git clone https://git.local/team/orderflow.git   (download the team repo)\n#      2. cd orderflow                                     (enter the new folder)\n#      3. git switch -c ${V.branch}                         (create your own feature branch)\n#      4. git status                                       (confirm clean workspace)`
        : `# OrderFlow Workspace (${S.blindMode ? 'Blind Exam Mode' : `Shift #${SHIFT_SEED + 1} Recall Mode`})\n# Complete your 4-step Git setup from memory in the bottom Terminal:\n#   1. Clone the repository at https://git.local/team/orderflow.git\n#   2. Enter the cloned project directory\n#   3. Create and switch to a feature branch (e.g. ${V.branch})\n#   4. Verify your clean working tree`;
      ro.innerHTML = `<div class="code-area"><pre class="ro"><code>${highlight(welcomeLine)}</code></pre></div>`;
      edHost.append(ro);
    } else if (S.vscFile === 'Dockerfile' && m === 1) {
      const dfParts = src => {
        const df = evalDockerfile(src);
        return [
          ['FROM', df.hasFrom],
          ['WORKDIR', df.hasWorkdir],
          ['COPY reqs + pip install', df.hasInstall],
          ['COPY . . (after install)', df.hasCopyApp],
          ['CMD (src/routes.py)', df.hasCmd]
        ];
      };
      const renderDfBar = (barEl, src) => {
        const df = evalDockerfile(src);
        if (!S.build.envCopied) {
          barEl.innerHTML = '<span class="badge info">Step 1 first ↓: Run <code>cp .env.example .env</code> in the glowing terminal below — then complete Dockerfile here (Step 2)</span>';
        } else {
          const pills = dfParts(src).map(([lbl, ok]) => `<span class="chk-pill ${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${lbl}</span>`).join('');
          barEl.innerHTML = `<div class="chk-pills">${pills}</div>${df.ok ? '<span class="badge good">✓ Ready — run docker build below ↓</span>' : ''}`;
        }
      };
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:6px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      renderDfBar(bar, S.drafts.dockerfile);
      const ed = makeEditor('dockerfileEd', S.drafts.dockerfile, v => {
        S.drafts.dockerfile = v; S.build.imageBuilt = false; S.build.staged = false; S.build.committed = false; S.build.pushed = false; S.verified[1] = false; saveStorage();
        renderDfBar(bar, v);
        renderRibbon();
      }, 160);
      if (S.build.envCopied && !evalDockerfile(S.drafts.dockerfile).ok) ed.classList.add('pane-active');
      edHost.append(bar, ed);
    } else if (S.vscFile === '.env' && m === 1 && S.build.envCopied) {
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:5px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = '<span class="badge good">✓ Local .env created from .env.example (keep untracked — never git add .env!)</span>';
      edHost.append(bar, makeEditor('localEnvEd', S.drafts.localEnv || REPO_FILES['.env.example'], v => { S.drafts.localEnv = v; saveStorage(); }, 165));
    } else if (S.vscFile === 'docker-compose.yml' && m === 3) {
      const dkPills = src => {
        const res = evalCompose(src);
        const portOk = !res.reasons.some(r => /port/i.test(r));
        const envOk = !res.reasons.some(r => new RegExp(V.docker.env, 'i').test(r));
        const svcOk = !res.reasons.some(r => /services|api-service/i.test(r));
        return `<div class="chk-pills"><span class="chk-pill ${svcOk ? 'ok' : ''}">${svcOk ? '✓' : '○'} api-service</span><span class="chk-pill ${portOk ? 'ok' : ''}">${portOk ? '✓' : '○'} Host Port != ${V.docker.port}</span><span class="chk-pill ${envOk ? 'ok' : ''}">${envOk ? '✓' : '○'} ${V.docker.env}</span></div>`;
      };
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:6px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<button type="button" class="btn primary sm" id="rebuildBtn" ${S.incident ? 'disabled title="Click Rollback &amp; Retry in TeamChat first"' : ''}>Rebuild &amp; Up (Docker)</button><span id="dkPillHost">${dkPills(S.drafts.compose)}</span>`;
      edHost.append(bar, makeEditor('compose', S.drafts.compose, v => { S.drafts.compose = v; S.verified[3] = false; S.defenseAns[3] = {}; saveStorage(); const ph = bar.querySelector('#dkPillHost'); if (ph) ph.innerHTML = dkPills(v); renderRibbon(); renderTeamChat(); }, 175));
      bar.querySelector('#rebuildBtn').onclick = async () => {
        if (S.incident) { showToast('Resolve the active Production Incident (Rollback & Retry in TeamChat) first.'); openApp('chat'); return; }
        const res = evalCompose(S.drafts.compose);
        if (!res.ok) {
          S.docker.status = 'Exited (1)'; S.docker.health = 'unhealthy'; S.docker.logs = '✗ Startup failed:\n- ' + res.reasons.join('\n- ');
          triggerIncident('Rebuild left orderflow-api down: ' + res.reasons.join('; ')); return;
        }
        if (LIVE.active && LIVE.enabled && LIVE.caps?.docker) {
          showToast('🐳 Building & booting real Docker container (docker compose up -d)...');
          const dkLive = await runLiveDocker('compose_up', { compose: S.drafts.compose, envKey: V.docker.env, hostPort: res.hp, containerPort: V.docker.port });
          if (dkLive && dkLive.dockerRunning) {
            if (!dkLive.ok) {
              S.docker.status = 'Exited (1)'; S.docker.health = 'unhealthy';
              S.docker.logs = `[LIVE PC · Docker ${dkLive.version}]\n` + (dkLive.logs || dkLive.healthBody || 'Container failed healthcheck');
              triggerIncident('Real Docker container failed startup/healthcheck — inspect Docker Desktop logs.'); return;
            }
            S.docker.status = 'Running'; S.docker.health = 'healthy'; S.docker.port = `${res.hp}:${V.docker.port}`;
            S.docker.logs = `[LIVE PC · Real Docker ${dkLive.version}]\n${dkLive.logs}\n✓ Real GET http://127.0.0.1:${res.hp}/health -> 200 OK ${dkLive.healthBody}`;
            S.verified[3] = true; playChime('good'); saveStorage(); showToast(`✓ Real Docker container healthy on :${res.hp}!`); openApp('chat'); renderAll();
            return;
          }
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
      const has2 = evalPython(S.drafts.python, S.drafts.testCart).has2;
      bar.innerHTML = `<span class="badge ${has2 ? 'good' : 'warn'}">${has2 ? '✓ 2nd-call regression check present' : 'AI test only calls add_item() once — write a 2nd independent assert below!'}</span>`;
      edHost.append(bar, makeEditor('testCart', S.drafts.testCart, v => {
        S.drafts.testCart = v; S.pr.pytestPassed = false; S.verified[6] = false; saveStorage();
        const ok2 = evalPython(S.drafts.python, v).has2;
        bar.querySelector('.badge').className = 'badge ' + (ok2 ? 'good' : 'warn');
        bar.querySelector('.badge').textContent = ok2 ? '✓ 2nd-call regression check present' : 'AI test only calls add_item() once — write a 2nd independent assert below!';
        renderRibbon();
      }, 155));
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
      const ciPills = src => {
        const c = evalCIYaml(src);
        return `<div class="chk-pills"><span class="chk-pill ${c.hasCheckout ? 'ok' : ''}">${c.hasCheckout ? '✓' : '○'} checkout</span><span class="chk-pill ${c.hasPy ? 'ok' : ''}">${c.hasPy ? '✓' : '○'} setup-python</span><span class="chk-pill ${c.hasInstallBeforeTest ? 'ok' : ''}">${c.hasInstallBeforeTest ? '✓' : '○'} pip install</span><span class="chk-pill ${c.hasToken ? 'ok' : ''}">${c.hasToken ? '✓' : '○'} ${V.docker.env}</span></div>`;
      };
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:6px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<button type="button" class="btn ghgreen sm" id="vscRunCiBtn">▶ Re-run GitHub Actions CI</button><span id="ciPillHost">${ciPills(S.drafts.ciYaml)}</span>`;
      edHost.append(bar, makeEditor('ciYaml', S.drafts.ciYaml, v => { S.drafts.ciYaml = v; S.verified[12] = false; saveStorage(); const ph = bar.querySelector('#ciPillHost'); if (ph) ph.innerHTML = ciPills(v); renderRibbon(); }, 180));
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
    } else if (m === 17 && (S.vscFile === 'src/auth.py' || S.vscFile === 'src/orders_repo.py' || S.vscFile === 'tests/test_orders_api.py')) {
      const mf = evalMultiFileFeature(S.drafts.mfAuth, S.drafts.mfRepo, S.drafts.mfTests);
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:5px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      const drawMfBadges = st => `<span class="badge ${st.authOk ? 'good' : 'warn'}">${st.authOk ? '✓' : '○'} 1. auth.py (JWT exp)</span><span class="badge ${st.repoOk ? 'good' : 'warn'}">${st.repoOk ? '✓' : '○'} 2. orders_repo.py (Cursor)</span><span class="badge ${st.testsOk ? 'good' : 'warn'}">${st.testsOk ? '✓' : '○'} 3. test_orders_api.py</span>`;
      bar.innerHTML = drawMfBadges(mf);
      const keyMap = { 'src/auth.py': 'mfAuth', 'src/orders_repo.py': 'mfRepo', 'tests/test_orders_api.py': 'mfTests' };
      const dKey = keyMap[S.vscFile];
      edHost.append(bar, makeEditor('mf_' + dKey, S.drafts[dKey], v => {
        S.drafts[dKey] = v; S.mf.pytestPassed = false; S.verified[17] = false; saveStorage();
        bar.innerHTML = drawMfBadges(evalMultiFileFeature(S.drafts.mfAuth, S.drafts.mfRepo, S.drafts.mfTests));
        renderRibbon();
      }, 175));
    } else if (m === 18 && S.vscFile === 'node/checkout_service.js') {
      const nPills = src => {
        const s = src || '';
        const hasAwait = /\bawait\s+fetchOrderAsync\s*\(/.test(s);
        const hasTry = /\btry\s*\{[\s\S]*\bcatch\b/.test(s);
        const has502 = /\b50[023]\b/.test(s);
        return `<div class="chk-pills"><span class="chk-pill ${hasAwait ? 'ok' : ''}">${hasAwait ? '✓' : '○'} await fetchOrderAsync</span><span class="chk-pill ${hasTry ? 'ok' : ''}">${hasTry ? '✓' : '○'} try/catch</span><span class="chk-pill ${has502 ? 'ok' : ''}">${has502 ? '✓' : '○'} return 502 on error</span></div>`;
      };
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:6px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span id="nodePillHost">${nPills(S.drafts.nodeAsync)}</span>${S.nodeTask.passed ? '<span class="badge good">✓ node --test passed!</span>' : ''}`;
      edHost.append(bar, makeEditor('nodeAsyncEd', S.drafts.nodeAsync, v => {
        S.drafts.nodeAsync = v; S.nodeTask.passed = false; S.verified[18] = false; saveStorage();
        const ph = bar.querySelector('#nodePillHost'); if (ph) ph.innerHTML = nPills(v);
        renderRibbon();
      }, 170));
    } else if (m === 19 && S.vscFile === 'src/plan_cache.py') {
      const rdPills = src => {
        const c = evalRedisCache(src);
        return `<div class="chk-pills"><span class="chk-pill ${c.hasTtl ? 'ok' : ''}">${c.hasTtl ? '✓' : '○'} TTL (setex / ex=)</span><span class="chk-pill ${c.invalidates ? 'ok' : ''}">${c.invalidates ? '✓' : '○'} redis.delete on upgrade</span></div>`;
      };
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:6px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span id="rdPillHost">${rdPills(S.drafts.redisCache)}</span><button type="button" class="btn sm" id="vscTestRedis">Test in Postman →</button>`;
      edHost.append(bar, makeEditor('redisCacheEd', S.drafts.redisCache, v => {
        S.drafts.redisCache = v; S.verified[19] = false; saveStorage();
        const ph = bar.querySelector('#rdPillHost'); if (ph) ph.innerHTML = rdPills(v);
        renderRibbon();
      }, 170));
      bar.querySelector('#vscTestRedis').onclick = () => { S.api.activeReq = 'redis'; openApp('postman', 'left'); };
    } else if (m === 20 && S.vscFile === 'infra/s3_policy.json') {
      const iamPills = src => {
        const c = evalCloudIam(src);
        let validJson = true; try { JSON.parse(src); } catch (_) { validJson = false; }
        return `<div class="chk-pills"><span class="chk-pill ${validJson ? 'ok' : ''}">${validJson ? '✓' : '○'} Valid JSON</span><span class="chk-pill ${validJson && !c.deniesGet ? 'ok' : ''}">${validJson && !c.deniesGet ? '✓' : '○'} No Explicit Deny</span><span class="chk-pill ${validJson && !c.overbroad ? 'ok' : ''}">${validJson && !c.overbroad ? '✓' : '○'} No Wildcards *</span><span class="chk-pill ${c.allowsGet ? 'ok' : ''}">${c.allowsGet ? '✓' : '○'} s3:GetObject on receipts/*</span></div>`;
      };
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:6px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span id="iamPillHost">${iamPills(S.drafts.cloudIam)}</span><button type="button" class="btn sm" id="vscTestIam">Test in Postman →</button>`;
      edHost.append(bar, makeEditor('cloudIamEd', S.drafts.cloudIam, v => {
        S.drafts.cloudIam = v; S.verified[20] = false; saveStorage();
        const ph = bar.querySelector('#iamPillHost'); if (ph) ph.innerHTML = iamPills(v);
        renderRibbon();
      }, 180));
      bar.querySelector('#vscTestIam').onclick = () => { S.api.activeReq = 'iam'; openApp('postman', 'left'); };
    } else if (m === 21 && S.vscFile === 'web/CartPanel.js') {
      const rxPills = src => {
        const s = src || '';
        const hasDeps = /useEffect\s*\([\s\S]*,\s*\[\s*\]\s*\)/.test(s);
        const noPush = !/items\.push\s*\(/.test(s);
        const hasSpread = /\[\s*\.\.\./.test(s) || /\.concat\s*\(/.test(s);
        return `<div class="chk-pills"><span class="chk-pill ${hasDeps ? 'ok' : ''}">${hasDeps ? '✓' : '○'} useEffect(..., [])</span><span class="chk-pill ${noPush ? 'ok' : ''}">${noPush ? '✓' : '○'} No items.push()</span><span class="chk-pill ${hasSpread ? 'ok' : ''}">${hasSpread ? '✓' : '○'} Immutable [...prev, item]</span></div>`;
      };
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:6px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span id="rxPillHost">${rxPills(S.drafts.reactCode)}</span>${S.reactTask.passed ? '<span class="badge good">✓ React tests passed!</span>' : ''}`;
      edHost.append(bar, makeEditor('reactEd', S.drafts.reactCode, v => {
        S.drafts.reactCode = v; S.reactTask.passed = false; S.verified[21] = false; saveStorage();
        const ph = bar.querySelector('#rxPillHost'); if (ph) ph.innerHTML = rxPills(v);
        renderRibbon();
      }, 175));
    } else if (m === 22 && S.vscFile === 'node/api_router.js') {
      const mwPills = src => {
        const s = src || '';
        const hasRet = /\breturn\s+res\.status\s*\(\s*401\s*\)/.test(s);
        const pIdx = s.indexOf('app.post('), jIdx = s.indexOf('app.use(jsonParser)'), aIdx = s.indexOf('app.use(requireAuth)');
        const jBefore = jIdx !== -1 && pIdx !== -1 && jIdx < pIdx;
        const aBefore = aIdx !== -1 && pIdx !== -1 && aIdx < pIdx;
        return `<div class="chk-pills"><span class="chk-pill ${hasRet ? 'ok' : ''}">${hasRet ? '✓' : '○'} return on 401</span><span class="chk-pill ${jBefore ? 'ok' : ''}">${jBefore ? '✓' : '○'} jsonParser before route</span><span class="chk-pill ${aBefore ? 'ok' : ''}">${aBefore ? '✓' : '○'} requireAuth before route</span></div>`;
      };
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:6px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span id="mwPillHost">${mwPills(S.drafts.expressCode)}</span>${S.mwTask.passed ? '<span class="badge good">✓ Middleware tests passed!</span>' : ''}`;
      edHost.append(bar, makeEditor('expressEd', S.drafts.expressCode, v => {
        S.drafts.expressCode = v; S.mwTask.passed = false; S.verified[22] = false; saveStorage();
        const ph = bar.querySelector('#mwPillHost'); if (ph) ph.innerHTML = mwPills(v);
        renderRibbon();
      }, 175));
    } else if (m === 23 && S.vscFile === 'migrations/004_add_phone.sql') {
      const migPills = src => {
        const c = evalDbMigration(src);
        return `<div class="chk-pills"><span class="chk-pill ${c.hasAlter ? 'ok' : ''}">${c.hasAlter ? '✓' : '○'} ALTER TABLE users ADD COLUMN phone</span><span class="chk-pill ${!c.destructive ? 'ok' : ''}">${!c.destructive ? '✓' : '○'} Non-destructive</span><span class="chk-pill ${!c.unsafeNotNull ? 'ok' : ''}">${!c.unsafeNotNull ? '✓' : '○'} Safe DEFAULT or Nullable</span></div>`;
      };
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:6px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span id="migPillHost">${migPills(S.drafts.migrationSql)}</span>${S.migTask.passed ? '<span class="badge good">✓ Migration applied!</span>' : ''}`;
      edHost.append(bar, makeEditor('migEd', S.drafts.migrationSql, v => {
        S.drafts.migrationSql = v; S.migTask.passed = false; S.verified[23] = false; saveStorage();
        const ph = bar.querySelector('#migPillHost'); if (ph) ph.innerHTML = migPills(v);
        renderRibbon();
      }, 160));
    } else if (m === 24 && S.vscFile === 'ts/order_total.ts') {
      const tsPills = src => {
        const c = evalTypeScript(src);
        const strictPass = !!(c.results && c.results[0] && c.results[0].pass);
        return `<div class="chk-pills"><span class="chk-pill ${strictPass ? 'ok' : ''}">${strictPass ? '✓' : '○'} strict OrderInput -> number</span><span class="chk-pill ${c.okStatus ? 'ok' : ''}">${c.okStatus ? '✓' : '○'} status === "paid"</span><span class="chk-pill ${c.okDisc && c.okNoDisc ? 'ok' : ''}">${c.okDisc && c.okNoDisc ? '✓' : '○'} optional discount?.percent ?? 0</span></div>`;
      };
      const bar = document.createElement('div');
      bar.className = 'row'; bar.style.cssText = 'padding:6px 10px;background:#1a2230;border-bottom:1px solid #2b3547';
      bar.innerHTML = `<span id="tsPillHost">${tsPills(S.drafts.tsCode)}</span>${S.tsTask.passed ? '<span class="badge good">✓ TypeScript tests passed!</span>' : ''}`;
      edHost.append(bar, makeEditor('tsEd', S.drafts.tsCode, v => {
        S.drafts.tsCode = v; S.tsTask.passed = false; S.verified[24] = false; saveStorage();
        const ph = bar.querySelector('#tsPillHost'); if (ph) ph.innerHTML = tsPills(v);
        renderRibbon();
      }, 175));
    } else {
      const ro = document.createElement('div'); ro.className = 'code-wrap';
      ro.innerHTML = `<div class="code-area"><pre class="ro"><code>${highlight(getLiveRepoMap()[S.vscFile] || '')}</code></pre></div>`;
      edHost.append(ro);
    }

    // Integrated Bottom Panel: #101 Git Terminal, #102 Build Terminal, #107 Pytest, OR #118 Multi-File Pytest & Shell
    if (m === 0) {
      const r = S.repo;
      const useGhost = SHIFT_SEED === 0 && !S.blindMode;
      const expected = !r.cloned ? 'git clone https://git.local/team/orderflow.git' : !r.inDir ? 'cd orderflow' : r.branch === 'main' ? `git switch -c ${V.branch}` : !r.checkedStatus ? 'git status' : '';
      const stepGuide = !r.cloned ? (useGhost ? '1/4: git clone ... (Tab ↹)' : '1/4: Clone orderflow repo') : !r.inDir ? (useGhost ? '2/4: cd orderflow' : '2/4: Enter repo folder') : r.branch === 'main' ? (useGhost ? `3/4: git switch -c ${V.branch}` : `3/4: Create branch ${V.branch}`) : !r.checkedStatus ? (useGhost ? '4/4: git status' : '4/4: Verify git status') : '✓ Verified!';
      const prompt = r.inDir ? 'PS C:\\work\\orderflow>' : 'PS C:\\work>';
      botHost.innerHTML = `<div class="term-panel ${expected ? 'pane-active' : ''}"><div class="term-hdr"><div class="panel-tabs"><span>Problems</span><span>Output</span><span class="on">Terminal</span></div><div class="row" style="flex-wrap:nowrap"><span class="badge ${expected ? 'info' : 'good'}" id="vscStepBadge">${esc(stepGuide)}</span><button type="button" class="btn sm ghost" id="vscTermReset" style="padding:1px 6px">Reset</button></div></div><pre class="term-out" id="vscTermOut"></pre><div class="term-in-wrap"><span class="term-prompt">${prompt}</span><div class="ghost-box" id="vscGhostBox"><div class="ghost-layer" id="vscGhostLayer">${useGhost ? esc(expected) : ''}</div><input id="vscTermIn" class="ghost-in" type="text" autocomplete="off" spellcheck="false" aria-label="VS Code terminal command" placeholder="${useGhost ? '' : 'Type Git command (Shift #2+ Recall Mode)...'}"></div>${expected && useGhost ? '<button type="button" class="tab-hint" id="vscTabFill" title="Complete command (Tab)">Tab ↹</button>' : ''}<button type="button" class="btn primary sm" id="vscTermRun">Run</button></div><details class="quick-drawer"><summary>Stuck? Quick insert ▸</summary><div class="row" style="margin-top:5px"><button type="button" class="btn sm" data-qcmd="git clone https://git.local/team/orderflow.git">git clone ...</button><button type="button" class="btn sm" data-qcmd="cd orderflow">cd orderflow</button><button type="button" class="btn sm" data-qcmd="git switch -c ${V.branch}">git switch -c ${V.branch}</button><button type="button" class="btn sm" data-qcmd="git status">git status</button></div></details></div>`;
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
        else if (/^git\s+(?:switch\s+-c|checkout\s+-b)\s+(\S+)$/i.test(cmd)) {
          const bn = cmd.match(/^git\s+(?:switch\s+-c|checkout\s+-b)\s+(\S+)$/i)[1];
          const badRef = /\.\.|\/\/|@\{|[\s~^:?*[\]\\]|^[./-]|[./]$|\.lock$/i.test(bn);
          if (!r.inDir) resp = '✗ Run cd orderflow first.';
          else if (badRef) resp = `fatal: '${bn}' is not a valid Git branch name (avoid '..', leading/trailing '.' or '/', spaces, or special chars).`;
          else if (bn === 'main') resp = '✗ Pick a feature branch name, not main.';
          else { r.branch = bn; playChime('good'); resp = `✓ Switched to new branch '${bn}'. Run git status to verify!`; showToast(`✓ On branch ${bn}!`); }
        } else if (low === 'git status') {
          if (!r.inDir) resp = '✗ Run cd orderflow first.';
          else {
            resp = `On branch ${r.branch}\nnothing to commit, working tree clean`;
            if (r.branch !== 'main') { r.checkedStatus = true; S.verified[0] = true; playChime('good'); resp += '\n✓ Setup verified! Answer the 2 quick defense Qs in TeamChat.'; showToast('✓ Workspace setup complete!'); openApp('chat'); }
          }
        } else {
          const sh = runRealShell(cmd, { cwd: r.inDir ? 'C:\\work\\orderflow' : 'C:\\work', emptyRepo: !r.cloned });
          if (sh.handled) { if (sh.clear) { r.log = []; resp = ''; } else resp = sh.out; }
          else resp = `✗ Unrecognized command: "${cmd}". Try: help, ls -la, cat <file>, grep <term>, git status, docker ps, curl -i, or Quick insert.`;
        }
        r.log.push(resp); inp.value = ''; saveStorage(); renderAll();
        if (LIVE.active && LIVE.enabled) {
          if (/^git\s+/i.test(cmd)) {
            runLiveGit(cmd).then(lr => {
              if (!lr) return;
              const line = String(lr.out || '').split('\n').slice(0, 2).join(' | ');
              r.log[r.log.length - 1] = resp + `\n  ↳ Real Git: ${lr.ok ? '✓' : '✗'} ${line}`;
              renderOpenApps();
            });
          } else if (resp.startsWith('✗ Unrecognized')) {
            runLiveShell(cmd, getLiveRepoMap()).then(sr => {
              if (sr && sr.ok) { r.log[r.log.length - 1] = sr.out; renderOpenApps(); }
            });
          }
        }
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
      // #102 Build & Commit Terminal (cp .env.example .env, docker build, git add, git commit, git push + full Real Shell)
      const b = S.build;
      const useGhost = SHIFT_SEED === 0 && !S.blindMode;
      const dfOk = evalDockerfile(S.drafts.dockerfile).ok;
      const brName = S.repo.branch !== 'main' ? S.repo.branch : V.branch;
      const expected = !b.envCopied ? 'cp .env.example .env' : !b.imageBuilt ? 'docker build -t local/orderflow-api .' : !b.staged ? 'git add Dockerfile' : !b.committed ? 'git commit -m "Add API Dockerfile"' : !b.pushed ? `git push -u origin ${brName}` : '';
      const stepGuide = !b.envCopied ? '1/5: cp .env.example .env' : !b.imageBuilt ? (dfOk ? '2/5: docker build -t local/orderflow-api .' : '2/5: Complete Dockerfile above first') : !b.staged ? '3/5: git add Dockerfile' : !b.committed ? '4/5: git commit -m "..."' : !b.pushed ? `5/5: git push -u origin ${brName}` : '✓ Pushed!';
      const prompt = 'PS C:\\work\\orderflow>';
      const termActive = !b.envCopied || (dfOk && !b.pushed);
      botHost.innerHTML = `<div class="term-panel ${termActive ? 'pane-active' : ''}"><div class="term-hdr"><div class="panel-tabs"><span>Problems</span><span>Output</span><span class="on">Terminal · Build &amp; Git</span></div><div class="row" style="flex-wrap:nowrap"><span class="badge ${expected ? 'info' : 'good'}">${esc(stepGuide)}</span><button type="button" class="btn sm ghost" id="bTermReset" style="padding:1px 6px">Reset</button></div></div><pre class="term-out" id="bTermOut"></pre><div class="term-in-wrap"><span class="term-prompt">${prompt}</span><div class="ghost-box" id="bGhostBox"><div class="ghost-layer" id="bGhostLayer">${useGhost ? esc(expected) : ''}</div><input id="bTermIn" class="ghost-in" type="text" autocomplete="off" spellcheck="false" aria-label="Build terminal command" placeholder="${useGhost ? '' : 'Type Docker or Git command (Shift #2+ Recall Mode)...'}"></div>${expected && useGhost ? '<button type="button" class="tab-hint" id="bTabFill" title="Complete command (Tab)">Tab ↹</button>' : ''}<button type="button" class="btn primary sm" id="bTermRun">Run</button></div><details class="quick-drawer"><summary>Stuck? Quick insert ▸</summary><div class="row" style="margin-top:5px"><button type="button" class="btn sm" data-bcmd="cp .env.example .env">cp .env.example .env</button><button type="button" class="btn sm" data-bcmd="docker build -t local/orderflow-api .">docker build ...</button><button type="button" class="btn sm" data-bcmd="git add Dockerfile">git add Dockerfile</button><button type="button" class="btn sm" data-bcmd='git commit -m "Add API Dockerfile"'>git commit -m ...</button><button type="button" class="btn sm" data-bcmd="git push -u origin ${brName}">git push</button></div></details></div>`;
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
          const sh = runRealShell(cmd, { cwd: 'C:\\work\\orderflow', emptyRepo: false });
          if (sh.handled) { if (sh.clear) { b.log = []; resp = ''; } else resp = sh.out; }
          else resp = `✗ Unrecognized command. Try: cp .env.example .env | docker build -t local/orderflow-api . | git add Dockerfile | git commit -m "Add API Dockerfile" | git push -u origin ${brName} | ls -la | git diff | docker images`;
        }
        b.log.push(resp); inp.value = ''; saveStorage(); renderAll();
        if (LIVE.active && LIVE.enabled) {
          if (/^git\s+/i.test(cmd)) {
            runLiveGit(cmd, { 'Dockerfile': S.drafts.dockerfile }).then(lr => {
              if (!lr) return;
              const line = String(lr.out || '').split('\n').slice(0, 2).join(' | ');
              b.log[b.log.length - 1] = resp + `\n  ↳ Real Git: ${lr.ok ? '✓' : '✗'} ${line}`;
              renderOpenApps();
            });
          } else if (/^docker\s+build\b/i.test(cmd) && evalDockerfile(S.drafts.dockerfile).ok && LIVE.caps?.docker) {
            runLiveDocker('build', { dockerfile: S.drafts.dockerfile, dockerignore: REPO_FILES['.dockerignore'], tag: 'local/orderflow-api' }).then(dr => {
              if (!dr) return;
              const tail = String(dr.out || '').trim().split('\n').slice(-2).join(' | ');
              b.log[b.log.length - 1] = resp + `\n  ↳ Real Docker ${dr.version || ''}: ${dr.ok ? '✓' : '✗'} ${tail}`;
              renderOpenApps();
            });
          } else if (resp.startsWith('✗ Unrecognized')) {
            runLiveShell(cmd, getLiveRepoMap()).then(sr => {
              if (sr && sr.ok) { b.log[b.log.length - 1] = sr.out; renderOpenApps(); }
            });
          }
        }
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
      const liveConflictBtn = LIVE.active && LIVE.enabled ? '<button type="button" class="btn sm" id="liveConflictBtn" title="Run real git merge origin/feature/cart-ai in local sandbox">⎇ Real Git Conflict</button>' : '';
      botHost.innerHTML = `<div class="term-panel"><div class="term-hdr"><div class="panel-tabs"><span>Problems</span><span>Output</span><span class="on">Terminal · ${LIVE.active && LIVE.enabled ? 'Live Python Pytest' : 'Pytest'}</span></div><div class="row">${liveConflictBtn}<button type="button" class="btn primary sm" id="pytestBtn">Run Pytest</button><button type="button" class="btn good sm" id="deployBtn" ${S.incident ? 'disabled title="Click Rollback &amp; Retry in TeamChat first"' : ''}>Deploy PR</button></div></div><pre class="term-out" id="pyTermOut" style="height:120px"></pre></div>`;
      botHost.querySelector('#pyTermOut').textContent = pr.terminal;
      const cbtn = botHost.querySelector('#liveConflictBtn');
      if (cbtn) cbtn.onclick = async () => {
        await runLiveGit('git fetch origin');
        const mr = await runLiveGit('git merge origin/feature/cart-ai');
        if (mr && mr.conflictFile) {
          S.drafts.python = mr.conflictFile;
          S.vscFile = 'src/cart.py';
          pr.terminal = '$ git fetch origin && git merge origin/feature/cart-ai\n' + mr.out + '\nResolve the real Git conflict markers in src/cart.py above and re-run Pytest!';
          showToast('⎇ Real 2-branch Git merge conflict loaded into src/cart.py!');
          saveStorage(); renderAll();
        } else {
          pr.terminal = '$ git merge origin/feature/cart-ai\n' + (mr ? mr.out : 'Already merged (Reset Sandbox in ⚡ LIVE PC to replay).');
          renderOpenApps();
        }
      };
      botHost.querySelector('#pytestBtn').onclick = async () => {
        const jsRes = evalPython(S.drafts.python, S.drafts.testCart);
        if (LIVE.active && LIVE.enabled) {
          // Primary Real Python grader: executes both src/cart.py AND user's tests/test_cart.py (with mutation check!)
          const liveR = await runLivePython('cart', { 'src/cart.py': S.drafts.python, 'tests/test_cart.py': S.drafts.testCart });
          if (liveR) {
            const allPass = liveR.ok;
            pr.pytestPassed = allPass; pr.testedCode = allPass ? S.drafts.python : ''; pr.testedTestCode = allPass ? S.drafts.testCart : '';
            pr.terminal = `$ python -m unittest (Live PC · Real Python ${LIVE.caps?.python || ''})\n${liveR.out}` + (allPass ? '\n✓ Real Python suite + mutation check passed! Push, approve & merge PR #184 in GitHub.' : '');
            S.verified[6] = false; S.defenseAns[6] = {};
            playChime(allPass ? 'good' : 'bad');
            if (allPass) showToast('✓ Real Python tests passed!');
            saveStorage(); renderAll();
            return;
          }
        }
        pr.pytestPassed = jsRes.allPass; pr.testedCode = jsRes.allPass ? S.drafts.python : ''; pr.testedTestCode = jsRes.allPass ? S.drafts.testCart : '';
        pr.terminal = '$ pytest -v tests/test_cart.py\n' + jsRes.results.map(x => `${x.pass ? '✓ PASS' : '✗ FAIL'} ${x.name}\n       ${x.detail}`).join('\n') + '\n' + (jsRes.allPass ? `${jsRes.results.length} passed! Push, approve & merge PR #184 in GitHub.` : 'Tests failed.');
        S.verified[6] = false; S.defenseAns[6] = {};
        playChime(jsRes.allPass ? 'good' : 'bad');
        if (jsRes.allPass) showToast(`✓ ${jsRes.results.length}/${jsRes.results.length} Pytest passed!`);
        saveStorage(); renderAll();
      };
      botHost.querySelector('#deployBtn').onclick = () => {
        if (S.incident) { showToast('Resolve the active Production Incident (Rollback & Retry in TeamChat) first.'); openApp('chat'); return; }
        const okTest = pr.pytestPassed && pr.testedCode === S.drafts.python && pr.testedTestCode === S.drafts.testCart;
        if (!okTest) { triggerIncident('Unverified PR deployed! Conflict markers, weak tests, or shared defaults can break checkout.'); return; }
        if (!pr.merged || pr.pushed !== S.drafts.python) { pr.terminal += '\n✗ Deployment blocked: push & merge this exact tested revision in GitHub PR #184 first.'; pr.ghNotice = '✗ Merge this exact tested revision before deploying.'; saveStorage(); renderOpenApps(); return; }
        pr.terminal += '\n✓ Simulated deployment complete!'; S.verified[6] = true; saveStorage(); showToast('✓ Patch deployed!'); openApp('chat'); renderAll();
      };
    } else if (m === 17) {
      const prompt = 'PS C:\\work\\orderflow>';
      botHost.innerHTML = `<div class="term-panel"><div class="term-hdr"><div class="panel-tabs"><span>Problems</span><span>Output</span><span class="on">Terminal · Multi-File Pytest &amp; Shell</span></div><div class="row"><button type="button" class="btn primary sm" id="mfPytestBtn">▶ Run pytest -v</button></div></div><pre class="term-out" id="mfTermOut" style="height:108px"></pre><div class="term-in-wrap"><span class="term-prompt">${prompt}</span><input id="mfTermIn" class="ghost-in" type="text" autocomplete="off" spellcheck="false" placeholder="Run pytest -v, git diff, grep -rn cursor, ls -la..."><button type="button" class="btn primary sm" id="mfTermRun">Run</button></div></div>`;
      const out = botHost.querySelector('#mfTermOut'); out.textContent = S.mf.log.join('\n'); requestAnimationFrame(() => { out.scrollTop = out.scrollHeight; });
      const inp = botHost.querySelector('#mfTermIn');
      const runMfCmd = async cmdStr => {
        const raw = (cmdStr || inp.value || '').trim(); if (!raw) return;
        S.mf.log.push(`${prompt} ${raw}`);
        inp.value = '';
        if (/^pytest\b/i.test(raw) && LIVE.active && LIVE.enabled) {
          const liveR = await runLivePython('multifile', { 'src/auth.py': S.drafts.mfAuth, 'src/orders_repo.py': S.drafts.mfRepo, 'tests/test_orders_api.py': S.drafts.mfTests });
          const jsTestsOk = evalMultiFileFeature(S.drafts.mfAuth, S.drafts.mfRepo, S.drafts.mfTests).testsOk;
          if (liveR) {
            const allOk = liveR.ok && jsTestsOk;
            S.mf.pytestPassed = allOk;
            playChime(allOk ? 'good' : 'bad');
            S.mf.log.push(`$ python -m unittest (Live PC · Real Python ${LIVE.caps?.python || ''})\n${liveR.out}` + (!jsTestsOk ? '\n✗ Add valid expired-JWT (401) & cursor assertions in tests/test_orders_api.py.' : allOk ? '\n✓ All 3 files + regression tests verified by real Python!' : ''));
            if (allOk) { S.verified[17] = true; showToast('✓ All 3 files passed on real Python!'); openApp('chat'); }
            saveStorage(); renderAll(); return;
          }
        }
        const sh = runRealShell(raw, { cwd: 'C:\\work\\orderflow', emptyRepo: false });
        if (sh.handled) { if (sh.clear) S.mf.log = []; else S.mf.log.push(sh.out); }
        else if (LIVE.active && LIVE.enabled) {
          const sr = await runLiveShell(raw, getLiveRepoMap());
          S.mf.log.push(sr ? sr.out : 'Try: pytest -v | git diff | grep -rn exp src/auth.py | ls -la');
        } else {
          S.mf.log.push('Try: pytest -v | git diff | grep -rn exp src/auth.py | ls -la | cat src/orders_repo.py');
        }
        saveStorage(); renderAll();
      };
      botHost.querySelector('#mfPytestBtn').onclick = () => runMfCmd('pytest -v');
      botHost.querySelector('#mfTermRun').onclick = () => runMfCmd();
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runMfCmd(); } });
    } else if (m === 18) {
      const prompt = 'PS C:\\work\\orderflow\\node>';
      botHost.innerHTML = `<div class="term-panel"><div class="term-hdr"><div class="panel-tabs"><span>Problems</span><span>Output</span><span class="on">Terminal · ${LIVE.active && LIVE.enabled ? 'Live Node.js' : 'Node.js'}</span></div><div class="row"><button type="button" class="btn primary sm" id="nodeTestBtn">▶ Run node --test</button></div></div><pre class="term-out" id="nodeTermOut" style="height:108px"></pre><div class="term-in-wrap"><span class="term-prompt">${prompt}</span><input id="nodeTermIn" class="ghost-in" type="text" autocomplete="off" spellcheck="false" placeholder="Run node --test or npm ci..."><button type="button" class="btn primary sm" id="nodeTermRun">Run</button></div></div>`;
      const out = botHost.querySelector('#nodeTermOut'); out.textContent = S.nodeTask.log.join('\n'); requestAnimationFrame(() => { out.scrollTop = out.scrollHeight; });
      const inp = botHost.querySelector('#nodeTermIn');
      const runNodeCmd = async cmdStr => {
        const raw = (cmdStr || inp.value || '').trim(); if (!raw) return;
        S.nodeTask.log.push(`${prompt} ${raw}`);
        inp.value = '';
        if (/^npm\s+ci$/i.test(raw)) {
          S.nodeTask.log.push('✓ added 0 packages from package-lock.json in 0.28s (exact lockfile match, 0 drift)');
          playChime('good'); saveStorage(); renderAll(); return;
        }
        if (/^(?:node\s+--test|npm\s+test)/i.test(raw)) {
          if (LIVE.active && LIVE.enabled) {
            const nr = await runLiveNode(S.drafts.nodeAsync);
            if (nr) {
              S.nodeTask.passed = nr.ok;
              S.nodeTask.log.push(`$ node --test (Live PC · Real Node.js)\n${nr.out}`);
              playChime(nr.ok ? 'good' : 'bad');
              if (nr.ok) { S.verified[18] = true; showToast('✓ Real Node.js async tests passed!'); openApp('chat'); }
              saveStorage(); renderAll(); return;
            }
          }
          const res = await evalNodeAsync(S.drafts.nodeAsync);
          S.nodeTask.passed = res.ok;
          S.nodeTask.log.push('$ node --test checkout.test.mjs\n' + res.results.map(x => `${x.pass ? '✓ PASS' : '✗ FAIL'} ${x.name}\n       ${x.detail}`).join('\n') + (res.ok ? '\n✓ 2 passed!' : ''));
          playChime(res.ok ? 'good' : 'bad');
          if (res.ok) { S.verified[18] = true; showToast('✓ Node.js async tests passed!'); openApp('chat'); }
          saveStorage(); renderAll(); return;
        }
        const sh = runRealShell(raw, { cwd: 'C:\\work\\orderflow\\node', emptyRepo: false });
        S.nodeTask.log.push(sh.handled ? sh.out : 'Try: node --test | npm ci | cat node/package.json');
        saveStorage(); renderAll();
      };
      botHost.querySelector('#nodeTestBtn').onclick = () => runNodeCmd('node --test');
      botHost.querySelector('#nodeTermRun').onclick = () => runNodeCmd();
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runNodeCmd(); } });
    } else if (m === 21) {
      botHost.innerHTML = `<div class="term-panel"><div class="term-hdr"><div class="panel-tabs"><span>Problems</span><span>Output</span><span class="on">Terminal · ${LIVE.active && LIVE.enabled && LIVE.caps?.node ? 'Live Node.js React Hook Test' : 'React Hook Test'}</span></div><button type="button" class="btn primary sm" id="rxTestBtn">▶ Run React Tests</button></div><pre class="term-out" id="rxTermOut" style="height:110px"></pre></div>`;
      const out = botHost.querySelector('#rxTermOut'); out.textContent = S.reactTask.log.join('\n'); requestAnimationFrame(() => { out.scrollTop = out.scrollHeight; });
      botHost.querySelector('#rxTestBtn').onclick = async () => {
        if (LIVE.active && LIVE.enabled) {
          const nr = await runLiveNode(S.drafts.reactCode, 'react');
          if (nr) {
            S.reactTask.passed = nr.ok;
            S.reactTask.log.push(`$ node --test cart.test.mjs (Live PC · Real Node.js)\n${nr.out}`);
            playChime(nr.ok ? 'good' : 'bad');
            if (nr.ok) { S.verified[21] = true; showToast('✓ Real Node.js React hook tests passed!'); openApp('chat'); }
            saveStorage(); renderAll(); return;
          }
        }
        const res = await evalReactFix(S.drafts.reactCode);
        S.reactTask.passed = res.ok;
        S.reactTask.log.push('$ node --test cart.test.mjs\n' + res.results.map(x => `${x.pass ? '✓ PASS' : '✗ FAIL'} ${x.name}\n       ${x.detail}`).join('\n'));
        playChime(res.ok ? 'good' : 'bad');
        if (res.ok) { S.verified[21] = true; showToast('✓ React hooks & immutable state passed!'); openApp('chat'); }
        saveStorage(); renderAll();
      };
    } else if (m === 22) {
      botHost.innerHTML = `<div class="term-panel"><div class="term-hdr"><div class="panel-tabs"><span>Problems</span><span>Output</span><span class="on">Terminal · ${LIVE.active && LIVE.enabled && LIVE.caps?.node ? 'Live Node.js Express Test' : 'Express Middleware Test'}</span></div><button type="button" class="btn primary sm" id="mwTestBtn">▶ Run Middleware Tests</button></div><pre class="term-out" id="mwTermOut" style="height:110px"></pre></div>`;
      const out = botHost.querySelector('#mwTermOut'); out.textContent = S.mwTask.log.join('\n'); requestAnimationFrame(() => { out.scrollTop = out.scrollHeight; });
      botHost.querySelector('#mwTestBtn').onclick = async () => {
        if (LIVE.active && LIVE.enabled) {
          const nr = await runLiveNode(S.drafts.expressCode, 'express');
          if (nr) {
            S.mwTask.passed = nr.ok;
            S.mwTask.log.push(`$ node --test router.test.mjs (Live PC · Real Node.js)\n${nr.out}`);
            playChime(nr.ok ? 'good' : 'bad');
            if (nr.ok) { S.verified[22] = true; showToast('✓ Real Node.js middleware tests passed!'); openApp('chat'); }
            saveStorage(); renderAll(); return;
          }
        }
        const res = evalExpressMiddleware(S.drafts.expressCode);
        S.mwTask.passed = res.ok;
        S.mwTask.log.push('$ node --test router.test.mjs\n' + res.results.map(x => `${x.pass ? '✓ PASS' : '✗ FAIL'} ${x.name}\n       ${x.detail}`).join('\n'));
        playChime(res.ok ? 'good' : 'bad');
        if (res.ok) { S.verified[22] = true; showToast('✓ Express middleware order & 401 guard passed!'); openApp('chat'); }
        saveStorage(); renderAll();
      };
    } else if (m === 23) {
      botHost.innerHTML = `<div class="term-panel"><div class="term-hdr"><div class="panel-tabs"><span>Problems</span><span>Output</span><span class="on">Terminal · ${LIVE.active && LIVE.enabled ? 'Live SQLite3 Migration Runner' : 'Migration Runner'}</span></div><button type="button" class="btn primary sm" id="migRunBtn">▶ Test Migration on Populated DB</button></div><pre class="term-out" id="migTermOut" style="height:110px"></pre></div>`;
      const out = botHost.querySelector('#migTermOut'); out.textContent = S.migTask.log.join('\n'); requestAnimationFrame(() => { out.scrollTop = out.scrollHeight; });
      botHost.querySelector('#migRunBtn').onclick = async () => {
        if (LIVE.active && LIVE.enabled) {
          const mr = await runLiveMigration(S.drafts.migrationSql);
          if (mr) {
            S.migTask.passed = mr.ok;
            S.migTask.log.push('$ sqlite3 orderflow.db < migrations/004_add_phone.sql (Live PC · Real SQLite3)\n' + mr.out);
            playChime(mr.ok ? 'good' : 'bad');
            if (mr.ok) { S.verified[23] = true; showToast('✓ Real SQLite3 migration succeeded (4/4 rows preserved)!'); openApp('chat'); }
            saveStorage(); renderAll(); return;
          }
        }
        const res = evalDbMigration(S.drafts.migrationSql);
        S.migTask.passed = res.ok;
        S.migTask.log.push('$ sqlite3 orderflow.db < migrations/004_add_phone.sql\n' + (res.ok ? '✓ Migration applied cleanly! Added column `phone` while preserving all 4 existing rows.' : '✗ OperationalError:\n- ' + res.reasons.join('\n- ')));
        playChime(res.ok ? 'good' : 'bad');
        if (res.ok) { S.verified[23] = true; showToast('✓ Backward-compatible migration verified!'); openApp('chat'); }
        saveStorage(); renderAll();
      };
    } else if (m === 24) {
      const tsLbl = LIVE.active && LIVE.enabled && LIVE.caps?.tsc ? 'Live tsc --strict + Node.js' : LIVE.active && LIVE.enabled && LIVE.caps?.nodeTs ? 'Live Node 24 Type-Strip + Strict Checks' : 'TypeScript Static + Runtime Runner';
      botHost.innerHTML = `<div class="term-panel"><div class="term-hdr"><div class="panel-tabs"><span>Problems</span><span>Output</span><span class="on">Terminal · ${tsLbl}</span></div><button type="button" class="btn primary sm" id="tsTestBtn">▶ Run TypeScript Tests</button></div><pre class="term-out" id="tsTermOut" style="height:110px"></pre></div>`;
      const out = botHost.querySelector('#tsTermOut'); out.textContent = S.tsTask.log.join('\n'); requestAnimationFrame(() => { out.scrollTop = out.scrollHeight; });
      botHost.querySelector('#tsTestBtn').onclick = async () => {
        if (LIVE.active && LIVE.enabled) {
          const nr = await runLiveNode(S.drafts.tsCode, 'typescript');
          if (nr) {
            S.tsTask.passed = nr.ok;
            S.tsTask.log.push(`$ node --test order_total.test.ts (Live PC · Native Node TypeScript)\n${nr.out}`);
            playChime(nr.ok ? 'good' : 'bad');
            if (nr.ok) { S.verified[24] = true; showToast('✓ Real Node 24 TypeScript tests passed!'); openApp('chat'); }
            saveStorage(); renderAll(); return;
          }
        }
        const res = evalTypeScript(S.drafts.tsCode);
        S.tsTask.passed = res.ok;
        S.tsTask.log.push('$ node --test order_total.test.ts\n' + res.results.map(x => `${x.pass ? '✓ PASS' : '✗ FAIL'} ${x.name}\n       ${x.detail}`).join('\n'));
        playChime(res.ok ? 'good' : 'bad');
        if (res.ok) { S.verified[24] = true; showToast('✓ Strict TypeScript tests passed!'); openApp('chat'); }
        saveStorage(); renderAll();
      };
    }
  }

