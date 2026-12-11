"""The street lights against what stands over the street: no lamp's head inside a deck or a raised building, and
night.json what pipeline/night_lights.py builds from the map now.

    python tools/night_check.py [map]

A lamp 10 to 12 m up stood on Route 246 under the Shuto's deck and the JR box, its head inside them and only its pool
on the road under them (December 2026). web/night.js hangs a lamp on the ground under the cover over it (night.json
`covers`), its head HANG under the soffit, or sets none where that leaves it under HANG_MIN over its foot; and a road
deck's lamps put no pool on the light map. This reads those numbers and the lamps' heights by class from night.js,
walks every road of night.json on the ground at its lamps' setback on both sides every 2 m, and fails where the rule
as night.js has it would leave a head in a cover, or where night.js no longer applies it. (night.json itself is kept in
step with the map by pipeline/pack.py, whose --check fails on a stale one: its roads had been older than game.json's from
4 December, when the Ginza line's levels changed them, to 10 December.)
"""
import json
import os
import re
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import night_lights  # noqa: E402

SETBACK = {"motorway": 7.0, "trunk": 6.0, "primary": 6.0, "secondary": 5.0, "tertiary": 4.5, "residential": 4.3, "unclassified": 4.3,
           "living_street": 4.3}   # (streets.js setback: half the class's width, or a parked car's outer side)


def main(argv):
    city = argv[0] if argv else "shibuya"
    d = os.path.join(ROOT, "web", "data", city)
    fails = []
    game = json.load(open(os.path.join(d, "game.json"), encoding="utf8"))
    now = json.load(open(os.path.join(d, "night.json"), encoding="utf8"))   # (kept in step with the map by pipeline/pack.py, and its --check)
    js = open(os.path.join(ROOT, "web", "night.js"), encoding="utf8").read()
    m = re.search(r"const HANG = ([\d.]+), HANG_MIN = ([\d.]+)", js)
    hang = ("soffit != null && soffit < z + HANG" in js and "h = soffit - HANG - foot; z = foot + h;" in js
            and "if (soffit - HANG - foot < HANG_MIN) return;" in js)
    if not m or "coverAt(x, y)" not in js or "i < nRoad && L.deck[i]" not in js or not hang:
        fails.append("web/night.js no longer hangs a lamp under its cover (HANG, coverAt) or keeps a road deck's lamps off the light map")
        hang, hmin = 0.6, 3.5
    else:
        hang, hmin = float(m.group(1)), float(m.group(2))
    road = {c: float(h) for c, h in re.findall(r"(\w+): \[\d+, \d+, ([\d.]+), (?:true|false)", js)}
    cv = now.get("covers")
    if not cv:
        fails.append("night.json has no covers")
    else:
        # (the covers as night.json has them, decoded as web/night.js does: no rasterio on the runners)
        import base64
        dec = lambda b64: np.frombuffer(base64.b64decode(b64), "<i2")
        meta = {k: cv[k] for k in ("x0", "y1", "cell", "nx", "ny")}
        under = np.full((meta["ny"], meta["nx"]), np.nan)
        R, Z = dec(cv["runs"]), dec(cv["z"]) / 10
        k = 0
        for i in range(0, len(R), 3):
            under[R[i], R[i + 1]:R[i + 1] + R[i + 2]] = Z[k:k + R[i + 2]]
            k += R[i + 2]
        frame = json.load(open(os.path.join(d, "scene.json"), encoding="utf8"))["frame"]
        ground = night_lights.terrain_of(game, frame)
        def cover(x, y):
            c = np.floor((x - meta["x0"]) / meta["cell"]).astype(int); r = np.floor((meta["y1"] - y) / meta["cell"]).astype(int)
            ok = (c >= 0) & (r >= 0) & (c < meta["nx"]) & (r < meta["ny"])
            out = np.full(len(x), np.nan); out[ok] = under[r[ok], c[ok]]
            return out
        under_n = hung = dropped = inside = 0
        for r in game["paths"]["road"]:
            if r["c"] not in road:
                continue
            p = np.array(r["p"], float).reshape(-1, 3) / 10
            for a, b in zip(p[:-1], p[1:]):
                L = np.hypot(*(b[:2] - a[:2]))
                if L < 0.5:
                    continue
                t = np.arange(0, L, 2.0) / L
                q = a[None] + (b - a)[None] * t[:, None]
                g = ground(q[:, 0], q[:, 1])
                on = q[:, 2] - g <= 3
                if not on.any():
                    continue
                u = (b[:2] - a[:2]) / L
                for s in (1, -1):
                    off = SETBACK.get(r["c"], 4.3) + 0.2
                    x, y = q[on, 0] - u[1] * s * off, q[on, 1] + u[0] * s * off
                    foot = ground(x, y)
                    head = foot + road[r["c"]]
                    c = cover(x, y)
                    hit = ~np.isnan(c) & (c < head + hang)
                    under_n += int((~np.isnan(c)).sum())
                    hh = c[hit] - hang
                    dropped += int((hh - foot[hit] < hmin).sum())
                    hung += int((hh - foot[hit] >= hmin).sum())
                    # what the rule leaves: a hung head under its soffit, every other head clear of it
                    after = head.copy()
                    after[hit] = hh
                    kept = ~hit | (after - foot >= hmin)
                    inside += int((kept & ~np.isnan(c) & (after > c)).sum())
        if inside:
            fails.append(f"{inside} lamp places with the head inside the cover over them after the rule")
        print(f"ok   night: {under_n} lamp places under a cover; {hung} hung under its soffit, {dropped} left out (under {hmin} m), "
              f"none with its head in a deck or a raised building")
    for f in fails:
        print(f"FAIL {f}")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
