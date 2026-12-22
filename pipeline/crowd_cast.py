"""The far crowd built from the scanned cast (issue 475).

    python pipeline/crowd_cast.py            # -> web/assets/people/crowd_cast.glb, people.json "crowd_cast"
    python pipeline/crowd_cast.py --check    # exit 1 if a live city's cast member has no far copy

The nearest walkers are the NPCs' Rocketbox cast (web/game/people.js crowdRenderer, "real"); everyone further
off was an instanced low-detail doll recoloured from a palette (crowd.glb), and across a street a doll read as a
different kind of person from the scanned one beside it. This file holds a far copy of each cast member instead,
drawn instanced as the dolls were, so a walker is the same person, the same height and the same clothes on both
sides of the step:

- the geometry: the avatar stood in the first frame of Idle_Neutral and simplified to about TRIANGLES triangles before the hair cards are doubled
  (the dolls are 1,350 to 2,250), its texture seams, picture borders and swung body parts kept
  (pipeline/crowd_cast.mjs, meshoptimizer's simplifier). The hair cards are lit as one head of hair and drawn
  from both sides, as people.js roundHair does for the near walker.
- each corner's limb (_PART) and its share of it and of the limb below the knee (_PARTW), from its skin weights: the
  shader (people.js crowdPose, OE_PARTW) turns it by that share of the limb's angle, so nothing tears where a limb
  meets the body (a coat's hem on a thigh, a cuff on the arm holding an umbrella up).
- a coarser copy of each (<name>~coarse, about 300 to 370 triangles, COARSE), which people.js draws past its COARSE_M
  (60 m) on the same picture: the body simplified across its seams (meshoptimizer's Permissive), the head's seams kept,
  and the largest of the hair cards (issue 61).
- the picture: the avatar's own colour maps, the body's at BODY px and the head's and hair cards' at HEAD px, laid
  out in one CELL picture a character (WebP, the hair cards' cut-out in its alpha), the cards' tone matched to
  the hair painted on the head under them (people.js matchHair). A walker 30 m off is about 55 px tall on a
  desktop or a phone, so the body's picture has two texels a pixel there; no normal map (its relief is finer
  than a pixel at that range).
- the cast: every NPC the live cities name in everyday clothes, as game.js realCast chooses them (uniforms and
  work clothes stay with the NPCs). A city that comes back off the parked list: run this again.

Reads the NPC files blender/build_people.py --npcs wrote (no Blender needed); build_people.py --npcs runs it last.
The file is meshopt-compressed (pipeline/meshopt_glb.mjs), as every shared model is.
"""
import io
import json
import os
import re
import struct
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PEOPLE = os.path.join(ROOT, "web", "assets", "people")
TRIANGLES = 940
# the least share of its hair cards a copy keeps, the largest of them (crowd_cast.mjs largestCards): under a fifth, where the
# simplifier alone stops, short spiked hair kept 1,480 triangles of cards on a copy of 2,700, on a head a dozen points tall
CARDS = 0.17
# the most the copy's body and head may move from the avatar's as they are simplified, as a share of its size (3.5 cm of
# a person). The simplifier stops at TRIANGLES or here, whichever comes first. Allowed 0.2 (35 cm), as the hair cards are,
# a dress over bare legs could not be brought down to its share without the legs and the arms: R_Female_Adult_11's copy
# came out at 0.196 with neither, a dark dress standing on two boots, and the rest of the cast at 0.02 to 0.06, a jacket's
# hem and the hands a few centimetres from where the whole figure has them (tools/far_tone.js: at 0.03 a hip still read
# 20 to 25 levels darker far off; at 0.02 every band is within 12). A quarter more triangles in the copies than at 0.06
SHAPE = 0.02
# the coarser copy past COARSE_M (people.js crowdRenderer): a walker 60 m off is about 35 px tall on a phone, and its 1,000 to
# 1,400 triangles were one for every three pixels (issue 61). The simplifier's error is let up to half the figure's size, and
# the hair cards, loose quads it cannot merge, are cut to the largest of them (crowd_cast.mjs largestCards)
COARSE = (270, 0.5, 0.06)          # target triangles, error, the hair cards' least share
BODY, HEAD = 128, 64
PICTURE = "linear, gutter filled"   # (how the pictures are made: far_copy, shrink and fill_gutter; --check holds a build made before)
CELL = (BODY, BODY + HEAD)          # w, h: the body over the head and the hair cards side by side
HANDS = 1.6   # (how far a body's bare skin may be from the face over it: 2.2 and 2.6 under the faces it was not matched to, L80)
KEEP = 204   # (as blender/build_people.py KEEP)
HIGH_CAST = 20   # (as web/game/game.js HIGH_CAST)
UNIFORM = re.compile(r"Police|Pilot|Security|Construction|Delivery|Gardener|Worker|Nurse|Chef")   # (as game.js realCast)


def live_cities():
    idx = json.load(open(os.path.join(ROOT, "cities", "index.json"), encoding="utf-8"))
    parked = set(idx.get("parked", []))
    return [c["id"] for c in idx["cities"] if c.get("status") == "live" and c["id"] not in parked]


def cast(info):
    """The NPCs the live cities' crowds draw their near walkers from (game.js realCast: a city's own and the
    casts game.crowd.real_from names)."""
    want = set()
    for cid in live_cities():
        g = json.load(open(os.path.join(ROOT, "cities", cid, "city.json"), encoding="utf-8")).get("game", {})
        want |= {cid, *g.get("crowd", {}).get("real_from", [])}
    npcs = info["npcs"]["characters"]
    names = {n for n, c in npcs.items() if set(c.get("cities", [])) & want and not UNIFORM.search(n)}
    # ... or the cast a map names for its streets (game.crowd.cast: as many of each sex as the desktop draws, HIGH_CAST),
    # leaving out, as game.js realCast does, whoever wears a face Kagami wears (people.json "heroes") or is one of the
    # people the story names
    face = lambda c: c.get("head") or c.get("avatar")
    kagami = {face(h) for h in info.get("heroes", {}).get("characters", {}).values()}
    named = set()
    for cid in live_cities():
        g = json.load(open(os.path.join(ROOT, "cities", cid, "city.json"), encoding="utf-8")).get("game", {})
        cc = g.get("crowd", {}).get("cast")
        if cc:
            story = set(re.findall(r'"character": "([^"]+)"', json.dumps(g.get("story", {}))))
            walks = [n for n in cc.get("f", []) + cc.get("m", []) if n in npcs and face(npcs[n]) not in kagami and n not in story]
            named |= set([n for n in walks if npcs[n]["sex"] == "f"][:HIGH_CAST // 2]) | set([n for n in walks if npcs[n]["sex"] != "f"][:HIGH_CAST // 2])
    return sorted((named if named else names) & set(npcs))


def glb_parts(path):
    data = open(path, "rb").read()
    jl = struct.unpack("<I", data[12:16])[0]
    j = json.loads(data[20:20 + jl])
    off = 20 + jl
    bl = struct.unpack("<I", data[off:off + 4])[0]
    return j, data[off + 8:off + 8 + bl]


def images(path):
    """Each material's colour map, by material name (images are never meshopt-encoded)."""
    j, b = glb_parts(path)
    out = {}
    for m in j["materials"]:
        t = m.get("pbrMetallicRoughness", {}).get("baseColorTexture")
        if not t:
            continue
        tex = j["textures"][t["index"]]
        src = tex.get("source", tex.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))
        v = j["bufferViews"][j["images"][src]["bufferView"]]
        out[m["name"]] = Image.open(io.BytesIO(b[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])).convert("RGBA")
    return out


def lum(c):
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]


def sample(im, uv):
    a = np.asarray(im, dtype=np.float32) / 255
    h, w = a.shape[:2]
    x = np.clip((uv[:, 0] % 1) * w, 0, w - 1).astype(int)
    y = np.clip((uv[:, 1] % 1) * h, 0, h - 1).astype(int)
    return a[y, x]


def to_linear(a):
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def to_srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


def islands(size, uv, idx):
    """The texels a picture's triangles cover (its UV islands), at the picture's size."""
    w, h = size
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    U = np.clip(uv, 0, 1) * (w, h)
    for t in idx:
        d.polygon([tuple(U[k]) for k in t], fill=255)
    return np.asarray(m) > 0


def fill_gutter(c, known):
    """The texels outside the islands given the colour of the islands nearest them (push-pull: each level of a pyramid
    of the known texels' mean fills the holes of the one above it). c: h x w x n, linear; known: h x w bool."""
    levels = [(c * known[..., None], known.astype(np.float64))]
    while min(levels[-1][1].shape) > 1:
        cs, ws = levels[-1]
        h, w = ws.shape
        ph, pw = h % 2, w % 2
        if ph or pw:
            cs = np.pad(cs, ((0, ph), (0, pw), (0, 0)))
            ws = np.pad(ws, ((0, ph), (0, pw)))
        levels.append((cs[0::2, 0::2] + cs[1::2, 0::2] + cs[0::2, 1::2] + cs[1::2, 1::2], ws[0::2, 0::2] + ws[1::2, 0::2] + ws[0::2, 1::2] + ws[1::2, 1::2]))
    cs, ws = levels[-1]
    col = cs / np.maximum(ws, 1e-9)[..., None]
    for cs, ws in reversed(levels[:-1]):
        h, w = ws.shape
        up = np.repeat(np.repeat(col, 2, 0), 2, 1)[:h, :w]
        col = np.where(ws[..., None] > 0, cs / np.maximum(ws, 1e-9)[..., None], up)
    return np.where(known[..., None], c, col)


def shrink(a, size):
    """A picture made smaller in linear light (a: h x w x 4 in 0..1, colour in sRGB, alpha linear): the mean of a cloth's
    light and dark texels as the GPU's own filtering takes it. Made smaller in sRGB the mean comes out darker, the
    more so the more the cloth's texels differ (a weave, a print, the folds painted into it)."""
    lin = np.concatenate([to_linear(a[..., :3]), a[..., 3:]], 2).astype(np.float32)
    out = np.stack([np.asarray(Image.fromarray(lin[..., k], "F").resize(size, Image.LANCZOS)) for k in range(4)], 2)
    out = np.clip(out, 0, 1)
    out[..., :3] = to_srgb(out[..., :3])
    return Image.fromarray(np.round(out * 255).astype(np.uint8), "RGBA")


def facing(P, N, I):
    """Each triangle wound to face the way its corners' normals do. The avatar is wound as its normals face (all of it),
    but the simplifier's collapses fold some of what it keeps over (a skirt's front, a leg under a hem, a collar: 2 to 15%
    of a body's area): a triangle that faces in while its normals face out. The near walker is drawn from both sides
    (the avatars' materials are double-sided) and the far copy from its front only, as a closed figure is, so a folded
    triangle was culled where it faced the camera and drawn where it faced away: the far copy showed the inside of its
    own back, lit from behind, through its front, darker in the same hue, and a dress with no legs under it
    (tools/far_tone.js, R_Female_Adult_11)."""
    fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    flip = (fn * N[I].sum(1)).sum(1) < 0
    I = I.copy()
    I[flip] = I[flip][:, [0, 2, 1]]
    return I


def wound_against(P, N, I):
    """The share of a mesh's area wound against its normals (facing, above; pipeline/crowd_cast.py --check)."""
    fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    a = np.linalg.norm(fn, axis=1)
    return float(a[(fn * N[I].sum(1)).sum(1) < 0].sum() / max(a.sum(), 1e-12))


def skin_like(c):   # (sRGB texels in 0..1; as blender/build_people.py skin_like)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    return (r > g) & (g > b) & (r - b > 0.06) & (r > 0.2) & (r < 0.97)


def tones(ims):
    """The middle colour, linear, of a character's face, of the skin its body bares (its picture's mask; none: gloves or a
    build before the mask) and of its hair cards: what tells whether a hand belongs to the face over it (--check), and
    what the page takes a body's skin to when it wears another of the cast's heads (people.js, "Heads worn in turn")."""
    out = {}
    for m, im in ims.items():
        a = np.asarray(im, dtype=np.float32) / 255
        lin = to_linear(a[..., :3])
        if m.endswith("_head"):
            sel = skin_like(a) & (lum(a) > 0.12)
            if sel.any():   # (brown hair passes for a dark skin: the face is the light of what is left)
                sel &= lum(a) > 0.55 * np.percentile(lum(a)[sel], 90)
            key = "face"
            dark = ~skin_like(a) & (lum(a) < 0.3) & (lum(a) > 0.01)   # (a head with no cards: the hair painted on it)
            if dark.sum() > 300:
                out.setdefault("hair", [round(float(v), 4) for v in np.median(lin[dark], 0)])
        elif m.endswith("_body"):
            sel, key = np.abs(a[..., 3] * 255 - KEEP) < 8, "skin"
        elif m.endswith("_opacity"):
            sel, key = a[..., 3] > 0.5, "hair"
        else:
            continue
        if sel.sum() > 60:
            out[key] = [round(float(v), 4) for v in np.median(lin[sel], 0)]
    return out


def hair_shape(P):
    """A head of hair's outline as it is seen going away: how far under the crown it hangs behind the neck, how far back it
    stands, how wide, and how wide at the neck (loose hair or a bob against hair tied back), metres (P: the hair's own corners in the far copy, its cards' and those of the head whose picture is hair and not skin)."""
    top = P[:, 1].max()
    back = P[P[:, 2] < np.median(P[:, 2])]
    return [round(float(top - np.percentile(back[:, 1], 1)), 3), round(float(-np.percentile(P[:, 2], 1)), 3),
            round(float(np.percentile(np.abs(P[:, 0]), 99)), 3), round(float(np.abs(P[P[:, 1] < top - 0.22, 0]).max(initial=0)), 3)]


def far_copy(name, sex, coarse=False):
    g = json.loads(subprocess.run(["node", os.path.join(ROOT, "pipeline", "crowd_cast.mjs"), os.path.join(PEOPLE, f"{name}.glb"),
                                   os.path.join(PEOPLE, f"R_clips_{sex}.glb"), *map(str, COARSE if coarse else (TRIANGLES, 0.2, CARDS, SHAPE))],
                                  check=True, capture_output=True, text=True).stdout)
    ims = images(os.path.join(PEOPLE, f"{name}.glb"))
    by = {p["kind"]: p for p in g["parts"]}
    cell = Image.new("RGBA", CELL, (0, 0, 0, 255))
    # (rect: x, y, w, h in the cell's pixels)
    rects = {"body": (0, 0, BODY, BODY), "head": (0, BODY, HEAD, HEAD), "hair": (HEAD, BODY, HEAD, HEAD)}
    top = {}
    pos, nrm, uv, part, pw, idx, worn, moved, hairy = [], [], [], [], [], [], [], [], []
    # a body whose picture marks its skin in its alpha (build_people.py skin_mask: KEEP, cloth 255) carries the mark into
    # the cell, where the head and the hair are marked too: the crowd's change of clothes leaves all three as they are
    # (people.js DRESS). The cards' cut-out stays under the cut-off (0.4) where it was under half.
    masked = "body" in by and np.asarray(ims[by["body"]["material"]])[..., 3].min() < 255
    for kind in ("body", "head", "hair"):
        p = by.get(kind)
        if not p:
            continue
        x0, y0, w, h = rects[kind]
        src = ims[p["material"]]
        P = np.array(p["pos"], np.float32).reshape(-1, 3)
        N = np.array(p["nrm"], np.float32).reshape(-1, 3)
        U = np.array(p["uv"], np.float32).reshape(-1, 2)
        I = facing(P, N, np.array(p["idx"], np.int64).reshape(-1, 3))
        if kind == "hair":
            # the cards' tone against the hair painted on the head under them (people.js matchHair), and the cut-out's
            # hidden texels in the cards' own mean colour, so the smaller pictures' edges don't darken
            a = np.asarray(src, dtype=np.float32) / 255
            opaque = a[..., 3] > 0.5
            mean = a[opaque][:, :3].mean(0) if opaque.any() else np.array([0.1, 0.08, 0.07])
            hp = by.get("head")
            if hp:
                HP = np.array(hp["pos"], np.float32).reshape(-1, 3)
                HU = np.array(hp["uv"], np.float32).reshape(-1, 2)
                c = sample(src, U)
                sel = c[:, 3] > 0.5
                if sel.sum() >= 12:
                    near = np.argmin(((P[sel][:, None, :] - HP[None, :, :]) ** 2).sum(2), 1)
                    under = sample(ims[hp["material"]], HU[near])
                    k = float(lum(under[:, :3].sum(0)) / max(1e-4, lum(c[sel][:, :3].sum(0))))
                    if not 0.8 < k < 1.2:
                        a[..., :3] *= min(1.6, max(0.7, k))
                        mean *= min(1.6, max(0.7, k))
            # (and the hidden texels given the colour of the cards nearest them, as the body's gutter is, below)
            a[..., :3] = to_srgb(fill_gutter(to_linear(a[..., :3]), opaque & islands(src.size, U, I)) if opaque.any() else np.broadcast_to(mean, a[..., :3].shape))
            if masked:
                a[..., 3] *= KEEP / 255
            # lit as one head of hair: every normal out from the middle of the cards; both sides drawn
            mid = (P.min(0) + P.max(0)) / 2
            N = (P - mid) / np.maximum(1e-6, np.linalg.norm(P - mid, axis=1, keepdims=True))
            I = np.concatenate([I, I[:, [0, 2, 1]]])
        else:
            # The gutter between a picture's UV islands (the texels no triangle shows: black, or a darker tone than the
            # cloth) filled from the islands, before the picture is made smaller. A 1,024 px picture made 128 px (and 64 px
            # on a phone, people.js) mixes some 16 texels across into each of the far copy's, and the gutter's dark ran into
            # every island's edge: a sleeve, a strap or a collar, mostly edge, was drawn darker far off than near, and the
            # whole figure a few to 25 levels darker in the same hue (tools/far_tone.py). The same mixing goes on in the
            # GPU's smaller mip levels as the copy goes away
            a = np.asarray(src, dtype=np.float32) / 255
            if not (masked and kind == "body"):
                a[..., 3] = (KEEP if masked else 255) / 255
            known = islands(src.size, U, I)
            a = np.concatenate([to_srgb(fill_gutter(to_linear(a[..., :3]), known)), fill_gutter(a[..., 3:], known)], 2)
        cell.paste(shrink(a, (w, h)), (x0, y0))
        if kind != "hair":   # (the hair cards are drawn from both sides: crowd_cast doubles them)
            worn.append(wound_against(P, N, I))
            moved.append(p["error"])
        base = sum(len(q) for q in pos)
        if kind != "body":
            hairy.append(P if kind == "hair" else P[lum(sample(src, U)[:, :3]) < 0.2 if lum(sample(src, U)[:, :3]).min() < 0.1 else ~skin_like(sample(src, U)[:, :3])])
        top[kind] = float(P[:, 1].max())
        pos.append(P); nrm.append(N); part.append(np.array(p["part"], np.uint8)); pw.append(np.array(p["pw"], np.float32).reshape(-1, 2)); idx.append(I + base)
        uv.append(np.stack([(x0 + np.clip(U[:, 0], 0, 1) * w) / CELL[0], (y0 + np.clip(U[:, 1], 0, 1) * h) / CELL[1]], 1))
    return {"pos": np.concatenate(pos), "nrm": np.concatenate(nrm), "uv": np.concatenate(uv), "part": np.concatenate(part), "pw": np.concatenate(pw),
            "head": hair_shape(np.concatenate(hairy)), "hood": bool(top["body"] > max(top.get("head", 0), top.get("hair", 0)) - 0.05), "tone": tones(ims),
            "idx": np.concatenate(idx), "pivots": {**g["pivots"], **({"mask": 1} if masked else {})}, "cell": cell,
            "against": max(worn or [0]), "moved": max(moved or [0])}


class GLB:
    def __init__(self):
        self.bin, self.views, self.acc = bytearray(), [], []

    def add(self, arr, ctype, typ, target=None, normalized=False, minmax=False, stride=None):
        arr = np.ascontiguousarray(arr)
        self.bin.extend(b"\0" * (-len(self.bin) % 4))
        v = {"buffer": 0, "byteOffset": len(self.bin), "byteLength": arr.nbytes}
        if target:
            v["target"] = target
        if stride:
            v["byteStride"] = stride
        self.views.append(v)
        self.bin.extend(arr.tobytes())
        n = len(arr) if stride is None else arr.nbytes // stride
        a = {"bufferView": len(self.views) - 1, "componentType": ctype, "count": n, "type": typ}
        if normalized:
            a["normalized"] = True
        if minmax:
            a["min"], a["max"] = arr.min(0).tolist(), arr.max(0).tolist()
        self.acc.append(a)
        return len(self.acc) - 1

    def image(self, im):
        b = io.BytesIO()
        im.save(b, "WEBP", quality=88, method=6, exact=True)
        self.bin.extend(b"\0" * (-len(self.bin) % 4))
        self.views.append({"buffer": 0, "byteOffset": len(self.bin), "byteLength": len(b.getvalue())})
        self.bin.extend(b.getvalue())
        return len(self.views) - 1

    def write(self, path, doc):
        self.bin.extend(b"\0" * (-len(self.bin) % 4))
        doc.update(bufferViews=self.views, accessors=self.acc, buffers=[{"byteLength": len(self.bin)}])
        js = json.dumps(doc, separators=(",", ":")).encode()
        js += b" " * (-len(js) % 4)
        with open(path, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(self.bin)))
            f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js)
            f.write(struct.pack("<II", len(self.bin), 0x004E4942)); f.write(self.bin)


def main():
    path = os.path.join(PEOPLE, "people.json")
    info = json.load(open(path, encoding="utf-8"))
    names = cast(info)
    if "--check" in sys.argv:   # (tools/check.sh: a cast member with no far copy is drawn as a doll far off)
        have = set(info.get("crowd_cast", {}).get("characters", {}))
        if set(names) - have or not os.path.exists(os.path.join(PEOPLE, "crowd_cast.glb")):
            print(f"FAIL crowd_cast.glb has no far copy of {sorted(set(names) - have)}: python3 pipeline/crowd_cast.py")
            return 1
        # (and each copy wound as its normals face, the coarser one too: facing, above. Drawn from its front only, a
        # triangle folded over by the simplifier is a hole onto the inside of the copy's own back)
        cc = info.get("crowd_cast", {})
        chars = cc.get("characters", {})
        bad = {n: c.get("wound_against") for n, c in chars.items() if c.get("wound_against") is None or c["wound_against"] > 0.001}
        # (and none of the copies' bodies moved further from the avatar than SHAPE: a limb simplified away)
        far = {n: c.get("shape_error") for n, c in chars.items() if c.get("shape_error") is None or c["shape_error"] > SHAPE * 1.01}
        # (and the skin each bares in the tone of the face over it, linear, within HANDS: blender/build_people.py match_skin)
        off = {n: round(lum(np.array(c["tone"]["skin"])) / lum(np.array(c["tone"]["face"])), 2) for n, c in chars.items() if {"skin", "face"} <= set(c.get("tone", {}))}
        off = {n: k for n, k in off.items() if not 1 / HANDS < k < HANDS}
        if off or any("tone" not in c for c in chars.values()):
            print(f"FAIL crowd_cast.glb: hands not in their face's tone {off or '(not measured: an index made before)'}: blender/build_people.py match_skin, then python3 pipeline/crowd_cast.py")
            return 1
        if bad or far or cc.get("picture") != PICTURE:
            why = (f"copies wound against their normals (share of area) {bad}" if bad else f"copies whose body moved more than {SHAPE} of their size {far}" if far
                   else "its pictures made before the gutter was filled and shrunk in linear light")
            print(f"FAIL crowd_cast.glb: {why}: python3 pipeline/crowd_cast.py")
            return 1
        print(f"ok   far crowd: a copy of each of the {len(names)} cast members (crowd_cast.glb), each wound as its normals face and within {SHAPE} of its avatar's shape, its picture shrunk in linear light")
        return 0
    glb, nodes, meshes, mats, texs, imgs, chars = GLB(), [], [], [], [], [], {}
    for name in names:
        c = info["npcs"]["characters"][name]
        f, g = far_copy(name, c["sex"]), far_copy(name, c["sex"], coarse=True)
        imgs.append({"bufferView": glb.image(f["cell"]), "mimeType": "image/webp", "name": name})
        texs.append({"sampler": 0, "extensions": {"EXT_texture_webp": {"source": len(imgs) - 1}}})
        mats.append({"name": name, "pbrMetallicRoughness": {"baseColorTexture": {"index": len(texs) - 1}, "metallicFactor": 0, "roughnessFactor": 0.7},
                     "alphaMode": "MASK", "alphaCutoff": 0.4})
        h = float(f["pos"][:, 1].max())
        # the copy, and its coarser copy (name~coarse) on the same material: its corners keep their places in the one picture
        for mesh_name, m in ((name, f), (name + "~coarse", g)):
            n4 = np.zeros((len(m["nrm"]), 4), np.int8)
            n4[:, :3] = np.round(m["nrm"] * 127)
            p4 = np.zeros((len(m["part"]), 4), np.uint8)
            p4[:, 0] = m["part"]
            # (each corner's share of its limb, and of the limb below the knee: people.js crowdPose, OE_PARTW)
            w4 = np.zeros((len(m["part"]), 4), np.uint8)
            w4[:, :2] = np.round(np.clip(m["pw"], 0, 1) * 255)
            attrs = {"POSITION": glb.add(m["pos"].astype("<f4"), 5126, "VEC3", 34962, minmax=True),
                     "NORMAL": glb.add(n4, 5120, "VEC3", 34962, normalized=True, stride=4),
                     "TEXCOORD_0": glb.add(np.round(m["uv"] * 65535).astype("<u2"), 5123, "VEC2", 34962, normalized=True),
                     "_PART": glb.add(p4, 5121, "SCALAR", 34962, stride=4),
                     "_PARTW": glb.add(w4, 5121, "VEC2", 34962, normalized=True, stride=4)}
            ind = glb.add(m["idx"].astype("<u2").ravel(), 5123, "SCALAR", 34963)
            meshes.append({"name": mesh_name, "primitives": [{"attributes": attrs, "indices": ind, "material": len(mats) - 1}],
                           "extras": {**f["pivots"], "height_m": round(h, 3)}})
            nodes.append({"name": mesh_name, "mesh": len(meshes) - 1, "extras": {**f["pivots"], "height_m": round(h, 3)}})
        chars[name] = {"triangles": len(f["idx"]), "coarse_triangles": len(g["idx"]), "height_m": round(h, 3),
                       "wound_against": round(max(f["against"], g["against"]), 4), "shape_error": round(f["moved"], 4),
                       "hair": f["head"], "tone": f["tone"], **({"hood": True} if f["hood"] else {})}
        print(f"{name:34s} {c['triangles']:6d} -> {len(f['idx']):5d} triangles, {len(g['idx']):4d} coarse, {h:.2f} m")
    out = os.path.join(PEOPLE, "crowd_cast.glb")
    glb.write(out, {"asset": {"version": "2.0", "generator": "open-earth-3d pipeline/crowd_cast.py"},
                    "extensionsUsed": ["EXT_texture_webp"], "extensionsRequired": ["EXT_texture_webp"],
                    "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": meshes,
                    "materials": mats, "textures": texs, "images": imgs,
                    "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}]})
    subprocess.run(["node", os.path.join(ROOT, "pipeline", "meshopt_glb.mjs"), out], check=True)
    info["crowd_cast"] = {
        "note": "The far crowd: a simplified copy of each NPC the live cities' crowds cast, stood in Idle_Neutral, and a coarser one "
                "past people.js COARSE_M (<name>~coarse), with one "
                f"{CELL[0]}x{CELL[1]} picture a character (pipeline/crowd_cast.py; people.js crowdRenderer). Pivots: [height, forward], m.",
        "file": "crowd_cast.glb", "cell": list(CELL), "picture": PICTURE, "characters": chars}
    json.dump(info, open(path, "w", encoding="utf-8"), indent=1)
    print(f"wrote {out} ({os.path.getsize(out) / 1e3:.0f} kB, {len(names)} characters)")


if __name__ == "__main__":
    sys.exit(main())
