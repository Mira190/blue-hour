"""The hero levels' ground at the light it sends back: each ground material's albedo, its picture's mean (linear) times
its tint (the factor hero.js sets from the model's extras, linear), held to the range the real surface has.

From the walk's review (issue 320, December 2026): the crossings' thermoplastic was 0.75 of the light back, linear, and
at dusk the bars returned the street lamps' warmth almost whole and glowed peach against a street the sky had turned
blue. A surface of the ground outside its range fails here, whichever level and whichever step put it there.

    python3 tools/hero_albedo.py [--city shibuya]

RANGE: the ground's materials by the name the levels give them (cities/<city>/hero*.py), linear albedo. Measured
references: road paint (glass-beaded thermoplastic, white) about 0.5 to 0.65; asphalt 0.05 to 0.12 (fresh, dark open
graded) to about 0.18 worn grey; concrete paving 0.2 to 0.45; granite kerbs 0.2 to 0.4; grey stone chippings 0.2 to 0.4.

And every tinted picture of every level at the colour noise it shows (FLECK_MAX, blender/hero_kit.py fleck): a tint that
scales one channel far from the others throws the picture's own noise up with it. The planters' top by the Scramble
was a lawn's picture brought to a grey, 2.7 / 2.1 / 8.1, and read as gravel in pink, green and blue flecks (issue 326).
The Scramble's source is held too: its tint loop's texture and tone, from the picture a built model carries.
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
    "ground_bed": (0.15, 0.45),
}
FLECK_MAX = 0.06   # (as blender/hero_kit.py tint_to refuses: the levels' tinted pictures are 0.043 at most)
W = np.array([0.2126, 0.7152, 0.0722])


def fleck(lin_rgb, tint=(1, 1, 1)):
    """(blender/hero_kit.py fleck: each pixel's colour over its luminance, its spread over the picture)"""
    c = np.asarray(lin_rgb, float).reshape(-1, 3) * np.asarray(tint, float)
    q = c / np.maximum(c @ W, 1e-4)[:, None]
    return float(q.std(0) @ W)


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
        tint = (m.get("extras") or {}).get("tint")
        if name not in RANGE and not tint:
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
            im = Image.open(io.BytesIO(B[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])).convert("RGB")
            mean = lin(np.asarray(im, float) / 255).reshape(-1, 3).mean(0)
            pic = lin(np.asarray(im.resize((256, 256)), float) / 255)
            out["_fleck:" + name] = fleck(pic, tint)
            PICTURES.setdefault(im_name(j["images"][src]), (pic, lin(np.asarray(im.resize((64, 64)), float) / 255).reshape(-1, 3).mean(0)))
        if name in RANGE:
            out[name] = float((mean * factor * tint) @ W)
        out["_tint:" + name] = tint
    return out


PICTURES = {}   # a texture's id -> (its picture at 256, linear; its mean as tint_to takes it), from the models built


def im_name(im):
    return (im.get("name") or "").split("_1K")[0]


def source_loop(city):
    """The Scramble's tint loop as its source has it now: (material, texture id, sRGB tone)"""
    import re
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "cities", city, "hero.py")
    if not os.path.exists(p):
        return []
    src = open(p).read()
    tex = dict(re.findall(r'^    "(\w+)": \("(\w+)", [\d.]+\)', src, re.M))
    return [(m, tex.get(k, k), tuple(int(x) for x in c.split(","))) for m, k, c in
            re.findall(r'\("(\w+)", "(\w+)", \((\d+, \d+, \d+)\)\)', src)]


def drawn_paint():
    """The paint the ground's shader draws on the streets outside the hero levels (web/game/game.js ZEBRA_PAINT: the
    zebras and the lane lines), on a road, as the shader leaves it: its soft knee from 0.28 brings what passes it down by
    0.3 of the excess, at 0.6 of its weight on ground that is not paved. The hero levels' paint and this one are one
    paint, seen from the street and from the air (issue 320)"""
    import re
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "game", "game.js")
    src = open(p).read()
    m = re.search(r"#define ZEBRA_PAINT vec3\(([\d.]+), ([\d.]+), ([\d.]+)\)", src)
    k = re.search(r"if \(L > ([\d.]+)\) diffuseColor\.rgb \*= mix\(1\.0, \(([\d.]+) \+ \(L - ([\d.]+)\) \* ([\d.]+)\) / L, max\(street, zn\) \* mix\(([\d.]+), 1\.0, paved\)\)", src)
    if not m or not k:   # (a rule that cannot find what it holds holds nothing: say so)
        print("FAIL the hero ground's albedo: web/game/game.js has no ZEBRA_PAINT or no ground knee in the form this reads (tools/hero_albedo.py drawn_paint)")
        sys.exit(1)
    L = float(np.array([float(x) for x in m.groups()]) @ W)
    knee, _, _, slope, w = (float(x) for x in k.groups())
    return L * (1 - w * (1 - (knee + (L - knee) * slope) / L)) if L > knee else L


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
            if name.startswith("_fleck:") and a > FLECK_MAX:
                bad.append(f"{os.path.basename(f)} {name[7:]}: its tint {', '.join(f'{x:g}' for x in al['_tint:' + name[7:]])} speckles its picture, {a:.3f} of colour noise over {FLECK_MAX} (issue 326)")
            if name.startswith("_"):
                continue
            lo, hi = RANGE[name]
            seen.append(f"{os.path.basename(f)[:-4]} {name[7:]} {a:.2f}")
            if not lo <= a <= hi:
                bad.append(f"{os.path.basename(f)} {name}: {a:.2f} of the light back, outside {lo} to {hi}")
    for mat, tid, srgb in source_loop(city):
        if tid not in PICTURES:
            continue          # (a picture no model carries yet: tint_to holds it when the level is built)
        pic, mean = PICTURES[tid]
        t = np.round(lin(np.asarray(srgb, float) / 255) / mean, 3)
        f = fleck(pic, t)
        seen.append(f"source {mat[7:] if mat.startswith('ground_') else mat} {tid} noise {f:.3f}")
        if f > FLECK_MAX:
            bad.append(f"cities/{city}/hero.py {mat}: {tid} brought to {srgb} is tinted {', '.join(f'{x:g}' for x in t)} and speckles, {f:.3f} of colour noise over {FLECK_MAX}: take a picture near that colour (issue 326)")
    a = drawn_paint()
    if a is not None:
        seen.append(f"streets paint {a:.2f}")
        lo, hi = RANGE["ground_paint"]
        if not lo <= a <= hi:
            bad.append(f"web/game/game.js ZEBRA_PAINT: the streets' drawn paint gives {a:.2f} of the light back on the road, after "
                       f"the ground's knee, outside {lo} to {hi} (issue 320)")
    if bad:
        for x in bad:
            print(f"FAIL the hero ground's albedo: {x} (tools/hero_albedo.py RANGE; the level's materials() in cities/{city}/hero*.py)")
        sys.exit(1)
    print(f"ok   the hero ground at the light it sends back: {', '.join(seen)}")


if __name__ == "__main__":
    main()
