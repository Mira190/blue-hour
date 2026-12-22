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

AGENTS.md is held here too (L59): every session reads all of it before it starts, so it stays under RULES_MAX bytes (what
does not fit is a lesson, a page of docs/ or a check), and a place that sends its reader to a passage of it by name finds
that passage. Counterexamples: static.rules_grown, static.rules_named.
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LESSONS = ROOT / 'docs' / 'LESSONS.md'
CHECKS = ROOT / 'tools' / 'check.sh'
RULES = ROOT / 'AGENTS.md'
RULES_MAX = 12000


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


def rules():
    """what is wrong with AGENTS.md: its size, and the passages named elsewhere that it does not have"""
    text = RULES.read_text(encoding='utf-8')
    size, flat = len(text.encode()), ' '.join(text.split()).lower()
    bad = [f'AGENTS.md is {size} bytes, over {RULES_MAX}: make it a lesson, a page of docs/ or a check'] if size > RULES_MAX else []
    out = subprocess.run(['git', 'grep', '-n', '-F', 'AGENTS.md', '--', '.', ':!AGENTS.md', ':!docs/failures*.json', ':!tools/mutants'],
                         cwd=ROOT, capture_output=True, text=True).stdout.splitlines()
    n = 0
    for ln in out:
        where, body = ':'.join(ln.split(':', 2)[:2]), ln.split(':', 2)[2]
        for m in re.finditer(r'AGENTS\.md[\s,:(]*["\']([^"\']{4,90})|"([^"]{4,90})" in AGENTS\.md', body):
            n += 1
            named = (m[1] or m[2]).strip()
            if named.lower() not in flat:
                bad.append(f'{where} names a passage AGENTS.md does not have: "{named}"')
    return bad if n else bad + ['no place that names a passage of AGENTS.md was found to judge']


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
    fails += more + rules()
    for f in fails:
        print(f'FAIL lessons {f}')
    if not fails:
        print(f"ok   lessons: {len(seen)} lessons, one number each (L{min(seen):02d} to L{max(seen):02d}); "
              f"held by practice alone: {', '.join(prose) or 'none'}")
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())
