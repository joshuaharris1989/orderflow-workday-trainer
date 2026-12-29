  /* =========================================================================
   * 1. APPS, REPO FILES, AND 8 CONNECTED ORDERFLOW MISSIONS
   * ========================================================================= */
  const STORAGE_V2 = 'orderflow-trainer-v2';
  const STORAGE_V1 = 'it-trainer-progress-v1';
  const HANDOFF_V1 = 'it-trainer-handoffs-v1';
  const SOUND_KEY = 'it-trainer-sound';
  const SEED_KEY = 'orderflow-shift-seed';

  function resolveShiftSeed() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_V2) || 'null');
      if (saved && saved.version >= 2 && Number.isInteger(saved.shiftSeed) && saved.shiftSeed >= 0) return saved.shiftSeed;
      const raw = Number(localStorage.getItem(SEED_KEY));
      if (Number.isInteger(raw) && raw >= 0) return raw;
    } catch (_) {}
    return 0;
  }

  export function getShiftVariant(seed) {
    const s = Math.max(0, Math.floor(seed || 0));
    const pick = (arr, salt) => {
      if (s === 0) return arr[0];
      const h = (Math.imul(s + 1, 2654435761) ^ Math.imul(salt + 17, 2246822519)) >>> 0;
      return s === 1 ? arr[1 + (h % (arr.length - 1))] : arr[h % arr.length];
    };
    const branches = ['fix/orders', 'fix/checkout', 'fix/billing', 'fix/cart', 'fix/api-edge'];
    const ports = [[8080, 8081], [3000, 3001], [5000, 5001], [9000, 9001], [4000, 4001]];
    const envs = ['SERVICE_TOKEN', 'API_SECRET', 'AUTH_KEY', 'BILLING_TOKEN'];
    const users = [
      { id: 42, name: 'Maya', email: 'maya@example.com', token: 'maya-token' },
      { id: 54, name: 'Elena', email: 'elena@example.com', token: 'elena-token' },
      { id: 63, name: 'Devon', email: 'devon@example.com', token: 'devon-token' },
      { id: 71, name: 'Priya', email: 'priya@example.com', token: 'priya-token' },
      { id: 38, name: 'Marcus', email: 'marcus@example.com', token: 'marcus-token' }
    ];
    const owners = [
      { id: 87, name: 'Leo', email: 'leo@example.com', token: 'leo-token' },
      { id: 78, name: 'Samir', email: 'samir@example.com', token: 'samir-token' },
      { id: 68, name: 'Nora', email: 'nora@example.com', token: 'nora-token' },
      { id: 95, name: 'Toby', email: 'toby@example.com', token: 'toby-token' }
    ];
    const apiTokens = ['local-dev-token', 'dev-api-key-7', 'orderflow-dev-9', 'local-bearer-4'];
    const apiOrders = ['A-102', 'B-204', 'C-318', 'D-405', 'E-512'];
    const freshOrders = ['A-105', 'B-210', 'C-325', 'D-418', 'E-529'];
    const stgTokens = ['staging-dev-token', 'stg-token-88', 'stg-checkout-key', 'stg-edge-token'];
    const stgZips = ['94107', '02139', '07030', '01851', '06511'];
    const stgOrders = ['S-409', 'S-518', 'S-627', 'S-734'];
    const authzIds = [[901, 902], [742, 743], [615, 616], [829, 830], [514, 515]];
    const shas = [
      { sha: 'c92a1e', full: 'c92a1e9', rev: 'f4b82d0' },
      { sha: 'a73f21', full: 'a73f214', rev: 'd81c4e2' },
      { sha: 'e41c09', full: 'e41c09b', rev: 'b63f9a1' },
      { sha: 'b90d44', full: 'b90d447', rev: 'e27a5c8' },
      { sha: 'd18a7c', full: 'd18a7c3', rev: 'a94c1f0' }
    ];
    const payKeys = ['pay-9042', 'pay-4810', 'pay-7391', 'pay-2056', 'pay-6128'];
    const payAmts = [14900, 8900, 24900, 19900];
    const [dPort, dFree] = pick(ports, 1);
    const user = pick(users, 2);
    const owner = pick(owners, 3);
    const [aOrd, aOwn] = pick(authzIds, 4);
    const git = pick(shas, 5);
    return {
      seed: s,
      label: s === 0 ? 'Shift #1 (Canonical)' : `Shift #${s + 1} (Variant)`,
      branch: pick(branches, 6),
      docker: { port: dPort, freePort: dFree, env: pick(envs, 7) },
      api: { token: pick(apiTokens, 8), orderId: pick(apiOrders, 9), freshOrderId: pick(freshOrders, 15), custId: user.id },
      user,
      owner,
      extraUsers: [{ id: 93, email: 'ann@example.com', locked: false }, { id: 104, email: 'kai@example.com', locked: false }],
      stg: { token: pick(stgTokens, 10), zip: pick(stgZips, 11), orderId: pick(stgOrders, 12) },
      authz: { orderId: aOrd, ownOrderId: aOwn },
      git,
      pay: { key: pick(payKeys, 13), amount: pick(payAmts, 14) }
    };
  }

  const SHIFT_SEED = resolveShiftSeed();
  const V = getShiftVariant(SHIFT_SEED);

  const APPS = [
    { key: 'chat', label: 'TeamChat', title: 'TeamChat — #incidents', glyph: '💬', cls: 'g-chat', unlockAt: 0 },
    { key: 'board', label: 'Sprint Board', title: 'OrderFlow Sprint Board — Kanban', glyph: '📋', cls: 'g-board', unlockAt: 1 },
    { key: 'vscode', label: 'VS Code', title: 'Visual Studio Code — orderflow', glyph: '&lt;/&gt;', cls: 'g-vscode', unlockAt: 0 },
    { key: 'postman', label: 'Postman', title: 'Postman — OrderFlow Workspace', glyph: 'PM', cls: 'g-postman', unlockAt: 2 },
    { key: 'supabase', label: 'Supabase', title: 'Supabase Studio — public', glyph: '⚡', cls: 'g-supabase', unlockAt: 2 },
    { key: 'docker', label: 'Docker', title: 'Docker Desktop — Containers', glyph: '🐳', cls: 'g-docker', unlockAt: 3 },
    { key: 'datadog', label: 'Datadog', title: 'Datadog — Log Explorer', glyph: 'DD', cls: 'g-datadog', unlockAt: 4 },
    { key: 'github', label: 'Browser', title: 'Browser — GitHub, Actions CI & DevTools F12', glyph: '🌐', cls: 'g-github', unlockAt: 6 },
    { key: 'terminal', label: 'Terminal', title: 'Windows Terminal — PowerShell', glyph: '&gt;_', cls: 'g-terminal', unlockAt: 7 }
  ];

  const REPO_FILES = {
    'README.md': `# OrderFlow Backend\n\nSimulated e-commerce API repository (Flask + Postgres + Docker).\n\nKey folders:\n  src/      Backend routes, schema validation, auth & payments\n  tests/    Pytest regression checks\n  web/      Browser checkout script\n\n(Reference overview only — follow the blue NEXT bar at the top for your current ticket step.)\n`,
    '.env.example': `# Fictional local training tokens — NEVER commit real secrets\nNODE_ENV=development\n${V.docker.env}=local-dev\nLOCAL_API_TOKEN=${V.api.token}\nSTAGING_API_TOKEN=${V.stg.token}\nPORT=${V.docker.port}\n`,
    '.dockerignore': `# Keep local secrets, git metadata & caches OUT of Docker images!\n.env\n.git/\n__pycache__/\n*.pyc\n.venv/\n`,
    'Dockerfile': `# Build the OrderFlow Python API image (complete the missing instructions)\nFROM python:3.12-slim\nWORKDIR /app\n# Add COPY requirements.txt ., RUN pip install --no-cache-dir -r requirements.txt, COPY . ., EXPOSE ${V.docker.port}, and CMD below\n`,
    '.gitignore': `# Local ignores\n__pycache__/\n*.pyc\n.venv/\n`,
    'requirements.txt': `# Python dependencies\nflask==3.0.3\npytest==8.2.0\nreqeusts==2.31.0\n`,
    '.github/workflows/ci.yml': `name: OrderFlow CI\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n        with:\n          python-version: "3.12"\n      - name: Run tests\n        run: pytest -q\n`,
    'docker-compose.yml': `services:\n  api-service:\n    image: local/orderflow-api\n    ports:\n      - "${V.docker.port}:${V.docker.port}"\n    environment:\n      NODE_ENV: production`,
    'src/cors_config.py': `# Backend CORS policy for OrderFlow Web Checkout\nALLOWED_ORIGINS = [\n    "http://localhost:9999"\n]\n`,
    'web/checkout.js': `// OrderFlow Web Checkout submit handler\nexport async function submitOrder(payload) {\n  const res = await fetch("http://localhost:${V.docker.freePort}/api/v1/ordres", {\n    method: "POST",\n    headers: { "Content-Type": "application/json", "Authorization": "Bearer ${V.api.token}" },\n    body: JSON.stringify(payload)\n  });\n  return await res.json();\n}\n`,
    'src/routes.py': `from schema import validate_customer\nfrom cart import add_item\n\ndef post_orders(headers, body):\n    if headers.get("Authorization") != "Bearer ${V.api.token}":\n        return 401, {"error": "unauthorized"}\n    errors = validate_customer(body)\n    if errors:\n        return 422, {"error": "validation failed", "details": errors}\n    return 200, {"ok": True, "order_id": body.get("order_id", "${V.api.orderId}")}\n\nif __name__ == "__main__":\n    print("OrderFlow API listening on 0.0.0.0:${V.docker.port}")\n`,
    'src/schema.py': `def validate_customer(body):\n    errors = []\n    customer = body.get("customer")\n    if not isinstance(customer, dict):\n        return ["customer must be an object"]\n    if type(customer.get("id")) is not int:\n        errors.append("customer.id must be an integer")\n    if not isinstance(customer.get("email"), str) or not customer["email"].strip():\n        errors.append("customer.email is required (string)")\n    return errors\n`,
    'src/cart.py': `def add_item(item, items=[]):\n    items.append(item)\n<<<<<<< HEAD\n    return items\n=======\n    return list(items)\n>>>>>>> agent`,
    'tests/test_cart.py': `from cart import add_item\n\ndef test_single_call():\n    assert add_item("sku-1") == ["sku-1"]\n`,
    'src/auth.py': `TOKENS = {\n    "Bearer ${V.user.token}": {"id": ${V.user.id}, "email": "${V.user.email}"},\n    "Bearer ${V.owner.token}": {"id": ${V.owner.id}, "email": "${V.owner.email}"}\n}\n\ndef get_current_user(headers):\n    return TOKENS.get(headers.get("Authorization", ""))\n\ndef verify_jwt_claims(claims, now):\n    if not claims or not claims.get("sub"):\n        return 401, {"error": "invalid token"}\n    return 200, claims\n`,
    'src/orders_repo.py': `ORDERS = {\n    ${V.authz.orderId}: {"id": ${V.authz.orderId}, "user_id": ${V.owner.id}, "item": "Pro Keyboard", "total": 149},\n    ${V.authz.ownOrderId}: {"id": ${V.authz.ownOrderId}, "user_id": ${V.user.id}, "item": "USB-C Dock", "total": 89}\n}\n\ndef find_order(order_id):\n    return ORDERS.get(order_id)\n\ndef list_orders_page(rows, cursor=0, limit=2):\n    return rows[:limit]\n`,
    'tests/test_orders_api.py': `from auth import verify_jwt_claims\nfrom orders_repo import list_orders_page\n\ndef test_valid_jwt():\n    status, _ = verify_jwt_claims({"sub": ${V.user.id}, "exp": 2000}, 1000)\n    assert status == 200\n`,
    'src/orders_get.py': `from auth import get_current_user\nfrom orders_repo import find_order\n\ndef get_order(headers, order_id):\n    user = get_current_user(headers)\n    if not user:\n        return 401, {"error": "unauthorized"}\n    order = find_order(order_id)\n    if not order:\n        return 404, {"error": "not found"}\n    return 200, order\n`,
    'tests/test_authz.py': `def test_cross_user_forbidden():\n    status, _ = get_order({"Authorization": "Bearer ${V.user.token}"}, ${V.authz.orderId})\n    assert status == 403\n`,
    'src/user_search.py': `def search_user_by_email(cursor, email):\n    query = f"SELECT id, email FROM users WHERE email = '{email}'"\n    return cursor.execute(query)\n`,
    'src/payments.py': `PROCESSED_KEYS = {}\n\ndef charge_order(headers, body):\n    key = headers.get("Idempotency-Key", "").strip()\n    if not key:\n        return 400, {"error": "Idempotency-Key header required"}\n    receipt = {"ok": True, "charge_id": "chg-" + key[:6], "amount_cents": body.get("amount_cents", ${V.pay.amount})}\n    return 200, receipt\n`,
    'src/order_report.py': `def latest_order_per_user(db):\n    users = db.query("SELECT id, email FROM users")\n    for u in users:\n        u["latest"] = db.query("SELECT * FROM orders WHERE user_id = %s ORDER BY order_id DESC LIMIT 1", (u["id"],))\n    return users\n`,
    'node/package.json': `{\n  "name": "orderflow-checkout-worker",\n  "version": "1.0.0",\n  "type": "module",\n  "scripts": {\n    "test": "node --test"\n  }\n}\n`,
    'node/checkout_service.js': `export async function getReceiptSummary(orderId, fetchOrderAsync) {\n  const order = fetchOrderAsync(orderId);\n  return { ok: true, status: 200, orderId, totalCents: order.totalCents };\n}\n`,
    'src/plan_cache.py': `def get_user_plan(db, redis, user_id):\n    key = f"plan:{user_id}"\n    cached = redis.get(key)\n    if cached:\n        return cached, "HIT"\n    plan = db.get_plan(user_id)\n    redis.set(key, plan)\n    return plan, "MISS"\n\ndef upgrade_user_plan(db, redis, user_id, new_plan):\n    db.update_plan(user_id, new_plan)\n    return {"ok": True, "plan": new_plan}\n`,
    'infra/s3_policy.json': `{\n  "Version": "2012-10-17",\n  "Statement": [\n    {\n      "Sid": "AllowInvoicesRead",\n      "Effect": "Allow",\n      "Action": "s3:ListBucket",\n      "Resource": "arn:aws:s3:::orderflow-invoices/receipts/*"\n    },\n    {\n      "Sid": "LegacyTempDeny",\n      "Effect": "Deny",\n      "Action": "s3:GetObject",\n      "Resource": "arn:aws:s3:::orderflow-invoices/receipts/*"\n    }\n  ]\n}\n`,
    'web/CartPanel.js': `export function createCartPanel(React, fetchOrders) {\n  const { useState, useEffect } = React;\n  return function CartPanel() {\n    const [items, setItems] = useState([]);\n    useEffect(() => {\n      fetchOrders().then(data => setItems(data));\n    });\n    function addItem(newItem) {\n      items.push(newItem);\n      setItems(items);\n    }\n    return { items, addItem };\n  };\n}\n`,
    'node/api_router.js': `export function requireAuth(req, res, next) {\n  if (!req.headers.authorization) {\n    res.status(401).json({ error: "unauthorized" });\n  }\n  req.user = { id: 42 };\n  next();\n}\n\nexport function buildOrdersApp(app, jsonParser) {\n  app.post("/api/orders", (req, res) => {\n    res.status(201).json({ ok: true, item: req.body.item, user: req.user.id });\n  });\n  app.use(jsonParser);\n  app.use(requireAuth);\n  return app;\n}\n`,
    'migrations/004_add_phone.sql': `-- Migration 004: Add phone column to populated users table (4 existing rows)\nALTER TABLE users ADD COLUMN phone TEXT NOT NULL;\n`,
    'ts/order_total.ts': `export interface Discount {\n  percent: number;\n}\n\nexport type OrderInput =\n  | { id: string; status: "paid"; subtotalCents: number; discount?: Discount }\n  | { id: string; status: "refunded"; refundedAt: string }\n  | { id: string; status: "pending" };\n\nexport function netPaidCents(order: any): number {\n  const pct = order.discount.percent;\n  return Math.round(order.subtotalCents * (1 - pct / 100));\n}\n`
  };

  const DEFAULT_DRAFTS = {
    dockerfile: REPO_FILES['Dockerfile'],
    localEnv: '',
    freshApiBody: '',
    freshSql: '',
    compose: REPO_FILES['docker-compose.yml'],
    apiHeaders: [
      { k: 'Content-Type', v: 'application/json' },
      { k: 'Authorization', v: `Bearer ${V.api.token}` }
    ],
    apiBody: `{\n  "order_id": "${V.api.orderId}",\n  "customer": {\n    "id": "${V.api.custId}"\n  }\n}`,
    sql: `SELECT u.id AS user_id, u.email, s.status\nFROM users u\nJOIN subscriptions s ON s.user_id = u.id\n-- Filter for ${V.user.email} first`,
    python: REPO_FILES['src/cart.py'],
    testCart: REPO_FILES['tests/test_cart.py'],
    authzCode: REPO_FILES['src/orders_get.py'],
    oncallHeaders: [
      { k: 'Content-Type', v: 'application/json' },
      { k: 'Authorization', v: '' }
    ],
    oncallBody: `{\n  "order_id": "${V.stg.orderId}",\n  "shipping": {\n    "zip": ${Number(V.stg.zip)}\n  }\n}`,
    corsConfig: REPO_FILES['src/cors_config.py'],
    webCheckout: REPO_FILES['web/checkout.js'],
    gitignore: REPO_FILES['.gitignore'],
    requirements: REPO_FILES['requirements.txt'],
    ciYaml: REPO_FILES['.github/workflows/ci.yml'],
    sqliCode: REPO_FILES['src/user_search.py'],
    payCode: REPO_FILES['src/payments.py'],
    perfSql: "WITH ranked_orders AS (\n  SELECT order_id, user_id, status,\n         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY order_id DESC) AS rn\n  FROM orders\n)\n-- Filter ranked_orders for rn = 1 to get each customer's latest order in 1 query",
    indexSql: `EXPLAIN ANALYZE SELECT order_id, user_id, status\nFROM orders\nWHERE user_id = ${V.user.id};`,
    mfAuth: REPO_FILES['src/auth.py'],
    mfRepo: REPO_FILES['src/orders_repo.py'],
    mfTests: REPO_FILES['tests/test_orders_api.py'],
    nodeAsync: REPO_FILES['node/checkout_service.js'],
    redisCache: REPO_FILES['src/plan_cache.py'],
    cloudIam: REPO_FILES['infra/s3_policy.json'],
    reactCode: REPO_FILES['web/CartPanel.js'],
    expressCode: REPO_FILES['node/api_router.js'],
    migrationSql: REPO_FILES['migrations/004_add_phone.sql'],
    tsCode: REPO_FILES['ts/order_total.ts']
  };

