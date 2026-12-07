"""The city's hidden places, as data for web/game/secrets.js (docs/SECRETS.md).

Two real places a walker of the Scramble finds on foot, each built only as the walk nears it:

  nonbei   Nonbei Yokocho (のんべい横丁, Shibuya 1-25), the two lanes of small bars beside the Yamanote line: its
           lanes are the gaps the map already has between the rows of two-storey bars (OpenStreetMap's ways
           138670865 to 138670898, and the lanes themselves, 1115659357 and 1115659359). Each face of a row that
           looks onto a lane is cut into the bars' fronts (BAY_M). The west row's fronts face the walkway along the
           railway's viaduct, which the map already draws and the crowd walks.
  river    The Shibuya River where it comes out of its culvert (渋谷川, under Inari-bashi plaza, 稲荷橋広場): the
           head of the open channel as pipeline/inland_water.py draws it (scene.json "inland"), the culvert's mouth
           in its upstream end wall and the wall of falling water on the Stream's side (壁泉); the channel's own
           coping and rail are inland.js's.

Every height is read from the ground the game draws (pipeline/levels.py Levels), the channel's from scene.json.

    python pipeline/hidden.py --city shibuya      -> web/assets/secrets/secrets.json
"""
import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import levels  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "web", "assets", "secrets", "secrets.json")

# ---------------------------------------------------------------- Nonbei Yokocho
# the rows of bars, by OpenStreetMap id (buildings.json's own ring for each, as the city draws it)
ROWS = ["w138670891", "w138670870", "w138670888", "w138670882", "w138670898", "w138670868"]
# each lane's line, south (its mouth on the footway by the tracks) to north, from OSM 1115659359 and 1115659357 and
# carried a little past each row's end: the lane is what lies between the faces either side of it
LANES = {
    "west": [[448.6, -966.5], [450.6, -924.0]],
    "east": [[456.0, -966.0], [456.4, -954.0], [457.0, -946.3], [458.0, -931.0], [458.3, -924.0]],
}
FLOOR_M = 1.8    # the lane's slab, laid in bays this long (its joints)
# the width of a lane: the east one clear between its fronts (photographs: two people pass side on); the west one the
# strip of the walkway along the viaduct in front of its row
LANE_W = {"west": 3.2, "east": 1.9}
TAKEN_HALF = 1.2  # half the frontage another part's front takes (the bar's is 2.3 m: docs/BAR.md)
BAY_M = 2.7      # a bar's front: Nonbei's are two to three metres (gltjp.com 10870: "about forty bars")
# the bars' names, this game's own (none is a real bar's): what is written on a lantern or a lit sign
NAMES = ["とり安", "酒処 灯", "ひさご", "鈴蘭", "なみき", "呑処 ゆき", "千鳥", "おかめ", "かすみ", "小町", "やまびこ",
         "藤", "ほたる", "あさひ", "里", "銀河", "つばめ", "花子", "夕凪", "もみじ", "三日月", "紺", "まる", "ひばり"]


def ring_of(B, osm):
    meta = {r[6]: i for i, r in enumerate(B["b"])}
    i = meta[osm]
    for s in B["s"]:
        if s[0] == i:
            r = [v / 10 for v in s[4]]
            return i, [(r[k], r[k + 1]) for k in range(0, len(r), 2)], s[1] / 10, s[3] / 10
    raise SystemExit(f"no solid for {osm}")


def seg_dist(p, a, b):
    ax, ay = a
    dx, dy = b[0] - ax, b[1] - ay
    t = max(0.0, min(1.0, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy)


def line_dist(p, line):
    return min(seg_dist(p, line[k], line[k + 1]) for k in range(len(line) - 1))


def nonbei(G, B, game):
    faces, rng = [], 0
    for osm in ROWS:
        bid, ring, base, top = ring_of(B, osm)
        n = len(ring)
        # the ring's winding: outward normals point away from its centre
        cx, cy = sum(p[0] for p in ring) / n, sum(p[1] for p in ring) / n
        for k in range(n):
            a, b = ring[k], ring[(k + 1) % n]
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            if L < 1.2:
                continue
            nx, ny = (b[1] - a[1]) / L, -(b[0] - a[0]) / L
            mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            if (mx - cx) * nx + (my - cy) * ny < 0:
                nx, ny = -nx, -ny
            if abs(ny) > 0.5:  # (a row's end across its lane's mouth is not a front onto it)
                continue
            for lane, line in LANES.items():
                probe = (mx + nx * 1.0, my + ny * 1.0)
                if line_dist(probe, line) < 1.4 and line_dist((mx, my), line) < 2.6:
                    faces.append({"lane": lane, "osm": osm, "bid": bid, "a": [round(a[0], 2), round(a[1], 2)],
                                  "b": [round(b[0], 2), round(b[1], 2)], "n": [round(nx, 4), round(ny, 4)],
                                  "base": round(base, 2), "top": round(base + top, 2)})
    # what another part builds on a face: a pastime's own front (web/assets/pastimes/places.json: the bar of docs/BAR.md
    # on the middle block's west face), its frontage left to it, the face cut into bars either side of it
    places = json.load(open(os.path.join(ROOT, "web", "assets", "pastimes", "places.json"), encoding="utf8"))
    taken = []
    for pid, P in places.items():
        F = P.get("front") if isinstance(P, dict) else None
        if not F or P.get("door_m") is None:
            continue
        (fa, fb), dm = (F["a"], F["b"]), P["door_m"]
        FL = math.hypot(fb[0] - fa[0], fb[1] - fa[1])
        door = (fa[0] + (fb[0] - fa[0]) * dm / FL, fa[1] + (fb[1] - fa[1]) * dm / FL)
        taken.append((pid, door, TAKEN_HALF))
    # each face cut into bars' fronts, south to north along its lane, each with its own name and how it is kept
    bars = []
    for f in sorted(faces, key=lambda f: (f["lane"], min(f["a"][1], f["b"][1]))):
        a, b = f["a"], f["b"]
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        tx, ty = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        spans, cut = [(0.0, L)], []
        for pid, door, half in taken:
            s = (door[0] - a[0]) * tx + (door[1] - a[1]) * ty
            off = abs((door[0] - a[0]) * ty - (door[1] - a[1]) * tx)
            if off < 0.4 and -half < s < L + half:
                cut.append(pid)
                spans = [q for s0, s1 in spans for q in ((s0, min(s1, s - half)), (max(s0, s + half), s1)) if q[1] - q[0] > 0.6]
        if cut:
            f["taken"] = cut
        f["bays"] = 0
        pieces = []
        for s0, s1 in spans:
            k = max(1, round((s1 - s0) / BAY_M))
            f["bays"] += k
            pieces += [(s0 + (s1 - s0) * j / k, s0 + (s1 - s0) * (j + 1) / k) for j in range(k)]
        for j, (u0, u1) in enumerate(pieces):
            t0, t1 = u0 / L, u1 / L
            pa = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0]
            pb = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]
            g = [round(G.at(*pa), 3), round(G.at(*pb), 3)]
            rng = (rng * 1103515245 + 12345 + j * 7919) % 2147483648
            bars.append({"lane": f["lane"], "lane_dressed": f["lane"] == "west", "a": [round(v, 3) for v in pa], "b": [round(v, 3) for v in pb], "n": f["n"],
                         "ground": g, "top": f["top"], "name": NAMES[len(bars) % len(NAMES)], "seed": rng % 100000})
    # the lanes' floors: each lane's line widened to LANE_W plus a hand, and its height along it; laid in bays of
    # FLOOR_M, each only where no hero level draws its own ground (inside its circle the level paves the lane: the
    # Scramble's reaches the lanes' south end)
    heroes = [(h["at"][0], h["at"][1], h["r"]) for h in game.get("hero", []) if h.get("at") and h.get("r")]
    lanes, floor = [], []
    for name, line in LANES.items():
        lanes.append({"id": name, "line": line, "w": LANE_W[name], "z": [round(G.at(*p), 3) for p in line]})
        for k in range(len(line) - 1):
            a, b = line[k], line[k + 1]
            n = max(1, math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / FLOOR_M))
            for i in range(n):
                p0 = [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]
                p1 = [a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n]
                mid = ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)
                if any(math.hypot(mid[0] - hx, mid[1] - hy) < hr for hx, hy, hr in heroes):
                    continue
                floor.append([round(p0[0], 3), round(p0[1], 3), round(G.at(*p0), 3), round(p1[0], 3), round(p1[1], 3), round(G.at(*p1), 3)])
    # the lanterns: one at each lit bar's door, at the eave's height, on the lane's side (secrets.js reads the bars)
    xs = [p[0] for l in LANES.values() for p in l]
    ysl = [p[1] for l in LANES.values() for p in l]
    at = [round((min(xs) + max(xs)) / 2, 2), round((min(ysl) + max(ysl)) / 2, 2)]
    return {"at": at, "load_m": 75, "faces": faces, "bars": bars, "lanes": lanes, "floor": floor,
            "mouths": [[448.6, -966.5], [456.0, -966.0]], "z": round(G.at(*at), 3)}


# ---------------------------------------------------------------- the Shibuya River's mouth
RIVER = "渋谷川"
MOUTH_W = 5.6    # the box culvert's opening (an estimate from photographs of the channel's head; no drawing published)
MOUTH_H = 3.0
CASCADE = [3.0, 34.0]  # the wall of falling water along the Stream's wall, metres down the channel from its head


def river(G, scene):
    body = next(b for b in scene["inland"]["bodies"] if b["name"] == RIVER)
    r = body["rings"][0]
    P = [(r[k], r[k + 1]) for k in range(0, len(r), 2)]
    bz, wz = body["bz"][0], body["wz"][0]
    # the channel's head: the ring's point furthest upstream (the culvert's end) and the end wall through it. The
    # channel runs from its head to its far end; its axis is from the head's middle to the far end's middle
    def far(p, q):
        return math.hypot(p[0] - q[0], p[1] - q[1])
    # the channel's axis: the ring's principal direction, pointed downstream (south-east here: away from the station,
    # where the river comes out from under the city)
    import numpy as np
    A = np.asarray(P, np.float64)
    c = A.mean(0)
    w_, V_ = np.linalg.eigh(np.cov((A - c).T))
    ux, uy = (float(v) for v in V_[:, int(np.argmax(w_))])
    if ux * 0.7071 - uy * 0.7071 < 0:
        ux, uy = -ux, -uy
    vx, vy = -uy, ux                                 # across
    head0 = (float(c[0]), float(c[1]))
    proj = [((p[0] - head0[0]) * ux + (p[1] - head0[1]) * uy, (p[0] - head0[0]) * vx + (p[1] - head0[1]) * vy, i) for i, p in enumerate(P)]
    s_head = min(s for s, _, _ in proj)
    across = [t for s, t, _ in proj if s - s_head < 0.6]
    t0, t1 = min(across), max(across)
    mid_t = (t0 + t1) / 2
    hx, hy = head0[0] + ux * s_head + vx * mid_t, head0[1] + uy * s_head + vy * mid_t
    width = t1 - t0
    i_head = min(proj, key=lambda q: q[0])[2]
    bank, water = bz[i_head], wz[i_head]
    # which wall is the Stream's: the side whose bank is nearer Shibuya Stream (OSM 521438304, its middle south-west)
    stream = (600.0, -1250.0)
    side = 1 if (stream[0] - hx) * vx + (stream[1] - hy) * vy > 0 else -1
    W2 = width / 2
    def pt(s, t):
        return [round(hx + ux * s + vx * t, 3), round(hy + uy * s + vy * t, 3)]
    return {"at": pt(12.0, 0.0), "load_m": 80, "head": [round(hx, 3), round(hy, 3)], "u": [round(ux, 5), round(uy, 5)],
            "v": [round(vx, 5), round(vy, 5)], "w": round(width, 3), "bank": bank, "water": water,
            "bed": round(water - body.get("water_m", 0.2), 3), "side": side,
            "mouth": {"w": MOUTH_W, "h": MOUTH_H, "deep": 14.0}, "cascade": CASCADE,
            "ground": [round(G.at(*pt(s, side * (W2 + 2.0))), 3) for s in (0, 10, 20, 30, 40)],
            "stand": pt(16.0, side * (W2 + 1.0))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--city", default="shibuya")
    a = ap.parse_args()
    G = levels.Levels(a.city)
    d = os.path.join(ROOT, "web", "data", a.city)
    B = json.load(open(os.path.join(d, "buildings.json"), encoding="utf8"))
    scene = json.load(open(os.path.join(d, "scene.json"), encoding="utf8"))
    out = {"note": "The city's hidden places (pipeline/hidden.py; web/game/secrets.js; docs/SECRETS.md). Local metres, heights "
                   "from the ground the game draws (pipeline/levels.py).",
           "places": {"nonbei": nonbei(G, B, json.load(open(os.path.join(d, "game.json"), encoding="utf8"))), "river": river(G, scene)}}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    n = out["places"]["nonbei"]
    print(f"nonbei: {len(n['faces'])} faces, {len(n['bars'])} bars; river: head {out['places']['river']['head']}, "
          f"w {out['places']['river']['w']:.1f} m, bank {out['places']['river']['bank']}, water {out['places']['river']['water']}")


if __name__ == "__main__":
    main()
