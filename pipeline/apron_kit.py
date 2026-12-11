"""The east exit's bus apron as PLATEAU's street furniture has it: its shelters and its painted legends.

PLATEAU 2025's city furniture of Shibuya ward (frn, LOD3, 3D Tiles; Project PLATEAU, MLIT, CC BY 4.0 compatible
PLATEAU terms of use) has the road's paint as solids a few millimetres thick and the bus stops' shelters as a roof
slab on four posts. Over the apron it has:

- two shelters on the pavement along its north side (停留所: a slab 0.1 m thick on posts 3.0 m tall),
- the two taxi lanes' legend, 新宿・池袋 in each (道路標示), and the lanes' arrows (規制標示).

This script reads the tiles over the apron (cached under data/raw/<city>/plateau_frn/), takes those features, and
writes them into cities/shibuya/apron_kit.json under "plateau". The file's "traced" part (the shelters on the
islands, the sawtooth berth kerb: things PLATEAU's furniture does not have, traced from the 2023 orthophoto) is kept
as it is. blender/build_hero.py's miyamasu level (cities/shibuya/hero_miyamasu.py apron()) builds both.

- The legends and the arrows are each feature's triangles joined into outlines (shapely), moved by PAINT_SHIFT: the
  offset at which they fall best on the orthophoto's paint (tools/ortho_overlay.py; the apron's lane lines,
  apron_paint.json, were traced from that photograph, so the legends sit in the lanes between them).
- A shelter is its slab's rectangle (centre, axis, width) with the roof's length the photograph shows: PLATEAU's
  slabs are 4.92 m by 2.42 m, the roofs in the photograph 6.0 to 6.3 m by 2.4 m (its post grid, 1.5 m by 1.6 m, is
  the library model's, and is not kept: hero_miyamasu.py sets the posts under the roof it builds).

Running it again with the tiles cached changes nothing.
"""
import argparse
import json
import os
import sys
import urllib.request

import numpy as np
import shapely
from shapely.geometry import MultiPoint, Polygon
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

UA = {"User-Agent": "blue-hour (https://github.com/Mira190/blue-hour)"}
TILESET = ("https://assets.cms.plateau.reearth.io/assets/ec/00bf52-fdbf-4c0c-8ed8-3a9e1f5ea146/"
           "13113_shibuya-ku_pref_2025_citygml_1_op_frn_3dtiles_lod3/tileset.json")
BOX = (495.0, -1050.0, 555.0, -1005.0)          # the apron, in the map's metres (x0, y0, x1, y1)
PAINT_BOX = (530.0, -1045.0, 552.0, -1012.0)    # its east part, the taxi and bus lanes laid out in paint
PAINT = {"道路標示": "legends", "規制標示": "arrows"}
PAINT_SHIFT = (-0.4, 0.2)                       # m: PLATEAU's paint onto the orthophoto's (see the docstring)
ROOF_L = 6.1                                    # m: the shelters' roofs in the orthophoto
OUT = os.path.join(ROOT, "cities", "shibuya", "apron_kit.json")


def fetch(url, path):
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=90) as r:
            data = r.read()
        with open(path + ".part", "wb") as f:
            f.write(data)
        os.replace(path + ".part", path)
    return open(path, "rb").read()


def features(city, cache):
    """{gml id: (function, [triangles (3, 3) in x, y, z])} of the finest copy of every feature over BOX."""
    import plateau_3dtiles as pt
    base = TILESET.rsplit("/", 1)[0]
    ts = json.loads(fetch(TILESET, os.path.join(cache, "tileset.json")))
    lon, lat = city.inv.transform([BOX[0], BOX[2]], [BOX[1], BOX[3]])
    uris = pt.tile_uris(ts, (min(lon), min(lat), max(lon), max(lat)))
    out = {}
    for u in sorted(uris):
        bt, ecef, faces, bid = pt.decode_b3dm(fetch(base + "/" + u, os.path.join(cache, u.replace("/", "_"))))
        lo, la, h = pt.ECEF_TO_LL.transform(ecef[:, 0], ecef[:, 1], ecef[:, 2])
        x, y = city.fwd.transform(lo, la)
        P = np.stack([np.asarray(x), np.asarray(y), np.asarray(h)], 1)
        got = {}
        for f in faces:
            k = int(bid[f[0]])
            T = P[list(f)]
            if T[:, 0].max() < BOX[0] or T[:, 0].min() > BOX[2] or T[:, 1].max() < BOX[1] or T[:, 1].min() > BOX[3]:
                continue
            got.setdefault(k, []).append(T)
        for k, tris in got.items():
            at = bt[k] if k < len(bt) else {}
            gid = at.get("gml:id") or f"{u}#{k}"
            if gid not in out or len(tris) > len(out[gid][1]):       # (the tiles hold each feature at several levels)
                out[gid] = (at.get("frn:function"), tris)
    return out


def rnd(co):
    return [[round(float(x), 2), round(float(y), 2)] for x, y in co]


def outline(tris):
    """The triangles' top faces joined into polygons: [[ring, hole...]...], simplified to 2 cm."""
    u = unary_union([Polygon(t[:, :2]).buffer(0.002) for t in tris if Polygon(t[:, :2]).area > 1e-5]).buffer(-0.002).simplify(0.02)
    polys = [g for g in getattr(u, "geoms", [u]) if g.geom_type == "Polygon" and g.area > 0.01]
    return [[rnd(np.asarray(p.exterior.coords)[:-1])] + [rnd(np.asarray(r.coords)[:-1]) for r in p.interiors] for p in polys]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--city", default="shibuya")
    a = ap.parse_args()
    from cityctx import City
    city = City(a.city)
    F = features(city, os.path.join(ROOT, "data", "raw", a.city, "plateau_frn"))
    plat = {"legends": [], "arrows": [], "shelters": [], "paint_shift": list(PAINT_SHIFT), "roof_l": ROOF_L}
    dx, dy = PAINT_SHIFT
    for gid, (fn, tris) in sorted(F.items()):
        A = np.concatenate(tris)
        c = A[:, :2].mean(0)
        if fn in PAINT and PAINT_BOX[0] < c[0] < PAINT_BOX[2] and PAINT_BOX[1] < c[1] < PAINT_BOX[3]:
            plat[PAINT[fn]] += outline([t + np.array([dx, dy, 0.0]) for t in tris])
        elif fn == "停留所" and np.ptp(A[:, 2]) < 0.5:                # (the slab: its posts are features of their own)
            r = np.asarray(MultiPoint(A[:, :2]).minimum_rotated_rectangle.exterior.coords)[:4]
            e = [r[(i + 1) % 4] - r[i] for i in range(4)]
            i = int(np.argmax([np.linalg.norm(v) for v in e[:2]]))
            t = e[i] / np.linalg.norm(e[i])
            if t[0] < 0:
                t = -t
            w = float(np.linalg.norm(e[1 - i]))
            posts = [F[g][1] for g in F if F[g][0] == "停留所" and g != gid]
            foot = min(float(np.concatenate(p)[:, 2].min()) for p in posts if np.linalg.norm(np.concatenate(p)[:, :2].mean(0) - r.mean(0)) < 3)
            plat["shelters"].append({"at": rnd([r.mean(0)])[0], "axis": [round(float(t[0]), 4), round(float(t[1]), 4)],
                                     "l": ROOF_L, "w": round(w, 2), "clear": round(float(A[:, 2].min()) - foot, 2),
                                     "slab": round(float(np.ptp(A[:, 2])), 2), "id": gid})
    kit = json.load(open(OUT)) if os.path.exists(OUT) else {}
    kit["plateau"] = plat
    with open(OUT, "w") as f:
        f.write(json.dumps(kit, ensure_ascii=False, indent=1) + "\n")
    print(f"apron_kit: {len(plat['legends'])} legend glyph parts, {len(plat['arrows'])} arrows, {len(plat['shelters'])} shelters "
          f"(+ traced: {len(kit.get('traced', {}).get('shelters', []))} shelters, {len(kit.get('traced', {}).get('kerbs', []))} kerb lines)")


if __name__ == "__main__":
    main()
