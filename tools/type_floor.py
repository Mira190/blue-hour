"""The type floor (docs/UX.md T1, T2): no words in the page's style sheets set under 12 CSS px.

The story's interface was built on a mono label scale of 8.5 to 11 px (eyebrows, key caps, the buttons' names, the
corner's Back, the speaker's name): on a phone 310 pieces of words under 12 px in two frames of the story, and the
title's buttons named smaller than the lines under them. The cause was the scale itself, so the fix is the scale's:
every font size under the floor is raised onto it, keeping the order of the sizes (under 10 px to 12, under 11 to
12.5, under 12 to 13), and this check fails on any size set under 12 px again.

    python3 tools/type_floor.py            # the check: each size under the floor, by file and line; exit 1 if any
    python3 tools/type_floor.py --write    # raise them (run again after a merge brings sizes from another branch)

What is read (the title's line, the who file's line, an episode's line, the dialogue, a toast) has a floor of its
own, 15 px (T1): a rule whose selector ends on one of READ sets no size under it. The phone held sideways
(max-height: 520px) took each of the title's read lines to 13 or 14 px to fit, and nothing static held them (issue 270).

Words that are part of a picture (the job sheet's drawn map, a sign) are drawn, not read as the interface; a rule
for one carries the comment /* type-floor: picture */ on its line, and so does a builder's readout that a player
never sees (/* type-floor: tool */, ?snd=1's probe).
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# every style sheet the page has, its scripts' own among them: the opening film, the first visit's hints, the lost
# context's notice and the tab page set their words in style sheets inside their scripts, and at 9 to 11 px they
# stayed out of a check that read three files (issue 270)
SKIP = ('web/vendor/', 'web/data/', 'web/assets/', 'web/game/lineup.html')  # (lineup.html: a builder's page of the cast)
FILES = sorted(str(p.relative_to(ROOT)) for ext in ('*.html', '*.css', '*.js') for p in (ROOT / 'web').rglob(ext)
               if not str(p.relative_to(ROOT)).startswith(SKIP))
FLOOR = 12.0
READ_FLOOR = 15.0
# (the read lines, as the style sheets name them; tools/ux_probe.js READ names the same in the page)
READ = ('#gd-text', '#gt-blurb', '.gt-card > p', '.gt-who-file .line', '.gt-ep-body .line', '#gt-eps .line', '.gt-line')
INVERTED = re.compile(r'clamp\(\s*(\d+(?:\.\d+)?)px\s*,([^,()]+),\s*(\d+(?:\.\d+)?)px\s*\)')
RULE = re.compile(r'([^{};]+)\{([^{}]*)\}')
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
            if 'type-floor: picture' in line or 'type-floor: tool' in line:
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
            # (a clamp whose least was raised past its most: the most raised with it, so that the rule reads as it draws)
            new = INVERTED.sub(lambda m: m.group(0) if float(m.group(3)) >= float(m.group(1)) else f'clamp({m.group(1)}px,{m.group(2)}, {m.group(1)}px)', new)
            if write and new != line:
                lines[i] = new
                changed = True
            for m in RULE.finditer(line):
                sel = [x.strip() for x in m.group(1).split(',')]
                if not any(x.endswith(r) for x in sel for r in READ):
                    continue
                for f in list(SIZE.finditer(m.group(2))) + list(CLAMP.finditer(m.group(2))):
                    if float(f.group(2)) < READ_FLOOR:
                        bad.append(f'{rel}:{i + 1}: {fmt(float(f.group(2)))} px for read words ({m.group(1).strip()[:50]}; the reading floor {fmt(READ_FLOOR)} px)')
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
        print(f'FAIL type     {len(bad)} font sizes under the floor, {fmt(FLOOR)} px for words and {fmt(READ_FLOOR)} for what is read (docs/UX.md T1; python3 tools/type_floor.py --write raises the first, the second by hand): ' + '; '.join(bad[:6]))
        sys.exit(1)
    print(f'ok   type     no words set under {fmt(FLOOR)} px in the page\'s style sheets, nor read words under {fmt(READ_FLOOR)} (docs/UX.md T1)')
