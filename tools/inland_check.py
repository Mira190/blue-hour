"""A walled channel's bank against the ground beside it (pipeline/inland_water.py; docs/SECRETS.md).

A channel's coping is drawn at its bank and its rail on that; the walk beside it is the ground the game draws
(pipeline/levels.py Levels). When the streets were graded after the channels were levelled, the Shibuya River's banks
were left a median 0.6 to 1.0 m over the walk beside them, and a coping and rail two metres high stood between every
walker and the river. This reads each ring point's bank against the street beside it, past the band the page lays at the
bank's own height (web/inland.js raise(): the 60th percentile at pipeline/inland_water.py BANK_STREET_CELLS, on its own
side; read nearer, the pipeline's terrain there is the channel's, not what is drawn), and fails a channel where more
than LIMIT of its points stand more than HIGH over it or under it (the walk rising from the coping to the street in a
slab, 11 December 2026), or its median is more than MEDIAN either way. Mend with
`python pipeline/inland_water.py --city <id> --relevel`.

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
LIMIT = 0.15   # the share of a channel's points allowed over that, or under it (a bridge's abutment, a stair down to the
               # water): 8 % over and 12 % under at most since the banks were levelled on the street and smoothed over 20 m
               # (11 December 2026; the Shibuya River's long stretch was 7 % over and 51 % under, read here, when 35 % over was allowed)
MEDIAN = 0.1   # and its median, either way (0.01 at most since)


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
    import inland_water
    OFFS = [k * G.cell for k in inland_water.BANK_STREET_CELLS]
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
            g = np.percentile([G.at(x + o * nx, y + o * ny) for o in OFFS], 60)
            over.append(Z[i] - g)
        over = np.asarray(over)
        share, under, med = float(np.mean(over > HIGH)), float(np.mean(over < -HIGH)), float(np.median(over))
        line = f"{b['name']} ({n} points): bank against the street beside it {med:+.2f} m at the median, {share:.0%} over {HIGH} m, {under:.0%} under"
        if share > LIMIT or under > LIMIT or abs(med) > MEDIAN:
            k = int(np.argmax(np.abs(over)))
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
