"""The paint traced from the orthophoto (cities/shibuya/*_paint.json) is laid as the photograph has it.

- A place is traced once. The west exit's bus pool was traced twice, as the bus stand in front of Hachiko (a U of two
  strands, issue 213) and again as the west terminal's loop (three strands): both were painted, and from the air the
  two read as a slack lasso of strands that met and crossed (December 2026). So no two files' paint overlaps.
- The pool's outline is one line that does not cross itself, and each bay line through it lies inside it.
- A curve is painted whole. paint() (cities/shibuya/hero.py, its curves from pipeline/traced.py) drops a piece under
  0.3 m, and the rounding cut the pool's north arc into pieces of a quarter of a metre: the arc was left out. So every
  chord a traced curve is laid in is longer.
"""
import glob
import json
import os
import sys

import numpy as np
from shapely.geometry import LineString, MultiPoint, Polygon

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import traced  # noqa: E402

MIN_PIECE = 0.3   # (hero.py paint(): a piece no longer than this is dropped)


def points(T):
    out = []
    for k in ("solid", "dotted", "hatched"):
        for co in T.get(k, []):
            out += [tuple(q[:2]) for q in co]
    out += [tuple(q[:2]) for q in T.get("loop", [])]
    return out


def main():
    bad = []
    files = sorted(glob.glob(os.path.join(ROOT, "cities", "shibuya", "*_paint.json")))
    hulls = {}
    for f in files:
        T = json.load(open(f, encoding="utf8"))
        name = os.path.basename(f)
        pts = points(T)
        if len(pts) >= 3:
            hulls[name] = MultiPoint(pts).convex_hull
        lo = T.get("loop")
        if not lo:
            continue
        if not LineString(lo).is_simple:
            bad.append(f"{name}: the loop crosses itself")
        c = traced.curve(lo)
        seg = np.linalg.norm(np.diff(c, axis=0), axis=1)
        if seg.min() <= MIN_PIECE:
            bad.append(f"{name}: the loop is laid in pieces as short as {seg.min():.2f} m, which paint() drops")
        if not LineString(c).is_simple:
            bad.append(f"{name}: the loop, rounded, crosses itself")
        inner = Polygon(c).buffer(-0.6)
        B = T.get("bays")
        if B:
            ax = np.asarray(B["axis"], float)
            ax = ax / np.linalg.norm(ax)
            for p in B["at"]:
                p = np.asarray(p, float)
                L = LineString([p - ax * 30, p + ax * 30]).intersection(inner).length
                if L < 8.0:
                    bad.append(f"{name}: the bay line through {p.tolist()} lies {L:.1f} m inside the loop (a bus's berth is 11 m)")
    names = sorted(hulls)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            ov = hulls[a].intersection(hulls[b]).area
            if ov > 1.0:
                bad.append(f"{a} and {b} paint the same place ({ov:.0f} m² of one in the other): trace a place once")
    for m in bad:
        print("FAIL", m)
    if not bad:
        print(f"ok   traced paint: {len(files)} files, each place traced once, its curves painted whole")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
