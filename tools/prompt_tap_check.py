#!/usr/bin/env python3
"""A harness taps the prompt's own button, never the middle of the prompt's bar. On a phone the bar (#g-prompt) holds
the action (#gp-main) and, beside it, a second button that comes and goes with the street (#gp-alt: hail a taxi when one
is near the kerb, the bicycle's, the flat's). A tap at the bar's middle landed on whichever stood there: the busk at
Haru's pitch was not opened on one run in a few, as the traffic passed (ride5 on main's runners, December 2026). Seven
harnesses tapped the bar so; finds_play.js and locals_play.js already tapped #gp-main.

    python3 tools/prompt_tap_check.py    tools/*.js and *.mjs; exit 1 on a tap, click or box taken of #g-prompt
Reading the bar's words (textContent, its being shown) is not a tap and stays allowed.
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BAD = re.compile(r"""(locator|querySelector|\$)\(\s*['"]#g-prompt['"]\s*\)(\.first\(\))?\.(boundingBox|click|tap)\(""")
# (and through the shared press, tools/press.js: press(p, '#g-prompt') is the same tap at the bar's middle)
VIA = re.compile(r"""\bpress(?:At)?\(\s*p\s*,[^)]*?['"]#g-prompt['"]""")


def main():
    bad = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'tools', '*.js')) + glob.glob(os.path.join(ROOT, 'tools', '*.mjs'))):
        for i, line in enumerate(open(f, encoding='utf-8'), 1):
            if BAD.search(line) or VIA.search(line):
                bad.append(f'{os.path.relpath(f, ROOT)}:{i}')
    for b in bad:
        print(f'FAIL {b}: a tap at the prompt bar\'s middle (#g-prompt): tap its action, #gp-main (a second button can stand there)')
    if not bad:
        print('ok   prompt_tap: every harness taps the prompt\'s action (#gp-main), not the bar')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
