"""No footway runs inside a carriageway (issue 224's follow-up, December 2026).

The crowd walks the map's footways (game.json `paths.foot`) and stands off the road where `web/game/game.js` onRoad
says a place is in it: within half a road piece's carriageway (streets.js widthOf: the surveyed width, `cw`, where the
map has one, else its class's) and 0.3 m of the piece's line. Where a footway of OpenStreetMap's runs along a street
inside that width, its walkers walk in the road at any time, nothing at a crossing holding them: south of the Scramble
footway 2223 runs 5.5 m from piece 1670's line, whose surveyed carriageway is 14 m, and its walkers held the Scramble's
cars at their green (the roads check's cycle over 130 s; `tools/footway_road.js`: 838 m of footway ran along a road
inside it within 400 m of the Scramble).

So each point of a footway that lies inside a carriageway, where every stretch of footway that meets it runs along that
road (the sine of the angle between them under 0.5: a footway that turns to cross the road keeps its crossing), is
moved square out from the road's line to its edge and MARGIN_M more, on its own side (only where the survey has
the carriageway, `cw`: a class's width is a guess, and a narrow street with its pavement along it is narrower than its class); a point shared by several
footways moves once, for all of them, so the network stays joined; less far where that would stand in a building, and not at all where
even the road's edge does (a street with no pavement: its walkers are at its edge) or where it would be in another road.
Not one that would move more than MOVE_MAX_M (it is
another thing than a pavement drawn a little off: a pedestrian street the road runs through, a plaza), nor a road or a
footway on another level (a deck, a bridge). Run after pipeline/road_width.py (the widths it reads) and before
pipeline/pack.py; run again it changes nothing.

`--check` fails where a footway point is still inside a carriageway and runs along it, and lists them.

    python pipeline/footway_clear.py --city shibuya
    python pipeline/footway_clear.py --city shibuya --check
"""
import json
import math
import os
import sys

import numpy as np

from cityctx import City

ROADW = {"motorway": 14, "trunk": 12, "primary": 12, "secondary": 10, "tertiary": 9, "residential": 7, "unclassified": 6, "living_street": 5}
WALKED = ("footway", "path", "pedestrian")
NEAR_M = 8.0        # the page asks the nearest piece within this (game.js onRoad: roadNet.nearD(x, y, 8))
SLACK_M = 0.3       # and a place is in its road within half its width and this
MARGIN_M = 0.9      # a footway point moved out of a road stands this far past its edge
MOVE_MAX_M = 6.0    # nor further than this: more is not a pavement drawn off, but another thing
ALONG = 0.5         # the sine under which a stretch of footway runs along a road, not across it
LEVEL_M = 3.0       # a road and a footway this far apart in height are on different levels
WALL_M = 0.4        # nor into a building, nor nearer its wall than this (a walker's room)


def width(r):
    return r.get("cw") or ROADW.get(r.get("c"), 7)


class Roads:
    """The road pieces' segments in a grid, for the nearest piece to a point (as roadNet.nearD answers)."""
    def __init__(self, roads, cell=16.0):
        self.cell, self.grid, self.seg = cell, {}, []
        for i, r in enumerate(roads):
            p = r["p"]
            for k in range(0, len(p) - 3, 3):
                ax, ay, az, bx, by = p[k] / 10, p[k + 1] / 10, p[k + 2] / 10, p[k + 3] / 10, p[k + 4] / 10
                self.seg.append((i, ax, ay, az, bx, by))
                n = len(self.seg) - 1
                for gx in range(int(math.floor(min(ax, bx) / cell)) - 1, int(math.floor(max(ax, bx) / cell)) + 2):
                    for gy in range(int(math.floor(min(ay, by) / cell)) - 1, int(math.floor(max(ay, by) / cell)) + 2):
                        self.grid.setdefault((gx, gy), []).append(n)

    def nearest(self, x, y, z):
        best = None
        for n in self.grid.get((int(math.floor(x / self.cell)), int(math.floor(y / self.cell))), ()):
            i, ax, ay, az, bx, by = self.seg[n]
            if z is not None and abs(az - z) > LEVEL_M:
                continue
            ux, uy = bx - ax, by - ay
            uu = ux * ux + uy * uy or 1e-9
            t = max(0.0, min(1.0, ((x - ax) * ux + (y - ay) * uy) / uu))
            px, py = ax + ux * t, ay + uy * t
            d = math.hypot(x - px, y - py)
            if d < NEAR_M and (best is None or d < best[0]):
                L = math.sqrt(uu)
                best = (d, i, px, py, ux / L, uy / L)
        return best


def survey(game):
    """Every walked footway point inside a carriageway that runs along it: {(x, y) in dm: (road piece, its nearest
    point, its heading, the road's half width)}, and the footways' points by place."""
    roads, foot = game["paths"]["road"], game["paths"]["foot"]
    R = Roads(roads)
    nbr = {}   # (x, y) dm -> headings of the stretches of walked footway that meet there
    for f in foot:
        if f.get("c") not in WALKED:
            continue
        p = f["p"]
        for k in range(0, len(p) - 3, 3):
            a, b = (p[k], p[k + 1]), (p[k + 3], p[k + 4])
            dx, dy = (b[0] - a[0]) / 10, (b[1] - a[1]) / 10
            L = math.hypot(dx, dy)
            if L < 1e-6:
                continue
            for q in (a, b):
                nbr.setdefault(q, []).append((dx / L, dy / L, p[k + 2] / 10))
    inside = {}
    for q, hs in nbr.items():
        x, y, z = q[0] / 10, q[1] / 10, hs[0][2]
        nb = R.nearest(x, y, z)
        if not nb:
            continue
        d, i, px, py, ux, uy = nb
        if not roads[i].get("cw"):
            continue   # (only where the survey has the carriageway: a class's width is a guess, and a narrow street with its pavement drawn along it is narrower than its class)
        half = width(roads[i]) / 2
        if d >= half + SLACK_M:
            continue
        if any(abs(hx * uy - hy * ux) >= ALONG for hx, hy, _ in hs):
            continue   # (a stretch of it crosses the road here: that is a crossing, kept)
        inside[q] = (i, px, py, ux, uy, half, d)
    return inside


def walls(C):
    """The buildings' footprints, each kept WALL_M off, for whether a moved footway point stands in one."""
    from shapely.geometry import Point, Polygon
    from shapely.strtree import STRtree
    B = json.load(open(os.path.join(C.out, "buildings.json"), encoding="utf8"))
    polys = []
    for row in B["s"]:
        r = row[4]
        if len(r) >= 6:
            try:
                polys.append(Polygon([(r[k] / 10, r[k + 1] / 10) for k in range(0, len(r), 2)]).buffer(WALL_M))
            except Exception:
                pass
    tree = STRtree(polys)

    def inside(x, y):
        pt = Point(x, y)
        return any(polys[k].contains(pt) for k in tree.query(pt))
    return inside


def moves(inside, R=None, roads=None, wall=None):
    """Where each point goes: square out from its road's line to the edge and MARGIN_M more, or less where that stands in a
    building; none where even the road's edge does (a street with no pavement, its walkers at its edge) or where it would
    be in another road. Returns the moves, the points too far in, and the points left for a building or a road."""
    out, far, kept = {}, [], []
    for q, (i, px, py, ux, uy, half, d) in inside.items():
        x, y = q[0] / 10, q[1] / 10
        side = 1.0 if (x - px) * -uy + (y - py) * ux >= 0 else -1.0
        nx, ny = -uy * side, ux * side
        if half + MARGIN_M - d > MOVE_MAX_M:
            far.append((q, i, round(d, 1), round(half, 1)))
            continue
        to = None
        for m in (MARGIN_M, 0.6, SLACK_M + 0.05):
            tx, ty = px + nx * (half + m), py + ny * (half + m)
            if wall and wall(tx, ty):
                continue
            if R is not None:
                nb = R.nearest(tx, ty, None)
                if nb and roads[nb[1]].get("cw") is not None and nb[0] < width(roads[nb[1]]) / 2 + SLACK_M:
                    continue
            to = (tx, ty)
            break
        if to is None:
            kept.append((q, i))
            continue
        out[q] = (int(round(to[0] * 10)), int(round(to[1] * 10)))
    return out, far, kept


def main():
    import argparse
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--city", default="shibuya")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    C = City(a.city)
    gp = os.path.join(C.out, "game.json")
    game = json.load(open(gp, encoding="utf8"))
    inside = survey(game)
    mv, far, kept = moves(inside, Roads(game["paths"]["road"]), game["paths"]["road"], walls(C))
    if a.check:
        bad = sorted(mv.items(), key=lambda kv: kv[0])
        for q, t in bad[:15]:
            i = inside[q][0]
            print(f"  footway point at {q[0] / 10:.1f},{q[1] / 10:.1f} runs along road piece {i} {inside[q][6]:.1f} m from its line, inside its {2 * inside[q][5]:.1f} m")
        if bad:
            raise SystemExit(f"FAIL footways: {len(bad)} points of the crowd's footways run along a road inside its carriageway "
                             f"(python pipeline/footway_clear.py --city {a.city}, then pipeline/pack.py)")
        print(f"footways: none runs along a road inside its carriageway where it could stand off it ({len(kept)} left where a building stands at the road's edge, {len(far)} too far in)")
        return
    n = 0
    for f in game["paths"]["foot"]:
        p = f["p"]
        for k in range(0, len(p), 3):
            t = mv.get((p[k], p[k + 1]))
            if t:
                p[k], p[k + 1] = t
                n += 1
    json.dump(game, open(gp, "w"), separators=(",", ":"))   # as game_data.py writes it
    print(f"footways: {len(mv)} points that ran along a road inside its carriageway moved to its edge ({n} places on the footways), "
          f"{len(kept)} left where a building stands at the road's edge (no pavement: its walkers at the edge), {len(far)} left (more than {MOVE_MAX_M} m in)")


if __name__ == "__main__":
    main()
