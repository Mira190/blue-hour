#!/usr/bin/env bash
# The lit saloons against the cars' steel after dark (docs/RAIL.md "The cars at a platform after dark"): a train held
# standing at the Yamanote island (tools/saloon_halt.js), seen along its cars (pf_side) at night on a desktop and on a
# phone's lean tier, and the mean light of its windows against its stainless side (tools/saloon_window.js). Fails when
# the windows are less than MIN_DESKTOP (3.0) or MIN_PHONE (2.0) times the steel: a standing train that reads as unlit.
# (The floor was 1.5 for both while the measure read whichever train went by, the one held standing at Harajuku on a
# phone: 2.6 to 2.75 on a desktop, 1.47 to 1.61 on a phone. Held at Shibuya and measured, 4.76 and 2.75, the same every
# run; with the saloons' exposure back at 0.62 the phone reads 1.27, and the floors sit between the two.) (pf_led first: the first view of a page
# is read before the night's light has come up whole, its steel and its windows dark; pf_side, after it, is the measure)
#   PORT=8800 tools/saloon_window.sh [out dir]
set -e
cd "$(dirname "$0")/.."
OUT=${1:-/tmp/saloon_window}
EV="const held = (() => { $(grep -v '^ *//' tools/saloon_halt.js | tr '\n' ' ') })(); $(grep -v '^ *//' tools/saloon_window.js | tr '\n' ' ')"
bad=0
for dev in desktop phone; do
  if [ $dev = phone ]; then SZ=390x844; T=low; MIN=${MIN_PHONE:-2.0}; else SZ=1440x900; T=; MIN=${MIN_DESKTOP:-3.0}; fi
  line=$(TIER=$T SETTLE=1 EVAL="$EV" ONLY=pf_led,pf_side TIMES=night xvfb-run -a node tools/scramble_shot.js shibuya tools/views/shibuya-saloon.json "$OUT/$dev" $SZ 2>&1 | grep "pf_side-night eval:" || true)
  r=$(echo "$line" | sed -n 's/.*"ratio":\([0-9.]*\).*/\1/p')
  echo "     $dev: $line"
  [ -n "$r" ] && echo "MEASURE saloon_window_$dev $r $MIN min"   # (the margins ledger: tools/mine_margins.py)
  if [ -z "$r" ] || python3 -c "import sys; sys.exit(0 if float('$r') >= $MIN else 1)"; then [ -n "$r" ] || { echo "FAIL saloon_window $dev: no measure (no train held in view?)"; bad=1; }; else echo "FAIL saloon_window $dev: the windows $r times the steel, under $MIN"; bad=1; fi
done
[ $bad = 0 ] && echo "ok   saloon_window the lit saloons after dark at least ${MIN_DESKTOP:-3.0} times their cars' steel on a desktop and ${MIN_PHONE:-2.0} on a phone"
exit $bad
