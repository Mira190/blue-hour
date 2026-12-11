"""The east exit's bus apron's furniture stands where it can (cities/shibuya/apron_kit.json, hero_miyamasu.py apron()).

FAIL when:
- a shelter's post stands on the survey's carriageway or junction (pipeline/road_survey.load, with the traced islands),
  or its roof runs into a building's solid (buildings.json, as the level builds them);
- a legend's or an arrow's glyph lies less than MIN_ON of its area on the carriageway (it would be clipped to a stub
  by the level's paint, or lie on paving);
- a sawtooth kerb line leaves the carriageway (a kerb on the paving is a step in the walk);
- the level was not built from the kit as it is: a post of a shelter is not among the miyamasu level's solid posts
  (city.json game.hero[].posts, written by blender/build_hero.py).
The posts are placed as hero_miyamasu.py places them (its SHELTER_* constants, read from the file).
"""
import json
import math
import os
import re
import sys

import numpy as np
from shapely.geometry import LineString, Point, Polygon

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
MIN_ON = 0.6


def consts():
    src = open(os.path.join(ROOT, "cities", "shibuya", "hero_miyamasu.py"), encoding="utf8").read()
    m = re.search(r"^SHELTER_CLEAR, SHELTER_SLAB, SHELTER_IN, SHELTER_BAY, SHELTER_END, SHELTER_LUX = (.+)$", src, re.M)
    if not m or "self.apron()" not in src:
        raise SystemExit("FAIL hero_miyamasu.py no longer builds the apron (apron(), SHELTER_*)")
    return [float(v) for v in m.group(1).split("#")[0].split(",")]


def posts(s, IN, BAY, END):
    c, t = np.asarray(s["at"], float), np.asarray(s["axis"], float)
    t = t / np.linalg.norm(t)
    n = np.array([t[1], -t[0]])
    L, W = float(s["l"]), float(s["w"])
    nb = max(1, int(math.ceil((L - 2 * END) / BAY)))
    for u in np.linspace(END, L - END, nb + 1):
        for o in (-1.0, 1.0):
            yield c + t * (u - L / 2) + n * o * (W / 2 - IN)


def roof(s):
    c, t = np.asarray(s["at"], float), np.asarray(s["axis"], float)
    t = t / np.linalg.norm(t)
    n = np.array([t[1], -t[0]])
    return Polygon([c + t * a * s["l"] / 2 + n * b * s["w"] / 2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])


def main():
    import road_survey
    from shapely.ops import unary_union
    _, _, IN, BAY, END, _ = consts()
    kit = json.load(open(os.path.join(ROOT, "cities", "shibuya", "apron_kit.json"), encoding="utf8"))
    tr, pl = kit.get("traced", {}), kit.get("plateau", {})
    geo = road_survey.load(os.path.join(ROOT, "cities", "shibuya", "road_surface.json"))
    road = unary_union([geo["carriage"], geo["cross"]])
    B = json.load(open(os.path.join(ROOT, "web", "data", "shibuya", "buildings.json"), encoding="utf8"))
    sol = []
    for s in B["s"]:
        r = np.asarray(s[4], float).reshape(-1, 2) / 10
        if len(r) >= 3 and 480 < r[:, 0].mean() < 560 and -1070 < r[:, 1].mean() < -990 and s[2] < 30:   # (standing on the ground)
            sol.append(Polygon(r).buffer(0))
    city = json.load(open(os.path.join(ROOT, "cities", "shibuya", "city.json"), encoding="utf8"))
    hero = next((h for h in city.get("game", {}).get("hero", []) if h.get("id") == "miyamasu"), None)
    have = np.asarray(hero.get("posts", []) if hero else [], float).reshape(-1, 2)
    bad = []
    shelters = tr.get("shelters", []) + pl.get("shelters", [])
    n = 0
    for i, s in enumerate(shelters):
        R = roof(s)
        for b in sol:
            if R.intersection(b).area > 0.05:
                bad.append(f"shelter {i} at {s['at']}: its roof runs {R.intersection(b).area:.2f} m2 into a building's solid")
        for q in posts(s, IN, BAY, END):
            n += 1
            if road.contains(Point(*q)):
                bad.append(f"shelter {i} at {s['at']}: a post at {q.round(2).tolist()} stands on the carriageway")
            if not len(have) or np.hypot(*(have - q).T).min() > 0.02:
                bad.append(f"shelter {i} at {s['at']}: its post at {q.round(2).tolist()} is not among the miyamasu level's posts: "
                           "python blender/build_hero.py --city shibuya --level miyamasu")
    g = 0
    for key in ("legends", "arrows"):
        for rings in pl.get(key, []):
            P = Polygon(rings[0], rings[1:]).buffer(0)
            g += 1
            on = P.intersection(road).area / max(P.area, 1e-9)
            if on < MIN_ON:
                bad.append(f"{key[:-1]} at {np.asarray(P.centroid.coords[0]).round(1).tolist()}: {on:.0%} of it on the carriageway")
    k = 0
    for co in tr.get("kerbs", []):
        ln = LineString(co)
        k += 1
        off = ln.difference(road.buffer(0.15)).length
        if off > 0.3:
            bad.append(f"sawtooth kerb {co[0]}: {off:.1f} m of it off the carriageway")
    for b in bad:
        print("FAIL", b)
    if not bad:
        print(f"ok apron kit: {len(shelters)} shelters on {n} posts off the carriageway and solid, {g} legend and arrow glyphs and {k} kerb lines on it")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
