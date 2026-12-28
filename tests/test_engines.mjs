import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const srcHtml = fs.readFileSync(path.join(root, 'src', 'orderflow_win_app.html'), 'utf8');

function extractBlock(startMarker, endMarker) {
  const s = srcHtml.indexOf(startMarker);
  const e = srcHtml.indexOf(endMarker, s);
  assert.ok(s !== -1 && e !== -1, `Failed to extract block ${startMarker} .. ${endMarker}`);
  return srcHtml.slice(s, e);
}

function loadEngines(shiftSeed = 0) {
  const variantCode = extractBlock('function getShiftVariant(seed)', 'const SHIFT_SEED =');
  const evaluatorsCode = extractBlock('function evalCompose(src)', 'function diffLines(aTxt, bTxt)');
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
    `${variantCode}\nconst V = getShiftVariant(${shiftSeed});\n${evaluatorsCode}\nglobalThis.__exports = { V, getShiftVariant, evalCompose, evalSQL, runPythonAddItem, evalPython, evalAuthz, evalCorsWeb, evalSecretsAndPkg, evalCIYaml, evalSqli, evalIdempotency };`,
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

test('evalCompose accepts mapping and list env syntax and respects Shift #2 variants', () => {
  const { evalCompose } = loadEngines(0);
  assert.equal(
    evalCompose('services:\n  api-service:\n    ports:\n      - "8080:8080"\n    environment:\n      NODE_ENV: production').ok,
    false
  );
  assert.equal(
    evalCompose('services:\n  api-service:\n    ports:\n      - "8081:8080"\n    environment:\n      SERVICE_TOKEN: local-dev').ok,
    true
  );
  assert.equal(
    evalCompose('services:\n  api-service:\n    ports:\n      - "8081:8080"\n    environment:\n      - SERVICE_TOKEN=local-dev').ok,
    true
  );

  const s2 = loadEngines(1);
  const { port, freePort, env } = s2.V.docker;
  assert.equal(
    s2.evalCompose(`services:\n  api-service:\n    ports:\n      - "${freePort}:${port}"\n    environment:\n      ${env}: local-dev`).ok,
    true
  );
});

test('evalSQL supports JOIN, LEFT JOIN IS NULL, GROUP BY/HAVING, CTE + ROW_NUMBER(), and UPDATE safety', () => {
  const { evalSQL } = loadEngines(0);

  const joinRes = evalSQL(
    "SELECT u.id, u.email, s.status FROM users u JOIN subscriptions s ON s.user_id = u.id WHERE u.email = 'maya@example.com';"
  );
  assert.equal(joinRes.kind, 'select');
  assert.equal(joinRes.verifiedMaya, true);
  assert.equal(joinRes.rows.length, 1);

  const leftRes = evalSQL(
    'SELECT u.id, u.email, s.plan FROM users u LEFT JOIN subscriptions s ON s.user_id = u.id WHERE s.plan IS NULL;'
  );
  assert.equal(leftRes.kind, 'select');
  assert.equal(leftRes.rows.length, 1);
  assert.equal(leftRes.rows[0].email, 'kai@example.com');

  const badAgg = evalSQL('SELECT plan, COUNT(*) FROM subscriptions WHERE COUNT(*) > 1 GROUP BY plan;');
  assert.equal(badAgg.kind, 'err');

  const havingRes = evalSQL('SELECT plan, COUNT(*) FROM subscriptions GROUP BY plan HAVING COUNT(*) > 1;');
  assert.equal(havingRes.kind, 'select');
  assert.equal(havingRes.rows.length, 1);
  assert.equal(havingRes.rows[0].plan, 'pro');

  const cteRes = evalSQL(`
    WITH ranked_orders AS (
      SELECT order_id, user_id, status,
             ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY order_id DESC) AS rn
      FROM orders
    )
    SELECT order_id, user_id, status FROM ranked_orders WHERE rn = 1;
  `);
  assert.equal(cteRes.kind, 'select');
  assert.equal(cteRes.rows.length, 2);
  const ids = cteRes.rows.map(r => r.order_id).sort();
  assert.deepEqual(ids, ['A-099', 'A-101']);

  const wipeRes = evalSQL('UPDATE users SET locked = false;');
  assert.equal(wipeRes.kind, 'incident');
  assert.equal(wipeRes.wipeAll, true);

  const scopedRes = evalSQL('UPDATE users SET locked = false WHERE id = 42;');
  assert.equal(scopedRes.kind, 'update_ok');
});

test('Python cart evaluator catches mutable defaults and accepts multiple valid fixes', () => {
  const { evalPython } = loadEngines(0);
  const strongTest = 'assert add_item("sku-1") == ["sku-1"]\nassert add_item("sku-2") == ["sku-2"]';
  const weakTest = 'assert add_item("sku-1") == ["sku-1"]';

  assert.equal(evalPython('def add_item(item, items=[]):\n    items.append(item)\n    return items', strongTest).allPass, false);
  assert.equal(evalPython('def add_item(item, items=None):\n    if items is None:\n        items = []\n    items.append(item)\n    return items', weakTest).allPass, false);
  assert.equal(evalPython('def add_item(item, items=None):\n    if items is None:\n        items = []\n    items.append(item)\n    return items', strongTest).allPass, true);
  assert.equal(evalPython('def add_item(item, items=None):\n    items = items or []\n    items.append(item)\n    return list(items)', strongTest).allPass, true);
});

test('Authz, CORS, Secrets, CI YAML, SQLi, and Idempotency evaluators grade accurately', () => {
  const { evalAuthz, evalCorsWeb, evalSecretsAndPkg, evalCIYaml, evalSqli, evalIdempotency } = loadEngines(0);

  const leaky = 'def get_order(headers, order_id):\n    user = get_current_user(headers)\n    if not user: return 401, {"error":"unauthorized"}\n    order = find_order(order_id)\n    if not order: return 404, {"error":"not found"}\n    return 200, order';
  const safeAuthz = 'def get_order(headers, order_id):\n    user = get_current_user(headers)\n    if not user: return 401, {"error":"unauthorized"}\n    order = find_order(order_id)\n    if not order: return 404, {"error":"not found"}\n    if order["user_id"] != user["id"]: return 403, {"error":"forbidden"}\n    return 200, order';
  assert.equal(evalAuthz(leaky).ok, false);
  assert.equal(evalAuthz(safeAuthz).ok, true);

  assert.equal(
    evalCorsWeb(
      'ALLOWED_ORIGINS = ["http://shop.orderflow.local:3000"]',
      'const res = await fetch("http://localhost:8081/api/v1/orders", { method: "POST" });'
    ).ok,
    true
  );

  assert.equal(evalSecretsAndPkg('.venv/\n', 'flask==3.0.3\npytest==8.2.0\nreqeusts==2.31.0\n').ok, false);
  assert.equal(evalSecretsAndPkg('.venv/\n.env\n', 'flask==3.0.3\npytest==8.2.0\nrequests==2.31.0\n').ok, true);

  assert.equal(
    evalCIYaml('steps:\n  - uses: actions/checkout@v4\n  - uses: actions/setup-python@v5\n  - run: pip install -r requirements.txt\n  - env:\n      SERVICE_TOKEN: ci-test-token\n    run: pytest -q').ok,
    true
  );

  assert.equal(evalSqli('cursor.execute(f"SELECT * FROM users WHERE email = \'{email}\'")').ok, false);
  assert.equal(evalSqli('cursor.execute("SELECT id, email FROM users WHERE email = %s", (email,))').ok, true);
  assert.equal(evalSqli('cursor.execute("SELECT id, email FROM users WHERE email = %(email)s", {"email": email})').ok, true);

  assert.equal(evalIdempotency('def charge_order(h, b):\n    return 200, receipt').ok, false);
  assert.equal(evalIdempotency('if key in PROCESSED_KEYS:\n    return 200, PROCESSED_KEYS[key]\nPROCESSED_KEYS[key] = receipt').ok, true);
  assert.equal(evalIdempotency('return 200, PROCESSED_KEYS.setdefault(key, receipt)').ok, true);
});
