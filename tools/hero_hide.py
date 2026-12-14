"""No landmark's paving drawn over a hero level's own (docs/HERO.md; issue 339).

A hero level draws its ground again, finely, and hides the landmark meshes it draws again (game.json hero[].hide). A
landmark's paving it draws again and does not hide stays drawn, a few centimetres over or under the level's own: two
pavings in one place, and the walk's floor stands on the higher (nav.js paveAt). The Scramble drew Hachiko's square
twice: the landmark's setts, their band, rim, joints and inlay over the level's setts by 1 to 9 cm, and bodies stood
on the landmark's over 82 m2 while the level's was the one meant (tools/hero_gap.js).

For each hero level with its drawn ground sampled (cities/<id>/hero_floor.json, tools/hero_ground_probe.js), each
landmark mesh of paving (its material a decal: laid on the ground) that the level does not hide: the share of its points
inside the level where the level draws ground within NEAR_M (0.15) of them. A mesh with HALF of its points so is paving
the level draws again: fails, naming it. What stands on the level (a plinth, a bed's wall) is not paving and not asked.

    python3 tools/hero_hide.py [city]
"""
import json
import math
import os
import sys

NEAR_M, HALF = 0.15, 0.5


def main():
    city = sys.argv[1] if len(sys.argv) > 1 else "shibuya"
    root = os.path.join(os.path.dirname(__file__), "..")
    fl = os.path.join(root, "cities", city, "hero_floor.json")
    if not os.path.exists(fl):
        print(f"ok   {city}: no hero level's drawn ground sampled")
        return 0
    grids = {g["id"]: g for g in json.load(open(fl, encoding="utf8"))}
    game = json.load(open(os.path.join(root, "web", "data", city, "game.json"), encoding="utf8"))
    lm = json.load(open(os.path.join(root, "web", "data", city, "landmarks.json"), encoding="utf8"))
    mats = lm.get("materials", {})
    fails = asked = 0
    for h in game.get("hero", []):
        g = grids.get(h["id"])
        if not g or h.get("floor"):
            continue
        hide = set(h.get("hide", []))
        nx, ny, cell, x0, y0, Z = g["nx"], g["ny"], g["cell"], g["x0"], g["y0"], g["z"]

        def drawn(x, y):  # (the level's drawn ground at the nearest sample, metres; None where it draws none)
            i, j = round((x - x0) / cell), round((y - y0) / cell)
            if i < 0 or j < 0 or i >= nx or j >= ny:
                return None
            v = Z[j * nx + i]
            return None if v is None else v / 100

        for m in lm.get("meshes", []):
            if m["name"] in hide or not (mats.get(m.get("material"), {}) or {}).get("decal"):
                continue
            P = m["position"]
            inside = near = 0
            ds = []
            for k in range(0, len(P), 3):
                x, y, z = P[k], P[k + 1], P[k + 2]
                if math.hypot(x - h["at"][0], y - h["at"][1]) > h["r"] - 2:
                    continue
                inside += 1
                d = drawn(x, y)
                if d is not None and abs(z - d) <= NEAR_M:
                    near += 1
                    ds.append(z - d)
            if inside < 3:
                continue
            asked += 1
            if near >= HALF * inside:
                ds.sort()
                print(f"FAIL {city}: {h['id']}: the landmark's paving {m['name']} lies on the level's own drawn ground ({near} of its "
                      f"{inside} points inside it within {NEAR_M} m of it, {ds[len(ds) // 2] * 100:+.1f} cm at the median) and is not in "
                      f"its hide (game.json hero[].hide): two pavings drawn, the walk on the higher")
                fails += 1
    if not fails:
        print(f"ok   {city}: no landmark's paving drawn over a hero level's own ({asked} meshes of paving in the levels asked)")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
