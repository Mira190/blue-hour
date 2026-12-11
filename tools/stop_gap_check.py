"""The guard fence opens at a bus stop (cities/shibuya/scramble.py guard_runs, STOP_GAP).

Those waiting at the east exit's shelter walked to their bus's door through the guard pipes along the kerb: the fence
ran on past the stop's pole. guard_runs leaves an opening round the kerb by each pole; this fails where a hero level's
guard posts stand within MIN_M of the kerb by a bus stop's pole (game.json props bus_stop) that is within 8 m of it.
MIN_M is this check's own, under the builder's STOP_GAP, so that the check still fails if the opening is taken away.

    python3 tools/stop_gap_check.py
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for d in ("cities/shibuya", "pipeline", "blender"):
    sys.path.insert(0, os.path.join(ROOT, d))
from shapely.geometry import LineString, Point  # noqa: E402

MIN_M = 3.0
LEVELS = (("scramble", None, None), ("miyamasu", (512.0, -1052.0), 50.0))


def main():
    import scramble as S
    D = S.Data("shibuya")
    bad, n_stops = [], 0
    for name, c, r in LEVELS:
        P = S.Plan(D, centre=c or S.HERO_CENTRE, r=r or S.HERO_R)
        runs = S.guard_runs(P)
        lines = list(S.lines_of(P.roads.buffer(S.KERB_M + 0.32).boundary.intersection(P.pave)))
        for q in P.stops:
            near = [ln for ln in (LineString(co) for co in lines) if ln.distance(Point(*q)) < 8.0]
            if not near:
                continue
            n_stops += 1
            for ln in near:
                door = ln.interpolate(ln.project(Point(*q)))
                for run in runs:
                    for p in run:
                        if door.distance(Point(*p)) < MIN_M:
                            bad.append((name, q, tuple(round(v, 1) for v in p)))
    for name, q, p in bad[:10]:
        print(f"FAIL {name}: a guard post at {p} stands in the opening for the bus stop at {q[0]:.1f}, {q[1]:.1f}")
    if bad:
        return 1
    print(f"ok guard fences open at the {n_stops} bus stops by the hero levels' kerbs")
    return 0


if __name__ == "__main__":
    sys.exit(main())
