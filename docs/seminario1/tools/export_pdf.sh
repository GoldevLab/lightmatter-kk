#!/usr/bin/env bash
# Exporta el seminario a PDF (1920×1080 por diapositiva) con Chromium headless.
# Uso: tools/export_pdf.sh [salida.pdf]
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-seminario1.pdf}"
PORT="${PORT:-4411}"
BROWSER="${CHROMIUM:-$(command -v chromium || command -v chromium-browser || command -v google-chrome || true)}"
[ -n "$BROWSER" ] || { echo "No encuentro Chromium/Chrome (usa CHROMIUM=/ruta)"; exit 1; }
python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
"$BROWSER" --headless=new --no-sandbox --disable-gpu --hide-scrollbars \
  --virtual-time-budget=60000 --no-pdf-header-footer \
  --print-to-pdf="$OUT" "http://127.0.0.1:$PORT/index.html?print"
echo "PDF: $(pwd)/$OUT"
