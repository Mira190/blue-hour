#!/usr/bin/env python3
"""A harness presses at an element through tools/press.js, which waits until the element is on top where it is pressed.

A press made at an element's box the moment it was laid out pressed under whatever the page put over it in between: the
way in's veil took ux_flow's tap on the pause button, and sixteen harnesses pressed the same way (docs/LESSONS.md L29,
13 December 2026). This fails a raw press (page.mouse.click/down, page.touchscreen.tap) in tools/*.js whose line, or the
four before it, reads an element's box (boundingBox(), getBoundingClientRect()), outside tools/press.js. A raw press that
is not at an element (a drag across the 3D scene, a tap anywhere on the title) says so on its line: `// press: <why>`.

    python3 tools/press_check.py          exit 1 on a raw press at an element's box
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = re.compile(r'\b(?:mouse\.(?:click|down)|touchscreen\.tap)\(')
BOX = re.compile(r'boundingBox\(|getBoundingClientRect\(')
BACK = 4


def scan(path):
    out = []
    lines = open(path, encoding='utf8', errors='replace').read().split('\n')
    for i, line in enumerate(lines):
        if not RAW.search(line) or '// press:' in line:
            continue
        near = '\n'.join(lines[max(0, i - BACK):i + 1])
        if BOX.search(near):
            out.append((i + 1, line.strip()[:120]))
    return out


def main():
    bad = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'tools', '*.js'))):
        if os.path.basename(f) == 'press.js':
            continue
        for n, line in scan(f):
            bad.append(f'{os.path.relpath(f, ROOT)}:{n}: {line}')
    for b in bad:
        print(f'FAIL press    a raw press at an element\'s box, not through tools/press.js: {b}')
    if bad:
        print(f'FAIL press    {len(bad)} raw presses at an element\'s box (press(p, sel) or pressAt(p, x, y, sel); a press not at an element says why: // press: ...)')
        return 1
    print('ok   press    every press at an element goes through tools/press.js, which waits for it to be on top')
    return 0


if __name__ == '__main__':
    sys.exit(main())
