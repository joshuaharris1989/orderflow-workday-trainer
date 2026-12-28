# OrderFlow — IT Workday Trainer

[![OrderFlow CI](https://github.com/joshuaharris1989/orderflow-workday-trainer/actions/workflows/ci.yml/badge.svg)](https://github.com/joshuaharris1989/orderflow-workday-trainer/actions/workflows/ci.yml)
**[Live Demo (GitHub Pages)](https://joshuaharris1989.github.io/orderflow-workday-trainer/)**

A self-contained, offline browser simulator designed to help new computer science graduates practice day-to-day software engineering workflows, debugging, and technical interview defense.

Instead of flashcards or passive reading, you sit at a simulated workstation, pick up tickets from teammates, investigate logs and code across familiar developer tools, apply scoped fixes, verify behavior, and defend your decisions before closing each ticket.

## Quick Start

No installation, backend server, or internet connection is required.

1. Clone or download this repository.
2. Open `index.html` directly in Chrome, Edge, or Firefox.

Progress saves locally in your browser (`localStorage`). Use an Incognito/Private window or click **Reset** in the taskbar to start a fresh run or launch a randomized variant shift.

## What You Practice

The simulator includes **14 connected tickets** across three stages:

- **Week 1 (`#101`–`#108`):** Git cloning & feature branching, Docker port/environment fixes, REST API auth (`401`) and JSON schema (`422`), read-first SQL `JOIN` & scoped `UPDATE`, auditing an AI-generated pull request (merge conflicts, weak tests, mutable defaults), layered staging triage (`nslookup` → TCP → logs → API), `403` IDOR authorization fixes, and P1 triage with `git revert`.
- **Week 2 (`#109`–`#111`):** Browser DevTools (`F12`), CORS & HTML-vs-JSON `404` debugging, `.gitignore` secret hygiene and typosquatted dependency traps, and repairing a failing GitHub Actions CI pipeline.
- **Hiring-Bar Sprint (`#112`–`#114`):** SQL injection & parameterized queries, payment idempotency (`Idempotency-Key`) + HTTP `429` (`Retry-After`) + customer escalation updates, and eliminating an `N+1` query bottleneck using SQL CTEs (`WITH`) and `ROW_NUMBER()` window functions.

### Simulated Workstation & Practice Modes
- **9 Desktop Apps:** TeamChat, Sprint Board (Kanban), VS Code (with repo-wide search and autocomplete terminal), Docker Desktop, Datadog Log Explorer, Postman, Supabase Studio, Multi-Tab Browser (GitHub PR, Actions CI, Web + DevTools), and Windows Terminal — plus an optional 3D desk view.
- **Interview & Practice Suite:** Procedural Endless On-Call queue, side-by-side AI code evaluation drills, line-level Bug Hunts, operational step ordering, and an exportable Markdown readiness report.
- **Per-Shift Randomization:** Resetting to a new variant shift (`Shift #2`, `Shift #3`, ...) generates fresh ports, environment variables, customer IDs/emails, ZIP codes, commit SHAs, and payment keys that stay consistent across reloads until your next reset.
- **Ergonomics & Modular Audio:** Resizable windows with per-window responsive layouts, independent UI/code font scaling and wide line spacing (`⚙`), `Ctrl+K` quick command palette, and modular Web Audio feedback (chimes, soft keystroke taps, and an optional quiet focus hum).

## Project Structure

```text
orderflow-workday-trainer/
├── index.html                  # Playable single-file offline bundle (GitHub Pages ready)
├── src/
│   └── orderflow_win_app.html  # Application markup, styles, evaluators, and missions
├── vendor/
│   ├── three.min.js            # Bundled Three.js (MIT) for the optional 3D desk view
│   └── THREE_LICENSE.txt       # Three.js license notice
├── scripts/
│   └── build.py                # Rebuilds index.html from src/ and vendor/
├── LICENSE                     # MIT License
└── README.md
```

### Rebuilding & Running Tests

If you edit `src/orderflow_win_app.html`, rebuild the single-file deliverable and run the automated checks:

```bash
python scripts/build.py
python -m unittest discover -s tests -v
node --test tests/test_engines.mjs
```

The build script bundles `vendor/three.min.js` and `src/orderflow_win_app.html` into `index.html` and verifies zero external network asset tags. GitHub Actions CI runs these checks on every push and pull request.

## Scope & Limitations

Everything in OrderFlow runs locally in JavaScript for safe, zero-setup practice:

- The SQL engine executes real in-memory relational queries (`SELECT`, `INNER`/`LEFT JOIN`, `WITH` CTEs, `ROW_NUMBER()`, `GROUP BY`/`HAVING`, `WHERE`, `BEGIN...ROLLBACK`, and scoped `UPDATE`), and the Python/config checks evaluate real behavior rather than fixed strings, **but they are sandboxes** — not live Postgres, Docker Engine, Python, Git, or network services.
- All tokens, accounts, endpoints, and logs are fictional training data.

## License

MIT License — see [LICENSE](LICENSE). Bundled Three.js is MIT licensed — see [vendor/THREE_LICENSE.txt](vendor/THREE_LICENSE.txt).
