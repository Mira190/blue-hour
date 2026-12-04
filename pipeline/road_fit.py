"""A road piece's line taken inside the surveyed carriageway where a lane driven along it would lie over a kerb
(docs/ROADS.md, "The ground as surveyed"; issue 196).

A piece's line is the map's (OpenStreetMap, through Overture) and its kerbs are the survey's. The two agree within a
metre over most of the length, but the traffic drives at fixed places off the line (web/game/junctions.js: a lane's
middle 1.7 m to the keep side, a second 3 m outside it; a one-way pair 1.7 m and 1.5 m either side), and where the
line runs close along one kerb of a wide carriageway a lane's wheels are on the footway: the road past Hachiko is
29 m wide and the map's line 2.5 m from its east kerb, so your car set you down with two wheels on the square. While
a road was a band centred on its line this could not be seen; on the surveyed ground it can.

Each vertex of a piece on the ground, inside the planned area and 60 m round it, is moved square to its line, by no
more than SHIFT_M (the survey's and the map's accuracy together), until the lanes driven there have their room on
both sides: a car's half width, the gutter and a hand past the outer lane's middle. A node is moved once, for every
piece that ends on it. No vertex is moved nearer a building's wall than WALL_M: where the survey's kerb and the map's
footprint part, the line stays where a car fits along it (a back lane moved 0.24 m nearer a wall was closed by the
road plan's own measure); and where that leaves it nearer the far kerb than the wall, it is moved to the middle between
that kerb and the wall (issue 251). A piece with no room for its lanes at all (a street narrower than they need) is left as it is.
A second run moves nothing.

    python pipeline/road_fit.py --city shibuya            # after road_width.py; then bus_lines.py, road_ground.py, pack.py (tools/road_plan.sh)
    python pipeline/road_fit.py --city shibuya --check    # no vertex in the area is to be moved
"""
import json
import os

import numpy as np
from shapely.geometry import LineString, Point, Polygon

import road_ground

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHIFT_M = 1.5
CAR_M = 0.95 + 0.5 + 0.25     # past a lane's middle: half a car, the gutter, a hand
TOL_M = 0.05


def need(o):
    """Room wanted to the left and to the right of a piece's line (the map keeps left)."""
    two, one = road_ground.lanes_each_way(o) > 1, bool(o.get("o"))
    if o.get("st") or (one and not two):
        return CAR_M, CAR_M                       # (driven down its middle)
    if one:
        return 1.7 + CAR_M, 1.5 + CAR_M
    w = o.get("cw") or 0
    lane = 4.7 if two else (min(1.7, w / 4) if w else 1.7)
    return lane + CAR_M, lane + CAR_M


WALL_M = 1.6    # a line this near a building's wall is not moved nearer it: the survey's kerb and the map's footprint part there


def walls(city):
    """What stands on the ground, to keep a line off: the built model's solids as one tree."""
    import sys
    sys.path.insert(0, os.path.join(ROOT, "blender"))
    import archkit as ak
    import shapely
    sol = [Polygon(q["ring"]).buffer(0) for q in ak.load_solids(city) if len(q["ring"]) >= 3 and q.get("base", 0) - q.get("ground", 0) < 2.5]
    tree = shapely.STRtree(sol)
    return lambda pt: min((sol[i].distance(pt) for i in tree.query(pt.buffer(WALL_M + 2.0))), default=99.0)


def moves(game, S, wall=None):
    """{(piece, vertex): (dx, dy)} for the vertices to move. wall(point): how far a building stands from it."""
    b = game.get("bounds", {}).get("ground", {}).get("poly")
    if not b:
        return {}
    area = Polygon(b).buffer(road_ground.MARGIN_M)
    edge = S.asphalt.boundary
    roads = game["paths"]["road"]
    index = {id(o): i for i, o in enumerate(roads)}
    want = {}      # (piece, vertex) -> shift
    at_node = {}   # node key -> [(piece, vertex, shift)]
    for o in S.pieces:
        if o.get("x"):
            continue
        i = index[id(o)]
        p = road_ground.pts_of(o)
        L, R = need(o)
        for k in range(len(p)):
            q = p[k, :2]
            pt = Point(*q)
            if not area.contains(pt) or not S.asphalt.contains(pt):
                continue
            h = p[min(k + 1, len(p) - 1), :2] - p[max(k - 1, 0), :2]
            if np.hypot(*h) < 1e-6:
                continue
            h = h / np.hypot(*h)
            n = np.array([-h[1], h[0]])

            def room(sign):
                hit = LineString([q, q + sign * n * 40.0]).intersection(edge)
                return 40.0 if hit.is_empty else pt.distance(hit)
            l, r = room(1), room(-1)
            if l + r < L + R:
                continue                           # (no room for its lanes whichever way it is moved)
            s = 0.0
            if l < L - TOL_M:
                s = -(L - l)                       # (to the right)
            elif r < R - TOL_M:
                s = R - r
            s = float(np.clip(s, -SHIFT_M, SHIFT_M))
            if abs(s) < TOL_M:
                continue
            v = n * s
            if wall is not None:
                # (nearer a wall than WALL_M and than it was: the game then finds no car fits along it. But a line nearer one
                # kerb than a lane needs, with a wall short of the other kerb, is moved to the middle between that kerb and the
                # wall, never past it: left where it was, the line by 109 ran 1.0 m from the surveyed east kerb with a
                # building 1.7 m to its west, and the cars waiting at its light stood with three corners over the kerb,
                # issue 251. short: the room on the side the line is moved away from)
                d0, short = wall(pt), (l if s < 0 else r)
                for f in np.arange(1.0, 0.0, -0.1):
                    w1 = n * s * f
                    d1 = wall(Point(*(q + w1)))
                    if d1 >= WALL_M or d1 >= d0 or short + abs(s * f) <= d1 + TOL_M:
                        break
                else:
                    continue
                v = w1
                if np.hypot(*v) < TOL_M:
                    continue
            if k in (0, len(p) - 1):
                at_node.setdefault((o["p"][3 * k], o["p"][3 * k + 1]), []).append((i, k, v))
            else:
                want[(i, k)] = v
    # a node: the mean of what its pieces ask, for every piece's end on it; left where they ask opposite things
    ends = {}
    for i, o in enumerate(roads):
        n = len(o["p"]) // 3
        for k in (0, n - 1):
            ends.setdefault((o["p"][3 * k], o["p"][3 * k + 1]), []).append((i, k))
    for key, asks in at_node.items():
        v = np.mean([a[2] for a in asks], axis=0)
        if any(a[2] @ v <= 0 for a in asks) or np.hypot(*v) < TOL_M:
            continue
        for i, k in ends[key]:
            want[(i, k)] = v
    return want


def main():
    import argparse
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--city", default="shibuya")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    gp = os.path.join(ROOT, "web", "data", a.city, "game.json")
    game = json.load(open(gp, encoding="utf8"))
    if not os.path.exists(os.path.join(ROOT, "cities", a.city, "road_surface.json")):
        print(f"{a.city}: no road_surface.json; the pieces keep the map's lines")
        return
    import road_survey
    import road_width
    from cityctx import City
    geo = road_survey.load(os.path.join(ROOT, "cities", a.city, "road_surface.json"))
    ground = road_width.ground_of(City(a.city), game)
    wall = walls(a.city)
    total, worst = 0, 0.0
    # (a vertex moved changes its neighbours' direction a little, and a piece's width, which is measured from its line and
    # gives its lanes their places: the widths are measured again after each pass, and a few passes settle both)
    for _ in range(1 if a.check else 8):
        w = moves(game, road_ground.of_game(a.city, game, ground), wall)
        w = {k: v for k, v in w.items() if np.hypot(*v) >= (0.25 if a.check else TOL_M)}
        if a.check:
            for (i, k), v in list(w.items())[:12]:
                o = game["paths"]["road"][i]
                print(f"  piece {i} ({o.get('c')}) at {o['p'][3 * k] / 10:.0f}, {o['p'][3 * k + 1] / 10:.0f}: a lane {np.hypot(*v):.1f} m over the surveyed kerb")
            if w:
                raise SystemExit(f"FAIL road fit: {len(w)} vertices of the road pieces have a lane over a surveyed kerb (python pipeline/road_fit.py --city {a.city}, then tools/road_plan.sh's last steps)")
            print("road fit: every lane driven in the planned area has its room inside the surveyed kerbs")
            return
        # (the pieces are kept in whole decimetres: a shift is what it moves a vertex on that grid. A shift of a few
        # centimetres moved nothing, or moved by a decimetre one way and asked back the other, and was counted as a move
        # each time: the fit never reached the state that moves nothing, and the plan read off it differed run to run)
        w = {ik: d for ik, v in w.items() if (d := np.floor(np.abs(v) * 10 + 0.5) * np.sign(v)).any()}
        if not w:
            break
        for (i, k), d in w.items():
            p = game["paths"]["road"][i]["p"]
            p[3 * k] += int(d[0])
            p[3 * k + 1] += int(d[1])
            worst = max(worst, float(np.hypot(*d)) / 10)
        total += len(w)
        road_width.apply(game, road_width.widths(game, geo, ground)[0])
    if total:
        json.dump(game, open(gp, "w"), separators=(",", ":"))
    print(f"road fit: {total} vertices moved inside the surveyed carriageway, {worst:.1f} m at most")


if __name__ == "__main__":
    main()
