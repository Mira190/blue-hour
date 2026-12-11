#!/usr/bin/env python3
"""One way for a harness to leave a frame undrawn: tools/draw_skip.js (docs/CHECKS.md, "The guide's long pole").

Five harnesses had a copy of their own of the frame not drawn, made before draw_skip.js and never brought up to it:
the draw calls stubbed, but not the clears and not renderer.render, which went on culling, sorting and setting the
state of every pass. tools/guide_way.js's frames cost 0.5 s each so, and guide4 took 47 to 52 min on a runner. A fix to
the shared module reached none of them. So a harness that sets window.__draw does it through draw_skip.js, except
those listed here with their reason.
    python3 tools/draw_skip_check.py
"""
import re
import sys
from pathlib import Path

R = Path(__file__).resolve().parent
OWN = {
    'draw_skip.js': 'the shared module itself',
    'story_play.js': 'its frames as tasks and the still held, finer than the shared one (docs/CHECKS.md, "The checks faster")',
    'opening_audio.js': "the opening's sound read under the load of the page's frames: left as it was, so that a lighter frame cannot hide a break",
    'phone_audio.js': "the street's sound read under the load of the page's frames, as opening_audio",
}
bad = []
for f in sorted(R.glob('*.js')):
    if f.name in OWN:
        continue
    s = f.read_text(errors='replace')
    if re.search(r'window\.__draw\s*=\s*\{', s):
        bad.append(f'tools/{f.name}: sets window.__draw itself; use draw_skip.js skip() (or list it here with the reason)')
for b in bad:
    print(f'FAIL drawskip {b}')
if bad:
    sys.exit(1)
print(f'ok   drawskip every harness that leaves frames undrawn does it through draw_skip.js ({len(OWN) - 1} with a reason of their own)')
