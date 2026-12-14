"""The hero levels' ground at the light it sends back: each ground material's albedo, its picture's mean (linear) times
its tint (the factor hero.js sets from the model's extras, linear), held to the range the real surface has.

From the walk's review (issue 320, December 2026): the crossings' thermoplastic was 0.75 of the light back, linear, and
at dusk the bars returned the street lamps' warmth almost whole and glowed peach against a street the sky had turned
blue. A surface of the ground outside its range fails here, whichever level and whichever step put it there.

    python3 tools/hero_albedo.py [--city shibuya]

RANGE: the ground's materials by the name the levels give them (cities/<city>/hero*.py), linear albedo. Measured
references: road paint (glass-beaded thermoplastic, white) about 0.5 to 0.65; asphalt 0.05 to 0.12 (fresh, dark open
graded) to about 0.18 worn grey; concrete paving 0.2 to 0.45; granite kerbs 0.2 to 0.4; grey stone chippings 0.2 to 0.4; a dense evergreen ground cover
0.08 to 0.12 (its leaves and the shade between them; from above in sun the orthophoto's average of the same beds reads
near 0.3, lit leaf tops, their gloss and soil mixed).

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
    "ground_bed": (0.07, 0.14),   # (dense evergreen ground cover seen at eye level, not the orthophoto's sunlit average)
}
FLECK_MAX = 0.06   # (as blender/hero_kit.py tint_to refuses: the levels' tinted pictures are 0.043 at most)
W = np.array([0.2126, 0.7152, 0.0722])


def fleck(lin_rgb, tint=(1, 1, 1)):
    """(blender/hero_kit.py fleck: each pixel's colour over its luminance, its spread over the picture)"""
    c = np.asarray(lin_rgb, float).reshape(-1, 3) * np.asarray(tint, float)
    q = c / np.maximum(c @ W, 1e-4)[:, None]
    return float(q.std(0) @ W)


# the ground's tones, as a person reads a surface (issue 326): how far its picture's brightness strays from its mean
# (coefficient of variation) and how far each pixel's hue strays from the picture's own (95th percentile of the largest
# channel's departure from the median chromaticity). A stone or a paving of one family of tones; the planters' granite
# as photographed, its crystals in pinks, greens and blues, was 0.187 and 0.138 and read as speckled gravel from a
# foot's height. Not held: what is laid in colours on purpose (paint, the tactile yellow, a helipad's marks), a lawn,
# and the iron of a grating (its holes are its picture)
SPREAD_CV, SPREAD_HUE = 0.14, 0.1
SPREAD_OF = ("ground_asphalt", "ground_paver", "ground_gutter", "ground_kerb", "ground_sett", "ground_plank", "ground_deck",
             "ground_step", "ground_nosing", "stone_collar", "ground_bed", "ground_lawn")
RECOLOUR = 1.6   # (blender/hero_kit.py RECOLOUR: a tint whose channels' gains part by more is a recolour, drawn by tone())
# the photographs a stone or a paving of the ground may be drawn from as they are: each measured one family of tones.
# Another, or one of these sources set back to its raw photograph, is drawn calmed first (the asphalt in hero.py, the
# granite in blender/hero_kit.py _calm_granite)
# and those used only recoloured: hero_kit.tone draws them in their colour (their tints part past RECOLOUR at every
# colour a level asks of them: the lawn's green photograph brought to the beds' pale grey-green and the roof's dark green)
RECOLOURED = {"Grass004"}
CALM_SOURCES = {"PavingStones136", "Concrete034", "Planks040", "Travertine009", "PavingStones125A", "PavingStones131"}


# a stain on the ground (issue 326: PavingStones136's dark spot, on one slab in sixteen, every 2 m over both levels'
# pavements): a round dark mark a few centimetres across, by the lesser curvature of the brightness (the measure
# blender/hero_kit.py stain_map draws by, at the same scale and threshold)
STAIN, SPOT = 0.10, 5 / 1024


def stain(L):
    from scipy import ndimage
    g = L / max(float(L.mean()), 1e-6)
    sig = max(1.5, SPOT * g.shape[0])
    gy = ndimage.gaussian_filter(g, sig, order=(2, 0), mode="wrap")
    gx = ndimage.gaussian_filter(g, sig, order=(0, 2), mode="wrap")
    gxy = ndimage.gaussian_filter(g, sig, order=(1, 1), mode="wrap")
    tr, det = gx + gy, gx * gy - gxy ** 2
    r = (tr / 2 - np.sqrt(np.maximum(tr ** 2 / 4 - det, 0))) * sig ** 2
    i = np.unravel_index(int(np.argmax(r)), r.shape)
    # (over the picture's own run of marks: a terrazzo's aggregate, every dot as dark as the next, is the material)
    pk = r[(r == ndimage.maximum_filter(r, size=25, mode="wrap")) & (r > 0)]
    level = max(STAIN, 1.5 * float(np.percentile(pk, 99))) if len(pk) else STAIN
    return float(r[i]), (int(i[1]), int(i[0])), level


def spreads(path):
    """{material: (cv, hue spread)} for the ground's stone and paving in a built level"""
    b = open(path, "rb").read()
    n = struct.unpack_from("<I", b, 12)[0]
    j = json.loads(b[20:20 + n])
    o = 20 + n
    B = b[o + 8:o + 8 + struct.unpack_from("<I", b, o)[0]]
    out = {}
    for m in j.get("materials", []):
        name = m.get("name", "")
        tex = (m.get("pbrMetallicRoughness") or {}).get("baseColorTexture")
        if not name.startswith(SPREAD_OF) or tex is None:
            continue
        t = j["textures"][tex["index"]]
        src = t.get("source")
        if src is None:
            src = next(iter(t.get("extensions", {}).values()))["source"]
        v = j["bufferViews"][j["images"][src]["bufferView"]]
        a = np.asarray(Image.open(io.BytesIO(B[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])).convert("RGB"), float) / 255
        # (as it is drawn: the picture under its tint, the factor hero.js sets from the extras, in linear light. Measured
        # without it the beds' lawn passed, whose tint of 2.7, 2.1 and 8.1 made each blade a fleck of colour)
        tint = np.array((m.get("extras") or {}).get("tint") or [1, 1, 1], float)
        if tint.min() > 0 and tint.max() / tint.min() > RECOLOUR:
            out["_recolour:" + name] = [round(float(x), 2) for x in tint]
        a = np.clip(lin(a) * tint, 0, 1)
        stained = stain(a @ np.array([0.2126, 0.7152, 0.0722]))   # (in linear light, as blender/hero_kit.py unstain draws)
        a = np.where(a <= 0.0031308, a * 12.92, 1.055 * np.power(a, 1 / 2.4) - 0.055)
        L = a @ np.array([0.2126, 0.7152, 0.0722])
        cr = a / np.maximum(L[..., None], 1e-3)
        dev = np.abs(cr - np.median(cr.reshape(-1, 3), 0)).max(-1)
        out[name] = (float(L.std() / max(L.mean(), 1e-3)), float(np.percentile(dev, 95)))
        out["_stain:" + name] = stained
    return out


def source_photos(city):
    """The ground's stone and paving as the levels' sources draw them: each material's texture key, and the photograph it
    names (cities/<city>/hero*.py TEX, over blender/hero_kit.py TEXTURES), checked before a level is built again"""
    import re
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    kit = open(os.path.join(here, "blender", "hero_kit.py")).read()
    tids = {m.group(1): m.group(2) for m in re.finditer(r'^\s*"(\w+)": \("([\w]+)", [\d.]+\)', kit, re.M)}
    out = []
    # (and the kit's recolour drawn clean: its stains taken out, as the built levels are measured for)
    m = re.search(r"def toned_texture\(.*?\n(?=def )", kit, re.S)
    if not m or not re.search(r"^\s+g = unstain\(g\)", m.group(0), re.M):
        out.append("blender/hero_kit.py toned_texture: drawn without unstain, the photograph's stains kept (PavingStones136's spot, issue 326)")
    for p in sorted(glob.glob(os.path.join(here, "cities", city, "hero*.py"))):
        src = open(p).read()
        for m in re.finditer(r'\["tint"\] = K\.tint_to\(', src):
            out.append(f"{os.path.relpath(p, here)} line {src[:m.start()].count(chr(10)) + 1}: a material's tone set by tint_to, which multiplies each channel alone; hero_kit.tone draws a recolour instead")
        own = {m.group(1): m.group(2) for m in re.finditer(r'^\s*"(\w+)": \("([\w]+)", [\d.]+\)', src, re.M)}
        for m in re.finditer(r'"((?:ground_|stone_)\w+)": \{"tex": "(\w+)"', src):
            name, key = m.group(1), m.group(2)
            if not name.startswith(SPREAD_OF):
                continue
            tid = own.get(key) or tids.get(key)
            if tid and not (tid.startswith(("OE", "drawn_")) or tid in CALM_SOURCES or tid in RECOLOURED):
                out.append(f"{os.path.relpath(p, here)} {name}: drawn from {tid} as photographed, not measured calm (CALM_SOURCES) nor drawn calmed")
    return out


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
    tones = []
    for f in sorted(glob.glob(os.path.join(root, "*.glb"))):
        for name, v in spreads(f).items():
            if name.startswith("_stain:"):
                if v[0] > v[2]:
                    bad.append(f"{os.path.basename(f)} {name[7:]}: a stain on the ground, a round dark mark of strength {v[0]:.3f} (over {v[2]:.3f}, the picture's own marks) at {v[1][0]}, {v[1][1]} of its picture (blender/hero_kit.py unstain)")
                continue
            if name.startswith("_recolour:"):
                bad.append(f"{os.path.basename(f)} {name[10:]}: tinted by {v}, its channels' gains parted past {RECOLOUR}: a recolour by tint, each blade or grain a fleck (blender/hero_kit.py tone)")
                continue
            cv, hue = v
            tones.append(f"{os.path.basename(f)[:-4]} {name} {cv:.2f}/{hue:.2f}")
            if cv > SPREAD_CV or hue > SPREAD_HUE:
                bad.append(f"{os.path.basename(f)} {name}: its tones spread {cv:.3f} in brightness and {hue:.3f} in hue, over {SPREAD_CV} and {SPREAD_HUE}: a surface in a jumble of tones")
    bad += source_photos(city)
    if bad:
        for x in bad:
            print(f"FAIL the hero ground's albedo: {x} (tools/hero_albedo.py RANGE; the level's materials() in cities/{city}/hero*.py)")
        sys.exit(1)
    print(f"ok   the hero ground at the light it sends back: {', '.join(seen)}; its stone and paving of one family of tones ({len(tones)} surfaces, brightness and hue spread at most {SPREAD_CV} and {SPREAD_HUE})")


if __name__ == "__main__":
    main()
