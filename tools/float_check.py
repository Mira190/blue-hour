"""Landmark geometry that hangs in the air: a sign tower whose legs miss the roof, a box off its wall.

Every landmark mesh of a city (web/data/<id>/landmarks.json) is split into its connected pieces. A piece is
held if it reaches the ground, or meets a building's solid (its outline, from its base to its roof), or
touches a piece that is held. What is left is listed with its mesh, its place and how far it hangs over
whatever is under it. Two pieces touch where their surfaces come within TOUCH of each other: their triangles
sampled every SAMPLE m inside the box where both lie, compared by distance. Bounds alone held too much: a tree's
canopy or a lamp's box takes in the air round it, and Hachiko raised 2 m over his plinth "touched" them and was
held (found by the check's counterexample, 10 December 2026; docs/LEARNING.md). Bounds are the first sieve only.

    python tools/float_check.py shibuya              # every landmark mesh
    python tools/float_check.py shibuya 368 -1002 260  # within 260 m of a point
    python tools/float_check.py shibuya --landmarks <file.json>   # another landmarks.json (a counterexample's)
Exits 1 when something floats (pieces under MIN_M across are left out: a bolt, a lamp's glass).
"""
import json
import os
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
sys.path.insert(0, os.path.join(ROOT, "blender"))
MIN_M = 0.5        # a piece smaller than this in every direction is not reported
TOUCH = 0.35       # two pieces whose bounds come this close hold each other
REACH = 0.8        # a piece this near a solid's wall or roof is fixed to it
RAIL_BAR, RAIL_M = 0.15, 1.3   # a bar this thin, no higher than this over the ground, is a handrail's
SAMPLE = 0.2       # m between the points a surface is sampled at, where two pieces' boxes meet
# What the surface test found on 11 December 2026 that the boxes had held, not yet judged by a still: each is named here
# with where it is, and still counted (known), so that anything new floats the check. Take one out when it is fixed or
# shown to be held by something this check does not read (docs/LEARNING.md, "Verify the verifiers").
KNOWN = [
    # (mesh, x, y, radius m, what it is)
    ("scramble_x_sleeper", 437, -860, 10, "a track's sleepers 5 m over the ground, nothing under them but their own rails"),
    ("scramble_fine_x_sleeper", 437, -860, 10, "the same sleepers' fine copy"),
    ("scramble_x_jr_steel", 408, -1035, 14, "the JR deck's steel and its lamps, 0.8 m off anything else, no solid over them"),
    ("scramble_x_light", 406, -1035, 14, "the lamps on that steel"),
    ("scramble_x_wire", 300, -962, 40, "overhead wires whose ends stop 0.55 m short of their masts"),
    ("p5_lit_atlas", 346, -888, 4, "a lit sign 1 m off its building's wall, 3 m over the ground"),
    ("sign_back", 346, -888, 4, "that sign's back"),
]


def pieces(m):
    """A mesh's connected pieces: (lo, hi) bounds of each, joined where triangles share a point (to the centimetre)."""
    P = np.asarray(m["position"], float).reshape(-1, 3)
    I = np.asarray(m.get("index") or np.arange(len(P)), np.int64).reshape(-1, 3)
    _, inv = np.unique(np.round(P, 2), axis=0, return_inverse=True)
    inv = inv.ravel()
    parent = np.arange(inv.max() + 1)

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for a, b, c in inv[I]:
        ra, rb, rc = find(a), find(b), find(c)
        parent[rb] = ra
        parent[find(rc)] = ra
    root = np.array([find(a) for a in inv])
    troot = root[I[:, 0]]
    out = []
    for r in np.unique(root):
        Q = P[root == r]
        out.append((Q.min(0), Q.max(0), P[I[troot == r]]))
    return out


_BARY = {}


def surface(tris, lo, hi):
    """points on the triangles every SAMPLE m or closer, those inside the box lo..hi"""
    if not len(tris):
        return np.zeros((0, 3))
    keep = (tris.max(1) >= lo).all(1) & (tris.min(1) <= hi).all(1)
    tris = tris[keep]
    out = [tris.reshape(-1, 3)]
    for t in tris:
        e = max(np.linalg.norm(t[1] - t[0]), np.linalg.norm(t[2] - t[0]), np.linalg.norm(t[2] - t[1]))
        n = int(min(400, np.ceil(e / SAMPLE)))
        if n < 2:
            continue
        if n not in _BARY:
            u, v = np.meshgrid(np.arange(n + 1), np.arange(n + 1))
            m = u + v <= n
            _BARY[n] = (u[m] / n, v[m] / n)
        u, v = _BARY[n]
        pts = t[0] + np.outer(u, t[1] - t[0]) + np.outer(v, t[2] - t[0])
        out.append(pts[((pts >= lo) & (pts <= hi)).all(1)])
    Q = np.concatenate(out)
    return Q[((Q >= lo) & (Q <= hi)).all(1)]


def touch(a, b):
    """do two pieces' surfaces come within TOUCH of each other (a, b: (lo, hi, tris))"""
    from scipy.spatial import cKDTree
    lo = np.maximum(a[0], b[0]) - TOUCH
    hi = np.minimum(a[1], b[1]) + TOUCH
    if (lo > hi).any():
        return False
    A, B = surface(a[2], lo, hi), surface(b[2], lo, hi)
    if not len(A) or not len(B):
        return False
    d, _ = cKDTree(A).query(B, k=1, distance_upper_bound=TOUCH + SAMPLE)
    return bool(np.isfinite(d).any())


def main():
    import archkit as ak
    import hero_open as HP
    from shapely import STRtree
    from shapely.geometry import Polygon, box
    args = list(sys.argv[1:])
    path = None
    if "--landmarks" in args:
        k = args.index("--landmarks")
        path = args[k + 1]
        del args[k:k + 2]
    city = args[0]
    near = [float(v) for v in args[1:4]] if len(args) >= 4 else None
    L = json.load(open(path or os.path.join(ROOT, "web", "data", city, "landmarks.json")))
    T = HP.Ground(city)
    solids = [s for s in ak.load_solids(city) if len(s["ring"]) >= 3]
    polys = [Polygon(s["ring"]).buffer(REACH) for s in solids]
    tree = STRtree(polys)
    items = []
    for m in L["meshes"]:
        for lo, hi, tris in pieces(m):
            items.append((m["name"], lo, hi, tris))
    n = len(items)
    lo = np.array([i[1] for i in items]); hi = np.array([i[2] for i in items])
    rect = [box(lo[i, 0] - TOUCH, lo[i, 1] - TOUCH, hi[i, 0] + TOUCH, hi[i, 1] + TOUCH) for i in range(n)]
    held = np.zeros(n, bool)
    under = np.full(n, np.nan)       # the gap to what lies under a piece's middle (ground or the highest roof there)
    for i in range(n):
        cx, cy = (lo[i, 0] + hi[i, 0]) / 2, (lo[i, 1] + hi[i, 1]) / 2
        g = min(T(x, y) for x in (lo[i, 0], hi[i, 0], cx) for y in (lo[i, 1], hi[i, 1], cy))
        top = g
        if lo[i, 2] <= g + 0.6:
            held[i] = True
        # a handrail's bar: long, thin and level, at a rail's height over the ground (its posts are under MIN_M, or
        # not modelled: the rail through the underpass north of Shibuya Station stands 1.1 m over the road there)
        size = hi[i] - lo[i]
        if size[2] <= RAIL_BAR and min(size[0], size[1]) <= RAIL_BAR and max(size[0], size[1]) >= 2.0 and lo[i, 2] <= g + RAIL_M:
            held[i] = True
        for k in tree.query(rect[i], predicate="intersects"):
            s = solids[k]
            z0, z1 = s["ground"] + s["base"], s["ground"] + s["top"]
            top = max(top, z1) if z1 <= lo[i, 2] + 0.5 else top
            if lo[i, 2] <= z1 + REACH and hi[i, 2] >= z0 - 0.5:
                held[i] = True
        under[i] = lo[i, 2] - top
    rt = STRtree(rect)
    front = list(np.flatnonzero(held))
    while front:
        i = front.pop()
        for k in rt.query(rect[i], predicate="intersects"):
            if not held[k] and lo[k, 2] <= hi[i, 2] + TOUCH and hi[k, 2] >= lo[i, 2] - TOUCH and touch(items[i][1:], items[k][1:]):
                held[k] = True
                front.append(k)
    bad, known = [], 0
    for i in np.flatnonzero(~held):
        size = hi[i] - lo[i]
        c = (lo[i] + hi[i]) / 2
        if size.max() < MIN_M or (near and np.hypot(c[0] - near[0], c[1] - near[1]) > near[2]):
            continue
        if any(items[i][0] == kn and np.hypot(c[0] - kx, c[1] - ky) <= kr for kn, kx, ky, kr, _ in KNOWN):
            known += 1
            continue
        bad.append((items[i][0], c, size, under[i]))
    bad.sort(key=lambda b: -b[2].max())
    for name, c, size, gap in bad:
        print(f"FLOATS {name}: at ({c[0]:.1f}, {c[1]:.1f}, {c[2]:.1f}), {size[0]:.1f} x {size[1]:.1f} x {size[2]:.1f} m, {gap:.1f} m over what is under it")
    print(f"{city}: {n} pieces in {len(L['meshes'])} landmark meshes, {len(bad)} floating ({known} known, KNOWN)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
