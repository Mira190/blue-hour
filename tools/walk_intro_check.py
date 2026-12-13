#!/usr/bin/env python3
"""A harness that sets out on the walk says what it does with the office's call. The walk's way in rings the first time in
a browser (game.js walkIntro, its own timer after the crane down), and a fresh profile is a first time: the call's dialogue
then opened wherever that timer fell, and nothing was offered while it was up. tools/furnish_play.js asked for the lamp's
switch and was offered nothing, on a branch that only made the warm-up a few seconds shorter (December 2026). So each
harness that sets out (walkStart, the title's walk row or its Set out) either marks the call heard (localStorage
'bh-walk-intro') or says it plays it, with a comment naming 'walk-intro: played'.

    python3 tools/walk_intro_check.py        exit 1 on a harness of tools/ that sets out and does neither
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SETS_OUT = re.compile(r"""walkStart\(|['"]#gt-walk-(go|set)['"]\s*\)""")  # (a call that sets out, not a selector named in a list)


def main():
    bad = []
    files = sorted(glob.glob(os.path.join(ROOT, 'tools', '*.js')) + glob.glob(os.path.join(ROOT, 'tools', '*.mjs')))
    n = 0
    for f in files:
        s = open(f, encoding='utf-8').read()
        if not SETS_OUT.search(s):
            continue
        n += 1
        if 'bh-walk-intro' in s or 'walk-intro: played' in s:
            continue
        bad.append(os.path.relpath(f, ROOT))
    for b in bad:
        print(f"FAIL walk_intro {b}: sets out on the walk and neither marks the office's call heard (localStorage 'bh-walk-intro') "
              f"nor says it plays it ('walk-intro: played'): the call opens on its own timer, over whatever the harness asks next")
    if not bad:
        print(f"ok   walk_intro {n} harnesses that set out on the walk, each with the office's call heard or played")
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
