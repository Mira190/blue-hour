#!/usr/bin/env python3
"""Every label said in the world is placed through edges.js: kept inside the screen's side columns wherever its speaker
stands, and faded by the same sweep where it meets the screen's own words.

Six of seven bark sites kept their bark on the screen through edges.js and the seventh, walktalk.js, did not: "That's
mine." stood at x -52 on a phone, cut by the left edge (walk2, December 2026). A script under web/game that makes a
bark, a bubble or an aerial sight (the classes edges.js sweeps) is to call OEEdges.clampX or OEEdges.span, or be named
in KEPT below with why it may follow its point to the edge. A new site is held from the day it is written.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAKES = re.compile(r"""className\s*=\s*['"](?:[^'"]*\s)?(g-walk-bark|g-bubble|g-air-sight)(?:\s[^'"]*)?['"]""")
KEPT = {
    'chute.js': "the landing sight is a ring drawn round the ground it marks, hidden once that point leaves the screen",
}
bad, sites = [], []
for f in sorted((ROOT / 'web' / 'game').glob('*.js')):
    s = f.read_text(encoding='utf-8')
    if not MAKES.search(s):
        continue
    sites.append(f.name)
    if f.name in KEPT:
        continue
    if 'OEEdges.clampX' not in s and 'OEEdges.span' not in s:
        bad.append(f.name)
for b in bad:
    print(f'FAIL label_edges web/game/{b} makes a label said in the world and places it without edges.js (OEEdges.clampX or OEEdges.span): at a speaker by the screen\'s edge it is cut off')
if bad:
    sys.exit(1)
print(f'ok   label_edges {len(sites)} scripts make labels said in the world; {len(sites) - len(KEPT)} place them through edges.js, {len(KEPT)} kept on its point with its reason')
