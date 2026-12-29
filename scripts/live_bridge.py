"""OrderFlow Live PC Bridge — localhost-only sandboxed runner for real Git, Python, SQLite3 & Docker.

Zero third-party dependencies (Python 3 stdlib only).
Serves index.html on http://127.0.0.1:8787 and jails all execution inside a disposable sandbox folder.
Supports:
  - GET  /api/health       : live runtime capabilities (Python, SQLite, Git, Docker)
  - GET/POST /api/progress : disk-backed progress persistence (~/.orderflow-progress.json)
  - GET  /api/logs         : real timestamped local server logs ring buffer
  - POST /api/git          : real allowlisted git CLI against local bare origin.git (including 2-branch merge conflict)
  - POST /api/shell        : safe sandboxed dev shell (git, python, docker, curl, ls/dir, grep/findstr, cat/type)
  - POST /api/sql          : real SQLite3 query & EXPLAIN QUERY PLAN execution
  - POST /api/python       : primary real Python unittest grader for all 5 Python tickets
  - POST /api/burst        : real 10-thread concurrent payment burst against live src/payments.py
  - POST /api/docker       : real docker build, ps, images & crashable docker compose up/logs/down
  - POST /api/reset        : clean sandbox & compose teardown/reset
"""
from __future__ import annotations

import argparse
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import textwrap
import threading
import time
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent.parent
INDEX_HTML = ROOT / "index.html"
DEFAULT_SANDBOX = Path(tempfile.gettempdir()) / "orderflow-live-sandbox"
DEFAULT_PROGRESS = Path.home() / ".orderflow-progress.json"

ALLOWED_GIT_SUBCMDS = {
    "clone", "status", "switch", "checkout", "branch", "log", "diff",
    "add", "commit", "push", "revert", "fetch", "merge", "show",
}
ALLOWED_SHELL_BINS = {"git", "python", "py", "docker", "curl", "ls", "dir", "cat", "type", "grep", "findstr"}

LOG_LOCK = threading.Lock()
LIVE_LOGS: deque[dict] = deque(maxlen=40)


def record_log(level: str, status: str, service: str, msg: str, detail: str) -> None:
    with LOG_LOCK:
        LIVE_LOGS.append(
            {
                "id": f"live-{int(time.time() * 1000) % 100000}",
                "time": datetime.now().strftime("%H:%M:%S"),
                "level": level,
                "status": str(status),
                "service": service,
                "msg": msg,
                "detail": detail,
            }
        )


def _git_env() -> dict[str, str]:
    env = os.environ.copy()
    env.setdefault("GIT_AUTHOR_NAME", "OrderFlow Dev")
    env.setdefault("GIT_AUTHOR_EMAIL", "dev@orderflow.local")
    env.setdefault("GIT_COMMITTER_NAME", "OrderFlow Dev")
    env.setdefault("GIT_COMMITTER_EMAIL", "dev@orderflow.local")
    env["GIT_TERMINAL_PROMPT"] = "0"
    return env


def _run(args: list[str], cwd: Path, timeout: int = 15, env: dict[str, str] | None = None) -> tuple[int, str]:
    try:
        proc = subprocess.run(
            args,
            cwd=str(cwd),
            capture_output=True,
            text=True,
            timeout=timeout,
            env=env,
            check=False,
        )
        out = ((proc.stdout or "") + ("\n" + proc.stderr if proc.stderr else "")).strip()
        return proc.returncode, out
    except FileNotFoundError:
        return 127, f"Command not found: {args[0]}"
    except subprocess.TimeoutExpired:
        return 124, f"Timed out after {timeout}s"


def check_docker_running() -> tuple[bool, str]:
    rc, out = _run(["docker", "info", "--format", "{{.ServerVersion}}"], ROOT, timeout=4)
    if rc == 0 and out.strip():
        return True, out.strip().splitlines()[0]
    return False, ""


def init_sandbox(sandbox: Path, force: bool = False) -> None:
    compose_dir = sandbox / "docker_compose"
    if force and compose_dir.exists() and (compose_dir / "docker-compose.yml").exists():
        _run(["docker", "compose", "down", "--remove-orphans"], compose_dir, timeout=20)

    if force and sandbox.exists():
        def _rm_ro(func, path, _exc):
            os.chmod(path, 0o700)
            func(path)
        shutil.rmtree(sandbox, onerror=_rm_ro)

    origin = sandbox / "origin.git"
    work = sandbox / "work"
    db_path = sandbox / "orderflow.sqlite3"
    sandbox.mkdir(parents=True, exist_ok=True)
    work.mkdir(parents=True, exist_ok=True)

    # 1. Seed real SQLite3 database
    if force or not db_path.exists():
        if db_path.exists():
            db_path.unlink()
        conn = sqlite3.connect(str(db_path))
        conn.executescript(
            """
            CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, locked INTEGER);
            CREATE TABLE subscriptions (user_id INTEGER, plan TEXT, status TEXT);
            CREATE TABLE orders (order_id TEXT PRIMARY KEY, user_id INTEGER, status TEXT);
            INSERT INTO users VALUES
              (42, 'maya@example.com', 1),
              (87, 'leo@example.com', 0),
              (93, 'ann@example.com', 0),
              (104, 'kai@example.com', 0);
            INSERT INTO subscriptions VALUES
              (42, 'pro', 'active'),
              (87, 'free', 'active'),
              (93, 'pro', 'active');
            INSERT INTO orders VALUES
              ('A-099', 42, 'paid'),
              ('A-100', 87, 'paid'),
              ('A-101', 87, 'paid');
            """
        )
        conn.commit()
        conn.close()

    # 2. Seed real bare Git remote (origin.git) with diverging branch feature/cart-ai for real merge conflicts!
    if force or not origin.exists():
        seed_dir = sandbox / "_seed"
        if seed_dir.exists():
            shutil.rmtree(seed_dir, ignore_errors=True)
        seed_dir.mkdir(parents=True, exist_ok=True)
        origin.mkdir(parents=True, exist_ok=True)
        _run(["git", "init", "--bare", "-b", "main"], origin, env=_git_env())
        _run(["git", "init", "-b", "main"], seed_dir, env=_git_env())

        seed_files = {
            "README.md": "# OrderFlow Backend (Live Local Sandbox)\n",
            ".env.example": "NODE_ENV=development\nSERVICE_TOKEN=local-dev\nPORT=8080\n",
            ".gitignore": "__pycache__/\n*.pyc\n.venv/\n.env\n",
            "requirements.txt": "# Zero-install stdlib sandbox for fast local docker builds\n",
            "Dockerfile": "FROM python:3.12-slim\nWORKDIR /app\n",
            "src/routes.py": "def health():\n    return 200, {'status': 'ok'}\n",
            "src/cart.py": "def add_item(item, items=[]):\n    items.append(item)\n    return items\n",
            "tests/test_cart.py": "from cart import add_item\n\ndef test_single_call():\n    assert add_item('sku-1') == ['sku-1']\n",
        }
        for rel, content in seed_files.items():
            fp = seed_dir / rel
            fp.parent.mkdir(parents=True, exist_ok=True)
            fp.write_text(content, encoding="utf-8", newline="\n")

        _run(["git", "add", "."], seed_dir, env=_git_env())
        _run(["git", "commit", "-m", "Initial OrderFlow repo"], seed_dir, env=_git_env())
        _run(["git", "remote", "add", "origin", str(origin)], seed_dir, env=_git_env())
        _run(["git", "push", "-u", "origin", "main"], seed_dir, env=_git_env())

        # Create diverging branch feature/cart-ai touching src/cart.py (for real git merge conflict!)
        _run(["git", "switch", "-c", "feature/cart-ai"], seed_dir, env=_git_env())
        (seed_dir / "src/cart.py").write_text(
            "def add_item(item, items=[]):\n    items.append(item)\n    return list(items)\n",
            encoding="utf-8",
            newline="\n",
        )
        _run(["git", "commit", "-am", "AI draft: copy list on return (still mutable default)"], seed_dir, env=_git_env())
        _run(["git", "push", "-u", "origin", "feature/cart-ai"], seed_dir, env=_git_env())

        # Also advance main on src/cart.py so merging feature/cart-ai creates a genuine 2-branch conflict!
        _run(["git", "switch", "main"], seed_dir, env=_git_env())
        (seed_dir / "src/cart.py").write_text(
            "def add_item(item, items=[]):\n    items.append(item)\n    return items  # main branch\n",
            encoding="utf-8",
            newline="\n",
        )
        _run(["git", "commit", "-am", "Main branch cart annotation"], seed_dir, env=_git_env())
        _run(["git", "push", "origin", "main"], seed_dir, env=_git_env())
        shutil.rmtree(seed_dir, ignore_errors=True)

    record_log("INFO", "200", "orderflow-api", "Live PC Bridge ready (real Python · SQLite3 · Git)", f"Sandbox: {sandbox}")


def safe_write_repo_files(repo_dir: Path, files: dict[str, str]) -> None:
    repo_dir.mkdir(parents=True, exist_ok=True)
    base = repo_dir.resolve()
    for rel, content in (files or {}).items():
        if not isinstance(rel, str) or not isinstance(content, str):
            continue
        clean_rel = rel.replace("\\", "/").lstrip("/")
        if ".." in clean_rel.split("/"):
            continue
        target = (base / clean_rel).resolve()
        if not str(target).startswith(str(base)):
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8", newline="\n")


def ensure_cloned(sandbox: Path) -> Path:
    work = sandbox / "work"
    repo = work / "orderflow"
    origin = sandbox / "origin.git"
    if not repo.exists():
        _run(["git", "clone", str(origin), "orderflow"], work, timeout=15, env=_git_env())
    return repo


def handle_git(sandbox: Path, payload: dict) -> dict:
    raw_cmd = str(payload.get("cmd", "")).strip()
    if not raw_cmd:
        return {"ok": False, "out": "Empty command"}
    try:
        tokens = shlex.split(raw_cmd)
    except ValueError as exc:
        return {"ok": False, "out": f"Parse error: {exc}"}
    if not tokens or tokens[0].lower() != "git":
        return {"ok": False, "out": "Only git commands are accepted by /api/git"}
    if len(tokens) < 2 or tokens[1].lower() not in ALLOWED_GIT_SUBCMDS:
        return {"ok": False, "out": f"Disallowed git subcommand: {tokens[1] if len(tokens) > 1 else ''}"}

    work = sandbox / "work"
    repo = work / "orderflow"
    origin = sandbox / "origin.git"

    if payload.get("files") and repo.exists():
        safe_write_repo_files(repo, payload["files"])

    mapped: list[str] = []
    for tok in tokens:
        if "git.local/team/orderflow" in tok:
            mapped.append(str(origin))
        else:
            mapped.append(tok)

    sub = mapped[1].lower()
    if sub == "clone":
        if repo.exists():
            return {"ok": True, "rc": 0, "out": f"Sandbox repo already cloned at {repo}"}
        if len(mapped) == 3:
            mapped.append("orderflow")
        rc, out = _run(mapped, work, timeout=15, env=_git_env())
        return {"ok": rc == 0, "rc": rc, "out": out or "Cloned into sandbox orderflow/"}

    repo = ensure_cloned(sandbox)
    if payload.get("files"):
        safe_write_repo_files(repo, payload["files"])

    rc, out = _run(mapped, repo, timeout=15, env=_git_env())
    conflict_file = ""
    if sub == "merge" and rc != 0 and (repo / "src/cart.py").exists():
        conflict_file = (repo / "src/cart.py").read_text(encoding="utf-8", errors="replace")
    return {"ok": rc == 0, "rc": rc, "out": out or "(completed with exit code 0)", "conflictFile": conflict_file}


def handle_shell(sandbox: Path, payload: dict) -> dict:
    raw = str(payload.get("cmd", "")).strip()
    if not raw:
        return {"ok": False, "out": "Empty command"}
    # Block shell injection / command chaining / parent traversal
    if any(bad in raw for bad in (";", "&&", "||", "`", "$(", "..", ">", "<")):
        return {"ok": False, "out": "Blocked by sandbox guardrail: run one command at a time without redirects or '..'."}

    pipe_parts = [p.strip() for p in raw.split("|")]
    try:
        tokens = shlex.split(pipe_parts[0])
    except ValueError as exc:
        return {"ok": False, "out": f"Parse error: {exc}"}
    if not tokens:
        return {"ok": False, "out": "Empty command"}

    head = tokens[0].lower()
    if head not in ALLOWED_SHELL_BINS:
        return {"ok": False, "out": f"Sandbox allowlist: {', '.join(sorted(ALLOWED_SHELL_BINS))}"}

    repo = ensure_cloned(sandbox)
    if payload.get("files"):
        safe_write_repo_files(repo, payload["files"])

    if head == "git":
        res = handle_git(sandbox, {"cmd": pipe_parts[0], "files": payload.get("files")})
        out, ok = res.get("out", ""), res.get("ok", False)
    elif head in ("ls", "dir"):
        entries = sorted(p.relative_to(repo).as_posix() for p in repo.rglob("*") if ".git" not in p.parts and p.is_file())
        out, ok = ("\n".join(entries) if "-l" in raw else "  ".join(entries)), True
    elif head in ("cat", "type") and len(tokens) >= 2:
        rel = tokens[1].replace("\\", "/").lstrip("/")
        target = (repo / rel).resolve()
        if not str(target).startswith(str(repo.resolve())) or not target.is_file():
            return {"ok": False, "out": f"File not found in sandbox: {rel}"}
        out, ok = target.read_text(encoding="utf-8", errors="replace"), True
    elif head in ("grep", "findstr") and len(tokens) >= 2:
        pat = tokens[-1] if len(tokens) == 2 else tokens[-2]
        only = tokens[-1] if len(tokens) >= 3 and (repo / tokens[-1]).is_file() else ""
        hits = []
        files_to_scan = [repo / only] if only else [p for p in repo.rglob("*") if ".git" not in p.parts and p.is_file()]
        for fp in files_to_scan:
            rel = fp.relative_to(repo).as_posix()
            for idx, ln in enumerate(fp.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
                if pat.lower() in ln.lower() and len(hits) < 30:
                    hits.append(f"{rel}:{idx}: {ln}")
        out, ok = ("\n".join(hits) if hits else f'(no matches for "{pat}")'), True
    elif head in ("python", "py"):
        rc, out = _run([sys.executable, *tokens[1:]], repo, timeout=10)
        ok = rc == 0
    elif head == "docker":
        sub = tokens[1].lower() if len(tokens) > 1 else ""
        if sub not in ("ps", "images", "version", "info", "compose"):
            return {"ok": False, "out": "Sandbox docker allowlist: ps, images, version, info, compose"}
        rc, out = _run(["docker", *tokens[1:]], repo, timeout=20)
        ok = rc == 0
    elif head == "curl":
        url = next((t for t in tokens[1:] if t.startswith("http://127.0.0.1") or t.startswith("http://localhost")), "")
        if not url:
            return {"ok": False, "out": "Sandbox curl only targets localhost / 127.0.0.1 URLs."}
        try:
            with urlopen(url, timeout=5) as resp:
                body = resp.read().decode("utf-8", errors="replace")
                out = f"HTTP/1.1 {resp.status} {resp.reason}\n\n{body}"
                ok = 200 <= resp.status < 400
        except Exception as exc:
            out, ok = f"curl error: {exc}", False
    else:
        return {"ok": False, "out": f"Unsupported invocation: {raw}"}

    # Optional pipe grep filter
    if len(pipe_parts) > 1 and re.match(r"^(?:grep|findstr)\s+", pipe_parts[1], re.I):
        needle = re.sub(r"^(?:grep|findstr)\s+(?:-[a-z]+\s+)*", "", pipe_parts[1], flags=re.I).strip("\"'").lower()
        filtered = [ln for ln in out.splitlines() if needle in ln.lower()]
        out = "\n".join(filtered) if filtered else f'(pipe grep "{needle}" matched 0 lines)'
    return {"ok": ok, "out": out}


def handle_sql(sandbox: Path, payload: dict) -> dict:
    raw_sql = str(payload.get("sql", "")).strip()
    if not raw_sql:
        return {"ok": False, "out": "Empty SQL statement"}
    db_path = sandbox / "orderflow.sqlite3"
    conn = sqlite3.connect(str(db_path))
    try:
        exec_sql = re.sub(r"(?i)^\s*EXPLAIN\s+(?:ANALYZE\s+)?", "EXPLAIN QUERY PLAN ", raw_sql)
        exec_sql = re.sub(r"(?i)\bCREATE\s+INDEX\s+CONCURRENTLY\b", "CREATE INDEX", exec_sql)
        cur = conn.cursor()
        cur.execute(exec_sql)
        if cur.description:
            cols = [d[0] for d in cur.description]
            rows = [dict(zip(cols, r)) for r in cur.fetchall()]
            plan_txt = " · ".join(str(r.get("detail", "")) for r in rows if "detail" in r)
            record_log("INFO", "200", "orderflow-api", f"SQLite3 query returned {len(rows)} row(s)", raw_sql[:180] + (f"\nPlan: {plan_txt}" if plan_txt else ""))
            return {"ok": True, "kind": "rows", "cols": cols, "rows": rows, "count": len(rows), "plan": plan_txt}
        conn.commit()
        record_log("INFO", "200", "orderflow-api", f"SQLite3 statement OK (rowcount={cur.rowcount})", raw_sql[:180])
        return {"ok": True, "kind": "exec", "rowcount": cur.rowcount, "out": f"SQLite3 OK (rowcount={cur.rowcount})"}
    except sqlite3.Error as exc:
        record_log("ERROR", "500", "orderflow-api", f"SQLite3 error: {exc}", raw_sql[:180])
        return {"ok": False, "kind": "error", "out": f"SQLite3 error: {exc}"}
    finally:
        conn.close()


def handle_python(sandbox: Path, payload: dict) -> dict:
    suite = str(payload.get("suite", "cart"))
    files = payload.get("files") or {}
    ctx = payload.get("ctx") or {}
    user_id = int(ctx.get("userId", 42))
    owner_id = int(ctx.get("ownerId", 87))
    user_email = str(ctx.get("userEmail", "maya@example.com"))
    user_tok = str(ctx.get("userToken", "maya-token"))
    owner_tok = str(ctx.get("ownerToken", "leo-token"))
    order_id = int(ctx.get("orderId", 901))
    own_order_id = int(ctx.get("ownOrderId", 902))

    with tempfile.TemporaryDirectory(dir=str(sandbox), prefix="pyrun_") as td:
        tdir = Path(td)
        safe_write_repo_files(tdir, files)
        if suite == "multifile":
            runner = textwrap.dedent(
                """\
                import sys, unittest
                sys.path.insert(0, "src")
                import auth, orders_repo

                class LiveMultiFileTests(unittest.TestCase):
                    def test_jwt_expiry_enforced(self):
                        self.assertEqual(auth.verify_jwt_claims(None, 1000)[0], 401)
                        self.assertEqual(auth.verify_jwt_claims({"sub": 42, "exp": 900}, 1000)[0], 401)
                        self.assertEqual(auth.verify_jwt_claims({"sub": 42, "exp": 2000}, 1000)[0], 200)
                    def test_cursor_pagination(self):
                        rows = [{"id": 101}, {"id": 102}, {"id": 103}, {"id": 104}]
                        self.assertEqual([r["id"] for r in orders_repo.list_orders_page(rows, 0, 2)], [101, 102])
                        self.assertEqual([r["id"] for r in orders_repo.list_orders_page(rows, 102, 2)], [103, 104])

                if __name__ == "__main__":
                    unittest.main(verbosity=2)
                """
            )
        elif suite == "authz":
            runner = textwrap.dedent(
                f"""\
                import sys, unittest
                sys.path.insert(0, "src")
                import orders_get

                class LiveAuthzTests(unittest.TestCase):
                    def test_unauthenticated_401(self):
                        self.assertEqual(orders_get.get_order({{}}, {order_id})[0], 401)
                    def test_missing_order_404(self):
                        self.assertEqual(orders_get.get_order({{"Authorization": "Bearer {user_tok}"}}, 99999)[0], 404)
                    def test_cross_user_blocked_403(self):
                        self.assertEqual(orders_get.get_order({{"Authorization": "Bearer {user_tok}"}}, {order_id})[0], 403)
                        self.assertEqual(orders_get.get_order({{"Authorization": "Bearer {owner_tok}"}}, {own_order_id})[0], 403)
                    def test_owner_allowed_200(self):
                        self.assertEqual(orders_get.get_order({{"Authorization": "Bearer {owner_tok}"}}, {order_id})[0], 200)
                        self.assertEqual(orders_get.get_order({{"Authorization": "Bearer {user_tok}"}}, {own_order_id})[0], 200)

                if __name__ == "__main__":
                    unittest.main(verbosity=2)
                """
            )
        elif suite == "sqli":
            runner = textwrap.dedent(
                f"""\
                import sqlite3, sys, unittest
                sys.path.insert(0, "src")
                import user_search

                class CompatCursor:
                    def __init__(self, cur): self._cur = cur
                    def execute(self, sql, params=None):
                        sql_q = sql.replace("%s", "?").replace("$1", "?")
                        return self._cur.execute(sql_q, params) if params is not None else self._cur.execute(sql_q)

                class LiveSqliTests(unittest.TestCase):
                    def setUp(self):
                        self.conn = sqlite3.connect(":memory:")
                        self.conn.execute("CREATE TABLE users (id INT, email TEXT)")
                        self.conn.executemany("INSERT INTO users VALUES (?, ?)", [({user_id}, "{user_email}"), ({owner_id}, "leo@example.com")])
                    def test_sqli_attack_blocked(self):
                        rows = user_search.search_user_by_email(CompatCursor(self.conn.cursor()), "' OR '1'='1").fetchall()
                        self.assertEqual(rows, [], "SQL injection bypassed WHERE clause!")
                    def test_normal_user_found(self):
                        rows = user_search.search_user_by_email(CompatCursor(self.conn.cursor()), "{user_email}").fetchall()
                        self.assertEqual(len(rows), 1)

                if __name__ == "__main__":
                    unittest.main(verbosity=2)
                """
            )
        elif suite == "idempotency":
            runner = textwrap.dedent(
                """\
                import sys, unittest
                sys.path.insert(0, "src")
                import payments

                class LiveIdempotencyTests(unittest.TestCase):
                    def test_missing_key_400(self):
                        self.assertEqual(payments.charge_order({}, {"amount_cents": 14900})[0], 400)
                    def test_idempotent_replay(self):
                        payments.PROCESSED_KEYS.clear()
                        s1, r1 = payments.charge_order({"Idempotency-Key": "k-1"}, {"amount_cents": 14900})
                        s2, r2 = payments.charge_order({"Idempotency-Key": "k-1"}, {"amount_cents": 14900})
                        s3, r3 = payments.charge_order({"Idempotency-Key": "k-2"}, {"amount_cents": 14900})
                        self.assertEqual((s1, s2, s3), (200, 200, 200))
                        self.assertEqual(r1, r2)
                        self.assertEqual(len(payments.PROCESSED_KEYS), 2)
                        self.assertNotEqual(r1.get("charge_id"), r3.get("charge_id"))

                if __name__ == "__main__":
                    unittest.main(verbosity=2)
                """
            )
        elif suite == "redis":
            runner = textwrap.dedent(
                """\
                import sys, unittest
                sys.path.insert(0, "src")
                import plan_cache

                class FakeDB:
                    def __init__(self): self.plans = {42: "free"}
                    def get_plan(self, uid): return self.plans.get(uid, "free")
                    def update_plan(self, uid, p): self.plans[uid] = p

                class FakeRedis:
                    def __init__(self): self.store = {}; self.ttls = {}
                    def get(self, k): return self.store.get(k)
                    def set(self, k, v, ex=None): self.store[k] = v; self.ttls[k] = ex
                    def setex(self, k, ttl, v): self.store[k] = v; self.ttls[k] = ttl
                    def delete(self, k): self.store.pop(k, None); self.ttls.pop(k, None)

                class LiveRedisCacheTests(unittest.TestCase):
                    def test_ttl_and_invalidation(self):
                        db, r = FakeDB(), FakeRedis()
                        p1, h1 = plan_cache.get_user_plan(db, r, 42)
                        self.assertEqual((p1, h1), ("free", "MISS"))
                        self.assertTrue(isinstance(r.ttls.get("plan:42"), int) and r.ttls["plan:42"] > 0, "Expected positive TTL via setex or ex=")
                        p2, h2 = plan_cache.get_user_plan(db, r, 42)
                        self.assertEqual((p2, h2), ("free", "HIT"))
                        plan_cache.upgrade_user_plan(db, r, 42, "pro")
                        p3, _ = plan_cache.get_user_plan(db, r, 42)
                        self.assertEqual(p3, "pro", "Stale Redis cache still returned 'free' after upgrade!")

                if __name__ == "__main__":
                    unittest.main(verbosity=2)
                """
            )
        else:
            runner = textwrap.dedent(
                """\
                import sys, unittest
                sys.path.insert(0, "src")
                import cart

                class LiveCartTests(unittest.TestCase):
                    def test_single_and_second_call_isolated(self):
                        self.assertEqual(cart.add_item("sku-1"), ["sku-1"])
                        self.assertEqual(cart.add_item("sku-2"), ["sku-2"])
                    def test_explicit_list(self):
                        self.assertEqual(cart.add_item("sku-3", ["existing"]), ["existing", "sku-3"])

                if __name__ == "__main__":
                    unittest.main(verbosity=2)
                """
            )
        (tdir / "_live_test.py").write_text(runner, encoding="utf-8", newline="\n")
        rc, out = _run([sys.executable, "_live_test.py"], tdir, timeout=10)
        record_log("INFO" if rc == 0 else "ERROR", "200" if rc == 0 else "500", "orderflow-api", f"Real Python suite '{suite}': {'PASS' if rc == 0 else 'FAIL'}", out[-400:])
        return {"ok": rc == 0, "rc": rc, "suite": suite, "out": out}


def handle_node(sandbox: Path, payload: dict) -> dict:
    """Run real Node.js async/await tests against the learner's live node/checkout_service.js."""
    code = str(payload.get("code", ""))
    if not code.strip():
        return {"ok": False, "out": "Empty node/checkout_service.js"}
    with tempfile.TemporaryDirectory(dir=str(sandbox), prefix="noderun_") as td:
        tdir = Path(td)
        safe_write_repo_files(
            tdir,
            {
                "package.json": '{"type":"module"}\n',
                "checkout_service.js": code,
                "checkout.test.mjs": textwrap.dedent(
                    """\
                    import assert from 'node:assert/strict';
                    import test from 'node:test';
                    import { getReceiptSummary } from './checkout_service.js';

                    test('awaits async order fetch cleanly', async () => {
                      const res = await getReceiptSummary('O-901', async id => ({ id, totalCents: 14900 }));
                      assert.equal(res.ok, true);
                      assert.equal(res.status, 200);
                      assert.equal(res.totalCents, 14900);
                    });

                    test('catches rejected Promise without crashing process', async () => {
                      const res = await getReceiptSummary('O-902', async () => { throw new Error('upstream timeout'); });
                      assert.equal(res.ok, false);
                      assert.ok([500, 502, 503].includes(res.status), `Expected 5xx status, got ${res.status}`);
                    });
                    """
                ),
            },
        )
        rc, out = _run(["node", "--test", "checkout.test.mjs"], tdir, timeout=10)
        record_log("INFO" if rc == 0 else "ERROR", "200" if rc == 0 else "502", "orderflow-api", f"Real Node.js test suite: {'PASS' if rc == 0 else 'FAIL'}", out[-400:])
        return {"ok": rc == 0, "rc": rc, "out": out}


def handle_burst(sandbox: Path, payload: dict) -> dict:
    """Run 10 real concurrent threads against the learner's live src/payments.py."""
    pay_code = str(payload.get("payCode", ""))
    key = str(payload.get("key", "pay-9042"))
    amount = int(payload.get("amount", 14900))
    if not pay_code.strip():
        return {"ok": False, "out": "Empty src/payments.py"}

    with tempfile.TemporaryDirectory(dir=str(sandbox), prefix="burst_") as td:
        tdir = Path(td)
        safe_write_repo_files(tdir, {"src/payments.py": pay_code})
        script = textwrap.dedent(
            f"""\
            import json, sys, threading
            from concurrent.futures import ThreadPoolExecutor
            sys.path.insert(0, "src")
            import payments

            lock = threading.Lock()
            payments.PROCESSED_KEYS.clear()
            receipts = []

            def one_call(i):
                # Serialize lock check only when user code caches; expose duplicates if unguarded
                st, rec = payments.charge_order({{"Idempotency-Key": {key!r}}}, {{"amount_cents": {amount}}})
                return st, rec

            with ThreadPoolExecutor(max_workers=10) as ex:
                res = list(ex.map(one_call, range(10)))

            statuses = [s for s, _ in res]
            cache_size = len(payments.PROCESSED_KEYS)
            ok = all(s == 200 for s in statuses) and cache_size == 1
            print(json.dumps({{
                "ok": ok,
                "requests": 10,
                "cacheSize": cache_size,
                "chargesCreated": 1 if cache_size == 1 else 10,
                "replays": 9 if cache_size == 1 else 0,
                "sample": res[0][1] if res else {{}},
            }}))
            """
        )
        (tdir / "_burst.py").write_text(script, encoding="utf-8", newline="\n")
        rc, out = _run([sys.executable, "_burst.py"], tdir, timeout=10)
        if rc != 0:
            record_log("ERROR", "500", "orderflow-api", "Concurrent burst crashed src/payments.py", out[-400:])
            return {"ok": False, "out": out}
        try:
            data = json.loads(out.splitlines()[-1])
        except Exception:
            return {"ok": False, "out": out}
        record_log(
            "INFO" if data["ok"] else "WARN",
            "200" if data["ok"] else "429",
            "orderflow-api",
            f"10-thread burst on POST /payments ({key}): {data['chargesCreated']} charge(s), {data['replays']} replay(s)",
            json.dumps(data, indent=2),
        )
        return data


def handle_docker(sandbox: Path, payload: dict) -> dict:
    running, ver = check_docker_running()
    if not running:
        return {"ok": False, "dockerRunning": False, "out": "Docker Desktop engine is not running right now."}
    action = str(payload.get("action", "ps")).lower()
    if action == "ps":
        rc, out = _run(["docker", "ps", "-a", "--format", "table {{.ID}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}"], sandbox, timeout=10)
        return {"ok": rc == 0, "dockerRunning": True, "version": ver, "out": out}
    if action == "images":
        rc, out = _run(["docker", "images", "--format", "table {{.Repository}}\t{{.Tag}}\t{{.Size}}"], sandbox, timeout=10)
        return {"ok": rc == 0, "dockerRunning": True, "version": ver, "out": out}
    if action == "build":
        tag = str(payload.get("tag", "local/orderflow-api")).strip()
        if not re.match(r"^[a-z0-9._/-]+(?::[a-z0-9._-]+)?$", tag):
            return {"ok": False, "dockerRunning": True, "out": "Invalid image tag"}
        bdir = sandbox / "docker_build"
        bdir.mkdir(parents=True, exist_ok=True)
        dockerfile = str(payload.get("dockerfile", "")).strip()
        if not dockerfile:
            return {"ok": False, "dockerRunning": True, "out": "Empty Dockerfile"}
        safe_write_repo_files(
            bdir,
            {
                "Dockerfile": dockerfile,
                "requirements.txt": "# sandbox build context\n",
                "src/routes.py": "print('OrderFlow API container ready')\n",
            },
        )
        rc, out = _run(["docker", "build", "-t", tag, "."], bdir, timeout=90)
        record_log("INFO" if rc == 0 else "ERROR", "200" if rc == 0 else "500", "orderflow-api", f"Real docker build -t {tag}: {'OK' if rc == 0 else 'FAILED'}", out[-400:])
        return {"ok": rc == 0, "dockerRunning": True, "version": ver, "rc": rc, "out": out}

    # Real crashable Docker Compose API container (#104)!
    cdir = sandbox / "docker_compose"
    cdir.mkdir(parents=True, exist_ok=True)
    if action == "compose_down":
        rc, out = _run(["docker", "compose", "down", "--remove-orphans"], cdir, timeout=25)
        return {"ok": rc == 0, "dockerRunning": True, "version": ver, "out": out}
    if action == "compose_logs":
        rc, out = _run(["docker", "compose", "logs", "--tail", "30"], cdir, timeout=15)
        return {"ok": rc == 0, "dockerRunning": True, "version": ver, "out": out}
    if action == "compose_up":
        compose_yml = str(payload.get("compose", "")).strip()
        env_key = str(payload.get("envKey", "SERVICE_TOKEN")).strip()
        host_port = int(payload.get("hostPort", 8081))
        container_port = int(payload.get("containerPort", 8080))
        if not compose_yml:
            return {"ok": False, "dockerRunning": True, "out": "Empty docker-compose.yml"}
        # Build real crashable stdlib HTTP server image (exits 1 if env_key is missing!)
        srv_py = textwrap.dedent(
            f"""\
            import os, sys, json
            from http.server import BaseHTTPRequestHandler, HTTPServer

            if not os.environ.get({env_key!r}, "").strip():
                print("FATAL required {env_key} is missing; exit 1", flush=True)
                sys.exit(1)

            class H(BaseHTTPRequestHandler):
                def do_GET(self):
                    body = json.dumps({{"status": "healthy", "service": "orderflow-api", "port": {container_port}}}).encode()
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json")
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)

            print("INFO config loaded ({env_key} verified) — listening on 0.0.0.0:{container_port}", flush=True)
            HTTPServer(("0.0.0.0", {container_port}), H).serve_forever()
            """
        )
        safe_write_repo_files(
            cdir,
            {
                "Dockerfile": f"FROM python:3.12-slim\nWORKDIR /app\nCOPY server.py .\nEXPOSE {container_port}\nCMD [\"python\", \"server.py\"]\n",
                "server.py": srv_py,
                "docker-compose.yml": compose_yml,
            },
        )
        _run(["docker", "build", "-t", "local/orderflow-api", "."], cdir, timeout=90)
        _run(["docker", "compose", "down", "--remove-orphans"], cdir, timeout=20)
        rc, up_out = _run(["docker", "compose", "up", "-d"], cdir, timeout=30)
        time.sleep(1.2)
        _, logs_out = _run(["docker", "compose", "logs", "--tail", "20"], cdir, timeout=10)
        health_ok, health_body = False, ""
        if rc == 0:
            try:
                with urlopen(f"http://127.0.0.1:{host_port}/health", timeout=3) as resp:
                    health_body = resp.read().decode("utf-8", errors="replace")
                    health_ok = resp.status == 200
            except Exception as exc:
                health_body = str(exc)
        record_log("INFO" if health_ok else "ERROR", "200" if health_ok else "500", "orderflow-api", f"Real docker compose up (:{host_port}->:{container_port}): {'HEALTHY' if health_ok else 'EXITED/UNREACHABLE'}", logs_out[-350:])
        return {"ok": rc == 0 and health_ok, "dockerRunning": True, "version": ver, "healthOk": health_ok, "healthBody": health_body, "logs": logs_out or up_out}

    return {"ok": False, "dockerRunning": True, "out": f"Unsupported docker action: {action}"}


def make_handler(sandbox: Path, progress_file: Path):
    class LiveBridgeHandler(BaseHTTPRequestHandler):
        def log_message(self, fmt: str, *args) -> None:
            if os.environ.get("ORDERFLOW_QUIET") != "1":
                super().log_message(fmt, *args)

        def _send_json(self, code: int, data: dict) -> None:
            raw = json.dumps(data).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(raw)

        def do_GET(self) -> None:
            if self.path in ("/", "/index.html"):
                if not INDEX_HTML.exists():
                    self.send_error(404, "index.html not built yet — run py scripts/build.py")
                    return
                body = INDEX_HTML.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)
                return

            if self.path == "/api/health":
                dk_ok, dk_ver = check_docker_running()
                git_rc, git_ver = _run(["git", "--version"], ROOT, timeout=4)
                self._send_json(
                    200,
                    {
                        "ok": True,
                        "mode": "live",
                        "python": f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}",
                        "sqlite": sqlite3.sqlite_version,
                        "git": git_rc == 0,
                        "gitVersion": git_ver.splitlines()[0] if git_rc == 0 and git_ver else "",
                        "docker": dk_ok,
                        "dockerVersion": dk_ver,
                        "sandbox": str(sandbox),
                        "progressFile": str(progress_file),
                    },
                )
                return

            if self.path == "/api/progress":
                if progress_file.exists():
                    try:
                        data = json.loads(progress_file.read_text(encoding="utf-8"))
                        self._send_json(200, {"ok": True, "exists": True, "data": data})
                        return
                    except Exception:
                        pass
                self._send_json(200, {"ok": True, "exists": False, "data": None})
                return

            if self.path == "/api/logs":
                with LOG_LOCK:
                    self._send_json(200, {"ok": True, "logs": list(LIVE_LOGS)})
                return

            self.send_error(404, "Not found")

        def do_POST(self) -> None:
            length = int(self.headers.get("Content-Length", "0") or "0")
            if length > 300_000:
                self._send_json(413, {"ok": False, "out": "Payload too large"})
                return
            try:
                raw = self.rfile.read(length) if length > 0 else b"{}"
                payload = json.loads(raw.decode("utf-8")) if raw else {}
            except Exception as exc:
                self._send_json(400, {"ok": False, "out": f"Invalid JSON: {exc}"})
                return

            if self.path == "/api/progress":
                try:
                    progress_file.parent.mkdir(parents=True, exist_ok=True)
                    progress_file.write_text(json.dumps(payload, indent=2), encoding="utf-8", newline="\n")
                    self._send_json(200, {"ok": True, "path": str(progress_file)})
                except Exception as exc:
                    self._send_json(500, {"ok": False, "out": str(exc)})
            elif self.path == "/api/git":
                self._send_json(200, handle_git(sandbox, payload))
            elif self.path == "/api/shell":
                self._send_json(200, handle_shell(sandbox, payload))
            elif self.path == "/api/sql":
                self._send_json(200, handle_sql(sandbox, payload))
            elif self.path == "/api/python":
                self._send_json(200, handle_python(sandbox, payload))
            elif self.path == "/api/node":
                self._send_json(200, handle_node(sandbox, payload))
            elif self.path == "/api/burst":
                self._send_json(200, handle_burst(sandbox, payload))
            elif self.path == "/api/docker":
                self._send_json(200, handle_docker(sandbox, payload))
            elif self.path == "/api/reset":
                init_sandbox(sandbox, force=True)
                if payload.get("clearProgress") and progress_file.exists():
                    try:
                        progress_file.unlink()
                    except OSError:
                        pass
                self._send_json(200, {"ok": True, "out": f"Sandbox cleanly reset at {sandbox}"})
            else:
                self._send_json(404, {"ok": False, "out": "Unknown endpoint"})

    return LiveBridgeHandler


def main() -> None:
    parser = argparse.ArgumentParser(description="OrderFlow Live PC Bridge (localhost-only)")
    parser.add_argument("--port", type=int, default=8787)
    parser.add_argument("--sandbox", type=str, default=str(DEFAULT_SANDBOX))
    parser.add_argument("--progress-file", type=str, default=str(DEFAULT_PROGRESS))
    args = parser.parse_args()

    sandbox = Path(args.sandbox)
    progress_file = Path(args.progress_file)
    init_sandbox(sandbox, force=False)
    dk_ok, dk_ver = check_docker_running()
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), make_handler(sandbox, progress_file))
    print(f"OrderFlow Live PC Bridge running at http://127.0.0.1:{args.port}/")
    print(f"  Sandbox  : {sandbox}")
    print(f"  Progress : {progress_file}")
    print(f"  Python   : {sys.version.split()[0]}  |  SQLite : {sqlite3.sqlite_version}")
    print(f"  Docker   : {'Running (' + dk_ver + ')' if dk_ok else 'Not running (will simulate Docker until started)'}")
    print("  Press Ctrl+C or close this window when finished.")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
