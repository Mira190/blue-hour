#!/usr/bin/env python3
"""The Scramble's plan for the prototype, cut from what the hero level was built from.

    python3 proto/one-green-light/make_plan.py

Reads cities/shibuya/hero_plan.json (the surveyed carriageway, what stands on the ground, the five crosswalks kerb to
kerb) and web/data/shibuya/buildings.json, and writes plan.js: metres from the crossing's middle, x east, y north."""
import json
import os

from shapely.geometry import MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CX, CY, R = 366.0, -1000.0, 62.0


def polys(rings):
    out = []
    for rs in rings:
        rs = [[(r[i] / 10 - CX, r[i + 1] / 10 - CY) for i in range(0, len(r), 2)] for r in rs]
        p = Polygon(rs[0], rs[1:])
        out.append(p if p.is_valid else p.buffer(0))
    return unary_union(out)


def rings(g, tol):
    out = []
    for p in getattr(g, "geoms", [g]):
        if p.geom_type != "Polygon" or p.area < 1.0:
            continue
        p = p.simplify(tol)
        out.append([[round(v, 2) for q in r.coords[:-1] for v in q] for r in (p.exterior, *p.interiors)])
    return out


plan = json.load(open(os.path.join(ROOT, "cities/shibuya/hero_plan.json"), encoding="utf8"))["368,-1002,100"]
disc = Point(0, 0).buffer(R, 32)
roads, solids = polys(plan["roads"]).intersection(disc), polys(plan["solids"]).intersection(disc)
b = json.load(open(os.path.join(ROOT, "web/data/shibuya/buildings.json"), encoding="utf8"))
over = set(b["over_roads"]) | set(b["decks"]) | set(b["passages"])
houses = []
for i, s in enumerate(b["s"]):
    ring = s[4]
    if i in over or s[2] > 25:   # (what hangs over the street is not in anybody's way)
        continue
    if abs(ring[0] / 10 - CX) > 160 or abs(ring[1] / 10 - CY) > 160:
        continue
    p = Polygon([(ring[k] / 10 - CX, ring[k + 1] / 10 - CY) for k in range(0, len(ring), 2)]).buffer(0).intersection(disc)
    if p.area > 2:
        houses.append({"top": round((s[3] - s[2]) / 10, 1), "rings": rings(p, 0.15), "name": b["b"][s[0]][0]})
walks = [[round(w[0] - CX, 1), round(w[1] - CY, 1), round(w[2] - CX, 1), round(w[3] - CY, 1), w[4]] for w in plan["walks"][:5]]
out = {"r": R, "roads": rings(roads, 0.1), "solids": rings(solids, 0.15), "houses": houses, "walks": walks}
with open(os.path.join(HERE, "plan.js"), "w", encoding="utf8") as f:
    f.write("// made by make_plan.py from the repository's survey: not edited by hand\nexport default ")
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    f.write(";\n")
print(walks, len(houses), "buildings", os.path.getsize(os.path.join(HERE, "plan.js")), "bytes")
print(json.dumps(plan["walks"]))
