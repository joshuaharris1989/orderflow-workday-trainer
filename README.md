# OrderFlow — IT Workday Trainer

[![OrderFlow CI](https://github.com/joshuaharris1989/orderflow-workday-trainer/actions/workflows/ci.yml/badge.svg)](https://github.com/joshuaharris1989/orderflow-workday-trainer/actions/workflows/ci.yml)
**[Live Demo (GitHub Pages)](https://joshuaharris1989.github.io/orderflow-workday-trainer/)**

A lightweight, zero-dependency offline browser simulator built to help recent computer science graduates practice day-to-day software engineering debugging, safe production workflows, and technical interview defense.

Instead of flashcards or passive reading, you pick up tickets from teammates inside a simulated desktop workstation, inspect logs and code across familiar developer tools, apply scoped fixes, verify outcomes, and defend your decisions before closing each ticket.

## Quick Start

No installation, backend server, or internet connection is required.

1. Open the **[Live Demo](https://joshuaharris1989.github.io/orderflow-workday-trainer/)** — or clone this repo and open `index.html` directly in Chrome, Edge, or Firefox.
2. Progress saves locally in your browser (`localStorage`). Use an Incognito window or click **Reset** in the taskbar to start a fresh run or launch a randomized variant shift (`Shift #2+`).

## What You Practice

The simulator includes **16 connected tickets** organized into **4 chapters** (Setup/Build → Core Debugging → Production/CI → Hiring Bar):

- **Chapter 1 · Setup & Build From Scratch (`#101`–`#103`):** Git cloning & feature branching, creating local `.env`, authoring a `Dockerfile`, running `docker build` + real `git add` / `git commit -m` / `git push`, and writing your first nested JSON API request and SQL `SELECT ... WHERE` verification query from a blank editor.
- **Chapter 2 · Core Debugging (`#104`–`#107`):** Docker port/environment crashes, reading multi-frame Python tracebacks & HTTP `401`/`422` schema fixes, read-first SQL `JOIN` & primary-key scoped `UPDATE`, and auditing an AI-generated pull request (merge conflicts, weak tests, mutable defaults).
- **Chapter 3 · Production, Security, Browser & CI (`#108`–`#113`):** Layered staging triage (`nslookup` → TCP → logs → API), `403` IDOR authorization fixes, P1 triage with `git revert`, Browser DevTools (`F12`), CORS & HTML-vs-JSON `404` debugging, `.gitignore` secret hygiene & typosquatted dependency traps, and repairing a failing GitHub Actions CI pipeline.
- **Chapter 4 · Hiring Bar (`#114`–`#116`):** SQL injection & parameterized queries, payment idempotency (`Idempotency-Key`) + HTTP `429` (`Retry-After`) + customer escalation updates, and eliminating an `N+1` query bottleneck using SQL CTEs (`WITH`), subqueries, `ROW_NUMBER()`, or Postgres `DISTINCT ON`.

### Workstation & Practice Modes
- **9 Desktop Apps:** TeamChat, Sprint Board (Kanban), VS Code (with repo search and terminal), Docker Desktop, Datadog Log Explorer, Postman, Supabase Studio, Multi-Tab Browser (GitHub PR, Actions CI, Web + DevTools), and Windows Terminal.
- **Interview & Practice Suite:** Procedural Endless On-Call queue, blind side-by-side AI code evaluation drills (mixed Model A/B winners with rubric grading), line-level Bug Hunts, operational step ordering, and an exportable Markdown readiness report.
- **Per-Shift Randomization:** Starting a randomized variant shift (`Shift #2`, `Shift #3`, ...) generates fresh ports, environment variables, customer IDs/emails, leading-zero ZIPs, commit SHAs, and payment keys that persist across reloads until the next reset — and automatically disables `#101` & Windows Terminal ghost-typing training wheels for true recall.
- **Ergonomics & Modular Audio:** Edge/corner resizable windows with per-window `@container` responsive layouts, independent UI/code font scaling and wide line spacing (`⚙`), `Ctrl+K` quick command palette, and modular Web Audio feedback (chimes, soft keystroke taps, and an optional quiet focus hum).

## Project Structure

```text
orderflow-workday-trainer/
├── index.html                  # Generated single-file offline bundle (~520 KB, 0 external deps)
├── src/
│   ├── styles.css              # Desktop, app themes, container queries, typography scaling
│   ├── shell.html              # Semantic desktop shell & modal markup
│   └── js/
│       ├── variants.js         # Seeded per-shift variant generator, repo files & defaults
│       ├── missions.js         # 14 ticket definitions, primers, hints, defenses & runbook
│       ├── state.js            # Persistence, migrations, preferences & Web Audio synthesizer
│       ├── evaluators.js       # In-memory SQL engine, Python sandboxes & config checkers
│       ├── wm.js               # Window manager, resize/snap, onboarding & coachmarks
│       ├── apps.js             # 9 simulated developer workstation applications
│       ├── drills.js           # Blind AI Eval Arena, Bug Hunt, Parsons & Endless On-Call
│       └── main.js             # Ctrl+K command palette, settings popover & app boot
├── scripts/
│   └── build.py                # Bundles src/ into standalone offline index.html (LF newlines)
├── tests/
│   ├── test_build.py           # Build reproducibility & zero-external-asset checks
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
