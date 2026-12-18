#!/usr/bin/env python3
"""One clearance between a stray and a car (issue 336; static `clearance`).

web/game/actors.js: a walker of a scramble's crowd off its walk is kept off a car's body by the step's push (plazaStep, a
row of discs along the car, `rr`) and is sent off the road by the way-finder (`carsOn`, its margin `m`). The finder
looked at 0.3 m while the push kept KERB and a quarter metre, and sent a stray down a gap 0.76 m wide between a bus and a
car that the push could not walk: it stood there 40 s. Both now read CAR_ROOM. This fails if the push's radius or any
call of the finder reads a number of its own instead.

  python3 tools/clearance_check.py
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    src = open(os.path.join(ROOT, 'web', 'game', 'actors.js'), encoding='utf8').read()
    bad = []
    if not re.search(r'const CAR_ROOM = KERB \+ [0-9.]+;', src):
        bad.append('no CAR_ROOM, the one clearance, defined from KERB')
    m = re.search(r'const carsOn = \([^)]*m = ([^,]+), ahead', src)
    if not m or m.group(1).strip() != 'CAR_ROOM':
        bad.append(f"the way-finder's carsOn defaults its margin to {m.group(1) if m else '?'}, not CAR_ROOM")
    calls = re.findall(r'carsOn\(([^()]*)\)', src)
    for c in calls:
        args = [a.strip() for a in c.split(',')]
        if len(args) >= 6 and args[5] != 'CAR_ROOM':
            bad.append(f'a way-finder call reads its own margin {args[5]}: carsOn({c})')
    push = re.findall(r'rr = o\.hw \+ ([A-Za-z_0-9. +]+);', src)
    if not push:
        bad.append("no push radius rr = o.hw + ... found in plazaStep")
    for p in push:
        if p.strip() != 'CAR_ROOM':
            bad.append(f"the step's push keeps o.hw + {p.strip()} from a car, not CAR_ROOM")
    # (and the step's gate for a stray on its way off: its rule with CAR_ROOM, the step and the slide along the car)
    gate = re.findall(r'carWorse\(q\.x, q\.y, [a-z]+, [a-z]+, ([A-Za-z_0-9.]+)\)', src)
    if len(gate) < 2:
        bad.append(f"the step's gate for a stray reads the rule {len(gate)} time(s), not at the step and at the slide")
    for m_ in gate:
        if m_ != 'CAR_ROOM':
            bad.append(f"the step's gate for a stray reads its own room {m_}, not CAR_ROOM")
    for b in bad:
        print('FAIL ' + b)
    if bad:
        print(f'FAIL clearance: the way-finder and the step read {len(bad)} other number(s) for the room round a car')
        sys.exit(1)
    print(f"ok   clearance the way-finder ({len(calls)} calls) and the step's push and its gate read one room round a car, CAR_ROOM")


if __name__ == '__main__':
    main()
