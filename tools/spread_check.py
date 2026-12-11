#!/usr/bin/env python3
"""No Math.max(...list) or Math.min(...list) in the harnesses: a spread passes every item as an argument, and past some
hundred thousand of them the engine throws a RangeError. In a check that is the worst way to fail: tools/hero_ground.mjs
counted a large fault's cells that way, threw, and its FAIL report with the fault's size and place was lost (it still
exited 1; found by its counterexample, 10 December 2026; docs/LESSONS.md L28). 145 such calls in tools/ were rewritten
as Array.from(list).reduce((m, v) => Math.max(m, v), -Infinity), which takes any length and any iterable.

    python3 tools/spread_check.py        tools/ and pipeline/'s scripts; exit 1 on a spread into Math.max or Math.min
The page's own code (web/) is counted and named, not failed: its lists are a frame's, and each is judged where it is.
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAT = re.compile(r'Math\.(max|min)\(')


def spreads(s):
    """(line, text) of each Math.max/min call with a spread among its top-level arguments"""
    out = []
    for m in PAT.finditer(s):
        depth, j, q, start, args = 0, m.end(), None, m.end(), []
        while j < len(s):
            c = s[j]
            if q:
                if c == '\\':
                    j += 2
                    continue
                if c == q:
                    q = None
            elif c in '\'"`':
                q = c
            elif c in '([{':
                depth += 1
            elif c in ')]}':
                if depth == 0:
                    args.append(s[start:j])
                    break
                depth -= 1
            elif c == ',' and depth == 0:
                args.append(s[start:j])
                start = j + 1
            j += 1
        if any(a.strip().startswith('...') for a in args):
            out.append((s.count('\n', 0, m.start()) + 1, s[m.start():j + 1][:100]))
    return out


def main():
    files = sorted(glob.glob(os.path.join(ROOT, 'tools', '**', '*.js'), recursive=True) + glob.glob(os.path.join(ROOT, 'tools', '**', '*.mjs'), recursive=True)
                   + glob.glob(os.path.join(ROOT, 'pipeline', '*.mjs')) + glob.glob(os.path.join(ROOT, 'pipeline', '*.js')))
    bad = 0
    for f in files:
        for line, text in spreads(open(f, encoding='utf-8', errors='replace').read()):
            bad += 1
            print(f'FAIL {os.path.relpath(f, ROOT)}:{line}: {text}: a spread into Math.max/min throws past ~100k items; '
                  f'Array.from(list).reduce((m, v) => Math.max(m, v), -Infinity)')
    web = sum(len(spreads(open(f, encoding='utf-8', errors='replace').read())) for f in glob.glob(os.path.join(ROOT, 'web', '**', '*.js'), recursive=True) if '/vendor/' not in f)
    if not bad:
        print(f'ok   spread: no spread into Math.max or Math.min in {len(files)} harnesses and pipeline scripts (the page\'s own code has {web}, each judged where it is)')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
