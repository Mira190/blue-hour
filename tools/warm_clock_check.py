#!/usr/bin/env python3
"""A wait on a warm-up (a promise the page settles on the wall's clock) is never given up on the world's clock.

The walk's hailer was dropped after 20 s of the world's clock while its warm-up, and its own 15 s fallback, ran on the
wall's: where frames come in big steps (a slow machine, a harness advancing time) the world's clock outran the wall's
and the hailer was dropped still warming (main's walk4, December 2026). This fails on a line that tests a `.ready` set
by a warm-up and gives up by the world's clock (`ctx.clock()`, `clockT`, `now - x.t0`)."""
import pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
bad = []
pat = re.compile(r"\.ready\b.*(ctx\.clock\(\)\s*-|clockT\s*-|\bnow\s*-\s*\w+\.t0\b)")
for f in sorted((root / 'web').rglob('*.js')):
    for n, line in enumerate(f.read_text(encoding='utf-8', errors='replace').splitlines(), 1):
        if pat.search(line.split('//')[0]):
            bad.append(f'{f.relative_to(root)}:{n}: a warm-up given up on the world\'s clock: {line.strip()[:140]}')
for b in bad: print('FAIL', b)
sys.exit(1 if bad else 0)
