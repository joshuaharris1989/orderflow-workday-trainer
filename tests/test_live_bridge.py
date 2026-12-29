"""Integration tests for scripts/live_bridge.py (real Git merge conflict, Python suites, 10-thread burst, SQLite3, disk progress & shell guardrails)."""
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import shutil
import sys
import tempfile
import threading
import unittest
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import live_bridge  # noqa: E402


class TestLiveBridge(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sandbox = Path(tempfile.mkdtemp(prefix="orderflow_bridge_test_"))
        cls.progress_file = cls.sandbox / ".orderflow-progress.json"
        live_bridge.init_sandbox(cls.sandbox, force=True)
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), live_bridge.make_handler(cls.sandbox, cls.progress_file))
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        shutil.rmtree(cls.sandbox, ignore_errors=True)

    def _get(self, path: str) -> dict:
        with urlopen(f"http://127.0.0.1:{self.port}{path}", timeout=10) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def _post(self, path: str, body: dict) -> dict:
        req = Request(
            f"http://127.0.0.1:{self.port}{path}",
            data=json.dumps(body).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def test_health_disk_progress_and_real_sqlite_index_plan(self):
        h = self._get("/api/health")
        self.assertTrue(h["ok"])
        self.assertEqual(h["mode"], "live")
        self.assertTrue(h["git"])
        self.assertIn("node", h)
        self.assertIn("nodeVersion", h)
        self.assertIn("nodeTs", h)

        # Disk progress sync
        p0 = self._get("/api/progress")
        self.assertFalse(p0["exists"])
        saved = self._post("/api/progress", {"version": 4, "mission": 5, "recallStreak": 3})
        self.assertTrue(saved["ok"])
        p1 = self._get("/api/progress")
        self.assertTrue(p1["exists"])
        self.assertEqual(p1["data"]["recallStreak"], 3)

        # Reset with clearProgress=True deletes disk progress file (prevents zombie restore on New Shift!)
        self.assertTrue(self._post("/api/reset", {"clearProgress": True})["ok"])
        p2 = self._get("/api/progress")
        self.assertFalse(p2["exists"])

        # Real SQLite3 EXPLAIN QUERY PLAN before & after CREATE INDEX
        before = self._post("/api/sql", {"sql": "EXPLAIN ANALYZE SELECT order_id FROM orders WHERE user_id = 42;"})
        self.assertTrue(before["ok"])
        self.assertIn("SCAN orders", json.dumps(before["rows"]))

        idx = self._post("/api/sql", {"sql": "CREATE INDEX idx_orders_user_id ON orders (user_id);"})
        self.assertTrue(idx["ok"])

        after = self._post("/api/sql", {"sql": "EXPLAIN ANALYZE SELECT order_id FROM orders WHERE user_id = 42;"})
        self.assertTrue(after["ok"])
        self.assertIn("USING INDEX idx_orders_user_id", json.dumps(after["rows"]))

        # Live logs recorded
        logs = self._get("/api/logs")
        self.assertTrue(logs["ok"])
        self.assertGreaterEqual(len(logs["logs"]), 2)

    def test_real_git_workflow_two_branch_conflict_and_shell_guardrails(self):
        # Security guardrails
        self.assertFalse(self._post("/api/git", {"cmd": "rm -rf /"})["ok"])
        self.assertFalse(self._post("/api/git", {"cmd": "git config --global user.name Evil"})["ok"])
        self.assertFalse(self._post("/api/shell", {"cmd": "ls && whoami"})["ok"])
        self.assertFalse(self._post("/api/shell", {"cmd": "cat ../../secret.txt"})["ok"])

        # Real git clone -> real 2-branch merge conflict -> resolve -> commit -> push
        self.assertTrue(self._post("/api/git", {"cmd": "git clone https://git.local/team/orderflow.git"})["ok"])
        self.assertTrue(self._post("/api/git", {"cmd": "git fetch origin"})["ok"])
        mr = self._post("/api/git", {"cmd": "git merge origin/feature/cart-ai"})
        self.assertFalse(mr["ok"], "Diverging branches should trigger real Git merge conflict")
        self.assertIn("<<<<<<<", mr["conflictFile"])

        # Resolve conflict cleanly in sandbox and finish commit
        resolved = "def add_item(item, items=None):\n    return [*(items or []), item]\n"
        self.assertTrue(self._post("/api/git", {"cmd": "git add src/cart.py", "files": {"src/cart.py": resolved}})["ok"])
        self.assertTrue(self._post("/api/git", {"cmd": 'git commit -m "Resolve cart merge conflict"'})["ok"])

        # Safe sandbox shell ls & grep pipe
        sh = self._post("/api/shell", {"cmd": "ls -l | grep cart.py"})
        self.assertTrue(sh["ok"], sh)
        self.assertIn("src/cart.py", sh["out"])

    def test_real_python_primary_graders_and_10_thread_burst(self):
        # Idiomatic Python unpacking (only real Python understands!) passes cart suite
        ok_cart = self._post(
            "/api/python",
            {"suite": "cart", "files": {"src/cart.py": "def add_item(item, items=None):\n    return [*(items or []), item]\n"}},
        )
        self.assertTrue(ok_cart["ok"], ok_cart)

        # Real SQLi test against SQLite3
        bad_sqli = self._post(
            "/api/python",
            {"suite": "sqli", "files": {"src/user_search.py": 'def search_user_by_email(c, email):\n    return c.execute(f"SELECT id, email FROM users WHERE email = \'{email}\'")\n'}},
        )
        self.assertFalse(bad_sqli["ok"])
        ok_sqli = self._post(
            "/api/python",
            {"suite": "sqli", "files": {"src/user_search.py": 'def search_user_by_email(c, email):\n    return c.execute("SELECT id, email FROM users WHERE email = %s", (email,))\n'}},
        )
        self.assertTrue(ok_sqli["ok"], ok_sqli)

        # Real 10-thread concurrent burst: unfixed double-charges vs fixed 1 charge + 9 replays
        bad_pay = 'PROCESSED_KEYS = {}\ndef charge_order(h, b):\n    k = h.get("Idempotency-Key", "").strip()\n    if not k: return 400, {}\n    return 200, {"ok": True, "charge_id": "chg-" + k}\n'
        good_pay = 'PROCESSED_KEYS = {}\ndef charge_order(h, b):\n    k = h.get("Idempotency-Key", "").strip()\n    if not k: return 400, {}\n    if k in PROCESSED_KEYS: return 200, PROCESSED_KEYS[k]\n    r = {"ok": True, "charge_id": "chg-" + k}\n    PROCESSED_KEYS[k] = r\n    return 200, r\n'
        b_bad = self._post("/api/burst", {"payCode": bad_pay, "key": "pay-9042", "amount": 14900})
        self.assertFalse(b_bad["ok"])
        self.assertEqual(b_bad["chargesCreated"], 10)
        b_good = self._post("/api/burst", {"payCode": good_pay, "key": "pay-9042", "amount": 14900})
        self.assertTrue(b_good["ok"], b_good)
        self.assertEqual(b_good["chargesCreated"], 1)
        self.assertEqual(b_good["replays"], 9)

        # Real Node.js async/await execution (#119)
        n_bad = self._post("/api/node", {"code": "export async function getReceiptSummary(orderId, f) { const o = f(orderId); return { ok: true, status: 200, orderId, totalCents: o.totalCents }; }\n"})
        self.assertFalse(n_bad["ok"])
        n_good = self._post("/api/node", {"code": "export async function getReceiptSummary(orderId, f) { try { const o = await f(orderId); return { ok: true, status: 200, orderId, totalCents: o.totalCents }; } catch (e) { return { ok: false, status: 502 }; } }\n"})
        self.assertTrue(n_good["ok"], n_good)

        # Real Python Redis cache suite (#120)
        r_good = self._post(
            "/api/python",
            {"suite": "redis", "files": {"src/plan_cache.py": 'def get_user_plan(db, redis, user_id):\n    key = f"plan:{user_id}"\n    c = redis.get(key)\n    if c: return c, "HIT"\n    p = db.get_plan(user_id)\n    redis.setex(key, 300, p)\n    return p, "MISS"\ndef upgrade_user_plan(db, redis, user_id, new_plan):\n    db.update_plan(user_id, new_plan)\n    redis.delete(f"plan:{user_id}")\n    return {"ok": True}\n'}},
        )
        self.assertTrue(r_good["ok"], r_good)

    def test_real_loopback_http_cors_ci_and_dsa_runners(self):
        # 1. Real loopback HTTP + CORS (#111)
        c_bad = self._post("/api/http", {
            "mode": "cors",
            "corsCode": 'ALLOWED_ORIGINS = ["http://localhost:3000"]\n',
            "webCode": 'fetch("http://localhost:8081/api/v1/ordres", { method: "POST" })',
            "freePort": 8081,
        })
        self.assertFalse(c_bad["ok"])
        self.assertFalse(c_bad["corsOk"])
        self.assertEqual(c_bad["status"], 404)

        c_good = self._post("/api/http", {
            "mode": "cors",
            "corsCode": 'ALLOWED_ORIGINS = ["http://shop.orderflow.local:3000"]\n',
            "webCode": 'fetch("http://localhost:8081/api/v1/orders", { method: "POST" })',
            "freePort": 8081,
        })
        self.assertTrue(c_good["ok"], c_good)
        self.assertEqual(c_good["status"], 200)
        self.assertEqual(c_good["acao"], "http://shop.orderflow.local:3000")

        # GET rejected with 405; /orders accepted; backtick template vars handled without crashing!
        c_get = self._post("/api/http", {
            "mode": "cors",
            "corsCode": 'ALLOWED_ORIGINS = ["http://shop.orderflow.local:3000"]\n',
            "webCode": 'fetch("http://localhost:8081/api/v1/orders", { method: "GET" })',
            "freePort": 8081,
        })
        self.assertFalse(c_get["ok"])
        self.assertEqual(c_get["status"], 405)

        c_tpl = self._post("/api/http", {
            "mode": "cors",
            "corsCode": 'ALLOWED_ORIGINS = ["http://shop.orderflow.local:3000"]\n',
            "webCode": 'const BASE = `http://localhost:8081`; fetch(`${BASE}/orders`, { method: "POST" })',
            "freePort": 8081,
        })
        self.assertTrue(c_tpl["ok"], c_tpl)

        # 2. Real loopback HTTP POST /orders (#103 / #105) ALSO persists into orderflow.sqlite3!
        o_bad = self._post("/api/http", {"mode": "orders", "expectedToken": "tok-1", "authHeader": "Bearer wrong", "body": "{}"})
        self.assertEqual(o_bad["status"], 401)
        o_good = self._post("/api/http", {
            "mode": "orders", "expectedToken": "tok-1", "authHeader": "Bearer tok-1",
            "body": '{"order_id":"ORD-1","customer":{"id":42,"email":"maya@example.com"}}',
            "expectedOrderId": "ORD-1", "expectedUserId": 42, "expectedEmail": "maya@example.com",
        })
        self.assertTrue(o_good["ok"], o_good)
        self.assertEqual(o_good["status"], 201)
        sql_ord = self._post("/api/sql", {"sql": "SELECT order_id, user_id FROM orders WHERE order_id = 'ORD-1';"})
        self.assertTrue(sql_ord["ok"])
        self.assertEqual(sql_ord["count"], 1)

        # 3. Real isolated subprocess CI runner (#113)
        ci_bad = self._post("/api/ci", {
            "envKey": "SERVICE_TOKEN",
            "ciYaml": "jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n      - run: pip install -r requirements.txt\n      - run: pytest -q\n",
        })
        self.assertFalse(ci_bad["ok"], "CI without SERVICE_TOKEN should fail with KeyError")

        ci_good = self._post("/api/ci", {
            "envKey": "SERVICE_TOKEN",
            "ciYaml": "jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n      - run: pip install -r requirements.txt\n      - run: pytest -q\n        env:\n          SERVICE_TOKEN: ci-local-token\n",
        })
        self.assertTrue(ci_good["ok"], ci_good)

        # 4. Real Python DSA unittest suite (dedupe_events + binary search)
        d_bad = self._post("/api/python", {"suite": "dsa", "ctx": {"problemId": "dedupe_events"}, "files": {"src/solution.py": "def dedupe_events(events): return list(set(events))\n"}})
        self.assertFalse(d_bad["ok"], "Unordered set should fail or test should catch bad order/dup")
        d_good = self._post("/api/python", {"suite": "dsa", "ctx": {"problemId": "dedupe_events"}, "files": {"src/solution.py": "def dedupe_events(events):\n    seen = set()\n    out = []\n    for e in events:\n        if e not in seen:\n            seen.add(e)\n            out.append(e)\n    return out\n"}})
        self.assertTrue(d_good["ok"], d_good)

        b_good = self._post("/api/python", {"suite": "dsa", "ctx": {"problemId": "find_first_bad_commit"}, "files": {"src/solution.py": "def find_first_bad_commit(n, is_bad):\n    lo, hi = 1, n\n    while lo < hi:\n        mid = (lo + hi) // 2\n        if is_bad(mid): hi = mid\n        else: lo = mid + 1\n    return lo\n"}})
        self.assertTrue(b_good["ok"], b_good)

        # 5. Four new DSA patterns (Two Pointers, Tree DFS, Heap Top-K, 1D DP)
        tp_good = self._post("/api/python", {"suite": "dsa", "ctx": {"problemId": "two_sum_sorted"}, "files": {"src/solution.py": "def two_sum_sorted(nums, target):\n    l, r = 0, len(nums) - 1\n    while l < r:\n        s = nums[l] + nums[r]\n        if s == target: return [l, r]\n        if s < target: l += 1\n        else: r -= 1\n    return []\n"}})
        self.assertTrue(tp_good["ok"], tp_good)
        tr_good = self._post("/api/python", {"suite": "dsa", "ctx": {"problemId": "tree_total_size"}, "files": {"src/solution.py": "def tree_total_size(node):\n    if not node: return 0\n    return node['size'] + sum(tree_total_size(c) for c in node.get('children', []))\n"}})
        self.assertTrue(tr_good["ok"], tr_good)
        hp_good = self._post("/api/python", {"suite": "dsa", "ctx": {"problemId": "top_k_slowest"}, "files": {"src/solution.py": "import heapq\ndef top_k_slowest(logs, k):\n    if k <= 0: return []\n    return [ep for ep, _ in heapq.nlargest(k, logs, key=lambda x: x[1])]\n"}})
        self.assertTrue(hp_good["ok"], hp_good)
        dp_good = self._post("/api/python", {"suite": "dsa", "ctx": {"problemId": "max_job_throughput"}, "files": {"src/solution.py": "def max_job_throughput(jobs):\n    prev2, prev1 = 0, 0\n    for j in jobs:\n        prev2, prev1 = prev1, max(prev1, prev2 + j)\n    return prev1\n"}})
        self.assertTrue(dp_good["ok"], dp_good)

        # 6. Real Node.js React (#122), Express (#123), and Real SQLite3 Migration (#124)
        rx_bad = self._post("/api/node", {"suite": "react", "code": "export function createCartPanel(R,f){const{useState,useEffect}=R;return function(){const[a,s]=useState([]);useEffect(()=>{f().then(s);});return{items:a,addItem:x=>{a.push(x);s(a);}};};}\n"})
        self.assertFalse(rx_bad["ok"])
        rx_good = self._post("/api/node", {"suite": "react", "code": "export function createCartPanel(R,f){const{useState,useEffect}=R;return function(){const[a,s]=useState([]);useEffect(()=>{f().then(s);},[]);return{items:a,addItem:x=>s(p=>[...p,x])};};}\n"})
        self.assertTrue(rx_good["ok"], rx_good)

        mw_bad = self._post("/api/node", {"suite": "express", "code": "export function requireAuth(q,s,n){if(!q.headers.authorization){s.status(401).json({});}q.user={id:42};n();} export function buildOrdersApp(a,j){a.use(j);a.use(requireAuth);a.post('/api/orders',(q,s)=>s.status(201).json({item:q.body.item,user:q.user.id}));return a;}\n"})
        self.assertFalse(mw_bad["ok"])
        mw_good = self._post("/api/node", {"suite": "express", "code": "export function requireAuth(q,s,n){if(!q.headers.authorization){return s.status(401).json({});}q.user={id:42};n();} export function buildOrdersApp(a,j){a.use(j);a.use(requireAuth);a.post('/api/orders',(q,s)=>s.status(201).json({item:q.body.item,user:q.user.id}));return a;}\n"})
        self.assertTrue(mw_good["ok"], mw_good)

        mg_bad = self._post("/api/migration", {"sql": "ALTER TABLE users ADD COLUMN phone TEXT NOT NULL;"})
        self.assertFalse(mg_bad["ok"])
        mg_good = self._post("/api/migration", {"sql": "ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT '';"})
        self.assertTrue(mg_good["ok"], mg_good)

        # 7. Real Node 24 native TypeScript execution (#125)
        ts_bad = self._post("/api/node", {"suite": "typescript", "code": 'export interface Discount{percent:number;} export type OrderInput={id:string;status:"paid";subtotalCents:number;discount?:Discount}|{id:string;status:"refunded";refundedAt:string}|{id:string;status:"pending"}; export function netPaidCents(order: any): number { return 0; }\n'})
        self.assertFalse(ts_bad["ok"])
        ts_bad_ret = self._post("/api/node", {"suite": "typescript", "code": 'export interface Discount{percent:number;} export type OrderInput={id:string;status:"paid";subtotalCents:number;discount?:Discount}|{id:string;status:"refunded";refundedAt:string}|{id:string;status:"pending"}; export function netPaidCents(order: OrderInput): string { if (order.status !== "paid") return 0; return Math.round(order.subtotalCents * (1 - (order.discount?.percent ?? 0) / 100)); }\n'})
        self.assertFalse(ts_bad_ret["ok"])
        ts_good = self._post("/api/node", {"suite": "typescript", "code": 'export interface Discount{percent:number;} export type OrderInput={id:string;status:"paid";subtotalCents:number;discount?:Discount}|{id:string;status:"refunded";refundedAt:string}|{id:string;status:"pending"}; export const netPaidCents = (order: OrderInput): number => { if (order.status !== "paid") return 0; const pct = order.discount?.percent ?? 0; return Math.round(order.subtotalCents * (1 - pct / 100)); };\n'})
        self.assertTrue(ts_good["ok"], ts_good)

    def test_adversarial_bridge_hardening(self):
        # 1. /api/burst rejects overwriting PROCESSED_KEYS without checking cache first!
        overwrite_pay = 'PROCESSED_KEYS = {}\ndef charge_order(h, b):\n    k = h.get("Idempotency-Key", "").strip()\n    if not k: return 400, {}\n    r = {"ok": True, "charge_id": "chg-new-" + k}\n    PROCESSED_KEYS[k] = r\n    return 200, r\n'
        self.assertFalse(self._post("/api/burst", {"payCode": overwrite_pay, "key": "pay-1", "amount": 14900})["ok"])

        # 2. /api/ci passes env: BEFORE run: pytest -q, rejects echo stubs, and fails on broken cart.py syntax!
        ci_env_before = "jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n      - run: pip install -r requirements.txt\n      - name: Run tests\n        env:\n          SERVICE_TOKEN: ci-test\n        run: pytest -q\n"
        self.assertTrue(self._post("/api/ci", {"envKey": "SERVICE_TOKEN", "ciYaml": ci_env_before})["ok"])
        ci_echo = "jobs:\n  test:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n      - env:\n          SERVICE_TOKEN: ci-test\n        run: |\n          echo pip install -r requirements.txt\n          echo pytest -q\n"
        self.assertFalse(self._post("/api/ci", {"envKey": "SERVICE_TOKEN", "ciYaml": ci_echo})["ok"])
        self.assertFalse(self._post("/api/ci", {"envKey": "SERVICE_TOKEN", "ciYaml": ci_env_before, "cartPy": "def broken(:\n"})["ok"])

        # 3. /api/migration allows harmless comment & blocks UPDATE users SET email = NULL
        self.assertTrue(self._post("/api/migration", {"sql": "-- never DROP TABLE users\nALTER TABLE users ADD COLUMN phone TEXT DEFAULT '';"})["ok"])
        self.assertFalse(self._post("/api/migration", {"sql": "ALTER TABLE users ADD COLUMN phone TEXT; UPDATE users SET email = NULL;"})["ok"])

        # 4. /api/python catches #107 wrong test assertions, #109 403 order leak, #114 %(email)s, #118 exp==now & bad tests
        self.assertFalse(self._post("/api/python", {"suite": "cart", "files": {"src/cart.py": "def add_item(item, items=None):\n    return [*(items or []), item]\n", "tests/test_cart.py": "from cart import add_item\ndef test_wrong():\n    assert add_item('sku-1') == ['WRONG']\n"}})["ok"])
        self.assertFalse(self._post("/api/python", {"suite": "authz", "files": {"src/orders_get.py": "def get_order(h, oid):\n    if not h: return 401, {}\n    if oid == 99999: return 404, {}\n    return 403, {'id': oid, 'user_id': 87, 'item': 'Pro Keyboard'}\n"}})["ok"])
        self.assertTrue(self._post("/api/python", {"suite": "sqli", "files": {"src/user_search.py": 'def search_user_by_email(c, email):\n    return c.execute("SELECT id, email FROM users WHERE email = %(email)s", {"email": email})\n'}})["ok"])
        self.assertFalse(self._post("/api/python", {"suite": "multifile", "files": {"src/auth.py": "def verify_jwt_claims(c, now):\n    if not c or not c.get('sub') or c.get('exp', 0) < now: return 401, {}\n    return 200, c\n", "src/orders_repo.py": "def list_orders_page(r, c=0, l=2): return [x for x in r if x['id'] > c][:l]\n"}})["ok"])

        # 5. /api/sql auto-syncs Shift #2 users and rollback resetOnly
        shift2_seed = {"users": [{"id": 54, "email": "elena@example.com", "locked": True}], "subscriptions": [{"user_id": 54, "plan": "pro", "status": "active"}], "orders": []}
        s2 = self._post("/api/sql", {"sql": "SELECT id, email FROM users WHERE email = 'elena@example.com';", "seed": shift2_seed})
        self.assertTrue(s2["ok"] and s2["count"] == 1, s2)
        self.assertTrue(self._post("/api/sql", {"resetOnly": True, "seed": shift2_seed})["ok"])

        # 6. /api/node catches #119 hardcoding, #122 items.push+spread, #123 route-level middleware
        self.assertFalse(self._post("/api/node", {"suite": "async", "code": "export async function getReceiptSummary() { return { ok: true, status: 200, orderId: 'O-901', totalCents: 14900 }; }\n"})["ok"])
        self.assertFalse(self._post("/api/node", {"suite": "react", "code": "export function createCartPanel(R,f){const{useState,useEffect}=R;return function(){const[a,s]=useState([]);useEffect(()=>{f().then(s);},[]);return{items:a,addItem:x=>{a.push(x);s([...a]);}};};}\n"})["ok"])
        self.assertTrue(self._post("/api/node", {"suite": "express", "code": "export function requireAuth(q,s,n){if(!q.headers.authorization)return s.status(401).json({});q.user={id:42};n();} export function buildOrdersApp(a,j){a.post('/api/orders',j,requireAuth,(q,s)=>s.status(201).json({item:q.body.item,user:q.user.id}));return a;}\n"})["ok"])

    def test_r2_evaluator_integrity_regressions(self):
        # 1. PAYMENT CONCURRENCY: race-producing time.sleep(0.05) MUST FAIL (10 debits/writes, never falsely 1 charge + 9 replays!)
        racy_pay = (
            "import time\n"
            "PROCESSED_KEYS = {}\n"
            "def charge_order(headers, body):\n"
            "    key = headers.get('Idempotency-Key', '').strip()\n"
            "    if not key: return 400, {'error': 'missing'}\n"
            "    if key in PROCESSED_KEYS:\n"
            "        return 200, PROCESSED_KEYS[key]\n"
            "    time.sleep(0.05)\n"
            "    receipt = {'ok': True, 'charge_id': 'chg-' + key[:6], 'amount_cents': body.get('amount_cents', 14900)}\n"
            "    PROCESSED_KEYS[key] = receipt\n"
            "    return 200, receipt\n"
        )
        racy_res = self._post("/api/burst", {"payCode": racy_pay, "key": "pay-race", "amount": 14900})
        self.assertFalse(racy_res["ok"], f"Racy sleep payment must fail: {racy_res}")
        self.assertGreater(racy_res["burstWrites"], 1)
        self.assertGreater(racy_res["chargesCreated"], 1)

        # Positive idiomatic concurrent fix: threading.Lock protects check + sleep + charge -> 1 write, 1 charge, 9 replays!
        locked_pay = (
            "import threading, time\n"
            "PROCESSED_KEYS = {}\n"
            "LOCK = threading.Lock()\n"
            "def charge_order(headers, body):\n"
            "    key = headers.get('Idempotency-Key', '').strip()\n"
            "    if not key: return 400, {'error': 'missing'}\n"
            "    with LOCK:\n"
            "        if key in PROCESSED_KEYS:\n"
            "            return 200, PROCESSED_KEYS[key]\n"
            "        time.sleep(0.02)\n"
            "        receipt = {'ok': True, 'charge_id': 'chg-' + key[:6], 'amount_cents': body.get('amount_cents', 14900)}\n"
            "        PROCESSED_KEYS[key] = receipt\n"
            "        return 200, receipt\n"
        )
        locked_res = self._post("/api/burst", {"payCode": locked_pay, "key": "pay-locked", "amount": 14900})
        self.assertTrue(locked_res["ok"], locked_res)
        self.assertEqual(locked_res["burstWrites"], 1)
        self.assertEqual(locked_res["chargesCreated"], 1)
        self.assertEqual(locked_res["replays"], 9)
        self.assertTrue(locked_res["identicalReceipts"])

        # 2. SQLITE AUTHORITY: UPDATE ... RETURNING * commits persistently; subscriptions preserved on rollback/reseed; HTTP status agrees
        shift1_seed = {
            "users": [{"id": 42, "email": "maya@example.com", "locked": True}, {"id": 87, "email": "leo@example.com", "locked": False}],
            "subscriptions": [{"user_id": 42, "plan": "pro", "status": "active"}],
            "orders": [{"order_id": "A-099", "user_id": 42, "status": "paid"}],
        }
        self.assertTrue(self._post("/api/sql", {"resetOnly": True, "seed": shift1_seed})["ok"])
        # Verify subscriptions survived rollback/reseed!
        sub_check = self._post("/api/sql", {"sql": "SELECT u.id, s.plan FROM users u JOIN subscriptions s ON s.user_id = u.id WHERE u.id = 42;"})
        self.assertTrue(sub_check["ok"] and sub_check["count"] == 1, sub_check)
        # UPDATE ... RETURNING * must commit so subsequent SELECT sees locked = 0!
        upd_ret = self._post("/api/sql", {"sql": "UPDATE users SET locked = 0 WHERE id = 42 RETURNING id, locked;"})
        self.assertTrue(upd_ret["ok"] and upd_ret["count"] == 1 and upd_ret["committed"], upd_ret)
        after_ret = self._post("/api/sql", {"sql": "SELECT locked FROM users WHERE id = 42;"})
        self.assertEqual(after_ret["rows"][0]["locked"], 0, "UPDATE ... RETURNING must persist after connection close!")
        # HTTP-created #103 order stores status='created' (matching browser engine) and #105 stores status='queued'
        h103 = self._post("/api/http", {
            "mode": "orders", "body": '{"order_id":"ORD-103","customer":{"id":42,"email":"maya@example.com"}}',
            "expectedOrderId": "ORD-103", "expectedUserId": 42, "expectedEmail": "maya@example.com", "orderStatus": "created",
        })
        self.assertTrue(h103["ok"] and h103["status"] == 201, h103)
        q103 = self._post("/api/sql", {"sql": "SELECT status FROM orders WHERE order_id = 'ORD-103';"})
        self.assertEqual(q103["rows"][0]["status"], "created")
        h105 = self._post("/api/http", {
            "mode": "orders", "expectedToken": "tok-105", "authHeader": "Bearer tok-105",
            "body": '{"order_id":"ORD-105","customer":{"id":42,"email":"maya@example.com"}}',
            "orderStatus": "queued",
        })
        self.assertTrue(h105["ok"] and h105["status"] == 200, h105)
        q105 = self._post("/api/sql", {"sql": "SELECT status FROM orders WHERE order_id = 'ORD-105';"})
        self.assertEqual(q105["rows"][0]["status"], "queued")

        # 6. CI: reject pytest BEFORE pip install within a SINGLE multiline run: | step (and pass when ordered properly)
        ci_rev_multiline = (
            "jobs:\n  test:\n    steps:\n"
            "      - uses: actions/checkout@v4\n"
            "      - uses: actions/setup-python@v5\n"
            "      - env:\n          SERVICE_TOKEN: ci-test\n"
            "        run: |\n"
            "          pytest -q\n"
            "          pip install -r requirements.txt\n"
        )
        self.assertFalse(self._post("/api/ci", {"envKey": "SERVICE_TOKEN", "ciYaml": ci_rev_multiline})["ok"])
        ci_ok_multiline = (
            "jobs:\n  test:\n    steps:\n"
            "      - uses: actions/checkout@v4\n"
            "      - uses: actions/setup-python@v5\n"
            "      - env:\n          SERVICE_TOKEN: ci-test\n"
            "        run: |\n"
            "          pip install -r requirements.txt\n"
            "          pytest -q\n"
        )
        self.assertTrue(self._post("/api/ci", {"envKey": "SERVICE_TOKEN", "ciYaml": ci_ok_multiline})["ok"])

        # 7. MULTIFILE TESTS: legitimate ID 999 + 403/404 assertions PASS; weak tests that don't catch regressions FAIL!
        good_auth = "def verify_jwt_claims(c, now):\n    if not c or not c.get('sub') or not c.get('exp') or c['exp'] <= now:\n        return 401, {'error': 'expired'}\n    return 200, c\n"
        good_repo = "def list_orders_page(rows, cursor=0, limit=2):\n    return [r for r in rows if r['id'] > cursor][:limit]\n"
        legit_999_tests = (
            "from auth import verify_jwt_claims\n"
            "from orders_repo import list_orders_page\n"
            "def test_jwt_and_cursor_with_999():\n"
            "    st, _ = verify_jwt_claims({'sub': 999, 'exp': 500}, 1000)\n"
            "    assert st == 401 and st not in (403, 404)\n"
            "    rows = [{'id': 998}, {'id': 999}, {'id': 1000}]\n"
            "    assert [r['id'] for r in list_orders_page(rows, 998, 2)] == [999, 1000]\n"
        )
        mf_ok = self._post("/api/python", {"suite": "multifile", "files": {"src/auth.py": good_auth, "src/orders_repo.py": good_repo, "tests/test_orders_api.py": legit_999_tests}})
        self.assertTrue(mf_ok["ok"], mf_ok)
        weak_tests = (
            "from auth import verify_jwt_claims\n"
            "def test_weak():\n"
            "    assert verify_jwt_claims({'sub': 42, 'exp': 2000}, 1000)[0] == 200\n"
        )
        mf_weak = self._post("/api/python", {"suite": "multifile", "files": {"src/auth.py": good_auth, "src/orders_repo.py": good_repo, "tests/test_orders_api.py": weak_tests}})
        self.assertFalse(mf_weak["ok"], "Weak multifile tests must be rejected by mutation check")


if __name__ == "__main__":
    unittest.main()
