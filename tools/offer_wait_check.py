#!/usr/bin/env python3
"""A harness that waits for a place's offer lets a pursuit's offer pass (static offer_wait; docs/LESSONS.md L43).

On the walk a pursuit's offer outranks every place's while it lasts (web/game/interact.js currentActionAny: the snatch's
"Give chase", 10 s of the world). A harness that stepped the world until currentAction() answered took the snatch's
offer for the vending machine's and pressed it, or gave up 2 s before it lapsed: train-4's ride3, the purse's empty card
(December 2026). So every loop in tools/ that steps the world (.frame( or .advance() until currentAction() answers asks
chase() of what it answered: its own offer, or a pursuit's, let pass. Exits 1 naming each loop that does not.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
LOOP = re.compile(r'for \([^;]*;[^;]*currentAction\(\)[^;]*;[^)]*\)\s*\{[^}]*\.(frame|advance)\(')
bad = []
for f in sorted((ROOT / 'tools').glob('*.js')):
    for n, line in enumerate(f.read_text(encoding='utf-8').splitlines(), 1):
        if LOOP.search(line) and 'chase(' not in line:
            bad.append(f'{f.relative_to(ROOT)}:{n}')
for b in bad:
    print(f'FAIL offer_wait {b}: a loop that steps the world until currentAction() answers takes a pursuit\'s offer as the place\'s (let it pass: chase(), tools/purse_play.js actNow)')
print('FAIL offer_wait' if bad else 'ok   offer_wait: every harness waiting for a place\'s offer lets a pursuit\'s pass')
sys.exit(1 if bad else 0)
