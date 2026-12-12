#!/usr/bin/env bash
# The lit saloons against the cars' steel after dark (docs/RAIL.md "The cars at a platform after dark"): a train held
# standing at the Yamanote island (tools/saloon_halt.js), seen along its cars (pf_side) at night on a desktop and on a
# phone's lean tier, and the mean light of its windows against its stainless side (tools/saloon_window.js). Fails when
# the windows are less than MIN (1.5) times the steel: a standing train that reads as unlit. (pf_led first: the first view of a page
# is read before the night's light has come up whole, its steel and its windows dark; pf_side, after it, is the measure)
#   PORT=8800 tools/saloon_window.sh [out dir]
set -e
cd "$(dirname "$0")/.."
OUT=${1:-/tmp/saloon_window}; MIN=${MIN:-1.5}
EV="const held = (() => { $(grep -v '^ *//' tools/saloon_halt.js | tr '\n' ' ') })(); $(grep -v '^ *//' tools/saloon_window.js | tr '\n' ' ')"
bad=0
for dev in desktop phone; do
  if [ $dev = phone ]; then SZ=390x844; T=low; else SZ=1440x900; T=; fi
  line=$(TIER=$T SETTLE=1 EVAL="$EV" ONLY=pf_led,pf_side TIMES=night xvfb-run -a node tools/scramble_shot.js shibuya tools/views/shibuya-saloon.json "$OUT/$dev" $SZ 2>&1 | grep "pf_side-night eval:" || true)
  r=$(echo "$line" | sed -n 's/.*"ratio":\([0-9.]*\).*/\1/p')
  echo "     $dev: $line"
  if [ -z "$r" ] || python3 -c "import sys; sys.exit(0 if float('$r') >= $MIN else 1)"; then [ -n "$r" ] || { echo "FAIL saloon_window $dev: no measure (no train held in view?)"; bad=1; }; else echo "FAIL saloon_window $dev: the windows $r times the steel, under $MIN"; bad=1; fi
done
[ $bad = 0 ] && echo "ok   saloon_window the lit saloons after dark at least $MIN times their cars' steel, desktop and phone"
exit $bad
