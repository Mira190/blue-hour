"""Every platform the map draws against its source (cities/shibuya/stations.json, docs/RAIL.md "The stations").

game.json "trains" "platforms" are the islands rail.py lays out where a station's platforms run out of its box. Each
names its two tracks; stations.json names, for each island of a station, its tracks' platform numbers and the floor
over the rail, the edge from the track's middle and the greatest width that its sources give. This fails where:

  source   a platform of game.json whose tracks match no island of stations.json, or an island with no figure
  floor    the floor stands off its rail by more than the tolerance at any point along it (the rail's height read from
           the track's own course where the platform's edge is beside it)
  edge     an edge stands nearer or farther from its track's middle than the source's figure: a car 2.95 m wide
           would strike it, or a gap open under the doors
  width    the island is wider anywhere than its source allows
  exact    the same, on the builder's own figures (cities/<city>/rail.py platforms(), before game.json rounds them to
           the decimetre): held to the tolerance itself; game.json's to the tolerance and the rounding (stored_m)
  builder  a builder of the platforms that writes a figure of its own (a number in rail.py where stations.json should
           be read: the edge and the floor were literals there until December 2026, and every island took the
           Yamanote's), or the page's deck under a roof with no platform laid out (web/buildings-geo.js PLATFORM_DECK)
           at another height than the source's

  python3 tools/platform_check.py [city]        (part of tools/check.sh's static checks)
"""
import json
import os
import re
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    from shapely.geometry import LineString, Point
    city = sys.argv[1] if len(sys.argv) > 1 else "shibuya"
    src_path = os.path.join(ROOT, "cities", city, "stations.json")
    if not os.path.exists(src_path):
        print(f"platform_check: {city} has no stations.json; nothing to hold")
        return 0
    S = json.load(open(src_path, encoding="utf8"))
    tol = S["tolerance"]
    G = json.load(open(os.path.join(ROOT, "web", "data", city, "game.json"), encoding="utf8"))
    T = G.get("trains") or {}
    tracks = {}
    for t in T.get("tracks", []):
        p = np.array(t["p"], float).reshape(-1, 3) / 10
        stop = {q["station"]: q.get("platform") for q in t.get("stops", [])}
        tracks[t["id"]] = {"xy": p[:, :2], "z": p[:, 2], "line": LineString(p[:, :2]), "stop": stop}
    fails = []
    n = 0
    for P in T.get("platforms", []):
        ids = P.get("tracks") or []
        if len(ids) != 2 or any(i not in tracks for i in ids):
            fails.append(f"source: a platform at {P['station']} names tracks {ids} that game.json does not run")
            continue
        nums = sorted(tracks[i]["stop"].get(P["station"]) for i in ids)
        src = next((v for v in S["platforms"].values() if v["station"] == P["station"] and sorted(v["tracks"]) == nums), None)
        if src is None:
            fails.append(f"source: {P['station']} platforms {nums}: no island of stations.json has these tracks")
            continue
        n += 1
        ring = np.array(P["ring"], float).reshape(-1, 2) / 10
        h = len(ring) // 2
        a, b = ring[:h], ring[h:][::-1]                       # (its west edge, then its east edge back)
        name = f"{P['station']} {nums[0]}/{nums[1]}"
        slack = tol["stored_m"]
        for edge, tid in ((a, ids[0]), (b, ids[1])):
            tr = tracks[tid]
            ds = np.array([tr["line"].distance(Point(*q)) for q in edge])
            bad = np.abs(ds - src["edge_from_track_m"]) > tol["edge_m"] + slack
            if bad.any():
                k = int(np.argmax(np.abs(ds - src["edge_from_track_m"])))
                fails.append(f"edge: {name}, track {tid}: {ds[k]:.2f} m from its middle at {edge[k].round(1).tolist()}, "
                             f"the source's {src['edge_from_track_m']} m (±{tol['edge_m'] + slack:.2f}, stored)")
            # the rail beside each point of the edge, by distance along the track's course
            s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(tr["xy"], axis=0), axis=1))])
            rail = np.array([np.interp(tr["line"].project(Point(*q)), s, tr["z"]) for q in edge])
            off = P["z"] - rail
            k = int(np.argmax(np.abs(off - src["floor_over_rail_m"])))
            if abs(off[k] - src["floor_over_rail_m"]) > tol["floor_m"] + slack:
                fails.append(f"floor: {name}, over track {tid}: {off[k]:.2f} m over the rail at {edge[k].round(1).tolist()}, "
                             f"the source's {src['floor_over_rail_m']} m (±{tol['floor_m'] + slack:.2f}, stored)")
        w = np.linalg.norm(a - b, axis=1).max()
        if w > src["width_max_m"] + src.get("width_tol_m", tol["width_m"]):
            fails.append(f"width: {name}: {w:.1f} m wide, the source's at most {src['width_max_m']} m")
    fails += exact(city, S, tol)
    fails += hero_islands(city, S)
    # the builder reads its figures from the source, never writes its own
    rail = open(os.path.join(ROOT, "cities", city, "rail.py"), encoding="utf8").read() if os.path.exists(os.path.join(ROOT, "cities", city, "rail.py")) else ""
    geo = os.path.join(ROOT, "web", "buildings-geo.js")
    m = re.search(r"PLATFORM_DECK = ([0-9.]+)", open(geo, encoding="utf8").read()) if os.path.exists(geo) else None
    deck = S["platforms"].get(f"{city}-yamanote", {}).get("floor_over_rail_m")
    if m and deck is not None and abs(float(m.group(1)) - deck) > 1e-6:
        # (the page draws a deck under a platform roof the railway has not laid out, at this height under the roof's rail)
        fails.append(f"builder: web/buildings-geo.js PLATFORM_DECK = {m.group(1)}, stations.json's floor {deck}: set it to the source's")
    for k in ("EDGE_M", "DECK_M"):
        m = re.search(rf"^{k}\s*=\s*([0-9.]+)", rail, re.M)
        if m:
            fails.append(f"builder: rail.py sets {k} = {m.group(1)}; it reads stations.json")
    for f in fails:
        print("FAIL", f)
    print(f"platform_check: {n} platform(s) of {city} held to stations.json; {len(fails)} fault(s)")
    return 1 if fails else 0


def hero_islands(city, S):
    """A station a hero level builds (the Ginza line's, cities/<city>/hero_ginza.py island()): its island's width
    against the source, and the level reading its floor and edges from it."""
    path = os.path.join(ROOT, "cities", city, "hero_ginza.py")
    src = S["platforms"].get(f"{city}-ginza")
    if not os.path.exists(path) or src is None:
        return []
    out = []
    text = open(path, encoding="utf8").read()
    if 'stations.json' not in text or re.search(r"^(FLOOR_M|EDGE_M|DOOR_H)\s*=\s*[0-9.]+", text, re.M):
        out.append("builder: hero_ginza.py writes the Ginza island's figures itself; it reads stations.json")
    sys.path[:0] = [os.path.join(ROOT, "pipeline"), os.path.join(ROOT, "cities", city)]
    import hero_ginza as H
    got = H.island(H.Envelope())
    if got is None:
        return out + ["source: the Ginza line's island: OpenStreetMap has no platform in its station"]
    us, vs, vn = got
    w = vn - vs - 2 * src["edge_from_track_m"]
    if w.max() > src["width_max_m"] + src.get("width_tol_m", S["tolerance"]["width_m"]) or w.min() < 2.0:
        out.append(f"width: the Ginza island {w.min():.1f} to {w.max():.1f} m wide, the source's about {src['width_max_m']} m")
    if abs((us[-1] - us[0]) - src.get("length_m", us[-1] - us[0])) > 0.1 * src.get("length_m", 1e9):
        out.append(f"length: the Ginza island {us[-1] - us[0]:.0f} m long, the source's about {src['length_m']} m")
    return out


def exact(city, S, tol):
    """The builder's own platforms, unrounded, against the source."""
    from shapely.geometry import Point
    sys.path[:0] = [os.path.join(ROOT, "pipeline"), os.path.join(ROOT, "cities", city)]
    try:
        import rail
    except ImportError:
        return []
    T = {t["id"]: t for t in rail.layout()["tracks"]}
    out = []
    for P in rail.platforms():
        A, B = T[P["tracks"][0]], T[P["tracks"][1]]
        nums = sorted(q.get("platform") for t in (A, B) for q in t["stops"] if q["station"] == P["station"])
        src = next((v for v in S["platforms"].values() if v["station"] == P["station"] and sorted(v["tracks"]) == nums), None)
        if src is None:
            out.append(f"source: the builder's {P['station']} platforms {nums}: no island of stations.json has these tracks")
            continue
        for t in (A, B):
            t.setdefault("s", np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(t["pts"], axis=0), axis=1))]))
        for edge, t in ((P["a"], A), (P["b"], B)):
            ds = np.array([t["geom"].distance(Point(*q)) for q in edge])
            k = int(np.argmax(np.abs(ds - src["edge_from_track_m"])))
            if abs(ds[k] - src["edge_from_track_m"]) > tol["edge_m"]:
                out.append(f"exact: {P['station']} {nums}, track {t['id']}: the builder's edge {ds[k]:.3f} m from its middle, the source's {src['edge_from_track_m']}")
            rail_z = np.array([np.interp(t["geom"].project(Point(*q)), t["s"], t["z"]) for q in edge])
            off = np.asarray(P["z"]) - rail_z
            k = int(np.argmax(np.abs(off - src["floor_over_rail_m"])))
            if abs(off[k] - src["floor_over_rail_m"]) > tol["floor_m"]:
                out.append(f"exact: {P['station']} {nums}, over track {t['id']}: the builder's floor {off[k]:.3f} m over the rail, the source's {src['floor_over_rail_m']}")
    return out


if __name__ == "__main__":
    sys.exit(main())
