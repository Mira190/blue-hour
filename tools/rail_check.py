"""The railway's track against its sources: every line's gauge and course as built and run (docs/RAIL.md).

The lines as built are cities/shibuya/rail_lines.json (each line's gauge, power and station number, from the
operators' and the ministry's published figures); the courses are OpenStreetMap's ways (cities/shibuya/rail_osm.json,
pipeline/rail_osm.py). This fails where the map departs from them:

  gauge     a track of game.json "trains" whose gauge is not its line's; an OpenStreetMap way whose gauge tag is not
            its line's (the data changed under us: look before rebuilding); a builder of the track that writes a gauge of
            its own (a number in the source where rail_lines.json should be read: the Scramble's rails were laid at a
            literal 0.5335 m either side, right only for as long as nobody changed the line)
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
    for w in osm["tracks"]:
        line = by_osm.get(w["line"])
        if line is None:
            fails.append(f"OpenStreetMap way {w['id']} is of {w['line']}, a line rail_lines.json does not have")
            continue
        if int(w.get("gauge") or 0) != LN[line]["gauge_mm"]:
            fails.append(f"OpenStreetMap way {w['id']} ({w['line']}) has gauge {w.get('gauge')}, the line's is {LN[line]['gauge_mm']} mm")
        ways.setdefault(line, []).append(LineString([C.fwd.transform(*p) for p in w["ll"]]))
    U = {k: shapely.union_all(v) for k, v in ways.items()}

    tracks = {}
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
    print(f"ok   rail     {len(tracks)} tracks on their lines' gauges, as OpenStreetMap's ways and the builders have them; "
          f"{len(LN)} lines in rail_lines.json")


if __name__ == "__main__":
    main()
