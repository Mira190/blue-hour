#!/usr/bin/env python3
"""A shader that takes a size from the projection takes its absolute value (docs/LESSONS.md L07).

A cube's cameras in three.js have a field of view of -90, so projectionMatrix[1][1] is negative in them, and a width in
pixels worked from it is too. The guide's whiskers were thrown over a third of the cube's sky so, and SKY STAGE's glass was
black on the owner's screen (issue 203). The rain, the snow and the lightning had the same line until 21 December 2026.
The browser check reads one cube, at one beat; this reads every shader, as it is written.

    python3 tools/camera_sign_check.py
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCALE = re.compile(r'projectionMatrix\s*\[\s*([01])\s*\]\s*\[\s*\1\s*\]')


def main():
    bad, n = [], 0
    for p in sorted((ROOT / 'web').rglob('*')):
        if p.suffix not in ('.js', '.mjs', '.html') or 'vendor' in p.parts:
            continue
        text = p.read_text(encoding='utf-8', errors='replace')
        for m in SCALE.finditer(text):
            n += 1
            if not re.search(r'\babs\(\s*$', text[:m.start()][-12:]):
                bad.append(f"{p.relative_to(ROOT)}:{text.count(chr(10), 0, m.start()) + 1}: {m.group(0)} without abs(): negative in a cube's camera, and the size with it")
    if not n:
        bad.append('no shader reads the projection\'s scale any more: this check holds nothing')
    for b in bad:
        print(f'FAIL camsign  {b}')
    if not bad:
        print(f"ok   camsign  {n} sizes taken from the projection, each its absolute value: the same in a cube's camera")
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
