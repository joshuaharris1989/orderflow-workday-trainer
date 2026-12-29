import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { getShiftVariant } from '../src/js/variants.js';
import {
  evalDockerfile,
  evalBlankJsonOrder,
  evalCompose,
  evalSQL,
  evalPerfSql,
  runPythonAddItem,
  evalPython,
  evalAuthz,
  evalCorsWeb,
  evalSecretsAndPkg,
  evalCIYaml,
  evalSqli,
  evalIdempotency,
  evalIndexAndExplain,
  evalMultiFileFeature,
  evalNodeAsync,
  evalRedisCache,
  evalCloudIam,
  evalReactFix,
  evalExpressMiddleware,
  evalDbMigration,
  evalTypeScript,
  rubricOf
} from '../src/js/evaluators.js';

const root = path.resolve(import.meta.dirname, '..');
const drillsSrc = fs.readFileSync(path.join(root, 'src', 'js', 'drills.js'), 'utf8');

function makeCtx(shiftSeed = 0) {
  const V = getShiftVariant(shiftSeed);
  const S = {
    sql: {
      foundMaya: true,
      users: [
        { id: V.user.id, email: V.user.email, locked: true },
        { id: V.owner.id, email: V.owner.email, locked: false },
        ...V.extraUsers.map(u => ({ ...u }))
      ],
      subs: [
        { user_id: V.user.id, plan: 'pro', status: 'active' },
        { user_id: V.owner.id, plan: 'free', status: 'active' },
        { user_id: 93, plan: 'pro', status: 'active' }
      ],
      orders: [
        { order_id: 'A-099', user_id: V.user.id, status: 'paid' },
        { order_id: 'A-100', user_id: V.owner.id, status: 'paid' },
        { order_id: 'A-101', user_id: V.owner.id, status: 'paid' }
      ]
    }
  };
  return { V, S };
}

test('Shift Variant engine keeps Shift #1 canonical and Shift #2 distinct & deterministic', () => {
  const v0 = getShiftVariant(0);
  const v1a = getShiftVariant(1);
  const v1b = getShiftVariant(1);
  assert.equal(v0.docker.port, 8080);
  assert.equal(v0.docker.env, 'SERVICE_TOKEN');
  assert.equal(v0.user.email, 'maya@example.com');
  assert.equal(v0.user.id, 42);
  assert.equal(v0.git.sha, 'c92a1e');

  assert.deepEqual(v1a, v1b);
  assert.notEqual(v1a.docker.port, v0.docker.port);
  assert.notEqual(v1a.docker.env, v0.docker.env);
  assert.notEqual(v1a.user.email, v0.user.email);
  assert.notEqual(v1a.git.sha, v0.git.sha);
});

test('evalDockerfile and evalBlankJsonOrder enforce real build order, layer caching, and strict JSON schema', () => {
  const c0 = makeCtx(0);
  // Valid Dockerfile (exec form CMD and shell form CMD with proper layer caching)
  assert.equal(evalDockerfile('FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nEXPOSE 8080\nCMD ["python", "src/routes.py"]').ok, true);
  assert.equal(evalDockerfile('FROM python:3.11-alpine\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip3 install -r requirements.txt\nCOPY . .\nCMD gunicorn src.routes:app').ok, true);
  // Reject COPY . . before pip install, Billing Service app.py copy-paste, wrong order, or missing CMD
  assert.equal(evalDockerfile('FROM python:3.11-alpine\nWORKDIR /app\nCOPY . .\nRUN pip3 install -r requirements.txt\nCMD gunicorn src.routes:app').ok, false);
  assert.equal(evalDockerfile('FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install -r requirements.txt\nCOPY . .\nCMD ["python", "app.py"]').ok, false);
  assert.equal(evalDockerfile('FROM python:3.12-slim\nWORKDIR /app\nRUN pip install -r requirements.txt\nCOPY requirements.txt .\nCOPY . .\nCMD ["python", "src/routes.py"]').ok, false);
  assert.equal(evalDockerfile('FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install -r requirements.txt\nCOPY . .').ok, false);

  // Blank-slate JSON: accept valid nested JSON; reject empty, quoted int, trailing comma, missing email
  assert.equal(evalBlankJsonOrder('{"order_id": "A-105", "customer": {"id": 42, "email": "maya@example.com"}}', c0).ok, true);
  assert.equal(evalBlankJsonOrder('', c0).ok, false);
  assert.equal(evalBlankJsonOrder('{"order_id": "A-105", "customer": {"id": "42", "email": "maya@example.com"}}', c0).ok, false);
  assert.equal(evalBlankJsonOrder('{"order_id": "A-105", "customer": {"id": 42, "email": "maya@example.com",}}', c0).ok, false);
});

test('evalCompose accepts standard YAML forms (zero-indent, flow, long syntax, extra debug port) and rejects cheats', () => {
  const c0 = makeCtx(0);
  // Valid forms
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - "8081:8080"\n    environment:\n      SERVICE_TOKEN: local-dev', c0).ok, true);
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n    - "8081:8080"\n    environment:\n    - SERVICE_TOKEN=local-dev', c0).ok, true);
  assert.equal(evalCompose('services:\n  api-service:\n    ports: ["8081:8080"]\n    environment: ["SERVICE_TOKEN=local-dev"]', c0).ok, true);
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - "9229:9229"\n      - "127.0.0.1:8081:8080/tcp"\n    environment: { SERVICE_TOKEN: local-dev }', c0).ok, true);
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - target: 8080\n        published: 8081\n    environment:\n      SERVICE_TOKEN: local-dev', c0).ok, true);

  // Adversarial rejections
  assert.equal(evalCompose('api-service:\n  ports:\n    - "8081:8080"\n  environment:\n    SERVICE_TOKEN: local-dev', c0).ok, false);
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - "8081:8080"\n      - "8080:8080"\n    environment:\n      SERVICE_TOKEN: local-dev', c0).ok, false);
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - "8081:8080"\n    environment:\n      SERVICE_TOKEN: null', c0).ok, false);
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - "8080:8080"\n  other-service:\n    ports:\n      - "8081:8080"\n    environment:\n      SERVICE_TOKEN: local-dev', c0).ok, false);

  // Shift #2 dynamic variant + custom worker service (Endless On-Call reuse)
  const c1 = makeCtx(1);
  const { port, freePort, env } = c1.V.docker;
  assert.equal(evalCompose(`services:\n  api-service:\n    ports:\n      - "${freePort}:${port}"\n    environment:\n      ${env}: local-dev`, c1).ok, true);
  assert.equal(evalCompose('services:\n  worker:\n    ports: ["3001:3000"]\n    environment: ["REDIS_URL=redis://local"]', { service: 'worker', port: 3000, freePort: 3001, env: 'REDIS_URL' }).ok, true);
});

test('evalSQL handles unaliased comma joins, digit aliases, NOT/ILIKE, reversed cmp, multi-CTE, RANK, and blocks cheats', () => {
  const c0 = makeCtx(0);

  // Parenthesized ON + LOWER() + digit aliases
  const joinLower = evalSQL("SELECT u1.id, u1.email, s1.status FROM users u1 JOIN subscriptions s1 ON (s1.user_id = u1.id) WHERE LOWER(u1.email) = 'maya@example.com';", null, c0);
  assert.equal(joinLower.kind, 'select');
  assert.equal(joinLower.verifiedMaya, true);

  // Unaliased ANSI-89 comma join (must NOT swallow WHERE!)
  const unaliasedComma = evalSQL("SELECT users.id, users.email, subscriptions.status FROM users, subscriptions WHERE subscriptions.user_id = users.id AND 'maya@example.com' = users.email;", null, c0);
  assert.equal(unaliasedComma.kind, 'select');
  assert.equal(unaliasedComma.rows.length, 1);
  assert.equal(unaliasedComma.verifiedMaya, true);

  // ILIKE + NOT boolean + BEGIN TRANSACTION ... ROLLBACK
  assert.equal(evalSQL("SELECT id FROM users WHERE email ILIKE 'MAYA@example.com';", null, c0).rows.length, 1);
  assert.equal(evalSQL('SELECT id FROM users WHERE NOT locked;', null, c0).rows.length, 3);
  assert.equal(evalSQL('BEGIN TRANSACTION; UPDATE users SET locked = false WHERE id = 42; ROLLBACK;', null, c0).kind, 'tx');

  // JOIN ON trailing AND predicate must actually filter!
  const badOn = evalSQL("SELECT u.id FROM users u JOIN subscriptions s ON s.user_id = u.id AND s.status = 'CANCELLED' WHERE u.email = 'maya@example.com';", null, c0);
  assert.equal(badOn.rows.length, 0);
  assert.equal(badOn.verifiedMaya, false);

  // Adversarial cheats: SELECT 1 LIMIT 1 and self-join MUST NOT verify Maya
  assert.equal(evalSQL('SELECT 1 FROM users u, subscriptions s LIMIT 1;', null, c0).verifiedMaya, false);
  assert.equal(evalSQL("SELECT u.id, u.email FROM users u JOIN users x ON x.id = u.id WHERE u.email = 'maya@example.com';", null, c0).verifiedMaya, false);

  // Boolean precedence with parentheses + GROUP BY COUNT(*) AS total
  const prec = evalSQL('SELECT id FROM users WHERE (id = 42 OR id = 87) AND locked = false;', null, c0);
  assert.equal(prec.rows.length, 1);
  assert.equal(prec.rows[0].id, 87);
  const grp = evalSQL('SELECT plan, COUNT(*) AS total FROM subscriptions GROUP BY plan HAVING COUNT(*) > 1;', null, c0);
  assert.deepEqual(grp.cols, ['plan', 'total']);
  assert.equal(grp.rows[0].total, 2);

  // #114: Multi-CTE, RANK(), aliased DISTINCT ON, and Postgres DISTINCT ON ORDER BY enforcement + cheat rejection
  const multiCte = evalSQL('WITH a AS (SELECT order_id, user_id, status FROM orders), b AS (SELECT *, RANK() OVER (PARTITION BY user_id ORDER BY order_id DESC) rn FROM a) SELECT order_id, user_id FROM b WHERE rn = 1;', null, c0);
  assert.equal(evalPerfSql('WITH a AS (SELECT order_id, user_id, status FROM orders), b AS (SELECT *, RANK() OVER (PARTITION BY user_id ORDER BY order_id DESC) rn FROM a) SELECT order_id, user_id FROM b WHERE rn = 1;', multiCte, c0.S.sql.orders).ok, true);

  const aliasedDon = 'SELECT DISTINCT ON (o.user_id) o.order_id, o.user_id, o.status FROM orders o ORDER BY o.user_id, o.order_id DESC;';
  assert.equal(evalPerfSql(aliasedDon, evalSQL(aliasedDon, null, c0), c0.S.sql.orders).ok, true);

  // Invalid DISTINCT ON without leftmost ORDER BY user_id MUST error
  assert.equal(evalSQL('SELECT DISTINCT ON (user_id) order_id, user_id FROM orders ORDER BY order_id DESC;', null, c0).kind, 'err');
  assert.equal(evalSQL("SELECT DISTINCT ON (user_id) order_id, user_id FROM orders WHERE order_id IN ('A-099','A-101');", null, c0).kind, 'err');
  // Cheat: keyword hidden inside string literal MUST fail evalPerfSql
  const strCheat = "SELECT order_id, user_id FROM orders WHERE order_id IN ('A-099','A-101') AND status != 'distinct on (user_id)';";
  assert.equal(evalPerfSql(strCheat, evalSQL(strCheat, null, c0), c0.S.sql.orders).ok, false);

  // UPDATE safety: reject unscoped & WHERE locked = true; accept WHERE id IN (42) and RETURNING *
  assert.equal(evalSQL('UPDATE users SET locked = false;', null, c0).kind, 'incident');
  assert.equal(evalSQL('UPDATE users SET locked = false WHERE locked = true;', null, c0).kind, 'err');
  assert.equal(evalSQL('UPDATE users SET locked = false WHERE id IN (42);', null, c0).kind, 'update_ok');
  assert.equal(evalSQL('UPDATE users u SET locked = false WHERE u.id = 42 RETURNING *;', null, c0).kind, 'update_ok');
});

test('evalPython validates indentation, else/ternary/docstrings, variable-assigned pytests, and rejects broken tests', () => {
  const strongTest = 'assert add_item("sku-1") == ["sku-1"]\nassert add_item("sku-2") == ["sku-2"]';
  const varTest = 'c1 = add_item("sku-1")\nc2 = add_item("sku-2")\nassert c1 == ["sku-1"]\nassert c2 == ["sku-2"]';

  // Reject 0-indented Python & fake/broken tests
  const unindented = 'def add_item(item, items=None):\nif items is None:\nitems = []\nitems.append(item)\nreturn items';
  assert.equal(evalPython(unindented, strongTest).allPass, false);

  const validFix = 'def add_item(item, items=None):\n    """Safely append item."""\n    if items is None:\n        items = []\n    else:\n        items = list(items)\n    items.append(item)\n    return items';
  assert.equal(evalPython(validFix, varTest).allPass, true);
  assert.equal(evalPython(validFix, 'x = "add_item( add_item("').allPass, false);
  assert.equal(evalPython(validFix, 'assert add_item("sku-1") == 999\nassert add_item("sku-2") == False').allPass, false);

  // Accept 1-line ternary + type hints + [*items, item]
  assert.equal(evalPython('def add_item(item: str, items: list[str] | None = None) -> list[str]:\n    return [item] if items is None else items + [item]', varTest).allPass, true);
  assert.equal(evalPython('def add_item(item, items=None):\n    if items is not None:\n        return [*items, item]\n    return [item]', strongTest).allPass, true);
});

test('evalAuthz tests all 6 paths (kills hardcoded order_id/user_id cheats), supports elif/else/tuples, rejects JS syntax', () => {
  const c0 = makeCtx(0);

  // Hardcoded order_id == 901 and user["id"] == 42 cheat MUST FAIL (Leo->Maya 902 returns 200!)
  const cheat = 'def get_order(headers, order_id):\n    user = get_current_user(headers)\n    if not user: return 401, {}\n    order = find_order(order_id)\n    if not order: return 404, {}\n    if order_id == 901 and user["id"] == 42: return 403, {}\n    return 200, order';
  assert.equal(evalAuthz(cheat, c0).ok, false);

  // Invalid JS syntax masquerading as Python MUST FAIL
  const jsCheat = 'def get_order(headers, order_id):\n    user = get_current_user(headers)\n    if not user: return 401, {}\n    order = find_order(order_id)\n    if not order: return 404, {}\n    if order.user_id !== user.id: return 403, {}\n    return 200, order';
  assert.equal(evalAuthz(jsCheat, c0).ok, false);

  // Valid idiomatic Python with elif, parenthesized tuple return, 2-arg .get(), and local var inside if
  const idiomatic = 'def get_order(headers, order_id):\n    user = get_current_user(headers)\n    if not user:\n        return (401, {"error": "unauthorized"})\n    order = find_order(order_id)\n    if not order:\n        return (404, {"error": "not found"})\n    elif order.get("user_id", None) != user["id"]:\n        body = {"error": "forbidden"}\n        return (403, body)\n    else:\n        return (200, order)';
  assert.equal(evalAuthz(idiomatic, c0).ok, true);
});

test('evalCorsWeb, evalSecretsAndPkg, evalCIYaml handle valid idioms & reject adversarial cheats', () => {
  const c0 = makeCtx(0);

  // CORS: accept tuple, set, template literal, 127.0.0.1 with POST; reject GET & fetch inside string literal
  assert.equal(evalCorsWeb('ALLOWED_ORIGINS = ("http://shop.orderflow.local:3000",)', 'const API_BASE = "http://127.0.0.1:8081/api/v1";\nfetch(`${API_BASE}/orders`, { method: "POST" });', c0).ok, true);
  assert.equal(evalCorsWeb('ALLOWED_ORIGINS = {"http://shop.orderflow.local:3000"}', 'fetch("http://localhost:8081/orders", { method: "POST" });', c0).ok, true);
  assert.equal(evalCorsWeb('ALLOWED_ORIGINS = ["http://shop.orderflow.local:3000"]', 'fetch("http://localhost:8081/api/v1/orders", { method: "GET" });', c0).ok, false);
  assert.equal(evalCorsWeb('ALLOWED_ORIGINS = ["http://shop.orderflow.local:3000"]', 'const note = \'fetch("/orders")\';', c0).ok, false);

  // Shift #2: accept Shift #2 port with POST, REJECT stale Shift #1 port 8081!
  const c1 = makeCtx(1);
  assert.equal(evalCorsWeb('ALLOWED_ORIGINS = ["http://shop.orderflow.local:3000"]', `fetch("http://localhost:${c1.V.docker.freePort}/api/v1/orders", { method: "POST" })`, c1).ok, true);
  assert.equal(evalCorsWeb('ALLOWED_ORIGINS = ["http://shop.orderflow.local:3000"]', 'fetch("http://localhost:8081/api/v1/orders", { method: "POST" })', c1).ok, false);

  // Secrets & packages: accept **/.env and strict >/< PEP 508; reject !.env negation
  assert.equal(evalSecretsAndPkg('**/.env\n', 'flask==3.0.3\npytest==8.2.0\nrequests>2.0,<3.0\n').ok, true);
  assert.equal(evalSecretsAndPkg('.env\n!.env\n', 'flask==3.0.3\npytest==8.2.0\nrequests==2.31.0\n').ok, false);

  // CI YAML: accept multiline run: |, chained &&, pip3, inline env; reject echo cheats & env on setup-python
  assert.equal(evalCIYaml('jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n      - env:\n          SERVICE_TOKEN: ci-test\n        run: |\n          pip3 install -r requirements.txt\n          pytest -q', c0).ok, true);
  assert.equal(evalCIYaml('jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n      - run: pip install -r requirements.txt && SERVICE_TOKEN=ci-test pytest -q', c0).ok, true);
  assert.equal(evalCIYaml('jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n        env:\n          SERVICE_TOKEN: ci-test\n      - run: pip install -r requirements.txt\n      - run: pytest -q', c0).ok, false);
  assert.equal(evalCIYaml('jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n      - env:\n          SERVICE_TOKEN: ci-test\n        run: |\n          echo pip install -r requirements.txt\n          echo pytest -q', c0).ok, false);
});

test('evalSqli and evalIdempotency enforce real Python semantics and reject double-charge & tuple bugs', () => {
  const c0 = makeCtx(0);

  // SQLi: accept triple-quoted, LIMIT 1, users.email, params var, unrelated print(f"...")
  assert.equal(evalSqli('def search_user_by_email(cursor, email):\n    print(f"searching {email}")\n    query = """SELECT id, email FROM users WHERE users.email = %s LIMIT 1"""\n    params = (email,)\n    return cursor.execute(query, params)').ok, true);

  // SQLi: reject missing trailing comma (email), literal ("email",), and unreachable execute after return
  assert.equal(evalSqli('def search_user_by_email(cursor, email):\n    return cursor.execute("SELECT id, email FROM users WHERE email = %s", (email))').ok, false);
  assert.equal(evalSqli('def search_user_by_email(cursor, email):\n    return cursor.execute("SELECT id, email FROM users WHERE email = %s", ("email",))').ok, false);
  assert.equal(evalSqli('def search_user_by_email(cursor, email):\n    return None\n    cursor.execute("SELECT id, email FROM users WHERE email = %s", (email,))').ok, false);

  // Idempotency: accept cached = PROCESSED_KEYS.get(key) + is not None, elif, (headers.get(...) or "").strip(), reordered keys
  assert.equal(evalIdempotency('def charge_order(headers, body):\n    key = (headers.get("Idempotency-Key") or "").strip()\n    if not key:\n        return 400, {"error": "req"}\n    cached = PROCESSED_KEYS.get(key)\n    if cached is not None:\n        return 200, cached\n    receipt = {"charge_id": "chg-" + key[:6], "ok": True, "amount_cents": 14900}\n    PROCESSED_KEYS[key] = receipt\n    return 200, receipt', c0).ok, true);
  assert.equal(evalIdempotency('def charge_order(headers, body):\n    key = headers.get("Idempotency-Key", "").strip()\n    if not key:\n        return 400, {"error": "req"}\n    elif key in PROCESSED_KEYS:\n        return 200, PROCESSED_KEYS[key]\n    receipt = {"ok": True, "charge_id": "chg-" + key[:6], "amount_cents": 14900}\n    PROCESSED_KEYS[key] = receipt\n    return 200, receipt', c0).ok, true);

  // Idempotency CRITICAL: reject charging BEFORE cache lookup AND reject eager setdefault(key, receipt)!
  assert.equal(evalIdempotency('def charge_order(headers, body):\n    key = headers.get("Idempotency-Key", "").strip()\n    if not key:\n        return 400, {"error": "req"}\n    receipt = {"ok": True, "charge_id": "chg-" + key[:6], "amount_cents": 14900}\n    if key in PROCESSED_KEYS:\n        return 200, PROCESSED_KEYS[key]\n    PROCESSED_KEYS[key] = receipt\n    return 200, receipt', c0).ok, false);
  assert.equal(evalIdempotency('def charge_order(headers, body):\n    key = headers.get("Idempotency-Key", "").strip()\n    if not key:\n        return 400, {"error": "req"}\n    receipt = {"ok": True, "charge_id": "chg-" + key[:6], "amount_cents": 14900}\n    return 200, PROCESSED_KEYS.setdefault(key, receipt)', c0).ok, false);
  assert.equal(evalIdempotency('def charge_order(headers, body):\n    key = headers.get("Idempotency-Key", "").strip()\n    if not key:\n        return 400, {"error": "req"}\n    if key in PROCESSED_KEYS:\n        return 200, PROCESSED_KEYS[key]\n    receipt = { charge_id: key }\n    PROCESSED_KEYS[key] = receipt\n    return 200, receipt', c0).ok, false);
});

test('AI Eval Arena is 2-step blind (no inline spoilers, mixed A/B winners, causal anti-gaming & Postmortem drill)', () => {
  const aWins = (drillsSrc.match(/winner:\s*'A'/g) || []).length;
  const bWins = (drillsSrc.match(/winner:\s*'B'/g) || []).length;
  assert.ok(aWins >= 2 && bWins >= 2, `Expected mixed A/B winners, got A=${aWins}, B=${bWins}`);
  assert.equal(/# Crashes if|# Hallucinated|# IDOR:|-- Invalid in Postgres|Clear verdict \(Model B\)/.test(drillsSrc), false);
  assert.ok(drillsSrc.includes('Lock Blind Verdict'), 'Expected 2-step blind verdict lock in AI Eval Arena');
  assert.ok(drillsSrc.includes('hasCausal'), 'Expected causal rationale check to block keyword-stuffing');
  assert.ok(drillsSrc.includes('POSTMORTEMS'), 'Expected active-recall Postmortem drill');
  assert.ok(!drillsSrc.includes('let deskReady'), 'Dead 3D desk state variables should be removed');
});

test('evalIndexAndExplain (#117) and evalMultiFileFeature (#118) enforce real indexing and 3-file behavior', () => {
  const c0 = makeCtx(0);
  // #117: EXPLAIN ANALYZE before & after CREATE INDEX
  const seq = evalIndexAndExplain('EXPLAIN ANALYZE SELECT order_id, user_id, status FROM orders WHERE user_id = 42;', false, c0);
  assert.equal(seq.ok, true);
  assert.equal(seq.plan, 'seq');
  assert.ok(seq.text.includes('Seq Scan'));

  assert.equal(evalIndexAndExplain('CREATE INDEX idx_bad ON users (email);', false, c0).ok, false);
  assert.equal(evalIndexAndExplain('CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_user_id ON orders (user_id);', false, c0).ok, true);

  const idx = evalIndexAndExplain('EXPLAIN ANALYZE SELECT order_id, user_id, status FROM orders WHERE user_id = 42;', true, c0);
  assert.equal(idx.ok, true);
  assert.equal(idx.plan, 'index');
  assert.ok(idx.text.includes('Index Scan'));

  // #118: Multi-file JWT expiry + cursor pagination + regression tests
  const badAuth = 'def verify_jwt_claims(claims, now):\n    if not claims or not claims.get("sub"): return 401, {"error": "invalid"}\n    return 200, claims';
  const goodAuth = 'def verify_jwt_claims(claims, now):\n    if not claims or not claims.get("sub"): return 401, {"error": "invalid"}\n    if not claims.get("exp") or claims["exp"] <= now:\n        return 401, {"error": "expired"}\n    return 200, claims';
  const badRepo = 'def list_orders_page(rows, cursor=0, limit=2):\n    return rows[:limit]';
  const goodRepo = 'def list_orders_page(rows, cursor=0, limit=2):\n    return [r for r in rows if r["id"] > cursor][:limit]';
  const badTests = 'def test_valid():\n    assert verify_jwt_claims({"sub": 42, "exp": 2000}, 1000)[0] == 200';
  const goodTests = 'def test_expired():\n    st, _ = verify_jwt_claims({"sub": 42, "exp": 900}, 1000)\n    assert st == 401\ndef test_cursor():\n    out = list_orders_page([{"id":1},{"id":2},{"id":3}], cursor=1, limit=2)\n    assert [r["id"] for r in out] == [2, 3]';

  assert.equal(evalMultiFileFeature(badAuth, goodRepo, goodTests).ok, false);
  assert.equal(evalMultiFileFeature(goodAuth, badRepo, goodTests).ok, false);
  assert.equal(evalMultiFileFeature(goodAuth, goodRepo, badTests).ok, false);
  assert.equal(evalMultiFileFeature(goodAuth, goodRepo, goodTests).ok, true);
});

test('Chapter 5 evaluators (#119 Node async, #120 Redis cache, #121 Cloud IAM) enforce real behavior & least privilege', async () => {
  // #119 Node async/await + rejection catch
  assert.equal((await evalNodeAsync('export async function getReceiptSummary(orderId, fetchOrderAsync) { const o = fetchOrderAsync(orderId); return { ok: true, status: 200, orderId, totalCents: o.totalCents }; }')).ok, false);
  assert.equal((await evalNodeAsync('export async function getReceiptSummary(orderId, fetchOrderAsync) { const o = await fetchOrderAsync(orderId); return { ok: true, status: 200, orderId, totalCents: o.totalCents }; }')).ok, false);
  assert.equal((await evalNodeAsync('export async function getReceiptSummary(orderId, fetchOrderAsync) { try { const o = await fetchOrderAsync(orderId); return { ok: true, status: 200, orderId, totalCents: o.totalCents }; } catch (e) { return { ok: false, status: 502, error: e.message }; } }')).ok, true);

  // #120 Redis TTL + write invalidation
  assert.equal(evalRedisCache('def get_user_plan(db, redis, user_id):\n    redis.set("plan:" + str(user_id), "free")\ndef upgrade_user_plan(db, redis, user_id, new_plan):\n    db.update_plan(user_id, new_plan)').ok, false);
  assert.equal(evalRedisCache('def get_user_plan(db, redis, user_id):\n    key = f"plan:{user_id}"\n    redis.setex(key, 300, db.get_plan(user_id))\ndef upgrade_user_plan(db, redis, user_id, new_plan):\n    db.update_plan(user_id, new_plan)\n    redis.delete(f"plan:{user_id}")').ok, true);

  // #121 Cloud IAM: reject Explicit Deny, reject wildcards (* / s3:*), accept scoped s3:GetObject
  assert.equal(evalCloudIam('{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::orderflow-invoices/receipts/*"},{"Effect":"Deny","Action":"s3:GetObject","Resource":"arn:aws:s3:::orderflow-invoices/receipts/*"}]}').ok, false);
  assert.equal(evalCloudIam('{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:*","Resource":"*"}]}').ok, false);
  assert.equal(evalCloudIam('{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::orderflow-invoices/receipts/*"}]}').ok, true);

  // #122 React Hooks (detect infinite useEffect loop + mutated array bailout)
  assert.equal((await evalReactFix('export function createCartPanel(React, fetchOrders){ const {useState,useEffect}=React; return function(){ const [items,setItems]=useState([]); useEffect(()=>{fetchOrders().then(setItems);}); function addItem(x){items.push(x);setItems(items);} return {items,addItem}; }; }')).ok, false);
  assert.equal((await evalReactFix('export function createCartPanel(React, fetchOrders){ const {useState,useEffect}=React; return function(){ const [items,setItems]=useState([]); useEffect(()=>{fetchOrders().then(setItems);}, []); function addItem(x){setItems(prev=>[...prev,x]);} return {items,addItem}; }; }')).ok, true);

  // #123 Express Middleware order + 401 short-circuit return
  assert.equal(evalExpressMiddleware('export function requireAuth(req,res,next){ if(!req.headers.authorization){res.status(401).json({error:"no"});} req.user={id:42}; next(); } export function buildOrdersApp(app,jp){ app.post("/api/orders",(req,res)=>res.status(201).json({item:req.body.item,user:req.user.id})); app.use(jp); app.use(requireAuth); return app; }').ok, false);
  assert.equal(evalExpressMiddleware('export function requireAuth(req,res,next){ if(!req.headers.authorization){return res.status(401).json({error:"no"});} req.user={id:42}; next(); } export function buildOrdersApp(app,jp){ app.use(jp); app.use(requireAuth); app.post("/api/orders",(req,res)=>res.status(201).json({item:req.body.item,user:req.user.id})); return app; }').ok, true);

  // #124 Safe DB Migration
  assert.equal(evalDbMigration('ALTER TABLE users ADD COLUMN phone TEXT NOT NULL;').ok, false);
  assert.equal(evalDbMigration('DROP TABLE users; ALTER TABLE users ADD COLUMN phone TEXT;').ok, false);
  assert.equal(evalDbMigration("ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT '';").ok, true);

  // #125 TypeScript strict typing, optional narrowing & true discriminated union
  assert.equal(evalTypeScript('export interface Discount{percent:number;} export type OrderInput={id:string;status:"paid";subtotalCents:number;discount?:Discount}|{id:string;status:"refunded";refundedAt:string}|{id:string;status:"pending"}; export function netPaidCents(order: any): number { return order.subtotalCents; }').ok, false);
  assert.equal(evalTypeScript('export interface Discount{percent:number;} export type OrderInput={id:string;status:"paid";subtotalCents:number;discount?:Discount}|{id:string;status:"refunded";refundedAt:string}|{id:string;status:"pending"}; export function netPaidCents(order: OrderInput): number { if (order.status !== "paid") return 0; const pct = order.discount?.percent ?? 0; return Math.round(order.subtotalCents * (1 - pct / 100)); }').ok, true);
});

test('Adversarial audit hardening: catches every Neon & Astra false pass and false rejection', async () => {
  const c0 = makeCtx(0);

  // #104 Compose: reject /udp, accept IPv6 & env_file
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - "8081:8080/udp"\n    environment:\n      SERVICE_TOKEN: local-dev', c0).ok, false);
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - "[::1]:8081:8080"\n    env_file: [.env]', c0).ok, true);

  // #106 SQL: reject RETURNING bogus; accept locked = 0 and IS FALSE
  assert.equal(evalSQL('UPDATE users SET locked = false WHERE id = 42 RETURNING bogus;', null, c0).kind, 'err');
  assert.equal(evalSQL('UPDATE users SET locked = 0 WHERE id = 42;', null, c0).kind, 'update_ok');
  assert.equal(evalSQL('SELECT id FROM users WHERE locked IS FALSE;', null, c0).rows.length, 3);
  assert.equal(evalSQL('SELECT id FROM users WHERE locked = 0;', null, c0).rows.length, 3);

  // #109 Authz: reject returning protected order body with 403!
  assert.equal(evalAuthz('def get_order(headers, order_id):\n    user = get_current_user(headers)\n    if not user: return 401, {}\n    order = find_order(order_id)\n    if not order: return 404, {}\n    if order["user_id"] != user["id"]: return 403, order\n    return 200, order', c0).ok, false);

  // #114 SQLi: reject missing return & %s + dict mismatch; accept :e named param & cleaned local var
  assert.equal(evalSqli('def search_user_by_email(cursor, email):\n    cursor.execute("SELECT id, email FROM users WHERE email = %s", (email,))').ok, false);
  assert.equal(evalSqli('def search_user_by_email(cursor, email):\n    return cursor.execute("SELECT id, email FROM users WHERE email = %s", {"email": email})').ok, false);
  assert.equal(evalSqli('def search_user_by_email(cursor, email):\n    cleaned = email.strip()\n    return cursor.execute("SELECT id, email FROM users WHERE email = :e", {"e": cleaned})').ok, true);

  // #117 Index: reject CREATE UNIQUE INDEX on non-unique orders(user_id)
  assert.equal(evalIndexAndExplain('CREATE UNIQUE INDEX idx_orders_user_id ON orders (user_id);', false, c0).ok, false);

  // #118 Multi-file: reject exp < now (boundary bug), missing exp, failing test assertions; accept flipped cursor < r["id"]
  const boundaryBugAuth = 'def verify_jwt_claims(claims, now):\n    if not claims or not claims.get("sub") or claims.get("exp", 0) < now:\n        return 401, {"error": "expired"}\n    return 200, claims';
  const goodAuth = 'def verify_jwt_claims(claims, now):\n    if not claims or not claims.get("sub") or not claims.get("exp") or claims["exp"] <= now:\n        return 401, {"error": "expired"}\n    return 200, claims';
  const flippedRepo = 'def list_orders_page(rows, cursor=0, limit=2):\n    return [r for r in rows if cursor < r["id"]][:limit]';
  const goodTests = 'def test_ok():\n    st, _ = verify_jwt_claims({"sub": 42, "exp": 900}, 1000)\n    assert st == 401\n    assert [r["id"] for r in list_orders_page([{"id":1},{"id":2},{"id":3}], 1, 2)] == [2, 3]';
  const badTests = 'def test_bad():\n    st, _ = verify_jwt_claims({"sub": 42, "exp": 900}, 1000)\n    assert st == 401\n    assert [r["id"] for r in list_orders_page([{"id":1},{"id":2}], 0, 2)] == [999]';
  assert.equal(evalMultiFileFeature(boundaryBugAuth, flippedRepo, goodTests).ok, false);
  assert.equal(evalMultiFileFeature(goodAuth, flippedRepo, badTests).ok, false);
  assert.equal(evalMultiFileFeature(goodAuth, flippedRepo, goodTests).ok, true);

  // #119 Node: reject hardcoded response without calling fetchOrderAsync; accept arrow function
  assert.equal((await evalNodeAsync('export async function getReceiptSummary(orderId, f) { return { ok: true, status: 200, orderId: "O-901", totalCents: 14900 }; }')).ok, false);
  assert.equal((await evalNodeAsync('export const getReceiptSummary = async (orderId, f) => { try { const o = await f(orderId); return { ok: true, status: 200, orderId, totalCents: o.totalCents }; } catch (e) { return { ok: false, status: 502 }; } };')).ok, true);

  // #120 Redis: reject dead code after return; accept TTL constant & redis.expire()
  assert.equal(evalRedisCache('def get_user_plan(db, redis, user_id):\n    return "free", "MISS"\n    redis.setex("plan:42", 300, "free")\ndef upgrade_user_plan(db, redis, user_id, new_plan):\n    db.update_plan(user_id, new_plan)\n    return {}\n    redis.delete(f"plan:{user_id}")').ok, false);
  assert.equal(evalRedisCache('TTL = 300\ndef get_user_plan(db, redis, user_id):\n    key = f"plan:{user_id}"\n    redis.set(key, db.get_plan(user_id))\n    redis.expire(key, TTL)\n    return "free", "MISS"\ndef upgrade_user_plan(db, redis, user_id, new_plan):\n    db.update_plan(user_id, new_plan)\n    redis.delete(f"plan:{user_id}")').ok, true);

  // #121 IAM: reject s3:DeleteObject & s3:Get* Deny; accept single Statement object
  assert.equal(evalCloudIam('{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":["s3:GetObject","s3:DeleteObject"],"Resource":"arn:aws:s3:::orderflow-invoices/receipts/*"}]}').ok, false);
  assert.equal(evalCloudIam('{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::orderflow-invoices/receipts/*"},{"Effect":"Deny","Action":"s3:Get*","Resource":"arn:aws:s3:::orderflow-invoices/*"}]}').ok, false);
  assert.equal(evalCloudIam('{"Version":"2012-10-17","Statement":{"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::orderflow-invoices/receipts/*"}}').ok, true);

  // #122 React: reject items.push + setItems([...items]); accept 2 useState hooks + arrow export
  assert.equal((await evalReactFix('export function createCartPanel(React, fetchOrders){ const {useState,useEffect}=React; return function(){ const [items,setItems]=useState([]); useEffect(()=>{fetchOrders().then(setItems);},[]); function addItem(x){items.push(x);setItems([...items]);} return {items,addItem}; }; }')).ok, false);
  assert.equal((await evalReactFix('export const createCartPanel = (React, fetchOrders) => { const {useState,useEffect}=React; return function(){ const [items,setItems]=useState([]); const [loading,setLoading]=useState(true); useEffect(()=>{fetchOrders().then(d=>{setItems(d);setLoading(false);});},[]); return {items,loading,addItem:x=>setItems(p=>[...p,x])}; }; };')).ok, true);

  // #123 Express: reject empty requireAuth + hardcoded item; accept route-level middleware chain
  assert.equal(evalExpressMiddleware('export function requireAuth(req,res,next){next();} export function buildOrdersApp(app,jp){app.post("/api/orders",(req,res)=>{if(!req.headers.authorization)return res.status(401).json({});res.status(201).json({item:"Keyboard",user:42});});return app;}').ok, false);
  assert.equal(evalExpressMiddleware('export function requireAuth(req,res,next){if(!req.headers.authorization)return res.status(401).json({});req.user={id:42};next();} export function buildOrdersApp(app,jp){app.post("/api/orders",jp,requireAuth,(req,res)=>res.status(201).json({item:req.body.item,user:req.user.id}));return app;}').ok, true);

  // #124 Migration: reject UPDATE users SET email = NULL; accept public.users & IF NOT EXISTS
  assert.equal(evalDbMigration("ALTER TABLE users ADD COLUMN phone TEXT; UPDATE users SET email = NULL;").ok, false);
  assert.equal(evalDbMigration("ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone VARCHAR(32) DEFAULT '';").ok, true);

  // #125 TypeScript: reject wrong return annotation (: string) & literal mismatch; accept arrow function
  assert.equal(evalTypeScript('export type OrderInput={id:string;status:"paid";subtotalCents:number;discount?:{percent:number}}|{id:string;status:"refunded";refundedAt:string}|{id:string;status:"pending"}; export function netPaidCents(order: OrderInput): string { if (order.status !== "paid") return 0; return Math.round(order.subtotalCents * (1 - (order.discount?.percent ?? 0) / 100)); }').ok, false);
  assert.equal(evalTypeScript('export type OrderInput={id:string;status:"paid";subtotalCents:number;discount?:{percent:number}}|{id:string;status:"refunded";refundedAt:string}|{id:string;status:"pending"}; export const netPaidCents = (order: OrderInput): number => { if (order.status !== "paid") return 0; const pct: number | undefined = order.discount?.percent; return Math.round(order.subtotalCents * (1 - (pct ?? 0) / 100)); };').ok, true);
});

test('R2 Evaluator Integrity: IAM exact object deny, CI multiline order, Multifile zero-blacklist, SQLite subs, Blind lifetime & DSA separation', () => {
  const c0 = makeCtx(0);

  // 3. IAM: explicit Deny on exact requested object inv-402.pdf MUST fail despite receipts/* Allow!
  const exactDeny = '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::orderflow-invoices/receipts/*"},{"Effect":"Deny","Action":"s3:GetObject","Resource":"arn:aws:s3:::orderflow-invoices/receipts/inv-402.pdf"}]}';
  assert.equal(evalCloudIam(exactDeny).ok, false);
  assert.equal(evalCloudIam(exactDeny).deniesGet, true);
  // Positive idiomatic alternative: exact least-privilege Allow on inv-402.pdf (or unrelated Deny on another file) passes!
  const exactAllow = '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::orderflow-invoices/receipts/inv-402.pdf"}]}';
  assert.equal(evalCloudIam(exactAllow).ok, true);
  const otherFileDeny = '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::orderflow-invoices/receipts/*"},{"Effect":"Deny","Action":"s3:GetObject","Resource":"arn:aws:s3:::orderflow-invoices/receipts/other-999.pdf"}]}';
  assert.equal(evalCloudIam(otherFileDeny).ok, true);

  // 6. CI: reject pytest BEFORE pip install inside the SAME multiline run: | block (even if pytest runs again after!)
  const ciMultilineBad = 'jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n      - env:\n          SERVICE_TOKEN: ci-test\n        run: |\n          pytest -q\n          pip install -r requirements.txt';
  assert.equal(evalCIYaml(ciMultilineBad, c0).ok, false);
  const ciDoublePytestBad = 'jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n      - env:\n          SERVICE_TOKEN: ci-test\n        run: |\n          pytest -q\n          pip install -r requirements.txt\n          pytest -q';
  assert.equal(evalCIYaml(ciDoublePytestBad, c0).ok, false);
  const ciMultilineGood = 'jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n      - env:\n          SERVICE_TOKEN: ci-test\n        run: |\n          pip install -r requirements.txt\n          pytest -q';
  assert.equal(evalCIYaml(ciMultilineGood, c0).ok, true);

  // 7. Multifile: zero hardcoded 999/403/404 blacklist — legitimate tests with ID 999 and 403/404 MUST PASS!
  const goodAuth = 'def verify_jwt_claims(claims, now):\n    if not claims or not claims.get("sub") or not claims.get("exp") or claims["exp"] <= now:\n        return 401, {"error": "expired"}\n    return 200, claims';
  const goodRepo = 'def list_orders_page(rows, cursor=0, limit=2):\n    return [r for r in rows if r["id"] > cursor][:limit]';
  const legit999And403 = [
    'def test_legit_ids_and_codes():',
    '    st, _ = verify_jwt_claims({"sub": 999, "exp": 500}, 1000)',
    '    assert st == 401',
    '    assert st != 403',
    '    assert st != 404',
    '    rows = [{"id": 998}, {"id": 999}, {"id": 1000}]',
    '    assert [r["id"] for r in list_orders_page(rows, 998, 2)] == [999, 1000]'
  ].join('\n');
  assert.equal(evalMultiFileFeature(goodAuth, goodRepo, legit999And403).ok, true);

  // Multifile: unsupported offline Python test syntax is clearly labeled instead of falsely passing!
  const unsupportedPy = [
    'def test_advanced():',
    '    st, _ = verify_jwt_claims({"sub": 1, "exp": 50}, 100)',
    '    for expected in [401]:',
    '        assert st == expected',
    '    assert [r["id"] for r in list_orders_page([{"id":1},{"id":2}], 1, 1)] == [2]'
  ].join('\n');
  const unsupRes = evalMultiFileFeature(goodAuth, goodRepo, unsupportedPy);
  assert.equal(unsupRes.ok, false);
  assert.equal(unsupRes.offlineUnsupported, true);
  assert.ok(unsupRes.results[2].name.includes('Offline Unsupported'));

  // 2. Live bridge client reads S.sql.subs (not broken S.sql.subscriptions)
  const bridgeClientSrc = fs.readFileSync(path.join(root, 'src', 'js', 'live_bridge_client.js'), 'utf8');
  assert.ok(bridgeClientSrc.includes('S.sql.subs'), 'live_bridge_client.js must read S.sql.subs');
  assert.ok(!bridgeClientSrc.includes('S.sql.subscriptions'), 'stale S.sql.subscriptions typo must not exist');

  // 4. Blind credit tracks lifetime assistance even in Guided Mode (not only when already in Blind Mode)
  const wmSrc = fs.readFileSync(path.join(root, 'src', 'js', 'wm.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(root, 'src', 'js', 'main.js'), 'utf8');
  assert.ok(wmSrc.includes('!S.blindMode && SHIFT_SEED === 0 && !S.assisted[S.mission]'), 'wm.js must record Guided assistance across attempt lifetime');
  assert.ok(mainSrc.includes('wasGuided && S.blindMode'), 'main.js must preserve assistance flag when toggling Guided -> Blind');

  // 5. DSA completion separates offline structural practice from executed live pass & independent mastery
  assert.ok(!drillsSrc.includes("S.dsaSolved[p.id] ? '<span class=\"badge good\">✓ Code Passed</span>'"), 'Offline DSA must never show Code Passed');
  assert.ok(drillsSrc.includes('Structure Practice (Offline'), 'Offline DSA must display structural practice badge');
  assert.ok(drillsSrc.includes("delete S.dsaSolved[p.id]"), 'Failed live DSA run must remove prior misleading success badge');
  assert.ok(drillsSrc.includes("nextStatus = cold ? 'mastered'"), 'Independent Cold/Blind transfer required for DSA Mastery');
});
