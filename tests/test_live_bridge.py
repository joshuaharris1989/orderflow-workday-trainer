"""Integration tests for scripts/live_bridge.py (real Git, Python, SQLite3 & security guardrails)."""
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
        live_bridge.init_sandbox(cls.sandbox, force=True)
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), live_bridge.make_handler(cls.sandbox))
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

    def test_health_and_real_sqlite_and_index_plan(self):
        h = self._get("/api/health")
        self.assertTrue(h["ok"])
        self.assertEqual(h["mode"], "live")
        self.assertTrue(h["git"])

        # Real SQLite3 EXPLAIN QUERY PLAN before & after CREATE INDEX
        before = self._post("/api/sql", {"sql": "EXPLAIN ANALYZE SELECT order_id FROM orders WHERE user_id = 42;"})
        self.assertTrue(before["ok"])
        self.assertIn("SCAN orders", json.dumps(before["rows"]))

        idx = self._post("/api/sql", {"sql": "CREATE INDEX idx_orders_user_id ON orders (user_id);"})
        self.assertTrue(idx["ok"])

        after = self._post("/api/sql", {"sql": "EXPLAIN ANALYZE SELECT order_id FROM orders WHERE user_id = 42;"})
        self.assertTrue(after["ok"])
        self.assertIn("USING INDEX idx_orders_user_id", json.dumps(after["rows"]))

    def test_real_git_workflow_and_security_guardrails(self):
        # Reject non-git and disallowed subcommands
        bad = self._post("/api/git", {"cmd": "rm -rf /"})
        self.assertFalse(bad["ok"])
        bad_sub = self._post("/api/git", {"cmd": "git config --global user.name Evil"})
        self.assertFalse(bad_sub["ok"])

        # Real git clone -> switch -c -> add -> commit -> push against bare origin.git
        c1 = self._post("/api/git", {"cmd": "git clone https://git.local/team/orderflow.git"})
        self.assertTrue(c1["ok"], c1)
        c2 = self._post("/api/git", {"cmd": "git switch -c fix/orders"})
        self.assertTrue(c2["ok"], c2)
        c3 = self._post(
            "/api/git",
            {
                "cmd": "git add Dockerfile",
                "files": {"Dockerfile": "FROM python:3.12-slim\nWORKDIR /app\nCOPY . .\nCMD [\"python\", \"src/routes.py\"]\n"},
            },
        )
        self.assertTrue(c3["ok"], c3)
        c4 = self._post("/api/git", {"cmd": 'git commit -m "Add API Dockerfile"'})
        self.assertTrue(c4["ok"], c4)
        c5 = self._post("/api/git", {"cmd": "git push -u origin fix/orders"})
        self.assertTrue(c5["ok"], c5)

    def test_real_python_execution_fail_and_pass(self):
        # Buggy mutable default fails real Python unittest
        fail_r = self._post(
            "/api/python",
            {"suite": "cart", "files": {"src/cart.py": "def add_item(item, items=[]):\n    items.append(item)\n    return items\n"}},
        )
        self.assertFalse(fail_r["ok"])
        self.assertIn("AssertionError", fail_r["out"])

        # Fixed cart.py passes real Python unittest
        pass_r = self._post(
            "/api/python",
            {
                "suite": "cart",
                "files": {"src/cart.py": "def add_item(item, items=None):\n    if items is None:\n        items = []\n    items.append(item)\n    return items\n"},
            },
        )
        self.assertTrue(pass_r["ok"], pass_r)


if __name__ == "__main__":
    unittest.main()
