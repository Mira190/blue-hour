"""The railway's track against its sources: every line's gauge and course as built and run (docs/RAIL.md).

The lines as built are cities/shibuya/rail_lines.json (each line's gauge, power and station number, from the
operators' and the ministry's published figures); the courses are OpenStreetMap's ways (cities/shibuya/rail_osm.json,
pipeline/rail_osm.py). This fails where the map departs from them:

  gauge     a track of game.json "trains" whose gauge is not its line's; an OpenStreetMap way whose gauge tag is not
            its line's (the data changed under us: look before rebuilding); a builder of the track that writes a gauge of
            its own (a number in the source where rail_lines.json should be read: the Scramble's rails were laid at a
            literal 0.5335 m either side, right only for as long as nobody changed the line)
  course    a track's plan more than track_tol_m off its line's ways, except where it is explained: a freight track
            pushed out to gap_m from the Yamanote's (OpenStreetMap has them 1.4 m apart in places; rail.py _freight), or
            a run of at most join_run samples at a join of two ways (a crossover), within join_tol_m
  spacing   two tracks nearer than pass_m, middle to middle, outside a station's box: two trains 2.95 m wide passing
            there would be in each other (OpenStreetMap's own tracks are drawn to half a metre; the Yamanote's two are
            3.46 m apart in its ways south of Shibuya, so the bar is two trains' clearance, not JR's 3.8 m design)
  gaps      a sample in a gap between two ways that do not meet (Harajuku: 8 m between the freight line's ends) is
            judged by the straight line across the gap, within gap_tol_m
  grade     a gradient steeper than grade_max over grade_window_m (the courses are stored in decimetres: a gradient
            over one 5 m sample is the rounding's, not the line's)
  lines     a running line of game.json with no entry in rail_lines.json, or a service on a track that is not there

  python3 tools/rail_check.py          (part of tools/check.sh's static checks)
"""
import json
import os
import re
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))


def main():
    import shapely
    from shapely.geometry import LineString, Point
    from cityctx import City

    spec = json.load(open(os.path.join(ROOT, "cities/shibuya/rail_lines.json"), encoding="utf8"))
    LN, GEO = spec["lines"], spec["geometry"]
    osm = json.load(open(os.path.join(ROOT, "cities/shibuya/rail_osm.json"), encoding="utf8"))
    T = json.load(open(os.path.join(ROOT, "web/data/shibuya/game.json"), encoding="utf8")).get("trains") or {}
    C = City("shibuya")
    fails, notes = [], []

    by_osm = {v["osm"]: k for k, v in LN.items() if v.get("osm")}
    ways = {}
    metro = os.path.join(ROOT, "cities/shibuya/metro_osm.json")   # (the Ginza line's viaduct, pipeline/rail_osm.py --also)
    extra = json.load(open(metro, encoding="utf8"))["tracks"] if os.path.exists(metro) else []
    for w in osm["tracks"] + extra:
        line = by_osm.get(w["line"])
        if line is None:
            fails.append(f"OpenStreetMap way {w['id']} is of {w['line']}, a line rail_lines.json does not have")
            continue
        if int(w.get("gauge") or 0) != LN[line]["gauge_mm"]:
            fails.append(f"OpenStreetMap way {w['id']} ({w['line']}) has gauge {w.get('gauge')}, the line's is {LN[line]['gauge_mm']} mm")
        ways.setdefault(line, []).append(LineString([C.fwd.transform(*p) for p in w["ll"]]))
    U = {k: shapely.union_all(v) for k, v in ways.items()}

    tracks = {}
    placed = {t["id"]: LineString(np.asarray(t["p"], float).reshape(-1, 3)[:, :2] / 10) for t in T.get("tracks", [])}
    for tr in T.get("tracks", []):
        line = tr.get("line")
        if line not in LN:
            fails.append(f"track {tr['id']}: its line {line!r} is not in rail_lines.json")
            continue
        g = round(float(tr.get("gauge", 0)) * 1000)
        if g != LN[line]["gauge_mm"]:
            fails.append(f"track {tr['id']}: gauge {g} mm, the {LN[line]['name']['en']}'s is {LN[line]['gauge_mm']} mm")
        p = np.asarray(tr["p"], float).reshape(-1, 3) / 10
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]
        tracks[tr["id"]] = (line, p, s, LineString(p[:, :2]))
        if line not in U:
            fails.append(f"track {tr['id']}: no OpenStreetMap way of {LN[line]['osm']} to check it against")
            continue
        # the course against its ways
        d = np.array([U[line].distance(Point(x, y)) for x, y, _ in p])
        allow = np.full(len(p), GEO["track_tol_m"])
        if line != "yamanote" and "yamanote" in U:
            # (a freight track pushed out to gap_m from the Yamanote's and from the other freight track, where
            # OpenStreetMap has them nearer; the push eased over two samples either side, rail.py _freight)
            need = np.zeros(len(p))
            for i, (x, y, _) in enumerate(p):
                q = U[line].interpolate(U[line].project(Point(x, y)))
                near = [U["yamanote"].distance(q)] + [g_.distance(q) for t_, g_ in placed.items() if t_ != tr["id"]] \
                    + [w_.distance(q) for w_ in ways[line] if w_.distance(q) > 1.0]
                need[i] = max(0.0, GEO["gap_m"] - min(near))
            for i in range(len(p)):
                allow[i] = max(allow[i], 2 * need[max(0, i - 2):i + 3].max() + 0.3)
        # (in a gap between two ways' ends: judged by the straight line across it)
        ends = [(k, Point(c)) for k, w_ in enumerate(ways[line]) for c in (w_.coords[0], w_.coords[-1])]
        for i, (x, y, _) in enumerate(p):
            if d[i] > allow[i]:
                P = Point(x, y)
                e = [(k, c) for k, c in ends if c.distance(P) < 15]
                # (a span between two ways' ends that no way covers: a gap in the data)
                spans = [LineString([a, b]) for ka, a in e for kb, b in e if ka != kb and 1 < a.distance(b) < 15]
                spans = [sp for sp in spans if U[line].distance(sp.interpolate(0.5, normalized=True)) > 1]
                if spans:
                    d[i] = min(d[i], min(sp.distance(P) for sp in spans))
        bad = d > allow
        k = 0
        while k < len(p):
            if not bad[k]:
                k += 1
                continue
            j = k
            while j < len(p) and bad[j]:
                j += 1
            if j - k <= GEO["join_run"] and d[k:j].max() <= GEO["join_tol_m"]:
                notes.append(f"{tr['id']} at {s[k]:.0f} m: {d[k:j].max():.1f} m off its way over {j - k} sample(s), a join")
            else:
                fails.append(f"track {tr['id']}: {d[k:j].max():.2f} m off {LN[line]['osm']}'s ways from {s[k]:.0f} to {s[j - 1]:.0f} m "
                             f"(allowed {allow[k:j].max():.2f} m)")
            k = j
        # the gradient over a window
        w = max(1, int(round(GEO["grade_window_m"] / max(1e-6, np.median(np.diff(s))))))
        if len(p) > w:
            gr = np.abs(p[w:, 2] - p[:-w, 2]) / np.maximum(s[w:] - s[:-w], 1e-6)
            if gr.max() > GEO["grade_max"] + 0.002:
                i = int(gr.argmax())
                fails.append(f"track {tr['id']}: a gradient of {gr.max() * 100:.1f}% at {s[i]:.0f} m (the line's steepest is {GEO['grade_max'] * 100:.1f}%)")

    # spacing between tracks, outside the stations' boxes (the dark stretches)
    def dark(tid, m):
        tr = next(t for t in T["tracks"] if t["id"] == tid)
        return any(a <= m <= b for a, b in tr.get("dark", []))
    ids = list(tracks)
    for a in range(len(ids)):
        for b in range(a + 1, len(ids)):
            la, pa, sa, ga = tracks[ids[a]]
            gb = tracks[ids[b]][3]
            worst = None
            for (x, y, _), m in zip(pa, sa):
                if dark(ids[a], m):
                    continue
                dd = gb.distance(Point(x, y))
                if dd < GEO["pass_m"] and (worst is None or dd < worst[0]):
                    worst = (dd, m)
            if worst:
                fails.append(f"tracks {ids[a]} and {ids[b]}: {worst[0]:.2f} m apart at {worst[1]:.0f} m along {ids[a]} (least {GEO['pass_m']} m)")

    # the Ginza line's height: over the JR viaduct where it crosses it, down to its station at no more than its grade, and
    # the station's deck where its rail puts it (rail_lines.json lines.ginza.profile; the survey's JR deck)
    gp = LN.get("ginza", {}).get("profile")
    if gp and extra:
        need = gp["jr_deck_z"] + gp["jr_rail_over_deck_m"] + gp["jr_wire_under_bridge_m"] + gp["wire_clear_m"] + gp["deck_under_rail_m"]
        if gp["rail_over_jr_z"] < need - 0.05:
            fails.append(f"the Ginza line's rail over the JR viaduct at {gp['rail_over_jr_z']} m is under the {need:.2f} m that clears the JR wires")
        gl = shapely.union_all([LineString([C.fwd.transform(*q) for q in w["ll"]]) for w in extra])
        west = min((Point(c) for g_ in getattr(gl, "geoms", [gl]) for c in g_.coords), key=lambda q: q.x)
        jr = [g_ for t_, g_ in placed.items() if t_.startswith("yamanote")]
        run = min(g_.distance(west) for g_ in jr) if jr else 0.0
        if run > 0 and (gp["rail_over_jr_z"] - gp["station_rail_z"]) / run > gp["grade_max"] + 1e-3:
            fails.append(f"the Ginza line falls {gp['rail_over_jr_z'] - gp['station_rail_z']:.1f} m in {run:.0f} m from the JR viaduct to its station, "
                         f"steeper than {gp['grade_max'] * 100:.1f}%")
        import archkit as ak
        under = gp["station_rail_z"] - gp["deck_to_rail_m"] - gp["street_z"]
        for q in ak.load_solids("shibuya"):
            if q.get("osm") == "w810356690" and abs(q.get("base", 0) - under) > 0.15:
                fails.append(f"the Ginza line's station deck stands {q.get('base', 0)} m over the street, its rail puts it at {under:.1f} m "
                             f"(pipeline/stations.py UNDERSIDE, then python pipeline/pack.py)")
                break

    for sv in T.get("services", []):
        if sv["track"] not in tracks:
            fails.append(f"a service of the {sv['line']['en']} runs on track {sv['track']}, which is not there")

    # a builder writes no gauge of its own: no literal half-gauge or gauge where a track is laid
    lit = re.compile(r"(?<![\d.])(1\.067|0\.5335|1\.435|0\.7175)(?![\d])")
    for f in ("cities/shibuya/rail.py", "cities/shibuya/scramble.py", "cities/shibuya/hero_ginza.py", "pipeline/railkit.py"):
        path = os.path.join(ROOT, f)
        if not os.path.exists(path):
            continue
        for n, line in enumerate(open(path, encoding="utf8"), 1):
            code = line.split("#", 1)[0]
            if lit.search(code):
                fails.append(f"{f}:{n}: a gauge written as a number ({lit.search(code).group(1)}); read it from rail_lines.json")

    for n in notes:
        print(f"  ({n})")
    if fails:
        for f in fails:
            print(f"FAIL rail     {f}")
        sys.exit(1)
    print(f"ok   rail     {len(tracks)} tracks on their lines' gauges and within {GEO['track_tol_m']} m of OpenStreetMap's ways "
          f"(freight pushed to {GEO['gap_m']} m, {len(notes)} joins), no two nearer than {GEO['pass_m']} m, none steeper than "
          f"{GEO['grade_max'] * 100:.0f}%; {len(LN)} lines in rail_lines.json")


if __name__ == "__main__":
    main()
