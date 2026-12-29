#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"
PORT="${1:-8787}"
URL="http://127.0.0.1:${PORT}/"

echo "============================================================"
echo "  OrderFlow Workday Trainer — Live PC Engine Launcher"
echo "============================================================"
echo ""

# Open default browser shortly after the local bridge binds
(
  sleep 2
  if command -v open >/dev/null 2>&1; then
    open "$URL" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$URL" >/dev/null 2>&1 || true
  fi
) &

if command -v python3 >/dev/null 2>&1; then
  exec python3 scripts/live_bridge.py --port "$PORT"
elif command -v python >/dev/null 2>&1; then
  exec python scripts/live_bridge.py --port "$PORT"
else
  echo "Error: Python 3 is required to run Live PC Mode."
  exit 1
fi
