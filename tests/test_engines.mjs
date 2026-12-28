import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const variantsSrc = fs.readFileSync(path.join(root, 'src', 'js', 'variants.js'), 'utf8');
const evaluatorsSrc = fs.readFileSync(path.join(root, 'src', 'js', 'evaluators.js'), 'utf8');
const drillsSrc = fs.readFileSync(path.join(root, 'src', 'js', 'drills.js'), 'utf8');

function loadEngines(shiftSeed = 0) {
  const variantFn = variantsSrc.slice(variantsSrc.indexOf('function getShiftVariant(seed)'), variantsSrc.indexOf('const SHIFT_SEED ='));
  const ctx = vm.createContext({
    S: {
      sql: {
        foundMaya: true,
        users: [
          { id: 42, email: 'maya@example.com', locked: true },
          { id: 87, email: 'leo@example.com', locked: false },
          { id: 93, email: 'ann@example.com', locked: false },
          { id: 104, email: 'kai@example.com', locked: false }
        ],
        subs: [
          { user_id: 42, plan: 'pro', status: 'active' },
          { user_id: 87, plan: 'free', status: 'active' },
          { user_id: 93, plan: 'pro', status: 'active' }
        ],
        orders: [
          { order_id: 'A-099', user_id: 42, status: 'paid' },
          { order_id: 'A-100', user_id: 87, status: 'paid' },
          { order_id: 'A-101', user_id: 87, status: 'paid' }
        ]
      }
    }
  });
  vm.runInContext(
    `${variantFn}\nconst V = getShiftVariant(${shiftSeed});\n${evaluatorsSrc}\nglobalThis.__exports = { V, getShiftVariant, evalCompose, evalSQL, runPythonAddItem, evalPython, evalAuthz, evalCorsWeb, evalSecretsAndPkg, evalCIYaml, evalSqli, evalIdempotency, rubricOf };`,
    ctx
  );
  return ctx.__exports;
}

test('Shift Variant engine keeps Shift #1 canonical and Shift #2 distinct & deterministic', () => {
  const { getShiftVariant } = loadEngines(0);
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

test('evalCompose accepts valid Compose variants and rejects invalid/wrong-service cheats', () => {
  const { evalCompose } = loadEngines(0);
  // Valid forms
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - "8081:8080"\n    environment:\n      SERVICE_TOKEN: local-dev').ok, true);
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - "8081:8080"\n    environment:\n      - SERVICE_TOKEN=local-dev').ok, true);
  assert.equal(evalCompose('services:\n  api-service:\n    ports: ["8081:8080"]\n    environment:\n      SERVICE_TOKEN: local-dev').ok, true);
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - "127.0.0.1:8081:8080/tcp"\n    environment:\n      SERVICE_TOKEN: local-dev').ok, true);
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - target: 8080\n        published: 8081\n    environment:\n      SERVICE_TOKEN: local-dev').ok, true);

  // Adversarial rejections
  assert.equal(evalCompose('api-service:\n  - 8081:8080\n  environment:\n    SERVICE_TOKEN: x').ok, false);
  assert.equal(evalCompose('services:\n  api-service:\n    ports:\n      - "8080:8080"\n  other-service:\n    ports:\n      - "8081:8080"\n    environment:\n      SERVICE_TOKEN: local-dev').ok, false);

  // Shift #2 dynamic variant
  const s2 = loadEngines(1);
  const { port, freePort, env } = s2.V.docker;
  assert.equal(s2.evalCompose(`services:\n  api-service:\n    ports:\n      - "${freePort}:${port}"\n    environment:\n      ${env}: local-dev`).ok, true);
});

test('evalSQL handles valid SQL idioms and blocks adversarial cheats', () => {
  const { evalSQL } = loadEngines(0);

  // Parenthesized ON + LOWER()
  const joinLower = evalSQL("SELECT u.id, u.email, s.status FROM users u JOIN subscriptions s ON (s.user_id = u.id) WHERE LOWER(u.email) = 'maya@example.com';");
  assert.equal(joinLower.kind, 'select');
  assert.equal(joinLower.verifiedMaya, true);

  // ANSI-89 comma join
  const commaJoin = evalSQL("SELECT u.id, u.email, s.status FROM users u, subscriptions s WHERE s.user_id = u.id AND u.email = 'maya@example.com';");
  assert.equal(commaJoin.kind, 'select');
  assert.equal(commaJoin.verifiedMaya, true);

  // Adversarial cheat: self-join users without subscriptions MUST NOT verify Maya
  const selfJoin = evalSQL("SELECT u.id, u.email FROM users u JOIN users x ON x.id = u.id WHERE u.email = 'maya@example.com';");
  assert.equal(selfJoin.verifiedMaya, false);

  // Boolean precedence with parentheses: (id = 42 OR id = 87) AND locked = false -> only Leo (87)
  const prec = evalSQL('SELECT id FROM users WHERE (id = 42 OR id = 87) AND locked = false;');
  assert.equal(prec.rows.length, 1);
  assert.equal(prec.rows[0].id, 87);

  // LEFT JOIN IS NULL & GROUP BY / HAVING
  assert.equal(evalSQL('SELECT u.id, u.email FROM users u LEFT JOIN subscriptions s ON s.user_id = u.id WHERE s.plan IS NULL;').rows[0].email, 'kai@example.com');
  assert.equal(evalSQL('SELECT plan, COUNT(*) FROM subscriptions WHERE COUNT(*) > 1 GROUP BY plan;').kind, 'err');
  assert.equal(evalSQL('SELECT plan, COUNT(*) FROM subscriptions GROUP BY plan HAVING COUNT(*) > 1;').rows[0].plan, 'pro');

  // #114: CTE + SELECT *, ROW_NUMBER() without AS; derived subquery; DISTINCT ON
  const cteStar = evalSQL('WITH r AS (SELECT *, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY order_id DESC) rn FROM orders) SELECT order_id, user_id FROM r WHERE rn = 1;');
  assert.equal(cteStar.kind, 'select');
  assert.deepEqual(cteStar.rows.map(r => r.order_id).sort(), ['A-099', 'A-101']);

  const subq = evalSQL('SELECT order_id, user_id FROM (SELECT order_id, user_id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY order_id DESC) AS rn FROM orders) t WHERE rn = 1;');
  assert.equal(subq.kind, 'select');
  assert.deepEqual(subq.rows.map(r => r.order_id).sort(), ['A-099', 'A-101']);

  const distOn = evalSQL('SELECT DISTINCT ON (user_id) order_id, user_id, status FROM orders ORDER BY user_id, order_id DESC;');
  assert.equal(distOn.kind, 'select');
  assert.deepEqual(distOn.rows.map(r => r.order_id).sort(), ['A-099', 'A-101']);

  // UPDATE safety: reject unscoped AND reject WHERE locked = true; accept alias + RETURNING *
  assert.equal(evalSQL('UPDATE users SET locked = false;').kind, 'incident');
  assert.equal(evalSQL('UPDATE users SET locked = false WHERE locked = true;').kind, 'err');
  assert.equal(evalSQL('UPDATE users u SET locked = false WHERE u.id = 42 RETURNING *;').kind, 'update_ok');
});

test('evalPython executes test_cart.py assertions and supports modern Python 3.12 idioms', () => {
  const { evalPython } = loadEngines(0);
  const strongTest = 'assert add_item("sku-1") == ["sku-1"]\nassert add_item("sku-2") == ["sku-2"]';

  // Reject fake/broken tests in test_cart.py
  const validFix = 'def add_item(item, items=None):\n    if items is None:\n        items = []\n    items.append(item)\n    return items';
  assert.equal(evalPython(validFix, 'x = "add_item( add_item("').allPass, false);
  assert.equal(evalPython(validFix, 'assert add_item("sku-1") == 999\nassert add_item("sku-2") == False').allPass, false);

  // Accept Python 3.12 type hints, early return, local copy, and [*items, item]
  assert.equal(evalPython('def add_item(item: str, items: list[str] | None = None) -> list[str]:\n    if items is None:\n        return [item]\n    return [*items, item]', strongTest).allPass, true);
  assert.equal(evalPython('def add_item(item, items=None):\n    out = [] if items is None else list(items)\n    out.append(item)\n    return out', strongTest).allPass, true);
});

test('evalAuthz tests own-order access (kills hardcoded user 42 cheat) and accepts local vars/logging', () => {
  const { evalAuthz } = loadEngines(0);

  // Adversarial cheat: always blocking Maya (42) even on her own order 902 MUST FAIL
  const cheat = 'def get_order(headers, order_id):\n    user = get_current_user(headers)\n    if not user: return 401, {}\n    order = find_order(order_id)\n    if not order: return 404, {}\n    if user["id"] == 42: return 403, {}\n    return 200, order';
  assert.equal(evalAuthz(cheat).ok, false);

  // Valid idiomatic solution with local var + logging before return 403
  const idiomatic = 'def get_order(headers, order_id):\n    user = get_current_user(headers)\n    if not user:\n        return 401, {"error": "unauthorized"}\n    order = find_order(order_id)\n    if not order:\n        return 404, {"error": "not found"}\n    owner_id = order["user_id"]\n    if owner_id != user["id"]:\n        print("denied")\n        return 403, {"error": "forbidden"}\n    return 200, order';
  assert.equal(evalAuthz(idiomatic).ok, true);
});

test('evalCorsWeb, evalSecretsAndPkg, evalCIYaml handle valid idioms & reject adversarial cheats', () => {
  const { evalCorsWeb, evalSecretsAndPkg, evalCIYaml } = loadEngines(0);

  // CORS: accept const url variable; reject unrelated var or commented-out fetch
  assert.equal(evalCorsWeb('ALLOWED_ORIGINS = ["http://shop.orderflow.local:3000"]', 'const url = "http://localhost:8081/api/v1/orders";\nfetch(url);').ok, true);
  assert.equal(evalCorsWeb('not_cors = "http://shop.orderflow.local:3000"', '/* fetch("/orders") */').ok, false);

  // Shift #2 Docker port accepted in evalCorsWeb
  const s2 = loadEngines(1);
  assert.equal(s2.evalCorsWeb('ALLOWED_ORIGINS = ["http://shop.orderflow.local:3000"]', `fetch("http://localhost:${s2.V.docker.freePort}/api/v1/orders")`).ok, true);

  // Secrets & packages: accept /.env, PEP 508 spaces, extras
  assert.equal(evalSecretsAndPkg('/.env\n', 'flask==3.0.3\npytest==8.2.0\nrequests[security] == 2.31.0\n').ok, true);
  assert.equal(evalSecretsAndPkg('.venv/\n', 'flask==3.0.3\npytest==8.2.0\nreqeusts==2.31.0\n').ok, false);

  // CI YAML: accept pip flags & ./requirements.txt; reject single-line gibberish & env on checkout
  assert.equal(evalCIYaml('jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n      - run: pip install --no-cache-dir -r ./requirements.txt\n      - env:\n          SERVICE_TOKEN: ci-test\n        run: pytest -q').ok, true);
  assert.equal(evalCIYaml('actions/checkout setup-python pip install pytest SERVICE_TOKEN: x').ok, false);
  assert.equal(evalCIYaml('jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n        env:\n          SERVICE_TOKEN: x\n      - uses: actions/setup-python@v5\n      - name: pip install -r requirements.txt\n        run: echo hi\n      - run: pytest -q').ok, false);
});

test('evalSqli and evalIdempotency accept valid idioms and reject cheats', () => {
  const { evalSqli, evalIdempotency } = loadEngines(0);

  // SQLi: accept 2-line starter style, $1, email.strip(), named %(email)s
  assert.equal(evalSqli('def search_user_by_email(cursor, email):\n    query = "SELECT id, email FROM users WHERE email = %s"\n    return cursor.execute(query, (email,))').ok, true);
  assert.equal(evalSqli('cursor.execute("SELECT id, email FROM users WHERE email = $1", (email.strip(),))').ok, true);
  assert.equal(evalSqli('cursor.execute("SELECT id, email FROM users WHERE email = %(email)s", {"email": email})').ok, true);

  // SQLi: reject f-string with renamed variable & reject DELETE statements
  assert.equal(evalSqli('x = email\nquery = f"SELECT id FROM users WHERE email = \'{x}\'" # %s\ncursor.execute(query, (email,))').ok, false);
  assert.equal(evalSqli('cursor.execute("DELETE FROM users WHERE email = %s", (email,))').ok, false);

  // Idempotency: accept if key not in, try/except KeyError, setdefault, renamed result
  assert.equal(evalIdempotency('def charge_order(headers, body):\n    key = headers.get("Idempotency-Key", "").strip()\n    if not key:\n        return 400, {"error": "req"}\n    if key not in PROCESSED_KEYS:\n        result = {"ok": True, "charge_id": "chg-" + key[:6], "amount_cents": 14900}\n        PROCESSED_KEYS[key] = result\n    return 200, PROCESSED_KEYS[key]').ok, true);
  assert.equal(evalIdempotency('def charge_order(headers, body):\n    key = headers.get("Idempotency-Key", "").strip()\n    if not key:\n        return 400, {"error": "req"}\n    try:\n        return 200, PROCESSED_KEYS[key]\n    except KeyError:\n        receipt = {"ok": True, "charge_id": "chg-" + key[:6], "amount_cents": 14900}\n        PROCESSED_KEYS[key] = receipt\n        return 200, receipt').ok, true);
  assert.equal(evalIdempotency('def charge_order(headers, body):\n    key = headers.get("Idempotency-Key", "").strip()\n    if not key:\n        return 400, {"error": "req"}\n    receipt = {"ok": True, "charge_id": "chg-" + key[:6], "amount_cents": 14900}\n    return 200, PROCESSED_KEYS.setdefault(key, receipt)').ok, true);

  // Idempotency: reject pass cheat and reject overwrite-before-check
  assert.equal(evalIdempotency('def charge_order(headers, body):\n    key = headers.get("Idempotency-Key", "").strip()\n    if not key:\n        return 400, {"error": "req"}\n    if key in PROCESSED_KEYS:\n        pass\n    receipt = {"ok": True, "charge_id": "chg-" + key[:6], "amount_cents": 14900}\n    PROCESSED_KEYS[key] = receipt\n    return 200, receipt').ok, false);
  assert.equal(evalIdempotency('def charge_order(headers, body):\n    key = headers.get("Idempotency-Key", "").strip()\n    if not key:\n        return 400, {"error": "req"}\n    receipt = {"ok": True, "charge_id": "chg-" + key[:6], "amount_cents": 14900}\n    PROCESSED_KEYS[key] = receipt\n    if key in PROCESSED_KEYS:\n        return 200, PROCESSED_KEYS[key]').ok, false);
});

test('AI Eval Arena is blind (no inline spoiler comments and mixed A/B winners)', () => {
  const aWins = (drillsSrc.match(/winner:\s*'A'/g) || []).length;
  const bWins = (drillsSrc.match(/winner:\s*'B'/g) || []).length;
  assert.ok(aWins >= 2 && bWins >= 2, `Expected mixed A/B winners, got A=${aWins}, B=${bWins}`);
  assert.equal(/# Crashes if|# Hallucinated|# IDOR:|-- Invalid in Postgres|Clear verdict \(Model B\)/.test(drillsSrc), false);
});
