"""The city at night, as it looks from the air: what web/night.js lights.

    python pipeline/night_lights.py --city sydney    # after game_data.py (it also runs at its end)
    python pipeline/night_lights.py --all

Reads web/data/<city>/game.json and writes web/data/<city>/night.json:
  roads   the mapped road network the street lights and the traffic follow: three numbers
          per road, its class (an index into `classes`), its speed in dm/s and how many of
          the points in `pts` are its own, base64 int16 little-endian. Each polyline is
          simplified to within 1 m across and 0.5 m in height (Ramer-Douglas-Peucker),
          which keeps a straight street to its ends and a curve to its bends. Bridge
          parts carry their deck's height and tunnels are already gone (game_data.py)
  pts     the roads' points, base64 int16 little-endian: x and y in quarter metres, z in
          decimetres
  lamps   the street lamps OpenStreetMap maps (game.json props), in the same units
  foot, foot_pts, foot_classes
          the lit ways for people on foot (pedestrian streets and squares, footways, steps),
          in the same format as roads and pts: the lamps along squares, park walks and station
          plazas, which web/night.js places clear of the street lights already there
  style   the city's lights: the colours of its street lamps and their shares, the
          colours on its motorways, the side its traffic keeps to, the height from which
          its towers carry aircraft warning lights and whether they flash, the light on the
          towers' crowns (`crown`: from_m, share, colours), and the glow its lights put in the
          haze and the sky low down; and `clear`, discs [x, y, radius m] that no generated
          street lamp stands in (a scramble crossing wider than its streets). From city.json
          "night", over defaults by country
  covers  what stands over the ground (`covers()`): in each cell of COVER_M over the frame, the underside of the
          lowest deck or raised building over it (an elevated road's or footway's deck, a station's box over a
          street), in decimetres above sea level, as runs along each row (`runs`: row, first column, count, int16) and
          their cells' values (`z`, int16). web/night.js hangs a street lamp under it, and leaves a lamp on a deck out
          of the ground's light map, which is a plan and would lay its pool on the street under the deck
"""
import argparse
import base64
import json
import os
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FOOT_CLASSES = ["pedestrian", "footway", "steps"]  # lit; tracks (path) and cycleways are left dark
CLASSES = ["motorway", "trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "living_street"]
XY, Z = 0.25, 0.1  # metres per unit
VERSION = 1         # (of what build() makes from its inputs: night.json's "sha256" is over it and them)
COVER_M = 4.0       # the covers' cell (m)
DECK_RISE = 3.0     # a line this far over the ground is on a deck (web/game/decks.js RISE 2.5, night.js onGround 3)
DECK_THICK = 0.9    # a deck's slab under its surface (decks.js THICK)
CLEAR_M = 2.0       # an underside less than this over the ground is no cover a lamp could stand under
ROADW = {"motorway": 14, "trunk": 12, "primary": 12, "secondary": 10, "tertiary": 9, "residential": 7, "unclassified": 6,
         "living_street": 5}  # (decks.js ROADW: a deck's width by class, where the survey gives none)
FOOTW = {"pedestrian": 8, "footway": 3, "path": 2.5, "steps": 3, "cycleway": 2.5, "living_street": 5}

# Street lighting by country, as it reads in night photographs from the air. Colours are sRGB
# for the lamp's light; shares need not sum to one. Sodium is the orange of high-pressure
# sodium (about 2100 K), the rest LED and metal halide at roughly 3000, 4000 and 5000 K.
SODIUM, K3000, K4000, K5000 = "#ff9b42", "#ffc58c", "#ffdcb4", "#fff0e2"
STYLE = {
    "Japan": {"street": [[K4000, 0.45], [K5000, 0.35], [K3000, 0.12], [SODIUM, 0.08]],
              "highway": [[SODIUM, 0.55], [K5000, 0.45]], "aviation": {"from_m": 60, "flash": True},
              "skyglow": "#2a2b33"},
    "China": {"street": [[SODIUM, 0.55], [K3000, 0.2], [K5000, 0.25]],
              "highway": [[SODIUM, 0.8], [K5000, 0.2]], "aviation": {"from_m": 90, "flash": False},
              # Hong Kong's towers are lit in colour along the harbour (A Symphony of Lights)
              "crown": {"colours": [["#ffe2bf", 0.4], ["#fff1e2", 0.25], ["#7fd8ff", 0.15], ["#c79bff", 0.1], ["#ffc890", 0.1]]},
              "skyglow": "#33261c"},
    "France": {"street": [[SODIUM, 0.45], [K3000, 0.45], [K4000, 0.1]],
               "highway": [[SODIUM, 0.7], [K3000, 0.3]], "aviation": {"from_m": 100, "flash": False},
               "skyglow": "#33251a"},
    "Netherlands": {"street": [[K3000, 0.55], [K4000, 0.3], [SODIUM, 0.15]],
                    "highway": [[SODIUM, 0.4], [K4000, 0.6]], "aviation": {"from_m": 100, "flash": False},
                    "skyglow": "#2c241d"},
    "Australia": {"street": [[K3000, 0.45], [K4000, 0.4], [SODIUM, 0.15]],
                  "highway": [[K4000, 0.6], [SODIUM, 0.4]], "aviation": {"from_m": 110, "flash": False},
                  "skyglow": "#2b2522"},
}
DEFAULT = {"street": [[K3000, 0.5], [K4000, 0.35], [SODIUM, 0.15]], "highway": [[SODIUM, 0.5], [K4000, 0.5]],
           "aviation": {"from_m": 100, "flash": False}, "skyglow": "#2b241f"}
LEFT = {"Australia", "Japan", "United Kingdom", "Ireland", "New Zealand", "Singapore", "Malaysia", "Indonesia",
        "Thailand", "India", "South Africa", "China"}  # China: Hong Kong and Macau keep left


def rdp(p, tol_xy=1.0, tol_z=0.5):
    """Ramer-Douglas-Peucker on an (n, 3) polyline in metres; returns the indices kept."""
    n = len(p)
    if n < 3:
        return list(range(n))
    keep = np.zeros(n, bool)
    keep[0] = keep[-1] = True
    stack = [(0, n - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        seg = p[b, :2] - p[a, :2]
        L = np.hypot(*seg)
        q = p[a + 1:b]
        if L < 1e-6:
            dxy = np.hypot(*(q[:, :2] - p[a, :2]).T)
        else:
            d = q[:, :2] - p[a, :2]
            dxy = np.abs(seg[0] * d[:, 1] - seg[1] * d[:, 0]) / L
        t = np.clip(((q[:, :2] - p[a, :2]) @ seg) / max(L * L, 1e-9), 0, 1)
        dz = np.abs(q[:, 2] - (p[a, 2] + t * (p[b, 2] - p[a, 2])))
        err = np.maximum(dxy / tol_xy, dz / tol_z)
        i = int(np.argmax(err))
        if err[i] > 1:
            k = a + 1 + i
            keep[k] = True
            stack += [(a, k), (k, b)]
    return list(np.nonzero(keep)[0])


def terrain_of(game, frame):
    """The game's terrain as a function of local x, y arrays (bilinear on its grid, row 0 at the north)."""
    from scipy.ndimage import map_coordinates
    t = game["terrain"]
    z = np.frombuffer(base64.b64decode(t["data"]), "<i2").astype(np.float32).reshape(t["ny"], t["nx"]) * t["scale"]
    x0, y1 = t.get("x0", frame["x"][0]), t.get("y1", frame["y"][1])
    return lambda x, y: map_coordinates(z, [(y1 - np.asarray(y, float)) / t["cell"] - 0.5, (np.asarray(x, float) - x0) / t["cell"] - 0.5],
                                        order=1, mode="nearest")


def covers(cid, game, cell=COVER_M, want_top=False):
    """The underside over the ground in each COVER_M cell of the scene's frame (m above sea level; NaN where nothing
    covers it): the decks of the roads and footways that run more than DECK_RISE over the ground (each segment's strip
    at its deck's width, its underside DECK_THICK under its line), and the buildings that stand off the ground (a
    solid whose base is over it: a station's box over a street, a walkway, a canopy). Also what the sky-visibility bake
    (pipeline/skyvis.py) takes as overhangs."""
    from rasterio import features
    from rasterio.transform import Affine
    from shapely.geometry import LineString, Polygon
    d = os.path.join(ROOT, "web", "data", cid)
    frame = json.load(open(os.path.join(d, "scene.json"), encoding="utf8"))["frame"]
    x0, x1, y0, y1 = frame["x"][0], frame["x"][1], frame["y"][0], frame["y"][1]
    w, h = int(np.ceil((x1 - x0) / cell)), int(np.ceil((y1 - y0) / cell))
    tr = Affine(cell, 0, x0, 0, -cell, y1)
    top = np.full((h, w), -np.inf, np.float32)
    ground = terrain_of(game, frame)
    shapes = []
    for kind, widths in (("road", ROADW), ("foot", FOOTW)):
        for r in game["paths"].get(kind, []):
            p = np.array(r["p"], float).reshape(-1, 3) / 10
            if len(p) < 2:
                continue
            over = p[:, 2] - ground(p[:, 0], p[:, 1])
            if over.max() < DECK_RISE:
                continue
            hw = ((r["cw"] + 1) if r.get("cw") else widths.get(r["c"], 6)) / 2
            for a, b, oa, ob in zip(p[:-1], p[1:], over[:-1], over[1:]):
                if min(oa, ob) < DECK_RISE or np.hypot(*(b[:2] - a[:2])) < 0.05:
                    continue
                shapes.append((LineString([a[:2], b[:2]]).buffer(hw, cap_style=2), min(a[2], b[2]) - DECK_THICK, max(a[2], b[2]) + 0.9))
    B = json.load(open(os.path.join(d, "buildings.json"), encoding="utf8"))
    for s in B["s"]:
        if s[2] <= CLEAR_M * 10 or s[3] <= s[2] or len(s[4]) < 6:
            continue
        ring = np.asarray(s[4], float).reshape(-1, 2) / 10
        poly = Polygon(ring, [np.asarray(q, float).reshape(-1, 2) / 10 for q in s[5:] if len(q) >= 6])
        if not poly.is_valid:
            poly = poly.buffer(0)
        if not poly.is_empty:
            shapes.append((poly, (s[1] + s[2]) / 10, (s[1] + s[3]) / 10))
    under = np.full((h, w), np.inf, np.float32)
    shapes.sort(key=lambda q: -q[1])     # the highest first: a cell two covers share ends with the lower underside
    if shapes:
        under = features.rasterize(((p, z) for p, z, _ in shapes), out_shape=(h, w), transform=tr, fill=np.inf, dtype="float32",
                                   all_touched=True)
        if want_top:
            shapes.sort(key=lambda q: q[2])  # and the highest top over it
            top = features.rasterize(((p, z) for p, _, z in shapes), out_shape=(h, w), transform=tr, fill=-np.inf, dtype="float32",
                                     all_touched=True)
    cx = x0 + (np.arange(w) + 0.5) * cell
    cy = y1 - (np.arange(h) + 0.5) * cell
    g = ground(*np.meshgrid(cx, cy))
    off = ~(np.isfinite(under) & (under - g >= CLEAR_M))
    under[off] = np.nan
    top[off] = np.nan
    meta = {"x0": x0, "y1": y1, "cell": cell, "nx": w, "ny": h}
    return (meta, under, top) if want_top else (meta, under)


def pack_covers(meta, under):
    runs, zs = [], []
    for j in range(under.shape[0]):
        row = ~np.isnan(under[j])
        if not row.any():
            continue
        e = np.flatnonzero(np.diff(np.concatenate([[0], row.astype(np.int8), [0]])))
        for a, b in zip(e[::2], e[1::2]):
            runs += [j, int(a), int(b - a)]
            zs += [int(round(v * 10)) for v in under[j, a:b]]
    return dict(meta, runs=pack(runs), z=pack(zs), n=len(zs))


def pack(a):
    return base64.b64encode(np.asarray(a, "<i2").tobytes()).decode()


def build(cid, game):
    cfg = json.load(open(os.path.join(ROOT, "cities", cid, "city.json"), encoding="utf8"))
    country = cfg.get("country", "")
    style = json.loads(json.dumps(STYLE.get(country, DEFAULT)))
    style["keep"] = (game.get("keep") or ((game.get("rail") or {}).get("tram") or {}).get("keep")
                     or ("left" if country in LEFT else "right"))
    style |= cfg.get("night", {})
    roads, pts = [], []
    n0 = 0
    for r in game["paths"]["road"]:
        if r["c"] not in CLASSES or len(r["p"]) < 6:
            continue
        p = np.array(r["p"], float).reshape(-1, 3) / 10
        n0 += len(p)
        k = rdp(p)
        q = p[k]
        roads += [CLASSES.index(r["c"]), round(r.get("v", 9) * 10), len(q)]
        pts += [v for x, y, z in q for v in (round(x / XY), round(y / XY), round(z / Z))]
    foot, foot_pts = [], []
    for r in game["paths"].get("foot", []):
        if r["c"] not in FOOT_CLASSES or len(r["p"]) < 6:
            continue
        p = np.array(r["p"], float).reshape(-1, 3) / 10
        q = p[rdp(p)]
        foot += [FOOT_CLASSES.index(r["c"]), 0, len(q)]
        foot_pts += [v for x, y, z in q for v in (round(x / XY), round(y / XY), round(z / Z))]
    lamps = game.get("props", {}).get("street_lamp", [])
    lamps = [round(v * 0.1 / (Z if i % 3 == 2 else XY)) for i, v in enumerate(lamps)]
    out = {"note": "Street lights, traffic and tower lights for web/night.js, from game.json (pipeline/night_lights.py)",
           "classes": CLASSES, "units": [XY, Z], "roads": pack(roads), "pts": pack(pts), "lamps": pack(lamps),
           "foot_classes": FOOT_CLASSES, "foot": pack(foot), "foot_pts": pack(foot_pts), "style": style}
    if os.path.exists(os.path.join(ROOT, "web", "data", cid, "buildings.json")):
        out["covers"] = pack_covers(*covers(cid, game))
    out["sha256"] = inputs_sha(cid, game)
    print(f"{cid}: {len(roads) // 3} roads, {n0} points simplified to {len(pts) // 3}, {len(lamps) // 3} mapped lamps,"
          f" {len(foot) // 3} lit footways ({len(foot_pts) // 3} points),"
          f" keeps {style['keep']}, {out.get('covers', {}).get('n', 0)} covered cells of {COVER_M:.0f} m")
    return out


def inputs_sha(cid, game):
    """What night.json is made from: the game's roads, ways on foot, lamps, keep side and terrain, the buildings' solids
    (the covers), the city's night block, and VERSION. A hash, so that the checks need no rasterio (as skyvis.py)."""
    import hashlib
    d = os.path.join(ROOT, "web", "data", cid)
    h = hashlib.sha256(f"oe-night-{VERSION}".encode())
    h.update(json.dumps([game["paths"], game.get("props", {}).get("street_lamp"), game.get("keep"), (game.get("rail") or {}).get("tram"),
                         game["terrain"]], sort_keys=True, separators=(",", ":")).encode())
    bp = os.path.join(d, "buildings.json")
    if os.path.exists(bp):
        h.update(json.dumps(json.load(open(bp, encoding="utf8"))["s"], separators=(",", ":")).encode())
    cfg = json.load(open(os.path.join(ROOT, "cities", cid, "city.json"), encoding="utf8"))
    h.update(json.dumps([cfg.get("country"), cfg.get("night")], sort_keys=True).encode())
    return h.hexdigest()


def stale(cid):
    """None if web/data/<cid>/night.json was made from the map as it is now (its inputs' hash), else why not."""
    d = os.path.join(ROOT, "web", "data", cid)
    try:
        have = json.load(open(os.path.join(d, "night.json"), encoding="utf8"))
    except (OSError, ValueError):
        return "missing"
    return None if have.get("sha256") == inputs_sha(cid, json.load(open(os.path.join(d, "game.json"), encoding="utf8"))) else "stale"


def write(out_dir, game):
    cid = os.path.basename(os.path.normpath(out_dir))
    path = os.path.join(out_dir, "night.json")
    json.dump(build(cid, game), open(path, "w"), separators=(",", ":"))
    print(f"{path}: {os.path.getsize(path) / 1e3:.0f} kB")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--city")
    ap.add_argument("--all", action="store_true", help="every city with a game.json")
    a = ap.parse_args()
    data = os.path.join(ROOT, "web", "data")
    ids = sorted(c for c in os.listdir(data) if os.path.exists(os.path.join(data, c, "game.json"))) if a.all else [a.city]
    if not ids or ids == [None]:
        sys.exit("give --city <id> or --all")
    for cid in ids:
        d = os.path.join(data, cid)
        write(d, json.load(open(os.path.join(d, "game.json"))))


if __name__ == "__main__":
    main()
