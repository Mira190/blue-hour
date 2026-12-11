"""The ways only a bus may drive: a bus terminal's lanes, in the road graph (docs/ROADS.md).

game_data.py makes the road pieces from Overture's segments of the classes a car drives (ROAD), and a service road
is none of them. A bus terminal is mapped as service ways (OpenStreetMap highway=service, access=private or no,
psv=yes or bus=yes, the ways of the route=bus relations that run through it), and so no bus terminal was in the game:
Shibuya's east exit, where the Toei lines 渋88, 学03, 田87, 都06, 都01 and RH01 come in off Meiji-dori, run round the
apron past their stops and go out again, stood empty, and every line ended at the terminal's edge (the west exit's
terminal the same).

This pass adds them, for the terminals the city names (city.json game.road_plan.terminals: [x, y, r, why], each
way of one within r of its point: a terminal is laid when its level is ready for it, as the east exit's apron is). A
service way that a route=bus relation runs along (cities/<id>/roads_osm.json "bus", its tags
from "ways") becomes a road piece of its own:

  {c: "service", v: SPEED, p: [...], o: its one-way, b: 1, bw: 1, tb: SHUT, nl: 1}

b: 1, a bus street (road_plan.py, bus_lines.py put the lines' steps on it); tb: shut to cars at every hour (the
timed-access rule of road_rules.py, which web/game/junctions.js closedNow and shutNow read: a car is not made on it
and does not turn into it while another way is open, the rides' router keeps off it, and a bus on its line takes it,
as it takes a street closed to others); bw: made by this pass. Its heights are the game's ground (game.json terrain).

A terminal's ways join each other at their shared nodes. Where one ends with no other there, it is joined to the
nearest open street within ATTACH_M: that piece is split at the point (its second half appended as a new piece, so no
other piece's index moves), and a short link laid from the way's end to it. A run of ways that cannot be joined to the
streets at both of its ends (it would trap a bus) is left out and named.

Running it again changes nothing: its own pieces are taken out and made again, and a street already split at a
terminal's mouth has its end there.

    python pipeline/bus_ways.py --city shibuya      # then the road plan (tools/road_plan.sh runs it first)
    python pipeline/bus_ways.py --city shibuya --check

OpenStreetMap contributors, ODbL.
"""
import argparse
import json
import math
import os
import sys

import numpy as np
from shapely.geometry import LineString, Point

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

SPEED = 4.5                          # m/s: a terminal's pace
ATTACH_M = 20.0                      # a way's loose end is joined to an open street this near it
SPLIT_END_M = 2.0                    # nearer than this to a piece's end, the way is joined to that end
SAMPLE_M = 8.0                       # heights every 8 m, as game_data.py samples them
SHUT = [[0, 1, [[127, 0, 1440]]]]    # both ways, shut, every day from midnight to midnight
NODE = 0.5                           # ways share a node within 0.5 m
BUS_TAG = ("yes", "designated", "permit")


def bus_service_ways(osm, C):
    tags = {w["id"]: w.get("t", {}) for w in osm["ways"]}
    out = []
    for b in osm["bus"]:
        t = tags.get(b["id"])
        if not t or t.get("highway") != "service" or t.get("tunnel") in ("yes", "building_passage") or int(float(t.get("layer", 0) or 0)) != 0:
            continue
        xy = np.array([C.fwd.transform(*p) for p in b["ll"]], float)
        if len(xy) < 2:
            continue
        ow = {"yes": 1, "1": 1, "true": 1, "-1": -1}.get(t.get("oneway", ""), 0)
        if ow == -1:
            xy, ow = xy[::-1], 1
        out.append({"id": b["id"], "xy": xy, "o": ow, "bus": t.get("psv") in BUS_TAG or t.get("bus") in BUS_TAG, "bay": t.get("service") == "busstop"})
    # a terminal: the ways tagged for buses, and the bus routes' service ways joined to them (its mouth, mapped plain);
    # not a bay along a street (service=busstop: the street's bus stop, actors.js busStops, pulls in to its kerb)
    key = lambda p: (round(p[0] / NODE), round(p[1] / NODE))
    out = [w for w in out if not w["bay"]]
    keep = {id(w) for w in out if w["bus"]}
    while True:
        at = {key(p) for w in out if id(w) in keep for p in (w["xy"][0], w["xy"][-1])}
        more = {id(w) for w in out if id(w) not in keep and (key(w["xy"][0]) in at or key(w["xy"][-1]) in at)}
        if not more:
            break
        keep |= more
    return [w for w in out if id(w) in keep]


def pts_of(o):
    return np.asarray(o["p"], float).reshape(-1, 3) / 10


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--city", default="shibuya")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    from cityctx import City
    from street_ground import Ground, grid
    C = City(a.city)
    gp = os.path.join(ROOT, "web", "data", a.city, "game.json")
    game = json.load(open(gp, encoding="utf8"))
    scene = json.load(open(os.path.join(ROOT, "web", "data", a.city, "scene.json"), encoding="utf8"))
    osm = json.load(open(os.path.join(ROOT, "cities", a.city, "roads_osm.json"), encoding="utf8"))
    t = game["terrain"]
    G = Ground(grid(t), scene["frame"]["x"][0], scene["frame"]["y"][1], t["cell"])
    roads = game["paths"]["road"]
    before = json.dumps(roads, sort_keys=True)
    # (what later passes wrote on a piece of ours, its width, its lines' steps, kept while its line is the same)
    # (and its line as road_fit.py moved it inside the kerbs: a piece of ours with the same two ends is kept as it is)
    ends_of = lambda p: (round(p[0] / 10), round(p[1] / 10), round(p[-3] / 10), round(p[-2] / 10))
    old = {ends_of(o["p"]): o for o in roads if o.get("bw")}
    slots = [i for i, o in enumerate(roads) if o.get("bw")]     # (where ours stood: put back there, no index moves)
    roads[:] = [o for o in roads if not o.get("bw")]
    ways = bus_service_ways(osm, C)
    # the terminals the city lays (city.json game.road_plan.terminals: [x, y, r, why]), every way of one within r
    terms = C.cfg.get("game", {}).get("road_plan", {}).get("terminals", [])
    inside = lambda xy: any((np.hypot(xy[:, 0] - tx, xy[:, 1] - ty) < tr).all() for tx, ty, tr, *_ in terms)
    ways = [w for w in ways if inside(w["xy"])]
    # the ends no other terminal way shares
    key = lambda p: (round(p[0] / NODE), round(p[1] / NODE))
    count = {}
    for w in ways:
        for p in (w["xy"][0], w["xy"][-1]):
            count[key(p)] = count.get(key(p), 0) + 1
    # where each loose end meets the streets
    def nearest(p):
        best = None
        for i, o in enumerate(roads):
            if o.get("x") or o.get("c") == "service":
                continue
            P = pts_of(o)
            if np.abs(P[:, 0] - p[0]).min() > 60 or np.abs(P[:, 1] - p[1]).min() > 60:
                continue
            ln = LineString(P[:, :2])
            d = ln.distance(Point(*p))
            if d < ATTACH_M and (best is None or d < best[0]):
                best = (d, i, ln.project(Point(*p)))
        return best

    def split(i, s):
        """The point of piece i at s metres along it, splitting it there unless it is at an end: (x, y, z)."""
        o = roads[i]
        P = pts_of(o)
        ln = LineString(P[:, :2])
        cum = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]
        if s < SPLIT_END_M:
            return P[0]
        if s > cum[-1] - SPLIT_END_M:
            return P[-1]
        k = int(np.searchsorted(cum, s))
        f = (s - cum[k - 1]) / max(cum[k] - cum[k - 1], 1e-9)
        q = np.round((P[k - 1] + (P[k] - P[k - 1]) * f) * 10) / 10      # (in decimetres, as it is stored)
        enc = lambda A: [int(round(v * 10)) for v in np.asarray(A).ravel()]
        first, second = np.vstack([P[:k], q]), np.vstack([q, P[k:]])
        o2 = {kk: v for kk, v in o.items() if kk not in ("e", "fw")}
        o["p"], o2["p"] = enc(first), enc(second)
        o.pop("e", None)
        o.pop("fw", None)
        roads.append(o2)
        return q

    made, dropped, splits = [], [], 0
    pieces = []
    for w in ways:
        xy = w["xy"]
        ok = True
        for end, p in ((0, xy[0]), (1, xy[-1])):
            if count[key(p)] > 1:
                continue
            hit = nearest(p)
            if not hit:
                ok = False
                break
            n0 = len(roads)
            q = split(hit[1], hit[2])
            splits += len(roads) > n0
            if np.hypot(*(q[:2] - p)) > 0.3:
                xy = np.vstack([q[:2], xy]) if end == 0 else np.vstack([xy, q[:2]])
        if not ok:
            dropped.append(w["id"])
            continue
        pieces.append((w, xy))
    # a run whose way was dropped leaves its neighbours loose: drop what is left with a loose end, until none is
    while True:
        ends = {}
        for w, xy in pieces:
            for p in (xy[0], xy[-1]):
                ends[key(p)] = ends.get(key(p), 0) + 1
        joined = lambda p: ends.get(key(p), 0) > 1 or any(key(p) == key(q) for o in roads for q in (pts_of(o)[0, :2], pts_of(o)[-1, :2]) if not o.get("bw"))
        loose = [(w, xy) for w, xy in pieces if not (joined(xy[0]) and joined(xy[-1]))]
        if not loose:
            break
        dropped += [w["id"] for w, _ in loose]
        pieces = [(w, xy) for w, xy in pieces if all(w is not l[0] for l in loose)]
    # one piece for each run between junctions: ways that meet only each other are joined end to end (a bus stops
    # nowhere within 30 m of its piece's ends, actors.js busStops, and a terminal's ways are cut at every mapped node)
    street_ends = {}
    for o in roads:
        P = pts_of(o)
        for p in (P[0, :2], P[-1, :2]):
            street_ends[key(p)] = street_ends.get(key(p), 0) + 1
    runs = [[w, xy] for w, xy in pieces]
    while True:
        deg = {}
        for _, xy in runs:
            for p in (xy[0], xy[-1]):
                deg[key(p)] = deg.get(key(p), 0) + 1
        hit = None
        for i, (w1, a1) in enumerate(runs):
            k = key(a1[-1])
            if deg[k] != 2 or street_ends.get(k):
                continue
            j = next((j for j, (w2, a2) in enumerate(runs) if j != i and key(a2[0]) == k and w2["o"] == w1["o"]), None)
            if j is not None:
                hit = (i, j)
                break
        if not hit:
            break
        i, j = hit
        runs[i] = [runs[i][0], np.vstack([runs[i][1], runs[j][1][1:]])]
        del runs[j]
    for w, xy in runs:
        ln = LineString(xy)
        n = max(2, int(ln.length / SAMPLE_M) + 1)
        qs = [ln.interpolate(k / (n - 1), normalized=True) for k in range(n)]
        # (its corners kept: a terminal's lane turns sharply round an island)
        keep = sorted(set([ln.project(Point(*p)) for p in xy] + [ln.project(q) for q in qs]))
        P = [ln.interpolate(s) for s in keep]
        p = []
        for q in P:
            p += [int(round(q.x * 10)), int(round(q.y * 10)), int(round(float(G.at(q.x, q.y)) * 10))]
        o = dict(old.get(ends_of(p), {"p": p}))
        o.update({"c": "service", "v": SPEED, "b": 1, "bw": 1, "tb": SHUT, "nl": 1})   # (one lane: a bus keeps to its line, by the kerb)
        if w["o"]:
            o["o"] = 1
        roads.append(o)
        made.append(w["id"])
    ours = [o for o in roads if o.get("bw")]
    rest = [o for o in roads if not o.get("bw")]
    if len(ours) == len(slots) and slots:
        out, k, j = [], 0, 0
        for i in range(len(rest) + len(ours)):
            if k < len(slots) and slots[k] == i:
                out.append(ours[k])
                k += 1
            else:
                out.append(rest[j])
                j += 1
        roads[:] = out
    after = json.dumps(roads, sort_keys=True)
    print(f"bus ways: {len(pieces)} terminal ways laid as {len(made)} bus-only pieces, {splits} streets split at a terminal's mouth"
          + (f"; left out (no street at an end): {dropped}" if dropped else ""))
    if a.check:
        if after != before:
            print("FAIL bus_ways: game.json's bus-only pieces are not the ones the terminals' ways make: python pipeline/bus_ways.py --city " + a.city)
            return 1
        print("ok bus ways in step")
        return 0
    if after != before:
        with open(gp, "w", encoding="utf8") as f:
            json.dump(game, f, separators=(",", ":"))   # (as game_data.py writes it)
        print("  game.json written")
    return 0


if __name__ == "__main__":
    sys.exit(main())
