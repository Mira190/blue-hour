#!/usr/bin/env python3
"""One number, one lesson.

Lessons are written on branches in flight at once, and each takes the next number it sees: in December 2026 three
branches each wrote an L48 (hud-writes, the foot-plant, a probe on a lighter model), and a merge of any two would have
put two lessons under one name, so a reference to L48 from the code, a check or AGENTS.md would mean either.

Fails when two lessons of docs/LESSONS.md share a number. Their order and gaps are free: the file is kept by theme,
not by number, and a lesson written beside others in flight takes the number after theirs, a gap until they land.
Counterexample: static.lessons.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LESSONS = ROOT / 'docs' / 'LESSONS.md'


def main():
    seen, fails = {}, []
    for i, line in enumerate(LESSONS.read_text(encoding='utf-8').splitlines(), 1):
        m = re.match(r'### L(\d+)\b\s*(.*)', line)
        if not m:
            continue
        n, title = int(m.group(1)), m.group(2).strip()
        if n in seen:
            fails.append(f'L{n:02d} is two lessons: line {seen[n][0]} "{seen[n][1]}" and line {i} "{title}"')
        seen.setdefault(n, (i, title))
    for f in fails:
        print(f'FAIL lessons {f}')
    if not fails:
        print(f'ok   lessons: {len(seen)} lessons, one number each (L{min(seen):02d} to L{max(seen):02d})')
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())
