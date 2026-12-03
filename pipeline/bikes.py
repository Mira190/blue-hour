"""The walk's bicycles from the map's data: the share cycles' ports and the bicycle parking near the station
(cities/<city>/city.json game.walk.bikes; web/game/bike.js; docs/BIKE.md).

Read from OpenStreetMap's detail round the scramble (cities/<city>/scramble_osm.json): every `amenity=bicycle_rental`
is a share port, every `amenity=bicycle_parking` node a stand of the neighbourhood's own bicycles. A port keeps its
place's name (in Latin and native script, as the map's names are: OEI18n.name shows the player's) and its scheme's
reference, never the operator's brand: the share scheme in the game is one of its own. A parking area mapped as a
building-sized way (the station's own lots) is the hero level's, drawn there already, and left out.

The page lays each out on the ground it finds there (bike.js lay): the bays in a row along the nearest wall, the front
wheels to it.

    python pipeline/bikes.py --city shibuya          # writes game.walk.bikes; then game_text.py and pack.py
"""
import argparse
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cityctx import City  # noqa: E402
from jsonfmt import dumps  # noqa: E402

# A port's own words where OSM gives a brand for its English name: the place it stands at, in both scripts
PLACE = {
    "M3-09": "Tip.X Tokyo Shibuya ティップ.クロス TOKYO 渋谷",
    "M3-01": "Shibuya Mark City 渋谷マークシティ",
}
BAYS = 8          # a port's bays (Tokyo's street ports keep six to twelve)
PARKED = 5        # bicycles at a stand of the neighbourhood's


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--city", default="shibuya")
    a = ap.parse_args()
    c = City(a.city)
    osm = json.load(open(c.file("scramble_osm.json"), encoding="utf8"))
    docks, parking = [], []
    for n in sorted(osm["nodes"], key=lambda n: n["id"]):
        t = n.get("tags", {})
        kind = t.get("amenity")
        if kind not in ("bicycle_rental", "bicycle_parking"):
            continue
        x, y = c.fwd.transform(*n["ll"])
        at = [round(x, 1), round(y, 1)]
        if kind == "bicycle_rental":
            ref = t.get("ref") or ""
            ja = t.get("name") or ""
            en = PLACE.get(ref) or ("SoftBank Shibuya ソフトバンク渋谷" if "ソフトバンク" in ja else None)
            name = en or (f"{t.get('name:en', '')} {ja}".strip())
            docks.append({"id": f"osm{n['id']}", "name": name, "ref": ref or f"S-{len(docks) + 1:02d}", "at": at, "bays": BAYS})
        else:
            parking.append({"id": f"osm{n['id']}", "at": at, "n": PARKED, "covered": t.get("covered") == "yes"})
    bikes = {
        "note": "The walk's bicycles (web/game/bike.js, docs/BIKE.md), written by pipeline/bikes.py from OSM's detail round the scramble: "
                "docks, the share cycles' ports (amenity=bicycle_rental: their place's name, the scheme's own reference, never the operator's brand); "
                "parking, stands of the neighbourhood's own locked mamachari (amenity=bicycle_parking nodes). The page lays each out on the ground it finds.",
        "docks": docks,
        "parking": parking,
    }
    # into the hand-kept city.json as text: the walk's "bikes", replaced in place or put just before its "koban"
    path = c.file("city.json")
    text = open(path, encoding="utf8").read()
    m = re.search(r'^(\s*)"bikes": \{', text, re.M)
    if m:
        depth, k = 0, m.end() - 1
        while True:
            depth += {"{": 1, "}": -1}.get(text[k], 0)
            k += 1
            if depth == 0:
                break
        text = text[:m.start()] + m.group(1) + '"bikes": ' + dumps(bikes, len(m.group(1))) + text[k:]
    else:
        m = re.search(r'^(\s*)"koban": \{"at"', text, re.M)
        text = text[:m.start()] + m.group(1) + '"bikes": ' + dumps(bikes, len(m.group(1))) + ",\n" + text[m.start():]
    assert json.loads(text)["game"]["walk"]["bikes"] == bikes
    open(path, "w", encoding="utf8").write(text)
    print(f"  {len(docks)} ports, {len(parking)} stands")


if __name__ == "__main__":
    main()
