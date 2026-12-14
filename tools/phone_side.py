#!/usr/bin/env python3
"""A harness tells a phone by its short side, never by its width alone.

A phone held on its side is 844 px wide: tested as `w < 500`, a harness played it as a desktop's window, without touch,
and wrote its screens down as a desktop's, so ui_fit laid none of them out as a phone's (issue 270, December 2026).
Fails on a comparison of a width with 500 in a harness under tools/ that is not the short side, Math.min(w, h).
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
WIDE = re.compile(r'\b(?:w|W|VW|vw|width|innerWidth) < 500\b')  # (Math.min(w, h) < 500 has no width right before its "<")
bad = [f'{f.name}:{n}: {line.strip()[:140]}' for f in sorted(ROOT.glob('*.js')) for n, line in enumerate(f.read_text(encoding='utf-8').splitlines(), 1) if WIDE.search(line)]
for b in bad:
    print(f'FAIL phone_side {b}')
if bad:
    print(f'FAIL phone_side {len(bad)} harness lines tell a phone by its width: use Math.min(w, h) < 500, a phone on its side is wide')
    sys.exit(1)
print('ok   phone_side every harness tells a phone by its short side, so a phone held sideways is played and written down as one')
