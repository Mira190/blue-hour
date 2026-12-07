#!/usr/bin/env python3
"""A ride's stop and pick-up look for the guard rails at steps no wider than half a rail cell.

The hero levels keep their guard rails as cells of HC metres (web/game/game.js); rides.js looks along and across the
kerb for them before a car stops for you. Looked at every 0.95 m along a car, a rail's end turned in to the kerb (one
cell wide) fell between two looks, and the car stopped with it across its door's way out (ride2, tools/ride_rails.js).
Fails when rides.js steps over the rails wider than HC / 2, or looks at them in a loop that does not use RAIL_STEP.
"""
import re, sys, pathlib
R = pathlib.Path(__file__).resolve().parent.parent / 'web' / 'game'
game, rides = (R / 'game.js').read_text(), (R / 'rides.js').read_text()
hc = re.search(r'const HC = ([0-9.]+);', game)
st = re.search(r'const RAIL_STEP = ([0-9.]+);', rides)
bad = []
if not hc: bad.append('game.js has no HC (the rail cell)')
if not st: bad.append('rides.js has no RAIL_STEP')
if hc and st and float(st.group(1)) > float(hc.group(1)) / 2 + 1e-9: bad.append(f'RAIL_STEP {st.group(1)} m is wider than half a rail cell ({hc.group(1)} m)')
for i, line in enumerate(rides.splitlines(), 1):
    if 'railAt(' in line and 'const railAt' not in line:
        ctx = '\n'.join(rides.splitlines()[max(0, i - 3):i])
        if 'RAIL_STEP' not in ctx: bad.append(f'rides.js:{i} looks for a rail in a loop not stepped by RAIL_STEP')
if bad:
    for b in bad: print('FAIL rail step:', b)
    sys.exit(1)
print(f'ok   rail step: a ride looks for the guard rails every {st.group(1)} m, half a rail cell or less ({hc.group(1)} m)')
