# OrderFlow Real-Workstation Companion Lab

After practicing inside the browser simulator (`index.html`), run this companion lab directly on your real PC to execute **real Python, real SQLite3 (`EXPLAIN QUERY PLAN`, parameterized SQL), and optional real Docker** with zero secrets or cloud accounts.

## Quick Run (Windows / macOS / Linux)

```bash
cd real-lab
python verify_local.py
```

## Optional Real Docker Build & Run (if Docker Desktop is installed)

```bash
cd real-lab
docker build -t local/orderflow-real-lab .
docker run --rm local/orderflow-real-lab
```
