#!/data/data/com.termux/files/usr/bin/bash
# ============================================================
#  Islam Printer S + Countries — Termux installer (Android)
#  Run INSIDE Termux after extracting the release ZIP:
#    bash mobile/termux/install-termux.sh
# ============================================================
set -e

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
echo "==> Project folder: $ROOT"
cd "$ROOT"

echo "==> Updating Termux packages and installing Node.js..."
pkg update -y
pkg install -y nodejs curl

echo "==> Allowing Termux to access shared storage (if needed)..."
if [ ! -e "$HOME/storage/shared" ]; then
  termux-setup-storage || true
fi

echo "==> Keeping Termux awake while streaming..."
termux-wake-lock || true

echo "==> Installing bridge dependencies (first run only)..."
cd "$ROOT/bridge"
if [ ! -d node_modules ]; then
  npm install --no-audit --no-fund
fi

echo ""
echo "============================================================"
echo "  DONE! Start the bridge with:"
echo "    bash mobile/termux/start-termux.sh"
echo "  Then open in your phone browser:"
echo "    Control panel : http://localhost:8080/control"
echo "    Countries     : http://localhost:8080/countries"
echo "  Enter your TikTok username in the control panel,"
echo "  then broadcast your screen from TikTok (Mobile Gaming)."
echo "  Keep the phone plugged in and disable battery saver"
echo "  for Termux (Settings > Apps > Termux > Battery > Unrestricted)."
echo "============================================================"
