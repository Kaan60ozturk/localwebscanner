#!/usr/bin/env bash
# ============================================================
#  EvRadar launcher for macOS / Linux
#  First run installs dependencies (needs internet once),
#  then builds and opens EvRadar in your browser.
# ============================================================
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo
  echo "  Node.js is not installed."
  echo "  Install it from https://nodejs.org (LTS), then run this script again."
  echo
  exit 1
fi

if [ ! -d node_modules ]; then
  echo
  echo "  First run: installing EvRadar ... this can take a minute."
  echo
  npm install --no-fund --no-audit
fi

echo
echo "  Starting EvRadar - your browser will open shortly."
echo "  (Keep this terminal open. Press Ctrl+C to stop EvRadar.)"
echo
npm start
