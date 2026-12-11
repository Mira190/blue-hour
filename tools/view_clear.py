"""Is a still's camera clear of the city: what its eye stands in and what stands between it and where it looks.

    python tools/view_clear.py tools/views/shibuya-rail.json [name ...]

For each view (scramble_shot's format: eye and look are [x, y, metres over the ground]) it reports the eye's height over
the buildings under it, and the share of the sightline to the look point that passes through a building, from the
buildings' solids (web/data/<city>/buildings.json) over the game's terrain. A view whose eye is inside a solid, or whose
line passes through one, fails (exit 1) unless it is marked "inside" (a view from a room). It sees only the buildings:
a hero level's own models and the decks are not in it, so the still is still looked at.
"""
import json
import os
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))


def tops(city):
    from rasterio import features
    from rasterio.transform import Affine
    from shapely.geometry import Polygon
    import night_lights
    d = os.path.join(ROOT, "web", "data", city)
    frame = json.load(open(os.path.join(d, "scene.json"), encoding="utf8"))["frame"]
    game = json.load(open(os.path.join(d, "game.json"), encoding="utf8"))
    B = json.load(open(os.path.join(d, "buildings.json"), encoding="utf8"))
    x0, x1, y0, y1 = frame["x"][0], frame["x"][1], frame["y"][0], frame["y"][1]
    px = 1.0
    w, h = int((x1 - x0) / px), int((y1 - y0) / px)
    sh = []
    for s in B["s"]:
        if len(s[4]) < 6 or s[3] <= s[2]:
            continue
        p = Polygon(np.asarray(s[4], float).reshape(-1, 2) / 10)
        if not p.is_valid:
            p = p.buffer(0)
        sh.append((p, (s[1] + s[2]) / 10, (s[1] + s[3]) / 10))
    sh.sort(key=lambda q: q[2])
    tr = Affine(px, 0, x0, 0, -px, y1)
    top = features.rasterize(((p, t) for p, _, t in sh), out_shape=(h, w), transform=tr, fill=-1e6, dtype="float32")
    sh.sort(key=lambda q: -q[1])
    base = features.rasterize(((p, b) for p, b, _ in sh), out_shape=(h, w), transform=tr, fill=1e6, dtype="float32")
    ground = night_lights.terrain_of(game, frame)
    at = lambda x, y: (np.clip(((y1 - y) / px).astype(int), 0, h - 1), np.clip(((x - x0) / px).astype(int), 0, w - 1))
    return top, base, ground, at


def main(argv):
    path, names = argv[0], set(argv[1:])
    spec = json.load(open(path, encoding="utf8"))
    city = spec.get("city", "shibuya")
    top, base, ground, at = tops(city)
    bad = 0
    for v in spec["views"]:
        if names and v["name"] not in names:
            continue
        e, l = np.array(v["eye"], float), np.array(v["look"], float)
        e[2] += float(ground(e[:1], e[1:2])[0]); l[2] += float(ground(l[:1], l[1:2])[0])
        t = np.linspace(0, 1, max(2, int(np.linalg.norm(l - e))))[:-3]   # (not the last metres: the look point is on something)
        q = e[None] + (l - e)[None] * t[:, None]
        ij = at(q[:, 0], q[:, 1])
        hit = (q[:, 2] < top[ij]) & (q[:, 2] > base[ij])
        ie = at(e[:1], e[1:2])
        inside = bool(e[2] < top[ie][0] and e[2] > base[ie][0])
        share = float(hit.mean()) if len(hit) else 0.0
        ok = v.get("inside") or (not inside and share == 0)
        bad += not ok
        first = q[hit][0].round(1).tolist() if hit.any() else None
        print(f"{'ok  ' if ok else 'FAIL'} {v['name']}: eye {e[2] - max(top[ie][0], float(ground(e[:1], e[1:2])[0])):+.1f} m over what is under it"
              f"{' (inside a building)' if inside else ''}, {100 * share:.0f}% of the line to the look point in buildings"
              + (f", first at {first}" if first else ""))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
