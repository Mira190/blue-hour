"""The hero levels' ground at the light it sends back: each ground material's albedo, its picture's mean (linear) times
its tint (the factor hero.js sets from the model's extras, linear), held to the range the real surface has.

From the walk's review (issue 320, December 2026): the crossings' thermoplastic was 0.75 of the light back, linear, and
at dusk the bars returned the street lamps' warmth almost whole and glowed peach against a street the sky had turned
blue. A surface of the ground outside its range fails here, whichever level and whichever step put it there.

    python3 tools/hero_albedo.py [--city shibuya]

RANGE: the ground's materials by the name the levels give them (cities/<city>/hero*.py), linear albedo. Measured
references: road paint (glass-beaded thermoplastic, white) about 0.5 to 0.65; asphalt 0.05 to 0.12 (fresh, dark open
graded) to about 0.18 worn grey; concrete paving 0.2 to 0.45; granite kerbs 0.2 to 0.4.
"""
import glob
import io
import json
import os
import struct
import sys

import numpy as np
from PIL import Image

RANGE = {
    "ground_paint": (0.5, 0.68),
    "ground_asphalt": (0.05, 0.13),
    "ground_paver": (0.15, 0.45),
    "ground_gutter": (0.15, 0.45),
    "ground_kerb": (0.15, 0.45),
}


def lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def albedos(path):
    b = open(path, "rb").read()
    n = struct.unpack_from("<I", b, 12)[0]
    j = json.loads(b[20:20 + n])
    o = 20 + n
    B = b[o + 8:o + 8 + struct.unpack_from("<I", b, o)[0]]
    out = {}
    for m in j.get("materials", []):
        name = m.get("name", "")
        if name not in RANGE:
            continue
        pbr = m.get("pbrMetallicRoughness", {})
        factor = np.array((pbr.get("baseColorFactor") or [1, 1, 1, 1])[:3], float)
        tint = np.array((m.get("extras") or {}).get("tint") or [1, 1, 1], float)
        tex = pbr.get("baseColorTexture")
        mean = np.ones(3)
        if tex is not None:
            t = j["textures"][tex["index"]]
            src = t.get("source")
            if src is None:
                src = next(iter(t.get("extensions", {}).values()))["source"]
            im = j["images"][src]
            v = j["bufferViews"][im["bufferView"]]
            a = np.asarray(Image.open(io.BytesIO(B[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])).convert("RGB"), float) / 255
            mean = lin(a).reshape(-1, 3).mean(0)
        out[name] = float((mean * factor * tint) @ np.array([0.2126, 0.7152, 0.0722]))
        out["_tint:" + name] = tint
    return out


def source_tints(city):
    """The ground's tints as the Scramble's level gives them (cities/<city>/hero.py materials(), which the other levels
    take theirs from): a model built from them is held too, before it is built again"""
    import re
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "cities", city, "hero.py")
    if not os.path.exists(p):
        return {}
    src = open(p).read()
    return {m.group(1): np.array([float(x) for x in m.group(2).split(",")]) for m in re.finditer(r'"(ground_\w+)": \{[^}]*?"tint": \(([^)]*)\)', src)}


def main():
    city = sys.argv[sys.argv.index("--city") + 1] if "--city" in sys.argv else "shibuya"
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "data", city, "hero")
    bad, seen, src = [], [], source_tints(city)
    for f in sorted(glob.glob(os.path.join(root, "*.glb"))):
        al = albedos(f)
        if os.path.basename(f) == "scramble.glb":   # (the level hero.py builds: its tints as the source has them now)
            for name, t in src.items():
                if name in RANGE and name in al and al["_tint:" + name].max() > 0:
                    a = al[name] * float(t.mean() / al["_tint:" + name].mean())
                    lo, hi = RANGE[name]
                    if not lo <= a <= hi:
                        bad.append(f"cities/{city}/hero.py {name}: its tint ({", ".join(f"{x:g}" for x in t)}) gives {a:.2f} of the light back, outside {lo} to {hi}")
        for name, a in al.items():
            if name.startswith("_"):
                continue
            lo, hi = RANGE[name]
            seen.append(f"{os.path.basename(f)[:-4]} {name[7:]} {a:.2f}")
            if not lo <= a <= hi:
                bad.append(f"{os.path.basename(f)} {name}: {a:.2f} of the light back, outside {lo} to {hi}")
    if bad:
        for x in bad:
            print(f"FAIL the hero ground's albedo: {x} (tools/hero_albedo.py RANGE; the level's materials() in cities/{city}/hero*.py)")
        sys.exit(1)
    print(f"ok   the hero ground at the light it sends back: {', '.join(seen)}")


if __name__ == "__main__":
    main()
