"""A walled channel's bank against the ground beside it (pipeline/inland_water.py; docs/SECRETS.md).

A channel's coping is drawn at its bank and its rail on that; the walk beside it is the ground the game draws
(pipeline/levels.py Levels). When the streets were graded after the channels were levelled, the Shibuya River's banks
were left a median 0.6 to 1.0 m over the walk beside them, and a coping and rail two metres high stood between every
walker and the river. This reads each ring point's bank against the ground just outside its wall (the 60th
percentile at 1.5, 3 and 5 m, on its own side) and fails a channel where more than LIMIT of its points stand more than
HIGH over it, or its median does. Mend with `python pipeline/inland_water.py --city <id> --relevel`.

    python tools/inland_check.py [--city shibuya]
"""
import argparse
import json
import os
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import levels  # noqa: E402

HIGH = 0.5     # m a bank may stand over the walk beside it (a coping's own height, and the survey's play)
LIMIT = 0.12   # the share of a channel's points allowed over that (a bridge's abutment, a stair down to the water): 10 % at
               # most since the banks were levelled on the graded ground and smoothed over 20 m (11 December 2026; 31 % before, under 0.35)
MEDIAN = 0.1   # and its median (0.01 at most since; 0.22 before, under 0.3)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--city", default="shibuya")
    a = ap.parse_args()
    scene = json.load(open(os.path.join(ROOT, "web", "data", a.city, "scene.json"), encoding="utf8"))
    bodies = [b for b in (scene.get("inland") or {}).get("bodies", []) if b["kind"] == "walled" and not b.get("terrace")]
    if not bodies:
        print(f"inland: {a.city} has no walled channels")
        return
    G = levels.Levels(a.city)
    from shapely.geometry import Point, Polygon
    bad = []
    for b in bodies:
        R = [np.asarray(r, float).reshape(-1, 2) for r in b["rings"]]
        poly = Polygon(R[0], R[1:])
        P, Z = R[0], np.asarray(b["bz"][0], float)
        n, over = len(P), []
        for i, (x, y) in enumerate(P):
            tx, ty = P[(i + 1) % n] - P[(i - 1) % n]
            L = np.hypot(tx, ty) or 1.0
            nx, ny = ty / L, -tx / L
            if poly.contains(Point(x + 0.4 * nx, y + 0.4 * ny)):
                nx, ny = -nx, -ny
            g = np.percentile([G.at(x + o * nx, y + o * ny) for o in (1.5, 3.0, 5.0)], 60)
            over.append(Z[i] - g)
        over = np.asarray(over)
        share, med = float(np.mean(over > HIGH)), float(np.median(over))
        line = f"{b['name']} ({n} points): bank over the walk beside it {med:+.2f} m at the median, {share:.0%} over {HIGH} m"
        if share > LIMIT or med > MEDIAN:
            k = int(np.argmax(over))
            bad.append(f"{line}; worst {over[k]:+.2f} m at {P[k].round(1).tolist()}")
        else:
            print("ok  ", line)
    for m in bad:
        print("FAIL", m)
    if bad:
        print(f"inland: {len(bad)} channel(s) stand over the walk; python pipeline/inland_water.py --city {a.city} --relevel")
        sys.exit(1)


if __name__ == "__main__":
    main()
