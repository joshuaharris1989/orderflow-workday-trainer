# OrderFlow — IT Workday Trainer

[![OrderFlow CI](https://github.com/joshuaharris1989/orderflow-workday-trainer/actions/workflows/ci.yml/badge.svg)](https://github.com/joshuaharris1989/orderflow-workday-trainer/actions/workflows/ci.yml)
**[Live Demo (GitHub Pages)](https://joshuaharris1989.github.io/orderflow-workday-trainer/)**

A lightweight, zero-dependency offline browser simulator built to help recent computer science graduates practice day-to-day software engineering debugging, safe production workflows, and technical interview defense.

Instead of flashcards or passive reading, you pick up tickets from teammates inside a simulated desktop workstation, inspect logs and code across familiar developer tools, apply scoped fixes, verify outcomes, and defend your decisions before closing each ticket.

## Quick Start

No installation, backend server, or internet connection is required for Browser Mode.

1. **Zero-Setup Browser Mode:** Open the **[Live Demo](https://joshuaharris1989.github.io/orderflow-workday-trainer/)** — or clone/download this repo and open `index.html` directly in Chrome, Edge, or Firefox.
2. **Optional Live PC Engine Mode (Real Python, SQLite3, Git, Node.js & Docker):**
   - **Windows:** Double-click `Start-OrderFlow-Live.bat` (or run `Pin-To-Desktop.bat` once to create a Desktop shortcut).
   - **macOS / Linux:** Run `./start-orderflow-live.sh` (or `python3 scripts/live_bridge.py --port 8787` and open `http://127.0.0.1:8787/`).
   - It launches a localhost-only sandboxed bridge at `http://127.0.0.1:8787/` and lights up a green **`⚡ LIVE PC`** badge automatically — keeping GitHub Pages 100% offline-capable.
3. Progress saves locally in your browser (`localStorage`, plus `~/.orderflow-progress.json` in Live PC Mode). Use an Incognito window or click **Reset** in the taskbar to start a fresh run or launch a randomized variant shift (`Shift #2+`).

### Sharing & Setup Prerequisites (Live PC Mode)

Anyone can clone or download this repo and run it safely on their own computer — **no personal GitHub credentials, SSH keys, Docker Hub logins, or `pip`/`npm` installs are required**:

- **Isolated by default:** The bridge creates a disposable local bare Git remote (`origin.git`) and SQLite database inside your OS temp directory (`orderflow-live-sandbox`), supplies fallback Git author env vars, and saves progress locally to `~/.orderflow-progress.json`. Your personal repos and global Git config are never modified.
- **Required for Live PC Mode:** Python 3.9+ (uses stdlib only; zero third-party packages).
- **Optional real tool runtimes** (any missing tool automatically falls back to the built-in browser simulator):
  - **Git CLI** on `PATH` — real cloning, branching, and 2-branch merge conflicts against the local temp `origin.git`.
  - **Docker Desktop / Docker Engine** (running) — real `docker build`, crashable `docker compose up`, and the isolated `--network=none` Real Linux Lab. On first use, Docker pulls `python:3.12-slim` anonymously from Docker Hub (you can pre-pull once with `docker pull python:3.12-slim`).
  - **Node.js 18+** on `PATH` — real `node --test` execution for Chapter 5 JS/React/Express tickets; **Node 22.18+ / 24+** enables native `.ts` execution for `#125`.
- **Ports:** The bridge defaults to `127.0.0.1:8787` (override with `--port 8788` or `./start-orderflow-live.sh 8788`); the live Docker Compose exercise maps host port `8081`.

## What You Practice

The simulator includes **25 connected tickets** organized into **5 chapters** (~25–30 minutes per chapter):

- **Chapter 1 · Setup & Build From Scratch (`#101`–`#103`):** Git cloning & feature branching, creating local `.env`, authoring a `Dockerfile`, running `docker build` + real `git add` / `git commit -m` / `git push`, and writing your first nested JSON API request (`201 Created`) and SQL `SELECT ... WHERE` verification query from a blank editor.
- **Chapter 2 · Core Debugging (`#104`–`#107`):** Docker port/environment crashes (real crashable `docker compose up` in Live PC Mode), reading multi-frame Python tracebacks & HTTP `401`/`422` schema fixes, read-first SQL `JOIN` & primary-key scoped `UPDATE`, and auditing an AI-generated pull request (real 2-branch Git merge conflict, weak tests, mutable defaults).
- **Chapter 3 · Production, Security, Browser & CI (`#108`–`#113`):** Layered staging triage (`nslookup` → TCP → logs → API), `403` IDOR authorization fixes, P1 triage with `git revert`, Browser DevTools (`F12`), CORS & HTML-vs-JSON `404` debugging, `.gitignore` secret hygiene & typosquatted dependency traps, and repairing a failing GitHub Actions CI pipeline.
- **Chapter 4 · Backend Hiring Bar (`#114`–`#118`):** SQL injection & parameterized queries, payment idempotency (`Idempotency-Key`) + real 10-thread concurrent burst + HTTP `429` (`Retry-After`), eliminating an `N+1` query bottleneck with CTEs (`WITH`) + `ROW_NUMBER()`, profiling `EXPLAIN ANALYZE` (`Seq Scan` → `CREATE INDEX` → `Index Scan`), and shipping a **3-file capstone** (`src/auth.py` JWT expiry, `src/orders_repo.py` cursor pagination, `tests/test_orders_api.py` + `pytest -v`).
- **Chapter 5 · Modern Cloud & Full-Stack Systems (`#119`–`#125`):** Node.js async/await, unhandled Promise rejections & `npm ci` (real `node --test` in Live PC Mode), Redis cache-aside TTLs & write invalidation (`redis.delete`), AWS Cloud IAM / S3 `403 AccessDenied` least-privilege policies, **React `useEffect` infinite loops & immutable state**, **Express/REST middleware ordering & 401 short-circuit guards**, **safe zero-downtime SQL schema migrations** on populated tables (real SQLite3), and **strict TypeScript interfaces, optional chaining (`?.`/`??`), & discriminated unions** (native Node 24 `.ts` execution in Live PC Mode).

### Workstation & Practice Modes
- **9 Desktop Apps + Real-Feel Shared Shell:** TeamChat, Sprint Board, VS Code, Docker Desktop, Datadog Log Explorer, Postman, Supabase Studio, Multi-Tab Browser (GitHub PR, Actions CI, Web + DevTools), and Windows Terminal — with a shared shell engine supporting `ls -la`, `cat`, `grep`, `git diff`, `git branch`, `docker ps`, `docker images`, `curl -i`, `lsof`, `chmod`, `pytest -v`, and `| grep` pipes.
- **Guided vs `⚡ Blind Exam` Mode & Spaced Repetition:** Toggle **Blind Exam** anytime in the top bar to replace step-by-step instructions with realistic vague coworker tickets and disable terminal autocomplete. Built-in 30-second **Spaced Recall** checks resurface earlier commands and missed defense topics before new tickets.
- **Half-Screen Responsive Tab Mode:** On narrow/half-screen viewports (`<1120px`), OrderFlow automatically switches from side-by-side windows to full-width tabbed apps (`Alt+1` / `Alt+2`) so editors and tables stay spacious.
- **Interview & Active-Recall Suite:** Procedural Endless On-Call queue, **10 Workplace DSA Patterns + Plain-English Big-O Defense** (real Python `unittest` + Big-O speed checks in Live PC Mode), **🐧 Real Linux Lab (6 Scenarios)** (disposable `--network=none` Docker Debian shell: port hog, `chmod`, log pipes, `502` reverse proxy, disk bloat, config hunt), 2-step Blind AI Eval Arena, unassisted **Postmortem** & **15m Mock Screen** drills with **`🎙️ Speak Your Answer` (Web Speech voice-to-text)**, Bug Hunts, operational step ordering, and an exportable Markdown STAR walkthrough sheet.
- **Runnable Local Companion Lab (`real-lab/`):** Real Python 3 + SQLite3 (`EXPLAIN QUERY PLAN`, parameterized SQL, JWT expiry, cursor pagination) + optional Docker lab you can run directly on your PC (`python real-lab/verify_local.py`).

## Project Structure

```text
orderflow-workday-trainer/
├── index.html                  # Generated single-file offline bundle (~802 KB, 0 external deps)
├── Start-OrderFlow-Live.bat    # 1-click Windows launcher for Live PC Engine (http://127.0.0.1:8787)
├── start-orderflow-live.sh     # macOS / Linux launcher for Live PC Engine (http://127.0.0.1:8787)
├── Pin-To-Desktop.bat          # Creates an "OrderFlow Live PC" shortcut on your Windows Desktop
├── src/
│   ├── styles.css              # Desktop, app themes, half-screen tabs, container queries
│   ├── shell.html              # Semantic desktop shell & modal markup
│   └── js/
│       ├── variants.js         # Seeded per-shift variant generator, repo files & defaults
│       ├── missions.js         # 25 ticket definitions, slugs, spaced recall cards & runbook
│       ├── state.js            # Persistence (v1-v4 migration), preferences & Web Audio synth
│       ├── evaluators.js       # In-memory SQL/EXPLAIN engine, Python sandboxes & checkers
│       ├── shell_engine.js     # Real-feel shared shell (ls, grep, git diff, docker, curl, pipes)
│       ├── live_bridge_client.js # Optional localhost-only Live PC Bridge hook (0 calls offline)
│       ├── wm.js               # Window manager, narrow-viewport tabs, Blind Mode & tours
│       ├── app_shell_ui.js     # Ribbon, Helper/Syntax drawer, Start Menu, Kanban & TeamChat
│       ├── app_vscode.js       # VS Code editor, search & integrated Git/Pytest terminals
│       ├── app_tools.js        # Docker, Postman, Datadog, Supabase, Browser & Terminal
│       ├── drills.js           # Blind AI Eval, Active-Recall Postmortems, Bug Hunt & On-Call
│       └── main.js             # Ctrl+K palette, Blind Mode toggle, Alt+1/2 tabs & boot
├── real-lab/                   # Runnable local Python + SQLite3 + Docker companion lab
├── scripts/
│   ├── build.py                # Bundles src/ into standalone offline index.html (LF newlines)
│   └── live_bridge.py          # Optional localhost sandbox bridge for real Git/Python/SQLite/Docker
├── tests/
│   ├── test_build.py           # Build reproducibility & zero-external-asset checks
│   ├── test_ui_e2e.py          # Automated bundled JS syntax, DOM contract & real-lab tests
│   ├── test_live_bridge.py     # Integration tests for real Git/Python/SQLite bridge & guardrails
│   └── test_engines.mjs        # Native ES-module positive & adversarial evaluator tests (Node.js)
├── .github/workflows/ci.yml    # Automated Python + Node.js CI on every push & PR
└── LICENSE                     # MIT License
```

### Rebuilding & Running Tests

```bash
python scripts/build.py
python -m unittest discover -s tests -v
node --test tests/test_engines.mjs
```

## Scope & Honest Limitations

Everything in OrderFlow runs locally in JavaScript for safe, zero-setup practice:

- **Behavioral sandboxes:** The in-memory SQL engine (`SELECT`, `INNER`/`LEFT`/comma `JOIN`, single/multi `WITH` CTEs, subqueries, `DISTINCT ON` with Postgres `ORDER BY` check, `ROW_NUMBER()`/`RANK()`/`DENSE_RANK()`, `GROUP BY`/`HAVING`, `WHERE` with parentheses/`NOT`/`ILIKE`/`LOWER()`, `BEGIN [TRANSACTION]...ROLLBACK`, scoped `UPDATE`) and the Python sandboxes for `#105` (`add_item` + executing `tests/test_cart.py` assertions), `#107` (`get_order` across 6 auth/ownership cases), and `#113` (`charge_order` across 4 idempotency calls verifying zero duplicate charges) evaluate live behavior within a safe subset of syntax.
- **Structural checkers:** Compose (`#102`), CORS/Web (`#109`), `.gitignore`/`requirements.txt` (`#110`), GitHub Actions YAML (`#111`), and parameterized SQLi (`#112`) parse structured blocks and syntax patterns rather than running live Docker, browsers, pip, GitHub runners, or Postgres drivers.
- All tokens, accounts, endpoints, and logs are fictional training data. OrderFlow is a practical debugging and workflow simulator — pair it with real local CLI projects and algorithm practice for full SWE interview prep.

## License

MIT License — see [LICENSE](LICENSE).
