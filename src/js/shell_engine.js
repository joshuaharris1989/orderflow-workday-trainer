  /* =========================================================================
   * 3B. REAL-FEEL SHARED SHELL ENGINE (Pipes, &&, Repo Files, Docker, Git, Pytest)
   * ========================================================================= */
  function runSingleShellCmd(raw, ctx) {
    const cmd = raw.trim().replace(/\s+/g, ' ');
    const low = cmd.toLowerCase();
    const repoMap = typeof getLiveRepoMap === 'function' ? getLiveRepoMap() : { ...REPO_FILES };
    const files = Object.keys(repoMap);

    if (low === 'clear' || low === 'cls') return { handled: true, clear: true, out: '' };
    if (low === 'pwd') return { handled: true, out: ctx.cwd || 'C:\\work\\orderflow' };
    if (low === 'ls' || low === 'ls -la' || low === 'ls -l' || low === 'dir') {
      if (ctx.emptyRepo) return { handled: true, out: '(empty directory — clone orderflow first)' };
      if (low === 'ls -la' || low === 'ls -l') {
        const rows = files.map(f => `-rw-r--r--  1 dev  orderflow  ${String((repoMap[f] || '').length).padStart(5, ' ')}  ${f}`);
        return { handled: true, out: `total ${files.length}\n` + rows.join('\n') };
      }
      return { handled: true, out: files.join('  ') };
    }
    if (/^cat\s+(\S+)$/i.test(cmd)) {
      const target = cmd.match(/^cat\s+(\S+)$/i)[1].replace(/^\.\//, '');
      if (Object.prototype.hasOwnProperty.call(repoMap, target)) {
        return { handled: true, out: repoMap[target].trimEnd() };
      }
      return { handled: true, out: `cat: ${target}: No such file or directory (try: ls)` };
    }
    if (/^grep\s+/i.test(cmd)) {
      const gm = cmd.match(/^grep\s+(?:-[a-z]+\s+)*["']?([^"'\s]+)["']?(?:\s+(\S+))?$/i);
      if (!gm) return { handled: true, out: 'Usage: grep [-rn] <pattern> [file]' };
      const pat = gm[1].toLowerCase(), onlyFile = gm[2] ? gm[2].replace(/^\.\//, '') : '';
      const searchFiles = onlyFile ? (repoMap[onlyFile] ? [onlyFile] : []) : files;
      if (onlyFile && !searchFiles.length) return { handled: true, out: `grep: ${onlyFile}: No such file` };
      const hits = [];
      for (const fn of searchFiles) {
        (repoMap[fn] || '').split('\n').forEach((ln, idx) => {
          if (ln.toLowerCase().includes(pat) && hits.length < 25) hits.push(`${fn}:${idx + 1}: ${ln}`);
        });
      }
      return { handled: true, out: hits.length ? hits.join('\n') : `(no matches for "${gm[1]}")` };
    }
    if (low === 'git branch' || low === 'git branch -a') {
      const br = S.repo.branch || 'main';
      const lines = br === 'main' ? ['* main'] : ['  main', `* ${br}`];
      if (low.includes('-a')) lines.push('  remotes/origin/main', ...(S.build.pushed ? [`  remotes/origin/${br}`] : []));
      return { handled: true, out: lines.join('\n') };
    }
    if (/^git\s+diff(?:\s+(\S+))?$/i.test(cmd)) {
      const target = (cmd.match(/^git\s+diff(?:\s+(\S+))?$/i)[1] || '').replace(/^\.\//, '');
      const checkList = target ? [target] : files;
      const chunks = [];
      for (const fn of checkList) {
        const orig = REPO_FILES[fn];
        const cur = repoMap[fn];
        if (orig !== undefined && cur !== undefined && orig !== cur) {
          const d = diffLines(orig, cur).filter(x => x.type !== 'ctx').slice(0, 14);
          chunks.push(`diff --git a/${fn} b/${fn}\n` + d.map(x => x.text).join('\n'));
        }
      }
      return { handled: true, out: chunks.length ? chunks.join('\n\n') : '(working tree matches baseline — no unstaged edits yet)' };
    }
    if (low === 'git fetch' || low === 'git fetch origin') {
      return { handled: true, out: `From https://git.local/team/orderflow\n * branch            main       -> FETCH_HEAD\n✓ Local remote-tracking refs up to date.` };
    }
    if (/^git\s+merge\s+(\S+)$/i.test(cmd)) {
      const br = cmd.match(/^git\s+merge\s+(\S+)$/i)[1];
      return { handled: true, out: `Already up to date with '${br}'. (Tip: practice resolving conflict markers in Ticket #107 src/cart.py.)` };
    }
    if (low === 'docker ps' || low === 'docker ps -a') {
      const up = S.docker.status === 'Running';
      const rows = [
        'CONTAINER ID   IMAGE                    STATUS                PORTS',
        `a18f2c90e4b1   postgres:16-alpine       Up 2 hours (healthy)  5432/tcp`
      ];
      if (up || low.includes('-a')) {
        rows.push(`c91b74e201af   local/orderflow-api      ${up ? 'Up 4 mins (healthy)' : 'Exited (1) 2 mins ago'}   ${S.docker.port}`);
      }
      return { handled: true, out: rows.join('\n') };
    }
    if (low === 'docker images') {
      const rows = ['REPOSITORY            TAG       SIZE'];
      if (S.build.imageBuilt) rows.push('local/orderflow-api   latest    142MB   (built in #102 ✓)');
      rows.push('postgres              16-alpine 238MB');
      rows.push('python                3.12-slim 124MB');
      return { handled: true, out: rows.join('\n') };
    }
    if (/^docker\s+logs\s+(?:orderflow-api|api-service)$/i.test(cmd)) {
      return { handled: true, out: S.docker.logs };
    }
    if (/^curl\s+/i.test(cmd)) {
      const urlM = cmd.match(/https?:\/\/\S+/i);
      const url = urlM ? urlM[0] : '';
      const incHdr = /\s-[a-z]*i/i.test(cmd);
      if (url.includes('/health')) {
        if (S.docker.status === 'Running') {
          return { handled: true, out: (incHdr ? 'HTTP/1.1 200 OK\nContent-Type: application/json\n\n' : '') + '{"status":"healthy","service":"orderflow-api"}' };
        }
        return { handled: true, out: `curl: (7) Failed to connect to localhost port ${V.docker.freePort}: Connection refused (fix & rebuild orderflow-api in #104 first)` };
      }
      return { handled: true, out: (incHdr ? 'HTTP/1.1 200 OK\nContent-Type: application/json\n\n' : '') + `{"service":"orderflow-api","url":"${url || 'localhost'}","note":"Use Postman for full header/body inspection."}` };
    }
    if (/^lsof\s+-i\s*:?(\d+)$/i.test(cmd) || low === 'netstat -ano') {
      const port = (cmd.match(/(\d+)/) || ['', String(V.docker.port)])[1];
      if (Number(port) === V.docker.port) {
        return { handled: true, out: `COMMAND     PID   USER   NODE   NAME\nlegacy-gw  4812   dev    TCP    127.0.0.1:${V.docker.port} (LISTEN)  <-- Port ${V.docker.port} already occupied!` };
      }
      if (Number(port) === V.docker.freePort && S.docker.status === 'Running') {
        return { handled: true, out: `COMMAND     PID   USER   NODE   NAME\ndocker-pr  9104   dev    TCP    127.0.0.1:${V.docker.freePort} (LISTEN)  <-- orderflow-api` };
      }
      return { handled: true, out: `(Port ${port} is free — no listening process)` };
    }
    if (low === 'ps aux' || low === 'ps') {
      return { handled: true, out: `PID   CMD\n4812  /usr/local/bin/legacy-gateway --port ${V.docker.port}\n5120  postgres:16-alpine (port 5432)\n${S.docker.status === 'Running' ? `9104  python src/routes.py (docker :${V.docker.freePort}->:${V.docker.port})` : '(orderflow-api not running)'}` };
    }
    if (/^chmod\s+[0-7]{3,4}\s+(\S+)$/i.test(cmd)) {
      const m = cmd.match(/^chmod\s+([0-7]{3,4})\s+(\S+)$/i);
      return { handled: true, out: `✓ Updated permissions on ${m[2]} -> ${m[1]} (simulated: 600 = owner read/write only, ideal for .env/SSH keys; 755 = executable script).` };
    }
    if (/^pytest\b/i.test(cmd)) {
      if (S.mission === 17) {
        const res = evalMultiFileFeature(S.drafts.mfAuth, S.drafts.mfRepo, S.drafts.mfTests);
        S.mf.pytestPassed = res.ok;
        playChime(res.ok ? 'good' : 'bad');
        const lines = res.results.map(x => `${x.pass ? '✓ PASS' : '✗ FAIL'} ${x.name}\n       ${x.detail}`);
        if (res.ok) {
          S.verified[17] = true;
          showToast('✓ All 3 multi-file pytest suites passed!');
          openApp('chat');
        }
        return { handled: true, out: `$ ${cmd}\n` + lines.join('\n') + '\n' + (res.ok ? '3 passed in 0.14s ✓' : 'Fix failing files in VS Code and re-run pytest -v.') };
      }
      const res = evalPython(S.drafts.python, S.drafts.testCart);
      const filt = (cmd.match(/-k\s+["']?([^"'\s]+)["']?/i) || ['', ''])[1].toLowerCase();
      const subset = filt ? res.results.filter(x => x.name.toLowerCase().includes(filt)) : res.results;
      return { handled: true, out: `$ ${cmd}\n` + subset.map(x => `${x.pass ? '✓ PASS' : '✗ FAIL'} ${x.name} — ${x.detail}`).join('\n') };
    }
    return { handled: false, out: '' };
  }

  function runRealShell(rawInput, ctx) {
    const trimmed = (rawInput || '').trim();
    if (!trimmed) return { handled: false, out: '' };
    // Support simple `cmd | grep <term>` pipe
    const pipeParts = trimmed.split(/\s*\|\s*/);
    const first = runSingleShellCmd(pipeParts[0], ctx);
    if (!first.handled) return first;
    if (pipeParts.length > 1 && /^grep\s+/i.test(pipeParts[1])) {
      const gm = pipeParts[1].match(/^grep\s+(?:-[a-z]+\s+)*["']?(.+?)["']?$/i);
      const needle = (gm ? gm[1] : '').toLowerCase();
      const filtered = first.out.split('\n').filter(l => l.toLowerCase().includes(needle));
      return { handled: true, clear: first.clear, out: filtered.length ? filtered.join('\n') : `(pipe grep "${needle}" matched 0 lines)` };
    }
    return first;
  }
