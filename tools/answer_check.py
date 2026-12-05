#!/usr/bin/env python3
"""A harness answers in the dialogue box through tools/answer.js, never by a tap of its own.

hud.js takes no tap on an answer in the first 350 ms after the answers came up (a tap meant for the line before is not
an answer). A harness that tapped at once had its tap dropped and the talk left open: main's walk2 twice (Nagi's step,
04d6cc4; Saki's, run 1059). This fails on a one-shot press or tap aimed at '#gd-choices' in tools/*.js outside
answer.js. A loop that looks again and presses again until the story moves (story_play's clickEl) is not one-shot and
is not matched.

    python3 tools/answer_check.py
"""
import glob, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PAT = re.compile(r"""(\bpress\(\s*['"`]#gd-choices|\.tap\(\s*['"`]#gd-choices|locator\(\s*['"`]#gd-choices.*\btap\()""")

bad = []
for f in sorted(glob.glob(os.path.join(HERE, '*.js'))):
    if os.path.basename(f) == 'answer.js':
        continue
    for n, line in enumerate(open(f, encoding='utf-8'), 1):
        if PAT.search(line):
            bad.append(f'{os.path.relpath(f, os.path.dirname(HERE))}:{n}')
for b in bad:
    print(f'FAIL {b}: an answer tapped by hand; use tools/answer.js answer(), which waits out hud.js\'s guard and checks the press was taken')
print(f'answers: {len(bad)} tapped by hand' if bad else 'ok   answers: every harness answers through tools/answer.js')
sys.exit(1 if bad else 0)
