#!/usr/bin/env bash
set -euo pipefail
tmp="$(mktemp -d)"
trap 'if [[ -n "${server:-}" ]]; then kill "$server" 2>/dev/null || true; fi; rm -rf "$tmp"' EXIT
mkdir -p "$tmp/before" "$tmp/after" audit-results
git archive aff7c9002f25b4cf59b7a05c6bae2070b2ce7cf9 neopozdai.html js css | tar -x -C "$tmp/before"
cp -r neopozdai.html js css "$tmp/after/"
for stage in before after; do
  cp tests/aurora-browser-probe.js "$tmp/$stage/probe.js"
  cp tests/aurora-browser-run.js "$tmp/$stage/run.js"
  sed -i 's|<script src="js/i18n.js">|<script src="probe.js"></script><script src="js/i18n.js">|' "$tmp/$stage/neopozdai.html"
  sed -i 's|</body>|<script src="run.js"></script></body>|' "$tmp/$stage/neopozdai.html"
done
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$tmp" >/tmp/np-aurora-server.log 2>&1 &
server=$!
for i in {1..20}; do curl -fsS http://127.0.0.1:8765/ >/dev/null && break; sleep 1; done
for stage in before after; do
  google-chrome --headless --no-sandbox --disable-gpu --disable-dev-shm-usage --no-first-run --window-size=390,844 --virtual-time-budget=5000 --dump-dom "http://127.0.0.1:8765/$stage/neopozdai.html?audit=$stage" >"$tmp/$stage.html" 2>"$tmp/$stage.chrome"
  python3 - "$tmp/$stage.html" "audit-results/$stage.json" <<'PY'
import sys,re,html,json
s=open(sys.argv[1]).read()
m=re.search(r'<pre id="audit-result"[^>]*>(.*?)</pre>',s,re.S)
assert m, "Browser probe failed"
data=json.loads(html.unescape(m.group(1)))
assert data.get("ok"), data
open(sys.argv[2],"w").write(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
print(data)
PY
  google-chrome --headless --no-sandbox --disable-gpu --disable-dev-shm-usage --no-first-run --window-size=390,844 --virtual-time-budget=3000 --screenshot="$PWD/audit-results/$stage.png" "http://127.0.0.1:8765/$stage/neopozdai.html"
done
node -e 'const a=require("./audit-results/before.json"),b=require("./audit-results/after.json");if(!(a.mainRebuilds>0&&b.mainRebuilds===0&&b.ringReplacements===0&&b.idleSecondTimers<a.idleSecondTimers&&b.qualityModesChecked))throw Error("Expected DOM/timer improvements not observed"); console.log(JSON.stringify({before:a,after:b},null,2))' | tee audit-results/comparison.txt
