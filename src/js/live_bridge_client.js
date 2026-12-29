  /* =========================================================================
   * 3C. OPTIONAL LIVE PC BRIDGE CLIENT (127.0.0.1 only — 0 network calls offline/Pages)
   * ========================================================================= */
  const LIVE = { active: false, enabled: true, caps: null };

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
      }
    } catch (_) {}
  }

  function updateLiveBadge() {
    const btn = $('liveBadgeBtn');
    if (!btn) return;
    if (!LIVE.active) { btn.hidden = true; return; }
    btn.hidden = false;
    const c = LIVE.caps || {};
    const capsList = ['Python', 'SQLite', c.git ? 'Git' : '', c.docker ? 'Docker' : ''].filter(Boolean).join(' · ');
    btn.textContent = LIVE.enabled ? '⚡ LIVE PC' : 'Live PC (Paused)';
    btn.className = 'btn sm ' + (LIVE.enabled ? 'good' : 'ghost');
    btn.title = LIVE.enabled
      ? `Real local execution active (${capsList}) in sandbox: ${c.sandbox || ''}. Click to pause/resume or reset sandbox.`
      : 'Click to re-enable Live PC execution.';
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

  function mirrorGitToLive(cmd, logArr, files) {
    if (!LIVE.active || !LIVE.enabled) return;
    livePost('/api/git', { cmd, files }).then(r => {
      if (!r || !logArr) return;
      const firstLine = String(r.out || '').split('\n').slice(0, 2).join(' | ');
      logArr.push(`[LIVE PC · real git] ${r.ok ? '✓' : '✗'} ${firstLine}`);
      renderOpenApps();
    });
  }

  function mirrorDockerToLive(action, payload, logArr) {
    if (!LIVE.active || !LIVE.enabled || !LIVE.caps?.docker) return;
    livePost('/api/docker', { action, ...(payload || {}) }).then(r => {
      if (!r || !logArr) return;
      const tail = String(r.out || '').trim().split('\n').slice(-2).join(' | ');
      logArr.push(`[LIVE PC · real Docker ${r.version || ''}] ${r.ok ? '✓' : '✗'} ${tail}`);
      renderOpenApps();
    });
  }

  function mirrorPythonToLive(suite, files, onResult) {
    if (!LIVE.active || !LIVE.enabled) return;
    livePost('/api/python', { suite, files }).then(r => {
      if (!r || typeof onResult !== 'function') return;
      onResult(r);
    });
  }

  function mirrorSqlToLive(sql, onResult) {
    if (!LIVE.active || !LIVE.enabled) return;
    livePost('/api/sql', { sql }).then(r => {
      if (!r || typeof onResult !== 'function') return;
      onResult(r);
    });
  }
