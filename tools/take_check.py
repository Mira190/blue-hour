#!/usr/bin/env python3
"""A harness that takes a car of the traffic asks the prompt which car it offers, never only what it says.

game.js offers to take the nearest car standing within reach (carToTake), and its prompt names it (currentAction's
take_car: `car`). A harness that set you beside a taxi and pressed whatever said "Take" took the car in the next lane
when that one stood nearer: main's walk4 (run 47473961199) drove off in it and nobody hailed. This fails on a prompt's
text matched for "take" anywhere in tools/*.js: compare `a.car` with the car meant.

    python3 tools/take_check.py
"""
import glob, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PAT = re.compile(r"/take/i\.test\(")

bad = []
for f in sorted(glob.glob(os.path.join(HERE, '*.js'))):
    for n, line in enumerate(open(f, encoding='utf-8'), 1):
        if PAT.search(line):
            bad.append(f'{os.path.relpath(f, os.path.dirname(HERE))}:{n}')
for b in bad:
    print(f'FAIL {b}: a car taken by the prompt\'s words; ask a.car (the car game.js offers) is the one meant')
print(f'take: {len(bad)} taken by the words' if bad else 'ok   take: every harness that takes a car asks the prompt which car it offers')
sys.exit(1 if bad else 0)
