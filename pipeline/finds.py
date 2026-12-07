"""The field notebook's small things (docs/FINDS.md): game.finds of cities/<id>/city.json, the source, copied into the
map's game.json as it is (pipeline/game_data.py copies it too when the whole game is made again), then
`python pipeline/pack.py` packs game.bin and cuts the phone's district (pipeline/district.py cut_game keeps the finds
inside it). Runs again to no change.

    python pipeline/finds.py --city shibuya
"""
import argparse
import json
import math
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KINDS = {"cover", "print", "cat", "beast", "torii", "mitten", "rail", "place"}
# ("area": a hidden place that is the page itself, stood in rather than looked at: secrets.js notes it, docs/SECRETS.md)
PLACES = {"ground", "wall", "pole", "stand", "area"}


def check(fd):
    """The list's shape: what finds.js and findkit.js read. Returns the faults."""
    bad, seen = [], set()
    for f in fd.get("list", []):
        i = f.get("id")
        if not i or i in seen:
            bad.append(f"{i}: no id, or one given twice")
        seen.add(i)
        if f.get("kind") not in KINDS:
            bad.append(f"{i}: kind {f.get('kind')!r}")
        if f.get("place") not in PLACES:
            bad.append(f"{i}: place {f.get('place')!r}")
        if f.get("place") == "pole":
            if not (f.get("post") and f.get("r") and f.get("z") is not None and f.get("az") is not None):
                bad.append(f"{i}: a pole's post, r, z and az")
        elif not (isinstance(f.get("at"), list) and len(f["at"]) == 3):
            bad.append(f"{i}: at [x, y, z]")
        if f.get("place") == "wall" and not (isinstance(f.get("n"), list) and len(f["n"]) == 2):
            bad.append(f"{i}: a wall's n [nx, ny]")
        if not (isinstance(f.get("stand"), list) and len(f["stand"]) >= 2):
            bad.append(f"{i}: stand [x, y], where a walker stands to see it")
        if not f.get("src"):
            bad.append(f"{i}: src, what says such a thing is there")
    for f in fd.get("stamps", []):
        i = f.get("id")
        if not i or i in seen:
            bad.append(f"{i}: no id, or one given twice")
        seen.add(i)
        if not (isinstance(f.get("at"), list) and len(f["at"]) == 3 and f.get("stamp") and f.get("stand") and f.get("src")):
            bad.append(f"{i}: a stamp stand's at [x, y, z], stamp, stand and src")
        else:
            # (where you stand to press it: within arm's reach, 0.5 to 1.0 m in front. It is offered within 1.6 m (finds.js
            # action), and a passer-by's shoulder moves you up to 0.55 m (game.js, people are solid): stood 1.3 m off,
            # stamp_ginza's press was not offered, you 2.24 m from it, December 2026)
            d = math.hypot(f["stand"][0] - f["at"][0], f["stand"][1] - f["at"][1])
            if not 0.5 <= d <= 1.0:
                bad.append(f"{i}: its stand is {d:.2f} m from it; a stamp is pressed from 0.5 to 1.0 m in front")
    return bad


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--city", default="shibuya")
    a = ap.parse_args()
    cfg = json.load(open(os.path.join(ROOT, "cities", a.city, "city.json"), encoding="utf8"))
    fd = cfg.get("game", {}).get("finds")
    if not fd:
        sys.exit(f"{a.city}: no game.finds")
    bad = check(fd)
    if bad:
        sys.exit("game.finds:\n  " + "\n  ".join(bad))
    path = os.path.join(ROOT, "web", "data", a.city, "game.json")
    G = json.load(open(path, encoding="utf8"))
    if G.get("finds") == fd:
        print(f"{a.city}: game.finds as it is ({len(fd['list'])})")
        return
    G["finds"] = fd
    with open(path, "w", encoding="utf8") as fh:
        json.dump(G, fh, separators=(",", ":"))
    print(f"{a.city}: game.finds written ({len(fd['list'])}); now python pipeline/pack.py")


if __name__ == "__main__":
    main()
