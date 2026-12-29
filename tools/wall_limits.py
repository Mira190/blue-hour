#!/usr/bin/env python3
"""A limit in seconds of the wall that gives something up is listed here with why it may be the wall's (docs/LESSONS.md L182).

"Wait for it, ten seconds at most" is a guess at the machine. A page that draws a frame in eight seconds had made one look
in that time, and what it waited for was thrown away as it was being made: the first photograph was given up on at ten
seconds, then at fifty (December 2026, the same line raised once). What ends such a wait is an event (the context lost, the
load failed), or a count of looks or frames, which a slow page makes few of (game.js readLater).

Fails on `performance.now() - x > N` or `Date.now() - x < N` with N of 4000 ms or more in web/ that is not listed, and on a
listed one that is gone. Shorter ones are slices of work and a finger's timing; what is kept for days is counted in names.

    python3 tools/wall_limits.py
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIMIT = re.compile(r'(?:performance|Date)\.now\(\)\s*-\s*[\w.\[\]]+\s*(?:<=?|>=?)\s*(\d{4,})\b')
MIN_MS = 4000
# file, the limit as written, and why seconds of the wall are what is meant
MAY = [
    ('web/farcity.js', 'performance.now() - low > 5000', 'the far city let go once the player has stayed low for five of their own seconds; it is built again on the way up'),
    ('web/game/atmosphere.js', 'performance.now() - pingAt > 8000', 'a buffer unused for eight seconds is given back, and made again when asked for'),
    ('web/game/fares.js', 'performance.now() - h.wall0 > 20000', "the warm-up it waits on has a fallback of its own at 15 s of the same clock (tools/warm_clock_check.py)"),
    ('web/game/hud.js', 'performance.now() - heldAt < 4000', 'how long a person is given to read before the words fold to a line'),
    ('web/game/walktalk.js', 'Date.now() - t0 > 20000', 'somebody who has left the talk stays at most this long while the player looks at them'),
    ('web/neon.js', 'performance.now() - t0 > 12000', "a sign's sheet that cannot be read (a phone's packed one) never says so; its light takes the mean colour"),
]


def main():
    found, bad = [], []
    for f in sorted((ROOT / 'web').rglob('*.js')):
        rel = str(f.relative_to(ROOT))
        if '/vendor/' in rel or '/lib/' in rel:
            continue
        for n, line in enumerate(f.read_text(encoding='utf-8', errors='replace').splitlines(), 1):
            if re.match(r'\s*//', line):
                continue
            for m in LIMIT.finditer(line):
                if int(m.group(1)) < MIN_MS:
                    continue
                found.append((rel, m.group(0)))
                if (rel, m.group(0)) not in [(a, b) for a, b, _ in MAY]:
                    bad.append(f'{rel}:{n}: "{m.group(0)}": a slow page has drawn a frame or two by then. End the wait on an event, or count looks or frames; if a '
                               "person's own seconds are meant, list it in tools/wall_limits.py with why")
    for a, b, _ in MAY:
        if (a, b) not in found:
            bad.append(f'{a}: "{b}" is listed in tools/wall_limits.py and is not there: take it off the list')
    for b in bad:
        print(f'FAIL wall_limits {b}')
    if not bad:
        print(f'ok   wall_limits {len(found)} limits of {MIN_MS // 1000} s of the wall or more in web/, each listed with why')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
