"""A harness's still is taken once the renderer has drawn what the harness set (tools/drawn_still.js).

A still copied from the game's canvas straight after a view, an hour or a camera was set, or after two animation
frames, is the frame the page last drew: a phone's game that drew nothing in between gave the frame before, and a
phone run's first still showed the street the walk began on, not its view (December 2026). This fails a tool that
copies the canvas that way, in one evaluate of its own, rather than through drawnStill (or, as scramble_shot.js does,
after waiting for the draws itself). A tool that copies the canvas inside its own draw loop, in the task it drew it in,
is not what this looks for.

    python3 tools/still_check.py
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BAD = re.compile(r"\.evaluate\(\(\) => (?:new Promise\(res => (?:requestAnimationFrame\(\(\) => )+res\()?document\.getElementById\('game-gl'\)\.toDataURL\(")


def main():
    bad = []
    for f in sorted(glob.glob(os.path.join(ROOT, "tools", "*.js"))):
        for i, line in enumerate(open(f, encoding="utf8", errors="replace"), 1):
            if BAD.search(line):
                bad.append(f"{os.path.relpath(f, ROOT)}:{i}")
    if bad:
        print(f"FAIL stills  {len(bad)} stills copied from the canvas without waiting for it to be drawn (tools/drawn_still.js): {', '.join(bad)}")
        sys.exit(1)
    print("ok   stills   every harness's still taken once the renderer has drawn what was set")


if __name__ == "__main__":
    main()
