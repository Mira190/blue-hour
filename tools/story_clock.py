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
FILES = ['web/game/story.js', 'web/game/dog.js']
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
# (and a fade is a clock: what the story's gives and takes away within seconds comes up on it too, not in a style's transition. The
# name's card was taken off before its fade had begun, the same 5.1 s after frame 1, a third time, December 2026: story.js cardFade)
CARD = re.compile(r'#g-story-card[^{},]*(?:,[^{}]*)?\{[^}]*\b(?:transition|animation)\s*:(?!\s*none)')
for f in ('web/game/story.css', 'web/game/cjk.css'):
    for m in CARD.finditer((ROOT / f).read_text()):
        bad.append(f"{f}: the name's card fades on the wall's clock: {m.group(0)[:100]}")
        seen += 1
# (the dog's toy writes its own styles: the white over a cut of the lens was a style's animation beside a cut made in the game's frame, and
# on a slow phone was gone before the cut was drawn. It fades in the frame, dog.js fade and flash; the page's own shutter is a style's)
STYLE = re.compile(r'\b(?:transition|animation)\s*:(?!\s*none)|classList\.(?:add|toggle)\([^)]*[\'"]flash[\'"]')
for n, line in enumerate((ROOT / 'web/game/dog.js').read_text().splitlines(), 1):
    m = STYLE.search(line)
    if m:
        bad.append(f"web/game/dog.js:{n}: faded on the wall's clock, not in the frame: {line[max(0, m.start() - 60):m.end() + 40].strip()}")
        seen += 1
for b in bad:
    print(f'FAIL story_clock: the wall\'s clock in the story or the dog\'s toy (a timer says why on its line, "wall:"): {b}')
print(f"{'FAIL' if bad else 'ok  '} story_clock: {seen - len(bad)} of {seen} wall-clock timers in the story and the dog's toy say why (an element's animation); everything else is on their own clock")
sys.exit(1 if bad else 0)
