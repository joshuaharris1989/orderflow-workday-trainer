  /* =========================================================================
   * 2. STATE, WINDOWS MANAGER, PERSISTENCE & V1/V2/V3 -> V4 MIGRATION
   * ========================================================================= */
  function mIdx(slug) {
    const i = MISSIONS.findIndex(m => m.slug === slug);
    return i === -1 ? 0 : i;
  }
  function curSlug() { return (MISSIONS[S.mission] && MISSIONS[S.mission].slug) || 'setup'; }

  function freshState() {
    return {
      version: 4,
      mission: 0,
      uptime: 100,
      trust: 100,
      focusMode: false,
      blindMode: false,
      closed: MISSIONS.map(() => false),
      verified: MISSIONS.map(() => false),
      blindSolves: MISSIONS.map(() => false),
      assisted: MISSIONS.map(() => false),
      defenseAns: MISSIONS.map(() => ({})),
      defenseFirstTry: MISSIONS.map(() => ({})),
      handoffs: MISSIONS.map(() => ''),
      hintsShown: MISSIONS.map(() => 0),
      seenConcepts: {},
      seenLogs: { docker: false, datadog: false, perf: false },
      touredApps: {},
      coachActive: true,
      clarifyChoice: {},
      recallStreak: 0,
      recallDone: {},
      postmortemSolved: {},
      oncallSolved: 0,
      oncallSkills: { api: 0, sql: 0, docker: 0, python: 0, incident: 0 },
      bugHuntSolved: {},
      parsonsSolved: {},
      aiEvalSolved: {},
      dsaSolved: {},
      linuxSolved: {},
      linuxLab: { tab: 'win', scenario: 'port_hog', running: false, log: ['# Pick a real Linux incident above and click "Boot Linux Container" (isolated --network=none Docker container).'] },
      repo: { cloned: false, inDir: false, branch: 'main', checkedStatus: false, selectedFile: 'README.md', log: ['PS C:\\work> # Ready.'], history: [] },
      build: { envCopied: false, imageBuilt: false, staged: false, committed: false, pushed: false, log: ['PS C:\\work\\orderflow> # Start by copying .env.example to local .env'], history: [] },
      author: { createdOrderId: '', postOk: false, sqlVerified: false, status: 'Ready — Body is empty', resp: `Write a valid nested JSON payload in Body (see src/schema.py or the Worked Example above), then click Send.\nTarget order_id: "${V.api.freshOrderId}", customer.id: ${V.user.id}, customer.email: "${V.user.email}"` },
      dbIndex: { hasIndex: false, ranSeqScan: false, ranIdxScan: false },
      mf: { pytestPassed: false, log: ['PS C:\\work\\orderflow> # Fix src/auth.py, src/orders_repo.py & tests/test_orders_api.py, then run: pytest -v'] },
      nodeTask: { passed: false, log: ['PS C:\\work\\orderflow\\node> # Fix node/checkout_service.js, then run: node --test (or npm ci)'] },
      reactTask: { passed: false, log: ['PS C:\\work\\orderflow\\web> # Fix web/CartPanel.js (useEffect [] + immutable state), then click ▶ Run React Tests'] },
      mwTask: { passed: false, log: ['PS C:\\work\\orderflow\\node> # Fix node/api_router.js (return on 401 + app.use before routes), then click ▶ Run Middleware Tests'] },
      migTask: { passed: false, log: ['PS C:\\work\\orderflow\\migrations> # Fix migrations/004_add_phone.sql, then click ▶ Test Migration on Populated DB'] },
      tsTask: { passed: false, log: ['PS C:\\work\\orderflow\\ts> # Fix ts/order_total.ts (replace any -> OrderInput, narrow status & discount?), then click ▶ Run TypeScript Tests'] },
      redis: { dbPlan: 'free', cacheVal: null, cacheTtl: null, reproStale: false, lastStatus: 'Not tested yet', lastResp: `1) Click GET Plan to warm Redis cache, 2) Click Upgrade to Pro, 3) Click GET Plan again to reproduce the stale "free" (X-Cache: HIT) bug.` },
      iam: { reproDenied: false, lastStatus: 'Not tested yet', lastResp: 'Click Send to test GET /invoices/inv-402.pdf against infra/s3_policy.json.' },
      docker: { status: 'Exited (1)', port: `${V.docker.port}:${V.docker.port}`, health: 'unhealthy', tab: 'logs', logs: `Previous start: FATAL required ${V.docker.env} is missing; exit 1\nCurrent start: failed to bind host port ${V.docker.port}: address already in use\nHint: orderflow-api listens on container port ${V.docker.port}.` },
      api: {
        activeReq: 'local', subtab: 'body', status: '422 Unprocessable Entity', ok: false,
        response: '{\n  "error": "validation failed",\n  "details": [\n    "customer.id must be an integer",\n    "customer.email is required (string)"\n  ]\n}',
        logs: [
          { id: 'req-101', time: '09:01:14', level: 'ERROR', status: '422', service: 'orderflow-api', msg: 'POST /orders -> 422 validation failed', detail: 'request_id: req-101\nTraceback (most recent call last):\n  File "src/routes.py", line 8, in post_orders\n    errors = validate_customer(body)\n  File "src/schema.py", line 41, in validate_customer\nValidationError: customer.id must be an integer\nValidationError: customer.email is required (string)' },
          { id: 'perf-114', time: '09:14:22', level: 'WARN', status: '200', service: 'orderflow-api', msg: 'GET /reports/latest-orders -> 3,840 ms (N+1: 101 SQL queries)', detail: 'request_id: perf-114\nLatencyAlert: 3,840 ms > 500 ms SLO\nDB Trace: 1 query on users + 100 loop queries on orders (src/order_report.py)\nRecommendation: Consolidate into 1 CTE + ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY order_id DESC) query.' }
        ],
        selectedLog: 0, ddService: 'orderflow-api', ddFilter: 'ALL', ddQuery: ''
      },
      sql: {
        foundMaya: false,
        users: [{ id: V.user.id, email: V.user.email, locked: true }, { id: V.owner.id, email: V.owner.email, locked: false }, ...V.extraUsers.map(u => ({ ...u }))],
        subs: [{ user_id: V.user.id, plan: 'pro', status: 'active' }, { user_id: V.owner.id, plan: 'free', status: 'active' }, { user_id: 93, plan: 'pro', status: 'active' }],
        orders: [
          { order_id: 'A-099', user_id: V.user.id, status: 'paid' },
          { order_id: 'A-100', user_id: V.owner.id, status: 'paid' },
          { order_id: 'A-101', user_id: V.owner.id, status: 'paid' }
        ],
        lastResult: { type: 'info', text: 'Ready. Real in-memory SQL engine: supports SELECT, INNER/LEFT JOIN, WITH CTE, ROW_NUMBER() OVER, GROUP BY/HAVING, WHERE, BEGIN...ROLLBACK, and scoped UPDATE.' },
        wiped: false, unlocked: false
      },
      pr: {
        selectedFile: 'src/cart.py', pytestPassed: false, testedCode: '', testedTestCode: '',
        terminal: '$ pytest -q\nAwaiting test run.',
        ghTab: 'Conversation', pushed: DEFAULT_DRAFTS.python, seenDiff: false, review: 'none', merged: false, pendingMerge: false, ghNotice: '', diffFlags: {},
        aiBriefPassed: false, aiReviewPassed: false, aiFeedback: '', aiReviewFeedback: '', aiChecks: {}
      },
      oncall: {
        diagLog: [`PS C:\\oncall> # Run: ipconfig, nslookup staging.orderflow.local, Test-NetConnection staging.orderflow.local -Port ${V.docker.freePort}`],
        diagDone: { ip: false, dns: false, tcp: false },
        subtab: 'body', status: '401 Unauthorized', ok: false,
        response: '{\n  "error": "unauthorized",\n  "hint": "Check Authorization header against .env.example"\n}',
        logs: [
          { id: 'stg-401', time: '16:12:03', level: 'WARN', status: '401', service: 'orderflow-stg', msg: 'POST /orders -> 401 missing/invalid Bearer token', detail: 'request_id: stg-401\nAuthError: expected Bearer <STAGING_API_TOKEN> (see .env.example)' },
          { id: 'stg-402', time: '16:12:09', level: 'ERROR', status: '422', service: 'orderflow-stg', msg: 'POST /orders -> 422 shipping.zip must be 5-digit string', detail: `request_id: stg-402\nValidationError: shipping.zip must be 5-digit string like "${V.stg.zip}", not integer.` }
        ],
        selectedLog: 0
      },
      authz: {
        selectedFile: 'src/orders_get.py', actor: 'maya', reproSeen: false, mayaBlocked: false, leoAllowed: false,
        lastStatus: 'Not tested yet', lastResp: `Click Send Request as ${V.user.name} (user ${V.user.id}) to test GET /orders/${V.authz.orderId} (${V.owner.name}'s order).`
      },
      triage: {
        pickedAlert: '', inspectedLog: false, reverted: false, prodHealthy: false,
        log: [`PS C:\\prod\\orderflow> # Triage P1 in TeamChat, then run git log --oneline and git revert ${V.git.sha}.`]
      },
      browser: { tab: 'pr', dtTab: 'console', webAttempted: false, webStatus: '', webConsole: [], webNet: [], ciRuns: 0, ciLogs: null },
      secrets: { log: ['PS C:\\work\\orderflow> # Run: git status | pip check'], checkedGit: false, checkedPip: false },
      sqli: { input: "' OR '1'='1", reproSeen: false, attackSafe: false, normalOk: false, lastStatus: 'Not tested yet', lastResp: 'Click Send with \' OR \'1\'=\'1 to reproduce the SQL Injection breach.' },
      pay: { key: V.pay.key, count: 0, reproDup: false, replayOk: false, rateHit: false, lastStatus: 'Not tested yet', lastResp: 'Click Send twice with the same Idempotency-Key to reproduce the duplicate charge.' },
      boardSel: 0,
      vscMode: 'explorer',
      vscShowSide: false,
      vscSearchQ: '',
      drafts: JSON.parse(JSON.stringify(DEFAULT_DRAFTS)),
      incident: '',
      vscFile: 'README.md',
      resumed: false
    };
  }

  let S = freshState();

  function loadStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_V2);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && (d.version === 2 || d.version === 3 || d.version === 4)) {
          const isV2 = d.version === 2;
          const mapV2 = [0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
          const remapIdx = i => (isV2 ? (mapV2[i] ?? 0) : i);
          if (Number.isInteger(d.mission) && d.mission >= 0) {
            const nm = remapIdx(d.mission);
            if (nm >= 0 && nm < MISSIONS.length) S.mission = nm;
          }
          if (Number.isFinite(d.uptime)) S.uptime = Math.max(0, Math.min(100, d.uptime));
          if (Number.isFinite(d.trust)) S.trust = Math.max(0, Math.min(100, d.trust));
          if (typeof d.focusMode === 'boolean') S.focusMode = d.focusMode;
          if (typeof d.blindMode === 'boolean') S.blindMode = d.blindMode;
          if (Array.isArray(d.closed)) d.closed.forEach((v, i) => { const ni = remapIdx(i); if (ni < MISSIONS.length && v === true) S.closed[ni] = true; });
          if (Array.isArray(d.verified)) d.verified.forEach((v, i) => { const ni = remapIdx(i); if (ni < MISSIONS.length && v === true) S.verified[ni] = true; });
          if (Array.isArray(d.blindSolves)) d.blindSolves.forEach((v, i) => { const ni = remapIdx(i); if (ni < MISSIONS.length && v === true) S.blindSolves[ni] = true; });
          if (Array.isArray(d.assisted)) d.assisted.forEach((v, i) => { const ni = remapIdx(i); if (ni < MISSIONS.length && v === true) S.assisted[ni] = true; });
          if (typeof d.vscFile === 'string' && d.vscFile.length <= 120) S.vscFile = d.vscFile;
          if (Array.isArray(d.defenseAns)) d.defenseAns.forEach((v, i) => { const ni = remapIdx(i); if (ni < MISSIONS.length && v && typeof v === 'object') S.defenseAns[ni] = v; });
          if (d.seenLogs && typeof d.seenLogs === 'object') Object.assign(S.seenLogs, { docker: !!d.seenLogs.docker, datadog: !!d.seenLogs.datadog, perf: !!d.seenLogs.perf });
          if (d.touredApps && typeof d.touredApps === 'object') S.touredApps = { ...d.touredApps };
          if (d.build && typeof d.build === 'object') Object.assign(S.build, { envCopied: !!d.build.envCopied, imageBuilt: !!d.build.imageBuilt, staged: !!d.build.staged, committed: !!d.build.committed, pushed: !!d.build.pushed });
          if (d.author && typeof d.author === 'object') Object.assign(S.author, { createdOrderId: String(d.author.createdOrderId || ''), postOk: !!d.author.postOk, sqlVerified: !!d.author.sqlVerified });
          if (d.dbIndex && typeof d.dbIndex === 'object') Object.assign(S.dbIndex, { hasIndex: !!d.dbIndex.hasIndex, ranSeqScan: !!d.dbIndex.ranSeqScan, ranIdxScan: !!d.dbIndex.ranIdxScan });
          if (d.mf && typeof d.mf === 'object') S.mf.pytestPassed = !!d.mf.pytestPassed;
          if (Number.isInteger(d.recallStreak)) S.recallStreak = Math.max(0, d.recallStreak);
          if (d.recallDone && typeof d.recallDone === 'object') S.recallDone = d.recallDone;
          if (d.postmortemSolved && typeof d.postmortemSolved === 'object') S.postmortemSolved = d.postmortemSolved;
          if (d.dsaSolved && typeof d.dsaSolved === 'object') S.dsaSolved = d.dsaSolved;
          if (d.linuxSolved && typeof d.linuxSolved === 'object') S.linuxSolved = d.linuxSolved;
          if (d.docker && typeof d.docker === 'object') Object.assign(S.docker, { status: String(d.docker.status || S.docker.status), port: String(d.docker.port || S.docker.port), health: String(d.docker.health || S.docker.health), logs: String(d.docker.logs || S.docker.logs) });
          if (d.sqlState && typeof d.sqlState === 'object') {
            S.sql.foundMaya = !!d.sqlState.foundMaya;
            S.sql.unlocked = !!d.sqlState.unlocked;
            if (S.sql.unlocked) { const u = S.sql.users.find(x => x.id === V.user.id); if (u) u.locked = false; }
          }
          if (d.authz && typeof d.authz === 'object') Object.assign(S.authz, { reproSeen: !!d.authz.reproSeen, mayaBlocked: !!d.authz.mayaBlocked, leoAllowed: !!d.authz.leoAllowed });
          if (d.triage && typeof d.triage === 'object') Object.assign(S.triage, { pickedAlert: String(d.triage.pickedAlert || ''), inspectedLog: !!d.triage.inspectedLog, reverted: !!d.triage.reverted, prodHealthy: !!d.triage.prodHealthy });
          if (d.sqli && typeof d.sqli === 'object') Object.assign(S.sqli, { reproSeen: !!d.sqli.reproSeen, attackSafe: !!d.sqli.attackSafe, normalOk: !!d.sqli.normalOk });
          if (d.pay && typeof d.pay === 'object') Object.assign(S.pay, { reproDup: !!d.pay.reproDup, replayOk: !!d.pay.replayOk, rateHit: !!d.pay.rateHit });
          if (d.browserState && typeof d.browserState === 'object') Object.assign(S.browser, { webAttempted: !!d.browserState.webAttempted, ciRuns: Number(d.browserState.ciRuns || 0) });
          if (d.secretsState && typeof d.secretsState === 'object') Object.assign(S.secrets, { checkedGit: !!d.secretsState.checkedGit, checkedPip: !!d.secretsState.checkedPip });
          if (d.diagDone && typeof d.diagDone === 'object') Object.assign(S.oncall.diagDone, { ip: !!d.diagDone.ip, dns: !!d.diagDone.dns, tcp: !!d.diagDone.tcp });
          if (Array.isArray(d.handoffs)) d.handoffs.forEach((v, i) => { const ni = remapIdx(i); if (ni < MISSIONS.length && typeof v === 'string') S.handoffs[ni] = v.slice(0, 1000); });
          if (d.drafts && typeof d.drafts === 'object') {
            ['dockerfile', 'localEnv', 'freshApiBody', 'freshSql', 'compose', 'apiBody', 'sql', 'python', 'testCart', 'authzCode', 'oncallBody', 'corsConfig', 'webCheckout', 'gitignore', 'requirements', 'ciYaml', 'sqliCode', 'payCode', 'perfSql', 'indexSql', 'mfAuth', 'mfRepo', 'mfTests', 'nodeAsync', 'redisCache', 'cloudIam', 'reactCode', 'expressCode', 'migrationSql', 'tsCode'].forEach(k => { if (typeof d.drafts[k] === 'string' && d.drafts[k].length <= 20000) S.drafts[k] = d.drafts[k]; });
            if (Array.isArray(d.drafts.apiHeaders)) S.drafts.apiHeaders = d.drafts.apiHeaders.slice(0, 6);
            if (Array.isArray(d.drafts.oncallHeaders)) S.drafts.oncallHeaders = d.drafts.oncallHeaders.slice(0, 6);
          }
          if (Array.isArray(d.orders)) {
            const byId = new Map(S.sql.orders.map(o => [o.order_id, o]));
            d.orders.slice(0, 15).forEach(o => { if (o && o.order_id) byId.set(o.order_id, o); });
            S.sql.orders = Array.from(byId.values()).slice(0, 15);
          }
          if (d.repo && typeof d.repo === 'object') Object.assign(S.repo, { cloned: !!d.repo.cloned, inDir: !!d.repo.inDir, branch: String(d.repo.branch || 'main'), checkedStatus: !!d.repo.checkedStatus });
          if (d.pr && typeof d.pr === 'object') Object.assign(S.pr, { pushed: typeof d.pr.pushed === 'string' ? d.pr.pushed : S.pr.pushed, seenDiff: !!d.pr.seenDiff, review: d.pr.review || 'none', merged: !!d.pr.merged });
          if (d.seenConcepts && typeof d.seenConcepts === 'object') {
            if (isV2) Object.entries(d.seenConcepts).forEach(([k, v]) => { const ni = remapIdx(Number(k)); if (v && ni < MISSIONS.length) S.seenConcepts[ni] = true; });
            else S.seenConcepts = d.seenConcepts;
          }
          if (Array.isArray(d.defenseFirstTry)) d.defenseFirstTry.forEach((v, i) => { const ni = remapIdx(i); if (ni < MISSIONS.length && v && typeof v === 'object') S.defenseFirstTry[ni] = v; });
          if (Number.isInteger(d.oncallSolved)) S.oncallSolved = Math.max(0, d.oncallSolved);
          if (d.oncallSkills && typeof d.oncallSkills === 'object') Object.assign(S.oncallSkills, d.oncallSkills);
          if (d.bugHuntSolved && typeof d.bugHuntSolved === 'object') S.bugHuntSolved = d.bugHuntSolved;
          if (d.parsonsSolved && typeof d.parsonsSolved === 'object') S.parsonsSolved = d.parsonsSolved;
          if (d.aiEvalSolved && typeof d.aiEvalSolved === 'object') S.aiEvalSolved = d.aiEvalSolved;
          S.resumed = S.mission !== 0 || S.closed.some(Boolean) || S.repo.cloned;
          if (S.resumed) S.coachActive = false;
          return;
        }
      }
      // Graceful migration from v1
      const rawV1 = localStorage.getItem(STORAGE_V1);
      if (rawV1) {
        const old = JSON.parse(rawV1);
        if (old && old.version === 1) {
          const mapIdx = [4, 5, 6, 3];
          if (Number.isFinite(old.uptime)) S.uptime = Math.max(0, Math.min(100, old.uptime));
          if (Number.isFinite(old.trust)) S.trust = Math.max(0, Math.min(100, old.trust));
          if (Number.isInteger(old.mission) && old.mission >= 0 && old.mission < 4) S.mission = mapIdx[old.mission];
          if (Array.isArray(old.closed)) old.closed.forEach((c, i) => { if (c === true) S.closed[mapIdx[i]] = true; });
          if (old.drafts) {
            if (old.drafts[0]?.payload) S.drafts.apiBody = old.drafts[0].payload;
            if (old.drafts[1]?.selectSQL) S.drafts.sql = old.drafts[1].selectSQL;
            if (old.drafts[2]?.python) S.drafts.python = old.drafts[2].python;
            if (old.drafts[3]?.compose) S.drafts.compose = old.drafts[3].compose;
          }
          try { const oldH = JSON.parse(localStorage.getItem(HANDOFF_V1) || 'null'); if (Array.isArray(oldH)) oldH.forEach((h, i) => { if (typeof h === 'string') S.handoffs[mapIdx[i]] = h.slice(0, 1000); }); } catch (_) {}
          S.resumed = true; S.coachActive = false; S.seenConcepts[S.mission] = true;
        }
      }
    } catch (_) {}
  }

  function saveStorage() {
    try {
      const payload = JSON.stringify({
        version: 4, shiftSeed: SHIFT_SEED, mission: S.mission, uptime: S.uptime, trust: S.trust, focusMode: S.focusMode, blindMode: S.blindMode,
        closed: S.closed, verified: S.verified, blindSolves: S.blindSolves, assisted: S.assisted, vscFile: S.vscFile, defenseAns: S.defenseAns, seenLogs: S.seenLogs, touredApps: S.touredApps,
        build: { envCopied: S.build.envCopied, imageBuilt: S.build.imageBuilt, staged: S.build.staged, committed: S.build.committed, pushed: S.build.pushed },
        author: { createdOrderId: S.author.createdOrderId, postOk: S.author.postOk, sqlVerified: S.author.sqlVerified },
        dbIndex: { hasIndex: S.dbIndex.hasIndex, ranSeqScan: S.dbIndex.ranSeqScan, ranIdxScan: S.dbIndex.ranIdxScan },
        mf: { pytestPassed: S.mf.pytestPassed },
        recallStreak: S.recallStreak, recallDone: S.recallDone, postmortemSolved: S.postmortemSolved, dsaSolved: S.dsaSolved, linuxSolved: S.linuxSolved,
        docker: { status: S.docker.status, port: S.docker.port, health: S.docker.health, logs: S.docker.logs },
        sqlState: { foundMaya: S.sql.foundMaya, unlocked: S.sql.unlocked },
        authz: { reproSeen: S.authz.reproSeen, mayaBlocked: S.authz.mayaBlocked, leoAllowed: S.authz.leoAllowed },
        triage: { pickedAlert: S.triage.pickedAlert, inspectedLog: S.triage.inspectedLog, reverted: S.triage.reverted, prodHealthy: S.triage.prodHealthy },
        sqli: { reproSeen: S.sqli.reproSeen, attackSafe: S.sqli.attackSafe, normalOk: S.sqli.normalOk },
        pay: { reproDup: S.pay.reproDup, replayOk: S.pay.replayOk, rateHit: S.pay.rateHit },
        browserState: { webAttempted: S.browser.webAttempted, ciRuns: S.browser.ciRuns },
        secretsState: { checkedGit: S.secrets.checkedGit, checkedPip: S.secrets.checkedPip },
        diagDone: S.oncall.diagDone,
        handoffs: S.handoffs, drafts: S.drafts, orders: S.sql.orders,
        repo: { cloned: S.repo.cloned, inDir: S.repo.inDir, branch: S.repo.branch, checkedStatus: S.repo.checkedStatus },
        pr: { pushed: S.pr.pushed, seenDiff: S.pr.seenDiff, review: S.pr.review, merged: S.pr.merged },
        seenConcepts: S.seenConcepts, defenseFirstTry: S.defenseFirstTry, oncallSolved: S.oncallSolved,
        oncallSkills: S.oncallSkills, bugHuntSolved: S.bugHuntSolved, parsonsSolved: S.parsonsSolved, aiEvalSolved: S.aiEvalSolved
      });
      localStorage.setItem(STORAGE_V2, payload);
      if (typeof queueDiskProgressSave === 'function') queueDiskProgressSave(payload);
    } catch (_) {}
  }

  /* =========================================================================
   * 3. REAL LIGHTWEIGHT EVALUATORS & HELPERS
   * ========================================================================= */
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const PREFS_KEY = 'orderflow-prefs-v1';
  let PREFS = { uiSize: 'md', codeSize: 'md', wideLines: false, volume: 0.55, sfx: true, keys: true, ambient: false };
  try {
    const legacyOff = localStorage.getItem(SOUND_KEY) === 'off';
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
    if (p && typeof p === 'object') Object.assign(PREFS, p);
    else if (legacyOff) PREFS.sfx = false;
  } catch (_) {}
  let soundOn = PREFS.sfx, audioCtx = null, toastTimer = null, lastKeySfx = 0, ambientNode = null, ambientGain = null, noiseBuf = null;

  function savePrefs() {
    soundOn = PREFS.sfx;
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(PREFS)); localStorage.setItem(SOUND_KEY, PREFS.sfx ? 'on' : 'off'); } catch (_) {}
  }

  function applyDisplayPrefs() {
    const r = document.documentElement.style;
    const uiMap = { sm: ['13px', '0.92'], md: ['14px', '1'], lg: ['15.5px', '1.12'] };
    const codeMap = { sm: ['12px', '18px'], md: ['13px', '20px'], lg: ['15px', '23px'], xl: ['17px', '26px'] };
    const [us, usc] = uiMap[PREFS.uiSize] || uiMap.md;
    const [cs, clh] = codeMap[PREFS.codeSize] || codeMap.md;
    r.setProperty('--ui-size', us);
    r.setProperty('--ui-scale', usc);
    r.setProperty('--code-size', cs);
    r.setProperty('--code-lh', PREFS.wideLines ? (parseInt(clh, 10) + 4) + 'px' : clh);
    r.setProperty('--ui-lh', PREFS.wideLines ? '1.65' : '1.45');
    r.setProperty('--ui-ls', PREFS.wideLines ? '0.015em' : '0px');
  }

  function ensureAudio() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    if (!noiseBuf) {
      noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < ch.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; ch[i] = last * 3.2; }
    }
    return audioCtx;
  }

  function masterVol(scale) { return Math.max(0.0001, Math.min(0.22, PREFS.volume * scale)); }

  function syncAmbientHum() {
    try {
      if (!PREFS.sfx || !PREFS.ambient || PREFS.volume <= 0.01) {
        if (ambientGain && audioCtx) { ambientGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08); }
        if (ambientNode) { const n = ambientNode; ambientNode = null; ambientGain = null; setTimeout(() => { try { n.stop(); } catch (_) {} }, 250); }
        return;
      }
      const ctx = ensureAudio(); if (!ctx) return;
      if (ambientNode && ambientGain) {
        ambientGain.gain.setTargetAtTime(masterVol(0.045), ctx.currentTime, 0.08);
        return;
      }
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 340;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.setTargetAtTime(masterVol(0.045), ctx.currentTime, 0.25);
      src.connect(flt); flt.connect(g); g.connect(ctx.destination); src.start();
      ambientNode = src; ambientGain = g;
    } catch (_) {}
  }

  function tick() {
    if (!PREFS.sfx || PREFS.volume <= 0.01) return;
    try {
      const ctx = ensureAudio(); if (!ctx) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(310, t + 0.018);
      flt.type = 'lowpass'; flt.frequency.value = 1400;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(masterVol(0.032), t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
      o.connect(flt); flt.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.03);
    } catch (_) {}
  }

  function playKeyClick() {
    if (!PREFS.sfx || !PREFS.keys || PREFS.volume <= 0.01) return;
    const now = performance.now(); if (now - lastKeySfx < 44) return;
    lastKeySfx = now;
    try {
      const ctx = ensureAudio(); if (!ctx || !noiseBuf) return;
      const t = ctx.currentTime, src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noiseBuf;
      flt.type = 'bandpass'; flt.frequency.value = 1850 + Math.random() * 450; flt.Q.value = 2.2;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(masterVol(0.028), t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
      src.connect(flt); flt.connect(g); g.connect(ctx.destination);
      src.start(t, Math.random() * 1.2, 0.022);
    } catch (_) {}
  }

  function playWindowSfx(kind) {
    if (!PREFS.sfx || PREFS.volume <= 0.01) return;
    try {
      const ctx = ensureAudio(); if (!ctx) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(kind === 'snap' ? 280 : 220, t);
      o.frequency.exponentialRampToValueAtTime(kind === 'snap' ? 420 : 340, t + 0.055);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(masterVol(0.024), t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.062);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.068);
    } catch (_) {}
  }

  function flashFocusedWin() {
    const w = WM.wins[WM.focused]; if (!w || w.hidden) return;
    w.classList.remove('flash-ok'); void w.offsetWidth; w.classList.add('flash-ok');
    setTimeout(() => w.classList.remove('flash-ok'), 700);
  }

  function burstConfetti(anchorEl) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = (anchorEl || $('shiftCount')).getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const cols = ['#38bdf8', '#22c55e', '#fbbf24', '#a78bfa', '#60a5fa'];
    for (let i = 0; i < 12; i++) {
      const d = document.createElement('span'); d.className = 'spark';
      const ang = (Math.PI * 2 * i) / 12 + (Math.random() * 0.35 - 0.17);
      const dist = 28 + Math.random() * 34;
      d.style.left = cx + 'px'; d.style.top = cy + 'px';
      d.style.background = cols[i % cols.length];
      d.style.setProperty('--tx', Math.round(Math.cos(ang) * dist) + 'px');
      d.style.setProperty('--ty', Math.round(Math.sin(ang) * dist + 14) + 'px');
      document.body.append(d);
      setTimeout(() => d.remove(), 780);
    }
  }

  function playChime(kind) {
    if (kind === 'good') flashFocusedWin();
    if (kind === 'close') { flashFocusedWin(); burstConfetti($('debriefBtn')); }
    if (!PREFS.sfx || PREFS.volume <= 0.01) return;
    try {
      const ctx = ensureAudio(); if (!ctx) return;
      const t = ctx.currentTime;
      const seq = kind === 'close'
        ? [[523.25, 0, 0.11, 'sine'], [659.25, 0.075, 0.12, 'sine'], [783.99, 0.15, 0.14, 'sine'], [1046.5, 0.23, 0.22, 'sine']]
        : kind === 'good'
          ? [[523.25, 0, 0.10, 'sine'], [659.25, 0.07, 0.12, 'sine'], [783.99, 0.14, 0.18, 'sine']]
          : kind === 'bad'
            ? [[165, 0, 0.09, 'triangle'], [122, 0.075, 0.12, 'triangle']]
            : [[659.25, 0, 0.07, 'sine'], [880, 0.065, 0.11, 'sine']];
      seq.forEach(([freq, off, dur, type]) => {
        const o = ctx.createOscillator(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, t + off);
        flt.type = 'lowpass'; flt.frequency.value = kind === 'bad' ? 520 : 2800;
        g.gain.setValueAtTime(0.0001, t + off);
        g.gain.exponentialRampToValueAtTime(masterVol(kind === 'bad' ? 0.048 : 0.052), t + off + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + off + dur);
        o.connect(flt); flt.connect(g); g.connect(ctx.destination);
        o.start(t + off); o.stop(t + off + dur + 0.015);
      });
    } catch (_) {}
  }

  function showToast(msg) {
    const el = $('toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function highlight(text) {
    const rx = /(#[^\n]*|--[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:def|return|if|else|None|True|False|from|import|assert|WITH|SELECT|DISTINCT|FROM|JOIN|INNER|LEFT|ON|WHERE|GROUP|HAVING|UPDATE|SET|AND|OR|IS|NULL|AS|BEGIN|ROLLBACK|COUNT|ROW_NUMBER|OVER|PARTITION|ORDER|BY|LIMIT|DESC|ASC|true|false|null)\b|\b\d+\b)/gi;
    let out = '', last = 0;
    for (const m of text.matchAll(rx)) {
      out += esc(text.slice(last, m.index));
      const t = m[0];
      const cls = (t.startsWith('#') || t.startsWith('--')) ? 'tok-cmt' : /^['"]/.test(t) ? 'tok-str' : /^\d/.test(t) ? 'tok-num' : 'tok-key';
      out += `<span class="${cls}">${esc(t)}</span>`;
      last = m.index + t.length;
    }
    return out + esc(text.slice(last)) + '\n';
  }

  function makeEditor(id, val, onInput, minH) {
    const wrap = document.createElement('div');
    wrap.className = 'code-wrap';
    if (minH) wrap.style.minHeight = Math.min(minH, 125) + 'px';
    wrap.innerHTML = '<div class="code-gutter"><pre></pre></div><div class="code-area"><pre class="hl" aria-hidden="true"><code></code></pre><textarea class="code-input" spellcheck="false" wrap="off"></textarea></div>';
    const gut = wrap.querySelector('.code-gutter pre'), code = wrap.querySelector('pre.hl code'), ta = wrap.querySelector('textarea');
    ta.id = id; ta.value = val;
    const paint = () => {
      code.innerHTML = highlight(ta.value);
      gut.textContent = Array.from({ length: Math.max(9, ta.value.split('\n').length) }, (_, i) => i + 1).join('\n');
      code.style.transform = `translate(${-ta.scrollLeft}px,${-ta.scrollTop}px)`;
      gut.style.transform = `translateY(${-ta.scrollTop}px)`;
    };
    ta.addEventListener('keydown', e => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = ta.selectionStart, end = ta.selectionEnd, v = ta.value;
        if (e.shiftKey) {
          const lineStart = v.lastIndexOf('\n', start - 1) + 1;
          const block = v.slice(lineStart, end);
          const outdented = block.replace(/^ {1,4}|^\t/gm, '');
          const removed = block.length - outdented.length;
          ta.value = v.slice(0, lineStart) + outdented + v.slice(end);
          ta.selectionStart = Math.max(lineStart, start - (v.slice(lineStart, start).match(/^ {1,4}|^\t/)?.[0].length || 0));
          ta.selectionEnd = Math.max(ta.selectionStart, end - removed);
        } else if (start !== end && v.slice(start, end).includes('\n')) {
          const lineStart = v.lastIndexOf('\n', start - 1) + 1;
          const block = v.slice(lineStart, end);
          const indented = block.replace(/^/gm, '    ');
          ta.value = v.slice(0, lineStart) + indented + v.slice(end);
          ta.selectionStart = start + 4;
          ta.selectionEnd = end + (indented.length - block.length);
        } else {
          ta.value = v.slice(0, start) + '    ' + v.slice(end);
          ta.selectionStart = ta.selectionEnd = start + 4;
        }
        paint();
        if (onInput) onInput(ta.value);
      } else if (e.key === 'Escape') {
        ta.blur();
      }
    });
    ta.addEventListener('input', () => { paint(); if (onInput) onInput(ta.value); });
    ta.addEventListener('scroll', paint);
    paint();
    return wrap;
  }

