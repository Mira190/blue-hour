#!/usr/bin/env python3
"""One number, one lesson, and each held by something that exists.

Lessons are written on branches in flight at once, and each takes the next number it sees: in December 2026 three
branches each wrote an L48 (hud-writes, the foot-plant, a probe on a lighter model), and a merge of any two would have
put two lessons under one name, so a reference to L48 from the code, a check or AGENTS.md would mean either.

Fails when two lessons of docs/LESSONS.md share a number. Their order and gaps are free: the file is kept by theme,
not by number, and a lesson written beside others in flight takes the number after theirs, a gap until they land.

Fails too on a lesson that does not say what enforces it, and on one that names a static check tools/check.sh does not
play: a lesson learnt is not a lesson held, and until 21 December 2026 two that broke things again and again (L02, L05)
were held by prose, with "owed a check" written beside them. It prints the ones nothing holds but practice, so that they are
read each time (docs/LEARNING.md, "Shift left"). Counterexamples: static.lessons, static.lessons_held.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LESSONS = ROOT / 'docs' / 'LESSONS.md'
CHECKS = ROOT / 'tools' / 'check.sh'


def held():
    """what each lesson says enforces it: fails, and the ids held by practice alone"""
    played = set(re.findall(r'^\s*st \w+ (\w+) ', CHECKS.read_text(encoding='utf-8'), re.M))
    fails, prose = [], []
    for part in re.split(r'^### (?=L\d+\b)', LESSONS.read_text(encoding='utf-8'), flags=re.M)[1:]:
        lid = re.match(r'L\d+', part)[0]
        m = re.search(r'^- \*\*Enforced by:\*\*(.*?)(?=^- \*\*|\Z)', part, re.M | re.S)
        if not m or not m[1].strip():
            fails.append(f'{lid} does not say what enforces it: a check, or "practice" and why none can')
            continue
        for run in re.findall(r'\b[Ss]tatic\s+(`\w+`(?:(?:,\s+|\s+and\s+|,\s+and\s+)`\w+`)*)', m[1]):
            for name in re.findall(r'`(\w+)`', run):
                if name not in played:
                    fails.append(f'{lid} is held by static `{name}`, which tools/check.sh does not play')
        if re.match(r'\s*(prose|practice)\b', m[1]):
            prose.append(lid)
    return fails, prose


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
    more, prose = held()
    fails += more
    for f in fails:
        print(f'FAIL lessons {f}')
    if not fails:
        print(f"ok   lessons: {len(seen)} lessons, one number each (L{min(seen):02d} to L{max(seen):02d}); "
              f"held by practice alone: {', '.join(prose) or 'none'}")
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())
