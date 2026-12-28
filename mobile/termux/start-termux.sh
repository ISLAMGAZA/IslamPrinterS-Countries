#!/data/data/com.termux/files/usr/bin/bash
# ============================================================
#  Start the bridge on this phone (Android / Termux)
#  Run:  bash mobile/termux/start-termux.sh
#  Stop: Ctrl+C in Termux
# ============================================================
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
termux-wake-lock 2>/dev/null || true
cd "$ROOT/bridge" || exit 1

if [ ! -d node_modules ]; then
  echo "Dependencies missing - running installer first..."
  bash "$ROOT/mobile/termux/install-termux.sh"
fi

echo "Bridge running at http://localhost:8080"
echo "Control:  http://localhost:8080/control"
echo "Countries: http://localhost:8080/countries"
exec node server.js
