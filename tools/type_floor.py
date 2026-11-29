"""The type floor (docs/UX.md T1, T2): no words in the page's style sheets set under 12 CSS px.

The story's interface was built on a mono label scale of 8.5 to 11 px (eyebrows, key caps, the buttons' names, the
corner's Back, the speaker's name): on a phone 310 pieces of words under 12 px in two frames of the story, and the
title's buttons named smaller than the lines under them. The cause was the scale itself, so the fix is the scale's:
every font size under the floor is raised onto it, keeping the order of the sizes (under 10 px to 12, under 11 to
12.5, under 12 to 13), and this check fails on any size set under 12 px again.

    python3 tools/type_floor.py            # the check: each size under the floor, by file and line; exit 1 if any
    python3 tools/type_floor.py --write    # raise them (run again after a merge brings sizes from another branch)

Words that are part of a picture (the job sheet's drawn map, a sign) are drawn, not read as the interface; a rule
for one carries the comment /* type-floor: picture */ on its line.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILES = ['web/index.html', 'web/game/story.css', 'web/credits.css']
FLOOR = 12.0
# a font size in a declaration: font-size: 9px, or the size in the font shorthand (font: 400 9.5px/1 ...)
SIZE = re.compile(r'(font-size:\s*|font:\s*(?:(?:italic|normal|oblique|small-caps|bold|bolder|lighter|\d{3})\s+)*)(\d+(?:\.\d+)?)px')
# and the least of a size that grows with the screen: font: 400 clamp(9px, 0.6vw, 11px) (its floor is the size on a phone)
CLAMP = re.compile(r'(font(?:-size)?:[^;{}]*?clamp\(\s*)(\d+(?:\.\d+)?)px')


def raised(v):
    return 12 if v < 10 else 12.5 if v < 11 else 13


def fmt(v):
    return ('%g' % v)


def scan(write):
    bad = []
    for rel in FILES:
        p = ROOT / rel
        if not p.exists():
            continue
        lines = p.read_text(encoding='utf8').split('\n')
        changed = False
        for i, line in enumerate(lines):
            if 'type-floor: picture' in line:
                continue

            def fix(m):
                nonlocal changed
                v = float(m.group(2))
                if v >= FLOOR:
                    return m.group(0)
                bad.append(f'{rel}:{i + 1}: {fmt(v)} px')
                changed = True
                return f'{m.group(1)}{fmt(raised(v))}px'
            new = CLAMP.sub(fix, SIZE.sub(fix, line))
            if write:
                lines[i] = new
        if write and changed:
            p.write_text('\n'.join(lines), encoding='utf8')
    return bad


if __name__ == '__main__':
    write = '--write' in sys.argv
    bad = scan(write)
    if write:
        print(f'raised {len(bad)} font sizes onto the floor of {fmt(FLOOR)} px')
        sys.exit(0)
    if bad:
        print(f'FAIL type     {len(bad)} font sizes under {fmt(FLOOR)} px (docs/UX.md T1; python3 tools/type_floor.py --write): ' + '; '.join(bad[:6]))
        sys.exit(1)
    print(f'ok   type     no words set under {fmt(FLOOR)} px in the page\'s style sheets (docs/UX.md T1)')
