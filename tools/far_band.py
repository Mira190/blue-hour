"""The far city meets the map's own at its frame: no line where the city ends (docs/LOOK.md, "The far skyline").

From the walk's opening flight and the helicopter, with only towers past the frame, the map's city ended on a line about
three kilometres off and a lit plain with lone blocks lay past it. This fails when the land just past the frame is not
built as the city it is: fewer than MIN_PER_SIDE blocks under the towers' height (45 m) within 1.5 km of the frame on
any of its four sides (cities/<city>/city.json extent_m), in web/data/<city>/farcity.bin (pipeline/far_city.py, its
near band).

    python3 tools/far_band.py [--city shibuya]
"""
import json
import os
import struct
import sys

MIN_PER_SIDE, BAND_M, LOW_M = 300, 1500.0, 45.0
PHONE_PER_SIDE, PHONE_BOXES = 200, 7000   # (a phone's band: boxes on each side of its district, and in all: about 10 triangles a box)


def count_tall(buf, end):
    n, o = 0, 4
    while o < end:
        k = buf[o]
        o += 6 + 4 * k
        n += 1
    return n


def on_green(d, bb):
    """A phone's band boxes inside the frame that stand on a wood or a park (scene.json woods: alpha, a wood or park, and a
    canopy over it) with no solid of the map's under their middle"""
    import numpy as np
    from PIL import Image
    W = json.load(open(os.path.join(d, "scene.json")))["woods"]
    wd = np.asarray(Image.open(os.path.join(d, W["file"])).convert("RGBA"))
    B = json.load(open(os.path.join(d, "buildings.json")))
    grid = {}
    for s in B["s"]:
        xs, ys = s[4][0::2], s[4][1::2]
        box = (min(xs) / 10, min(ys) / 10, max(xs) / 10, max(ys) / 10)
        for i in range(int(box[0] // 50), int(box[2] // 50) + 1):
            for j in range(int(box[1] // 50), int(box[3] // 50) + 1):
                grid.setdefault((i, j), []).append(box)
    (n,), o, out = struct.unpack_from("<I", bb, 0), 4, []
    for _ in range(n):
        k = bb[o]
        pts = struct.unpack_from(f"<{2 * k}h", bb, o + 6)
        o += 6 + 4 * k
        cx, cy = sum(pts[0::2]) / k / 2, sum(pts[1::2]) / k / 2
        i, j = int((cx - W["x0"]) / W["cell"]), int((W["y1"] - cy) / W["cell"])
        if not (0 <= i < W["nx"] and 0 <= j < W["ny"]) or not (wd[j, i, 3] > 0 and wd[j, i, 1] > 0):
            continue
        if not any(b[0] <= cx <= b[2] and b[1] <= cy <= b[3] for b in grid.get((int(cx // 50), int(cy // 50)), ())):
            out.append((round(cx), round(cy)))
    return out


def lamps_alike(root):
    """The far city's lamps against the map's own (issue 281's review of the owner's sheet, December 2026): for an office and
    a home whose rooms are under a pixel, the light a lit face sends, its lamp's colour at the shares buildings.js mixes them
    in (lampC for a run of rooms under a pixel) times the level a lit window sends. The far city had a palette of its own,
    paler and cooler, and at night its towers read as cool grey boxes beside the warm city in front of them. Returns the
    faults, or [] """
    import re
    b = open(os.path.join(root, "web", "buildings.js"), encoding="utf8").read()
    f = open(os.path.join(root, "web", "farcity.js"), encoding="utf8").read()
    v3 = lambda t: [float(x) for x in t.split(",")]
    m = re.search(r"vec3 coolC = vec3\(([^)]*)\), whiteC = vec3\(([^)]*)\), warmC = vec3\(([^)]*)\);", b)
    ch = re.search(r"const coolHomes = \{ JP: ([\d.]+)", b)
    lv = re.search(r"emitB \+= glowFar \* win \* lampC \* \(([\d.]+) \+ ([\d.]+) \* rnd\) \* unitB \* litGain;", b)
    ub = re.search(r"float unitB = mix\([^;]*, ([\d.]+), runFar\), litGain = ([\d.]+);", b)
    fd = {k: v for k, v in re.findall(r"#define (FC_\w+) (.+)", f)}
    if not (m and ch and lv and ub and all(k in fd for k in ("FC_COOL", "FC_WHITE", "FC_WARM", "FC_COOL_HOMES", "FC_LEVEL"))):
        return ["the lamps of buildings.js (coolC, whiteC, warmC, coolHomes, the far windows' level) or farcity.js (FC_*) are not where this reads them"]
    near = {"cool": v3(m.group(1)), "white": v3(m.group(2)), "warm": v3(m.group(3))}
    fv = lambda k: v3(re.search(r"vec3\(([^)]*)\)", fd[k]).group(1))
    far = {"cool": fv("FC_COOL"), "white": fv("FC_WHITE"), "warm": fv("FC_WARM")}
    nl = (float(lv.group(1)) + 0.5 * float(lv.group(2))) * float(ub.group(1)) * float(ub.group(2))
    fl = float(fd["FC_LEVEL"])
    mixc = lambda P, sh: [sum(w * P[k][i] for k, w in sh.items()) for i in range(3)]
    lum = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    out = []
    for kind, shn, shf in (("an office", {"cool": 0.75, "white": 0.25}, {"cool": 0.75, "white": 0.25}),
                           ("a home", {"cool": float(ch.group(1)), "white": 0.2, "warm": 0.8 - float(ch.group(1))},
                            {"cool": float(fd["FC_COOL_HOMES"]), "white": 0.2, "warm": 0.8 - float(fd["FC_COOL_HOMES"])})):
        cn, cf = [x * nl for x in mixc(near, shn)], [x * fl for x in mixc(far, shf)]
        r = lum(cf) / lum(cn)
        hn, hf = cn[0] / cn[2], cf[0] / cf[2]
        if not 0.75 <= r <= 1.1:
            out.append(f"{kind}'s lit face far off sends {r:.2f} of the near city's light (0.75 to 1.1)")
        if abs(hf / hn - 1) > 0.05:
            out.append(f"{kind}'s lit face far off is {'cooler' if hf < hn else 'warmer'} than the near city's: red over blue {hf:.2f} against {hn:.2f}")
    return out


def main():
    city = sys.argv[sys.argv.index("--city") + 1] if "--city" in sys.argv else "shibuya"
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "data", city)
    # (the map's frame as the city has it now: a frame grown and the far city not built again leaves a gap past it)
    x0, x1, y0, y1 = json.load(open(os.path.join(d, "..", "..", "..", "cities", city, "city.json")))["extent_m"]
    buf = open(os.path.join(d, "farcity.bin"), "rb").read()
    (n,), o = struct.unpack_from("<I", buf, 0), 4
    sides = {"west": 0, "east": 0, "south": 0, "north": 0}
    # (and a phone's first bytes, farcity.json phone_bytes, end where the faces it draws end: web/farcity.js PHONE_MIN_H)
    pb, cut = json.load(open(os.path.join(d, "farcity.json"))).get("phone_bytes"), None
    for _ in range(n):
        k, _seed, hd, _gd = struct.unpack_from("<BBHh", buf, o)
        if cut is None and hd < 1000:
            cut = o
        o += 6
        pts = struct.unpack_from(f"<{2 * k}h", buf, o)
        o += 4 * k
        cx, cy = sum(pts[0::2]) / k / 2, sum(pts[1::2]) / k / 2
        if hd / 10 >= LOW_M:
            continue
        ex, ey = max(x0 - cx, 0, cx - x1), max(y0 - cy, 0, cy - y1)
        if max(ex, ey) > BAND_M or (ex == 0 and ey == 0):
            continue
        side = ("west" if cx < x0 else "east") if ex >= ey else ("south" if cy < y0 else "north")
        sides[side] += 1
    if pb != (cut if cut is not None else len(buf)):
        print(f"FAIL farcity.json phone_bytes is {pb}, and the faces a phone draws (100 m and over) end at byte {cut}: a phone would miss towers or fetch the near band; run pipeline/far_city.py")
        sys.exit(1)
    tall = open(os.path.join(d, "farcity_tall.bin"), "rb").read()
    if tall[4:] != buf[4:pb] or struct.unpack_from("<I", tall, 0)[0] != count_tall(buf, pb):
        print("FAIL farcity_tall.bin is not farcity.bin's faces of 100 m and over under their own count: a phone draws another far city; run pipeline/far_city.py")
        sys.exit(1)
    thin = [f"{s} {c}" for s, c in sides.items() if c < MIN_PER_SIDE]
    said = ", ".join(f"{s} {c}" for s, c in sides.items())
    if thin:
        print(f"FAIL the land past the frame is not built as the city: blocks under {LOW_M:.0f} m within {BAND_M / 1000:.1f} km of it, {said} (fewer than {MIN_PER_SIDE} on {', '.join(thin)}); pipeline/far_city.py's near band")
        sys.exit(1)
    # and a phone's: its district's band (pipeline/district.py cut_band, d/band.bin; issue 319), built on every side of the
    # district within BAND_M of its edge, nothing over the district's own city, and no more boxes than a phone's beat holds
    cfg = json.load(open(os.path.join(d, "..", "..", "..", "cities", city, "city.json")))
    pd = cfg.get("phone_district")
    if pd:
        px0, px1, py0, py1 = pd["x"][0], pd["x"][1], pd["y"][0], pd["y"][1]
        p = os.path.join(d, "d", "band.bin")
        if not os.path.exists(p):
            print("FAIL a phone's district has no band.bin: from the helicopter its city ends at the district's edge; run python pipeline/district.py")
            sys.exit(1)
        bb = open(p, "rb").read()
        (bn,), o, ps, inside = struct.unpack_from("<I", bb, 0), 4, {"west": 0, "east": 0, "south": 0, "north": 0}, 0
        for _ in range(bn):
            k = bb[o]
            pts = struct.unpack_from(f"<{2 * k}h", bb, o + 6)
            o += 6 + 4 * k
            cx, cy = sum(pts[0::2]) / k / 2, sum(pts[1::2]) / k / 2
            ex, ey = max(px0 - cx, 0, cx - px1), max(py0 - cy, 0, cy - py1)
            if ex == 0 and ey == 0:
                inside += 1
            elif max(ex, ey) <= BAND_M:
                ps[("west" if cx < px0 else "east") if ex >= ey else ("south" if cy < py0 else "north")] += 1
        psaid = ", ".join(f"{s} {c}" for s, c in ps.items())
        green = on_green(d, bb)
        if green:
            print(f"FAIL a phone's band stands {len(green)} boxes on a wood or a park with no building under them (the first at {green[0]}): a merge spilled past its blocks; pipeline/district.py cut_band")
            sys.exit(1)
        if inside:
            print(f"FAIL a phone's band stands {inside} boxes inside its district, over the district's own city: run python pipeline/district.py")
            sys.exit(1)
        if bn > PHONE_BOXES:
            print(f"FAIL a phone's band is {bn} boxes, over the {PHONE_BOXES} a phone's beat holds from a height (pipeline/district.py BAND_*)")
            sys.exit(1)
        pthin = [s for s, c in ps.items() if c < PHONE_PER_SIDE]
        if pthin:
            print(f"FAIL a phone's city ends at its district: band boxes within {BAND_M / 1000:.1f} km of it, {psaid} (fewer than {PHONE_PER_SIDE} on {', '.join(pthin)}); pipeline/district.py cut_band")
            sys.exit(1)
        said += f"; a phone's band {bn} boxes, {psaid} within {BAND_M / 1000:.1f} km of its district"
    bad = lamps_alike(os.path.join(d, "..", "..", ".."))
    if bad:
        print(f"FAIL the far city's lamps are not the map's own: {'; '.join(bad)} (web/farcity.js FC_*, web/buildings.js lampC)")
        sys.exit(1)
    said += "; its lamps the map's own"
    print(f"ok   the city goes on past the frame: blocks under {LOW_M:.0f} m within {BAND_M / 1000:.1f} km of it, {said}")


if __name__ == "__main__":
    main()
