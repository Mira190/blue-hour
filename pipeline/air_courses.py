"""The walk's air challenges over the Scramble (docs/AIR.md): the helicopter's courses through the towers' own aircraft
warning lights, and the parachute's jumps onto a mark the city has painted. Written into cities/<city>/city.json
`game.walk.air` (then pipeline/game_text.py and pipeline/pack.py, as for the bicycles).

A gate is a tower's warning light and the air beside it. The lights are found as web/night.js finds them (each tower's
highest solid, a light on each of its ring's four corners furthest out on the diagonals, one on a slender top, 0.6 m over
the roof); of a course's tower the corner chosen is the one nearest the way from the gate before to the gate after, and the
gate is set out from it, away from the tower, at the light's height. Its lamp (a searchlight on that roof corner) shines
up through the gate's middle. A course is a list of towers by their OpenStreetMap way; nothing here is placed by hand.

Every gate's disc, and the way between each pair (a straight line, flown with a rotor's room and a margin), is held clear
of the map's solids; the script fails, writing nothing, where one is not. Every gate is kept within the hero level's air
(docs/HERO.md: the drawn ground runs 320 m past the level's circle): the far map is simplified and was judged ugly from
the air.

The jumps: from the helicopter (over a height) or from SHIBUYA SKY's roof; each onto a target that is a real mark: the
fire service's H or R on a tower's roof (pipeline/roofkit.py) or the middle of the Scramble's crossing, where its diagonal
stripes meet.

    python pipeline/air_courses.py [--city shibuya] [--check]
"""
import argparse
import json
import math
import os
import re
import sys

from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROTOR = 5.1           # the helicopter's rotor radius, m (vehicles.json)
MARGIN = 9.0          # air seen to be air between the way and a wall, past the rotor
AIR_R = 380.0         # from the hero level's middle: every gate and every target inside
FROM_M = 100.0        # night.json aviation.from_m: the towers that carry warning lights

# (tower ways in the order flown; r the gate's radius: the difficulty; wind: the course's own gusts over the weather's)
COURSES = [
    {"id": "station", "tier": 1, "r": 18.0, "gust": 0.0, "par": 95,
     "towers": ["w617560918", "w204091879", "w521438304", "w1200029947", "w55588118", "w87250190"]},
    {"id": "hill", "tier": 2, "r": 13.0, "gust": 0.5, "par": 110,
     "towers": ["w1031373713", "w204091879", "w617560918", "w55588118", "w87250190", "w1246201081"]},
    {"id": "crowns", "tier": 3, "r": 9.0, "gust": 1.0, "par": 150,
     "towers": ["w1031373713", "w204091879", "w617560918", "w521438304", "w55441040", "w1200029947", "w55588118",
                "w54500467", "w1246201081"]},
]
# the jumps: from the helicopter or SKY's roof, onto a mark: ("mark", way, kind) a roofkit mark on that tower's roof,
# ("cross",) the Scramble's middle
JUMPS = [
    # (from SKY's roof, 230 m: about 150 m of canopy flight after a short opening, at 2.5 to 1 some 350 m of glide; the
    # crossing's middle is 210 m off)
    {"id": "crossing", "tier": 1, "from": "deck", "target": ("cross",), "r": 25.0},
    {"id": "seibu", "tier": 2, "from": "heli", "min_agl": 450, "target": ("mark", None, 0, (339.3, -928.1)), "r": 10.0},
    {"id": "sakura", "tier": 3, "from": "heli", "min_agl": 600, "target": ("mark", "w1200029947", 1, None), "r": 12.0},
]


def ring_xy(s):
    return [(s[4][i] / 10, s[4][i + 1] / 10) for i in range(0, len(s[4]), 2)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--city", default="shibuya")
    ap.add_argument("--check", action="store_true", help="check the courses in city.json against the map; write nothing")
    args = ap.parse_args()
    B = json.load(open(os.path.join(ROOT, "web", "data", args.city, "buildings.json"), encoding="utf8"))
    cpath = os.path.join(ROOT, "cities", args.city, "city.json")
    cfg = json.load(open(cpath, encoding="utf8"))
    G = cfg["game"]
    hero = next(h for h in G["hero"] if h["id"] == "scramble")
    cx, cy = hero["at"]
    S, Bb = B["s"], B["b"]
    polys = [Polygon(ring_xy(s)).buffer(0) for s in S]
    tops = [(s[1] + s[3]) / 10 for s in S]
    lows = [(s[1] + s[2]) / 10 for s in S]
    tree = STRtree(polys)

    def solids_near(geom, z0, z1):
        """the solids that meet geom (a shapely shape on the plan) between heights z0 and z1"""
        return [k for k in tree.query(geom) if polys[k].intersects(geom) and tops[k] > z0 and lows[k] < z1]

    # each tower's highest solid, and its warning lights (web/night.js)
    by_osm = {}
    for i, m in enumerate(Bb):
        by_osm.setdefault(m[6], []).append(i)
    top_of = {}
    for k, s in enumerate(S):
        m = Bb[s[0]]
        if m[2] < FROM_M or m[4] == "parametric":
            continue
        zt = tops[k]
        t = top_of.get(s[0])
        if not t or zt > t["zt"]:
            top_of[s[0]] = {"zt": zt, "ring": ring_xy(s), "solid": k}

    def lights(osm):
        best = None
        for bi in by_osm.get(osm, []):
            if bi in top_of and (best is None or top_of[bi]["zt"] > best["zt"]):
                best = top_of[bi]
        if best is None:
            raise SystemExit(f"air_courses: no warning lights on {osm} (under {FROM_M} m, or not in the map)")
        R = best["ring"]
        q = [max(R, key=lambda p: f(p)) for f in (lambda p: p[0] + p[1], lambda p: p[0] - p[1], lambda p: -p[0] + p[1], lambda p: -p[0] - p[1])]
        span = math.hypot(q[0][0] - q[3][0], q[0][1] - q[3][1])
        corners = [((q[0][0] + q[3][0]) / 2, (q[0][1] + q[3][1]) / 2)] if span < 18 else q
        P = Polygon(R)
        c = P.centroid
        return [(x, y, best["zt"] + 0.6) for x, y in corners], (c.x, c.y), best

    bad = []
    courses = []
    for C in COURSES:
        towers = [lights(o) for o in C["towers"]]
        r = C["r"]
        # each gate's places: a light (a corner) of its tower, set out from the tower through it by a few distances, at the
        # light's height or a little over it (the lamp below, shining up through the disc); of those with room for the
        # disc, the line of places with the shortest course whose every way is clear (a search over the line, Viterbi)
        cands = []
        for i, (L, (tx, ty), best) in enumerate(towers):
            cs = []
            for lx, ly, lz in L:
                ox, oy = lx - tx, ly - ty
                n = math.hypot(ox, oy) or 1.0
                ox, oy = ox / n, oy / n
                for off in (r + 10, r + 18, r + 28):
                    for dz in (2.0, r * 0.6 + 4):
                        gx, gy, gz = lx + ox * off, ly + oy * off, lz + dz
                        if math.hypot(gx - cx, gy - cy) > AIR_R:
                            continue
                        if not solids_near(Point(gx, gy).buffer(r + ROTOR), gz - r - 4, gz + r + 4):
                            cs.append(((gx, gy, gz), (lx, ly, lz)))
            if not cs:
                bad.append(f"{C['id']} gate {i + 1} by {C['towers'][i]}: no room for its disc")
            cands.append(cs)
        clear_memo = {}

        def clear(p, q):
            key = (p, q)
            if key not in clear_memo:
                hit = None
                line = LineString([p[:2], q[:2]]).buffer(ROTOR + MARGIN)
                near = [k for k in tree.query(line) if polys[k].intersects(line) and tops[k] > min(p[2], q[2]) - 4 - MARGIN]
                if near:
                    steps = max(2, int(math.dist(p, q) / 4))
                    for k in range(steps + 1):
                        t = k / steps
                        x, y, z = (p[j] + (q[j] - p[j]) * t for j in range(3))
                        P = Point(x, y).buffer(ROTOR + MARGIN)
                        h = [m for m in near if tops[m] > z - 4 - MARGIN and lows[m] < z + 4 and polys[m].intersects(P)]
                        if h:
                            hit = (x, y, z, h[0])
                            break
                clear_memo[key] = hit
            return clear_memo[key]
        gates = []
        if all(cands):
            cost = [[0.0] * len(cands[0])]
            back = [[None] * len(cands[0])]
            for i in range(1, len(cands)):
                row, brow = [], []
                for q in cands[i]:
                    bestc, bestj = math.inf, None
                    for j, p in enumerate(cands[i - 1]):
                        if cost[-1][j] == math.inf or clear(p[0], q[0]):
                            continue
                        c = cost[-1][j] + math.dist(p[0], q[0])
                        if c < bestc:
                            bestc, bestj = c, j
                    row.append(bestc)
                    brow.append(bestj)
                cost.append(row)
                back.append(brow)
            j = min(range(len(cost[-1])), key=lambda k: cost[-1][k])
            if cost[-1][j] == math.inf:
                # (none clear all the way: say where the nearest line meets a wall)
                for i in range(1, len(cands)):
                    if all(c == math.inf for c in cost[i]):
                        p, q = cands[i - 1][0][0], cands[i][0][0]
                        h = clear(p, q)
                        bad.append(f"{C['id']} way {i}->{i + 1}: no clear way between their lights (one meets {Bb[S[h[3]][0]][0] or h[3]}, top {tops[h[3]]:.0f} m, at {h[0]:.0f}, {h[1]:.0f}, {h[2]:.0f})")
                        break
            else:
                pick = [None] * len(cands)
                for i in range(len(cands) - 1, -1, -1):
                    pick[i] = j
                    j = back[i][j] if i else None
                for i, k in enumerate(pick):
                    (gx, gy, gz), (lx, ly, lz) = cands[i][k]
                    gates.append({"at": [round(gx, 1), round(gy, 1), round(gz, 1)], "r": r, "lamp": [round(lx, 1), round(ly, 1), round(lz, 1)],
                                  "tower": C["towers"][i], "roof": round(towers[i][2]["zt"], 1)})
        if not gates:
            continue
        # each disc faces the way through it: from the gate before to the gate after
        for i, g in enumerate(gates):
            a = gates[i - 1]["at"] if i else g["at"]
            b = gates[i + 1]["at"] if i + 1 < len(gates) else g["at"]
            if i == 0:
                a = [2 * g["at"][k] - b[k] for k in range(3)]
            if i + 1 == len(gates):
                b = [2 * g["at"][k] - a[k] for k in range(3)]
            d = [b[k] - a[k] for k in range(3)]
            n = math.hypot(*d) or 1.0
            g["n"] = [round(v / n, 3) for v in d]
        # the way between each pair of gates, clear
        for i in range(len(gates) - 1):
            p, q = gates[i]["at"], gates[i + 1]["at"]
            steps = max(2, int(math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 4))
            for k in range(steps + 1):
                t = k / steps
                x, y, z = (p[j] + (q[j] - p[j]) * t for j in range(3))
                hit = solids_near(Point(x, y).buffer(ROTOR + MARGIN), z - 4 - MARGIN, z + 4)
                if hit:
                    bad.append(f"{C['id']} way {i + 1}->{i + 2} meets {Bb[S[hit[0]][0]][0] or S[hit[0]][0]} (top {tops[hit[0]]:.0f} m) at {x:.0f}, {y:.0f}, {z:.0f}")
                    break
        for i, g in enumerate(gates):
            d = math.hypot(g["at"][0] - cx, g["at"][1] - cy)
            if d > AIR_R:
                bad.append(f"{C['id']} gate {i + 1} {d:.0f} m from the hero level's middle (over {AIR_R:.0f})")
        for i in range(len(gates) - 1):
            if math.dist(gates[i]["at"], gates[i + 1]["at"]) < 40:
                bad.append(f"{C['id']} gates {i + 1} and {i + 2} under 40 m apart")
        L = sum(math.dist(gates[i]["at"], gates[i + 1]["at"]) for i in range(len(gates) - 1))
        courses.append({"id": C["id"], "tier": C["tier"], "gust": C["gust"], "par": C["par"], "len": round(L), "gates": gates})
        print(f"air_courses: {C['id']}: {len(gates)} gates, {L:.0f} m, from {min(g['at'][2] for g in gates):.0f} to {max(g['at'][2] for g in gates):.0f} m up")

    # the jumps' targets
    marks = [p for p in B["p"] if p[1] == 8]
    jumps = []
    for J in JUMPS:
        t = J["target"]
        if t[0] == "cross":
            at = [cx, cy]  # (the hero level is centred on the crossing's middle, where its diagonal stripes meet)
            kind, size, ang, z = "cross", 0.0, 0.0, None
        else:
            _, osm, kind_i, near = t
            pick = None
            for p in marks:
                if p[6] != kind_i:
                    continue
                bi = S[p[0]][0]
                if osm and Bb[bi][6] != osm:
                    continue
                if near and math.hypot(p[2] / 10 - near[0], p[3] / 10 - near[1]) > 3:
                    continue
                pick = p
                break
            if not pick:
                raise SystemExit(f"air_courses: no rescue mark for jump {J['id']}")
            at = [pick[2] / 10, pick[3] / 10]
            kind, size, ang, z = ("R", "H")[kind_i], pick[4] / 10, pick[7] / 100, tops[pick[0]]
        d = math.hypot(at[0] - cx, at[1] - cy)
        if d > AIR_R:
            bad.append(f"jump {J['id']}: target {d:.0f} m from the hero level's middle")
        j = {"id": J["id"], "tier": J["tier"], "from": J["from"], "r": J["r"],
             "target": {"at": [round(at[0], 2), round(at[1], 2)] + ([round(z, 2)] if z is not None else []), "kind": kind, "size": size, "angle": ang}}
        if "min_agl" in J:
            j["min_agl"] = J["min_agl"]
        jumps.append(j)
        print(f"air_courses: jump {J['id']}: onto the {kind} at {at[0]:.0f}, {at[1]:.0f}{f', {z:.0f} m up' if z is not None else ''}")

    if bad:
        print("air_courses: FAIL\n  " + "\n  ".join(bad))
        sys.exit(1)
    air = {"note": "pipeline/air_courses.py: the helicopter's courses through the towers' warning lights and the parachute's jumps onto the city's own marks (docs/AIR.md). Written by the script; do not edit by hand.",
           "centre": [cx, cy], "radius": AIR_R, "courses": courses, "jumps": jumps}
    if args.check:
        have = G.get("walk", {}).get("air")
        if have != json.loads(json.dumps(air)):
            print("air_courses: FAIL city.json game.walk.air is not what the map gives now: python pipeline/air_courses.py")
            sys.exit(1)
        print("air_courses: ok")
        return
    # into the hand-kept city.json as text: the walk's "air", replaced in place or put just before its "koban"
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from jsonfmt import dumps
    text = open(cpath, encoding="utf8").read()
    m = re.search(r'^(\s*)"air": \{', text, re.M)
    if m:
        depth, k = 0, m.end() - 1
        while True:
            depth += {"{": 1, "}": -1}.get(text[k], 0)
            k += 1
            if depth == 0:
                break
        text = text[:m.start()] + m.group(1) + '"air": ' + dumps(air, len(m.group(1))) + text[k:]
    else:
        m = re.search(r'^(\s*)"koban": \{"at"', text, re.M)
        text = text[:m.start()] + m.group(1) + '"air": ' + dumps(air, len(m.group(1))) + ",\n" + text[m.start():]
    assert json.loads(text)["game"]["walk"]["air"] == json.loads(json.dumps(air))
    open(cpath, "w", encoding="utf8").write(text)


if __name__ == "__main__":
    main()
