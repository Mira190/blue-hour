#!/usr/bin/env python3
"""Nobody bends a person at Bip01_Spine (docs/LESSONS.md L180; docs/BODY.md, Looking and bending).

In the crowd's skeleton the thighs hang from the lowest bone of the back, not from the pelvis. Turned there, a bend swings
both legs with it: five places in four scripts had done it, each found by eye, months apart. A person is bent and turned by
their posture (people.js: rig.stance, or OEPeople.stance(model) for a copy), which keeps the feet.

So every line of code in web/ that names that bone is listed here with why it may. One not listed fails, and so does a
listed one that is gone.

    python3 tools/back_bone.py
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
NAME = re.compile(r'Spine(?![0-9A-Za-z_])')
LIST = [
    ('web/game/body.js', "'Spine'", 'which segment a corner of the skin is counted to, and the bones a whole pose is written to, the legs with them'),
    ('web/game/people.js', "'Pelvis', 'Spine', 'Spine1'", 'the posture itself, which never turns it'),
    ('web/game/people.js', 'at(/Pelvis$/) || at(/Spine$/)', 'where a hem hangs, read and not turned'),
    ('web/game/people.js', 'Bip01_(Pelvis|Spine\\d?', 'which corners are the trunk, read and not turned'),
    ('web/game/game.js', '(Pelvis|Spine2|Spine1|Spine|', 'which corners the lens keeps clear of, read and not turned'),
    ('web/game/karaoke.js', "'Bip01 Pelvis', 'Bip01 Spine', ", 'the names of a copy\'s bones, put back each frame'),
    ('web/game/perform.js', "'Bip01 Pelvis', 'Bip01 Spine', ", 'the names of a copy\'s bones, put back each frame'),
]


def main():
    bad, seen, n = [], set(), 0
    for p in sorted((ROOT / 'web').rglob('*.js')):
        if 'vendor' in p.parts or p.name.endswith('.min.js'):
            continue
        rel = p.relative_to(ROOT).as_posix()
        for i, line in enumerate(p.read_text(encoding='utf-8', errors='replace').split('\n'), 1):
            code = re.sub(r'/\*.*?\*/', '', re.sub(r'(^|\s)//.*$', '', line))
            if not NAME.search(code):
                continue
            n += 1
            hit = [k for k, (f, s, _) in enumerate(LIST) if f == rel and s in code]
            seen.update(hit)
            if not hit:
                bad.append(f'{rel}:{i}: names Bip01_Spine, and a bend there takes the legs with it: use the posture (rig.stance.bend, OEPeople.stance), or list it in tools/back_bone.py with why')
    bad += [f'{f}: "{s}" is listed in tools/back_bone.py and is not in the file' for k, (f, s, _) in enumerate(LIST) if k not in seen]
    if not n:
        bad.append('read no line that names the bone: the check looks in the wrong place')
    for b in bad:
        print('FAIL', b)
    if not bad:
        print(f'ok   backbone {n} lines name the lowest bone of the back, none of them to turn it')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
