#!/usr/bin/env python3
"""A texture's picture let go once it is sent goes through glcare.js letGo: the static half of the check, no browser.

On a phone the page lets go of a texture's picture once the GPU has it (a canvas shrunk, a mask's bytes dropped), and a
lost context takes the GPU's copy with it: three.js sends each texture again from its picture, which is gone. A canvas
of 0 x 0 is refused (INVALID_VALUE: the roofs' photo, issue 328 item 16); one of 1 x 1, or a mask with no bytes, is sent
as a blank and nothing says so (the street tiles, the water's cover, the channels' and the clip regions' masks, until
December 2026). glcare.js letGo(tex, free, remake) frees a picture once it is sent and makes it again before a restored
context's next frame, the frames held meanwhile (world.js restoreGPU). So this reads web/ (not the vendored libraries)
and fails on a picture let go after it is sent anywhere else:

  - a texture's onUpdate set (three.js calls it once the texture is sent: the one moment to let its picture go), outside
    glcare.js;
  - a texture's picture's bytes dropped (`.image.data = null`), outside a letGo call on the same line.

tools/glcare_step.js is the other half: every call of a restored context traced, on a desktop (tools/game_check.js) and
on a phone (tools/glcare_phone.js), and every picture sent again looked at against what it was before the loss.
  python3 tools/release_check.py
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB = ROOT / 'web'
HOOK = re.compile(r'\.onUpdate\s*=(?!=)')
DROP = re.compile(r'\.image\.data\s*=\s*null')
LETGO = re.compile(r'OEGLCare\.letGo\(')


def code(line):
    """The line without a // comment that ends it (a rough cut: enough for these patterns)."""
    i = line.find('//')
    while i >= 0 and i > 0 and line[i - 1] == ':':  # (a URL's //)
        i = line.find('//', i + 1)
    return line if i < 0 else line[:i]


def main():
    bad, seen = [], 0
    for p in sorted(WEB.rglob('*.js')):
        rel = p.relative_to(ROOT).as_posix()
        if '/vendor/' in rel or rel == 'web/glcare.js':
            continue
        for n, line in enumerate(p.read_text(encoding='utf-8', errors='replace').splitlines(), 1):
            c = code(line)
            if LETGO.search(c):
                seen += 1
            if HOOK.search(c):
                bad.append(f'{rel}:{n}: a texture\'s onUpdate set: a picture let go once sent goes through OEGLCare.letGo, '
                           f'with what makes it again ({line.strip()[:120]})')
            elif DROP.search(c) and not LETGO.search(c):
                bad.append(f'{rel}:{n}: a picture\'s bytes dropped outside OEGLCare.letGo ({line.strip()[:120]})')
    for b in bad:
        print(f'FAIL {b}')
    if not bad:
        print(f'ok   release  every picture let go once sent goes through glcare.js letGo ({seen} places), '
              f'and is made again on a restored context')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
