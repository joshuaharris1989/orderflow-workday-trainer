"""OrderFlow Live PC Bridge — localhost-only sandboxed runner for real Git, Python, SQLite3 & Docker.

Zero third-party dependencies (Python 3 stdlib only).
Serves index.html on http://127.0.0.1:8787 and jails all execution inside a disposable sandbox folder.
"""
from __future__ import annotations

import argparse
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

ROOT = Path(__file__).resolve().parent.parent
INDEX_HTML = ROOT / "index.html"
DEFAULT_SANDBOX = Path(tempfile.gettempdir()) / "orderflow-live-sandbox"

ALLOWED_GIT_SUBCMDS = {
    "clone", "status", "switch", "checkout", "branch", "log", "diff",
    "add", "commit", "push", "revert", "fetch", "merge", "show",
}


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

    # 2. Seed real bare Git remote (origin.git) so real git clone/commit/push work offline!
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
        shutil.rmtree(seed_dir, ignore_errors=True)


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

    # Rewrite fictional training remote URL to the real local bare origin.git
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

    if not repo.exists():
        # Auto-clone silently if user jumped directly to #102+ without running #101 in Live Mode
        _run(["git", "clone", str(origin), "orderflow"], work, timeout=15, env=_git_env())
        if payload.get("files"):
            safe_write_repo_files(repo, payload["files"])

    rc, out = _run(mapped, repo, timeout=15, env=_git_env())
    return {"ok": rc == 0, "rc": rc, "out": out or "(completed with exit code 0)"}


def handle_sql(sandbox: Path, payload: dict) -> dict:
    raw_sql = str(payload.get("sql", "")).strip()
    if not raw_sql:
        return {"ok": False, "out": "Empty SQL statement"}
    db_path = sandbox / "orderflow.sqlite3"
    conn = sqlite3.connect(str(db_path))
    try:
        # Map Postgres EXPLAIN ANALYZE -> SQLite EXPLAIN QUERY PLAN for genuine local query planning
        exec_sql = re.sub(r"(?i)^\s*EXPLAIN\s+(?:ANALYZE\s+)?", "EXPLAIN QUERY PLAN ", raw_sql)
        exec_sql = re.sub(r"(?i)\bCREATE\s+INDEX\s+CONCURRENTLY\b", "CREATE INDEX", exec_sql)
        cur = conn.cursor()
        cur.execute(exec_sql)
        if cur.description:
            cols = [d[0] for d in cur.description]
            rows = [dict(zip(cols, r)) for r in cur.fetchall()]
            return {"ok": True, "kind": "rows", "cols": cols, "rows": rows, "count": len(rows)}
        conn.commit()
        return {"ok": True, "kind": "exec", "rowcount": cur.rowcount, "out": f"SQLite3 OK (rowcount={cur.rowcount})"}
    except sqlite3.Error as exc:
        return {"ok": False, "kind": "error", "out": f"SQLite3 error: {exc}"}
    finally:
        conn.close()


def handle_python(sandbox: Path, payload: dict) -> dict:
    suite = str(payload.get("suite", "cart"))
    files = payload.get("files") or {}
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
                    def test_jwt_expiry(self):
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
        return {"ok": rc == 0, "rc": rc, "out": out}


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
        # Keep requirements.txt empty in the sandbox build context so real docker build completes fast offline/online
        safe_write_repo_files(
            bdir,
            {
                "Dockerfile": dockerfile,
                "requirements.txt": "# sandbox build context\n",
                "src/routes.py": "print('OrderFlow API container ready')\n",
            },
        )
        rc, out = _run(["docker", "build", "-t", tag, "."], bdir, timeout=90)
        return {"ok": rc == 0, "dockerRunning": True, "version": ver, "rc": rc, "out": out}
    return {"ok": False, "dockerRunning": True, "out": f"Unsupported docker action: {action}"}


def make_handler(sandbox: Path):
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
                    },
                )
                return

            self.send_error(404, "Not found")

        def do_POST(self) -> None:
            length = int(self.headers.get("Content-Length", "0") or "0")
            if length > 200_000:
                self._send_json(413, {"ok": False, "out": "Payload too large"})
                return
            try:
                raw = self.rfile.read(length) if length > 0 else b"{}"
                payload = json.loads(raw.decode("utf-8")) if raw else {}
            except Exception as exc:
                self._send_json(400, {"ok": False, "out": f"Invalid JSON: {exc}"})
                return

            if self.path == "/api/git":
                self._send_json(200, handle_git(sandbox, payload))
            elif self.path == "/api/sql":
                self._send_json(200, handle_sql(sandbox, payload))
            elif self.path == "/api/python":
                self._send_json(200, handle_python(sandbox, payload))
            elif self.path == "/api/docker":
                self._send_json(200, handle_docker(sandbox, payload))
            elif self.path == "/api/reset":
                init_sandbox(sandbox, force=True)
                self._send_json(200, {"ok": True, "out": f"Sandbox cleanly reset at {sandbox}"})
            else:
                self._send_json(404, {"ok": False, "out": "Unknown endpoint"})

    return LiveBridgeHandler


def main() -> None:
    parser = argparse.ArgumentParser(description="OrderFlow Live PC Bridge (localhost-only)")
    parser.add_argument("--port", type=int, default=8787)
    parser.add_argument("--sandbox", type=str, default=str(DEFAULT_SANDBOX))
    args = parser.parse_args()

    sandbox = Path(args.sandbox)
    init_sandbox(sandbox, force=False)
    dk_ok, dk_ver = check_docker_running()
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), make_handler(sandbox))
    print(f"OrderFlow Live PC Bridge running at http://127.0.0.1:{args.port}/")
    print(f"  Sandbox : {sandbox}")
    print(f"  Python  : {sys.version.split()[0]}  |  SQLite : {sqlite3.sqlite_version}")
    print(f"  Docker  : {'Running (' + dk_ver + ')' if dk_ok else 'Not running (will simulate Docker until started)'}")
    print("  Press Ctrl+C or close this window when finished.")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
