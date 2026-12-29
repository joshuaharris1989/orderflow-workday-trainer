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
from urllib.error import HTTPError
from urllib.request import Request, urlopen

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


def check_node_runtime() -> tuple[bool, str, bool]:
    rc, out = _run(["node", "--version"], ROOT, timeout=4)
    if rc != 0 or not out.strip():
        return False, "", False
    ver = out.strip().splitlines()[0].strip()
    m = re.match(r"^v?(\d+)\.(\d+)(?:\.(\d+))?", ver)
    if not m:
        return True, ver, False
    major, minor = int(m.group(1)), int(m.group(2))
    # node --test requires Node 18+; unflagged native .ts execution requires Node 22.18+ / 23.6+ / 24+
    node_ok = major >= 18
    ts_ok = (major >= 24) or (major == 23 and minor >= 6) or (major == 22 and minor >= 18)
    return node_ok, ver, ts_ok


def check_tsc_runtime() -> bool:
    return shutil.which("tsc") is not None


def seed_sqlite(db_path: Path, seed: dict | None = None) -> None:
    if db_path.exists():
        db_path.unlink()
    conn = sqlite3.connect(str(db_path))
    conn.executescript(
        """
        CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, locked INTEGER);
        CREATE TABLE subscriptions (user_id INTEGER, plan TEXT, status TEXT);
        CREATE TABLE orders (order_id TEXT PRIMARY KEY, user_id INTEGER, status TEXT);
        """
    )
    if seed and isinstance(seed, dict) and seed.get("users"):
        users = seed.get("users", [])
        for u in users:
            conn.execute(
                "INSERT OR REPLACE INTO users (id, email, locked) VALUES (?, ?, ?)",
                (int(u["id"]), str(u["email"]), 1 if u.get("locked") else 0),
            )
        subs_list = seed.get("subscriptions") or seed.get("subs") or []
        if not subs_list and users:
            # Never wipe subscriptions empty if caller omitted subs when reseeding users
            default_plans = [("pro", "active"), ("free", "active"), ("pro", "active")]
            subs_list = [
                {"user_id": int(users[i]["id"]), "plan": default_plans[i][0], "status": default_plans[i][1]}
                for i in range(min(len(users), len(default_plans)))
            ]
        for s in subs_list:
            conn.execute(
                "INSERT INTO subscriptions (user_id, plan, status) VALUES (?, ?, ?)",
                (int(s["user_id"]), str(s["plan"]), str(s["status"])),
            )
        for o in seed.get("orders", []):
            conn.execute(
                "INSERT OR REPLACE INTO orders (order_id, user_id, status) VALUES (?, ?, ?)",
                (str(o["order_id"]), int(o["user_id"]), str(o["status"])),
            )
    else:
        conn.executescript(
            """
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


def init_sandbox(sandbox: Path, force: bool = False) -> None:
    compose_dir = sandbox / "docker_compose"
    if force and compose_dir.exists() and (compose_dir / "docker-compose.yml").exists():
        _run(["docker", "compose", "down", "--remove-orphans"], compose_dir, timeout=20)
    if force:
        _run(["docker", "rm", "-f", "orderflow-linux-lab"], ROOT, timeout=10)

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
        seed_sqlite(db_path)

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
    db_path = sandbox / "orderflow.sqlite3"
    seed = payload.get("seed")
    if payload.get("resetOnly"):
        seed_sqlite(db_path, seed if isinstance(seed, dict) else None)
        record_log("INFO", "200", "orderflow-api", "Real SQLite3 database synced/rolled back", "Tables synced with active shift")
        return {"ok": True, "kind": "sync", "out": "SQLite3 database synced with active shift."}

    # Auto-sync shift variant users/subscriptions if DB belongs to a different shift or lost subs
    if isinstance(seed, dict) and seed.get("users"):
        needs_reseed = not db_path.exists()
        if not needs_reseed:
            try:
                chk = sqlite3.connect(str(db_path))
                first_u = seed["users"][0]
                row = chk.execute("SELECT email FROM users WHERE id = ?", (int(first_u["id"]),)).fetchone()
                sub_cnt = chk.execute("SELECT COUNT(*) FROM subscriptions").fetchone()[0]
                chk.close()
                want_subs = bool(seed.get("subscriptions") or seed.get("subs"))
                if not row or str(row[0]).lower() != str(first_u["email"]).lower() or (want_subs and sub_cnt == 0):
                    needs_reseed = True
            except sqlite3.Error:
                needs_reseed = True
        if needs_reseed:
            seed_sqlite(db_path, seed)

    raw_sql = str(payload.get("sql", "")).strip()
    if not raw_sql:
        return {"ok": False, "out": "Empty SQL statement"}
    conn = sqlite3.connect(str(db_path))
    try:
        exec_sql = re.sub(r"(?i)^\s*EXPLAIN\s+(?:ANALYZE\s+)?", "EXPLAIN QUERY PLAN ", raw_sql)
        exec_sql = re.sub(r"(?i)\bCREATE\s+INDEX\s+CONCURRENTLY\b", "CREATE INDEX", exec_sql)
        is_dml = bool(re.match(r"(?i)^\s*(?:insert|update|delete|replace)\b", exec_sql))
        cur = conn.cursor()
        cur.execute(exec_sql)
        if cur.description:
            cols = [d[0] for d in cur.description]
            rows = [dict(zip(cols, r)) for r in cur.fetchall()]
            if conn.in_transaction or is_dml:
                conn.commit()
            plan_txt = " · ".join(str(r.get("detail", "")) for r in rows if "detail" in r)
            record_log("INFO", "200", "orderflow-api", f"SQLite3 query returned {len(rows)} row(s)", raw_sql[:180] + (f"\nPlan: {plan_txt}" if plan_txt else ""))
            return {"ok": True, "kind": "rows", "cols": cols, "rows": rows, "count": len(rows), "rowcount": cur.rowcount, "committed": bool(is_dml), "plan": plan_txt}
        conn.commit()
        record_log("INFO", "200", "orderflow-api", f"SQLite3 statement OK (rowcount={cur.rowcount})", raw_sql[:180])
        return {"ok": True, "kind": "exec", "rowcount": cur.rowcount, "committed": True, "out": f"SQLite3 OK (rowcount={cur.rowcount})"}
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
                import importlib.util, os, sys, unittest
                sys.path.insert(0, "src")
                import auth, orders_repo

                class LiveMultiFileTests(unittest.TestCase):
                    def test_jwt_expiry_enforced(self):
                        self.assertEqual(auth.verify_jwt_claims(None, 1000)[0], 401)
                        self.assertEqual(auth.verify_jwt_claims({"sub": 42}, 1000)[0], 401, "Missing exp claim must be rejected (401)")
                        self.assertEqual(auth.verify_jwt_claims({"sub": 42, "exp": 900}, 1000)[0], 401)
                        self.assertEqual(auth.verify_jwt_claims({"sub": 42, "exp": 1000}, 1000)[0], 401, "Boundary exp == now must be rejected (use exp <= now)")
                        self.assertEqual(auth.verify_jwt_claims({"sub": 42, "exp": 2000}, 1000)[0], 200)
                    def test_cursor_pagination(self):
                        rows = [{"id": 101}, {"id": 102}, {"id": 103}, {"id": 104}]
                        self.assertEqual([r["id"] for r in orders_repo.list_orders_page(rows, 0, 2)], [101, 102])
                        self.assertEqual([r["id"] for r in orders_repo.list_orders_page(rows, 102, 2)], [103, 104])
                        self.assertEqual([r["id"] for r in orders_repo.list_orders_page(rows, 103, 2)], [104])
                    def test_user_regression_file(self):
                        if not os.path.exists("tests/test_orders_api.py"):
                            self.fail("tests/test_orders_api.py is missing")

                        def _run_user_tests(tag):
                            spec = importlib.util.spec_from_file_location(f"user_orders_tests_{tag}", "tests/test_orders_api.py")
                            mod = importlib.util.module_from_spec(spec)
                            spec.loader.exec_module(mod)
                            ran = 0
                            for name in sorted(dir(mod)):
                                if name.startswith("test_") and callable(getattr(mod, name)):
                                    getattr(mod, name)()
                                    ran += 1
                            return ran

                        # 1. User's regression tests MUST pass against their fixed code
                        ran = _run_user_tests("fixed")
                        self.assertGreaterEqual(ran, 1, "tests/test_orders_api.py must define and pass at least one test_* function")

                        # 2. Mutation check A: user tests MUST catch broken JWT expiry (ignoring exp)
                        orig_auth = auth.verify_jwt_claims
                        orig_repo = orders_repo.list_orders_page
                        caught_jwt_bug = False
                        try:
                            def _buggy_jwt(claims, now):
                                if not claims or not claims.get("sub"):
                                    return 401, {"error": "invalid token"}
                                return 200, claims
                            auth.verify_jwt_claims = _buggy_jwt
                            try:
                                _run_user_tests("mut_jwt")
                            except Exception:
                                caught_jwt_bug = True
                        finally:
                            auth.verify_jwt_claims = orig_auth
                        self.assertTrue(caught_jwt_bug, "tests/test_orders_api.py did not catch an expired JWT regression! Assert verify_jwt_claims returns 401 on expired tokens.")

                        # 3. Mutation check B: user tests MUST catch broken cursor pagination (ignoring cursor)
                        caught_cursor_bug = False
                        try:
                            def _buggy_cursor(rows, cursor=0, limit=20):
                                return rows[:limit]
                            orders_repo.list_orders_page = _buggy_cursor
                            try:
                                _run_user_tests("mut_cursor")
                            except Exception:
                                caught_cursor_bug = True
                        finally:
                            orders_repo.list_orders_page = orig_repo
                        self.assertTrue(caught_cursor_bug, "tests/test_orders_api.py did not catch a cursor pagination regression! Assert list_orders_page advances past cursor.")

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
                        st, body = orders_get.get_order({{}}, {order_id})
                        self.assertEqual(st, 401)
                        self.assertNotIn("item", body or {{}}, "401 response must not leak order data")
                    def test_missing_order_404(self):
                        self.assertEqual(orders_get.get_order({{"Authorization": "Bearer {user_tok}"}}, 99999)[0], 404)
                    def test_cross_user_blocked_403_no_leak(self):
                        st1, b1 = orders_get.get_order({{"Authorization": "Bearer {user_tok}"}}, {order_id})
                        self.assertEqual(st1, 403)
                        self.assertNotIn("item", b1 or {{}}, "403 response leaked protected order item!")
                        self.assertNotIn("user_id", b1 or {{}}, "403 response leaked protected order user_id!")
                        st2, b2 = orders_get.get_order({{"Authorization": "Bearer {owner_tok}"}}, {own_order_id})
                        self.assertEqual(st2, 403)
                        self.assertNotIn("item", b2 or {{}}, "403 response leaked protected order item!")
                    def test_owner_allowed_200(self):
                        st1, b1 = orders_get.get_order({{"Authorization": "Bearer {owner_tok}"}}, {order_id})
                        self.assertEqual(st1, 200)
                        self.assertEqual((b1 or {{}}).get("user_id"), {owner_id})
                        st2, b2 = orders_get.get_order({{"Authorization": "Bearer {user_tok}"}}, {own_order_id})
                        self.assertEqual(st2, 200)
                        self.assertEqual((b2 or {{}}).get("user_id"), {user_id})

                if __name__ == "__main__":
                    unittest.main(verbosity=2)
                """
            )
        elif suite == "sqli":
            runner = textwrap.dedent(
                f"""\
                import re, sqlite3, sys, unittest
                sys.path.insert(0, "src")
                import user_search

                class CompatCursor:
                    def __init__(self, cur): self._cur = cur
                    def execute(self, sql, params=None):
                        sql_q = re.sub(r"%\\(([A-Za-z_][A-Za-z0-9_]*)\\)s", r":\\1", sql)
                        sql_q = sql_q.replace("%s", "?").replace("$1", "?")
                        if params is not None:
                            if not isinstance(params, (tuple, list, dict)):
                                raise TypeError("SQL params must be a tuple, list, or dict — for a 1-tuple include a trailing comma: (email,)")
                            return self._cur.execute(sql_q, params)
                        return self._cur.execute(sql_q)

                class LiveSqliTests(unittest.TestCase):
                    def setUp(self):
                        self.conn = sqlite3.connect(":memory:")
                        self.conn.execute("CREATE TABLE users (id INT, email TEXT)")
                        self.conn.executemany("INSERT INTO users VALUES (?, ?)", [({user_id}, "{user_email}"), ({owner_id}, "leo@example.com")])
                    def test_sqli_attack_blocked(self):
                        res = user_search.search_user_by_email(CompatCursor(self.conn.cursor()), "' OR '1'='1")
                        self.assertIsNotNone(res, "search_user_by_email returned None — make sure you `return cursor.execute(...)`!")
                        rows = res.fetchall()
                        self.assertEqual(rows, [], "SQL injection bypassed WHERE clause!")
                    def test_normal_user_found(self):
                        res = user_search.search_user_by_email(CompatCursor(self.conn.cursor()), "{user_email}")
                        self.assertIsNotNone(res, "search_user_by_email returned None — make sure you `return cursor.execute(...)`!")
                        rows = res.fetchall()
                        self.assertEqual(len(rows), 1)
                        self.assertEqual(rows[0][0], {user_id})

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
                    def test_idempotent_replay_and_no_overwrite(self):
                        payments.PROCESSED_KEYS.clear()
                        sentinel = {"ok": True, "charge_id": "chg-sentinel-keep", "amount_cents": 14900}
                        payments.PROCESSED_KEYS["k-pre"] = sentinel
                        sp, rp = payments.charge_order({"Idempotency-Key": "k-pre"}, {"amount_cents": 14900})
                        self.assertEqual(sp, 200)
                        self.assertEqual(rp.get("charge_id"), "chg-sentinel-keep", "Double-charge bug: code overwrote cached key instead of returning PROCESSED_KEYS[key] first!")
                        s1, r1 = payments.charge_order({"Idempotency-Key": "k-1"}, {"amount_cents": 14900})
                        s2, r2 = payments.charge_order({"Idempotency-Key": "k-1"}, {"amount_cents": 14900})
                        s3, r3 = payments.charge_order({"Idempotency-Key": "k-2"}, {"amount_cents": 14900})
                        self.assertEqual((s1, s2, s3), (200, 200, 200))
                        self.assertEqual(r1, r2)
                        self.assertEqual(len(payments.PROCESSED_KEYS), 3)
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
                    def set(self, k, v, ex=None, px=None):
                        self.store[k] = v
                        self.ttls[k] = ex if ex is not None else (px // 1000 if isinstance(px, (int, float)) and px > 0 else None)
                    def setex(self, k, ttl, v): self.store[k] = v; self.ttls[k] = ttl
                    def expire(self, k, ttl):
                        if k in self.store:
                            self.ttls[k] = ttl
                    def delete(self, k): self.store.pop(k, None); self.ttls.pop(k, None)

                class LiveRedisCacheTests(unittest.TestCase):
                    def test_ttl_and_invalidation(self):
                        db, r = FakeDB(), FakeRedis()
                        p1, h1 = plan_cache.get_user_plan(db, r, 42)
                        self.assertEqual((p1, h1), ("free", "MISS"))
                        self.assertTrue(isinstance(r.ttls.get("plan:42"), (int, float)) and r.ttls["plan:42"] > 0, "Expected positive TTL via setex, ex=, px=, or expire()")
                        p2, h2 = plan_cache.get_user_plan(db, r, 42)
                        self.assertEqual((p2, h2), ("free", "HIT"))
                        plan_cache.upgrade_user_plan(db, r, 42, "pro")
                        p3, _ = plan_cache.get_user_plan(db, r, 42)
                        self.assertEqual(p3, "pro", "Stale Redis cache still returned 'free' after upgrade!")

                if __name__ == "__main__":
                    unittest.main(verbosity=2)
                """
            )
        elif suite == "dsa":
            prob = str(ctx.get("problemId", "dedupe_events"))
            dsa_tests = {
                "dedupe_events": textwrap.dedent(
                    """\
                    import sys, time, unittest
                    sys.path.insert(0, "src")
                    import solution

                    class DsaTests(unittest.TestCase):
                        def test_basic_order_preserved(self):
                            self.assertEqual(solution.dedupe_events(["e1", "e2", "e1", "e3", "e2"]), ["e1", "e2", "e3"])
                            seq = [f"k-{i}" for i in [19, 2, 14, 7, 2, 0, 11, 19, 5, 18, 3, 9, 14, 1, 16, 4]]
                            expected = ["k-19", "k-2", "k-14", "k-7", "k-0", "k-11", "k-5", "k-18", "k-3", "k-9", "k-1", "k-16", "k-4"]
                            self.assertEqual(solution.dedupe_events(seq), expected, "First-seen order was NOT preserved (do not use list(set(...)))!")
                        def test_empty_and_single(self):
                            self.assertEqual(solution.dedupe_events([]), [])
                            self.assertEqual(solution.dedupe_events(["x", "x"]), ["x"])
                        def test_linear_time(self):
                            big = [f"evt-{i % 5000}" for i in range(40000)]
                            t0 = time.perf_counter()
                            out = solution.dedupe_events(big)
                            dt = time.perf_counter() - t0
                            self.assertEqual(out[:5], ["evt-0", "evt-1", "evt-2", "evt-3", "evt-4"])
                            self.assertEqual(len(out), 5000)
                            self.assertLess(dt, 0.5, f"Too slow ({dt:.2f}s) — use a set() for O(n) lookup, not list scan!")

                    if __name__ == "__main__":
                        unittest.main(verbosity=2)
                    """
                ),
                "max_burst_window": textwrap.dedent(
                    """\
                    import sys, time, unittest
                    sys.path.insert(0, "src")
                    import solution

                    class DsaTests(unittest.TestCase):
                        def test_sliding_window(self):
                            self.assertEqual(solution.max_burst_window([1, 4, 2, 10, 2, 3, 1, 0, 20], 4), 24)
                            self.assertEqual(solution.max_burst_window([5, 5, 5], 2), 10)
                        def test_edge_cases(self):
                            self.assertEqual(solution.max_burst_window([], 3), 0)
                            self.assertEqual(solution.max_burst_window([7, 8], 5), 15)
                            self.assertEqual(solution.max_burst_window([2, 9, 1], 1), 9)
                        def test_linear_sliding_window(self):
                            big = [1] * 35000 + [10] * 5000
                            t0 = time.perf_counter()
                            res = solution.max_burst_window(big, 5000)
                            dt = time.perf_counter() - t0
                            self.assertEqual(res, 50000)
                            self.assertLess(dt, 0.4, f"Too slow ({dt:.2f}s) — update rolling sum in O(1) per step instead of slicing sum() in a loop!")

                    if __name__ == "__main__":
                        unittest.main(verbosity=2)
                    """
                ),
                "valid_brackets": textwrap.dedent(
                    """\
                    import sys, unittest
                    sys.path.insert(0, "src")
                    import solution

                    class DsaTests(unittest.TestCase):
                        def test_valid(self):
                            self.assertTrue(solution.valid_brackets('{"a": [1, (2)]}'))
                            self.assertTrue(solution.valid_brackets(""))
                        def test_invalid(self):
                            self.assertFalse(solution.valid_brackets('{"a": [1, 2)}'))
                            self.assertFalse(solution.valid_brackets("]"))
                            self.assertFalse(solution.valid_brackets("((("))

                    if __name__ == "__main__":
                        unittest.main(verbosity=2)
                    """
                ),
                "find_first_bad_commit": textwrap.dedent(
                    """\
                    import random, sys, unittest
                    sys.path.insert(0, "src")
                    import solution

                    class DsaTests(unittest.TestCase):
                        def test_bisect_multiple_targets(self):
                            rng = random.Random()
                            targets = [73421, rng.randint(1000, 49000), rng.randint(50001, 99000)]
                            for tgt in targets:
                                calls = 0
                                def is_bad(v, t=tgt):
                                    nonlocal calls
                                    calls += 1
                                    return v >= t
                                self.assertEqual(solution.find_first_bad_commit(100000, is_bad), tgt)
                                self.assertLessEqual(calls, 25, f"Expected O(log n) <= 25 calls for target {tgt}, made {calls}!")
                        def test_boundaries(self):
                            self.assertEqual(solution.find_first_bad_commit(5, lambda v: v >= 1), 1)
                            self.assertEqual(solution.find_first_bad_commit(5, lambda v: v >= 5), 5)

                    if __name__ == "__main__":
                        unittest.main(verbosity=2)
                    """
                ),
                "merge_windows": textwrap.dedent(
                    """\
                    import sys, unittest
                    sys.path.insert(0, "src")
                    import solution

                    class DsaTests(unittest.TestCase):
                        def test_merge_unsorted(self):
                            self.assertEqual(solution.merge_windows([[8, 10], [1, 3], [2, 6], [15, 18]]), [[1, 6], [8, 10], [15, 18]])
                        def test_touching_and_empty(self):
                            self.assertEqual(solution.merge_windows([[1, 4], [4, 5]]), [[1, 5]])
                            self.assertEqual(solution.merge_windows([]), [])

                    if __name__ == "__main__":
                        unittest.main(verbosity=2)
                    """
                ),
                "impacted_services": textwrap.dedent(
                    """\
                    import sys, unittest
                    sys.path.insert(0, "src")
                    import solution

                    class DsaTests(unittest.TestCase):
                        def test_bfs_with_cycle(self):
                            g = {"db": ["orders", "auth"], "orders": ["checkout", "db"], "auth": ["checkout"], "checkout": ["web"], "analytics": []}
                            res = solution.impacted_services(g, "db")
                            self.assertEqual(set(res), {"db", "orders", "auth", "checkout", "web"})
                            self.assertEqual(len(res), 5)
                        def test_isolated(self):
                            self.assertEqual(solution.impacted_services({"cache": []}, "cache"), ["cache"])

                    if __name__ == "__main__":
                        unittest.main(verbosity=2)
                    """
                ),
                "two_sum_sorted": textwrap.dedent(
                    """\
                    import sys, time, tracemalloc, unittest
                    sys.path.insert(0, "src")
                    import solution

                    class DsaTests(unittest.TestCase):
                        def test_basic_pairs(self):
                            self.assertEqual(solution.two_sum_sorted([10, 25, 40, 75, 95], 100), [1, 3])
                            self.assertEqual(solution.two_sum_sorted([2, 7, 11, 15], 9), [0, 1])
                        def test_no_match(self):
                            self.assertEqual(solution.two_sum_sorted([1, 2, 3], 99), [])
                            self.assertEqual(solution.two_sum_sorted([], 5), [])
                        def test_linear_time_and_constant_space(self):
                            big = list(range(1, 50001))
                            tracemalloc.start()
                            t0 = time.perf_counter()
                            res = solution.two_sum_sorted(big, 99999)
                            dt = time.perf_counter() - t0
                            _, peak = tracemalloc.get_traced_memory()
                            tracemalloc.stop()
                            self.assertEqual(res, [49998, 49999])
                            self.assertLess(dt, 0.35, f"Too slow ({dt:.2f}s) — use Two Pointers (left/right) in O(n)!")
                            self.assertLess(peak, 250000, f"Used {peak} bytes extra memory — use O(1) space Two Pointers, not a hash map!")

                    if __name__ == "__main__":
                        unittest.main(verbosity=2)
                    """
                ),
                "tree_total_size": textwrap.dedent(
                    """\
                    import sys, unittest
                    sys.path.insert(0, "src")
                    import solution

                    class DsaTests(unittest.TestCase):
                        def test_nested_tree(self):
                            tree = {"size": 10, "children": [{"size": 25, "children": [{"size": 5, "children": []}]}, {"size": 40, "children": []}]}
                            self.assertEqual(solution.tree_total_size(tree), 80)
                        def test_leaf_and_none(self):
                            self.assertEqual(solution.tree_total_size({"size": 12, "children": []}), 12)
                            self.assertEqual(solution.tree_total_size(None), 0)

                    if __name__ == "__main__":
                        unittest.main(verbosity=2)
                    """
                ),
                "top_k_slowest": textwrap.dedent(
                    """\
                    import sys, time, unittest
                    sys.path.insert(0, "src")
                    import solution

                    class DsaTests(unittest.TestCase):
                        def test_top_k(self):
                            logs = [("/health", 5), ("/orders", 410), ("/auth", 120), ("/payments", 890), ("/cart", 250)]
                            self.assertEqual(solution.top_k_slowest(logs, 2), ["/payments", "/orders"])
                            self.assertEqual(solution.top_k_slowest(logs, 3), ["/payments", "/orders", "/cart"])
                        def test_edges(self):
                            self.assertEqual(solution.top_k_slowest([], 3), [])
                            self.assertEqual(solution.top_k_slowest([("/a", 10)], 0), [])
                        def test_large_input(self):
                            big = [(f"/ep-{i}", i % 997) for i in range(40000)] + [("/slow-1", 5000), ("/slow-2", 4500)]
                            t0 = time.perf_counter()
                            res = solution.top_k_slowest(big, 2)
                            dt = time.perf_counter() - t0
                            self.assertEqual(res, ["/slow-1", "/slow-2"])
                            self.assertLess(dt, 0.5, f"Too slow ({dt:.2f}s) — use heapq.nlargest or a min-heap!")

                    if __name__ == "__main__":
                        unittest.main(verbosity=2)
                    """
                ),
                "max_job_throughput": textwrap.dedent(
                    """\
                    import sys, unittest
                    sys.path.insert(0, "src")
                    import solution

                    class DsaTests(unittest.TestCase):
                        def test_dp_non_adjacent(self):
                            self.assertEqual(solution.max_job_throughput([2, 7, 9, 3, 1]), 12)
                            self.assertEqual(solution.max_job_throughput([1, 2, 3, 1]), 4)
                            self.assertEqual(solution.max_job_throughput([4, 1, 1, 9, 1]), 13)
                        def test_edges(self):
                            self.assertEqual(solution.max_job_throughput([]), 0)
                            self.assertEqual(solution.max_job_throughput([8]), 8)

                    if __name__ == "__main__":
                        unittest.main(verbosity=2)
                    """
                ),
            }
            runner = dsa_tests.get(prob, dsa_tests["dedupe_events"])
        else:
            runner = textwrap.dedent(
                """\
                import importlib.util, os, sys, types, unittest
                sys.path.insert(0, "src")
                import cart

                class LiveCartTests(unittest.TestCase):
                    def test_single_and_second_call_isolated(self):
                        self.assertEqual(cart.add_item("sku-1"), ["sku-1"])
                        self.assertEqual(cart.add_item("sku-2"), ["sku-2"])
                    def test_explicit_list(self):
                        self.assertEqual(cart.add_item("sku-3", ["existing"]), ["existing", "sku-3"])
                    def test_user_regression_suite(self):
                        if not os.path.exists("tests/test_cart.py"):
                            return
                        # 1. User's tests/test_cart.py MUST pass against their fixed src/cart.py
                        spec = importlib.util.spec_from_file_location("user_cart_tests", "tests/test_cart.py")
                        mod = importlib.util.module_from_spec(spec)
                        spec.loader.exec_module(mod)
                        ran = 0
                        for name in dir(mod):
                            if name.startswith("test_") and callable(getattr(mod, name)):
                                getattr(mod, name)()
                                ran += 1
                        self.assertGreaterEqual(ran, 1, "tests/test_cart.py must define at least one test_* function")
                        # 2. Mutation check: user's tests/test_cart.py MUST FAIL against the buggy mutable-default cart!
                        orig_cart = sys.modules.get("cart")
                        buggy = types.ModuleType("cart")
                        def buggy_add(item, items=[]):
                            items.append(item)
                            return items
                        buggy.add_item = buggy_add
                        sys.modules["cart"] = buggy
                        caught_bug = False
                        try:
                            spec2 = importlib.util.spec_from_file_location("user_cart_tests_mut", "tests/test_cart.py")
                            mod2 = importlib.util.module_from_spec(spec2)
                            spec2.loader.exec_module(mod2)
                            for name in dir(mod2):
                                if name.startswith("test_") and callable(getattr(mod2, name)):
                                    getattr(mod2, name)()
                        except AssertionError:
                            caught_bug = True
                        finally:
                            if orig_cart is not None:
                                sys.modules["cart"] = orig_cart
                        self.assertTrue(caught_bug, "Your tests/test_cart.py passed even on the BUGGY mutable-default cart! Call add_item() twice and assert the 2nd cart only has the 2nd item.")

                if __name__ == "__main__":
                    unittest.main(verbosity=2)
                """
            )
        (tdir / "_live_test.py").write_text(runner, encoding="utf-8", newline="\n")
        rc, out = _run([sys.executable, "_live_test.py"], tdir, timeout=10)
        record_log("INFO" if rc == 0 else "ERROR", "200" if rc == 0 else "500", "orderflow-api", f"Real Python suite '{suite}': {'PASS' if rc == 0 else 'FAIL'}", out[-400:])
        return {"ok": rc == 0, "rc": rc, "suite": suite, "out": out}


def handle_node(sandbox: Path, payload: dict) -> dict:
    """Run real Node.js tests against the learner's live JS/TS modules (#119, #122, #123, #125)."""
    code = str(payload.get("code", ""))
    suite = str(payload.get("suite", "async"))
    if not code.strip():
        return {"ok": False, "out": "Empty JavaScript file"}
    with tempfile.TemporaryDirectory(dir=str(sandbox), prefix="noderun_") as td:
        tdir = Path(td)
        if suite == "react":
            files = {
                "package.json": '{"type":"module"}\n',
                "CartPanel.js": code,
                "cart.test.mjs": textwrap.dedent(
                    """\
                    import assert from 'node:assert/strict';
                    import test from 'node:test';
                    import { createCartPanel } from './CartPanel.js';

                    test('useEffect runs once (no infinite loop), supports multiple useState hooks, and addItem is strictly immutable', async () => {
                      const states = [];
                      const effects = [];
                      let hookIdx = 0, effIdx = 0, renders = 0, fetchCalls = 0;
                      const ReactMock = {
                        useState(initial) {
                          const idx = hookIdx++;
                          if (!(idx in states)) states[idx] = typeof initial === 'function' ? initial() : initial;
                          const setState = next => {
                            const cur = states[idx];
                            const resolved = typeof next === 'function' ? next(cur) : next;
                            if (Object.is(resolved, cur)) return;
                            states[idx] = Array.isArray(resolved) ? Object.freeze([...resolved]) : resolved;
                            renders++;
                          };
                          return [states[idx], setState];
                        },
                        useEffect(fn, deps) {
                          const idx = effIdx++;
                          const prev = effects[idx];
                          const changed = !prev || deps === undefined || (Array.isArray(deps) && (!Array.isArray(prev) || deps.some((d, i) => !Object.is(d, prev[i]))));
                          if (changed) {
                            effects[idx] = deps;
                            fn();
                          }
                        }
                      };
                      const runRender = () => { hookIdx = 0; effIdx = 0; return Comp(); };
                      const initialRows = Object.freeze([{ id: 1, name: 'Keyboard' }]);
                      const Comp = createCartPanel(ReactMock, async () => { fetchCalls++; return initialRows; });
                      runRender(); await Promise.resolve(); await Promise.resolve();
                      runRender();
                      const view = runRender();
                      assert.equal(fetchCalls, 1, `Infinite useEffect loop: fetchOrders called ${fetchCalls} times (add [] deps!)`);
                      const prevItemsRef = view.items;
                      const prevLen = prevItemsRef.length;
                      const before = renders;
                      view.addItem({ id: 2, name: 'Mouse' });
                      const after = runRender();
                      assert.equal(prevItemsRef.length, prevLen, 'In-place mutation detected (items.push)! Use setItems(prev => [...prev, newItem]).');
                      assert.ok(renders > before, 'React skipped re-render because items was mutated in place! Use [...items, newItem].');
                      assert.equal(after.items.length, 2);
                      assert.equal(after.items[1].name, 'Mouse');
                    });
                    """
                ),
            }
            test_file = "cart.test.mjs"
        elif suite == "express":
            files = {
                "package.json": '{"type":"module"}\n',
                "api_router.js": code,
                "router.test.mjs": textwrap.dedent(
                    """\
                    import assert from 'node:assert/strict';
                    import test from 'node:test';
                    import { buildOrdersApp } from './api_router.js';

                    function execReq(headers, rawBody) {
                      const stack = [];
                      const app = {
                        use(...args) {
                          const fns = args.flat().filter(f => typeof f === 'function');
                          for (const fn of fns) stack.push({ m: 'USE', fn });
                        },
                        post(p, ...args) {
                          const fns = args.flat().filter(f => typeof f === 'function');
                          for (const fn of fns) stack.push({ m: 'POST', p, fn });
                        }
                      };
                      const jsonParser = (req, _res, next) => { req.body = JSON.parse(req.rawBody || '{}'); next(); };
                      buildOrdersApp(app, jsonParser);
                      let status = 200, sent = null, sends = 0, hdrErr = false;
                      const req = { method: 'POST', path: '/api/orders', headers, rawBody };
                      const res = {
                        status(c) { if (sends > 0) hdrErr = true; status = c; return this; },
                        json(o) { sends++; if (sends > 1) hdrErr = true; sent = o; return this; }
                      };
                      let idx = 0;
                      const next = () => {
                        while (idx < stack.length) {
                          const l = stack[idx++];
                          if (l.m === 'USE' || (l.m === 'POST' && l.p === req.path)) { l.fn(req, res, next); return; }
                        }
                      };
                      next();
                      return { status, sent, sends, hdrErr };
                    }

                    test('blocks unauthenticated POST /api/orders with 401 and no fallthrough', () => {
                      const r = execReq({}, '{"item":"Keyboard"}');
                      assert.equal(r.hdrErr, false, 'ERR_HTTP_HEADERS_SENT: add return before res.status(401)!');
                      assert.equal(r.status, 401);
                      assert.equal(r.sends, 1);
                    });

                    test('parses dynamic JSON body and attaches req.user before route -> 201', () => {
                      const dynItem = 'Headset-' + Math.floor(1000 + Math.random() * 9000);
                      const r = execReq({ authorization: 'Bearer dev-token' }, JSON.stringify({ item: dynItem }));
                      assert.equal(r.hdrErr, false);
                      assert.equal(r.status, 201);
                      assert.equal(r.sent?.item, dynItem, 'Route must read dynamic req.body.item (not hardcode Keyboard)');
                      assert.equal(r.sent?.user, 42);
                    });
                    """
                ),
            }
            test_file = "router.test.mjs"
        elif suite == "typescript":
            no_cmt = re.sub(r"/\*[\s\S]*?\*/", "", code)
            no_cmt = re.sub(r"(?<!:)//.*", "", no_cmt)
            has_any = bool(re.search(r":\s*any\b|\bas\s+any\b", no_cmt))
            fn_sig = re.search(
                r"(?:function\s+netPaidCents\s*\(\s*[a-zA-Z_$][\w$]*\s*:\s*OrderInput\s*\)(?:\s*:\s*([A-Za-z_$][\w$|\s]*))?|(?:const|let|var)\s+netPaidCents\s*=\s*\(\s*[a-zA-Z_$][\w$]*\s*:\s*OrderInput\s*\)(?:\s*:\s*([A-Za-z_$][\w$|\s]*))?\s*=>)",
                no_cmt,
            )
            if has_any or not fn_sig:
                return {"ok": False, "rc": 1, "suite": "typescript", "out": "✗ Strict TypeScript check failed: replace `order: any` with `order: OrderInput` (no `any` allowed!)."}
            ret_ann = (fn_sig.group(1) or fn_sig.group(2) or "").strip()
            if ret_ann and ret_ann != "number":
                return {"ok": False, "rc": 1, "suite": "typescript", "out": f"✗ Type error: netPaidCents must return `number`, not `{ret_ann}`!"}
            if re.search(r":\s*string\s*=\s*-?\d+\b", no_cmt) or re.search(r":\s*number\s*=\s*['\"`]", no_cmt):
                return {"ok": False, "rc": 1, "suite": "typescript", "out": "✗ Type mismatch detected: cannot assign a number literal to a `string` variable (or string literal to `number`)."}
            files = {
                "package.json": '{"type":"module"}\n',
                "order_total.ts": code,
                "order_total.test.ts": textwrap.dedent(
                    """\
                    import assert from 'node:assert/strict';
                    import test from 'node:test';
                    import { netPaidCents } from './order_total.ts';

                    test('handles paid orders with optional discount present and omitted (dynamic amounts)', () => {
                      assert.equal(netPaidCents({ id: 'O-1', subtotalCents: 10000, status: 'paid', discount: { percent: 15 } }), 8500);
                      assert.equal(netPaidCents({ id: 'O-2', subtotalCents: 10000, status: 'paid' }), 10000);
                      const sub = 20000 + Math.floor(Math.random() * 50) * 100;
                      assert.equal(netPaidCents({ id: 'O-DYN', subtotalCents: sub, status: 'paid', discount: { percent: 20 } }), Math.round(sub * 0.8));
                    });

                    test('narrows discriminated union status so refunded/pending return 0 without requiring subtotalCents', () => {
                      assert.equal(netPaidCents({ id: 'O-3', status: 'refunded', refundedAt: '2026-12-28T10:00:00Z' }), 0);
                      assert.equal(netPaidCents({ id: 'O-4', status: 'pending' }), 0);
                    });
                    """
                ),
            }
            test_file = "order_total.test.ts"
            safe_write_repo_files(tdir, files)
            # If local tsc is installed, run real strict compiler check first!
            if check_tsc_runtime():
                tsc_rc, tsc_out = _run(["tsc", "--noEmit", "--strict", "--target", "es2022", "--module", "esnext", "order_total.ts"], tdir, timeout=15)
                if tsc_rc != 0:
                    return {"ok": False, "rc": tsc_rc, "suite": "typescript", "out": f"✗ Real tsc --strict failed:\n{tsc_out}"}
            rc, out = _run(["node", "--test", test_file], tdir, timeout=10)
            engine_note = "Real tsc --strict + Node.js" if check_tsc_runtime() else "Node 24 type-strip + static strict check (install `tsc` for full compiler checks)"
            record_log("INFO" if rc == 0 else "ERROR", "200" if rc == 0 else "502", "orderflow-api", f"{engine_note} ('typescript'): {'PASS' if rc == 0 else 'FAIL'}", out[-400:])
            return {"ok": rc == 0, "rc": rc, "suite": suite, "tsc": check_tsc_runtime(), "out": f"[{engine_note}]\n{out}"}
        else:
            files = {
                "package.json": '{"type":"module"}\n',
                "checkout_service.js": code,
                "checkout.test.mjs": textwrap.dedent(
                    """\
                    import assert from 'node:assert/strict';
                    import test from 'node:test';
                    import { getReceiptSummary } from './checkout_service.js';

                    test('awaits dynamic async order fetch cleanly (must invoke fetchOrderAsync)', async () => {
                      let calls = 0;
                      const dynId = 'O-' + Math.floor(1000 + Math.random() * 9000);
                      const dynTotal = 9900 + Math.floor(Math.random() * 50) * 100;
                      const res = await getReceiptSummary(dynId, async id => {
                        calls++;
                        assert.equal(id, dynId);
                        return { id, totalCents: dynTotal };
                      });
                      assert.equal(calls, 1, 'getReceiptSummary must await fetchOrderAsync(orderId) — do not hardcode response!');
                      assert.equal(res.ok, true);
                      assert.equal(res.status, 200);
                      assert.equal(res.totalCents, dynTotal);
                    });

                    test('catches rejected Promise without crashing process', async () => {
                      let calls = 0;
                      const res = await getReceiptSummary('O-902', async () => { calls++; throw new Error('upstream timeout'); });
                      assert.equal(calls, 1);
                      assert.equal(res.ok, false);
                      assert.ok([500, 502, 503].includes(res.status), `Expected 5xx status, got ${res.status}`);
                    });
                    """
                ),
            }
            test_file = "checkout.test.mjs"
        safe_write_repo_files(tdir, files)
        rc, out = _run(["node", "--test", test_file], tdir, timeout=10)
        record_log("INFO" if rc == 0 else "ERROR", "200" if rc == 0 else "502", "orderflow-api", f"Real Node.js suite '{suite}': {'PASS' if rc == 0 else 'FAIL'}", out[-400:])
        return {"ok": rc == 0, "rc": rc, "suite": suite, "out": out}


def handle_migration(sandbox: Path, payload: dict) -> dict:
    """Execute the learner's SQL schema migration against a REAL populated SQLite3 users table."""
    sql = str(payload.get("sql", "")).strip()
    if not sql:
        return {"ok": False, "out": "Empty migration SQL"}
    # Strip SQL comments BEFORE checking for destructive statements
    sql_no_cmt = re.sub(r"/\*[\s\S]*?\*/", " ", sql)
    sql_no_cmt = re.sub(r"--[^\n]*", " ", sql_no_cmt)
    if re.search(r"\b(drop\s+table|truncate\s+table|delete\s+from|update\s+users)\b", sql_no_cmt, re.I):
        return {"ok": False, "out": "✗ BLOCKED: Destructive DROP/DELETE/UPDATE statements modify or wipe existing production data!"}
    conn = sqlite3.connect(":memory:")
    try:
        conn.executescript(
            """
            CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, locked INTEGER);
            INSERT INTO users VALUES (42,'maya@example.com',1),(87,'leo@example.com',0),(93,'ann@example.com',0),(104,'kai@example.com',0);
            """
        )
        before_rows = conn.execute("SELECT id, email, locked FROM users ORDER BY id").fetchall()
        # Allow Postgres schema prefix public.users and ADD COLUMN IF NOT EXISTS gracefully in SQLite3
        exec_sql = re.sub(r"(?i)\bpublic\.users\b", "users", sql_no_cmt)
        exec_sql = re.sub(r"(?i)\bADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\b", "ADD COLUMN", exec_sql)
        conn.executescript(exec_sql)
        col_info = conn.execute("PRAGMA table_info(users)").fetchall()
        cols = [r[1] for r in col_info]
        after_rows = conn.execute("SELECT id, email, locked FROM users ORDER BY id").fetchall()
        if "phone" not in cols:
            return {"ok": False, "out": f"✗ Migration ran, but column 'phone' was not added to users (columns: {', '.join(cols)})."}
        phone_meta = next((r for r in col_info if r[1] == "phone"), None)
        phone_type = str(phone_meta[2] if phone_meta else "").upper()
        if phone_type and not any(t in phone_type for t in ("TEXT", "CHAR", "VARCHAR")):
            return {"ok": False, "out": f"✗ Column 'phone' should be a string type (TEXT / VARCHAR), got '{phone_type}'."}
        if after_rows != before_rows:
            return {"ok": False, "out": "✗ Existing user rows were modified or lost during migration! Keep all 4 existing users intact."}
        record_log("INFO", "200", "orderflow-api", "Real SQLite3 migration 004_add_phone.sql applied (4/4 rows intact)", ", ".join(cols))
        return {"ok": True, "cols": cols, "rowsPreserved": len(after_rows), "out": f"✓ Real SQLite3 migration succeeded! Columns: {', '.join(cols)} · All {len(after_rows)}/4 existing users preserved cleanly."}
    except Exception as exc:
        record_log("ERROR", "500", "orderflow-api", f"Real SQLite3 migration failed: {exc}", sql[:200])
        return {"ok": False, "out": f"✗ Real SQLite3 OperationalError: {exc}\nHint: Adding NOT NULL to a table with existing rows requires a DEFAULT (e.g. DEFAULT '')."}
    finally:
        conn.close()


def handle_burst(sandbox: Path, payload: dict) -> dict:
    """Run real sentinel replay + 10 concurrent threads against the learner's live src/payments.py."""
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
            import ast, json, sys, threading
            from concurrent.futures import ThreadPoolExecutor
            sys.path.insert(0, "src")

            class TrackedDict(dict):
                def __init__(self):
                    super().__init__()
                    self.writes = 0
                    self.lock = threading.Lock()
                def __setitem__(self, k, v):
                    with self.lock:
                        self.writes += 1
                        super().__setitem__(k, v)
                def setdefault(self, k, default=None):
                    with self.lock:
                        if k not in self:
                            self.writes += 1
                        return super().setdefault(k, default)
                def update(self, *args, **kwargs):
                    with self.lock:
                        items = dict(*args, **kwargs)
                        self.writes += len(items)
                        return super().update(items)

            # Instrument charge-receipt construction via AST so simulated debits are measured directly
            src_txt = open("src/payments.py", encoding="utf-8").read()
            tree = ast.parse(src_txt)
            early_receipt_before_check = False
            uses_setdefault_eager = "setdefault(" in src_txt
            for node in ast.walk(tree):
                if isinstance(node, ast.FunctionDef) and node.name == "charge_order":
                    first_receipt_line = None
                    first_cache_check_line = None
                    for sub in ast.walk(node):
                        ln = getattr(sub, "lineno", None)
                        is_rec_dict = isinstance(sub, ast.Dict) and any(
                            isinstance(k, ast.Constant) and k.value == "charge_id" for k in sub.keys
                        )
                        is_rec_call = (
                            isinstance(sub, ast.Call)
                            and isinstance(sub.func, ast.Name)
                            and sub.func.id == "dict"
                            and any(kw.arg == "charge_id" for kw in sub.keywords)
                        )
                        if is_rec_dict or is_rec_call:
                            if first_receipt_line is None or (ln and ln < first_receipt_line):
                                first_receipt_line = ln
                        if isinstance(sub, (ast.If, ast.Compare, ast.Subscript, ast.Call)):
                            seg = ast.get_source_segment(src_txt, sub) or ""
                            if "PROCESSED_KEYS" in seg and ("in " in seg or ".get(" in seg):
                                if first_cache_check_line is None or (ln and ln < first_cache_check_line):
                                    first_cache_check_line = ln
                    if first_receipt_line is not None and (first_cache_check_line is None or first_receipt_line < first_cache_check_line):
                        early_receipt_before_check = True

            charge_lock = threading.Lock()
            charge_counter = [0]
            def _record_charge(val):
                with charge_lock:
                    charge_counter[0] += 1
                return val

            class _ChargeInstrumenter(ast.NodeTransformer):
                def visit_Dict(self, node):
                    self.generic_visit(node)
                    if any(isinstance(k, ast.Constant) and k.value == "charge_id" for k in node.keys):
                        return ast.copy_location(
                            ast.Call(func=ast.Name(id="__record_charge", ctx=ast.Load()), args=[node], keywords=[]),
                            node,
                        )
                    return node
                def visit_Call(self, node):
                    self.generic_visit(node)
                    if isinstance(node.func, ast.Name) and node.func.id == "dict" and any(kw.arg == "charge_id" for kw in node.keywords):
                        return ast.copy_location(
                            ast.Call(func=ast.Name(id="__record_charge", ctx=ast.Load()), args=[node], keywords=[]),
                            node,
                        )
                    return node

            inst_tree = ast.fix_missing_locations(_ChargeInstrumenter().visit(ast.parse(src_txt)))
            pay_ns = {{"__name__": "payments", "__record_charge": _record_charge}}
            exec(compile(inst_tree, "src/payments.py", "exec"), pay_ns)
            charge_fn = pay_ns["charge_order"]

            # 1. Sentinel test: if key is ALREADY cached, charge_order MUST return cached receipt without overwriting or charging!
            td_map = TrackedDict()
            td_map["__sentinel__"] = {{"ok": True, "charge_id": "chg-sentinel-keep", "amount_cents": {amount}}}
            td_map.writes = 0
            charge_counter[0] = 0
            pay_ns["PROCESSED_KEYS"] = td_map
            st_s, rec_s = charge_fn({{"Idempotency-Key": "__sentinel__"}}, {{"amount_cents": {amount}}})
            sentinel_ok = (st_s == 200 and isinstance(rec_s, dict) and rec_s.get("charge_id") == "chg-sentinel-keep" and td_map.writes == 0 and charge_counter[0] == 0)

            # 2. Sequential replay check (2 calls with same key -> exactly 1 write, <=1 charge, identical receipt)
            td_seq = TrackedDict()
            charge_counter[0] = 0
            pay_ns["PROCESSED_KEYS"] = td_seq
            s1, r1 = charge_fn({{"Idempotency-Key": {key!r}}}, {{"amount_cents": {amount}}})
            s2, r2 = charge_fn({{"Idempotency-Key": {key!r}}}, {{"amount_cents": {amount}}})
            seq_charges = charge_counter[0]
            seq_ok = (s1 == 200 and s2 == 200 and isinstance(r1, dict) and r1 == r2 and td_seq.writes == 1 and seq_charges <= 1 and len(td_seq) == 1)

            # 3. 10-thread concurrent burst with Barrier
            td_burst = TrackedDict()
            charge_counter[0] = 0
            pay_ns["PROCESSED_KEYS"] = td_burst
            barrier = threading.Barrier(10)
            def one_call(i):
                barrier.wait(timeout=3)
                return charge_fn({{"Idempotency-Key": {key!r}}}, {{"amount_cents": {amount}}})
            with ThreadPoolExecutor(max_workers=10) as ex:
                res = list(ex.map(one_call, range(10)))

            statuses = [s for s, _ in res]
            receipts = [r for _, r in res]
            cache_size = len(td_burst)
            burst_writes = td_burst.writes
            burst_charges = charge_counter[0]
            serialized = [json.dumps(r, sort_keys=True, default=str) for r in receipts if isinstance(r, dict)]
            distinct_receipts = len(set(serialized))
            identical_receipts = (
                len(receipts) == 10
                and len(serialized) == 10
                and distinct_receipts == 1
                and all(r.get("ok") is True for r in receipts if isinstance(r, dict))
            )
            # Never infer charge count from cache_size: measure actual concurrent writes, side effects, and distinct receipts
            actual_charges = max(burst_writes, burst_charges, distinct_receipts)
            ok = (
                sentinel_ok
                and seq_ok
                and not early_receipt_before_check
                and not uses_setdefault_eager
                and all(s == 200 for s in statuses)
                and identical_receipts
                and cache_size == 1
                and burst_writes == 1
                and actual_charges == 1
            )
            replays_reported = max(0, 10 - actual_charges) if (all(s == 200 for s in statuses) and identical_receipts and actual_charges >= 1) else 0
            err_msg = ""
            if not sentinel_ok or early_receipt_before_check or uses_setdefault_eager:
                err_msg = "Double-charge bug: check `if key in PROCESSED_KEYS: return 200, PROCESSED_KEYS[key]` BEFORE creating/charging a receipt!"
            elif not seq_ok:
                err_msg = f"Sequential replay created {{td_seq.writes}} cache writes / {{seq_charges}} charges instead of 1!"
            elif not identical_receipts:
                err_msg = f"Concurrent burst returned {{distinct_receipts}} distinct receipts instead of 1 identical cached receipt!"
            elif burst_writes != 1 or actual_charges != 1:
                err_msg = f"Concurrency race detected: 10 threads performed {{burst_writes}} cache write(s) and {{actual_charges}} charge(s) instead of 1! Protect check-and-charge with a threading.Lock()."
            print(json.dumps({{
                "ok": ok,
                "requests": 10,
                "cacheSize": cache_size,
                "burstWrites": burst_writes,
                "burstCharges": burst_charges,
                "distinctReceipts": distinct_receipts,
                "identicalReceipts": identical_receipts,
                "chargesCreated": actual_charges,
                "replays": replays_reported,
                "sentinelOk": sentinel_ok,
                "seqWrites": td_seq.writes,
                "out": err_msg,
                "sample": receipts[0] if receipts else {{}},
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
                ".dockerignore": str(payload.get("dockerignore") or ".env\n.git/\n__pycache__/\n*.pyc\n.venv/\n"),
                "requirements.txt": "# sandbox build context\n",
                "src/routes.py": "def health():\n    return 200, {'status': 'ok'}\n\nif __name__ == '__main__':\n    print('OrderFlow API container ready')\n",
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


def handle_http_live(sandbox: Path, payload: dict) -> dict:
    """Execute a REAL loopback HTTP POST request against an ephemeral local Python HTTPServer."""
    mode = str(payload.get("mode", "cors"))
    origin = str(payload.get("origin", "http://shop.orderflow.local:3000"))

    if mode == "cors":
        cors_code = str(payload.get("corsCode", ""))
        web_code = str(payload.get("webCode", ""))
        free_port = int(payload.get("freePort", 8081))

        allowed_origins: list[str] = []
        cors_err = ""
        with tempfile.TemporaryDirectory(dir=str(sandbox), prefix="cors_") as td:
            tdir = Path(td)
            safe_write_repo_files(tdir, {"cors_config.py": cors_code})
            rc, out = _run(
                [sys.executable, "-c", "import json, cors_config; print(json.dumps(list(getattr(cors_config, 'ALLOWED_ORIGINS', []))))"],
                tdir,
                timeout=5,
            )
            if rc == 0:
                try:
                    allowed_origins = [str(x) for x in json.loads(out.splitlines()[-1])]
                except Exception as exc:
                    cors_err = str(exc)
            else:
                cors_err = out

        clean_js = re.sub(r"(?<!:)//.*", "", re.sub(r"/\*[\s\S]*?\*/", "", web_code))
        url_match = re.search(r"fetch\s*\(\s*(['\"`])([^'\"`]+)\1", clean_js)
        target_url = url_match.group(2) if url_match else ""
        if not target_url:
            vm = re.search(r"fetch\s*\(\s*([A-Za-z_$][\w$]*)", clean_js)
            if vm:
                decl = re.search(rf"\b(?:const|let|var)\s+{re.escape(vm.group(1))}\s*=\s*(['\"`])([^'\"`]+)\1", clean_js)
                if decl:
                    target_url = decl.group(2)
        if "${" in target_url:
            for m in re.finditer(r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(['\"`])([^'\"`]+)\2", clean_js):
                target_url = target_url.replace("${" + m.group(1) + "}", m.group(3))

        meth_m = re.search(r"method\s*:\s*(['\"`])\s*([A-Za-z]+)\s*\1", clean_js, re.I)
        http_method = (meth_m.group(2).upper() if meth_m else "GET")
        path_only = "/" + target_url.split("://", 1)[-1].split("/", 1)[-1] if "://" in target_url else (target_url or "/api/v1/ordres")
        if "${" in path_only or not path_only.startswith("/"):
            path_only = "/invalid-template-url"
        port_ok = (f":{free_port}/" in target_url) or target_url.startswith("/")
        cors_allowed = origin in allowed_origins

        class LiveCorsHandler(BaseHTTPRequestHandler):
            def log_message(self, fmt: str, *args) -> None:
                pass

            def do_GET(self) -> None:
                body = json.dumps({"error": "Method Not Allowed — checkout requires POST"}).encode()
                self.send_response(405)
                self.send_header("Content-Type", "application/json")
                if cors_allowed:
                    self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def do_POST(self) -> None:
                if self.path in ("/api/v1/orders", "/orders") and port_ok:
                    body = json.dumps({"ok": True, "order_id": "W-209", "engine": "Live PC Loopback HTTP"}).encode()
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json")
                    if cors_allowed:
                        self.send_header("Access-Control-Allow-Origin", origin)
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                else:
                    body = b"<html><h1>404 Not Found</h1></html>"
                    self.send_response(404)
                    self.send_header("Content-Type", "text/html")
                    if cors_allowed:
                        self.send_header("Access-Control-Allow-Origin", origin)
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)

        srv = ThreadingHTTPServer(("127.0.0.1", 0), LiveCorsHandler)
        ep_port = srv.server_address[1]
        th = threading.Thread(target=srv.handle_request, daemon=True)
        th.start()
        t0 = time.perf_counter()
        status_code, resp_ct, resp_acao, resp_body = 0, "", "", ""
        try:
            req_data = b'{"item":"Pro Keyboard"}' if http_method == "POST" else None
            req = Request(f"http://127.0.0.1:{ep_port}{path_only}", data=req_data, method=http_method, headers={"Origin": origin, "Content-Type": "application/json"})
            with urlopen(req, timeout=4) as resp:
                status_code = resp.status
                resp_ct = resp.headers.get("Content-Type", "")
                resp_acao = resp.headers.get("Access-Control-Allow-Origin", "")
                resp_body = resp.read().decode("utf-8", errors="replace")
        except HTTPError as herr:
            status_code = herr.code
            resp_ct = herr.headers.get("Content-Type", "")
            resp_acao = herr.headers.get("Access-Control-Allow-Origin", "")
            resp_body = herr.read().decode("utf-8", errors="replace")
            herr.close()
        except Exception as exc:
            status_code = 400
            resp_ct = "text/plain"
            resp_body = f"Invalid request URL ({target_url}): {exc}"
        finally:
            srv.server_close()
        ms = max(1, int((time.perf_counter() - t0) * 1000))
        ok = (status_code == 200) and (http_method == "POST") and (resp_acao == origin) and ("application/json" in resp_ct)
        record_log("INFO" if ok else "ERROR", str(status_code or 403), "orderflow-api", f"Real HTTP {http_method} {path_only} -> {status_code} (ACAO={resp_acao or 'MISSING'})", resp_body[:240])
        return {
            "ok": ok,
            "corsOk": resp_acao == origin,
            "pathOk": status_code == 200 and port_ok and http_method == "POST",
            "status": status_code,
            "contentType": resp_ct,
            "acao": resp_acao,
            "url": target_url or path_only,
            "body": resp_body,
            "ms": ms,
            "corsErr": cors_err,
        }

    expected_token = str(payload.get("expectedToken", ""))
    auth_header = str(payload.get("authHeader", ""))
    raw_body = str(payload.get("body", ""))
    strict_order_id = str(payload.get("expectedOrderId", ""))
    expected_uid = payload.get("expectedUserId")
    expected_email = str(payload.get("expectedEmail", ""))

    class LiveOrdersHandler(BaseHTTPRequestHandler):
        def log_message(self, fmt: str, *args) -> None:
            pass

        def do_POST(self) -> None:
            ln = int(self.headers.get("Content-Length", "0") or "0")
            raw = self.rfile.read(ln).decode("utf-8", errors="replace")
            if expected_token and self.headers.get("Authorization", "").strip() != f"Bearer {expected_token}":
                b = json.dumps({"error": "unauthorized", "hint": f"Expected Bearer {expected_token}"}).encode()
                self.send_response(401)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)
                return
            try:
                data = json.loads(raw)
            except Exception as exc:
                b = json.dumps({"error": "validation failed", "details": [f"Invalid JSON: {exc}"]}).encode()
                self.send_response(422)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)
                return
            errs: list[str] = []
            c = data.get("customer") if isinstance(data, dict) else None
            if not isinstance(c, dict):
                errs.append("customer must be an object")
            else:
                cid = c.get("id")
                if not isinstance(cid, int) or isinstance(cid, bool):
                    errs.append("customer.id must be an integer")
                elif expected_uid is not None and cid != int(expected_uid):
                    errs.append(f"customer.id must be {expected_uid}")
                em = c.get("email")
                if not isinstance(em, str) or not em.strip():
                    errs.append("customer.email is required (string)")
                elif expected_email and em.strip().lower() != expected_email.lower():
                    errs.append(f'customer.email must be "{expected_email}"')
            oid = data.get("order_id") if isinstance(data, dict) else None
            if strict_order_id and (not isinstance(oid, str) or oid.strip() != strict_order_id):
                errs.append(f'order_id must be "{strict_order_id}"')
            if errs:
                b = json.dumps({"error": "validation failed", "details": errs}).encode()
                self.send_response(422)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)
                return
            final_oid = oid.strip() if isinstance(oid, str) and oid.strip() else "A-102"
            code = 201 if strict_order_id else 200
            order_status = str(payload.get("orderStatus") or ("created" if strict_order_id else "queued"))
            # Persist created order into real local SQLite3 sandbox so #103/#105 SELECT sees matching status!
            db_path = sandbox / "orderflow.sqlite3"
            if not db_path.exists():
                seed_sqlite(db_path)
            try:
                sconn = sqlite3.connect(str(db_path))
                try:
                    sconn.execute(
                        "INSERT OR REPLACE INTO orders (order_id, user_id, status) VALUES (?, ?, ?)",
                        (final_oid, int(c["id"]), order_status),
                    )
                    sconn.commit()
                finally:
                    sconn.close()
            except sqlite3.Error as exc:
                record_log("ERROR", "500", "orderflow-api", f"SQLite3 order persistence failed: {exc}", f"order_id={final_oid}")
                err_b = json.dumps({"error": "sqlite_persistence_failed", "detail": str(exc)}).encode()
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(err_b)))
                self.end_headers()
                self.wfile.write(err_b)
                return
            b = json.dumps({"ok": True, "order_id": final_oid, "customer_id": c["id"], "status": order_status, "engine": "Live PC Loopback HTTP"}).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)

    srv = ThreadingHTTPServer(("127.0.0.1", 0), LiveOrdersHandler)
    ep_port = srv.server_address[1]
    th = threading.Thread(target=srv.handle_request, daemon=True)
    th.start()
    t0 = time.perf_counter()
    status_code, resp_body = 0, ""
    try:
        hdrs = {"Content-Type": "application/json"}
        if auth_header:
            hdrs["Authorization"] = auth_header
        req = Request(f"http://127.0.0.1:{ep_port}/orders", data=raw_body.encode("utf-8"), method="POST", headers=hdrs)
        with urlopen(req, timeout=4) as resp:
            status_code = resp.status
            resp_body = resp.read().decode("utf-8", errors="replace")
    except HTTPError as herr:
        status_code = herr.code
        resp_body = herr.read().decode("utf-8", errors="replace")
        herr.close()
    finally:
        srv.server_close()
    ms = max(1, int((time.perf_counter() - t0) * 1000))
    ok = status_code in (200, 201)
    record_log("INFO" if ok else "ERROR", str(status_code), "orderflow-api", f"Real HTTP POST /orders -> {status_code} ({ms} ms)", resp_body[:240])
    return {"ok": ok, "status": status_code, "body": resp_body, "ms": ms}


def handle_ci_live(sandbox: Path, payload: dict) -> dict:
    """Parse .github/workflows/ci.yml into structured steps and run a REAL isolated subprocess CI test."""
    ci_yaml = str(payload.get("ciYaml", ""))
    env_key = str(payload.get("envKey", "SERVICE_TOKEN")).strip()
    cart_py = str(payload.get("cartPy", ""))
    lines = ci_yaml.splitlines()

    global_env: dict[str, str] = {}
    steps: list[dict] = []
    cur_step: dict | None = None
    in_env = False
    env_indent = -1
    env_target: dict[str, str] = global_env
    in_run_block = False
    run_indent = -1

    def _split_cmds(line: str) -> list[str]:
        parts = re.split(r"(?:&&|;|\|\|)", line)
        out = []
        for p in parts:
            s = p.strip()
            # Strip leading VAR=VAL shell env prefixes
            while True:
                m = re.match(r"^([A-Za-z_][A-Za-z0-9_]*)=([^\s]+)\s+(.+)$", s)
                if not m:
                    break
                s = m.group(3).strip()
            if s:
                out.append(s)
        return out

    def _is_pip_install(cmd: str) -> bool:
        return bool(re.match(r"^(?:pip3?|python3?\s+-m\s+pip)\s+install\b.*-r\s+\S*requirements\.txt", cmd))

    def _is_pytest(cmd: str) -> bool:
        return bool(re.match(r"^(?:pytest|python3?\s+-m\s+pytest)\b", cmd))

    for ln in lines:
        if not ln.strip() or ln.strip().startswith("#"):
            continue
        ind = len(ln) - len(ln.lstrip(" "))
        st = ln.strip()
        if in_run_block:
            if ind > run_indent and cur_step is not None:
                cur_step["runs"].append(st)
                continue
            in_run_block = False
        if in_env:
            if ind > env_indent:
                em = re.match(r"^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.+)$", st)
                if em:
                    val = em.group(2).strip().strip('"').strip("'")
                    if val and val.lower() not in ("null", "~"):
                        env_target[em.group(1)] = val
                continue
            in_env = False
        dash_m = re.match(r"^(-\s+)", st)
        key_ind = ind + (len(dash_m.group(1)) if dash_m else 0)
        if dash_m:
            cur_step = {"uses": "", "runs": [], "env": {}, "inline_env": {}}
            steps.append(cur_step)
        if cur_step is not None:
            um = re.search(r"uses\s*:\s*(\S+)", st)
            if um:
                cur_step["uses"] = um.group(1)
            rm = re.match(r"^(?:-\s*)?run\s*:\s*(.*)$", st)
            if rm:
                rhs = rm.group(1).strip()
                if rhs in ("|", ">", "|-", ">-"):
                    in_run_block = True
                    run_indent = key_ind
                elif rhs:
                    cur_step["runs"].append(rhs)
        if re.match(r"^(?:-\s*)?env\s*:\s*$", st):
            in_env = True
            env_indent = key_ind
            env_target = cur_step["env"] if (cur_step is not None and ind >= 6) else global_env

    has_checkout = any("actions/checkout@" in s["uses"] for s in steps)
    has_py = any("actions/setup-python@" in s["uses"] for s in steps)
    install_order = -1
    first_test_order = -1
    cmd_seq = 0
    env_vars: dict[str, str] = dict(global_env)

    for step in steps:
        step_is_test = False
        for rline in step["runs"]:
            rline_has_test = False
            for cmd in _split_cmds(rline):
                cmd_seq += 1
                if _is_pip_install(cmd) and install_order < 0:
                    install_order = cmd_seq
                if _is_pytest(cmd):
                    if first_test_order < 0:
                        first_test_order = cmd_seq
                    step_is_test = True
                    rline_has_test = True
            if rline_has_test:
                im = re.search(rf"\b{re.escape(env_key)}=([^\s;]+)", rline)
                if im:
                    env_vars[env_key] = im.group(1).strip('"').strip("'")
        if step_is_test:
            env_vars.update(step["env"])

    install_before_test = install_order >= 0 and first_test_order >= 0 and install_order < first_test_order
    if not (has_checkout and has_py and install_before_test):
        return {
            "ok": False,
            "hasCheckout": has_checkout,
            "hasPy": has_py,
            "hasInstallBeforeTest": install_before_test,
            "hasToken": env_key in env_vars,
            "out": (
                "✗ actions/checkout@v4 missing" if not has_checkout else
                "✗ actions/setup-python@v5 missing" if not has_py else
                "✗ ModuleNotFoundError: No module named 'pytest' — run real `pip install -r requirements.txt` BEFORE `pytest -q` (no echo stubs)!"
            ),
        }

    clean_env = {"PATH": os.environ.get("PATH", ""), "SYSTEMROOT": os.environ.get("SYSTEMROOT", "")}
    clean_env.update(env_vars)
    with tempfile.TemporaryDirectory(dir=str(sandbox), prefix="cirun_") as td:
        tdir = Path(td)
        cart_test_block = ""
        files: dict[str, str] = {}
        if cart_py.strip():
            files["src/cart.py"] = cart_py
            cart_test_block = (
                "    def test_cart_module_valid(self):\n"
                "        import sys\n"
                "        sys.path.insert(0, 'src')\n"
                "        import cart\n"
                "        self.assertTrue(callable(getattr(cart, 'add_item', None)))\n"
                "        self.assertEqual(cart.add_item('ci-1'), ['ci-1'])\n"
            )
        files["tests/test_ci_config.py"] = (
            "import os, unittest\n\n"
            "class TestCIConfig(unittest.TestCase):\n"
            "    def test_required_env_var(self):\n"
            f"        tok = os.environ[{env_key!r}]\n"
            "        self.assertTrue(len(tok.strip()) > 0)\n"
            + cart_test_block
            + "\nif __name__ == '__main__':\n    unittest.main(verbosity=2)\n"
        )
        safe_write_repo_files(tdir, files)
        rc, out = _run([sys.executable, "-m", "unittest", "discover", "-s", "tests", "-v"], tdir, timeout=10, env=clean_env)
        record_log("INFO" if rc == 0 else "ERROR", "200" if rc == 0 else "500", "orderflow-api", f"Real Local CI Runner: {'GREEN' if rc == 0 else 'FAILED'}", out[-350:])
        return {
            "ok": rc == 0,
            "hasCheckout": has_checkout,
            "hasPy": has_py,
            "hasInstallBeforeTest": install_before_test,
            "hasToken": env_key in env_vars,
            "rc": rc,
            "out": out,
        }


LINUX_SHIMS_SETUP = r"""
cat <<'EOF' > /usr/local/bin/ps
#!/usr/bin/env python3
import os
print(f"{'PID':>6} {'STAT':<5} COMMAND")
for pid in sorted((int(p) for p in os.listdir('/proc') if p.isdigit())):
    try:
        cmd = open(f'/proc/{pid}/cmdline', 'rb').read().replace(b'\x00', b' ').decode('utf-8', 'replace').strip()
        if not cmd:
            cmd = '[' + open(f'/proc/{pid}/comm').read().strip() + ']'
        stat = open(f'/proc/{pid}/stat').read().split()[2]
        print(f"{pid:>6} {stat:<5} {cmd}")
    except Exception:
        pass
EOF
cat <<'EOF' > /usr/local/bin/ss
#!/usr/bin/env python3
import os, socket, struct
inode_map = {}
for pid in (p for p in os.listdir('/proc') if p.isdigit()):
    fd_dir = f'/proc/{pid}/fd'
    try:
        cmd = open(f'/proc/{pid}/cmdline', 'rb').read().replace(b'\x00', b' ').decode('utf-8', 'replace').strip()
        for fd in os.listdir(fd_dir):
            link = os.readlink(f'{fd_dir}/{fd}')
            if link.startswith('socket:['):
                inode_map[link[8:-1]] = (pid, cmd)
    except Exception:
        pass
print(f"{'State':<8} {'Local Address:Port':<24} Process")
for line in open('/proc/net/tcp').readlines()[1:]:
    parts = line.split()
    if parts[3] != '0A':
        continue
    ip_hex, port_hex = parts[1].split(':')
    ip = socket.inet_ntoa(struct.pack('<L', int(ip_hex, 16)))
    port = int(port_hex, 16)
    pid, cmd = inode_map.get(parts[9], ('?', '?'))
    print(f"{'LISTEN':<8} {f'{ip}:{port}':<24} pid={pid} ({cmd})")
EOF
cat <<'EOF' > /usr/local/bin/curl
#!/usr/bin/env python3
import sys
from urllib.request import Request, urlopen
from urllib.error import HTTPError
args = sys.argv[1:]
head_only = any(a in ('-I', '--head') for a in args)
show_hdr = head_only or any(a in ('-i', '--include') for a in args)
url = next((a for a in args if a.startswith('http://') or a.startswith('https://')), '')
if not url:
    print('curl: missing URL', file=sys.stderr)
    sys.exit(2)
try:
    req = Request(url, method='HEAD' if head_only else 'GET')
    with urlopen(req, timeout=4) as r:
        if show_hdr:
            print(f"HTTP/1.1 {r.status} {r.reason}")
            for k, v in r.headers.items():
                print(f"{k}: {v}")
            print()
        if not head_only:
            print(r.read().decode('utf-8', 'replace'))
except HTTPError as e:
    if show_hdr:
        print(f"HTTP/1.1 {e.code} {e.reason}")
        for k, v in e.headers.items():
            print(f"{k}: {v}")
        print()
    if not head_only:
        print(e.read().decode('utf-8', 'replace'))
    sys.exit(22)
except Exception as e:
    print(f"curl: (7) Failed to connect: {e}", file=sys.stderr)
    sys.exit(7)
EOF
chmod +x /usr/local/bin/ps /usr/local/bin/ss /usr/local/bin/curl
mkdir -p /opt /etc/orderflow /var/log
"""


def _pick_linux_image() -> str:
    for img in ("local/orderflow-api:latest", "python:3.12-slim"):
        rc, out = _run(["docker", "images", "-q", img], ROOT, timeout=4)
        if rc == 0 and out.strip():
            return img
    return "python:3.12-slim"


def handle_linux(sandbox: Path, payload: dict) -> dict:
    """Real unscripted Linux container lab powered by Docker Desktop (--network=none, disposable)."""
    dk_ok, ver = check_docker_running()
    if not dk_ok:
        return {"ok": False, "dockerRunning": False, "out": "Docker Desktop is not running. Start Docker Desktop to launch the Real Linux Lab."}

    action = str(payload.get("action", "status"))
    scenario = str(payload.get("scenario", "port_hog"))
    cname = "orderflow-linux-lab"

    if action == "stop":
        rc, out = _run(["docker", "rm", "-f", cname], ROOT, timeout=10)
        return {"ok": True, "dockerRunning": True, "running": False, "out": out or "Linux lab container stopped."}

    if action == "status":
        rc, out = _run(["docker", "inspect", "-f", "{{.State.Running}}", cname], ROOT, timeout=5)
        running = rc == 0 and out.strip() == "true"
        return {"ok": True, "dockerRunning": True, "running": running, "version": ver}

    if action == "start":
        img = _pick_linux_image()
        _run(["docker", "rm", "-f", cname], ROOT, timeout=10)
        rc, out = _run(
            ["docker", "run", "-d", "--rm", "--name", cname, "--network=none", "--memory=256m", "--cpus=0.5", "--pids-limit=64", img, "sleep", "3600"],
            ROOT,
            timeout=120,
        )
        if rc != 0:
            return {"ok": False, "dockerRunning": True, "out": f"Failed to start Linux lab container ({img}): {out}"}

        setup_script = LINUX_SHIMS_SETUP
        if scenario == "port_hog":
            setup_script += r"""
cat <<'EOF' > /opt/rogue_worker.py
from http.server import BaseHTTPRequestHandler, HTTPServer
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(503); self.end_headers(); self.wfile.write(b'{"error":"rogue legacy worker hogging port 8080"}')
    def log_message(self, *a): pass
HTTPServer(('127.0.0.1', 8080), H).serve_forever()
EOF
cat <<'EOF' > /opt/orderflow_api.py
from http.server import BaseHTTPRequestHandler, HTTPServer
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        b = b'{"status":"healthy","service":"orderflow-api"}'
        self.send_response(200); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass
HTTPServer(('127.0.0.1', 8080), H).serve_forever()
EOF
cat <<'EOF' > /opt/start_api.sh
#!/bin/sh
python3 -c "import subprocess; subprocess.Popen(['python3', '/opt/orderflow_api.py'], stdin=subprocess.DEVNULL, stdout=open('/var/log/orderflow.log','wb'), stderr=subprocess.STDOUT, start_new_session=True)"
sleep 0.4
echo "Attempted to start orderflow-api (check ss -tlnp or curl -i http://127.0.0.1:8080/health)"
EOF
chmod +x /opt/start_api.sh
python3 -c "import subprocess; subprocess.Popen(['python3', '/opt/rogue_worker.py'], stdin=subprocess.DEVNULL, stdout=open('/var/log/rogue.log','wb'), stderr=subprocess.STDOUT, start_new_session=True)"
sleep 0.3
echo "FATAL: Address already in use (127.0.0.1:8080) — orderflow_api could not bind!" > /var/log/orderflow.log
"""
        elif scenario == "bad_perms":
            setup_script += r"""
echo "APP_MODE=production" > /etc/orderflow/app.conf
chmod 000 /etc/orderflow/app.conf
cat <<'EOF' > /opt/orderflow_api.py
import os, sys
from http.server import BaseHTTPRequestHandler, HTTPServer
os.setgid(65534); os.setuid(65534)
try:
    cfg = open('/etc/orderflow/app.conf').read().strip()
except Exception as e:
    print(f"FATAL startup error: {type(e).__name__}: {e}", flush=True)
    sys.exit(1)
class H(BaseHTTPRequestHandler):
    def do_HEAD(self):
        self.send_response(200); self.send_header('Content-Type','application/json'); self.end_headers()
    def do_GET(self):
        b = f'{{"status":"healthy","service":"orderflow-api","cfg":"{cfg}"}}'.encode()
        self.send_response(200); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass
print("INFO orderflow-api listening on 127.0.0.1:8080", flush=True)
HTTPServer(('127.0.0.1', 8080), H).serve_forever()
EOF
cat <<'EOF' > /opt/start_api.sh
#!/bin/sh
python3 -c "import subprocess; subprocess.Popen(['python3', '/opt/orderflow_api.py'], stdin=subprocess.DEVNULL, stdout=open('/var/log/orderflow.log','wb'), stderr=subprocess.STDOUT, start_new_session=True)"
sleep 0.5
cat /var/log/orderflow.log
EOF
chmod +x /opt/start_api.sh
python3 /opt/orderflow_api.py > /var/log/orderflow.log 2>&1 || true
"""
        elif scenario == "proxy_502":
            setup_script += r"""
cat <<'EOF' > /opt/upstream_api.py
from http.server import BaseHTTPRequestHandler, HTTPServer
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        b = b'{"status":"healthy","service":"orderflow-api","via":"reverse-proxy:8080->upstream:9000"}'
        self.send_response(200); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass
HTTPServer(('127.0.0.1', 9000), H).serve_forever()
EOF
cat <<'EOF' > /opt/reverse_proxy.py
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.request import urlopen
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        try:
            with urlopen('http://127.0.0.1:9000' + self.path, timeout=2) as r:
                b = r.read()
                self.send_response(r.status); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
        except Exception as e:
            open('/var/log/proxy.log', 'a').write(f"ERROR 502 Bad Gateway: upstream 127.0.0.1:9000 unreachable ({e})\n")
            b = b'{"error":"502 Bad Gateway","detail":"upstream 127.0.0.1:9000 connection refused"}'
            self.send_response(502); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass
HTTPServer(('127.0.0.1', 8080), H).serve_forever()
EOF
cat <<'EOF' > /opt/start_upstream.sh
#!/bin/sh
python3 -c "import subprocess; subprocess.Popen(['python3', '/opt/upstream_api.py'], stdin=subprocess.DEVNULL, stdout=open('/var/log/upstream.log','wb'), stderr=subprocess.STDOUT, start_new_session=True)"
sleep 0.4
echo "Started upstream orderflow-api on 127.0.0.1:9000 (verify with curl -i http://127.0.0.1:8080/health)"
EOF
chmod +x /opt/start_upstream.sh
python3 -c "import subprocess; subprocess.Popen(['python3', '/opt/reverse_proxy.py'], stdin=subprocess.DEVNULL, stdout=open('/var/log/proxy.log','wb'), stderr=subprocess.STDOUT, start_new_session=True)"
sleep 0.3
echo "ERROR 502 Bad Gateway: upstream 127.0.0.1:9000 connection refused (check ss -tlnp and /opt/start_upstream.sh)" > /var/log/proxy.log
"""
        elif scenario == "disk_bloat":
            setup_script += r"""
python3 -c "open('/var/log/debug-dump.log','wb').write(b'DEBUG verbose trace line...\n' * 800000)"
echo "WARN: Disk pressure on /var/log — large runaway log file detected (>10MB)!" > /var/log/orderflow.log
cat <<'EOF' > /opt/orderflow_api.py
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        sz = os.path.getsize('/var/log/debug-dump.log') if os.path.exists('/var/log/debug-dump.log') else 0
        if sz > 1_000_000:
            b = f'{{"error":"507 Insufficient Storage","detail":"/var/log/debug-dump.log is {sz//1048576}MB — truncate or remove it!"}}'.encode()
            self.send_response(507); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
            return
        b = b'{"status":"healthy","service":"orderflow-api","disk":"ok"}'
        self.send_response(200); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass
HTTPServer(('127.0.0.1', 8080), H).serve_forever()
EOF
python3 -c "import subprocess; subprocess.Popen(['python3', '/opt/orderflow_api.py'], stdin=subprocess.DEVNULL, stdout=open('/var/log/orderflow.log','ab'), stderr=subprocess.STDOUT, start_new_session=True)"
sleep 0.3
"""
        elif scenario == "config_hunt":
            setup_script += r"""
echo "API_TOKEN=wrong-staging-key" > /etc/orderflow/service.conf
echo "EXPECTED_API_TOKEN=prod-9941" > /etc/orderflow/expected.env
cat <<'EOF' > /opt/orderflow_api.py
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        cfg = open('/etc/orderflow/service.conf').read().strip()
        if 'API_TOKEN=prod-9941' not in cfg:
            b = b'{"error":"503 Config Mismatch","detail":"API_TOKEN in /etc/orderflow/service.conf does not match expected prod token (grep -rn API_TOKEN /etc/orderflow)"}'
            self.send_response(503); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
            return
        b = b'{"status":"healthy","service":"orderflow-api","config":"verified"}'
        self.send_response(200); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self, *a): pass
HTTPServer(('127.0.0.1', 8080), H).serve_forever()
EOF
python3 -c "import subprocess; subprocess.Popen(['python3', '/opt/orderflow_api.py'], stdin=subprocess.DEVNULL, stdout=open('/var/log/orderflow.log','wb'), stderr=subprocess.STDOUT, start_new_session=True)"
sleep 0.3
echo "ERROR: API_TOKEN mismatch in /etc/orderflow/service.conf — find expected token with grep -rn API_TOKEN /etc/orderflow" > /var/log/orderflow.log
"""
        else:
            setup_script += r"""
python3 -c '
import random
random.seed(42)
ips = [f"203.0.113.{i}" for i in range(10, 22)]
lines = []
for i in range(1660):
    ip = random.choice(ips)
    path = random.choice(["GET /health 200", "GET /api/orders 200", "POST /api/orders 201", "POST /api/login 200"])
    lines.append(f"{ip} - - [28/Dec/2026:14:{i%60:02d}:01] \"{path}\"")
for i in range(340):
    lines.append(f"198.51.100.77 - - [28/Dec/2026:14:{i%60:02d}:12] \"POST /api/login 429\"")
random.shuffle(lines)
open("/var/log/nginx-access.log", "w").write("\n".join(lines) + "\n")
'
rm -f /tmp/blocked_ip.txt
"""
        rc2, out2 = _run(["docker", "exec", cname, "sh", "-c", setup_script], ROOT, timeout=15)
        if rc2 != 0:
            return {"ok": False, "dockerRunning": True, "out": f"Linux lab setup failed: {out2}"}
        record_log("INFO", "200", "orderflow-api", f"Real Linux Lab booted ({scenario} on {img})", "Isolated --network=none container ready")
        return {"ok": True, "dockerRunning": True, "running": True, "scenario": scenario, "image": img, "out": f"✓ Booted isolated Linux container ({img}, --network=none) for scenario: {scenario}"}

    if action == "exec":
        cmd = str(payload.get("cmd", "")).strip()
        if not cmd:
            return {"ok": False, "dockerRunning": True, "out": "Empty command"}
        rc, out = _run(["docker", "exec", cname, "sh", "-c", cmd], ROOT, timeout=10)
        return {"ok": rc == 0, "dockerRunning": True, "rc": rc, "out": out or "(no output)"}

    if action == "verify":
        if scenario in ("port_hog", "bad_perms", "proxy_502", "disk_bloat", "config_hunt"):
            rc, out = _run(["docker", "exec", cname, "curl", "-i", "http://127.0.0.1:8080/health"], ROOT, timeout=6)
            has_200 = bool(re.search(r"^HTTP/\d\.\d\s+200\b", out, re.M))
            compact = out.replace(" ", "")
            ok = rc == 0 and has_200 and '"service":"orderflow-api"' in compact
            if ok and scenario == "proxy_502":
                ok = '"via":"reverse-proxy:8080->upstream:9000"' in compact
            return {
                "ok": ok,
                "dockerRunning": True,
                "out": "✓ Real Linux verification PASSED! orderflow-api responded HTTP 200 OK on 127.0.0.1:8080/health!\n" + out if ok else "✗ Not solved yet — http://127.0.0.1:8080/health is not serving orderflow-api HTTP 200 OK:\n" + out,
            }
        rc, out = _run(["docker", "exec", cname, "cat", "/tmp/blocked_ip.txt"], ROOT, timeout=5)
        ok = rc == 0 and out.strip() == "198.51.100.77"
        return {
            "ok": ok,
            "dockerRunning": True,
            "out": "✓ Exact match! /tmp/blocked_ip.txt contains abusive IP 198.51.100.77 (340 POST /api/login 429 hits)." if ok else f"✗ Expected /tmp/blocked_ip.txt to contain the top offender IP (got: {out.strip() or '(missing file)'}).",
        }

    return {"ok": False, "dockerRunning": True, "out": f"Unsupported linux action: {action}"}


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
                node_ok, node_ver, node_ts = check_node_runtime()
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
                        "node": node_ok,
                        "nodeVersion": node_ver,
                        "nodeTs": node_ts,
                        "tsc": check_tsc_runtime(),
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
            elif self.path == "/api/migration":
                self._send_json(200, handle_migration(sandbox, payload))
            elif self.path == "/api/burst":
                self._send_json(200, handle_burst(sandbox, payload))
            elif self.path == "/api/docker":
                self._send_json(200, handle_docker(sandbox, payload))
            elif self.path == "/api/http":
                self._send_json(200, handle_http_live(sandbox, payload))
            elif self.path == "/api/ci":
                self._send_json(200, handle_ci_live(sandbox, payload))
            elif self.path == "/api/linux":
                self._send_json(200, handle_linux(sandbox, payload))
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
    node_ok, node_ver, node_ts = check_node_runtime()
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), make_handler(sandbox, progress_file))
    print(f"OrderFlow Live PC Bridge running at http://127.0.0.1:{args.port}/")
    print(f"  Sandbox  : {sandbox}")
    print(f"  Progress : {progress_file}")
    print(f"  Python   : {sys.version.split()[0]}  |  SQLite : {sqlite3.sqlite_version}")
    print(f"  Node.js  : {node_ver + (' (native TS ✓)' if node_ts else ' (JS only; TS sim fallback)') if node_ok else 'Not found (JS/TS sim fallback)'}")
    print(f"  Docker   : {'Running (' + dk_ver + ')' if dk_ok else 'Not running (will simulate Docker until started)'}")
    print("  Press Ctrl+C or close this window when finished.")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        _run(["docker", "rm", "-f", "orderflow-linux-lab"], ROOT, timeout=8)
        srv.server_close()


if __name__ == "__main__":
    main()
