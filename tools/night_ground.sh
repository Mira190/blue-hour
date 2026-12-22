#!/usr/bin/env bash
# The ground after dark against the ground at dusk (docs/LOOK.md, "The ground at night"): each view of
# tools/views/night-ground.json taken at overcast noon, at sunset+20 and at 21:00 (tools/game_shot.js), on a desktop and on
# a phone's lean tier, and measured by tools/night_ground.py: between the lamps' pools the night far darker than the dusk,
# in the pools no brighter than it, and the pools standing out from the ground between them. Fails on an even wash over
# the ground after dark (the Scramble's paving as pale at 21:00 as at dusk, December 2026: a light card over the square,
# the screens counted twice and the fill and the spill on a level that bakes its own light).
#   PORT=8800 tools/night_ground.sh [out dir]
set -eo pipefail
cd "$(dirname "$0")/.."
OUT=${1:-/tmp/night_ground}
bad=0
for dev in desktop phone; do
  if [ $dev = phone ]; then SZ=390x844; L=1; else SZ=1440x900; L=; fi
  mkdir -p "$OUT/$dev"
  if ! LEAN=$L xvfb-run -a node tools/game_shot.js shibuya tools/views/night-ground.json "$OUT/$dev" $SZ >"$OUT/$dev.log" 2>&1; then
    echo "FAIL night_ground $dev: the stills were not taken ($(grep -i 'error' "$OUT/$dev.log" | head -2 | cut -c1-160 | paste -sd ';' -))"; bad=1; continue
  fi
  if grep -q 'pageerror' "$OUT/$dev.log"; then echo "FAIL night_ground $dev: $(grep pageerror "$OUT/$dev.log" | head -1 | cut -c1-200)"; bad=1; fi
  python3 tools/night_ground.py "$OUT/$dev" --json "$OUT/$dev.json" | sed "s/night_ground /night_ground $dev /" || bad=1
  [ -s "$OUT/$dev.json" ] || { echo "FAIL night_ground $dev: nothing measured (tools/night_ground.py did not run: see above)"; continue; }
  python3 - "$OUT/$dev.json" $dev <<'EOF' || true
import json, sys
for k, v in json.load(open(sys.argv[1])).items():
    print(f"MEASURE night_between_{sys.argv[2]}_{k} {v['between']:.3f} 0.7 max")   # (the margins ledger: tools/mine_margins.py)
EOF
done
exit $bad
