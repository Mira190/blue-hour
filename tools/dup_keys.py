#!/usr/bin/env python3
"""A part's options given twice in one object (tools/check.sh static).

game.js hands each part its hooks in one object literal: OEPastimes.create({ ..., clock: () => clock, ... }). When two
parts that share the object want a hook of the same name, a second `clock:` added further down the literal silently
replaces the first, and JavaScript says nothing: the corner shop's night shift was given the walk's minutes in place of
its clock and threw "Invalid time value" (6 December 2026, the ramen rush's `clock: () => clock.min` after the shift's
`clock: () => clock`). This reads every `.create({` call in web/game/*.js and web/*.js, collects the keys of the object
at its top level (strings, template strings, comments and nested brackets skipped), and fails on a key given twice.
  python3 tools/dup_keys.py
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
FILES = sorted(list((ROOT / 'web/game').glob('*.js')) + list((ROOT / 'web').glob('*.js')))
KEY = re.compile(r'(?:get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*(?::|\()')


def top_keys(src, i):
    """The keys at depth one of the object literal starting at src[i] == '{'; returns (keys, end)."""
    keys, depth, j, n, start = [], 0, i, len(src), True
    while j < n:
        c = src[j]
        if c in '\'"`':
            q = c; j += 1
            while j < n and src[j] != q:
                if src[j] == '\\': j += 1
                elif q == '`' and src.startswith('${', j):  # (an interpolation: skip to its closing brace)
                    d = 1; j += 2
                    while j < n and d: d += {'{': 1, '}': -1}.get(src[j], 0); j += 1
                    continue
                j += 1
            j += 1; start = False; continue
        if src.startswith('//', j): j = src.find('\n', j); j = n if j < 0 else j; continue
        if src.startswith('/*', j): j = src.find('*/', j) + 2; continue
        if c in '{([':
            depth += 1; j += 1
            if depth == 1: start = True
            continue
        if c in '})]':
            depth -= 1; j += 1
            if depth == 0: return keys, j
            continue
        if depth == 1:
            if c == ',': start = True; j += 1; continue
            if start and not c.isspace():
                m = KEY.match(src, j)
                if m and not src.startswith('...', j): keys.append((m.group(1), src.count('\n', 0, j) + 1))
                start = False
        j += 1
    return keys, n


def main():
    fails, calls = [], 0
    for p in FILES:
        src = p.read_text(encoding='utf-8', errors='replace')
        for m in re.finditer(r'\.create\(\s*\{', src):
            keys, _ = top_keys(src, m.end() - 1)
            calls += 1
            seen = {}
            for k, line in keys:
                if k in seen: fails.append(f'{p.relative_to(ROOT)}:{line}: `{k}` given twice to one .create() (first at line {seen[k]}): the second replaces the first')
                else: seen[k] = line
    for f in fails: print('FAIL', f)
    if fails: sys.exit(1)
    print(f'ok   dupkeys  {calls} .create() calls, no option given twice')


if __name__ == '__main__':
    main()
