  // --- APP 3: AUTHENTIC DOCKER DESKTOP ---
  function renderDocker() {
    const host = $('body-docker'), dk = S.docker, up = dk.status === 'Running';
    const nav = dk.nav || 'containers';
    const mainBody = nav === 'images'
      ? `<div class="row" style="justify-content:space-between;margin-bottom:10px"><b style="font-size:15px">Images</b><span class="badge info">Local Registry</span></div><table class="dk-tbl"><thead><tr><th>Repository</th><th>Tag</th><th>Status</th><th>Size</th></tr></thead><tbody><tr><td><code>local/orderflow-api</code></td><td><code>latest</code></td><td><span class="badge ${S.build.imageBuilt || up ? 'good' : 'warn'}">${S.build.imageBuilt || up ? 'Built (#102 ✓)' : 'Prebuilt base'}</span></td><td>148 MB</td></tr><tr><td><code>postgres</code></td><td><code>16-sim</code></td><td><span class="badge good">In use</span></td><td>412 MB</td></tr></tbody></table>`
      : nav === 'volumes'
        ? `<div class="row" style="justify-content:space-between;margin-bottom:10px"><b style="font-size:15px">Volumes</b><span class="badge">Persistent Data</span></div><table class="dk-tbl"><thead><tr><th>Volume Name</th><th>Mounted By</th><th>Driver</th></tr></thead><tbody><tr><td><code>orderflow_pgdata</code></td><td>orderflow-db (<code>/var/lib/postgresql/data</code>)</td><td>local</td></tr></tbody></table><div class="small muted">Named volumes persist Postgres rows across container restarts (unlike ephemeral container filesystems).</div>`
        : nav === 'builds'
          ? `<div class="row" style="justify-content:space-between;margin-bottom:10px"><b style="font-size:15px">Build Cache</b><span class="badge ${S.build.imageBuilt ? 'good' : ''}">${S.build.imageBuilt ? 'Cached' : 'Idle'}</span></div><pre class="term-out" style="height:180px;border:1px solid #2b3746;border-radius:6px">${S.build.imageBuilt ? '[1/5] FROM python:3.12-slim  CACHED\n[2/5] WORKDIR /app  CACHED\n[3/5] COPY requirements.txt . && RUN pip install --no-cache-dir -r requirements.txt  CACHED\n[4/5] COPY . .  DONE (.dockerignore excluded .env & .git/)\n[5/5] CMD ["python", "src/routes.py"]' : 'No custom builds recorded yet — run docker build -t local/orderflow-api . in #102.'}</pre>`
          : `<div class="row" style="justify-content:space-between;margin-bottom:10px"><b style="font-size:15px">Containers</b><div class="row">${S.build.imageBuilt ? '<span class="badge info">local/orderflow-api built (#102 ✓)</span>' : ''}<span class="badge ${up ? 'good' : 'bad'}">Engine: ${up ? 'Healthy' : 'Attention needed'}</span></div></div><table class="dk-tbl" data-tour="dk-table"><thead><tr><th>Name</th><th>Image</th><th>Status</th><th>Port(s)</th><th>Actions</th></tr></thead><tbody><tr><td><span class="dot ${up ? 'good' : 'bad'}"></span> <b>orderflow-api</b></td><td class="small muted">local/orderflow-api</td><td><span class="badge ${up ? 'good' : 'bad'}">${esc(dk.status)}</span></td><td><code>${esc(dk.port)}</code></td><td><button type="button" class="btn primary sm" id="dkEditBtn" data-tour="dk-edit">Edit Compose →</button></td></tr><tr><td><span class="dot good"></span> <span class="muted">orderflow-db</span></td><td class="small muted">postgres:16-sim</td><td><span class="badge good">Running</span></td><td><code>5432:5432</code></td><td><span class="small muted">Healthy</span></td></tr></tbody></table><div class="subtabs" style="margin-bottom:8px"><button type="button" class="subtab ${dk.tab === 'logs' ? 'active' : ''}" data-dkt="logs">Logs</button><button type="button" class="subtab ${dk.tab === 'env' ? 'active' : ''}" data-dkt="env">Environment</button><button type="button" class="subtab ${dk.tab === 'inspect' ? 'active' : ''}" data-dkt="inspect">Health</button></div><pre class="term-out" data-tour="dk-logs" style="height:200px;border:1px solid #2b3746;border-radius:6px">${esc(dk.tab === 'logs' ? dk.logs : dk.tab === 'env' ? (up ? `NODE_ENV=production\n${V.docker.env}=******** (set)` : `NODE_ENV=production\n${V.docker.env}=<missing — required!>`) : `Port: ${dk.port}\nInternal: 0.0.0.0:${V.docker.port}\nHealth: ${dk.health}`)}</pre>`;
    host.innerHTML = `<div class="dk-shell"><div class="dk-nav"><button type="button" class="dk-nav-item ${nav === 'containers' ? 'active' : ''}" data-dkn="containers" style="border:0;text-align:left;width:100%;background:${nav === 'containers' ? '#1d63ed' : 'transparent'}">▣ Containers</button><button type="button" class="dk-nav-item ${nav === 'images' ? 'active' : ''}" data-dkn="images" style="border:0;text-align:left;width:100%;background:${nav === 'images' ? '#1d63ed' : 'transparent'}">◫ Images ${S.build.imageBuilt ? '<span class="badge good" style="margin-left:auto;padding:0 5px;font-size:10px">1</span>' : ''}</button><button type="button" class="dk-nav-item ${nav === 'volumes' ? 'active' : ''}" data-dkn="volumes" style="border:0;text-align:left;width:100%;background:${nav === 'volumes' ? '#1d63ed' : 'transparent'}">▤ Volumes</button><button type="button" class="dk-nav-item ${nav === 'builds' ? 'active' : ''}" data-dkn="builds" style="border:0;text-align:left;width:100%;background:${nav === 'builds' ? '#1d63ed' : 'transparent'}">⚙ Builds</button></div><div class="dk-main">${mainBody}</div></div>`;
    host.querySelectorAll('[data-dkn]').forEach(b => { b.onclick = () => { dk.nav = b.dataset.dkn; renderDocker(); }; });
    const eb = host.querySelector('#dkEditBtn'); if (eb) eb.onclick = () => { S.seenLogs.docker = true; S.vscFile = 'docker-compose.yml'; saveStorage(); openApp('vscode', 'right'); renderRibbon(); };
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
      ['payments', 'POST', '/payments (Idempotency)'],
      ['redis', 'GET', `/users/${V.user.id}/plan (Redis)`],
      ['iam', 'GET', '/invoices/inv-402.pdf (S3 IAM)']
    ];
    host.innerHTML = `<div class="pm-shell"><div class="pm-side"><div class="vsc-side-hdr">Collections · OrderFlow</div>${reqs.map(([k, met, lbl]) => `<button type="button" class="pm-req-btn ${k === reqKey ? 'active' : ''}" data-pmr="${k}"><span class="small" style="color:${met === 'GET' ? '#6bdd9a' : '#ffe47e'};font-weight:700">${met}</span><span>${lbl}</span></button>`).join('')}</div><div class="pm-main" id="pmMain"></div></div>`;
    host.querySelectorAll('[data-pmr]').forEach(b => {
      b.onclick = () => {
        S.api.activeReq = b.dataset.pmr;
        renderPostman();
      };
    });
    const main = host.querySelector('#pmMain');

    if (reqKey === 'redis') {
      const rd = S.redis;
      const sz = new Blob([rd.lastResp || '']).size;
      main.innerHTML = `<div id="pmRedisViz"></div><div class="pm-urlbar" data-tour="pm-urlbar"><span class="pm-method get">GET</span><input class="pm-url" value="http://localhost:${V.docker.freePort}/users/${V.user.id}/plan" readonly><button type="button" class="btn orange" id="pmRdGet">GET Plan</button><button type="button" class="btn primary sm" id="pmRdUpgrade">POST Upgrade → Pro</button><button type="button" class="btn sm ghost" id="pmRdReset">Reset</button></div><div class="small muted"><span class="badge info">Postgres DB: ${esc(rd.dbPlan)}</span> <span class="badge ${rd.cacheVal ? 'warn' : ''}">Redis plan:${V.user.id} = ${rd.cacheVal ? esc(rd.cacheVal) + (rd.cacheTtl ? ` (TTL ${rd.cacheTtl}s)` : ' (NO TTL!)') : '(empty)'}</span> <span class="badge ${rd.reproStale ? 'good' : ''}">${rd.reproStale ? '✓' : '○'} Stale HIT seen</span></div><div class="row" style="justify-content:space-between"><span class="small muted">Response · Pretty JSON</span><div class="pm-resp-meta"><span class="badge ${rd.lastStatus.includes('✓') ? 'good' : rd.lastStatus.includes('STALE') ? 'bad' : ''}">${esc(rd.lastStatus)}</span><span>6 ms</span><span>${sz} B</span></div></div><pre class="term-out" data-tour="pm-resp" style="height:135px;border:1px solid #333;border-radius:6px">${esc(rd.lastResp)}</pre>`;
      main.querySelector('#pmRedisViz').append(buildVizStrip(19));
      main.querySelector('#pmRdReset').onclick = () => { rd.dbPlan = 'free'; rd.cacheVal = null; rd.cacheTtl = null; rd.lastStatus = 'Reset'; rd.lastResp = 'Cache cleared & DB reset to "free".'; renderPostman(); };
      main.querySelector('#pmRdUpgrade').onclick = async () => {
        let st = evalRedisCache(S.drafts.redisCache);
        if (LIVE.active && LIVE.enabled) {
          const lr = await runLivePython('redis', { 'src/plan_cache.py': S.drafts.redisCache });
          if (lr) st = { ...st, ok: lr.ok, invalidates: lr.ok || st.invalidates };
        }
        rd.dbPlan = 'pro';
        if (st.invalidates) { rd.cacheVal = null; rd.cacheTtl = null; }
        rd.lastStatus = st.invalidates ? '200 OK · Upgraded & Redis key evicted' : '200 OK · Upgraded in Postgres (Redis NOT evicted!)';
        rd.lastResp = JSON.stringify({ ok: true, db_plan: 'pro', redis_evicted: !!st.invalidates, next: 'Now click GET Plan to verify what the API returns!' }, null, 2);
        saveStorage(); renderAll();
      };
      main.querySelector('#pmRdGet').onclick = async () => {
        let st = evalRedisCache(S.drafts.redisCache);
        if (LIVE.active && LIVE.enabled) {
          const lr = await runLivePython('redis', { 'src/plan_cache.py': S.drafts.redisCache });
          if (lr) st = { ...st, ok: lr.ok, hasTtl: lr.ok || st.hasTtl, invalidates: lr.ok || st.invalidates };
        }
        if (rd.cacheVal) {
          const stale = rd.cacheVal !== rd.dbPlan;
          if (stale) {
            rd.reproStale = true;
            rd.lastStatus = '200 OK · X-Cache: HIT (STALE DATA!)';
            rd.lastResp = JSON.stringify({ user_id: V.user.id, plan: rd.cacheVal, x_cache: 'HIT', db_actual: rd.dbPlan, bug: 'Postgres says "pro" but Redis returned stale "free"! Fix src/plan_cache.py.' }, null, 2);
            playChime('bad'); showToast('Stale Redis HIT reproduced! Add TTL + redis.delete in src/plan_cache.py.');
          } else {
            rd.lastStatus = '200 OK · X-Cache: HIT';
            rd.lastResp = JSON.stringify({ user_id: V.user.id, plan: rd.cacheVal, x_cache: 'HIT', ttl_sec: rd.cacheTtl }, null, 2);
          }
        } else {
          rd.cacheVal = rd.dbPlan;
          rd.cacheTtl = st.hasTtl ? 300 : null;
          if (rd.dbPlan === 'pro' && st.ok) {
            rd.lastStatus = '200 OK · X-Cache: MISS -> Fresh "pro" cached (TTL 300s) ✓';
            rd.lastResp = JSON.stringify({ user_id: V.user.id, plan: 'pro', x_cache: 'MISS', cached_with_ttl: 300 }, null, 2);
            S.verified[19] = true; playChime('good'); showToast('✓ Stale Redis cache fixed & verified!'); openApp('chat');
          } else {
            rd.lastStatus = '200 OK · X-Cache: MISS (cached)';
            rd.lastResp = JSON.stringify({ user_id: V.user.id, plan: rd.dbPlan, x_cache: 'MISS', ttl_sec: rd.cacheTtl, note: rd.dbPlan === 'free' ? 'Now click POST Upgrade -> Pro, then GET Plan again.' : 'Add a TTL (setex/ex=) and redis.delete in src/plan_cache.py.' }, null, 2);
          }
        }
        saveStorage(); renderAll();
      };
      return;
    }

    if (reqKey === 'iam') {
      const im = S.iam;
      const sz = new Blob([im.lastResp || '']).size;
      main.innerHTML = `<div id="pmIamViz"></div><div class="pm-urlbar" data-tour="pm-urlbar"><span class="pm-method get">GET</span><input class="pm-url" value="https://s3.orderflow.local/orderflow-invoices/receipts/inv-402.pdf" readonly><button type="button" class="btn orange" id="pmIamSend">Send</button></div><div class="small muted">Evaluates <code>infra/s3_policy.json</code> with AWS IAM rules (Explicit Deny &gt; Allow &gt; Default Deny + Least Privilege)</div><div class="row" style="justify-content:space-between"><span class="small muted">Response · AWS S3</span><div class="pm-resp-meta"><span class="badge ${im.lastStatus.includes('200') ? 'good' : im.lastStatus.includes('403') ? 'bad' : ''}">${esc(im.lastStatus)}</span><span>18 ms</span><span>${sz} B</span></div></div><pre class="term-out" data-tour="pm-resp" style="height:135px;border:1px solid #333;border-radius:6px">${esc(im.lastResp)}</pre>`;
      main.querySelector('#pmIamViz').append(buildVizStrip(20));
      main.querySelector('#pmIamSend').onclick = () => {
        const res = evalCloudIam(S.drafts.cloudIam);
        if (!res.ok) {
          im.reproDenied = true;
          im.lastStatus = res.overbroad ? '403 Policy Rejected (Wildcard Violation)' : '403 AccessDenied';
          im.lastResp = JSON.stringify({ error: res.overbroad ? 'SecurityPolicyViolation' : 'AccessDenied', bucket: 'orderflow-invoices', key: 'receipts/inv-402.pdf', details: res.reasons }, null, 2);
          playChime('bad'); showToast('403 AccessDenied — inspect infra/s3_policy.json in VS Code.');
        } else {
          im.lastStatus = '200 OK · Presigned PDF Ready ✓';
          im.lastResp = JSON.stringify({ ok: true, status: 200, action: 's3:GetObject', resource: 'arn:aws:s3:::orderflow-invoices/receipts/inv-402.pdf', least_privilege: 'verified' }, null, 2);
          S.verified[20] = true; playChime('good'); showToast('✓ Least-privilege S3 IAM policy verified!'); openApp('chat');
        }
        saveStorage(); renderAll();
      };
      return;
    }

    if (reqKey === 'fresh') {
      const au = S.author;
      const sz = new Blob([au.resp || '']).size;
      const jsonPills = src => {
        let d = null; try { d = JSON.parse(src); } catch (_) {}
        const vJson = !!d && typeof d === 'object';
        const vOid = vJson && typeof d.order_id === 'string' && d.order_id.trim().length > 0;
        const vId = vJson && Number.isInteger(d?.customer?.id);
        const vEm = vJson && typeof d?.customer?.email === 'string' && d.customer.email.includes('@');
        return `<div class="chk-pills"><span class="chk-pill ${vJson ? 'ok' : ''}">${vJson ? '✓' : '○'} Valid JSON</span><span class="chk-pill ${vOid ? 'ok' : ''}">${vOid ? '✓' : '○'} order_id</span><span class="chk-pill ${vId ? 'ok' : ''}">${vId ? '✓' : '○'} customer.id (int)</span><span class="chk-pill ${vEm ? 'ok' : ''}">${vEm ? '✓' : '○'} customer.email</span></div>`;
      };
      main.innerHTML = `<div id="pmFreshViz"></div><div class="pm-urlbar" data-tour="pm-urlbar"><span class="pm-method">POST</span><input class="pm-url" value="http://localhost:${V.docker.freePort}/orders" readonly><button type="button" class="btn orange" id="pmFreshSend">Send</button></div><div class="subtabs" data-tour="pm-tabs"><button type="button" class="subtab active">Body (raw · JSON)</button><button type="button" class="subtab" disabled>Authorization ✓</button></div><div id="freshPillHost">${jsonPills(S.drafts.freshApiBody)}</div><div class="small muted">Target values: <code>order_id: "${V.api.freshOrderId}"</code>, <code>customer.id: ${V.user.id}</code>, <code>customer.email: "${V.user.email}"</code>.</div><div id="pmFreshSlot"></div><div class="row" style="justify-content:space-between"><span class="small muted">Response · Pretty JSON</span><div class="pm-resp-meta"><span class="badge ${au.postOk ? 'good' : au.status.includes('422') ? 'bad' : ''}">${esc(au.status)}</span><span>36 ms</span><span>${sz} B</span></div></div><pre class="term-out" data-tour="pm-resp" style="height:105px;border:1px solid #333;border-radius:6px">${esc(au.resp)}</pre>`;
      main.querySelector('#pmFreshViz').append(buildVizStrip(2));
      const sendFresh = async () => {
        const res = evalBlankJsonOrder(S.drafts.freshApiBody);
        let liveMs = 36, viaLive = false;
        if (LIVE.active && LIVE.enabled) {
          const lr = await runLiveHttp({ mode: 'orders', body: S.drafts.freshApiBody, expectedOrderId: V.api.freshOrderId, expectedUserId: V.user.id, expectedEmail: V.user.email, orderStatus: 'created' });
          if (lr && lr.status) {
            viaLive = true; liveMs = lr.ms || 12;
            if (!lr.ok) {
              au.postOk = false; au.status = `${lr.status} ${lr.status === 500 ? 'SQLite Persistence Error' : 'Unprocessable Entity'} (⚡ Live HTTP)`;
              au.resp = lr.body;
              playChime('bad'); saveStorage(); renderAll(); return;
            }
          }
        }
        if (!res.ok) {
          au.postOk = false; au.status = '422 Unprocessable Entity';
          au.resp = JSON.stringify({ error: 'validation failed', details: res.errors }, null, 2);
          playChime('bad'); saveStorage(); renderAll(); return;
        }
        const oid = res.data.order_id.trim();
        au.createdOrderId = oid; au.postOk = true; au.status = viaLive ? `201 Created · ⚡ Live Loopback HTTP (${liveMs} ms) ✓` : '201 Created · Saved to public.orders ✓';
        if (!S.sql.orders.some(o => o.order_id === oid)) S.sql.orders.push({ order_id: oid, user_id: res.data.customer.id, status: 'created' });
        au.resp = JSON.stringify({ ok: true, order_id: oid, user_id: res.data.customer.id, db_table: 'public.orders', engine: viaLive ? 'Live PC Loopback HTTP' : 'Browser Sim', next: `Now query SELECT ... FROM orders WHERE order_id = '${oid}'; in Supabase!` }, null, 2);
        playChime('good'); saveStorage(); showToast(`✓ 201 Created! Order ${oid} saved — verify it in Supabase.`); renderAll();
      };
      const ed = makeEditor('freshApiBody', S.drafts.freshApiBody, v => { S.drafts.freshApiBody = v; saveStorage(); const ph = main.querySelector('#freshPillHost'); if (ph) ph.innerHTML = jsonPills(v); renderRibbon(); }, 130);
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
      main.querySelector('#pmSqliSend').onclick = async () => {
        const val = (sq.input || '').trim();
        let safe = evalSqli(S.drafts.sqliCode).ok;
        if (LIVE.active && LIVE.enabled) {
          const lr = await runLivePython('sqli', { 'src/user_search.py': S.drafts.sqliCode }, { userId: V.user.id, ownerId: V.owner.id, userEmail: V.user.email });
          if (lr) safe = lr.ok;
        }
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
      const burstLbl = LIVE.active && LIVE.enabled ? '⚡ 10-Thread Live Burst' : 'Simulate Burst (429)';
      main.innerHTML = `<div id="pmPayViz"></div><div class="pm-urlbar" data-tour="pm-urlbar"><span class="pm-method">POST</span><input class="pm-url" value="http://localhost:${V.docker.freePort}/payments" readonly><button type="button" class="btn orange" id="pmPaySend">Send Payment</button><button type="button" class="btn sm" id="pmPayBurst" title="Fire rapid retry burst">${burstLbl}</button></div><div class="row" data-tour="pm-tabs"><span class="small muted">Header <code>Idempotency-Key</code>:</span><input id="pmPayKey" class="pm-url" style="max-width:190px;font-size:12px;padding:4px 8px" value="${esc(py.key)}"><span class="small muted">Sends with key: <b>${py.count}</b></span><button type="button" class="btn sm" id="pmPayReset">New Key</button></div><div class="small muted"><span class="badge ${py.reproDup ? 'good' : ''}">${py.reproDup ? '✓' : '○'} Duplicate seen</span> <span class="badge ${py.rateHit ? 'good' : ''}">${py.rateHit ? '✓' : '○'} Burst/429 tested</span> <span class="badge ${py.replayOk ? 'good' : ''}">${py.replayOk ? '✓' : '○'} Idempotent replay verified</span></div><div class="row" style="justify-content:space-between"><span class="small muted">Response · Pretty JSON</span><div class="pm-resp-meta"><span class="badge ${py.lastStatus.includes('✓') ? 'good' : py.lastStatus.includes('DUPLICATE') || py.lastStatus.includes('429') ? 'bad' : ''}">${esc(py.lastStatus)}</span><span>31 ms</span><span>${sz} B</span></div></div><pre class="term-out" data-tour="pm-resp" style="height:135px;border:1px solid #333;border-radius:6px">${esc(py.lastResp)}</pre>`;
      main.querySelector('#pmPayViz').append(buildVizStrip(14));
      main.querySelector('#pmPayKey').oninput = e => { py.key = e.target.value; py.count = 0; };
      main.querySelector('#pmPayReset').onclick = () => { py.key = 'pay-' + (9043 + Math.floor(Math.random() * 50)); py.count = 0; renderPostman(); };
      main.querySelector('#pmPayBurst').onclick = async () => {
        py.rateHit = true;
        if (LIVE.active && LIVE.enabled) {
          const br = await runLiveBurst(S.drafts.payCode, py.key, V.pay.amount);
          if (br && br.requests) {
            py.lastStatus = br.ok ? '200 OK · 10-Thread Burst Safe (1 charge, 9 replays ✓)' : `RACE / DUPLICATE · ${br.chargesCreated}/10 charges created!`;
            py.lastResp = JSON.stringify({ engine: 'Live PC · 10 real Python threads', ...br, rate_limit_note: 'Also honor HTTP 429 Retry-After: 5 with exponential backoff.' }, null, 2);
            if (!br.ok) py.reproDup = true;
            playChime(br.ok ? 'good' : 'bad'); saveStorage();
            showToast(br.ok ? '✓ 10-thread real concurrency burst: 1 charge, 9 replays!' : `✗ 10-thread burst billed ${br.chargesCreated} times! Patch src/payments.py.`);
            renderAll(); return;
          }
        }
        py.lastStatus = '429 Too Many Requests (Retry-After: 5)';
        py.lastResp = JSON.stringify({ error: 'rate_limit_exceeded', status: 429, retry_after_seconds: 5, guidance: 'Honor Retry-After: 5 header with exponential backoff instead of tight retries.' }, null, 2);
        const now = new Date().toTimeString().slice(0, 8);
        S.api.logs.push({ id: 'pay-429', time: now, level: 'WARN', status: '429', service: 'orderflow-api', msg: 'POST /payments -> 429 rate limit exceeded (Retry-After: 5)', detail: 'request_id: pay-429\nClient sent 12 retries in 1s without backoff.\nReturned HTTP 429 Too Many Requests with Retry-After: 5.' });
        S.api.selectedLog = S.api.logs.length - 1;
        playChime('bad'); saveStorage(); showToast('HTTP 429 logged · Honor Retry-After: 5'); renderAll();
      };
      main.querySelector('#pmPaySend').onclick = async () => {
        let safe = evalIdempotency(S.drafts.payCode).ok;
        if (LIVE.active && LIVE.enabled) {
          const lr = await runLivePython('idempotency', { 'src/payments.py': S.drafts.payCode });
          if (lr) safe = lr.ok;
        }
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
      main.querySelector('#pmSecSend').onclick = async () => {
        let ok = evalAuthz(S.drafts.authzCode).ok;
        if (LIVE.active && LIVE.enabled) {
          const lr = await runLivePython('authz', { 'src/auth.py': REPO_FILES['src/auth.py'], 'src/orders_repo.py': REPO_FILES['src/orders_repo.py'], 'src/orders_get.py': S.drafts.authzCode }, { userId: V.user.id, ownerId: V.owner.id, userEmail: V.user.email, userToken: V.user.token, ownerToken: V.owner.token, orderId: V.authz.orderId, ownOrderId: V.authz.ownOrderId });
          if (lr) ok = lr.ok;
        }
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

    const sendReq = async () => {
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
      if (LIVE.active && LIVE.enabled) {
        const lr = await runLiveHttp({ mode: 'orders', expectedToken: V.api.token, authHeader: auth, body: S.drafts.apiBody, orderStatus: 'queued' });
        if (lr && lr.status) {
          if (!lr.ok) {
            st.status = `${lr.status} ${lr.status === 401 ? 'Unauthorized' : lr.status === 500 ? 'SQLite Persistence Error' : 'Unprocessable Entity'} (⚡ Live HTTP · ${lr.ms}ms)`;
            st.ok = false; st.response = lr.body;
            S.api.logs.push({ id: rid, time: now, level: lr.status === 401 ? 'WARN' : 'ERROR', status: String(lr.status), service: 'orderflow-api', msg: `POST /orders -> ${lr.status} (Live PC HTTP)`, detail: `request_id: ${rid}\n${lr.body}` });
            S.api.selectedLog = S.api.logs.length - 1; S.verified[4] = false; playChime('bad'); saveStorage(); renderAll(); return;
          }
          let oid = 'A-102', cid = V.user.id, oStatus = 'queued';
          try { const pj = JSON.parse(lr.body); oid = pj.order_id || oid; cid = pj.customer_id || cid; oStatus = pj.status || oStatus; } catch (_) {}
          if (!S.sql.orders.some(o => o.order_id === oid)) S.sql.orders.push({ order_id: oid, user_id: cid, status: oStatus });
          st.status = `200 OK · ⚡ Live Loopback HTTP (${lr.ms} ms)`; st.ok = true; st.response = lr.body;
          S.api.logs.push({ id: rid, time: now, level: 'INFO', status: '200', service: 'orderflow-api', msg: `POST /orders -> 200 order ${oid} (Live PC HTTP)`, detail: `request_id: ${rid}\n✓ Real Python HTTPServer validated auth & schema in ${lr.ms}ms · Inserted ${oid} into public.orders.` });
          S.api.selectedLog = S.api.logs.length - 1; S.verified[4] = true; playChime('good'); saveStorage(); showToast(`✓ 200 OK via Live PC HTTP · ${oid} added!`); openApp('chat'); renderAll(); return;
        }
      }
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

    const liveLogBtn = LIVE.active && LIVE.enabled ? '<button type="button" class="btn sm good" id="ddPullLiveBtn" title="Stream real local Python/SQLite/Docker/Burst logs from live_bridge.py">⚡ Pull Live Logs</button>' : '';
    host.innerHTML = `<div class="dd-shell"><div class="dd-nav" data-tour="dd-nav"><div class="dd-brand">Datadog · Logs</div><div class="dd-facet-hdr">Status Facets</div><label class="dd-facet"><span><input type="radio" name="ddfl" value="ALL" ${S.api.ddFilter === 'ALL' ? 'checked' : ''}> All</span><span class="muted">${logs.length}</span></label><label class="dd-facet"><span><input type="radio" name="ddfl" value="ERROR" ${S.api.ddFilter === 'ERROR' ? 'checked' : ''}> Error</span><span style="color:#fda4af">${errCnt}</span></label><label class="dd-facet"><span><input type="radio" name="ddfl" value="WARN" ${S.api.ddFilter === 'WARN' ? 'checked' : ''}> Warn</span><span style="color:#fde68a">${warnCnt}</span></label><label class="dd-facet"><span><input type="radio" name="ddfl" value="INFO" ${S.api.ddFilter === 'INFO' ? 'checked' : ''}> Info</span><span style="color:#86efac">${infoCnt}</span></label><div class="dd-facet-hdr">Service</div><label class="dd-facet"><span><input type="radio" name="ddsvc" value="orderflow-api" ${svc === 'orderflow-api' ? 'checked' : ''}> orderflow-api</span></label><label class="dd-facet"><span><input type="radio" name="ddsvc" value="orderflow-stg" ${svc === 'orderflow-stg' ? 'checked' : ''}> orderflow-stg</span></label></div><div class="dd-main"><div class="row"><input id="ddSearchIn" class="pm-url" style="font-size:12px;padding:5px 8px" value="${esc(S.api.ddQuery)}" placeholder="Search logs (e.g. 422, email, 401, req-101)...">${liveLogBtn}<span class="badge" style="white-space:nowrap">Past 15 Minutes</span></div><div class="dd-hist" aria-label="Log volume histogram">${bars}</div><div class="dd-list" data-tour="dd-list">${list.map(({ r, i }) => `<div class="dd-row ${i === selIdx ? 'sel' : ''}"><button type="button" class="dd-row-btn" data-ddi="${i}"><span>${r.time}</span><span class="dd-lvl ${r.level}">${r.level}</span><span>${r.status}</span><span>${esc(r.msg)} <span class="muted">[${r.id}]</span></span></button>${i === selIdx ? `<div class="dd-detail ${r.level === 'INFO' ? 'info' : ''}" data-tour="dd-detail">${esc(r.detail)}</div>` : ''}</div>`).join('') || '<div class="small muted" style="padding:10px">No matching logs.</div>'}</div></div></div>`;

    const plb = host.querySelector('#ddPullLiveBtn');
    if (plb) plb.onclick = async () => {
      const incoming = await fetchLiveLogs();
      if (!incoming || !incoming.length) { showToast('No live PC logs yet — run SQL, Python, Docker, or a Burst first.'); return; }
      const existing = new Set(S.api.logs.map(x => x.id + x.msg));
      let added = 0;
      incoming.forEach(item => { if (!existing.has(item.id + item.msg)) { S.api.logs.push(item); added++; } });
      S.api.selectedLog = S.api.logs.length - 1;
      showToast(added ? `⚡ Streamed ${added} real local server log(s) into Datadog!` : 'Datadog is up to date with Live PC logs.');
      renderDatadog();
    };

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

  // --- APP 6: AUTHENTIC SUPABASE STUDIO (#103 Blank Author, #106 SQL Hotfix, #116 CTE/Window, #117 EXPLAIN/Index) ---
  function renderSupabase() {
    const host = $('body-supabase'), sq = S.sql, isAuthor = S.mission === 2, isPerf = S.mission === 15, isIndex = S.mission === 16;
    const uRows = sq.users.map(u => `<tr class="${sq.wiped ? 'wiped' : (sq.unlocked && u.id === V.user.id ? 'changed' : '')}"><td>${u.id}</td><td>${u.email === null ? 'NULL' : esc(u.email)}</td><td>${u.locked}</td></tr>`).join('');
    const sRows = sq.subs.map(s => `<tr><td>${s.user_id}</td><td>${s.plan}</td><td>${s.status}</td></tr>`).join('');
    const oRows = sq.orders.map(o => `<tr class="${o.order_id !== 'A-101' && o.order_id !== 'A-100' && o.order_id !== 'A-099' ? 'changed' : ''}"><td>${esc(o.order_id)}</td><td>${o.user_id}</td><td>${esc(o.status)}</td></tr>`).join('');

    const topTools = isAuthor
      ? '<span class="small muted">Blank-slate SQL: write <code>SELECT ... FROM orders WHERE order_id = \'...\'</code></span>'
      : isIndex
        ? `<button type="button" class="btn sm" id="sqlLoadExplain">Load EXPLAIN ANALYZE</button><span class="badge ${S.dbIndex.hasIndex ? 'good' : 'warn'}">${S.dbIndex.hasIndex ? '✓ idx_orders_user_id active' : 'No index on orders(user_id)'}</span>`
        : isPerf
          ? '<button type="button" class="btn sm" id="sqlLoadCte">Load CTE Template</button>'
          : '<button type="button" class="btn sm" id="sqlLoadSel">Load SELECT JOIN</button><button type="button" class="btn sm" id="sqlLoadUpd">Load Unsafe Draft</button>';
    const statusBadge = isAuthor
      ? `<span class="badge ${S.author.sqlVerified ? 'good' : ''}">${S.author.sqlVerified ? '✓ Order verified in public.orders' : (S.author.postOk ? `Verify order '${S.author.createdOrderId}' with SELECT` : 'Create order in Postman first')}</span>`
      : isIndex
        ? `<span class="badge ${S.verified[16] ? 'good' : ''}">${S.verified[16] ? '✓ Index Scan (0.42 ms) Verified' : S.dbIndex.hasIndex ? 'Re-run EXPLAIN ANALYZE to confirm Index Scan' : 'Run EXPLAIN ANALYZE -> CREATE INDEX'}</span>`
        : `<span class="badge ${(isPerf ? S.verified[15] : sq.foundMaya) ? 'good' : ''}">${isPerf ? (S.verified[15] ? '✓ 14 ms CTE Verified' : 'Goal: 1 latest order per user (rn = 1)') : (sq.foundMaya ? `✓ ${V.user.name} verified (id=${V.user.id})` : 'Preview pending')}</span>`;

    host.innerHTML = `<div class="sb-shell"><div class="sb-side" data-tour="sb-side"><div class="vsc-side-hdr">Schema · public</div><div class="schema-box"><h4>users <span class="small muted">${sq.users.length} rows</span></h4><table class="data-tbl"><tr><th>id <span class="muted">PK</span></th><th>email</th><th>locked</th></tr>${uRows}</table></div><div class="schema-box"><h4>subscriptions</h4><table class="data-tbl"><tr><th>user_id <span class="muted">FK</span></th><th>plan</th><th>status</th></tr>${sRows}</table></div><div class="schema-box"><h4>orders <span class="badge info">${S.dbIndex.hasIndex ? 'Indexed ✓' : 'Live'}</span></h4><table class="data-tbl"><tr><th>order_id</th><th>user_id</th><th>status</th></tr>${oRows}</table></div></div><div class="sb-main"><div id="sbVizHost"></div><div class="row" style="justify-content:space-between"><div class="row">${topTools}</div>${statusBadge}</div><div class="sb-ed-box" data-tour="sb-ed"><div id="sbEdSlot"></div><div class="sb-ed-foot"><span class="small muted">${S.incident ? 'Incident active — Rollback &amp; Retry in TeamChat first' : 'SQL Editor · public · Ctrl+Enter to Run'}</span><button type="button" class="btn emerald sm" id="sqlRunBtn" ${S.incident ? 'disabled title="Click Rollback &amp; Retry in TeamChat first"' : ''}>▶ Run (Ctrl+Enter)</button></div></div><div class="small muted" style="font-weight:700;letter-spacing:.05em;text-transform:uppercase">Results</div><div id="sbOutSlot" data-tour="sb-out"></div></div></div>`;
    host.querySelector('#sbVizHost').append(buildVizStrip(isAuthor ? 2 : isIndex ? 16 : isPerf ? 15 : 5));

    const runSql = async () => {
      if (S.incident) { showToast('Resolve the active Production Incident (Rollback & Retry in TeamChat) first.'); openApp('chat'); return; }
      const activeSql = isAuthor ? S.drafts.freshSql : isIndex ? S.drafts.indexSql : isPerf ? S.drafts.perfSql : S.drafts.sql;
      let liveNote = '';
      let liveR = null;
      const isPgOnly = /^\s*(?:begin|select\s+distinct\s+on)\b/i.test(activeSql);
      if (LIVE.active && LIVE.enabled) {
        liveR = await runLiveSql(activeSql);
        if (liveR) {
          const summary = liveR.ok
            ? (liveR.kind === 'rows' ? `${liveR.count} row(s)${liveR.committed ? ' · committed' : ''}${liveR.plan ? ' · ' + liveR.plan : ''}` : liveR.out)
            : liveR.out;
          if (!liveR.ok && !isPgOnly) {
            sq.lastResult = { type: 'bad', text: `✗ Real SQLite3 Engine rejected query: ${summary}` };
            playChime('bad'); saveStorage(); renderSupabase(); return;
          }
          if (summary) liveNote = `\n  ↳ Real SQLite3 Engine: ${liveR.ok ? '✓' : '✗'} ${summary}`;
        }
      }
      const withLive = txt => txt + liveNote;
      const hasLiveRows = !!(liveR && liveR.ok && liveR.kind === 'rows' && !isPgOnly);
      if (isIndex || /^\s*(?:explain|create\s+(?:unique\s+)?index)\b/i.test(activeSql)) {
        const ix = evalIndexAndExplain(activeSql, S.dbIndex.hasIndex);
        if (ix.kind === 'index') {
          if (ix.ok) {
            S.dbIndex.hasIndex = true; playChime('good');
            sq.lastResult = { type: 'good', text: withLive(ix.text) };
            showToast(`✓ B-Tree index ${ix.indexName} created!`);
          } else {
            playChime('bad'); sq.lastResult = { type: 'bad', text: withLive(ix.text) };
          }
          saveStorage(); renderAll(); return;
        }
        if (ix.kind === 'explain') {
          if (!ix.ok) { playChime('bad'); sq.lastResult = { type: 'bad', text: withLive(ix.text) }; saveStorage(); renderAll(); return; }
          if (ix.plan === 'seq') {
            S.dbIndex.ranSeqScan = true;
            sq.lastResult = { type: 'info', text: withLive(ix.text) };
          } else {
            S.dbIndex.ranIdxScan = true; S.verified[16] = true; playChime('good');
            sq.lastResult = { type: 'good', text: withLive(ix.text) };
            showToast('✓ Index Scan verified (412 ms -> 0.42 ms)!');
            openApp('chat');
          }
          saveStorage(); renderAll(); return;
        }
      }
      const res = evalSQL(activeSql);
      if (res.kind === 'err') { sq.lastResult = { type: 'bad', text: withLive(res.msg) }; renderSupabase(); return; }
      if (res.kind === 'tx') { sq.lastResult = { type: 'good', text: withLive(res.msg) }; renderSupabase(); return; }
      if (res.kind === 'select') {
        // When Live SQLite3 ran cleanly, treat its returned cols/rows as authoritative — never let sim override conflicting live results!
        const authCols = hasLiveRows ? liveR.cols : res.cols;
        const authRows = hasLiveRows ? liveR.rows : res.rows;
        if (isAuthor) {
          if (!S.author.postOk) {
            sq.lastResult = { type: 'table', cols: authCols, rows: authRows, verifiedMaya: false, text: withLive(`Returned ${authRows.length} row(s). First create your new order in Postman (left), then filter orders with WHERE order_id = '...'`) };
            saveStorage(); renderAll(); return;
          }
          const oid = S.author.createdOrderId;
          const hit = authRows.length === 1 && Object.values(authRows[0]).includes(oid);
          if (hit) {
            S.author.sqlVerified = true; S.verified[2] = true; playChime('good');
            sq.lastResult = { type: 'table', cols: authCols, rows: authRows, verifiedMaya: true, text: withLive(`✓ Verified! Found your newly created order '${oid}' in public.orders (1 row).`) };
            saveStorage(); showToast(`✓ Blank-slate JSON + SQL verified (${oid})!`); openApp('chat'); renderAll(); return;
          }
          sq.lastResult = { type: 'table', cols: authCols, rows: authRows, verifiedMaya: false, text: withLive(`Returned ${authRows.length} row(s). Filter specifically for your new order: SELECT order_id, user_id, status FROM orders WHERE order_id = '${oid}';`) };
          saveStorage(); renderAll(); return;
        }
        if (isPerf) {
          const perf = evalPerfSql(activeSql, { cols: authCols, rows: authRows }, S.sql.orders);
          if (perf.ok) {
            S.verified[15] = true;
            playChime('good');
            sq.lastResult = { type: 'table', cols: authCols, rows: authRows, verifiedMaya: true, text: withLive(`✓ Query ran in 14 ms (down from 3,840 ms N+1)! Returned ${authRows.length} latest order(s) (1 per user).`) };
            saveStorage(); showToast('✓ N+1 eliminated — 14 ms query verified!'); openApp('chat'); renderAll(); return;
          }
          sq.lastResult = { type: 'table', cols: authCols, rows: authRows, verifiedMaya: false, text: withLive(perf.usesSetBased ? `Returned ${authRows.length} row(s). Filter the outer SELECT with WHERE rn = 1 to return exactly 1 latest order per user (${perf.expectedCount} rows).` : `Returned ${authRows.length} row(s). Use WITH ... AS (SELECT ..., ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY order_id DESC) AS rn FROM orders) SELECT ... WHERE rn = 1;`) };
          saveStorage(); renderAll(); return;
        }
        // Authoritative live check for #106 preview: if Live SQLite3 ran, require live row match too!
        const liveMatchesTarget = !hasLiveRows || (
          authRows.length === 1 &&
          Object.values(authRows[0]).some(v => String(v).toLowerCase() === V.user.email.toLowerCase() || Number(v) === V.user.id)
        );
        const verifiedPreview = res.verifiedMaya && liveMatchesTarget;
        if (verifiedPreview) { sq.foundMaya = true; showToast(`✓ ${V.user.name} verified (id = ${V.user.id})!`); }
        sq.lastResult = { type: 'table', cols: authCols, rows: authRows, verifiedMaya: verifiedPreview, text: withLive(verifiedPreview ? `✓ Verified: 1 row (user_id=${V.user.id}, ${V.user.email}, active). Now run scoped UPDATE.` : (res.verifiedMaya && !liveMatchesTarget ? `✗ Live SQLite3 returned ${authRows.length} row(s) — check database state or query filter.` : `Returned ${authRows.length} row(s).`)) };
        saveStorage(); renderAll(); return;
      }
      if (res.kind === 'incident') {
        if (res.wipeAll) { sq.wiped = true; sq.users.forEach(u => { u.email = null; u.locked = false; }); }
        sq.lastResult = { type: 'bad', text: withLive('✗ ' + res.msg) };
        triggerIncident(res.msg); return;
      }
      if (res.kind === 'update_ok') {
        // When Live SQLite3 executed the UPDATE (or UPDATE ... RETURNING), verify exact 1-row change!
        if (liveR && liveR.ok && !isPgOnly) {
          const liveAffected = liveR.kind === 'rows' ? (liveR.rows ? liveR.rows.length : 0) : (typeof liveR.rowcount === 'number' ? liveR.rowcount : -1);
          if (liveAffected !== 1) {
            sq.lastResult = { type: 'bad', text: withLive(`✗ Live SQLite3 affected ${liveAffected} row(s) instead of 1 — verification blocked to match real DB state.`) };
            playChime('bad'); saveStorage(); renderAll(); return;
          }
        }
        const u = sq.users.find(x => x.id === V.user.id); if (u) u.locked = false;
        sq.unlocked = true; sq.lastResult = { type: 'good', text: withLive(res.msg) }; S.verified[5] = true;
        saveStorage(); showToast(`✓ ${V.user.name} unlocked cleanly!`); openApp('chat'); renderAll();
      }
    };

    const sqlEd = makeEditor('sqlInput', isAuthor ? S.drafts.freshSql : isIndex ? S.drafts.indexSql : isPerf ? S.drafts.perfSql : S.drafts.sql, v => { if (isAuthor) S.drafts.freshSql = v; else if (isIndex) S.drafts.indexSql = v; else if (isPerf) S.drafts.perfSql = v; else S.drafts.sql = v; saveStorage(); }, 135);
    if (isAuthor) sqlEd.querySelector('textarea').placeholder = "SELECT order_id, user_id, status\nFROM orders\nWHERE order_id = '...';";
    sqlEd.querySelector('textarea').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runSql(); } });
    host.querySelector('#sbEdSlot').append(sqlEd);
    const r = sq.lastResult, out = host.querySelector('#sbOutSlot');
    if (r.type === 'table') {
      out.innerHTML = `<div class="fb ${r.verifiedMaya ? 'fb-good' : ''}" style="margin-top:0;margin-bottom:6px">${esc(r.text)}</div><table class="data-tbl"><tr>${r.cols.map(c => `<th>${c}</th>`).join('')}</tr>${r.rows.length ? r.rows.map(rw => '<tr>' + r.cols.map(c => `<td>${rw[c] === null ? 'NULL' : esc(rw[c])}</td>`).join('') + '</tr>').join('') : `<tr><td colspan="${r.cols.length}" class="muted">(0 rows)</td></tr>`}</table>`;
    } else {
      out.innerHTML = `<div class="fb ${r.type === 'good' ? 'fb-good' : r.type === 'bad' ? 'fb-bad' : ''}" style="margin-top:0;white-space:pre-wrap;font-family:${r.text && r.text.includes('QUERY PLAN') ? 'var(--mono)' : 'inherit'}">${esc(r.text)}</div>`;
    }
    const lbExp = host.querySelector('#sqlLoadExplain');
    if (lbExp) lbExp.onclick = () => { S.drafts.indexSql = DEFAULT_DRAFTS.indexSql; renderSupabase(); };
    const lbCte = host.querySelector('#sqlLoadCte');
    if (lbCte) lbCte.onclick = () => { S.drafts.perfSql = DEFAULT_DRAFTS.perfSql; renderSupabase(); };
    const lbSel = host.querySelector('#sqlLoadSel');
    if (lbSel) lbSel.onclick = () => { S.drafts.sql = DEFAULT_DRAFTS.sql; renderSupabase(); };
    const lbUpd = host.querySelector('#sqlLoadUpd');
    if (lbUpd) lbUpd.onclick = () => { S.drafts.sql = 'UPDATE users SET email = NULL, locked = false;'; renderSupabase(); };
    host.querySelector('#sqlRunBtn').onclick = runSql;
  }

  // --- APP 7: MULTI-TAB BROWSER (GitHub PR #184 + GitHub Actions CI #111 + OrderFlow Web + Chrome DevTools F12 #109) ---
  async function runSimulatedCI() {
    S.browser.ciRuns++;
    if (LIVE.active && LIVE.enabled) {
      const lr = await runLiveCI({ ciYaml: S.drafts.ciYaml, envKey: V.docker.env, cartPy: S.drafts.python });
      if (lr && typeof lr.hasCheckout === 'boolean') {
        S.browser.ciLogs = [
          { name: 'Checkout repository (actions/checkout@v4)', ok: lr.hasCheckout, log: lr.hasCheckout ? '✓ Synced orderflow/backend @ HEAD' : '✗ actions/checkout@v4 missing' },
          { name: 'Setup Python 3.12 (actions/setup-python@v5)', ok: lr.hasPy, log: lr.hasPy ? '✓ Local Python 3 ready (clean isolated env)' : '✗ actions/setup-python missing' },
          { name: 'Install dependencies (pip install -r requirements.txt)', ok: lr.hasInstallBeforeTest, log: lr.hasInstallBeforeTest ? '✓ Dependency step verified before test step' : '✗ MISSING STEP: Run pip install -r requirements.txt before pytest.' },
          { name: '⚡ Live Subprocess CI Test (isolated env)', ok: lr.ok, log: (lr.out || '') + (lr.ok ? `\n✓ Real local Python subprocess exited 0 (${V.docker.env} injected from your ci.yml!).` : `\n✗ Real local subprocess failed (exit ${lr.rc ?? 1}) — ensure ${V.docker.env} is set in env:.`) }
        ];
        playChime(lr.ok ? 'good' : 'bad');
        if (lr.ok) {
          S.verified[12] = true;
          showToast('✓ Real Local CI Subprocess GREEN!');
          openApp('chat');
        }
        saveStorage(); renderAll(); return;
      }
    }
    const res = evalCIYaml(S.drafts.ciYaml);
    const livePy = evalPython(S.drafts.python, S.drafts.testCart);
    const liveSummary = livePy.allPass ? '4/4 live cart tests passing (from your #107 fix!)' : 'core config/smoke suite passed (note: src/cart.py still has unpatched #107 edits)';
    S.browser.ciLogs = [
      { name: 'Checkout repository (actions/checkout@v4)', ok: res.hasCheckout, log: res.hasCheckout ? '✓ Synced orderflow/backend @ HEAD (ubuntu-latest)' : '✗ actions/checkout@v4 missing' },
      { name: 'Setup Python 3.12 (actions/setup-python@v5)', ok: res.hasPy, log: res.hasPy ? '✓ Python 3.12.4 ready (clean environment — 0 local packages pre-installed)' : '✗ actions/setup-python missing' },
      { name: 'Install dependencies (pip install -r requirements.txt)', ok: res.hasInstallBeforeTest, log: res.hasInstallBeforeTest ? '✓ Successfully installed flask-3.0.3 pytest-8.2.0 requests-2.31.0' : '✗ SKIPPED / MISSING! Run pip install -r requirements.txt before pytest.' },
      { name: 'Run pytest -q', ok: res.ok, log: !res.hasInstallBeforeTest ? 'Traceback:\n  /bin/sh: 1: pytest: not found\n  ModuleNotFoundError: No module named \'pytest\'\nError: Process completed with exit code 127.' : !res.hasToken ? `FAILED tests/test_config.py::test_env\n  KeyError: '${V.docker.env}'\nHint: Add env:\n  ${V.docker.env}: ci-test-token\nError: Process completed with exit code 1.` : `✓ CI pipeline green in 0.42s (${V.docker.env} set; ${liveSummary})\nExit code 0.` }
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
      host.querySelector('#webPlaceBtn').onclick = async () => {
        br.webAttempted = true;
        if (LIVE.active && LIVE.enabled) {
          const lr = await runLiveHttp({ mode: 'cors', corsCode: S.drafts.corsConfig, webCode: S.drafts.webCheckout, freePort: V.docker.freePort, origin: 'http://shop.orderflow.local:3000' });
          if (lr && typeof lr.corsOk === 'boolean') {
            if (!lr.corsOk) {
              br.webConsole = [{ ok: false, txt: `[⚡ Live PC Loopback HTTP · ${lr.ms}ms] Access to fetch at '${lr.url}' from origin 'http://shop.orderflow.local:3000' blocked by CORS policy: Access-Control-Allow-Origin header was '${lr.acao || 'MISSING'}'.${lr.corsErr ? '\ncors_config.py error: ' + lr.corsErr : ''}\n  Fix: add "http://shop.orderflow.local:3000" to ALLOWED_ORIGINS in src/cors_config.py.` }];
              br.webNet = [{ url: lr.url, status: 'CORS blocked', type: lr.contentType || 'fetch', ok: false, detail: `Real loopback response had ACAO=${lr.acao || '(none)'}` }];
              playChime('bad');
            } else if (!lr.pathOk) {
              br.webConsole = [{ ok: false, txt: `[⚡ Live PC Loopback HTTP · ${lr.ms}ms] POST ${lr.url} ${lr.status} (Not Found)\nContent-Type: ${lr.contentType}\nUncaught (in promise) SyntaxError: Unexpected token '<', "${lr.body.slice(0, 32)}"... is not valid JSON — fix URL typo (/ordres -> /orders)!` }];
              br.webNet = [{ url: lr.url, status: `${lr.status} Not Found`, type: lr.contentType || 'text/html', ok: false, detail: lr.body.slice(0, 90) }];
              playChime('bad');
            } else {
              br.webConsole = [{ ok: true, txt: `✓ [⚡ Live PC Loopback HTTP · ${lr.ms}ms] POST ${lr.url} -> ${lr.status} OK\nAccess-Control-Allow-Origin: ${lr.acao}\nContent-Type: ${lr.contentType}\nBody: ${lr.body}` }];
              br.webNet = [{ url: lr.url, status: `${lr.status} OK`, type: lr.contentType, ok: true, detail: `ACAO: ${lr.acao} · ${lr.body}` }];
              S.verified[10] = true; playChime('good'); showToast('✓ Live Loopback HTTP + CORS 200 OK!'); openApp('chat');
            }
            saveStorage(); renderAll(); return;
          }
        }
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
    host.innerHTML = `${chromeTabs}<div class="gh-topbar"><b>orderflow / backend</b><span class="muted">› Pull requests › #184</span></div><div class="gh-content"><div class="row" style="justify-content:space-between"><h3 style="margin:0;font-size:17px;color:#f0f6fc">Fix cart item isolation <span class="muted">#184</span></h3><span class="badge ${pr.merged ? 'purple' : 'good'}">${pr.merged ? '⎇ Merged' : '● Open'}</span></div><div class="small muted" style="margin-top:3px"><b>agent</b> wants to merge 1 commit into <code>main</code> from <code>feature/cart</code></div><div class="gh-tabs" data-tour="gh-tabs">${['Conversation', 'Files changed', 'Checks', 'AI Brief Lab'].map(t => `<button type="button" class="gh-tab ${pr.ghTab === t ? 'active' : ''}" data-ght="${t}">${t}${tabCounts[t] ? `<span class="gh-cnt">${tabCounts[t]}</span>` : ''}</button>`).join('')}</div><div class="gh-pr-grid"><div id="ghSlot" data-tour="gh-stage"></div><aside class="gh-meta-side"><div class="gh-meta-sec"><div class="small muted">Reviewers</div><div style="margin-top:3px">You (${esc(pr.review)})</div></div><div class="gh-meta-sec"><div class="small muted">Assignees</div><div style="margin-top:3px">@ravi · @agent</div></div><div class="gh-meta-sec"><div class="small muted">Labels</div><div class="row" style="margin-top:4px"><span class="badge bad" style="font-size:10.5px">bug</span><span class="badge purple" style="font-size:10.5px">ai-pr</span></div></div><div class="gh-meta-sec" style="border-bottom:0"><div class="small muted">Linked Ticket</div><div style="margin-top:3px;color:#79c0ff">#107 Cart leak</div></div></aside></div></div>`;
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

  // --- APP 8: WINDOWS TERMINAL (PowerShell Diagnostics/Revert/Audit + 🐧 Real Docker Linux Lab) ---
  const LINUX_SCENARIOS = [
    {
      id: 'port_hog', title: '1. Port :8080 Hog (ps / ss / kill)',
      goal: 'A rogue legacy worker is hogging 127.0.0.1:8080 so orderflow-api failed to bind. Find its PID (ps aux or ss -tlnp), terminate it, start /opt/start_api.sh, and verify curl -i http://127.0.0.1:8080/health.',
      pattern: 'ss -tlnp                # see which PID holds :8080\nps aux                  # confirm process command\nkill <ROGUE_PID>        # stop the rogue worker\n/opt/start_api.sh       # start orderflow-api\ncurl -i http://127.0.0.1:8080/health',
      chips: ['cat /var/log/orderflow.log', 'ss -tlnp', 'ps aux', 'curl -i http://127.0.0.1:8080/health']
    },
    {
      id: 'bad_perms', title: '2. Broken Permissions (chmod 000)',
      goal: 'orderflow-api crashes as non-root user nobody because non-secret config /etc/orderflow/app.conf has mode 000. Inspect /var/log/orderflow.log & ls -la, make app.conf readable (for real secrets in prod, use owner/group 640 instead of 644!), start /opt/start_api.sh, and curl /health.',
      pattern: 'cat /var/log/orderflow.log\nls -la /etc/orderflow/\nchmod <MODE> <FILE>     # 644 for non-secret config (600/640 for real secrets!)\n/opt/start_api.sh\ncurl -i http://127.0.0.1:8080/health',
      chips: ['cat /var/log/orderflow.log', 'ls -la /etc/orderflow/', 'curl -i http://127.0.0.1:8080/health']
    },
    {
      id: 'log_forensics', title: '3. Log Forensics (grep | awk)',
      goal: '2,000 lines in /var/log/nginx-access.log hide one abusive IP hammering POST /api/login with 429s. Use real Linux pipes to find the top offender IP and write it to /tmp/blocked_ip.txt.',
      pattern: 'grep "<STATUS>" <LOGFILE> | awk \'{print $1}\' | sort | uniq -c | sort -rn | head -n 5\necho <OFFENDER_IP> > /tmp/blocked_ip.txt',
      chips: ['wc -l /var/log/nginx-access.log', 'head -n 5 /var/log/nginx-access.log', 'cat /tmp/blocked_ip.txt']
    },
    {
      id: 'proxy_502', title: '4. Proxy 502 Bad Gateway',
      goal: 'Reverse proxy on :8080 is returning real HTTP 502 Bad Gateway because upstream :9000 is down. Inspect /var/log/proxy.log & ss -tlnp, bring the upstream service up, and verify curl -i http://127.0.0.1:8080/health.',
      pattern: 'curl -i http://127.0.0.1:8080/health\ncat /var/log/proxy.log\nss -tlnp                # confirm :9000 is not listening\nls -la /opt/            # locate upstream launcher\ncurl -i http://127.0.0.1:8080/health',
      chips: ['curl -i http://127.0.0.1:8080/health', 'cat /var/log/proxy.log', 'ss -tlnp', 'ls -la /opt/']
    },
    {
      id: 'disk_bloat', title: '5. Disk Bloat (du / truncate)',
      goal: 'orderflow-api on :8080 returns HTTP 507 Insufficient Storage due to a runaway log file under /var/log. Find the huge file with du -sh /var/log/*, reclaim space safely with truncate -s 0 (preserving open file descriptors — in prod also fix logrotate!), and verify /health.',
      pattern: 'curl -i http://127.0.0.1:8080/health\ndu -sh /var/log/*       # identify oversized log file\ntruncate -s 0 <HUGE_LOG>\ncurl -i http://127.0.0.1:8080/health',
      chips: ['curl -i http://127.0.0.1:8080/health', 'du -sh /var/log/*']
    },
    {
      id: 'config_hunt', title: '6. Config Hunt (grep -rn)',
      goal: 'orderflow-api returns 503 Config Mismatch because API_TOKEN in /etc/orderflow/service.conf doesn\'t match the expected prod token. Search /etc/orderflow with grep -rn, update service.conf with the expected token, and verify /health.',
      pattern: 'curl -i http://127.0.0.1:8080/health\ngrep -rn API_TOKEN /etc/orderflow\necho "API_TOKEN=<FOUND_TOKEN>" > /etc/orderflow/service.conf\ncurl -i http://127.0.0.1:8080/health',
      chips: ['curl -i http://127.0.0.1:8080/health', 'grep -rn API_TOKEN /etc/orderflow', 'cat /etc/orderflow/service.conf']
    }
  ];

  function renderTerminalApp() {
    const host = $('body-terminal');
    const ll = S.linuxLab || (S.linuxLab = { tab: 'win', scenario: 'port_hog', running: false, log: [] });
    const dockerReady = !!(LIVE.active && LIVE.enabled && LIVE.caps && LIVE.caps.docker);
    const solvedLx = Object.keys(S.linuxSolved || {}).length;
    const wtTabsHtml = `<div class="wt-tabs"><button type="button" class="wt-tab" data-wtab="win" style="border:0;opacity:${ll.tab === 'win' ? '1' : '.65'};background:${ll.tab === 'win' ? '#0c0c0c' : '#1f1f1f'}"><span>&gt;_</span><span>Windows PowerShell</span></button><button type="button" class="wt-tab" data-wtab="linux" style="border:0;opacity:${ll.tab === 'linux' ? '1' : '.65'};background:${ll.tab === 'linux' ? '#0c0c0c' : '#1f1f1f'}"><span>🐧</span><span>Real Linux Lab (${solvedLx}/${LINUX_SCENARIOS.length})</span>${dockerReady ? '<span class="badge good" style="padding:0 5px;font-size:10px">Docker</span>' : ''}</button></div>`;

    if (ll.tab === 'linux') {
      const sc = LINUX_SCENARIOS.find(x => x.id === ll.scenario) || LINUX_SCENARIOS[0];
      host.innerHTML = `<div style="display:flex;flex-direction:column;flex:1;background:#0c0c0c;min-height:0">${wtTabsHtml}`
        + `<div style="padding:8px 10px;background:#0e1726;border-bottom:1px solid #243854;display:flex;flex-direction:column;gap:6px">`
        + `<div class="row" style="justify-content:space-between"><div class="row">${LINUX_SCENARIOS.map(s => `<button type="button" class="btn sm ${s.id === ll.scenario ? 'primary' : ''}" data-lsc="${s.id}">${S.linuxSolved[s.id] ? '✓ ' : ''}${esc(s.title)}</button>`).join('')}</div><div class="row"><button type="button" class="btn emerald sm" id="lxBootBtn">${ll.running ? '↻ Reset Container' : '▶ Boot Linux Container'}</button><button type="button" class="btn good sm" id="lxVerifyBtn" ${ll.running ? '' : 'disabled'}>✓ Verify Fix</button>${ll.running ? '<button type="button" class="btn sm ghost" id="lxStopBtn">Stop</button>' : ''}</div></div>`
        + `<div class="small" style="color:#dbeafe"><b>Goal:</b> ${esc(sc.goal)}</div>`
        + (!dockerReady ? `<div class="fb fb-warn" style="margin:0;padding:6px 8px">Requires <b>OrderFlow Live PC</b> + <b>Docker Desktop</b> running locally (no external site needed — boots an isolated <code>--network=none</code> Linux container on your PC).</div>` : `<details class="quick-drawer" style="background:transparent;border:0;padding:0"><summary style="color:#7dd3fc">📖 Diagnostic Command Pattern (works with ANY valid Unix command)</summary><pre class="pattern-code" style="margin-top:4px;max-height:95px">${esc(sc.pattern)}</pre></details>`)
        + `</div>`
        + `<pre class="term-out" id="lxOut" style="flex:1;height:auto;color:#d1fae5"></pre>`
        + `<div class="term-in-wrap"><span class="term-prompt" style="color:#34d399">root@orderflow-linux:~#</span><input id="lxIn" class="ghost-in" type="text" autocomplete="off" spellcheck="false" placeholder="${ll.running ? 'Run any real Linux command (ps aux, ss -tlnp, grep, awk, chmod, kill, curl...)' : 'Click Boot Linux Container above first...'}" ${ll.running ? '' : 'disabled'}><button type="button" class="btn primary sm" id="lxRunBtn" ${ll.running ? '' : 'disabled'}>Run</button></div>`
        + `<details class="quick-drawer"><summary>Quick commands ▸</summary><div class="row" style="margin-top:5px">${sc.chips.map(c => `<button type="button" class="btn sm" data-lxc="${esc(c)}">${esc(c)}</button>`).join('')}</div></details></div>`;

      host.querySelectorAll('[data-wtab]').forEach(b => { b.onclick = () => { ll.tab = b.dataset.wtab; renderTerminalApp(); }; });
      host.querySelectorAll('[data-lsc]').forEach(b => { b.onclick = () => { ll.scenario = b.dataset.lsc; renderTerminalApp(); }; });
      const lxOut = host.querySelector('#lxOut'); lxOut.textContent = ll.log.join('\n'); requestAnimationFrame(() => { lxOut.scrollTop = lxOut.scrollHeight; });
      const lxIn = host.querySelector('#lxIn');
      host.querySelectorAll('[data-lxc]').forEach(b => { b.onclick = () => { if (!lxIn.disabled) { lxIn.value = b.dataset.lxc; lxIn.focus(); } }; });

      const bootBtn = host.querySelector('#lxBootBtn');
      if (bootBtn) bootBtn.onclick = async () => {
        if (!dockerReady) { showToast('Start Docker Desktop & open OrderFlow via OrderFlow Live PC.'); return; }
        ll.log.push(`$ Booting isolated Linux container (--network=none) for "${sc.id}"...`);
        renderTerminalApp();
        const r = await runLiveLinux('start', { scenario: sc.id });
        if (r && r.ok) {
          ll.running = true;
          ll.log.push(r.out, '# Real Debian Linux shell ready! Try: cat /var/log/orderflow.log | ps aux | ss -tlnp');
          playChime('good'); showToast('🐧 Real Linux container booted (--network=none)!');
        } else {
          ll.running = false;
          ll.log.push('✗ ' + (r?.out || 'Could not start Linux container.'));
          playChime('bad');
        }
        renderTerminalApp();
      };

      const stopBtn = host.querySelector('#lxStopBtn');
      if (stopBtn) stopBtn.onclick = async () => {
        await runLiveLinux('stop', {});
        ll.running = false;
        ll.log.push('# Container stopped & removed.');
        renderTerminalApp();
      };

      const runLx = async () => {
        const cmd = (lxIn?.value || '').trim();
        if (!cmd || !ll.running) return;
        ll.log.push(`root@orderflow-linux:~# ${cmd}`);
        lxIn.value = '';
        renderTerminalApp();
        const r = await runLiveLinux('exec', { cmd });
        if (r) ll.log.push(r.out || '(no output)');
        else ll.log.push('✗ Bridge did not respond.');
        renderTerminalApp();
        const nextIn = $('lxIn'); if (nextIn) nextIn.focus();
      };
      const rb = host.querySelector('#lxRunBtn'); if (rb) rb.onclick = runLx;
      if (lxIn) lxIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runLx(); } });

      const vb = host.querySelector('#lxVerifyBtn');
      if (vb) vb.onclick = async () => {
        const r = await runLiveLinux('verify', { scenario: sc.id });
        if (r && r.ok) {
          S.linuxSolved[sc.id] = true;
          ll.log.push(r.out);
          playChime('good'); saveStorage(); showToast(`✓ Real Linux Lab "${sc.title}" solved!`);
        } else {
          ll.log.push(r?.out || '✗ Verification failed.');
          playChime('bad');
        }
        renderTerminalApp();
      };
      return;
    }

    const isProd = S.mission === 9, isSec = S.mission === 11;
    const useGhost = SHIFT_SEED === 0 && !S.blindMode;
    const log = isProd ? S.triage.log : isSec ? S.secrets.log : S.oncall.diagLog;
    const prompt = isProd ? 'PS C:\\prod\\orderflow>' : isSec ? 'PS C:\\work\\orderflow>' : 'PS C:\\oncall>';
    const expected = isProd
      ? (!S.triage.inspectedLog ? 'git log --oneline' : !S.triage.reverted ? `git revert ${V.git.sha}` : '')
      : isSec
        ? (!S.secrets.checkedGit ? 'git status' : 'pip check')
        : (!S.oncall.diagDone.dns ? 'nslookup staging.orderflow.local' : !S.oncall.diagDone.tcp ? `Test-NetConnection staging.orderflow.local -Port ${V.docker.freePort}` : 'cat .env.example');
    const chips = isProd ? ['git log --oneline', 'git diff HEAD~1', `git revert ${V.git.sha}`, 'git status'] : isSec ? ['git status', 'pip check'] : ['ipconfig', 'nslookup staging.orderflow.local', `Test-NetConnection staging.orderflow.local -Port ${V.docker.freePort}`, 'cat .env.example'];

    host.innerHTML = `<div style="display:flex;flex-direction:column;flex:1;background:#0c0c0c">${wtTabsHtml}<div id="wtVizHost"></div><div class="term-hdr" data-tour="wt-hdr"><span>${isProd ? 'Prod Recovery (main)' : isSec ? 'Pre-Push Secret & Package Audit' : 'Staging Network Diagnostics'}</span>${isProd ? '<button type="button" class="btn good sm" id="trVerifyBtn">Verify Prod Checkout</button>' : isSec ? '<button type="button" class="btn good sm" id="secVerifyBtn">Verify Pre-Push Hygiene</button>' : '<span class="small muted">Simulated · switch to 🐧 Real Linux Lab for live Docker shell</span>'}</div><pre class="term-out" id="wtOut" data-tour="wt-out" style="flex:1;height:auto"></pre><div class="term-in-wrap" data-tour="wt-in"><span class="term-prompt">${prompt}</span><div class="ghost-box" id="wtGb"><div class="ghost-layer" id="wtGl">${useGhost ? esc(expected) : ''}</div><input id="wtIn" class="ghost-in" type="text" autocomplete="off" spellcheck="false" aria-label="Windows Terminal command" placeholder="${useGhost ? '' : 'Type command (Shift #2+ Recall Mode)...'}"></div>${expected && useGhost ? '<button type="button" class="tab-hint" id="wtTabFill" title="Complete command (Tab)">Tab ↹</button>' : ''}<button type="button" class="btn primary sm" id="wtRun">Run</button></div><details class="quick-drawer"><summary>Stuck? Quick insert ▸</summary><div class="row" style="margin-top:5px">${chips.map(c => `<button type="button" class="btn sm" data-wtc="${esc(c)}">${esc(c)}</button>`).join('')}</div></details></div>`;
    host.querySelectorAll('[data-wtab]').forEach(b => { b.onclick = () => { ll.tab = b.dataset.wtab; renderTerminalApp(); }; });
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
        else {
          const sh = runRealShell(raw, { cwd: 'C:\\prod\\orderflow', emptyRepo: false });
          if (sh.handled) { if (sh.clear) log.length = 0; else log.push(sh.out); }
          else log.push(`✗ Try: git log --oneline | git diff HEAD~1 | git revert ${V.git.sha} | git branch | docker ps | lsof -i :${V.docker.port}`);
        }
      } else if (isSec) {
        const st = evalSecretsAndPkg(S.drafts.gitignore, S.drafts.requirements);
        if (low === 'git status') {
          S.secrets.checkedGit = true;
          log.push(st.envIgnored ? `On branch ${V.branch}\nmodified: .gitignore, requirements.txt\n✓ .env is safely ignored (zero secrets staged!)` : `On branch ${V.branch}\nUntracked files:\n  .env   <-- DANGER! Contains STRIPE_LIVE_KEY! Add .env to .gitignore!`);
        } else if (low === 'pip check' || low.startsWith('pip install')) {
          S.secrets.checkedPip = true;
          log.push(st.pkgOk ? '✓ All packages verified: flask==3.0.3, pytest==8.2.0, requests==2.31.0 (0 typosquats!)' : '✗ WARNING: "reqeusts==2.31.0" flagged as suspected typosquatted/AI-hallucinated package! Fix to requests==2.31.0.');
        } else {
          const sh = runRealShell(raw, { cwd: 'C:\\work\\orderflow', emptyRepo: false });
          if (sh.handled) { if (sh.clear) log.length = 0; else log.push(sh.out); }
          else log.push('✗ Try: git status | pip check | ls -la | cat .gitignore | grep -rn reqeusts');
        }
      } else {
        if (low === 'ipconfig' || low === 'ipconfig /all') { S.oncall.diagDone.ip = true; log.push('IPv4: 192.0.2.10 /24 · Gateway: 192.0.2.1 · DNS: 192.0.2.53'); }
        else if (low === 'nslookup staging.orderflow.local') { S.oncall.diagDone.dns = true; log.push('Name: staging.orderflow.local · Address: 192.0.2.25 (✓ DNS OK)'); }
        else if (low === `test-netconnection staging.orderflow.local -port ${V.docker.freePort}`) { S.oncall.diagDone.tcp = true; log.push(`RemotePort: ${V.docker.freePort} · TcpTestSucceeded: True (✓ Port reachable — inspect Datadog!)`); }
        else if (low === 'cat .env.example') log.push(REPO_FILES['.env.example'].trim());
        else {
          const sh = runRealShell(raw, { cwd: 'C:\\oncall', emptyRepo: false });
          if (sh.handled) { if (sh.clear) log.length = 0; else log.push(sh.out); }
          else log.push(`✗ Try: ipconfig | nslookup staging.orderflow.local | Test-NetConnection staging.orderflow.local -Port ${V.docker.freePort} | cat .env.example | lsof -i :${V.docker.port} | curl -i http://localhost:${V.docker.freePort}/health`);
        }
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

