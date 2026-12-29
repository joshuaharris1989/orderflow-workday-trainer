  /* =========================================================================
   * 7. INCIDENTS, ROLLBACK, RUNBOOK, DRILLS, DEBRIEF EXPORT, OPTIONAL 3D DESK
   * ========================================================================= */
  function triggerIncident(msg) {
    S.uptime = Math.max(0, S.uptime - 15); S.trust = Math.max(0, S.trust - 10);
    S.incident = msg; S.verified[S.mission] = false; S.defenseAns[S.mission] = {};
    playChime('bad'); saveStorage(); openApp('chat'); renderAll();
  }

  function rollbackMission() {
    const m = S.mission; S.incident = ''; S.verified[m] = false; S.defenseAns[m] = {};
    if (m === 3) { S.drafts.compose = DEFAULT_DRAFTS.compose; S.docker.status = 'Exited (1)'; S.docker.port = `${V.docker.port}:${V.docker.port}`; S.docker.health = 'unhealthy'; }
    if (m === 5) { S.sql.users = [{ id: V.user.id, email: V.user.email, locked: true }, { id: V.owner.id, email: V.owner.email, locked: false }, ...V.extraUsers.map(u => ({ ...u }))]; S.sql.wiped = false; S.sql.unlocked = false; S.sql.foundMaya = false; S.drafts.sql = DEFAULT_DRAFTS.sql; S.sql.lastResult = { type: 'info', text: 'Sandbox restored.' }; if (typeof syncLiveSqlDb === 'function') syncLiveSqlDb(); }
    if (m === 6) { S.pr.pytestPassed = false; S.pr.terminal = '$ pytest -q\nRolled back.'; }
    saveStorage(); renderAll();
  }

  let rbSel = 'api', rbQ = '';
  function renderRunbook() {
    const q = rbQ.trim().toLowerCase(), list = RUNBOOK_DOCS.filter(d => !q || (d.title + d.tags + d.body).toLowerCase().includes(q));
    if (list.length && !list.some(d => d.id === rbSel)) rbSel = list[0].id;
    const cur = list.find(d => d.id === rbSel);
    $('rbBody').innerHTML = `<input id="rbSearch" class="pm-url" style="width:100%;margin-bottom:10px" placeholder="Search runbook (e.g. 403, WHERE, revert, 8081)..." value="${esc(rbQ)}"><div class="row" style="margin-bottom:10px">${list.map(d => `<button type="button" class="btn sm ${d.id === rbSel ? 'primary' : ''}" data-rb="${d.id}">${esc(d.title)}</button>`).join('')}</div>${cur ? `<div class="chat-msg">${cur.body}</div>` : '<p class="muted">No matches.</p>'}`;
    const inp = $('rbSearch'); inp.oninput = () => { rbQ = inp.value; renderRunbook(); $('rbSearch').focus(); $('rbSearch').setSelectionRange(rbQ.length, rbQ.length); };
    $('rbBody').querySelectorAll('[data-rb]').forEach(b => { b.onclick = () => { rbSel = b.dataset.rb; renderRunbook(); }; });
  }

  // --- UNGUESSABLE ACTIVE RECALL: BUG HUNT & PARSONS ORDERING + PROCEDURAL ENDLESS ON-CALL QUEUE ---
  const BUG_HUNTS = [
    {
      id: 'bh1', skill: 'SQL', title: 'Bug Hunt 1 · Production Account Unlock',
      prompt: 'Click the EXACT dangerous line that would cause a production outage:',
      lines: [
        'SELECT u.id, u.email, s.status',
        'FROM users u',
        'JOIN subscriptions s ON s.user_id = u.id',
        'WHERE u.email = \'maya@example.com\';',
        'UPDATE users SET locked = false;'
      ],
      bugIdx: 4,
      explain: 'Line 5 has no WHERE clause! SELECT never scopes a later UPDATE — line 5 unlocks EVERY account in the table.'
    },
    {
      id: 'bh2', skill: 'Python', title: 'Bug Hunt 2 · AI-Generated Shopping Cart',
      prompt: 'Click the EXACT line causing shopper #2 to inherit shopper #1\'s items:',
      lines: [
        'def add_item(sku, cart=[]):',
        '    if not sku:',
        '        return cart',
        '    cart.append(sku)',
        '    return list(cart)'
      ],
      bugIdx: 0,
      explain: 'Line 1 uses mutable default cart=[] — created ONCE at def time and shared across every call where cart is omitted.'
    },
    {
      id: 'bh3', skill: 'Security', title: 'Bug Hunt 3 · Invoice Download Endpoint (IDOR)',
      prompt: 'Click the EXACT line where an attacker (user 42) gets another user\'s private invoice:',
      lines: [
        'def get_invoice(headers, inv_id):',
        '    user = get_current_user(headers)',
        '    if not user: return 401, {"error": "unauthorized"}',
        '    inv = find_invoice(inv_id)',
        '    if not inv: return 404, {"error": "not found"}',
        '    return 200, inv'
      ],
      bugIdx: 5,
      explain: 'Line 6 returns 200 immediately without checking inv["user_id"] != user["id"] -> 403 Forbidden!'
    },
    {
      id: 'bh4', skill: 'Docker', title: 'Bug Hunt 4 · Broken Port Mapping',
      prompt: 'Host port 3000 is busy; the Node app listens on 3000 inside Docker. Click the broken line:',
      lines: [
        'services:',
        '  web-api:',
        '    image: local/orderflow-web',
        '    ports:',
        '      - "3000:3001"',
        '    environment:',
        '      API_KEY: local-dev'
      ],
      bugIdx: 4,
      explain: 'Line 5 flipped HOST:CONTAINER! Left side (3000) is still busy and right side (3001) misses the container\'s :3000 listener. Fix: "3001:3000".'
    },
    {
      id: 'bh5', skill: 'SQL', title: 'Bug Hunt 5 · Missing Deleted-Users Query',
      prompt: 'Click the EXACT line that returns 0 rows even when deleted_at is blank (NULL):',
      lines: [
        'SELECT id, email',
        'FROM users',
        'WHERE locked = false',
        '  AND deleted_at = NULL',
        'ORDER BY id ASC;'
      ],
      bugIdx: 3,
      explain: 'Line 4 compares "= NULL", which is ALWAYS unknown/false in SQL! Replace with "deleted_at IS NULL".'
    },
    {
      id: 'bh6', skill: 'Git', title: 'Bug Hunt 6 · Emergency Rollback Runbook',
      prompt: 'Bad commit c92a1e is already pushed to shared main. Click the DANGEROUS line:',
      lines: [
        'git fetch origin',
        'git log -n 5 --oneline',
        'git show c92a1e',
        'git reset --hard HEAD~1 && git push --force origin main',
        'curl -I https://api.orderflow.local/health'
      ],
      bugIdx: 3,
      explain: 'Line 4 rewrites shared main history and force-pushes! Always use "git revert c92a1e" on shared branches.'
    },
    {
      id: 'bh7', skill: 'CORS', title: 'Bug Hunt 7 · Browser Checkout CORS Failure',
      prompt: 'Web app at http://shop.orderflow.local:3000 fails in Chrome (works in Postman). Click the buggy line:',
      lines: [
        'from flask_cors import CORS',
        'ALLOWED_ORIGINS = [',
        '    "http://localhost:9999"',
        ']',
        'CORS(app, origins=ALLOWED_ORIGINS)'
      ],
      bugIdx: 2,
      explain: 'Line 3 only allows port 9999 — Chrome blocks http://shop.orderflow.local:3000 unless that exact origin is listed.'
    },
    {
      id: 'bh8', skill: 'CI/CD', title: 'Bug Hunt 8 · Red GitHub Actions Pipeline',
      prompt: 'Tests pass on your laptop but fail in CI with "pytest: not found". Click the step missing dependency setup:',
      lines: [
        'jobs:',
        '  test:',
        '    runs-on: ubuntu-latest',
        '    steps:',
        '      - uses: actions/checkout@v4',
        '      - uses: actions/setup-python@v5',
        '      - run: pytest -q'
      ],
      bugIdx: 6,
      explain: 'Line 7 runs pytest immediately on a blank runner without first running "pip install -r requirements.txt"!'
    },
    {
      id: 'bh9', skill: 'SQL', title: 'Bug Hunt 9 · HAVING vs WHERE Aggregate Trap',
      prompt: 'Outlier/DA SQL classic: Find plans with more than 1 subscriber. Click the invalid SQL line:',
      lines: [
        'SELECT plan, COUNT(*) AS total',
        'FROM subscriptions',
        'WHERE COUNT(*) > 1',
        'GROUP BY plan',
        'ORDER BY total DESC;'
      ],
      bugIdx: 2,
      explain: 'Line 3 places COUNT(*) inside WHERE. WHERE filters individual rows before grouping; aggregate filters require HAVING COUNT(*) > 1 after GROUP BY.'
    },
    {
      id: 'bh10', skill: 'AppSec', title: 'Bug Hunt 10 · SQL Injection in Search Endpoint',
      prompt: 'Passing \' OR \'1\'=\'1 dumps the entire users table. Click the vulnerable line:',
      lines: [
        'def find_user(cursor, email):',
        '    clean = email.strip()',
        '    sql = f"SELECT id, email FROM users WHERE email = \'{clean}\'"',
        '    cursor.execute(sql)',
        '    return cursor.fetchall()'
      ],
      bugIdx: 2,
      explain: 'Line 3 interpolates user input directly into SQL text. Use cursor.execute("SELECT id, email FROM users WHERE email = %s", (clean,)).'
    },
    {
      id: 'bh11', skill: 'SRE / Perf', title: 'Bug Hunt 11 · Missing HTTP Timeout Hanging Workers',
      prompt: 'When a third-party payment gateway hangs, all web workers lock up permanently. Click the line causing indefinite hangs:',
      lines: [
        'import requests',
        'def verify_payment(url, headers):',
        '    resp = requests.get(url, headers=headers)',
        '    resp.raise_for_status()',
        '    return resp.json()'
      ],
      bugIdx: 2,
      explain: 'Line 3 omits timeout=... on requests.get(). Without an explicit timeout (such as timeout=5), stalled sockets hang worker threads indefinitely.'
    }
  ];

  // --- BLIND OUTLIER / DATAANNOTATION-STYLE AI MODEL COMPARISON & RUBRIC ARENA ---
  const AI_EVALS = [
    {
      id: 'ev1', skill: 'Complexity & Edge Cases',
      title: 'Eval 1 · Deduplicate Order IDs Preserving Order (O(n) + None-safe)',
      plainTip: 'Inspect both implementations carefully for time complexity and None/empty-input behavior.',
      prompt: 'User Prompt: "Write dedupe_ids(ids) in Python that preserves first-seen order, runs in O(n) time, and safely returns [] if ids is None or empty."',
      modelA: `def dedupe_ids(ids):\n    out = []\n    for x in ids:\n        if x not in out:\n            out.append(x)\n    return out`,
      modelB: `def dedupe_ids(ids):\n    if not ids:\n        return []\n    return list(dict.fromkeys(ids))`,
      winner: 'B',
      flawOptions: ['Model B fails to preserve insertion order', 'Model A crashes on None & runs in O(n²) instead of O(n)', 'Both models violate Python 3 syntax'],
      flawAns: 1,
      rubricRx: [
        { lbl: 'Cites defect (None / O(n²))', rx: /\b(none|empty|crash|o\s*\(\s*n\s*(?:\^2|2|²)\s*\)|nested|quadratic|not in out|slow)\b/i },
        { lbl: 'Cites winning fix (dict/set / O(n))', rx: /\b(dict|fromkeys|set|o\s*\(\s*n\s*\)|linear|guard|if not ids)\b/i },
        { lbl: 'Clear verdict', rx: /\b(model\s*b|b\s+wins|b\s+is\s+better|prefer\s+b)\b/i }
      ],
      explain: 'Model B wins cleanly: handles None/empty safely and uses dict.fromkeys() in O(n) time while preserving order. Model A fails both edge-case safety and O(n) efficiency.'
    },
    {
      id: 'ev2', skill: 'Hallucination & Constraints',
      title: 'Eval 2 · Sort Users Without External Libraries',
      plainTip: 'Check every import, method name, and constraint against the prompt requirements.',
      prompt: 'User Prompt: "Sort a list of user dicts by age ascending using ONLY Python built-ins (no external libraries). Default missing age to 0."',
      modelA: `def sort_users(users):\n    return sorted(users or [], key=lambda u: u.get("age", 0))`,
      modelB: `import pandas as pd\n\ndef sort_users(users):\n    return users.safe_sort("age", default=0)`,
      winner: 'A',
      flawOptions: ['Model A mutates the input list in place', 'Both models crash on empty lists', 'Model B violates the built-ins-only constraint & hallucinates safe_sort()'],
      flawAns: 2,
      rubricRx: [
        { lbl: 'Spots hallucination / constraint', rx: /\b(pandas|external|hallucinat|safe_sort|does not exist|fake|constraint)\b/i },
        { lbl: 'Cites built-in / .get()', rx: /\b(sorted|built-?in|get\s*\(|lambda|default)\b/i },
        { lbl: 'Clear verdict', rx: /\b(model\s*a|a\s+wins|a\s+is\s+better|prefer\s+a)\b/i }
      ],
      explain: 'Model A wins: follows the built-ins-only constraint and handles missing keys with u.get("age", 0). Model B imports pandas (forbidden) and invents a non-existent list.safe_sort() method.'
    },
    {
      id: 'ev3', skill: 'SQL HAVING & Grouping',
      title: 'Eval 3 · Plans With >1 Active Subscriber',
      plainTip: 'Evaluate SQL clause ordering carefully against standard Postgres execution semantics.',
      prompt: 'User Prompt: "Write SQL to return each subscription plan with more than 1 active subscriber, ordered by count descending."',
      modelA: `SELECT plan, COUNT(*) AS cnt\nFROM subscriptions\nWHERE status = 'active' AND COUNT(*) > 1\nGROUP BY plan\nORDER BY cnt DESC;`,
      modelB: `SELECT plan, COUNT(*) AS cnt\nFROM subscriptions\nWHERE status = 'active'\nGROUP BY plan\nHAVING COUNT(*) > 1\nORDER BY cnt DESC;`,
      winner: 'B',
      flawOptions: ['Model A illegally puts aggregate COUNT(*) inside WHERE instead of HAVING', 'Model B is missing ORDER BY', 'Both queries return the exact same rows'],
      flawAns: 0,
      rubricRx: [
        { lbl: 'Cites WHERE vs HAVING', rx: /\b(where|having|aggregate|count)\b/i },
        { lbl: 'Explains grouping order', rx: /\b(group\s*by|before|after|syntax|invalid|error)\b/i },
        { lbl: 'Clear verdict', rx: /\b(model\s*b|b\s+wins|b\s+is\s+better|prefer\s+b)\b/i }
      ],
      explain: 'Model B wins: SQL forbids aggregate functions in WHERE. Model B filters status=\'active\' in WHERE, groups by plan, and filters COUNT(*) > 1 in HAVING.'
    },
    {
      id: 'ev4', skill: 'Off-by-One & Security (IDOR)',
      title: 'Eval 4 · Paginate Authenticated User Orders',
      plainTip: 'Trace 1-indexed pagination offsets and verify tenant/user data isolation.',
      prompt: 'User Prompt: "Return 1-indexed page `page` of size `limit` containing ONLY orders belonging to `user_id`."',
      modelA: `def get_page(orders, user_id, page=1, limit=10):\n    if page < 1 or limit < 1:\n        return []\n    mine = [o for o in orders if o.get("user_id") == user_id]\n    start = (page - 1) * limit\n    return mine[start:start + limit]`,
      modelB: `def get_page(orders, user_id, page=1, limit=10):\n    start = page * limit\n    return orders[start:start + limit]`,
      winner: 'A',
      flawOptions: ['Model A returns page 2 instead of page 1', 'Model B has an off-by-one pagination bug AND leaks other users\' orders (IDOR)', 'Model B is safer because it skips filtering'],
      flawAns: 1,
      rubricRx: [
        { lbl: 'Spots off-by-one or IDOR', rx: /\b(off-?by-?one|page\s*-\s*1|skips|idor|filter|user_id|owner|leak)\b/i },
        { lbl: 'Cites winning safety', rx: /\b(mine|bound|page\s*<\s*1|filter|own|slice)\b/i },
        { lbl: 'Clear verdict', rx: /\b(model\s*a|a\s+wins|a\s+is\s+better|prefer\s+a)\b/i }
      ],
      explain: 'Model A wins on both correctness and security: it filters orders to user_id, guards invalid page/limit bounds, and computes 1-indexed start = (page - 1) * limit.'
    },
    {
      id: 'ev5', skill: 'Money & Mutation Traps',
      title: 'Eval 5 · Remove Cancelled Items & Sum Currency Safely',
      plainTip: 'Check for caller-input mutation side effects and exact numeric unit/precision requirements.',
      prompt: 'User Prompt: "Filter out cancelled items from a list of dicts (price in integer cents) without mutating the input list, and return the exact total in cents."',
      modelA: `def active_total(items):\n    for item in items:\n        if item["status"] == "cancelled":\n            items.remove(item)\n    return sum(item["cents"] / 100.0 for item in items)`,
      modelB: `def active_total(items):\n    active = [i for i in (items or []) if i.get("status") != "cancelled"]\n    return sum(int(i.get("cents", 0)) for i in active)`,
      winner: 'B',
      flawOptions: ['Model B crashes if status is missing', 'Both models return identical integer cents', 'Model A mutates the input list during iteration (skipping elements) and converts integer cents into floats'],
      flawAns: 2,
      rubricRx: [
        { lbl: 'Cites mutation-during-iteration', rx: /\b(mutat|remove|iterat|skip|in-?place)\b/i },
        { lbl: 'Cites float / cents precision', rx: /\b(float|cents|int|precision|rounding|100\.0|unit)\b/i },
        { lbl: 'Clear verdict', rx: /\b(model\s*b|b\s+wins|b\s+is\s+better|prefer\s+b)\b/i }
      ],
      explain: 'Model B wins cleanly: it builds a new list without mutating the caller\'s input and sums exact integer cents without floating-point drift.'
    },
    {
      id: 'ev6', skill: 'HTTP Reliability',
      title: 'Eval 6 · Fetch Order Status With Timeout & Error Check',
      plainTip: 'Verify every reliability requirement stated in the prompt against both snippets.',
      prompt: 'User Prompt: "Write fetch_order_status(url) in Python using requests with a 5-second timeout and raise on HTTP 4xx/5xx errors."',
      modelA: `import requests\n\ndef fetch_order_status(url):\n    r = requests.get(url, timeout=5)\n    r.raise_for_status()\n    return r.json()`,
      modelB: `import requests\n\ndef fetch_order_status(url):\n    r = requests.get(url)\n    return r.json()`,
      winner: 'A',
      flawOptions: ['Model B omits timeout=5 (risking hung workers) and skips raise_for_status() on HTTP errors', 'Model A fails to return JSON', 'Model B is safer because it ignores HTTP 500 responses'],
      flawAns: 0,
      rubricRx: [
        { lbl: 'Cites missing timeout', rx: /\b(timeout|hang|indefinit|5)\b/i },
        { lbl: 'Cites HTTP error handling', rx: /\b(raise_for_status|4xx|5xx|status|error)\b/i },
        { lbl: 'Clear verdict', rx: /\b(model\s*a|a\s+wins|a\s+is\s+better|prefer\s+a)\b/i }
      ],
      explain: 'Model A satisfies both reliability requirements: timeout=5 prevents hung workers and raise_for_status() surfaces HTTP 4xx/5xx failures explicitly.'
    },
    {
      id: 'ev7', skill: 'SQL Window Functions & CTEs',
      title: 'Eval 7 · Latest Order Per User Safely in Postgres',
      plainTip: 'Check strict Postgres GROUP BY rules and deterministic latest-row selection.',
      prompt: 'User Prompt: "Return each user\'s single most recent order (order_id, user_id, status) in one Postgres query."',
      modelA: `SELECT order_id, user_id, status\nFROM orders\nGROUP BY user_id;`,
      modelB: `WITH ranked AS (\n  SELECT order_id, user_id, status,\n         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY order_id DESC) AS rn\n  FROM orders\n)\nSELECT order_id, user_id, status FROM ranked WHERE rn = 1;`,
      winner: 'B',
      flawOptions: ['Model B creates a permanent database table named ranked', 'Model A fails in Postgres because non-grouped columns (order_id, status) cannot appear with GROUP BY user_id', 'Model A guarantees the latest order_id per user'],
      flawAns: 1,
      rubricRx: [
        { lbl: 'Cites GROUP BY / Postgres error', rx: /\b(group\s*by|unaggregated|invalid|postgres|error|arbitrary)\b/i },
        { lbl: 'Cites CTE / ROW_NUMBER()', rx: /\b(cte|with|row_number|window|partition|rn\s*=\s*1)\b/i },
        { lbl: 'Clear verdict', rx: /\b(model\s*b|b\s+wins|b\s+is\s+better|prefer\s+b)\b/i }
      ],
      explain: 'Model B is standard, deterministic Postgres SQL using a CTE and ROW_NUMBER() window function; Model A fails strict SQL grouping rules.'
    }
  ];

  const PARSONS_TASKS = [
    {
      id: 'p1', skill: 'SQL', title: 'Workflow 1 · Safe Production SQL Hotfix',
      prompt: 'Click the steps in the exact safe order for unlocking a production customer:',
      steps: [
        'Ask support to confirm the customer\'s exact email & status',
        'Run read-only SELECT ... JOIN ... WHERE email = ... to confirm primary key id',
        'Dry-run with BEGIN; UPDATE ... WHERE id = 42; ROLLBACK; (or double-check WHERE)',
        'Execute scoped UPDATE users SET locked = false WHERE id = 42;',
        'Verify 1 row affected and record evidence in ticket handoff'
      ],
      order: [2, 0, 4, 1, 3]
    },
    {
      id: 'p2', skill: 'Incident', title: 'Workflow 2 · Triage a 3 AM Checkout Outage',
      prompt: 'Click the steps in the right layered troubleshooting order (no blind restarts!):',
      steps: [
        'Prioritize P1 customer-blocking 500s over P3 cosmetic 404s',
        'Verify network reachability bottom-up (DNS nslookup -> TCP port)',
        'Inspect Datadog error traces & status codes (401/422/500) + recent git log',
        'Apply minimal safe fix (or git revert <bad-sha> on shared main)',
        'Verify live POST /orders returns 200 OK before closing the incident'
      ],
      order: [3, 1, 0, 4, 2]
    },
    {
      id: 'p3', skill: 'AI PR', title: 'Workflow 3 · Safely Ship an AI-Generated Pull Request',
      prompt: 'Click the steps in the exact safe review & deploy order:',
      steps: [
        'Inspect the full diff line-by-line (check for conflict markers & subtle bugs)',
        'Audit AI-written tests for missing edge cases (add 2nd-call or cross-user checks)',
        'Run pytest locally and confirm all tests pass on the exact edited code',
        'Push tested revision -> Approve -> Merge into main',
        'Deploy only the exact merged & verified revision'
      ],
      order: [4, 2, 0, 3, 1]
    },
    {
      id: 'p4', skill: 'API', title: 'Workflow 4 · Debug a Failing Checkout POST Request',
      prompt: 'Click the steps in order to diagnose & fix a failing API request:',
      steps: [
        'Check Datadog log trace by request_id to read exact 401/422 validation errors',
        'Verify Authorization Bearer token header matches .env.example',
        'Fix nested JSON types (bare numbers vs quoted strings like ZIP codes)',
        'Re-send request in Postman and confirm 200 OK + live DB write'
      ],
      order: [2, 0, 3, 1]
    },
    {
      id: 'p5', skill: 'Secrets', title: 'Workflow 5 · Respond to a Pushed Secret Key',
      prompt: 'You accidentally pushed a real API key to GitHub. Click the steps in the right incident-response order:',
      steps: [
        'Revoke and rotate the exposed API key immediately in the provider dashboard',
        'Add .env to .gitignore so local secrets are never tracked again',
        'Remove the secret from code/repo and load it via environment variables',
        'Check audit logs for any unauthorized usage while the key was exposed'
      ],
      order: [2, 0, 3, 1]
    },
    {
      id: 'p6', skill: 'Support Eng', title: 'Workflow 6 · Customer Support Escalation & Update',
      prompt: 'A paying customer reports a duplicate charge on checkout. Order the professional Support Engineer workflow:',
      steps: [
        'Acknowledge the report promptly and confirm affected order/timestamp without guessing cause',
        'Reproduce the issue and capture exact request_id, HTTP status, and Datadog trace logs',
        'Escalate a minimal reproduction package (steps, logs, expected vs actual) to engineering',
        'Verify the deployed fix and refund status, then confirm resolution clearly with the customer'
      ],
      order: [2, 0, 3, 1]
    }
  ];

  // Procedural Endless On-Call Generator (real engines, zero training wheels!)
  let oncallSeed = SHIFT_SEED * 3;
  function generateOncallTicket(seq) {
    const kind = seq % 5;
    if (kind === 0) {
      const eps = ['/invoices', '/refunds', '/checkout', '/shipments'];
      const zips = ['02139', '07030', '01851', '06511'];
      const ids = [108, 219, 304, 512];
      const ep = eps[seq % eps.length], zip = zips[seq % zips.length], id = ids[seq % ids.length];
      return {
        cat: 'api', badge: 'API · JSON Schema',
        title: `Incident #OC-${200 + seq} · POST ${ep} returning 422`,
        prompt: `Datadog trace: account.id must be integer (${id}), address.zip must be 5-digit string preserving leading zero ("${zip}"), and account.email must be a non-empty string.`,
        starter: `{\n  "account": {\n    "id": "${id}"\n  },\n  "address": {\n    "zip": ${Number(zip)}\n  }\n}`,
        check: s => {
          try {
            const d = JSON.parse(s);
            if (!Number.isInteger(d?.account?.id) || d.account.id !== id) return { ok: false, msg: `✗ account.id must be integer ${id} (no quotes).` };
            if (typeof d?.account?.email !== 'string' || !d.account.email.trim()) return { ok: false, msg: '✗ Add non-empty string account.email inside "account".' };
            if (d?.address?.zip !== zip) return { ok: false, msg: `✗ address.zip must be string "${zip}" (quotes preserve leading 0).` };
            return { ok: true, msg: `✓ 200 OK on POST ${ep}! Schema contract verified.` };
          } catch (e) { return { ok: false, msg: '✗ Invalid JSON: ' + e.message }; }
        }
      };
    }
    if (kind === 1) {
      const variant = Math.floor(seq / 5) % 2;
      if (variant === 0) {
        return {
          cat: 'sql', badge: 'SQL · LEFT JOIN + IS NULL',
          title: `Incident #OC-${200 + seq} · Find Users Without a Subscription`,
          prompt: 'Use the real SQL engine on tables users (id, email, locked) & subscriptions (user_id, plan, status). Write a LEFT JOIN query returning ONLY the user(s) with NO subscription (hint: kai@example.com, id 104).',
          starter: 'SELECT u.id, u.email, s.plan\nFROM users u\n-- Add LEFT JOIN subscriptions s ON ... and filter where s.plan IS NULL',
          check: s => {
            const res = evalSQL(s);
            if (res.kind !== 'select') return { ok: false, msg: res.msg || '✗ Run a SELECT LEFT JOIN query.' };
            const hit = res.rows.length === 1 && (res.rows[0].id === 104 || res.rows[0].email === 'kai@example.com');
            return hit ? { ok: true, msg: '✓ Exact match! LEFT JOIN + IS NULL found kai@example.com (id=104) with 0 collateral rows.' } : { ok: false, msg: `✗ Query returned ${res.rows.length} row(s). Use LEFT JOIN subscriptions s ON s.user_id = u.id WHERE s.plan IS NULL;` };
          }
        };
      }
      return {
        cat: 'sql', badge: 'SQL · GROUP BY Aggregation',
        title: `Incident #OC-${200 + seq} · Count Active Subscriptions by Plan`,
        prompt: 'Finance needs a breakdown of subscriptions by plan. Query FROM subscriptions using GROUP BY plan and COUNT(*).',
        starter: 'SELECT plan, COUNT(*)\nFROM subscriptions\n-- Add GROUP BY plan',
        check: s => {
          const res = evalSQL(s);
          if (res.kind !== 'select') return { ok: false, msg: res.msg || '✗ Run a SELECT ... GROUP BY query.' };
          const hasPro = res.rows.some(r => r.plan === 'pro' && r.count === 2);
          const hasFree = res.rows.some(r => r.plan === 'free' && r.count === 1);
          return (hasPro && hasFree && res.rows.length === 2) ? { ok: true, msg: '✓ Verified! Grouped correctly: pro (2), free (1).' } : { ok: false, msg: '✗ Expected 2 grouped rows (pro: 2, free: 1). Use SELECT plan, COUNT(*) FROM subscriptions GROUP BY plan;' };
        }
      };
    }
    if (kind === 2) {
      const ports = [3000, 4000, 5000, 9000];
      const envs = ['REDIS_URL', 'JWT_SECRET', 'BILLING_TOKEN', 'CACHE_KEY'];
      const p = ports[seq % ports.length], env = envs[seq % envs.length];
      return {
        cat: 'docker', badge: 'Docker · Compose Runtime',
        title: `Incident #OC-${200 + seq} · Port ${p} Busy & Missing ${env}`,
        prompt: `Container listens internally on :${p}, but host port ${p} is occupied (remap host to ${p + 1}). Also add non-empty ${env} under environment: (mapping or list syntax).`,
        starter: `services:\n  worker:\n    image: local/orderflow-worker\n    ports:\n      - "${p}:${p}"\n    environment:\n      NODE_ENV: production`,
        check: s => {
          const res = evalCompose(s, { service: 'worker', port: p, freePort: p + 1, env });
          if (!res.ok) return { ok: false, msg: '✗ ' + res.reasons.join('; ') };
          return { ok: true, msg: `✓ Container healthy on host :${res.hp} -> container :${p} with ${env} set!` };
        }
      };
    }
    if (kind === 3) {
      return {
        cat: 'python', badge: 'Python · Behavioral Sandbox',
        title: `Incident #OC-${200 + seq} · Fix Shared-List Leak (Any Valid Python!)`,
        prompt: 'Fix add_item(item, items=[]) using ANY valid Python pattern (items=None + if items is None / items = items or [] / list(items)). Our behavioral runner executes 3 live calls.',
        starter: 'def add_item(item, items=[]):\n    items.append(item)\n    return items',
        check: s => {
          const run = runPythonAddItem(s);
          if (run.err) return { ok: false, msg: '✗ ' + run.err };
          const ok = JSON.stringify(run.r1) === '["sku-1"]' && JSON.stringify(run.r2) === '["sku-2"]' && JSON.stringify(run.r3) === '["existing","sku-3"]';
          return ok ? { ok: true, msg: '✓ All 3 live behavioral calls passed! Call 1=["sku-1"], Call 2=["sku-2"], Explicit=["existing","sku-3"].' } : { ok: false, msg: `✗ Behavioral check failed: Call 2 returned ${JSON.stringify(run.r2)} (expected ["sku-2"]).` };
        }
      };
    }
    const shas = ['a73f21', 'e41c09', 'b90d44', 'd18a7c'];
    const sha = shas[seq % shas.length];
    return {
      cat: 'incident', badge: 'On-Call · Safe Git Rollback',
      title: `Incident #OC-${200 + seq} · Production 500 After Commit ${sha}`,
      prompt: `Commit ${sha} was already pushed to shared main and broke checkout. Type the ONE safe Git command to undo ${sha} without rewriting shared history:`,
      starter: '',
      check: s => {
        const t = s.trim().replace(/\s+/g, ' ').toLowerCase();
        if (/git\s+reset\s+--hard/.test(t)) return { ok: false, msg: '✗ BLOCKED! git reset --hard rewrites shared main history. Use git revert!' };
        if (t === `git revert ${sha}`) return { ok: true, msg: `✓ Clean audit rollback! Created safe revert commit for ${sha}.` };
        return { ok: false, msg: `✗ Expected: git revert ${sha}` };
      }
    };
  }

  let drMode = 'oncall', drPos = 0, hoPos = 0, hoDrafts = HANDSON_DRILLS.map(d => d.starter), hoFb = {};
  let ocTicket = generateOncallTicket(oncallSeed), ocDraft = ocTicket.starter, ocFb = null, ocCredited = false;
  let bhPos = 0, bhPicked = {}, psPos = 0, psChosen = {}, psFb = {};
  let evPos = 0, evState = {};

  const POSTMORTEMS = [
    {
      id: 'pm1', title: 'Postmortem 1 · Payment Double-Charge Outage',
      trace: '14:02:11 POST /payments Idempotency-Key: pay-9042 -> 200 chg-pay904-1 ($149.00)\n14:02:13 Client timeout -> retry with same Idempotency-Key: pay-9042 -> 200 chg-pay904-2 ($149.00)\nCode: src/payments.py creates receipt before checking PROCESSED_KEYS.',
      prompt: 'Write a 4-part incident postmortem (Evidence, Root Cause, Scoped Fix, Prevention Test) in your own words (no multiple choice, 60+ chars):',
      checks: [
        { lbl: 'Cites evidence (retry / key / duplicate)', rx: /\b(retry|retries|timeout|idempotency|pay-9042|duplicate|twice|double)\b/i },
        { lbl: 'Cites root cause (missing cache check)', rx: /\b(before|never|missing|without|not\s+check|cache|processed_keys|lookup)\b/i },
        { lbl: 'Cites scoped fix (check & return cached)', rx: /\b(check|return\s+cached|store|cache|replay|first\s+receipt)\b/i },
        { lbl: 'Cites prevention (regression test)', rx: /\b(test|pytest|assert|replay|monitor|alert|idempotent)\b/i }
      ]
    },
    {
      id: 'pm2', title: 'Postmortem 2 · 412 ms Customer Orders Slowdown',
      trace: 'EXPLAIN ANALYZE SELECT order_id, status FROM orders WHERE user_id = 42;\nSeq Scan on orders (cost=0.00..4820.00) (actual time=412.84 ms)\n  Rows Removed by Filter: 119998',
      prompt: 'Explain the root cause, zero-downtime fix, and verification plan for a senior interviewer (60+ chars):',
      checks: [
        { lbl: 'Cites Seq Scan / full table scan', rx: /\b(seq\s*scan|sequential|full\s+table|120|119998|412)\b/i },
        { lbl: 'Cites missing B-tree index on user_id', rx: /\b(index|b-?tree|user_id|orders\s*\(\s*user_id\s*\))\b/i },
        { lbl: 'Cites safe rollout (CONCURRENTLY / migration)', rx: /\b(concurrently|migration|create\s+index|additive|zero-?downtime)\b/i },
        { lbl: 'Cites EXPLAIN ANALYZE Index Scan verify', rx: /\b(explain|index\s*scan|latency|0\.42|verify|re-?run)\b/i }
      ]
    },
    {
      id: 'pm3', title: 'Postmortem 3 · IDOR Data Exposure & Expired JWT Replay',
      trace: 'GET /orders/901 Authorization: Bearer maya-token (exp: 1700000000, now: 1700099999)\n-> 200 OK {"id": 901, "user_id": 87, "total": 149}',
      prompt: 'Write a concise security postmortem explaining BOTH flaws, the HTTP codes required, and how to prevent recurrence (60+ chars):',
      checks: [
        { lbl: 'Identifies expired JWT -> 401', rx: /\b(exp|expir|jwt|401|unauthorized)\b/i },
        { lbl: 'Identifies IDOR ownership -> 403', rx: /\b(idor|owner|user_id|403|forbidden|87)\b/i },
        { lbl: 'Cites server-side enforcement', rx: /\b(server|backend|check|enforce|reject|guard)\b/i },
        { lbl: 'Cites negative security tests', rx: /\b(test|pytest|negative|assert|ci|audit)\b/i }
      ]
    }
  ];
  let pmPos = 0, pmDrafts = {}, pmFb = {};

  // 10 High-ROI Workplace DSA Patterns (Graded by REAL Python unittest + Plain-English Big-O Defense!)
  const BIGO_VISUAL_KEY = [
    ['O(1) · Instant', 'dict/set lookup or index access (`x in seen`, `arr[0]`) — 10 items = 1 op, 10,000 items = 1 op'],
    ['O(log n) · Cut in Half', 'Binary search (`mid = (lo + hi) // 2`) — 10,000 items = only ~14 steps!'],
    ['O(n) · Single Pass', 'One loop touching each item once (`for x in items`) — 10,000 items = 10,000 ops'],
    ['O(n log n) · Sort / Heap', 'Calling `.sort()` or `heapq` over `n` items — 10,000 items = ~130,000 ops'],
    ['O(n²) · DANGER ZONE', 'Loop inside a loop (OR `x in list` inside a `for` loop!) — 10,000 items = 100,000,000 ops → timeout!']
  ];

  const DSA_PROBLEMS = [
    {
      id: 'dedupe_events', pattern: 'HashMap / Set · O(n)',
      title: '1. Deduplicate Webhook Event IDs (Preserve Order)',
      prompt: 'Webhooks arrive with duplicate event_ids. Return a new list keeping only the FIRST occurrence of each id, in original order. Must run in O(n) time (not O(n²) list scanning).',
      example: '# Parallel pattern: unique log tags in O(n)\ndef unique_tags(tags):\n    seen = set()\n    out = []\n    for t in tags:\n        if t not in seen:\n            seen.add(t)\n            out.append(t)\n    return out',
      keys: [
        ['seen = set()', 'O(1) average lookup (vs O(n) scanning a list!)'],
        ['out.append(x)', 'Preserves exact arrival order while skipping duplicates'],
        ['Big-O', 'Time O(n) · Space O(n)']
      ],
      starter: 'def dedupe_events(events):\n    # Return unique event IDs in original order in O(n) time\n    pass\n',
      offlineCheck: code => /def\s+dedupe_events/.test(code) && (/\bset\s*\(|\bdict\.fromkeys\b/.test(code)) && /return\b/.test(code),
      bigO: {
        q: 'Interviewer asks: "Why is using `seen = set()` O(n) time instead of O(n²), and what is the space complexity?"',
        opts: ['O(n) time, O(n) space — one loop × O(1) set lookup; set stores up to n unique IDs', 'O(1) time, O(1) space — sets always run in constant total time', 'O(n log n) time, O(1) space — set sorts the input in place'],
        ans: 0,
        explain: 'One `for` loop (n iterations) × `e not in seen` on a hash set (O(1) per lookup) = O(n) time. If you checked `e not in out` (a list), that hidden inner scan makes it O(n²)!'
      }
    },
    {
      id: 'max_burst_window', pattern: 'Sliding Window · O(n)',
      title: '2. Peak Request Burst Across Any k-Second Window',
      prompt: 'Given per-second request counts `nums` and window size `k`, return the maximum sum of any contiguous `k` seconds (return 0 if empty; sum(nums) if len <= k).',
      example: '# Parallel pattern: rolling window sum in O(n)\ndef max_window(vals, k):\n    if not vals: return 0\n    if len(vals) <= k: return sum(vals)\n    cur = best = sum(vals[:k])\n    for i in range(k, len(vals)):\n        cur += vals[i] - vals[i - k]\n        best = max(best, cur)\n    return best',
      keys: [
        ['sum(vals[:k])', 'Initialize the first k-element window once'],
        ['+ vals[i] - vals[i-k]', 'Slide window in O(1) instead of re-summing k elements'],
        ['Big-O', 'Time O(n) · Space O(1)']
      ],
      starter: 'def max_burst_window(nums, k):\n    # Return max sum of any contiguous k-length subarray\n    pass\n',
      offlineCheck: code => /def\s+max_burst_window/.test(code) && /\bfor\b/.test(code) && /return\b/.test(code) && !/\bpass\b/.test(code),
      bigO: {
        q: 'Interviewer asks: "Why does sliding the window beat slicing `sum(nums[i:i+k])` inside the loop?"',
        opts: ['O(n) time, O(1) space — each step does 1 add + 1 subtract instead of re-summing k items (O(n·k))', 'O(log n) time, O(n) space — it cuts the array in half each step', 'O(n²) time, O(1) space — both approaches have identical complexity'],
        ans: 0,
        explain: 'Re-calling `sum(nums[i:i+k])` every iteration does k work × n steps = O(n·k). Adding the entering number and subtracting the leaving number stays O(1) per step → O(n) total and O(1) extra memory.'
      }
    },
    {
      id: 'valid_brackets', pattern: 'Stack · O(n)',
      title: '3. Validate Nested JSON / Config Brackets',
      prompt: 'Return True iff every opening bracket `(`, `[`, `{` in string `s` is closed in exact LIFO order by `)`, `]`, `}` (ignore non-bracket characters).',
      example: '# Parallel pattern: LIFO bracket stack\ndef balanced(text):\n    pairs = {")": "(", "]": "[", "}": "{"}\n    st = []\n    for ch in text:\n        if ch in "([{": st.append(ch)\n        elif ch in pairs:\n            if not st or st.pop() != pairs[ch]: return False\n    return not st',
      keys: [
        ['st.append(ch)', 'Push opening brackets onto the LIFO stack'],
        ['st.pop() != pairs[ch]', 'Mismatch or empty stack means invalid nesting'],
        ['return not st', 'Catches unclosed opening brackets like "(((" · O(n)']
      ],
      starter: 'def valid_brackets(s):\n    # Return True if brackets ()[]{} are properly nested\n    pass\n',
      offlineCheck: code => /def\s+valid_brackets/.test(code) && /\.pop\s*\(/.test(code) && /return\b/.test(code),
      bigO: {
        q: 'Interviewer asks: "What is the Time & Space complexity of validating brackets with a stack?"',
        opts: ['O(n) time, O(n) space — each character is pushed/popped at most once; worst-case all opening brackets', 'O(n²) time, O(1) space — pop() scans the whole stack', 'O(n log n) time, O(log n) space — stack balances like a binary tree'],
        ans: 0,
        explain: '`append()` and `pop()` at the end of a Python list are both O(1). One pass over n chars = O(n) time; worst case (e.g. "((((") holds all n chars on the stack = O(n) space.'
      }
    },
    {
      id: 'find_first_bad_commit', pattern: 'Binary Search · O(log n)',
      title: '4. Git Bisect — Find First Failing Commit',
      prompt: 'Commits 1..n start good then turn bad at some commit v. Given `is_bad(v) -> bool`, return the FIRST bad commit number in O(log n) calls (<= 25 calls for n=100,000).',
      example: '# Parallel pattern: binary search first True\ndef first_true(n, check):\n    lo, hi = 1, n\n    while lo < hi:\n        mid = (lo + hi) // 2\n        if check(mid): hi = mid\n        else: lo = mid + 1\n    return lo',
      keys: [
        ['mid = (lo + hi) // 2', 'Cuts search space in half every step'],
        ['hi = mid / lo = mid + 1', 'Preserves mid when True so we find the FIRST bad commit'],
        ['Big-O', 'Time O(log n) (~17 calls for 100k) · Space O(1)']
      ],
      starter: 'def find_first_bad_commit(n, is_bad):\n    # Return smallest commit in 1..n where is_bad(v) is True\n    pass\n',
      offlineCheck: code => /def\s+find_first_bad_commit/.test(code) && /\/\/\s*2/.test(code) && /while\b/.test(code),
      bigO: {
        q: 'Interviewer asks: "If you have 1,000,000 commits, roughly how many `is_bad()` calls does binary search need?"',
        opts: ['About 20 calls — O(log₂ n) time, O(1) space (cutting 1M in half ~20 times reaches 1)', 'About 500,000 calls — O(n/2) time', 'About 1,000 calls — O(√n) time'],
        ans: 0,
        explain: '2¹⁰ ≈ 1,000 and 2²⁰ ≈ 1,000,000! Anytime a loop cuts the remaining range in half (`// 2`), it is O(log n) — massively faster than scanning commits one by one.'
      }
    },
    {
      id: 'merge_windows', pattern: 'Sort + Intervals · O(n log n)',
      title: '5. Merge Overlapping Maintenance Windows',
      prompt: 'Given unsorted `[start, end]` maintenance intervals, return a sorted list with all overlapping or touching intervals (`next_start <= prev_end`) merged.',
      example: '# Parallel pattern: merge busy blocks\ndef merge_blocks(blocks):\n    if not blocks: return []\n    blocks.sort(key=lambda x: x[0])\n    out = [blocks[0][:]]\n    for s, e in blocks[1:]:\n        if s <= out[-1][1]: out[-1][1] = max(out[-1][1], e)\n        else: out.append([s, e])\n    return out',
      keys: [
        ['sort(key=lambda x: x[0])', 'Sorting by start time puts all overlapping intervals adjacent'],
        ['s <= out[-1][1]', 'Overlap/touch condition — extend end with max(...)'],
        ['Big-O', 'Time O(n log n) · Space O(n)']
      ],
      starter: 'def merge_windows(intervals):\n    # Merge overlapping [start, end] maintenance windows\n    pass\n',
      offlineCheck: code => /def\s+merge_windows/.test(code) && /\.sort|sorted\s*\(/.test(code) && /max\s*\(/.test(code),
      bigO: {
        q: 'Interviewer asks: "Why is Merge Intervals O(n log n) even though the merge loop is only O(n)?"',
        opts: ['Because sorting takes O(n log n), which dominates the O(n) merge pass (we drop smaller terms)', 'Because `max()` takes O(log n) per element', 'Because storing `out` makes time O(n²)'],
        ans: 0,
        explain: 'In Big-O, the slowest step wins: O(n log n) sort + O(n) single pass = O(n log n) total time, and O(n) space for the merged output list.'
      }
    },
    {
      id: 'impacted_services', pattern: 'BFS Graph · O(V + E)',
      title: '6. Blast Radius — Find Downstream Impacted Services',
      prompt: 'Given adjacency dict `graph` (`service -> [dependents]`) and failing `start` service, return a list of all reachable services (including `start`) without infinite loops on cycles.',
      example: '# Parallel pattern: BFS with visited set\nfrom collections import deque\ndef reachable(adj, root):\n    seen = {root}\n    q = deque([root])\n    while q:\n        cur = q.popleft()\n        for nxt in adj.get(cur, []):\n            if nxt not in seen:\n                seen.add(nxt); q.append(nxt)\n    return list(seen)',
      keys: [
        ['seen = {start}', 'Prevents infinite loops when service graphs have cycles'],
        ['deque / queue', 'Explores downstream dependencies level by level'],
        ['Big-O', 'Time O(V + E) · Space O(V)']
      ],
      starter: 'def impacted_services(graph, start):\n    # Return list of all services reachable from start (handle cycles!)\n    pass\n',
      offlineCheck: code => /def\s+impacted_services/.test(code) && /\b(set|visited|seen)\b/.test(code) && /\b(while|def\s+dfs)\b/.test(code),
      bigO: {
        q: 'Interviewer asks: "What do V and E mean in BFS O(V + E), and what happens if you forget `seen`?"',
        opts: ['V = vertices (services), E = edges (links); forgetting `seen` causes an infinite loop on cyclic dependencies', 'V = values, E = errors; forgetting `seen` only slows it down to O(n log n)', 'V = variables, E = elements; `seen` is optional in Python dicts'],
        ans: 0,
        explain: 'Each service (Vertex) is enqueued at most once and each dependency arrow (Edge) is inspected once → O(V + E) time and O(V) space for `seen` + `queue`.'
      }
    },
    {
      id: 'two_sum_sorted', pattern: 'Two Pointers · O(n) / O(1)',
      title: '7. Match Refund Total Across Sorted Transactions',
      prompt: 'Given a SORTED list of transaction amounts `nums` and a `target` refund sum, return `[left_idx, right_idx]` of the two items adding up to `target` (or `[]` if none). Must run in O(n) time & O(1) extra space.',
      example: '# Parallel pattern: inward two pointers on sorted array\ndef pair_sum(arr, goal):\n    l, r = 0, len(arr) - 1\n    while l < r:\n        s = arr[l] + arr[r]\n        if s == goal: return [l, r]\n        if s < goal: l += 1\n        else: r -= 1\n    return []',
      keys: [
        ['l, r = 0, len-1', 'Start pointers at smallest and largest ends'],
        ['s < target -> l += 1', 'Sum too small? Move left up. Too big? Move right down.'],
        ['Big-O', 'Time O(n) · Space O(1) — zero hash map needed when sorted!']
      ],
      starter: 'def two_sum_sorted(nums, target):\n    # Return [i, j] indices whose values sum to target in O(n) time, O(1) space\n    pass\n',
      offlineCheck: code => /def\s+two_sum_sorted/.test(code) && /while\b/.test(code) && /return\b/.test(code),
      bigO: {
        q: 'Interviewer asks: "Why can Two Pointers achieve O(1) extra space here whereas unsorted Two-Sum needs O(n) space?"',
        opts: ['Sorted order lets two integer pointers (`l`, `r`) shrink the range without storing a hash map', 'Python lists compress themselves when sorted', 'Two pointers runs in O(log n) space'],
        ans: 0,
        explain: 'Because the array is sorted, moving `l += 1` always increases the sum and `r -= 1` always decreases it — each pointer crosses the array at most once: O(n) time, O(1) extra space!'
      }
    },
    {
      id: 'tree_total_size', pattern: 'Tree DFS Recursion · O(n)',
      title: '8. Sum Total Storage Across Nested Folder Tree',
      prompt: 'Given a folder tree node `{"size": int, "children": [node, ...]}` (or `None`), recursively return the total size of the folder and all nested subfolders.',
      example: '# Parallel pattern: recursive DFS over org/tree nodes\ndef total_cost(node):\n    if not node: return 0\n    total = node["cost"]\n    for child in node.get("sub", []):\n        total += total_cost(child)\n    return total',
      keys: [
        ['if not node: return 0', 'Base case stops recursion safely on None/empty'],
        ['for c in children', 'Visits every child subtree exactly once'],
        ['Big-O', 'Time O(n) nodes · Space O(h) call stack (tree height)']
      ],
      starter: 'def tree_total_size(node):\n    # Return sum of node["size"] + all nested children (0 if node is None)\n    pass\n',
      offlineCheck: code => /def\s+tree_total_size/.test(code) && /tree_total_size\s*\(/.test(code.slice(code.indexOf(':') + 1)) && /return\b/.test(code),
      bigO: {
        q: 'Interviewer asks: "What is the Space complexity of recursive Tree DFS, and why isn\'t it O(1)?"',
        opts: ['O(h) space (tree height) because each nested recursive call uses a frame on the Python call stack', 'O(1) space because we don\'t allocate any lists or dicts', 'O(n²) space because every node copies its children'],
        ans: 0,
        explain: 'Even with no extra lists, recursion uses the call stack up to the deepest branch (`h` = tree height: O(log n) for a balanced tree, O(n) for a skewed chain). Time is O(n) since every node is visited once.'
      }
    },
    {
      id: 'top_k_slowest', pattern: 'Heap / Top-K · O(n log k)',
      title: '9. Top-K Slowest API Endpoints From Latency Logs',
      prompt: 'Given `logs` as a list of `(endpoint, latency_ms)` tuples and integer `k`, return a list of the `k` slowest endpoint names ordered slowest-first (return `[]` if `k <= 0` or empty).',
      example: '# Parallel pattern: heapq.nlargest for Top-K\nimport heapq\ndef top_k_errors(items, k):\n    if k <= 0: return []\n    top = heapq.nlargest(k, items, key=lambda x: x[1])\n    return [name for name, _ in top]',
      keys: [
        ['import heapq', 'Python built-in binary heap for streaming Top-K'],
        ['heapq.nlargest(k, ...)', 'Tracks only the top k items instead of sorting all n'],
        ['Big-O', 'Time O(n log k) · Space O(k)']
      ],
      starter: 'import heapq\n\ndef top_k_slowest(logs, k):\n    # Return the k slowest endpoint strings, slowest first\n    pass\n',
      offlineCheck: code => /def\s+top_k_slowest/.test(code) && /\b(heapq|sorted|\.sort)\b/.test(code) && /return\b/.test(code),
      bigO: {
        q: 'Interviewer asks: "Why is a size-k Heap (`O(n log k)`) better than sorting (`O(n log n)`) when finding the top 5 slowest routes out of 1,000,000 logs?"',
        opts: ['Because keeping only k=5 items in a heap uses O(k) memory and log(5)≈2 ops per log instead of sorting 1M items', 'Because heaps are always O(1) time', 'Because Python cannot sort lists of tuples'],
        ans: 0,
        explain: 'When k is tiny compared to n (e.g., Top 5 of 1,000,000), a min-heap of size k runs in O(n log k) time and O(k) space — you don\'t even need to hold all 1M logs in memory at once!'
      }
    },
    {
      id: 'max_job_throughput', pattern: '1D Dynamic Programming · O(n)',
      title: '10. Max Non-Adjacent Background Job Throughput',
      prompt: 'Given per-slot job values `jobs`, you cannot run two adjacent slots back-to-back (cooldown). Return the maximum total job value possible (`0` if empty).',
      example: '# Parallel pattern: 1D rolling DP (take vs skip)\ndef max_non_adj(vals):\n    prev2, prev1 = 0, 0\n    for v in vals:\n        best = max(prev1, prev2 + v)\n        prev2, prev1 = prev1, best\n    return prev1',
      keys: [
        ['max(prev1, prev2 + v)', 'At each slot: either SKIP it (prev1) or TAKE it (prev2 + v)'],
        ['prev2, prev1 = ...', 'Only need the last 2 answers — no full DP array needed!'],
        ['Big-O', 'Time O(n) · Space O(1) (vs O(2ⁿ) naive recursion!)']
      ],
      starter: 'def max_job_throughput(jobs):\n    # Return max sum choosing no two adjacent slots\n    pass\n',
      offlineCheck: code => /def\s+max_job_throughput/.test(code) && /\bmax\s*\(/.test(code) && /\bfor\b/.test(code),
      bigO: {
        q: 'Interviewer asks: "Why does rolling 1D DP crush naive recursive take/skip here?"',
        opts: ['Naive recursion re-solves overlapping subproblems in O(2ⁿ) exponential time; rolling DP keeps 2 variables in O(n) time, O(1) space', 'Rolling DP runs in O(log n) time', 'Both are O(n), DP is just shorter'],
        ans: 0,
        explain: 'That\'s the whole secret of Dynamic Programming: remember previous sub-answers instead of recomputing them! Keeping just `prev2` and `prev1` drops exponential O(2ⁿ) down to a single O(n) pass with O(1) space.'
      }
    }
  ];
  const PM_CURVEBALLS = {
    pm1: {
      q: '⚡ SURPRISE INTERVIEWER CURVEBALL: "Nice fix with `PROCESSED_KEYS = {}` — now what breaks when we scale to 4 API containers behind a load balancer, and how do you fix it?"',
      rx: /\b(redis|postgres|database|db|shared|distributed|unique|constraint|lock|memory|in-?memory|container|pod|instance)\b/i,
      rx2: /\b(redis|postgres|database|db|unique|shared|atomic|store)\b/i,
      model: 'An in-memory Python dict only lives inside one container! Behind a load balancer, retry #2 can hit a different container and double-charge again. Fix: store Idempotency-Key in a shared store (Postgres UNIQUE constraint or Redis SET NX) with atomic locking.'
    },
    pm2: {
      q: '⚡ SURPRISE INTERVIEWER CURVEBALL: "If indexes make reads 1,000× faster, why not index every column — and how do you add an index on a busy live table without blocking writes?"',
      rx: /\b(write|insert|update|delete|overhead|disk|storage|slow|maintain)\b/i,
      rx2: /\b(concurrently|lock|downtime|online|block)\b/i,
      model: 'Every index must be updated on every INSERT/UPDATE/DELETE (slowing writes and using disk/RAM). In Postgres, run `CREATE INDEX CONCURRENTLY` so production writes aren\'t locked during the build.'
    },
    pm3: {
      q: '⚡ SURPRISE INTERVIEWER CURVEBALL: "A user\'s laptop is stolen before their JWT expires. Why can\'t stateless JWT alone revoke access immediately, and how do production teams handle it?"',
      rx: /\b(stateless|self-?contained|signature|valid|expir|server|doesn'?t\s+check)\b/i,
      rx2: /\b(short|ttl|redis|denylist|blacklist|revok|refresh|session|jti)\b/i,
      model: 'Stateless JWTs remain cryptographically valid until `exp`. Production teams pair short-lived access tokens (5–15 min) with revocable refresh tokens and/or a Redis `jti` denylist for immediate logout/compromise revocation.'
    }
  };
  let pmCurveDrafts = {}, pmCurveFb = {};
  let dsaPos = 0, dsaDrafts = {}, dsaFb = {}, dsaShowPat = true, dsaShowBigOKey = false, dsaBigOAns = {};
  let dsaColdMode = false, dsaOrder = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], dsaSpotPick = {};
  const DSA_PATTERN_NAMES = ['HashMap / Set', 'Sliding Window', 'Stack', 'Binary Search', 'Sort + Intervals', 'BFS Graph', 'Two Pointers', 'Tree DFS Recursion', 'Heap / Top-K', '1D Dynamic Programming'];

  // Browser-native Spoken Walkthrough Voice-to-Text (Web Speech API — 0 external API keys)
  let activeRecog = null, speakTimerId = null, speakSecs = 60, speakTargetId = '';
  function stopVoiceDictation() {
    if (activeRecog) { try { activeRecog.stop(); } catch (_) {} activeRecog = null; }
    if (speakTimerId) { clearInterval(speakTimerId); speakTimerId = null; }
    speakTargetId = '';
  }
  function toggleVoiceDictation(taId, onText, statusElId) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      showToast('Voice dictation needs Chrome/Edge SpeechRecognition — type your walkthrough below.');
      return;
    }
    if (activeRecog && speakTargetId === taId) {
      stopVoiceDictation();
      const sEl = $(statusElId); if (sEl) sEl.textContent = 'Mic off';
      return;
    }
    stopVoiceDictation();
    const ta = $(taId); if (!ta) return;
    const baseText = ta.value ? ta.value.trimEnd() + ' ' : '';
    const rec = new SR();
    rec.lang = 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    speakTargetId = taId;
    speakSecs = 60;
    const sEl = $(statusElId);
    if (sEl) sEl.textContent = '🎙️ Listening (60s)... speak out loud';
    speakTimerId = setInterval(() => {
      speakSecs = Math.max(0, speakSecs - 1);
      const st = $(statusElId);
      if (st) st.textContent = speakSecs > 0 ? `🎙️ Listening (${speakSecs}s)...` : '⏱ 60s complete — review transcript';
      if (speakSecs === 0) stopVoiceDictation();
    }, 1000);
    rec.onresult = ev => {
      let spoken = '';
      for (let i = 0; i < ev.results.length; i++) spoken += ev.results[i][0].transcript;
      const combined = (baseText + spoken).trimStart();
      const el = $(taId);
      if (el) { el.value = combined; onText(combined); }
    };
    rec.onerror = ev => {
      stopVoiceDictation();
      const st = $(statusElId); if (st) st.textContent = `Mic stopped (${ev.error || 'unavailable'})`;
    };
    rec.onend = () => {
      if (activeRecog === rec) stopVoiceDictation();
    };
    try {
      activeRecog = rec;
      rec.start();
    } catch (_) {
      stopVoiceDictation();
      showToast('Could not start microphone — check browser mic permissions or type below.');
    }
  }

  // Daily 5-Min Adaptive ADHD Warmup state (targets weakest Support/Solutions + Backend/SDET skills)
  let wuAnswers = {}, wuFb = {}, wuSession = null;
  function getAdaptiveWarmupItems(forceRefresh) {
    if (wuSession && !forceRefresh) return wuSession;
    // Score every RECALL_CARD by weakness: missed first-try defense > used hints > closed oldest > priority tracks (SQL/API/Git/Auth/Index)
    const priorityMap = { 5: 3, 4: 3, 8: 3, 13: 3, 16: 3, 6: 2, 9: 2, 0: 1, 1: 1, 3: 1 };
    const scored = RECALL_CARDS.map(card => {
      const missedFt = Object.values(S.defenseFirstTry[card.m] || {}).some(v => v === false) ? 10 : 0;
      const usedHints = (S.hintsShown[card.m] || 0) > 0 ? 4 : 0;
      const notRecalled = !S.recallDone[card.m] ? 2 : 0;
      return { card, score: missedFt + usedHints + notRecalled + (priorityMap[card.m] || 0), reason: missedFt ? 'Missed first-try defense' : usedHints ? 'Needed hints earlier' : 'High-frequency interview pattern' };
    });
    scored.sort((a, b) => b.score - a.score);
    wuSession = scored.slice(0, 3);
    return wuSession;
  }

  // Timed 15-Minute Pausable Mock Technical Screen (Tailored to 30-min sittings + Support/Solutions + Backend/SDET tracks)
  let mockState = {
    started: false, paused: false, finished: false, secsLeft: 900, timerId: null,
    pyCode: 'def verify_jwt_claims(claims, now):\n    if not claims or not claims.get("sub"):\n        return 401, {"error": "invalid token"}\n    return 200, claims\n',
    sqlCode: 'CREATE INDEX idx_orders_user_id ON ...',
    pmText: '', evPick: '', evNote: '',
    scores: { py: null, sql: null, pm: null, ev: null }
  };
  function stopMockTimer() { if (mockState.timerId) { clearInterval(mockState.timerId); mockState.timerId = null; } }
  function startMockTimer() {
    stopMockTimer();
    mockState.timerId = setInterval(() => {
      if (!mockState.started || mockState.paused || mockState.finished) return;
      if (!$('drillsModal')?.classList.contains('open')) return;
      mockState.secsLeft = Math.max(0, mockState.secsLeft - 1);
      const tEl = $('mockTimerDisp');
      if (tEl) {
        const mm = String(Math.floor(mockState.secsLeft / 60)).padStart(2, '0'), ss = String(mockState.secsLeft % 60).padStart(2, '0');
        tEl.textContent = `${mm}:${ss}`;
        tEl.className = 'mock-timer' + (mockState.secsLeft <= 120 ? ' warn' : '');
      }
      if (mockState.secsLeft === 0) { mockState.finished = true; stopMockTimer(); renderDrills(); }
    }, 1000);
  }

  function getDsaStats() {
    const vals = Object.values(S.dsaSolved || {});
    let executed = 0, mastered = 0, offline = 0;
    for (const v of vals) {
      if (v === 'mastered') { mastered++; executed++; }
      else if (v === 'live' || v === true) { executed++; }
      else if (v === 'offline') { offline++; }
    }
    return { executed, mastered, offline };
  }

  function renderDrills() {
    const dsaStats = getDsaStats();
    const tabs = `<div class="subtabs" style="margin-bottom:10px;flex-wrap:wrap"><button type="button" class="subtab ${drMode === 'warmup' ? 'active' : ''}" data-dm="warmup">⚡ 5m Warmup</button><button type="button" class="subtab ${drMode === 'mock' ? 'active' : ''}" data-dm="mock">⏱ 15m Mock Screen</button><button type="button" class="subtab ${drMode === 'dsa' ? 'active' : ''}" data-dm="dsa">🧠 DSA (${dsaStats.executed}/${DSA_PROBLEMS.length})</button><button type="button" class="subtab ${drMode === 'oncall' ? 'active' : ''}" data-dm="oncall">On-Call (${S.oncallSolved})</button><button type="button" class="subtab ${drMode === 'aieval' ? 'active' : ''}" data-dm="aieval">⚖️ AI Eval (${Object.keys(S.aiEvalSolved).length}/${AI_EVALS.length})</button><button type="button" class="subtab ${drMode === 'postmortem' ? 'active' : ''}" data-dm="postmortem">📝 Postmortem (${Object.keys(S.postmortemSolved).length}/${POSTMORTEMS.length})</button><button type="button" class="subtab ${drMode === 'bughunt' ? 'active' : ''}" data-dm="bughunt">🎯 Bug Hunt</button><button type="button" class="subtab ${drMode === 'parsons' ? 'active' : ''}" data-dm="parsons">🧩 Order</button><button type="button" class="subtab ${drMode === 'mc' ? 'active' : ''}" data-dm="mc">Decisions</button><button type="button" class="subtab ${drMode === 'ho' ? 'active' : ''}" data-dm="ho">Fixes</button></div>`;

    if (drMode === 'dsa') {
      dsaPos = ((dsaPos % DSA_PROBLEMS.length) + DSA_PROBLEMS.length) % DSA_PROBLEMS.length;
      const cold = dsaColdMode || S.blindMode;
      const realIdx = cold ? dsaOrder[dsaPos] : dsaPos;
      const p = DSA_PROBLEMS[realIdx];
      if (dsaDrafts[p.id] === undefined) dsaDrafts[p.id] = p.starter;
      const fb = dsaFb[p.id];
      const liveReady = !!(LIVE.active && LIVE.enabled);
      const patOpen = !cold && dsaShowPat;
      const boPick = dsaBigOAns[p.id];
      const boOk = boPick === p.bigO.ans;
      const expectedPat = DSA_PATTERN_NAMES[realIdx];
      const spotPicked = dsaSpotPick[p.id];
      const spotOk = spotPicked === expectedPat;
      const dsaStatus = S.dsaSolved[p.id];
      const dsaBadgeHtml = dsaStatus === 'mastered'
        ? '<span class="badge good">⚡ Executed Mastery (Independent)</span>'
        : (dsaStatus === 'live' || dsaStatus === true)
          ? '<span class="badge info">✓ Live Python Passed (Guided — pass in Cold Mode for Mastery)</span>'
          : dsaStatus === 'offline'
            ? '<span class="badge warn">○ Structure Practice (Offline · Not Executed)</span>'
            : '';
      const coldPickerHtml = cold
        ? `<div class="chat-msg" style="margin-bottom:8px;border-color:${spotOk ? '#166534' : '#f59e0b'}"><div class="small" style="color:#fde68a;font-weight:700;margin-bottom:5px">🎲 STEP 0 · SPOT THE PATTERN COLD (BEFORE CODING!)</div><div class="row" style="gap:5px">${DSA_PATTERN_NAMES.map(nm => `<button type="button" class="btn sm ${spotPicked === nm ? (nm === expectedPat ? 'good' : 'bad') : ''}" data-dsaspot="${esc(nm)}">${esc(nm)}</button>`).join('')}</div>${spotPicked ? `<div class="fb ${spotOk ? 'fb-good' : 'fb-bad'}" style="margin:6px 0 0">${spotOk ? `✓ Spot-on! This is a ${esc(expectedPat)} problem (${esc(p.pattern)}). Now code it from scratch!` : `✗ Re-read the constraints carefully (sorted? contiguous window? nested pairs? cycles? top-K?) — try another pattern!`}</div>` : ''}</div>`
        : '';
      $('drBody').innerHTML = `${tabs}<div class="row" style="justify-content:space-between;margin-bottom:6px"><div class="row"><span class="badge ${cold ? 'warn' : 'purple'}">${cold ? (spotOk ? `✓ ${esc(p.pattern)}` : '🔒 Pattern Hidden (Cold Mode)') : esc(p.pattern)}</span><span class="badge ${liveReady ? 'good' : 'info'}">${liveReady ? '⚡ Real Python unittest' : 'Offline Structure Check (Live PC executes real Python)'}</span>${dsaBadgeHtml}${boOk ? '<span class="badge good">✓ Big-O Defended</span>' : ''}</div><div class="row"><span class="small muted">Mastery: ${dsaStats.mastered}/${DSA_PROBLEMS.length}</span><button type="button" class="btn sm ${dsaColdMode ? 'blind-on' : ''}" id="dsaColdBtn" title="Hide pattern names & shuffle all 10 problems like a real coding screen">${dsaColdMode ? '🎲 Cold Mode: ON' : '🎲 Cold Interview Mode'}</button><button type="button" class="btn sm" id="dsaPrev">←</button><span class="small muted">${dsaPos + 1}/${DSA_PROBLEMS.length}</span><button type="button" class="btn sm" id="dsaNext">→</button></div></div>`
        + `<b style="display:block;margin-bottom:4px">${cold ? `Interview Problem #${dsaPos + 1}: ${esc(p.title.replace(/^\d+\.\s*/, ''))}` : esc(p.title)}</b><p class="small" style="margin:0 0 8px;color:#cbd5e1">${esc(p.prompt)}</p>`
        + coldPickerHtml
        + `<div class="viz-strip" style="border:1px solid #244066;border-radius:7px;margin-bottom:8px"><div class="viz-head"><span>${cold ? 'Interview Reference (Blueprint Locked in Cold Mode)' : `Pattern Blueprint · ${esc(p.pattern)}`}</span>${cold ? '' : `<button type="button" class="btn sm ${patOpen ? 'primary' : ''}" id="dsaPatBtn">${patOpen ? '📖 Worked Pattern ▴' : '📖 Worked Pattern ▾'}</button>`}<button type="button" class="btn sm ${dsaShowBigOKey ? 'primary' : ''}" id="dsaBigOKeyBtn">${dsaShowBigOKey ? '📊 Big-O Visual Cheat Sheet ▴' : '📊 Big-O Visual Cheat Sheet ▾'}</button></div>`
        + (dsaShowBigOKey ? `<div class="pattern-keys" style="max-height:175px;margin-bottom:${patOpen ? '8px' : '0'}">${BIGO_VISUAL_KEY.map(([k, v]) => `<div class="pattern-key-row"><code>${esc(k)}</code> ${esc(v)}</div>`).join('')}</div>` : '')
        + (patOpen ? `<div class="pattern-grid"><div><div class="small muted" style="margin-bottom:3px">Parallel pattern (mirror structure below ↓):</div><pre class="pattern-code">${highlight(p.example)}</pre></div><div><div class="small muted" style="margin-bottom:3px">Key lines &amp; Big-O:</div><div class="pattern-keys">${p.keys.map(([k, v]) => `<div class="pattern-key-row"><code>${esc(k)}</code> ${esc(v)}</div>`).join('')}</div></div></div>` : '')
        + `</div>`
        + `<div id="dsaEdSlot"></div>`
        + `<div class="row" style="margin-top:8px"><button type="button" class="btn primary sm" id="dsaRunBtn">▶ Run Python Tests</button><button type="button" class="btn sm" id="dsaRstBtn">Reset Starter</button></div>`
        + `<div class="fb ${fb ? (fb.ok ? 'fb-good' : 'fb-bad') : ''}" style="white-space:pre-wrap;font-family:${fb && fb.mono ? 'var(--mono)' : 'inherit'}">${fb ? esc(fb.msg) : ''}</div>`
        + `<div class="chat-msg" style="margin-top:8px;border-color:${boOk ? '#166534' : '#334866'}"><div class="small" style="color:#7dd3fc;font-weight:700;margin-bottom:5px">📊 BIG-O INTERVIEW DEFENSE (PLAIN ENGLISH — SPOT IT BY CODE SHAPE)</div><div style="font-size:12.5px;margin-bottom:6px">${esc(p.bigO.q)}</div><div class="def-opts">${[[0, 1, 2], [1, 2, 0], [2, 0, 1], [1, 0, 2], [2, 1, 0], [0, 2, 1]][(realIdx * 5 + 1) % 6].map(oi => `<button type="button" class="btn sm" data-dsabo="${oi}" aria-pressed="${boPick === oi}">${esc(p.bigO.opts[oi])}</button>`).join('')}</div>${boPick !== undefined ? `<div class="fb ${boOk ? 'fb-good' : 'fb-bad'}" style="margin:6px 0 0">${boOk ? '✓ Nailed it! ' : '✗ Look at the loop/data-structure shape: '}${esc(p.bigO.explain)}</div>` : ''}</div>`;
      $('dsaEdSlot').append(makeEditor('dsaCode', dsaDrafts[p.id], v => { dsaDrafts[p.id] = v; }, 140));
      $('dsaColdBtn').onclick = () => {
        dsaColdMode = !dsaColdMode;
        if (dsaColdMode) {
          dsaOrder = DSA_PROBLEMS.map((_, idx) => idx).sort(() => Math.random() - 0.5);
          dsaPos = 0;
          dsaSpotPick = {};
          showToast('🎲 Cold Interview Mode ON — patterns hidden & problems shuffled!');
        }
        renderDrills();
      };
      $('drBody').querySelectorAll('[data-dsaspot]').forEach(b => {
        b.onclick = () => {
          dsaSpotPick[p.id] = b.dataset.dsaspot;
          playChime(b.dataset.dsaspot === expectedPat ? 'good' : 'bad');
          renderDrills();
        };
      });
      $('dsaPrev').onclick = () => { dsaPos--; renderDrills(); };
      $('dsaNext').onclick = () => { dsaPos++; renderDrills(); };
      const patBtn = $('dsaPatBtn'); if (patBtn) patBtn.onclick = () => { dsaShowPat = !dsaShowPat; renderDrills(); };
      $('dsaBigOKeyBtn').onclick = () => { dsaShowBigOKey = !dsaShowBigOKey; renderDrills(); };
      $('dsaRstBtn').onclick = () => { dsaDrafts[p.id] = p.starter; delete dsaFb[p.id]; renderDrills(); };
      $('drBody').querySelectorAll('[data-dsabo]').forEach(b => {
        b.onclick = () => {
          const i = Number(b.dataset.dsabo);
          dsaBigOAns[p.id] = i;
          playChime(i === p.bigO.ans ? 'good' : 'bad');
          renderDrills();
        };
      });
      $('dsaRunBtn').onclick = async () => {
        const code = dsaDrafts[p.id] || '';
        if (liveReady) {
          dsaFb[p.id] = { ok: false, msg: 'Running real Python unittest suite...', mono: true };
          renderDrills();
          const r = await runLivePython('dsa', { 'src/solution.py': code }, { problemId: p.id });
          if (r) {
            dsaFb[p.id] = { ok: r.ok, mono: true, msg: (r.ok ? '✓ REAL PYTHON UNITTEST PASSED (edge cases + Big-O speed verified!)\n' : '✗ REAL PYTHON UNITTEST FAILED:\n') + (r.out || '') };
            playChime(r.ok ? 'good' : 'bad');
            if (r.ok) {
              // Upgrade offline -> live (Guided) or mastered (Independent Cold/Blind transfer)
              const prev = S.dsaSolved[p.id];
              const nextStatus = cold ? 'mastered' : (prev === 'mastered' ? 'mastered' : 'live');
              S.dsaSolved[p.id] = nextStatus;
              saveStorage();
              const st = getDsaStats();
              showToast(nextStatus === 'mastered'
                ? `⚡ Independent DSA Mastery earned (${st.mastered}/${DSA_PROBLEMS.length})!`
                : `✓ Real Python passed (${st.executed}/${DSA_PROBLEMS.length}) — pass in Cold Mode for independent Mastery!`);
            } else if (S.dsaSolved[p.id]) {
              // Failed live execution must immediately clear any misleading prior success/offline badge
              delete S.dsaSolved[p.id];
              saveStorage();
            }
            renderDrills();
            return;
          }
        }
        const strippedCode = code.replace(/#[^\n]*/g, '').replace(/"""[\s\S]*?"""|'''[\s\S]*?'''/g, '');
        const ok = !/^\s*return\s+None\b/m.test(strippedCode) && p.offlineCheck(strippedCode);
        dsaFb[p.id] = { ok, mono: false, msg: ok ? '○ Offline structural practice matched (NOT executed — launch OrderFlow Live PC to run real Python tests & earn Executed Mastery).' : '✗ Incomplete or missing core pattern (comments are stripped) — check the Worked Pattern above.' };
        playChime(ok ? 'good' : 'bad');
        if (ok) {
          if (!S.dsaSolved[p.id]) { S.dsaSolved[p.id] = 'offline'; saveStorage(); }
        } else if (S.dsaSolved[p.id] === 'offline') {
          delete S.dsaSolved[p.id];
          saveStorage();
        }
        renderDrills();
      };
      $('drBody').querySelectorAll('[data-dm]').forEach(b => { b.onclick = () => { drMode = b.dataset.dm; renderDrills(); }; });
      return;
    }

    if (drMode === 'warmup') {
      const items = getAdaptiveWarmupItems(false);
      const cleared = items.filter(it => wuFb[it.card.m]?.ok).length;
      $('drBody').innerHTML = `${tabs}<div class="row" style="justify-content:space-between;margin-bottom:8px"><div><b>⚡ Daily 5-Minute Adaptive Warmup</b><div class="small muted">Auto-targeted at your weakest &amp; highest-frequency Support / Backend interview patterns.</div></div><div class="row"><span class="badge ${cleared === 3 ? 'good' : 'info'}">${cleared}/3 Cleared · Streak: ${S.recallStreak}</span><button type="button" class="btn sm" id="wuRefreshBtn">New Set ↻</button></div></div>`
        + items.map((it, idx) => {
          const fb = wuFb[it.card.m];
          return `<div class="chat-msg" style="margin-bottom:8px"><div class="row" style="justify-content:space-between;margin-bottom:4px"><span class="badge info">${idx + 1}/3 · ${esc(it.card.tag)}</span><span class="small muted">${esc(it.reason)}</span></div><div style="font-size:13px;font-weight:600;margin-bottom:6px">${esc(it.card.q)}</div><div class="row"><input class="pm-url" data-wuin="${it.card.m}" style="font-size:12.5px;padding:5px 8px" autocomplete="off" spellcheck="false" value="${esc(wuAnswers[it.card.m] || '')}" placeholder="Type exact command/answer from memory..."><button type="button" class="btn primary sm" data-wuchk="${it.card.m}">Check</button></div>${fb ? `<div class="fb ${fb.ok ? 'fb-good' : 'fb-bad'}" style="margin:6px 0 0">${esc(fb.msg)}</div>` : ''}</div>`;
        }).join('');
      const wurb = $('wuRefreshBtn'); if (wurb) wurb.onclick = () => { wuFb = {}; getAdaptiveWarmupItems(true); renderDrills(); };
      $('drBody').querySelectorAll('[data-wuin]').forEach(inp => {
        inp.oninput = () => { wuAnswers[inp.dataset.wuin] = inp.value; };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('drBody').querySelector(`[data-wuchk="${inp.dataset.wuin}"]`)?.click(); } });
      });
      $('drBody').querySelectorAll('[data-wuchk]').forEach(btn => {
        btn.onclick = () => {
          const m = Number(btn.dataset.wuchk);
          const item = items.find(x => x.card.m === m); if (!item) return;
          const ok = item.card.check(wuAnswers[m] || '');
          if (ok) {
            if (!wuFb[m]?.ok) { S.recallStreak++; S.recallDone[m] = true; saveStorage(); }
            wuFb[m] = { ok: true, msg: `✓ Sharp! (${item.card.ans})` };
            playChime('good');
          } else {
            wuFb[m] = { ok: false, msg: `✗ Pattern: ${item.card.ans} — type it once to lock it in.` };
            playChime('bad');
          }
          renderDrills();
        };
      });
      $('drBody').querySelectorAll('[data-dm]').forEach(b => { b.onclick = () => { drMode = b.dataset.dm; renderDrills(); }; });
      return;
    }

    if (drMode === 'mock') {
      const mm = String(Math.floor(mockState.secsLeft / 60)).padStart(2, '0'), ss = String(mockState.secsLeft % 60).padStart(2, '0');
      const ms = mockState;
      const sc = ms.scores;
      const passedCnt = [sc.py, sc.sql, sc.pm, sc.ev].filter(x => x === true).length;
      const verdict = passedCnt === 4 ? 'STRONG HIRE (4/4)' : passedCnt === 3 ? 'HIRE / SOLID (3/4)' : passedCnt === 2 ? 'BORDERLINE (2/4)' : 'NEEDS PRACTICE (<2/4)';
      $('drBody').innerHTML = `${tabs}<div class="row" style="justify-content:space-between;margin-bottom:8px"><div><b>⏱ Timed 15-Minute Technical Screen (Zero Hints)</b><div class="small muted">Track A (Support/Solutions) + Track B (Backend/SDET) · ${LIVE.active && LIVE.enabled ? '⚡ Graded by Real Python & SQLite3' : 'Browser Sandbox Grader'}</div></div><div class="row"><span id="mockTimerDisp" class="mock-timer ${ms.secsLeft <= 120 ? 'warn' : ''}">${mm}:${ss}</span>${!ms.started ? '<button type="button" class="btn primary sm" id="mockStartBtn">Start 15:00 Screen</button>' : (!ms.finished ? `<button type="button" class="btn sm" id="mockPauseBtn">${ms.paused ? '▶ Resume' : '⏸ Pause'}</button>` : '')}<button type="button" class="btn sm ghost" id="mockResetBtn">Reset</button></div></div>`
        + (!ms.started
          ? `<div class="analogy-card">4 compact real-work stages in 15 minutes (pausable anytime):<br><b>1.</b> Fix JWT expiry bug in Python (<code>exp &lt;= now -&gt; 401</code>) · <b>2.</b> Write a B-Tree index for <code>orders(user_id)</code> · <b>3.</b> Write a 4-part Support/Incident Postmortem · <b>4.</b> Blind Model A vs B Code Eval.</div>`
          : `<div class="chat-msg" style="margin-bottom:8px"><div class="row" style="justify-content:space-between;margin-bottom:4px"><b>1. Backend Python · Enforce JWT Expiry (401)</b>${sc.py !== null ? `<span class="badge ${sc.py ? 'good' : 'bad'}">${sc.py ? '✓ PASS' : '✗ FAIL'}</span>` : ''}</div><textarea id="mkPy" class="handoff mono" style="min-height:82px"></textarea></div>`
            + `<div class="chat-msg" style="margin-bottom:8px"><div class="row" style="justify-content:space-between;margin-bottom:4px"><b>2. SQL Performance · Index orders(user_id)</b>${sc.sql !== null ? `<span class="badge ${sc.sql ? 'good' : 'bad'}">${sc.sql ? '✓ PASS' : '✗ FAIL'}</span>` : ''}</div><input id="mkSql" class="pm-url" style="font-size:12.5px;padding:6px 8px" value="${esc(ms.sqlCode)}"></div>`
            + `<div class="chat-msg" style="margin-bottom:8px"><div class="row" style="justify-content:space-between;margin-bottom:4px"><b>3. Support/Solutions · Root-Cause Postmortem (POST /payments double-charge on retry)</b><div class="row"><button type="button" class="btn sm" id="mkPmVoiceBtn">🎙️ Speak (60s)</button><span class="small muted" id="mkPmVoiceSt"></span>${sc.pm !== null ? `<span class="badge ${sc.pm ? 'good' : 'bad'}">${sc.pm ? '✓ PASS' : '✗ FAIL'}</span>` : ''}</div></div><textarea id="mkPm" class="handoff" style="min-height:68px" placeholder="Type or click 🎙️ Speak (60s) to explain out loud: evidence (retry/key), root cause (missing cache check), fix (return cached), and test..."></textarea></div>`
            + `<div class="chat-msg" style="margin-bottom:8px"><div class="row" style="justify-content:space-between;margin-bottom:4px"><b>4. Blind Code Eval · Which SQL query works in Postgres?</b>${sc.ev !== null ? `<span class="badge ${sc.ev ? 'good' : 'bad'}">${sc.ev ? '✓ PASS' : '✗ FAIL'}</span>` : ''}</div><div class="eval-grid" style="margin:4px 0"><div class="eval-pane"><div class="eval-pane-hdr"><span>Model A</span></div><pre>SELECT plan, COUNT(*) FROM subs\nWHERE COUNT(*) &gt; 1 GROUP BY plan;</pre></div><div class="eval-pane"><div class="eval-pane-hdr"><span>Model B</span></div><pre>SELECT plan, COUNT(*) FROM subs\nGROUP BY plan HAVING COUNT(*) &gt; 1;</pre></div></div><div class="row" style="margin:5px 0"><button type="button" class="btn sm" data-mkev="A" aria-pressed="${ms.evPick === 'A'}">Model A</button><button type="button" class="btn sm" data-mkev="B" aria-pressed="${ms.evPick === 'B'}">Model B</button><input id="mkEvNote" class="pm-url" style="font-size:12px;padding:4px 8px" value="${esc(ms.evNote)}" placeholder="Why does your pick win? (mention WHERE vs HAVING + because...)"></div></div>`
            + `<div class="row" style="justify-content:space-between"><button type="button" class="btn primary" id="mockSubmitBtn">Grade Complete Screen →</button>${ms.finished ? `<span class="badge ${passedCnt >= 3 ? 'good' : passedCnt === 2 ? 'warn' : 'bad'}" style="font-size:13px">${verdict} · Time left ${mm}:${ss}</span>` : ''}</div>`);

      const sb = $('mockStartBtn'); if (sb) sb.onclick = () => { ms.started = true; ms.paused = false; ms.finished = false; startMockTimer(); renderDrills(); };
      const pb = $('mockPauseBtn'); if (pb) pb.onclick = () => { ms.paused = !ms.paused; renderDrills(); };
      const rb = $('mockResetBtn'); if (rb) rb.onclick = () => { stopMockTimer(); ms.started = false; ms.paused = false; ms.finished = false; ms.secsLeft = 900; ms.scores = { py: null, sql: null, pm: null, ev: null }; renderDrills(); };
      const mkPy = $('mkPy'); if (mkPy) { mkPy.value = ms.pyCode; mkPy.oninput = () => { ms.pyCode = mkPy.value; }; }
      const mkSql = $('mkSql'); if (mkSql) mkSql.oninput = () => { ms.sqlCode = mkSql.value; };
      const mkPm = $('mkPm'); if (mkPm) { mkPm.value = ms.pmText; mkPm.oninput = () => { ms.pmText = mkPm.value; }; }
      const mkPmV = $('mkPmVoiceBtn'); if (mkPmV) mkPmV.onclick = () => toggleVoiceDictation('mkPm', v => { ms.pmText = v; }, 'mkPmVoiceSt');
      const mkEvN = $('mkEvNote'); if (mkEvN) mkEvN.oninput = () => { ms.evNote = mkEvN.value; };
      $('drBody').querySelectorAll('[data-mkev]').forEach(b => { b.onclick = () => { ms.evPick = b.dataset.mkev; renderDrills(); }; });
      const sub = $('mockSubmitBtn');
      if (sub) sub.onclick = async () => {
        // 1. Python JWT expiry check (Live Python primary when active!)
        let pyOk = evalMultiFileFeature(ms.pyCode, 'def list_orders_page(r, c=0, l=2):\n    return [x for x in r if x["id"] > c][:l]', 'verify_jwt_claims({}, 1)\nassert 401\nlist_orders_page([], 0, 2)\nassert 1').authOk;
        if (LIVE.active && LIVE.enabled) {
          const lr = await runLivePython('multifile', { 'src/auth.py': ms.pyCode, 'src/orders_repo.py': 'def list_orders_page(rows, cursor=0, limit=2):\n    return [r for r in rows if r["id"] > cursor][:limit]\n' });
          if (lr) pyOk = lr.ok;
        }
        // 2. SQL CREATE INDEX check
        const sqlOk = evalIndexAndExplain(ms.sqlCode, false).ok && evalIndexAndExplain(ms.sqlCode, false).kind === 'index';
        // 3. Postmortem causal check
        const pmTxt = (ms.pmText || '').trim();
        const pmHits = POSTMORTEMS[0].checks.filter(c => c.rx.test(pmTxt)).length;
        const pmOk = pmTxt.length >= 60 && pmHits >= 3 && /\b(because|since|causes?|prevents?|instead|without|so\s+that)\b/i.test(pmTxt);
        // 4. Blind Eval check
        const evOk = ms.evPick === 'B' && /\b(having|aggregate|group\s*by)\b/i.test(ms.evNote) && /\b(where|because|cannot|invalid|before|after)\b/i.test(ms.evNote) && ms.evNote.trim().length >= 25;
        ms.scores = { py: pyOk, sql: sqlOk, pm: pmOk, ev: evOk };
        ms.finished = true; stopMockTimer();
        playChime([pyOk, sqlOk, pmOk, evOk].filter(Boolean).length >= 3 ? 'good' : 'bad');
        renderDrills();
      };
      $('drBody').querySelectorAll('[data-dm]').forEach(b => { b.onclick = () => { drMode = b.dataset.dm; renderDrills(); }; });
      return;
    }

    if (drMode === 'postmortem') {
      pmPos = ((pmPos % POSTMORTEMS.length) + POSTMORTEMS.length) % POSTMORTEMS.length;
      const pm = POSTMORTEMS[pmPos];
      const txt = pmDrafts[pm.id] || '';
      const fb = pmFb[pm.id];
      const hits = pm.checks.map(c => ({ lbl: c.lbl, met: c.rx.test(txt) }));
      const cb = PM_CURVEBALLS[pm.id], cbFb = pmCurveFb[pm.id];
      const curveHtml = (fb?.ok || S.postmortemSolved[pm.id]) && cb
        ? `<div class="chat-msg" style="margin-top:10px;border-color:#f59e0b"><div class="row" style="justify-content:space-between;margin-bottom:5px"><span class="small" style="color:#fde68a;font-weight:700">${esc(cb.q)}</span><div class="row"><button type="button" class="btn sm" id="pmCurveVoiceBtn">🎙️ Speak Follow-Up</button><span class="small muted" id="pmCurveVoiceSt"></span></div></div><textarea id="pmCurveTa" class="handoff" style="min-height:66px" placeholder="Answer the interviewer's follow-up curveball out loud or typed (35+ chars)..."></textarea><div class="row" style="margin-top:6px"><button type="button" class="btn primary sm" id="pmCurveChkBtn">Check Follow-Up</button></div>${cbFb ? `<div class="fb ${cbFb.ok ? 'fb-good' : 'fb-bad'}" style="margin:6px 0 0">${esc(cbFb.msg)}</div>` : ''}</div>`
        : '';
      $('drBody').innerHTML = `${tabs}<div class="row" style="justify-content:space-between;margin-bottom:6px"><span class="badge info">Active-Recall Interview Drill · ${pmPos + 1}/${POSTMORTEMS.length}</span><div class="row"><button type="button" class="btn sm" id="pmPrev">←</button><button type="button" class="btn sm" id="pmNext">→</button></div></div><b>${esc(pm.title)}</b><pre class="term-out" style="height:auto;margin:6px 0 8px;border:1px solid #2b384e;border-radius:6px">${esc(pm.trace)}</pre><div class="row" style="justify-content:space-between;margin-bottom:6px"><p class="small muted" style="margin:0">${esc(pm.prompt)}</p><div class="row"><button type="button" class="btn sm" id="pmVoiceBtn">🎙️ Speak Your Answer (60s)</button><span class="small muted" id="pmVoiceSt"></span></div></div><textarea id="pmTa" class="handoff" style="min-height:92px" placeholder="Type or click 🎙️ Speak Your Answer to explain out loud: Evidence, Root cause, Fix, Prevention/test..."></textarea><div class="rubric" id="pmRub" style="margin:6px 0">${hits.map(h => `<span class="${h.met ? 'met' : ''}">${h.met ? '✓' : '○'} ${esc(h.lbl)}</span>`).join('')}</div><div class="row"><button type="button" class="btn primary sm" id="pmGradeBtn">Grade Postmortem</button></div><div class="fb ${fb ? (fb.ok ? 'fb-good' : 'fb-bad') : ''}">${fb ? esc(fb.msg) : ''}</div>${curveHtml}`;
      const ta = $('pmTa'); ta.value = txt;
      const syncPmRub = val => {
        pmDrafts[pm.id] = val;
        const rubEl = $('pmRub');
        if (rubEl) rubEl.innerHTML = pm.checks.map(c => { const m = c.rx.test(val); return `<span class="${m ? 'met' : ''}">${m ? '✓' : '○'} ${esc(c.lbl)}</span>`; }).join('');
      };
      ta.oninput = () => syncPmRub(ta.value);
      const pmv = $('pmVoiceBtn'); if (pmv) pmv.onclick = () => toggleVoiceDictation('pmTa', syncPmRub, 'pmVoiceSt');
      const cta = $('pmCurveTa');
      if (cta) {
        cta.value = pmCurveDrafts[pm.id] || '';
        cta.oninput = () => { pmCurveDrafts[pm.id] = cta.value; };
        const cv = $('pmCurveVoiceBtn'); if (cv) cv.onclick = () => toggleVoiceDictation('pmCurveTa', v => { pmCurveDrafts[pm.id] = v; }, 'pmCurveVoiceSt');
        $('pmCurveChkBtn').onclick = () => {
          const v = (pmCurveDrafts[pm.id] || '').trim();
          const badNeg = /\b(never\s+use\s+(?:a\s+)?(?:shared|redis|postgres|concurrently|short|denylist|refresh)|always\s+(?:double[- ]?charge|lock|skip\s+index)|don'?t\s+(?:use\s+concurrently|revoke|invalidate))\b/i.test(v);
          const ok = !badNeg && v.length >= 35 && cb.rx.test(v) && cb.rx2.test(v);
          pmCurveFb[pm.id] = { ok, msg: badNeg ? '✗ Your answer recommends an unsafe anti-pattern! Explain the production-safe fix.' : ok ? `✓ Strong senior-level follow-up! Model answer: ${cb.model}` : `✗ Address both the scaling/production pitfall AND the fix (35+ chars). Hint: ${cb.model}` };
          playChime(ok ? 'good' : 'bad');
          renderDrills();
        };
      }
      $('pmPrev').onclick = () => { pmPos--; renderDrills(); };
      $('pmNext').onclick = () => { pmPos++; renderDrills(); };
      $('pmGradeBtn').onclick = () => {
        const val = (pmDrafts[pm.id] || '').trim();
        const metCnt = pm.checks.filter(c => c.rx.test(val)).length;
        const hasCausal = /\b(because|since|causes?|prevents?|instead|therefore|so\s+that|which|ensures?|without)\b/i.test(val);
        const badNeg = /\b(never\s+(?:test|add\s+tests?|check\s+cache|index|validate|enforce)|always\s+double[- ]?charge|skip\s+(?:tests?|auth|checks?))\b/i.test(val);
        if (badNeg) {
          pmFb[pm.id] = { ok: false, msg: '✗ Your postmortem recommends skipping tests/checks or repeating the bug — explain the real fix and prevention!' };
          playChime('bad');
        } else if (val.length < 60 || metCnt < 3 || !hasCausal) {
          pmFb[pm.id] = { ok: false, msg: `✗ Needs 60+ chars, causal reasoning (e.g. "because/prevents/instead"), and at least 3/4 rubric elements (currently ${metCnt}/4).` };
          playChime('bad');
        } else {
          pmFb[pm.id] = { ok: true, msg: `✓ Strong interview postmortem (${metCnt}/4 elements + clear causal reasoning)!` };
          playChime('good');
          if (!S.postmortemSolved[pm.id]) { S.postmortemSolved[pm.id] = true; saveStorage(); showToast(`✓ Postmortem passed (${Object.keys(S.postmortemSolved).length}/${POSTMORTEMS.length})!`); }
        }
        renderDrills();
      };
      $('drBody').querySelectorAll('[data-dm]').forEach(b => { b.onclick = () => { drMode = b.dataset.dm; renderDrills(); }; });
      return;
    }

    if (drMode === 'aieval') {
      evPos = ((evPos % AI_EVALS.length) + AI_EVALS.length) % AI_EVALS.length;
      const ev = AI_EVALS[evPos];
      if (!evState[ev.id]) evState[ev.id] = { win: '', flaw: -1, note: '', unlocked: false, fb: null };
      const st = evState[ev.id];
      const rubHits = ev.rubricRx.map(r => ({ lbl: r.lbl, met: r.rx.test(st.note) }));
      const step2Html = st.unlocked
        ? `<div class="chat-msg" style="margin-top:8px;border-color:#3b82f6"><div class="small" style="color:#93c5fd;font-weight:700;margin-bottom:5px">STEP 2 · CONFIRM PRIMARY TECHNICAL FLAW &amp; RUBRIC</div><div class="def-opts">${ev.flawOptions.map((o, i) => `<button type="button" class="btn sm" data-evf="${i}" aria-pressed="${st.flaw === i}">${esc(o)}</button>`).join('')}</div><div class="rubric" id="evRub" style="margin-top:7px">${rubHits.map(r => `<span class="${r.met ? 'met' : ''}">${r.met ? '✓' : '○'} ${esc(r.lbl)}</span>`).join('')}</div><div class="row" style="margin-top:7px"><button type="button" class="btn primary sm" id="evFinalSubmit">Confirm Final Grade</button></div></div>`
        : `<div class="row" style="margin-top:7px"><button type="button" class="btn primary sm" id="evLockBtn">Lock Blind Verdict &amp; Check Rationale →</button><span class="small muted">Rubric &amp; root-cause choices stay hidden until you lock your verdict.</span></div>`;
      $('drBody').innerHTML = `${tabs}<div class="row" style="justify-content:space-between;margin-bottom:6px"><span class="badge purple">Blind Review Sim · ${esc(ev.skill)} · ${evPos + 1}/${AI_EVALS.length}</span><div class="row"><button type="button" class="btn sm" id="evPrev">←</button><button type="button" class="btn sm" id="evNext">→</button></div></div><b>${esc(ev.title)}</b><div class="plain-tip">${esc(ev.plainTip)}</div><p style="margin:4px 0 6px;font-size:12.5px;color:#e2e8f0"><b>${esc(ev.prompt)}</b></p><div class="eval-grid"><div class="eval-pane"><div class="eval-pane-hdr"><span>Model A</span><span class="small muted">Candidate 1</span></div><pre>${esc(ev.modelA)}</pre></div><div class="eval-pane"><div class="eval-pane-hdr"><span>Model B</span><span class="small muted">Candidate 2</span></div><pre>${esc(ev.modelB)}</pre></div></div><div class="row" style="margin:6px 0"><span class="small muted">Step 1 · Blind Verdict:</span><button type="button" class="btn sm" data-evw="A" aria-pressed="${st.win === 'A'}">Model A wins</button><button type="button" class="btn sm" data-evw="B" aria-pressed="${st.win === 'B'}">Model B wins</button><button type="button" class="btn sm" data-evw="BOTH" aria-pressed="${st.win === 'BOTH'}">Both fail</button></div><div class="small muted" style="margin:4px 0">Evidence-based justification (35+ chars citing verdict, specific defect, and why the winner is better):</div><textarea id="evNote" class="handoff" placeholder="State which model wins, cite the specific defect or constraint violation, and explain why the winning code avoids it..."></textarea>${step2Html}<div class="fb ${st.fb ? (st.fb.ok ? 'fb-good' : 'fb-bad') : ''}">${st.fb ? esc(st.fb.msg) : ''}</div>`;
      const ta = $('evNote'); ta.value = st.note;
      ta.oninput = () => {
        st.note = ta.value;
        const rubEl = $('evRub');
        if (rubEl) rubEl.innerHTML = ev.rubricRx.map(r => { const m = r.rx.test(st.note); return `<span class="${m ? 'met' : ''}">${m ? '✓' : '○'} ${esc(r.lbl)}</span>`; }).join('');
      };
      $('evPrev').onclick = () => { evPos--; renderDrills(); };
      $('evNext').onclick = () => { evPos++; renderDrills(); };
      $('drBody').querySelectorAll('[data-evw]').forEach(b => { b.onclick = () => { st.win = b.dataset.evw; st.unlocked = false; st.fb = null; renderDrills(); }; });
      $('drBody').querySelectorAll('[data-evf]').forEach(b => { b.onclick = () => { st.flaw = Number(b.dataset.evf); renderDrills(); }; });
      const checkStep1 = () => {
        const note = (st.note || '').trim();
        const loser = ev.winner === 'A' ? 'b' : 'a';
        const contradicts = new RegExp(`\\b(model\\s*${loser}\\s+(?:wins|is\\s+(?:much\\s+)?better)|prefer\\s+(?:model\\s*)?${loser}|${loser}\\s+wins)\\b`, 'i').test(note);
        const techHits = ev.rubricRx.slice(0, 2).filter(r => r.rx.test(note)).length;
        const verdictHit = ev.rubricRx[2].rx.test(note);
        const hasCausal = /\b(because|since|while|whereas|instead|avoids?|prevents?|fails?|crashes?|violates?|handles?|returns?)\b/i.test(note);
        const wordCnt = note.split(/\s+/).filter(Boolean).length;
        if (st.win !== ev.winner) return { ok: false, msg: '✗ Re-check both models carefully against the prompt constraints, edge cases, and complexity.' };
        if (contradicts) return { ok: false, msg: `✗ Your written justification contradicts your selected verdict (Model ${ev.winner}). State clearly why Model ${ev.winner} wins.` };
        if (note.length < 45 || wordCnt < 8 || !verdictHit || techHits < 1 || !hasCausal) return { ok: false, msg: '✗ Write a real causal rationale (45+ chars, 8+ words) explaining WHY the winner beats the loser (not just isolated keywords).' };
        return { ok: true };
      };
      const lockBtn = $('evLockBtn');
      if (lockBtn) lockBtn.onclick = () => {
        const r1 = checkStep1();
        if (!r1.ok) { st.fb = r1; playChime('bad'); }
        else { st.unlocked = true; st.fb = { ok: true, msg: '✓ Step 1 passed! Now confirm the primary technical flaw below to finalize your grade.' }; playChime('good'); }
        renderDrills();
      };
      const finBtn = $('evFinalSubmit');
      if (finBtn) finBtn.onclick = () => {
        const r1 = checkStep1();
        if (!r1.ok) { st.fb = r1; playChime('bad'); }
        else if (st.flaw !== ev.flawAns) { st.fb = { ok: false, msg: '✗ Right verdict, but select the exact root technical flaw.' }; playChime('bad'); }
        else {
          st.fb = { ok: true, msg: '✓ Rubric Grade Passed! ' + ev.explain };
          playChime('good');
          if (!S.aiEvalSolved[ev.id]) { S.aiEvalSolved[ev.id] = true; saveStorage(); showToast(`✓ AI Eval passed (${Object.keys(S.aiEvalSolved).length}/${AI_EVALS.length})!`); }
        }
        renderDrills();
      };
      $('drBody').querySelectorAll('[data-dm]').forEach(b => { b.onclick = () => { drMode = b.dataset.dm; renderDrills(); }; });
      return;
    }

    if (drMode === 'oncall') {
      $('drBody').innerHTML = `${tabs}<div class="row" style="justify-content:space-between;margin-bottom:6px"><span class="badge info">${esc(ocTicket.badge)}</span><div class="row"><span class="small muted">Cleared: <b>${S.oncallSolved}</b></span><button type="button" class="btn sm" id="ocNewBtn">New Incident ↻</button></div></div><b style="display:block;margin-bottom:5px">${esc(ocTicket.title)}</b><p style="margin:0 0 8px;font-size:13px;color:#cbd5e1">${esc(ocTicket.prompt)}</p><div id="ocSlot"></div><div class="row" style="margin-top:8px"><button type="button" class="btn primary sm" id="ocChkBtn">Verify Incident Fix</button><button type="button" class="btn sm" id="ocRstBtn">Reset Draft</button></div><div class="fb ${ocFb ? (ocFb.ok ? 'fb-good' : 'fb-bad') : ''}">${ocFb ? esc(ocFb.msg) : ''}</div>`;
      $('ocSlot').append(makeEditor('ocCode', ocDraft, v => { ocDraft = v; }, 125));
      $('ocNewBtn').onclick = () => { oncallSeed++; ocTicket = generateOncallTicket(oncallSeed); ocDraft = ocTicket.starter; ocFb = null; ocCredited = false; renderDrills(); };
      $('ocRstBtn').onclick = () => { ocDraft = ocTicket.starter; ocFb = null; renderDrills(); };
      $('ocChkBtn').onclick = () => {
        ocFb = ocTicket.check(ocDraft);
        playChime(ocFb.ok ? 'good' : 'bad');
        if (ocFb.ok && !ocCredited) {
          ocCredited = true;
          S.oncallSolved++;
          S.oncallSkills[ocTicket.cat] = (S.oncallSkills[ocTicket.cat] || 0) + 1;
          saveStorage();
          showToast(`✓ On-Call cleared (${S.oncallSolved} total)!`);
        }
        renderDrills();
      };
    } else if (drMode === 'bughunt') {
      bhPos = ((bhPos % BUG_HUNTS.length) + BUG_HUNTS.length) % BUG_HUNTS.length;
      const b = BUG_HUNTS[bhPos], picked = bhPicked[b.id];
      const ok = picked === b.bugIdx;
      $('drBody').innerHTML = `${tabs}<div class="row" style="justify-content:space-between;margin-bottom:6px"><span class="badge">${esc(b.skill)} · ${bhPos + 1}/${BUG_HUNTS.length}</span><div class="row"><button type="button" class="btn sm" id="bhPrev">←</button><button type="button" class="btn sm" id="bhNext">→</button></div></div><b>${esc(b.title)}</b><p style="margin:4px 0 8px;font-size:13px;color:#cbd5e1">${esc(b.prompt)}</p><div class="bh-code">${b.lines.map((ln, i) => `<button type="button" class="bh-line ${picked === i ? (i === b.bugIdx ? 'ok' : 'bad') : ''}" data-bhl="${i}"><span class="bh-ln">${i + 1}</span><span>${esc(ln)}</span></button>`).join('')}</div>${picked !== undefined ? `<div class="fb ${ok ? 'fb-good' : 'fb-bad'}">${ok ? '✓ Spotted! ' + esc(b.explain) : `✗ Line ${picked + 1} is safe — inspect the other lines carefully.`}</div>` : '<div class="small muted">Click directly on the buggy line above (no multiple-choice hints!).</div>'}`;
      $('bhPrev').onclick = () => { bhPos--; renderDrills(); };
      $('bhNext').onclick = () => { bhPos++; renderDrills(); };
      $('drBody').querySelectorAll('[data-bhl]').forEach(btn => {
        btn.onclick = () => {
          const idx = Number(btn.dataset.bhl);
          bhPicked[b.id] = idx;
          const hit = idx === b.bugIdx;
          playChime(hit ? 'good' : 'bad');
          if (hit && !S.bugHuntSolved[b.id]) { S.bugHuntSolved[b.id] = true; saveStorage(); }
          renderDrills();
        };
      });
    } else if (drMode === 'parsons') {
      psPos = ((psPos % PARSONS_TASKS.length) + PARSONS_TASKS.length) % PARSONS_TASKS.length;
      const p = PARSONS_TASKS[psPos];
      if (!psChosen[p.id]) psChosen[p.id] = [];
      const chosen = psChosen[p.id];
      const avail = p.order.filter(idx => !chosen.includes(idx));
      const fb = psFb[p.id];
      $('drBody').innerHTML = `${tabs}<div class="row" style="justify-content:space-between;margin-bottom:6px"><span class="badge">${esc(p.skill)} · ${psPos + 1}/${PARSONS_TASKS.length}</span><div class="row"><button type="button" class="btn sm" id="psPrev">←</button><button type="button" class="btn sm" id="psNext">→</button></div></div><b>${esc(p.title)}</b><p style="margin:4px 0 8px;font-size:13px;color:#cbd5e1">${esc(p.prompt)}</p><div class="parsons-grid"><div><div class="small muted" style="margin-bottom:4px">Available Steps (click to add)</div><div class="parsons-col">${avail.map(idx => `<button type="button" class="btn sm parsons-step" data-padd="${idx}">+ ${esc(p.steps[idx])}</button>`).join('') || '<span class="small muted">All steps placed →</span>'}</div></div><div><div class="small muted" style="margin-bottom:4px">Your Operational Order (click to remove)</div><div class="parsons-col">${chosen.map((idx, pos) => `<button type="button" class="btn sm parsons-step" data-prem="${pos}">${pos + 1}. ${esc(p.steps[idx])}</button>`).join('') || '<span class="small muted">Click steps on the left in order...</span>'}</div></div></div><div class="row"><button type="button" class="btn primary sm" id="psChk">Check Sequence</button><button type="button" class="btn sm" id="psRst">Clear</button></div><div class="fb ${fb ? (fb.ok ? 'fb-good' : 'fb-bad') : ''}">${fb ? esc(fb.msg) : ''}</div>`;
      $('psPrev').onclick = () => { psPos--; renderDrills(); };
      $('psNext').onclick = () => { psPos++; renderDrills(); };
      $('drBody').querySelectorAll('[data-padd]').forEach(b => { b.onclick = () => { chosen.push(Number(b.dataset.padd)); delete psFb[p.id]; renderDrills(); }; });
      $('drBody').querySelectorAll('[data-prem]').forEach(b => { b.onclick = () => { chosen.splice(Number(b.dataset.prem), 1); delete psFb[p.id]; renderDrills(); }; });
      $('psRst').onclick = () => { psChosen[p.id] = []; delete psFb[p.id]; renderDrills(); };
      $('psChk').onclick = () => {
        if (chosen.length !== p.steps.length) { psFb[p.id] = { ok: false, msg: `✗ Place all ${p.steps.length} steps before checking.` }; playChime('bad'); renderDrills(); return; }
        const ok = chosen.every((v, i) => v === i);
        psFb[p.id] = ok ? { ok: true, msg: '✓ Exact operational sequence! That is interview-ready process discipline.' } : { ok: false, msg: `✗ Step ${chosen.findIndex((v, i) => v !== i) + 1} is out of order — think safety & evidence first.` };
        playChime(ok ? 'good' : 'bad');
        if (ok && !S.parsonsSolved[p.id]) { S.parsonsSolved[p.id] = true; saveStorage(); }
        renderDrills();
      };
    } else if (drMode === 'mc') {
      drPos = ((drPos % DRILLS.length) + DRILLS.length) % DRILLS.length;
      const c = DRILLS[drPos];
      $('drBody').innerHTML = `${tabs}<div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="badge">${esc(c[0])} · ${drPos + 1}/${DRILLS.length}</span><button type="button" class="btn sm" id="drNext">Next →</button></div>${c[5] ? `<div class="plain-tip">${esc(c[5])}</div>` : ''}<p style="font-weight:600;margin:6px 0">${esc(c[1])}</p><div class="def-opts" id="drOpts"></div><div id="drFb" class="fb"></div>`;
      $('drNext').onclick = () => { drPos++; renderDrills(); };
      c[2].forEach((lbl, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = lbl;
        b.onclick = () => { const ok = i === c[3]; playChime(ok ? 'good' : 'bad'); $('drFb').className = 'fb ' + (ok ? 'fb-good' : 'fb-bad'); $('drFb').textContent = (ok ? '✓ Correct. ' : '✗ Not quite. ') + c[4]; };
        $('drOpts').append(b);
      });
    } else {
      hoPos = ((hoPos % HANDSON_DRILLS.length) + HANDSON_DRILLS.length) % HANDSON_DRILLS.length;
      const d = HANDSON_DRILLS[hoPos], f = hoFb[hoPos];
      $('drBody').innerHTML = `${tabs}<div class="row" style="justify-content:space-between;margin-bottom:8px"><b>${esc(d.title)}</b><div class="row"><button type="button" class="btn sm" id="hoPrev">←</button><span class="small muted">${hoPos + 1}/${HANDSON_DRILLS.length}</span><button type="button" class="btn sm" id="hoNext">→</button></div></div>${d.plainTip ? `<div class="plain-tip">${esc(d.plainTip)}</div>` : ''}<p style="margin:0 0 8px">${esc(d.prompt)}</p><div id="hoSlot"></div><div class="row" style="margin-top:8px"><button type="button" class="btn primary sm" id="hoChk">Verify Fix</button><button type="button" class="btn sm" id="hoRst">Reset</button></div><div class="fb ${f ? (f.ok ? 'fb-good' : 'fb-bad') : ''}">${f ? esc(f.msg) : ''}</div>`;
      $('hoSlot').append(makeEditor('hoCode', hoDrafts[hoPos], v => { hoDrafts[hoPos] = v; }, 115));
      $('hoPrev').onclick = () => { hoPos--; renderDrills(); };
      $('hoNext').onclick = () => { hoPos++; renderDrills(); };
      $('hoRst').onclick = () => { hoDrafts[hoPos] = d.starter; delete hoFb[hoPos]; renderDrills(); };
      $('hoChk').onclick = () => { hoFb[hoPos] = d.check(hoDrafts[hoPos]); playChime(hoFb[hoPos].ok ? 'good' : 'bad'); renderDrills(); };
    }
    $('drBody').querySelectorAll('[data-dm]').forEach(b => { b.onclick = () => { drMode = b.dataset.dm; renderDrills(); }; });
  }

  function computeSkillMastery() {
    const cap = n => Math.min(100, Math.round(n));
    const ftCount = idx => Object.values(S.defenseFirstTry[idx] || {}).filter(Boolean).length;
    return [
      { name: 'Git & Secrets', pct: cap((S.closed[0] ? 20 : 0) + (S.closed[1] ? 20 : 0) + (S.closed[9] ? 20 : 0) + (S.closed[11] ? 20 : 0) + (S.bugHuntSolved.bh6 ? 10 : 0) + (S.parsonsSolved.p5 ? 10 : 0)) },
      { name: 'Docker & CI/CD', pct: cap((S.closed[1] ? 30 : 0) + (S.closed[3] ? 25 : 0) + (S.closed[12] ? 25 : 0) + (S.bugHuntSolved.bh4 ? 10 : 0) + (S.bugHuntSolved.bh8 ? 10 : 0) + (S.oncallSkills.docker || 0) * 10) },
      { name: 'HTTP, CORS & Reliability', pct: cap((S.closed[2] ? 15 : 0) + (S.closed[4] ? 15 : 0) + (S.closed[10] ? 15 : 0) + (S.closed[14] ? 20 : 0) + (S.closed[22] ? 15 : 0) + (S.bugHuntSolved.bh7 ? 10 : 0) + (S.parsonsSolved.p4 ? 5 : 0) + (S.parsonsSolved.p6 ? 5 : 0) + (S.oncallSkills.api || 0) * 10) },
      { name: 'Relational SQL, CTEs & Migrations', pct: cap((S.closed[2] ? 10 : 0) + (S.closed[5] ? 20 : 0) + (S.closed[15] ? 20 : 0) + (S.closed[16] ? 20 : 0) + (S.closed[23] ? 15 : 0) + (S.bugHuntSolved.bh1 ? 5 : 0) + (S.bugHuntSolved.bh5 ? 5 : 0) + (S.parsonsSolved.p1 ? 5 : 0) + (S.oncallSkills.sql || 0) * 10) },
      { name: 'AI Code & Eval Rubric', pct: cap((S.closed[6] ? 25 : 0) + (S.closed[11] ? 15 : 0) + (S.bugHuntSolved.bh2 ? 5 : 0) + (S.parsonsSolved.p3 ? 5 : 0) + Object.keys(S.aiEvalSolved).length * 8 + (S.oncallSkills.python || 0) * 10) },
      { name: 'Auth, JWT, IAM & AppSec', pct: cap((S.closed[8] ? 25 : 0) + (S.closed[13] ? 25 : 0) + (S.closed[17] ? 20 : 0) + (S.closed[20] ? 15 : 0) + ftCount(8) * 5 + ftCount(13) * 5 + (S.bugHuntSolved.bh3 ? 5 : 0)) },
      { name: 'Modern Full-Stack (Node, React, TS, Redis)', pct: cap((S.closed[18] ? 25 : 0) + (S.closed[19] ? 25 : 0) + (S.closed[21] ? 25 : 0) + (S.closed[24] ? 25 : 0)) },
      { name: 'On-Call & Performance', pct: cap((S.closed[7] ? 25 : 0) + (S.closed[9] ? 25 : 0) + (S.closed[15] ? 20 : 0) + (S.bugHuntSolved.bh11 ? 10 : 0) + (S.parsonsSolved.p2 ? 10 : 0) + Math.min(15, S.oncallSolved * 5)) },
      { name: 'Sprint & Support Process', pct: cap(Math.round((S.closed.filter(Boolean).length / MISSIONS.length) * 75) + (Object.keys(S.parsonsSolved).length * 5)) }
    ];
  }

  function renderDebrief() {
    const cl = S.closed.filter(Boolean).length;
    const blindCnt = S.blindSolves.filter(Boolean).length;
    const ftTotal = S.defenseFirstTry.reduce((sum, obj) => sum + Object.values(obj || {}).filter(Boolean).length, 0);
    const ftMax = MISSIONS.length * 2;
    const bhCnt = Object.keys(S.bugHuntSolved).length, psCnt = Object.keys(S.parsonsSolved).length, evCnt = Object.keys(S.aiEvalSolved).length, pmCnt = Object.keys(S.postmortemSolved).length, dsaStats = getDsaStats(), dsaCnt = dsaStats.executed, lxCnt = Object.keys(S.linuxSolved || {}).length;
    const skills = computeSkillMastery();
    $('dbBody').innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="badge info">${esc(V.label)}</span><div class="row"><span class="badge purple">⚡ Blind Solves: ${blindCnt}</span><span class="badge good">🐧 Linux: ${lxCnt}/6 · 🧠 DSA: ${dsaStats.mastered}/${DSA_PROBLEMS.length} mastered (${dsaCnt} live)</span><button type="button" class="btn sm" id="dbVariantBtn">🎲 New Shift →</button></div></div><div class="debrief-grid"><div class="stat-tile"><span class="small muted">Sprint Tickets</span><b>${cl}/${MISSIONS.length}</b></div><div class="stat-tile"><span class="small muted">First-Try Gold</span><b>${ftTotal}/${ftMax}</b></div><div class="stat-tile"><span class="small muted">Linux + Live DSA</span><b>${lxCnt + dsaCnt}/${6 + DSA_PROBLEMS.length}</b></div><div class="stat-tile"><span class="small muted">Interview &amp; AI Eval</span><b>${bhCnt + psCnt + evCnt + pmCnt}/${BUG_HUNTS.length + PARSONS_TASKS.length + AI_EVALS.length + POSTMORTEMS.length}</b></div></div><div class="small muted" style="font-weight:700;letter-spacing:.05em;text-transform:uppercase;margin-top:8px">Job-Readiness Skill Mastery</div><div class="skill-grid">${skills.map(sk => `<div class="skill-item"><div class="row" style="justify-content:space-between"><span class="small" style="font-weight:600">${sk.name}</span><span class="small" style="color:${sk.pct >= 75 ? '#bbf7d0' : '#93c5fd'}">${sk.pct}%</span></div><div class="skill-bar"><span style="width:${sk.pct}%"></span></div></div>`).join('')}</div><div class="row" style="margin:10px 0"><button type="button" class="btn primary sm" id="exportMdBtn">Export Interview STAR Sheet (.md)</button><button type="button" class="btn good sm" id="dbDsaBtn">🧠 DSA Patterns →</button><button type="button" class="btn sm" id="dbEvalBtn">⚖️ AI Eval Arena →</button></div><table class="data-tbl"><tr><th>Ticket</th><th>Stage</th><th>Status</th></tr>${MISSIONS.map((m, i) => `<tr><td>${m.code}</td><td>${esc(m.title)}</td><td>${S.closed[i] ? (S.blindSolves[i] ? '⚡ Closed (Blind)' : '✓ Closed') : 'Open'}</td></tr>`).join('')}</table>`;
    $('dbVariantBtn').onclick = () => { $('debriefModal').classList.remove('open'); openResetModal(); };
    $('dbDsaBtn').onclick = () => { $('debriefModal').classList.remove('open'); drMode = 'dsa'; renderDrills(); $('drillsModal').classList.add('open'); };
    $('dbEvalBtn').onclick = () => { $('debriefModal').classList.remove('open'); drMode = 'aieval'; renderDrills(); $('drillsModal').classList.add('open'); };
    $('exportMdBtn').onclick = () => {
      const starStories = MISSIONS.map((m, i) => {
        if (!S.closed[i]) return '';
        return `### ${m.code} · ${m.title}${S.blindSolves[i] ? ' (⚡ Blind Solve)' : ''}\n- **Situation:** ${m.desc}\n- **Action & Fix:** ${S.handoffs[i] || m.defense[0].explain}\n- **Result / Talking Point:** ${m.defense[1] ? m.defense[1].explain : m.defense[0].explain}\n`;
      }).filter(Boolean).join('\n');
      const md = `# OrderFlow Interview Readiness & STAR Walkthrough Sheet\n- Sprint Tickets: ${cl}/${MISSIONS.length} closed | Blind Solves: ${blindCnt} | Spaced Recall Streak: ${S.recallStreak}\n- Real Linux Lab: ${lxCnt}/6 | DSA Live Executed: ${dsaCnt}/${DSA_PROBLEMS.length} (${dsaStats.mastered} Independent Mastery) | First-Try Defense: ${ftTotal}/${ftMax}\n- Interview Drills: On-Call ${S.oncallSolved}, Bug Hunt ${bhCnt}/${BUG_HUNTS.length}, Workflow Order ${psCnt}/${PARSONS_TASKS.length}, AI Eval ${evCnt}/${AI_EVALS.length}, Postmortems ${pmCnt}/${POSTMORTEMS.length}\n\n## Job-Readiness Skill Mastery\n` + skills.map(sk => `- **${sk.name}:** ${sk.pct}%`).join('\n') + `\n\n## STAR Interview Talking Points (Completed Tickets)\n${starStories || '(Close tickets to populate your STAR walkthrough stories.)'}\n`;
      const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = 'orderflow-interview-star-sheet.md'; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000); showToast('✓ Exported Interview STAR Walkthrough Sheet (.md)');
    };
  }
