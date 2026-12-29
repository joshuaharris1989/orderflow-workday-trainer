  /* =========================================================================
   * 3C. OPTIONAL LIVE PC BRIDGE CLIENT (127.0.0.1 only — 0 network calls offline/Pages)
   * ========================================================================= */
  const LIVE = { active: false, enabled: true, caps: null, diskSynced: false };
  let diskSaveTimer = null;

  async function detectLiveBridge() {
    try {
      if (!location || !/^https?:$/.test(location.protocol)) return;
      if (location.hostname !== '127.0.0.1' && location.hostname !== 'localhost') return;
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok && data.mode === 'live') {
        LIVE.active = true;
        LIVE.caps = data;
        updateLiveBadge();
        await syncProgressFromDisk();
      }
    } catch (_) {}
  }

  async function syncProgressFromDisk() {
    if (!LIVE.active) return;
    try {
      const localRaw = localStorage.getItem(STORAGE_V2);
      const res = await fetch('/api/progress', { cache: 'no-store' });
      if (!res.ok) return;
      const j = await res.json();
      if (j && j.exists && j.data && !localRaw) {
        // Browser cache was cleared — restore saved shift straight from ~/.orderflow-progress.json!
        localStorage.setItem(STORAGE_V2, JSON.stringify(j.data));
        LIVE.diskSynced = true;
        S = freshState();
        loadStorage();
        renderAll();
        showToast('✓ Restored your saved shift from disk (~/.orderflow-progress.json)!');
      } else {
        LIVE.diskSynced = true;
      }
    } catch (_) {}
  }

  function queueDiskProgressSave(jsonStr) {
    if (!LIVE.active || !LIVE.enabled) return;
    clearTimeout(diskSaveTimer);
    diskSaveTimer = setTimeout(() => {
      fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: jsonStr
      }).catch(() => {});
    }, 350);
  }

  function updateLiveBadge() {
    const btn = $('liveBadgeBtn');
    if (!btn) return;
    if (!LIVE.active) { btn.hidden = true; return; }
    btn.hidden = false;
    const c = LIVE.caps || {};
    const capsList = ['Python', 'SQLite', c.git ? 'Git' : '', c.node ? 'Node' : '', c.docker ? 'Docker' : ''].filter(Boolean).join(' · ');
    btn.textContent = LIVE.enabled ? '⚡ LIVE PC' : 'Live PC (Paused)';
    btn.className = 'btn sm ' + (LIVE.enabled ? 'good' : 'ghost');
    btn.title = LIVE.enabled
      ? `Real local execution active (${capsList}). Click for Live PC controls & sandbox reset.`
      : 'Live PC paused — click to resume.';
  }

  function renderLivePopover() {
    const pop = $('livePopover'); if (!pop) return;
    const c = LIVE.caps || {};
    pop.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px"><b>⚡ Live PC Engine</b><button type="button" class="btn sm ghost" id="livePopClose" style="padding:1px 6px">✕</button></div>`
      + `<div class="small" style="display:grid;gap:4px;margin-bottom:8px;color:#cbd5e1">`
      + `<div>Python: <b style="color:#86efac">${esc(c.python || '?')}</b> · SQLite: <b style="color:#86efac">${esc(c.sqlite || '?')}</b></div>`
      + `<div>Git: <b style="color:${c.git ? '#86efac' : '#fda4af'}">${c.git ? 'Ready ✓' : 'Missing'}</b> · Docker: <b style="color:${c.docker ? '#86efac' : '#fde68a'}">${c.docker ? 'Running (' + esc(c.dockerVersion) + ') ✓' : 'Off (Sim fallback)'}</b></div>`
      + `<div>Node.js: <b style="color:${c.node ? '#86efac' : '#fde68a'}">${c.node ? esc(c.nodeVersion) + (c.tsc ? ' (tsc ✓)' : c.nodeTs ? ' (TS strip ✓)' : ' (TS sim)') : 'Missing (Sim fallback)'}</b></div>`
      + `<div class="muted" style="font-size:11px;word-break:break-all">Disk save: <code>${esc(c.progressFile || '~/.orderflow-progress.json')}</code></div>`
      + `<div class="muted" style="font-size:11px;word-break:break-all">Sandbox: <code>${esc(c.sandbox || '')}</code></div>`
      + `</div>`
      + `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px">`
      + `<button type="button" class="btn sm ${LIVE.enabled ? 'good' : 'primary'}" id="liveToggleRun">${LIVE.enabled ? 'Pause Live Mode' : 'Resume Live Mode'}</button>`
      + `<button type="button" class="btn sm primary" id="liveOpenLinux">🐧 Real Linux Lab</button>`
      + `<button type="button" class="btn sm" id="liveResetSb">🔄 Reset Sandbox</button>`
      + `</div>`;
    pop.querySelector('#livePopClose').onclick = () => { pop.hidden = true; };
    pop.querySelector('#liveOpenLinux').onclick = () => { pop.hidden = true; S.linuxLab.tab = 'linux'; openApp('terminal'); renderTerminalApp(); };
    pop.querySelector('#liveToggleRun').onclick = () => {
      LIVE.enabled = !LIVE.enabled;
      updateLiveBadge();
      renderLivePopover();
      showToast(LIVE.enabled ? '⚡ Live PC Engine active (primary real Python/SQLite/Git/Docker)!' : 'Live PC paused — using browser simulator.');
    };
    pop.querySelector('#liveResetSb').onclick = async () => {
      const r = await livePost('/api/reset', {});
      showToast(r && r.ok ? '✓ Local sandbox & containers cleanly reset!' : 'Could not reset sandbox.');
    };
  }

  async function livePost(endpoint, body) {
    if (!LIVE.active || !LIVE.enabled) return null;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {})
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  async function runLivePython(suite, files, ctx) {
    return await livePost('/api/python', { suite, files, ctx });
  }

  async function runLiveNode(code, suite) {
    const s = suite || 'async';
    if (!LIVE.active || !LIVE.enabled || !LIVE.caps?.node) return null;
    if (s === 'typescript' && !LIVE.caps?.nodeTs) return null;
    return await livePost('/api/node', { code, suite: s });
  }

  async function runLiveMigration(sql) {
    return await livePost('/api/migration', { sql });
  }

  function getActiveSqlSeed() {
    if (typeof S === 'undefined' || !S.sql) return null;
    return {
      users: (S.sql.users || []).map(u => ({ id: u.id, email: u.email, locked: !!u.locked })),
      subscriptions: (S.sql.subscriptions || []).map(s => ({ user_id: s.user_id, plan: s.plan, status: s.status })),
      orders: (S.sql.orders || []).map(o => ({ order_id: o.order_id, user_id: o.user_id, status: o.status }))
    };
  }

  async function runLiveSql(sql) {
    return await livePost('/api/sql', { sql, seed: getActiveSqlSeed() });
  }

  async function syncLiveSqlDb() {
    return await livePost('/api/sql', { resetOnly: true, seed: getActiveSqlSeed() });
  }

  async function runLiveBurst(payCode, key, amount) {
    return await livePost('/api/burst', { payCode, key, amount });
  }

  async function runLiveShell(cmd, files) {
    return await livePost('/api/shell', { cmd, files });
  }

  async function runLiveGit(cmd, files) {
    return await livePost('/api/git', { cmd, files });
  }

  async function runLiveDocker(action, payload) {
    if (!LIVE.active || !LIVE.enabled || !LIVE.caps?.docker) return null;
    return await livePost('/api/docker', { action, ...(payload || {}) });
  }

  async function runLiveHttp(payload) {
    return await livePost('/api/http', payload);
  }

  async function runLiveCI(payload) {
    return await livePost('/api/ci', payload);
  }

  async function runLiveLinux(action, payload) {
    if (!LIVE.active || !LIVE.enabled || !LIVE.caps?.docker) return null;
    return await livePost('/api/linux', { action, ...(payload || {}) });
  }

  async function fetchLiveLogs() {
    if (!LIVE.active || !LIVE.enabled) return null;
    try {
      const res = await fetch('/api/logs', { cache: 'no-store' });
      if (!res.ok) return null;
      const j = await res.json();
      return j && j.ok ? j.logs : null;
    } catch (_) { return null; }
  }
