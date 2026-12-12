#!/usr/bin/env python3
"""The story times what the player reads, hears or does on its own clock (web/game/story.js soon, later), never the wall's.

Twice a step timed by the wall's clock (setTimeout) beside one timed by the story's left the street with nothing on it
where the page drew slower than real time: the after-lines (after-clock), then the name's card, the call's line back and
the name's fall, 5.1 s after frame 1 on the medium tier (main's run 48947836191, December 2026). A timer of the wall's
in the story is kept only for what animates an element, and says so on its line with "wall:" and the reason. This fails
any setTimeout or setInterval in the story's files without it.
  python3 tools/story_clock.py
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILES = ['web/game/story.js']
CALL = re.compile(r'\b(setTimeout|setInterval)\s*\(')
bad, seen = [], 0
for f in FILES:
    for n, line in enumerate((ROOT / f).read_text().splitlines(), 1):
        code = line.split('//', 1)[0] if not re.search(r'["\'`][^"\'`]*//', line) else line
        if not CALL.search(code) or re.match(r'\s*//', line):
            continue
        seen += 1
        if 'wall:' not in line:
            bad.append(f'{f}:{n}: {line.strip()[:140]}')
for b in bad:
    print(f'FAIL story_clock: a timer of the wall\'s in the story, with no "wall:" reason on its line: {b}')
print(f"{'FAIL' if bad else 'ok  '} story_clock: {seen - len(bad)} of {seen} wall-clock timers in the story say why (an element's animation); everything else is on the story's clock (soon)")
sys.exit(1 if bad else 0)
