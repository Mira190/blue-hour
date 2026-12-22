"""The Scramble, the Shibuya map's hero level (blender/build_hero.py --city shibuya; docs/HERO.md).

Why here: the game opens on Hachiko Square at the Scramble's south-east corner, looking across the
diagonal to QFRONT. The hundred metres round that spot are the most photographed junction there is, and
almost all of what a player sees of it from eye level is ground: the square's blocks in the foreground,
then the asphalt with its worn bars, then the kerbs and what stands on them.

What is built, over the city's own ground and landmarks (cities/shibuya/scramble.py keeps the fronts,
the entrances, the tracks and Hachiko himself):

  * the carriageways as one asphalt surface on the game's road bands, with the concrete gutter Japanese
    streets have along each kerb, flush granite kerbs, manholes and gully grates; clean and of one tone
    (AGENTS.md, "The bar": the ground is never aged);
  * the paint, in a thermoplastic of its own: the five crosswalks at their measured places
    (scramble.CROSSWALKS, off GSI's aerial photo), stop lines, the diamonds before them, centre lines;
  * the pavements in grey blocks and Hachiko Square in red-brown concrete blocks, the yellow tactile blocks along
    the lines OpenStreetMap maps, with their bars and domes in relief;
  * on the kerbs: the white guard pipes between the crosswalks, tall steel lamp posts whose light is
    baked into everything here, tree grates round the trees that stand in the paving.

Nothing is built under a building, in a stair well or beyond 100 m of the junction: from the spawn and
from each corner of the crossing the fronts close the view before that.
"""
import importlib.util
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
sys.path.insert(0, os.path.join(ROOT, "blender"))

sys.path.insert(0, HERE)
import scramble_tex as hero_tex  # noqa: E402
sys.path.remove(HERE)
import hero_open as HP  # noqa: E402
import hero_parts as PT  # noqa: E402
from hero_open import unit  # noqa: E402

ID = "scramble"
CENTRE = (368.0, -1002.0)
R = 100.0
UP = np.array([0.0, 0.0, 1.0])
LIFT = 0.04                       # the asphalt over the game's ground (docs/HERO.md: paving 4 cm over it)
PAINT = LIFT + 0.012
GUTTER_M = 0.5                    # the concrete gutter along a kerb (街渠: 50 cm is the common section)
KERB_M = 0.18
PLAZA = (369.0, -1080.0, 416.0, -1009.5)   # Hachiko Square: west, south, east, north (red-brown blocks; the rest is grey)

TEX = {
    "road": ("OEAsphalt031e", 3.2),     # Asphalt031, its aggregate calmed and neutral (drawn here: asphalt_texture)
    "paver": ("PavingStones136", 2.0),  # grey interlocking blocks: the pavements
    "tile": ("Tiles036", 0.9),          # small square facing tiles, the skin of Japan's mixed-use buildings
    "dark": ("Tiles138", 1.6),          # dark stone at a shop front's foot
    "conc": ("Concrete034", 3.0),       # gutters
    "granite": ("Granite005A", 1.5),    # kerbs
    "paint": ("OEPaint002", 2.4),       # thermoplastic road paint (drawn here)
    "tact_bar": ("OETactileBar", 0.3),  # a 30 cm guide block: four bars (drawn here, JIS T 9251's pattern)
    "tact_dot": ("OETactileDot", 0.3),  # a 30 cm warning block: five by five domes
    "grass": ("Grass004", 2.6),         # a bed's clipped lawn (issue 213)
    "gravel": ("Gravel023", 2.0),       # a planter's top: grey stone chippings (issue 326)
}


def materials():
    return {
        "ground_asphalt": {"tex": "road", "tint": (0.5, 0.5, 0.5), "bump": 0.9},
        "ground_gutter": {"tex": "conc", "tint": (0.62, 0.61, 0.59), "maps": "cn"},
        "ground_kerb": {"tex": "granite", "tint": (0.7, 0.69, 0.68), "maps": "cn"},
        # (thermoplastic white with its beads is about 0.6 of the light back, linear: its texture is 0.82 and this tint
        # multiplies it in the page (hero.js, linear). At 0.92 it was 0.75: at dusk the bars returned the street lamps'
        # warmth almost whole and glowed peach against a street the sky had turned blue (issue 320). The asphalt under
        # them is 0.19 x 0.5, 0.09: in the range of a dark open-graded road, and kept. tools/hero_albedo.py holds both)
        "ground_paint": {"tex": "paint", "tint": (0.73, 0.73, 0.715)},
        "ground_paver": {"tex": "paver", "tint": (0.7, 0.7, 0.7)},
        "ground_bed": {"tex": "gravel"},  # a planter's top, grey chippings (its tone below; issue 326)
        "ground_sett": {"tex": "plaza"},                 # Hachiko Square's blocks, drawn in their own colour (scramble_tex.plaza)
        "ground_tact_bar": {"tex": "tact_bar", "maps": "cn", "rough": 0.7},
        "ground_tact_dot": {"tex": "tact_dot", "maps": "cn", "rough": 0.7},
        "ground_iron": {"map": "atlas", "rough": 0.5, "metal": 0.7},
        "metal_guard": {"color": (0.78, 0.78, 0.76), "rough": 0.42, "metal": 0.3},
        "metal_pole": {"color": (0.5, 0.51, 0.52), "rough": 0.38, "metal": 0.85},
        "metal_dark": {"color": (0.03, 0.032, 0.035), "rough": 0.5, "metal": 0.7},
        "lamp_head": {"color": (0.95, 0.97, 1.0), "emissive": (1.0, 0.93, 0.82), "glow": 2.4},
        # the fronts: facing in three close tones, dark stone at the foot, aluminium frames
        "wall_white": {"tex": "tile", "maps": "cn", "rough": 0.42},
        "wall_cream": {"tex": "tile", "maps": "cn", "rough": 0.45},
        "wall_grey": {"tex": "clad", "maps": "cn", "rough": 0.55},                     # grey precast panels (the scanned concrete it had was mottled: blotches on a wall)
        "wall_clad": {"tex": "clad", "maps": "cn", "rough": 0.42, "metal": 0.35},      # pale metal cladding panels
        "wall_char": {"tex": "clad", "maps": "cn", "rough": 0.46, "metal": 0.3},       # the same in charcoal: a front that is a ground for its signs
        "wall_foot": {"tex": "dark", "tint": (0.5, 0.5, 0.52), "maps": "cn", "rough": 0.3},
        "metal_alu": {"color": (0.56, 0.57, 0.58), "rough": 0.36, "metal": 0.9},
        # glass: dark and mirror-smooth, so that by day it shows the sky (the game's environment) and after dark
        # the rooms drawn behind it, which are its light alone
        # (an upper window by day is what it mirrors: a pane of the sky in a grey-blue, not a black hole in the wall)
        "win_glass": {"map": "atlas", "color": (0.2, 0.235, 0.275), "rough": 0.05, "metal": 0.9, "sky": 0.75, "emissive": True, "emissive_only": True, "glow": 0.9,
                      "rooms": up_rooms()},
        "glow_shop": {"map": "atlas", "color": (0.03, 0.035, 0.04), "rough": 0.08, "metal": 0.0, "sky": 0.15, "emissive": True, "emissive_only": True, "glow": 1.0,
                      "rooms": shop_rooms()},
    }


# ---------------------------------------------------------------- textures drawn here

def _noise(n, cells, rng):
    """Smooth tiling noise in 0..1: a grid of `cells` random values, interpolated (cubic) and wrapped."""
    from scipy import ndimage
    g = rng.random((cells, cells))
    return np.clip(ndimage.zoom(g, n / cells, order=3, mode="grid-wrap"), 0, 1)


def paint_texture(K, tid="OEPaint002", n=512, seed=7):
    """Thermoplastic road paint: off-white, the fine grain of its glass beads in colour and relief, matt. Clean
    and even (AGENTS.md, "The bar": the ground is never aged)."""
    if os.path.exists(os.path.join(K.TEX_DIR, tid, f"{tid}_1K-JPG_Color.jpg")):
        return tid
    from PIL import Image
    rng = np.random.default_rng(seed)
    grain = rng.random((n, n))
    lum = 234 - 9 * (grain - 0.5)
    col = np.dstack([lum, lum * 0.995, lum * 0.97])
    HP._save_set(K, tid, Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)), 0.5 + 0.1 * grain, rough=0.7, normal_k=2.0)
    return tid


def asphalt_texture(K, tid="OEAsphalt031e", base="Asphalt031", seed=3):
    """ambientCG's Asphalt031 as Tokyo's main roads are surfaced: the fine, dark, open-graded asphalt of 排水性舗装,
    its aggregate held a little under the photograph's contrast and neutral in tone, and a roughness a little lower on
    the stones' tops. Nothing else: the ground is clean and of one tone (AGENTS.md, "The bar").
    Until December 2026 it was OEAsphalt031d, the aggregate at one and a half times its contrast, a touch warm, under a
    normal map at 1.8: at a few metres it read as brown gravel (the Ginza line's station over Meiji-dori, at dusk), and
    so on every carriageway of the Scramble's and Miyamasu's levels."""
    if os.path.exists(os.path.join(K.TEX_DIR, tid, f"{tid}_1K-JPG_Color.jpg")):
        return tid
    from PIL import Image
    K.TEXTURES["_base"] = (base, 1.0)
    T = K.fetch_texture("_base")
    del K.TEXTURES["_base"]
    rng = np.random.default_rng(seed)
    c = np.asarray(Image.open(T["Color"]).convert("L"), float)
    n = c.shape[0]
    m = c.mean()
    lum = m + (c - m) * 0.8
    col = np.dstack([lum, lum * 0.997, lum * 0.99])                  # neutral: a grey, neither brown nor blue
    d = os.path.join(K.TEX_DIR, tid)
    os.makedirs(d, exist_ok=True)
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(os.path.join(d, f"{tid}_1K-JPG_Color.jpg"), quality=92)
    Image.open(T["NormalGL"]).convert("RGB").save(os.path.join(d, f"{tid}_1K-JPG_NormalGL.jpg"), quality=92)
    r = np.asarray(Image.open(T["Roughness"]).convert("L"), float) / 255.0
    r = np.clip(0.86 - 0.3 * np.clip((c - m) / 60.0, -0.3, 1), 0.35, 1)
    Image.fromarray((r * 255).astype(np.uint8)).save(os.path.join(d, f"{tid}_1K-JPG_Roughness.jpg"), quality=92)
    return tid


def tactile_texture(K, tid, dots, n=128):
    """One 30 cm tactile block (JIS T 9251): four bars 17 mm wide at 75 mm centres along v, or five by five
    domes at 60 mm centres; safety yellow, a little scuffed, the relief in its normal map."""
    if os.path.exists(os.path.join(K.TEX_DIR, tid, f"{tid}_1K-JPG_Color.jpg")):
        return tid
    from PIL import Image
    rng = np.random.default_rng(11 + dots)
    yy, xx = np.mgrid[0:n, 0:n] / n * 300.0                      # mm across the block
    if dots:
        d = np.full((n, n), 1e9)
        for i in range(5):
            for j in range(5):
                d = np.minimum(d, np.hypot(xx - (30 + 60 * i), yy - (30 + 60 * j)))
        h = np.clip((11.0 - d) / 5.0, 0, 1)
    else:
        d = np.full((n, n), 1e9)
        for i in range(4):
            d = np.minimum(d, np.abs(xx - (37.5 + 75 * i)))
        h = np.clip((8.5 - d) / 4.0, 0, 1) * np.clip((yy - 8) / 6, 0, 1) * np.clip((292 - yy) / 6, 0, 1)
    joint = np.clip(1 - np.minimum(np.minimum(xx, 300 - xx), np.minimum(yy, 300 - yy)) / 2.5, 0, 1)
    scuff = _noise(n, 6, rng)
    lum = 1.0 - 0.22 * joint - 0.1 * scuff + 0.07 * h
    col = np.dstack([226 * lum, 176 * lum, 22 * lum])
    HP._save_set(K, tid, Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)), h * 0.9 - joint * 0.5, rough=0.72, normal_k=4.0)
    return tid


def draw_manhole(kind):
    """A cast-iron cover in its frame: rings and a field of studs (a sewer's), or a square service cover."""
    def draw(img, r):
        from PIL import ImageDraw
        x, y, w, h = r
        d = ImageDraw.Draw(img)
        d.rectangle([x, y, x + w, y + h], fill=(52, 50, 48))
        if kind == 2:                                             # a square two-leaf cover (telecoms, hydrants)
            d.rectangle([x + 3, y + 3, x + w - 4, y + h - 4], fill=(40, 38, 36), outline=(88, 84, 78), width=3)
            d.line([(x + w / 2, y + 4), (x + w / 2, y + h - 5)], fill=(18, 18, 18), width=2)
            for i in range(8):
                for j in range(8):
                    cx, cy = x + 12 + i * (w - 24) / 7, y + 12 + j * (h - 24) / 7
                    d.rectangle([cx - 3, cy - 3, cx + 3, cy + 3], fill=(66, 62, 58))
            return
        d.ellipse([x + 2, y + 2, x + w - 3, y + h - 3], fill=(36, 34, 32), outline=(92, 88, 80), width=4)
        cx, cy = x + w / 2, y + h / 2
        for k in range(1, 5):
            rr = w * 0.105 * k
            d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], outline=(74, 70, 64), width=2)
        for k in range(24 if kind == 0 else 16):
            a = 2 * math.pi * k / (24 if kind == 0 else 16)
            for rr in ((0.16, 0.27, 0.37) if kind == 0 else (0.2, 0.33)):
                px, py = cx + math.cos(a) * w * rr, cy + math.sin(a) * w * rr
                d.ellipse([px - 2.5, py - 2.5, px + 2.5, py + 2.5], fill=(84, 80, 72))
        d.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], fill=(60, 56, 52))
    return draw


def draw_grate(img, r):
    """A gully's steel grating: bearing bars across, in a frame."""
    from PIL import ImageDraw
    x, y, w, h = r
    d = ImageDraw.Draw(img)
    d.rectangle([x, y, x + w, y + h], fill=(70, 70, 70))
    d.rectangle([x + 4, y + 4, x + w - 5, y + h - 5], fill=(8, 8, 8))
    for i in range(14):
        xx = x + 6 + i * (w - 12) / 13
        d.rectangle([xx - 2, y + 4, xx + 2, y + h - 5], fill=(92, 92, 90))
    for j in (0.33, 0.66):
        d.rectangle([x + 4, y + h * j - 2, x + w - 5, y + h * j + 2], fill=(80, 80, 78))


def draw_tree_grate(img, r):
    """A cast-iron tree grate: a square of radial slots round the trunk's hole."""
    from PIL import ImageDraw
    x, y, w, h = r
    d = ImageDraw.Draw(img)
    d.rectangle([x, y, x + w, y + h], fill=(44, 42, 40))
    cx, cy = x + w / 2, y + h / 2
    for k in range(40):
        a = 2 * math.pi * k / 40
        for (r0, r1) in ((0.2, 0.3), (0.33, 0.45)):
            m = 1.0 / max(abs(math.cos(a)), abs(math.sin(a))) if r1 > 0.4 else 1.0
            d.line([(cx + math.cos(a) * w * r0, cy + math.sin(a) * w * r0), (cx + math.cos(a) * w * min(r1 * m, 0.47 * m), cy + math.sin(a) * w * min(r1 * m, 0.47 * m))], fill=(10, 9, 8), width=3)
    d.ellipse([cx - w * 0.16, cy - w * 0.16, cx + w * 0.16, cy + w * 0.16], fill=(30, 24, 18))
    d.rectangle([x, y, x + w - 1, y + h - 1], outline=(80, 76, 70), width=3)


def _paste(img, r, a):
    from PIL import Image
    x, y, w, h = r
    img.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGB").resize((w, h), Image.LANCZOS), (x, y))


# The shops behind the glass (docs/HERO.md): eight trades furnished, lit and path-traced once (blender/build_shops.py), each a
# picture of its room and one of what is set out at its window. Their places in the atlas are the same in every level, and
# go to the page with the material ("rooms": web/interior.js pictures)
SHOP = json.load(open(os.path.join(HERE, "shops.json")))
SHOPS = len(SHOP["shops"])
SHOP_AT, SHOW_AT, MASK_AT = (0, 252), (0, 736), (1640, 732)   # the first room's, display's and mask's corner (px from the top left)
SHOP_PITCH, SHOW_PITCH, MASK_PITCH, SHOP_COLS, MASK_COLS = (410, 242), (410, 143), (204, 73), 4, 2
# each shop's board over its glass: (words, their face, ground, letters), invented as every name here is
FASCIA = {"conveni": ("ヒカリマート 24h", "rocknroll", "#f6f8f4", "#0f8a50"), "drug": ("ドラッグ さくら", "rocknroll", "#ffd21c", "#c8141e"),
          "cafe": ("珈琲 灯  coffee", "klee", "#3a261a", "#ffdca0"), "fashion": ("MIRAI  maison", "mincho", "#f4c4cc", "#5c0f1f"),
          "books": ("ほんの森", "mincho", "#24463a", "#f6ecd0"), "ramen": ("らーめん 宮益", "syuku", "#b0140e", "#fff0c8"),
          "phones": ("KUMO  ケータイ", "rocknroll", "#1468d0", "#ffffff"), "games": ("GAME PLAZA", "rocknroll", "#4a1690", "#ff7ad0")}
FASCIA_PX = (404, 45)
# how bright each shop and board is drawn: the one table of the street's light (docs/NIGHT.md "One table of light")
LEVELS = json.load(open(os.path.join(ROOT, "pipeline", "light_levels.json"), encoding="utf8"))
LUMA = np.array([0.2126, 0.7152, 0.0722])


def shop_finished(room, show, mask):
    """A shop as it is seen square on: its room with what stands at its window over it (all linear, 0..1)."""
    from PIL import Image
    h, w = room.shape[:2]
    hh = int(round(h * SHOP["show_m"][0] / SHOP["opening"][1]))
    size = lambda a: np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((w, hh)), float) / 255
    a = np.clip((size(mask) - 0.5) * 2 * SHOP["reach"] + 0.5, 0, 1)[..., None]
    out = room.copy()
    out[h - hh:] = out[h - hh:] * (1 - a) + size(show ** (1 / 2.2)) ** 2.2 * a
    return out


def shop_sheet():
    from PIL import Image
    if not hasattr(shop_sheet, "im"):
        im = (np.asarray(Image.open(os.path.join(HERE, "shops.png")).convert("RGB"), float) / 255.0) ** 2.2
        (w, h), (_, sh), (mw, mh) = SHOP["cell"], SHOP["show"], SHOP["mask"]
        for k, name in enumerate(SHOP["shops"]):
            c = im[:h + sh, k * w:(k + 1) * w]
            seen = shop_finished(c[:h], c[h:], im[h + sh:h + sh + mh, k * w:k * w + mw, 0] ** (1 / 2.2))
            c[:] = lift(c, LEVELS["shop"]["drawn"][name], seen)
        shop_sheet.im = Image.fromarray((im ** (1 / 2.2) * 255 + 0.5).astype(np.uint8))
    return shop_sheet.im


def draw_shop(k, part="cell"):
    """Shop k's room ("cell"), what stands at its window ("show") or where that is ("mask"), from the sheet blender/build_shops.py drew."""
    w, h = SHOP[part]
    y = {"cell": 0, "show": SHOP["cell"][1], "mask": SHOP["cell"][1] + SHOP["show"][1]}[part]
    at = (k * SHOP["cell"][0], y, k * SHOP["cell"][0] + w, y + h)
    return lambda img, r: img.paste(shop_sheet().crop(at), (r[0], r[1]))


def draw_fascia(name):
    txt, face, bg, fg = FASCIA[name]

    def draw(img, r):
        from PIL import ImageDraw
        C = _city()
        x, y, w, h = r
        d = ImageDraw.Draw(img)
        d.rectangle([x, y, x + w - 1, y + h - 1], fill=bg)
        d.rectangle([x, y + h - 4, x + w - 1, y + h - 1], fill=fg)
        f, _ = C.fit_lines(d, [txt], face, w - 40, h - 8, max_size=int(h * 0.74))
        d.text((x + w / 2, y + h / 2 - 2), txt, font=f, fill=fg, anchor="mm")
        a = (np.asarray(img.crop((x, y, x + w, y + h)), float) / 255.0) ** 2.2      # (as painted, under the table's ceiling for a sign)
        k = min(1.0, LEVELS["sign"]["most"] / float((a @ LUMA).mean()))
        _paste(img, r, (a * k) ** (1 / 2.2) * 255)
    return draw


def shop_cells(A):
    """The shops' pictures at their places in a level's atlas."""
    for k, name in enumerate(SHOP["shops"]):
        c, r = k % SHOP_COLS, k // SHOP_COLS
        A.place(f"shop{k}", SHOP_AT[0] + c * SHOP_PITCH[0], SHOP_AT[1] + r * SHOP_PITCH[1], *SHOP["cell"], draw_shop(k))
        A.place(f"show{k}", SHOW_AT[0] + c * SHOW_PITCH[0], SHOW_AT[1] + r * SHOW_PITCH[1], *SHOP["show"], draw_shop(k, "show"))
        A.place(f"mask{k}", MASK_AT[0] + k % MASK_COLS * MASK_PITCH[0], MASK_AT[1] + k // MASK_COLS * MASK_PITCH[1], *SHOP["mask"], draw_shop(k, "mask"))


def shop_rooms(size=(2048, 1024)):
    """What the page needs to find them (interior.js pictures)."""
    return {"atlas": size, "at": SHOP_AT, "show_at": SHOW_AT, "pitch": SHOP_PITCH, "show_pitch": SHOW_PITCH, "cols": SHOP_COLS,
            "mask_at": MASK_AT, "mask_pitch": MASK_PITCH, "mask_cols": MASK_COLS,
            **{k: SHOP[k] for k in ("cell", "show", "depth", "opening", "eye", "show_m", "mask", "reach")}}


def shop_uv(A, key, s0, s1, h0, h1, head):
    """The corners of a pane onto a shop: s0..s1 of its width, h0..h1 (m over the pavement) of an opening head high."""
    (ua, va), (ub, _), (_, vb), _ = A.uv(key)
    top = max(SHOP["opening"][1], head)
    u, v = (lambda s_: ua + (ub - ua) * s_), (lambda h_: va + (vb - va) * h_ / top)
    return [(u(s0), v(h0)), (u(s1), v(h0)), (u(s1), v(h1)), (u(s0), v(h1))]


# The rooms upstairs (docs/HERO.md, "The rooms upstairs"): six, drawn as the shops are, at their places right of them
UPSTAIRS = json.load(open(os.path.join(HERE, "upstairs.json")))
UP_AT, UP_PITCH, UP_COLS = (1640, 500), (136, 114), 3
# who has a floor, by how high it is: its rooms; None is a floor let to nobody
TENANTS_UP = (("office", "office", "office", "meeting"), ("salon",), ("class", "class", "office"), ("izakaya",), ("late",), None)
LOW, HIGH = (0.28, 0.2, 0.16, 0.26, 0.04, 0.06), (0.66, 0.07, 0.09, 0.04, 0.06, 0.08)     # their shares on the first two floors over the shops, and above
# when each trade's lights go out, by how late its people keep (a window's class, 0 to 7): an office floor empties a window
# at a time round its tenant's hour, the others shut whole (24 and over: past midnight). At 19:30 about two floors in three are
# lit, at 22:00 about one: the page reads the hour (web/interior.js pictures)
SHUT = {"office": (18.2, 19.2, 20.0, 20.7, 21.3, 22.0, 23.0, 26.0), "meeting": (18.5, 19.2, 20.0, 20.5, 21.0, 21.5, 22.0, 22.5),
        "salon": (20.0, 20.5, 20.5, 21.0, 21.0, 21.5, 22.0, 22.0), "class": (20.5, 21.0, 21.0, 21.5, 21.5, 22.0, 22.0, 22.5),
        "izakaya": (22.5, 23.0, 23.5, 24.0, 25.0, 26.0, 28.0, 29.0), "late": (0.0,) * 8}
OFFICE_KEEPS = (0.1, 0.12, 0.16, 0.18, 0.16, 0.14, 0.09, 0.05)   # how many offices keep each class
REVEALS = ("wall_white", "wall_cream", "wall_grey", "wall_clad", "wall_char")   # a reveal in the window's own material, so that the window lights it: its wall's colour,
REVEAL_AT, REVEAL_PX = (1640, 480), 8                                           # a block of 8 px each


def draw_up(k):
    from PIL import Image
    w, h = UPSTAIRS["cell"]
    a = (np.asarray(Image.open(os.path.join(HERE, "upstairs.png")).convert("RGB").crop((k * w, 0, k * w + w, h)), float) / 255.0) ** 2.2
    name = UPSTAIRS["rooms"][k]
    if name == "izakaya":      # (its lanterns' orange brought beside the bookshop's warm white, and no further)
        w0, h0 = SHOP["cell"]
        q = SHOP["shops"].index("books")
        b = ((np.asarray(shop_sheet().crop((q * w0, 0, (q + 1) * w0, h0)), float) / 255.0) ** 2.2).reshape(-1, 3).mean(0)
        m = a.reshape(-1, 3).mean(0)
        a = np.clip(a * ((b / (b @ LUMA)) / (m / (m @ LUMA))) ** 0.85, 0, 1)
    return lambda img, r: _paste(img, r, lift(a, LEVELS["window"]["drawn"][name]) ** (1 / 2.2) * 255)


def up_rooms(size=(2048, 1024)):
    return {"atlas": size, "at": UP_AT, "pitch": UP_PITCH, "cols": UP_COLS, "blinds": 0.45,
            "flip": [UPSTAIRS["rooms"].index(k) for k in ("office", "salon", "late")], "shut": [list(SHUT[k]) for k in UPSTAIRS["rooms"]],
            "late": UPSTAIRS["rooms"].index("late"), "reveal_at": REVEAL_AT, "reveal": [REVEAL_PX, len(REVEALS)],
            **{k: UPSTAIRS[k] for k in ("cell", "depth", "opening", "eye")}}


def lift(a, want, seen=None):
    """A picture (linear) brought to a mean light: 1 - (1 - x)^g, brighter in the shadows and never past white."""
    seen, lo, hi = a if seen is None else seen, 0.1, 20.0
    for _ in range(40):
        g = math.sqrt(lo * hi)
        lo, hi = (g, hi) if float(((1 - (1 - seen) ** g) @ LUMA).mean()) < want else (lo, g)
    return 1 - (1 - a) ** g

# the fronts' tones (sRGB)
WALL_TONE = {"wall_white": (192, 192, 188), "wall_cream": (190, 180, 164), "wall_grey": (158, 160, 162), "wall_clad": (176, 180, 184), "wall_char": (62, 64, 68)}
OUT = 0.1           # the fronts' face in front of the city's wall (m): behind the landmarks' signs, which stand 0.16 m off and more
STOREY = 3.5

# The fronts that face the junction, each by what its photographs show (docs/HERO.md, "The Scramble"): the wall's
# material, ribbon windows or punched ones, and its storey height where the photograph counts the floors. The
# rest take one of three quiet facings by a seeded draw. No front is white: beside a real street's greys and
# beiges a white tile read as a card model.
FRONTS = {
    # the block on Center Gai's corner: charcoal cladding behind its screens and tenant signs, ribbons of glass
    "w136690966": {"wall": "wall_char", "ribbon": True},
    # 渋谷駅前ビル on Dogenzaka's corner: pale metal panels, ribbon windows
    "w60739635": {"wall": "wall_clad", "ribbon": True},
    # the blocks south of Hachiko Square: grey precast, ribbons
    "s49004": {"wall": "wall_grey", "ribbon": True}, "s49591": {"wall": "wall_grey", "ribbon": True},
    "s49358": {"wall": "wall_clad", "ribbon": True}, "s49241": {"wall": "wall_clad", "ribbon": True},
    "s49151": {"wall": "wall_grey", "ribbon": True},
    # MAGNET by SHIBUYA109: pale metal panels over the landmark's glazed corner and fascia, ribbons of glass
    "w116806281": {"wall": "wall_clad", "ribbon": True},
    # Jingu-dori's east side north of MAGNET: tiled office blocks
    "w136730049": {"wall": "wall_cream", "ribbon": False}, "w136730040": {"wall": "wall_white", "ribbon": True},
    "w136691389": {"wall": "wall_white", "ribbon": False}, "w114755219": {"wall": "wall_grey", "ribbon": True},
}


# ---------------------------------------------------------------- the street's signs (issue 57)

# Up Meiji-dori from Miyamasuzaka-shita the photographs show fronts dense with tenant signs: tall vertical signs standing
# out from the buildings' corners, a tenant to each panel floor by floor (Shibuya's 袖看板, as city.py's tenant stacks
# round the crossing), lit boxes over the shops, and a building's name high on its face. The trades are typical and
# the tenants invented (city.py TENANTS); a name is a building's own, set in an open font, not its logo. Each level
# hangs them on its own fronts (Level.SIGNED, by the building's OpenStreetMap way), only on the faces the frame looks
# at, a few to a building: the street is busy, but each sign is one a tenant put up, never a pattern laid over a wall.
STAND = (521.9, -1074.1)                 # frame 5's standpoint (city.json frame 5 task.stand): the faces turned to it
BOX_H, BOXES = 41, 6                     # a lit box's face in the atlas: BOXES of them, one over another, to a cell
# the lit boxes over the shops: (words, ground, letters); invented, of the trades on such a street, BOXES to a cell
BOX_SIGNS = [("ドラッグストア", "#ffffff", "#0050a0"), ("らーめん 宮益", "#ffe600", "#c8000a"), ("CAFE  珈琲", "#3a2a20", "#f4e2c8"),
             ("メガネ", "#ffffff", "#333333"), ("居酒屋  灯", "#1a1a1a", "#ffcf3a"), ("携帯  SHOP", "#e60012", "#ffffff"),
             ("カラオケ", "#7a0f8c", "#ffffff"), ("歯科  2F", "#ffffff", "#00843d"), ("焼肉", "#141414", "#ff5a1f"),
             ("BOOKS", "#f2efe6", "#1f3a6e"), ("不動産", "#1d5fa8", "#ffffff"), ("うどん  そば", "#f6f0e0", "#7a1a12")]


def _city():
    spec = importlib.util.spec_from_file_location("shibuya_city", os.path.join(HERE, "city.py"))
    C = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(C)
    return C


# A building's tall sign is its tenants, a panel each, one over another (袖看板): so it is made of panels, by trade, and
# what hangs on a wall says who is behind its windows (TENANTS_UP). (words, ground, letters); all invented or plain trades
PANELS = {"office": [("法律事務所", "#f4f4f0", "#1f3a5f"), ("不動産", "#1d5fa8", "#ffffff"), ("税理士", "#e8ecee", "#2b2b2b"), ("旅行", "#0f8a6a", "#ffffff")],
          "salon": [("美容室", "#2a2428", "#f0c8b0"), ("ネイル", "#ffd6e6", "#c2185b"), ("エステ", "#f0e6da", "#8a5a3c"), ("まつげ", "#3a1f4a", "#ffc8f0")],
          "class": [("英会話", "#0a6ebd", "#ffffff"), ("学習塾", "#ffe14a", "#c01820"), ("ダンス", "#1a1a1e", "#58e0ff"), ("音楽教室", "#f6f0e0", "#6a2a7a")],
          "izakaya": [("居酒屋", "#7a1410", "#ffe0a0"), ("焼鳥", "#1c1410", "#ff8a3a"), ("もつ鍋", "#c01c14", "#fff4e0"), ("立呑み", "#f2e2b8", "#2a1810")],
          "other": [("カラオケ", "#e0102a", "#ffffff"), ("まんが喫茶", "#ffd400", "#b0101c"), ("歯科", "#ffffff", "#2a7ab8"), ("占い", "#3a1a5a", "#ffd76a"), ("BAR", "#10101e", "#ff5fd2"),
                    ("寿司", "#f8f6f0", "#111111"), ("焼肉", "#b80d0d", "#ffffff"), ("ダーツ", "#101014", "#2ad0ff"), ("整体", "#2f7a4a", "#ffffff"), ("眼科", "#e8f6ff", "#0070c0"),
                    ("麻雀", "#14502e", "#f4e6b0"), ("古着", "#c86a1e", "#fff8e6"), ("ホルモン", "#ffd400", "#111111"), ("ゲーム", "#4a1690", "#7af0ff"), ("らーめん", "#ffe600", "#c8000a"), ("カフェ", "#3a2a20", "#f4e2c8")]}
PANEL_PX, PANEL_M = (44, 60), (0.95, 1.3)
PANEL_KEYS = [f"{t}{i}" for t, l in PANELS.items() for i in range(len(l))]


def draw_panel(trade, i):
    """One tenant's panel, its words down it (the long vowel mark turned with the line)."""
    def draw(img, r):
        from PIL import Image, ImageDraw
        C = _city()
        x, y, w, h = r
        txt, bg, fg = PANELS[trade][i]
        d = ImageDraw.Draw(img)
        d.rectangle([x, y, x + w - 1, y + h - 1], fill=bg)
        n = len(txt)
        size = int(min((h - 8) / n * 0.98, (w - 8) * 0.92))
        f = C.font("mincho" if n <= 3 and i % 2 else "rocknroll", size)
        for k, ch in enumerate(txt):
            cx, cy = x + w / 2, y + 4 + (k + 0.5) * (h - 8) / n
            if ch == "ー":
                g = Image.new("L", (size, size), 0)
                ImageDraw.Draw(g).text((size / 2, size / 2), ch, font=f, fill=255, anchor="mm")
                img.paste(Image.new("RGB", (size, size), fg), (int(cx - size / 2), int(cy - size / 2)), g.rotate(-90))
            else:
                d.text((cx, cy), ch, font=f, fill=fg, anchor="mm")
        a = (np.asarray(img.crop((x, y, x + w, y + h)), float) / 255.0) ** 2.2
        _paste(img, r, (a * min(1.0, LEVELS["sign"]["most"] / float((a @ LUMA).mean()))) ** (1 / 2.2) * 255)
    return draw


# The fronts that face the crossing are hung as the photographs show them: a stack of tenants' signs at each corner from
# over the shops to the parapet, a lit box to a floor between its windows and the next floor's, and one poster several
# storeys high (docs/HERO.md, "The signs"). By OpenStreetMap way: the station front, the bookshop's block, the block east
# of the glass tower. {way: poster}; the posters are invented
CROSSING = {"w60739635": 0, "w136690966": 1, "w116806281": 2}
POSTERS = [("夜を、\n飲む。", "YOAKE SODA", "#0b2a6b", "#ffffff", "#ff7a3c"), ("冬の\n音楽祭", "SHIBUYA 12.24", "#c8102e", "#fff2dc", "#1a0a18"), ("星まで\n二駅", "COMET LINE", "#f2c230", "#1a1a2e", "#e4572e")]
POSTER_PX, POSTER_M = (106, 212), (7.0, 14.0)      # (it lies on its side in the atlas, in the strip left under the boards)


def draw_poster(k):
    """A poster, drawn upright and laid on its side: flat grounds and large type, which hold at the few pixels it has."""
    def draw(img, r):
        from PIL import Image, ImageDraw
        C = _city()
        words, foot, bg, fg, hot = POSTERS[k]
        q, (w, h) = 4, POSTER_PX
        im = Image.new("RGB", (w * q, h * q), bg)
        d = ImageDraw.Draw(im)
        W, H_ = im.size
        if k == 0:                                         # a glass, its bubbles, the sun going down in it
            d.ellipse([W * 0.1, H_ * 0.46, W * 0.9, H_ * 0.86], fill=hot)
            d.polygon([(W * 0.26, H_ * 0.44), (W * 0.74, H_ * 0.44), (W * 0.66, H_ * 0.88), (W * 0.34, H_ * 0.88)], fill="#dff1ff")
            d.polygon([(W * 0.285, H_ * 0.53), (W * 0.715, H_ * 0.53), (W * 0.65, H_ * 0.865), (W * 0.35, H_ * 0.865)], fill="#ffb03a")
            for x, y, e in ((0.42, 0.8, 9), (0.56, 0.74, 12), (0.47, 0.66, 8), (0.6, 0.62, 10), (0.4, 0.58, 7)):
                d.ellipse([W * x - e, H_ * y - e, W * x + e, H_ * y + e], fill="#fff4d8")
        elif k == 1:                                       # a singer's head and shoulders against a disc
            d.ellipse([W * 0.04, H_ * 0.42, W * 0.96, H_ * 0.88], fill="#ff9a3c")
            d.ellipse([W * 0.33, H_ * 0.5, W * 0.67, H_ * 0.68], fill=hot)
            d.pieslice([W * 0.08, H_ * 0.68, W * 0.92, H_ * 1.06], 180, 360, fill=hot)
            d.rectangle([W * 0.7, H_ * 0.6, W * 0.74, H_ * 0.8], fill=fg)
            d.ellipse([W * 0.64, H_ * 0.56, W * 0.8, H_ * 0.64], fill=fg)
        else:                                              # a train under a comet
            d.polygon([(W * 0.05, H_ * 0.4), (W * 0.98, H_ * 0.52), (W * 0.9, H_ * 0.58)], fill="#fff6d0")
            d.ellipse([W * 0.76, H_ * 0.49, W * 0.98, H_ * 0.6], fill="#ffffff")
            d.rounded_rectangle([W * 0.16, H_ * 0.62, W * 0.84, H_ * 0.9], 40, fill=hot)
            d.rounded_rectangle([W * 0.24, H_ * 0.65, W * 0.76, H_ * 0.76], 20, fill=fg)
            for x in (0.3, 0.7):
                d.ellipse([W * x - 18, H_ * 0.82 - 18, W * x + 18, H_ * 0.82 + 18], fill="#fff6d0")
        f, _ = C.fit_lines(d, words.split("\n"), "rocknroll", W * 0.86, H_ * 0.34, max_size=int(W * 0.34))
        for i, t in enumerate(words.split("\n")):
            d.text((W / 2, H_ * (0.12 + 0.17 * i)), t, font=f, fill=fg, anchor="mm")
        f, _ = C.fit_lines(d, [foot], "rocknroll", W * 0.84, H_ * 0.06, max_size=int(W * 0.12))
        d.text((W / 2, H_ * 0.945), foot, font=f, fill=fg if k != 1 else "#fff2dc", anchor="mm")
        a = (np.asarray(im.resize((w, h), Image.LANCZOS).transpose(Image.ROTATE_90), float) / 255.0) ** 2.2
        _paste(img, r, (a * min(1.0, 0.7 * LEVELS["sign"]["most"] / float((a @ LUMA).mean()))) ** (1 / 2.2) * 255)   # (lit by lamps, not from inside: under a sign)
    return draw


def poster_uv(A, k):
    """A poster's corners, (left foot, right foot, right head, left head), from its place in the atlas on its side."""
    (ua, va), (ub, _), (_, vb), _ = A.uv(f"poster{k}")
    return [(ub, va), (ub, vb), (ua, vb), (ua, va)]


def draw_fan(img, r):
    """A condenser's face: its fan behind a wire guard, dark, all but no light of its own."""
    from PIL import ImageDraw
    x, y, w, h = r
    d = ImageDraw.Draw(img)
    d.rectangle([x, y, x + w - 1, y + h - 1], fill=(120, 122, 120))
    c, m = (x + w * 0.42, y + h / 2), h * 0.42
    d.ellipse([c[0] - m, c[1] - m, c[0] + m, c[1] + m], fill=(26, 28, 30))
    for k in range(1, 5):
        q = m * k / 5
        d.ellipse([c[0] - q, c[1] - q, c[0] + q, c[1] + q], outline=(84, 86, 86))
    for k in range(6):
        d.line([c, (c[0] + m * math.cos(k * 1.047), c[1] + m * math.sin(k * 1.047))], fill=(84, 86, 86))
    a = np.asarray(img.crop((x, y, x + w, y + h)), float)
    _paste(img, r, a * 0.55)


def draw_boxes(c):
    """Cell c of the lit boxes' faces over the shops, one over another: each its words on its ground."""
    def draw(img, r):
        from PIL import ImageDraw
        C = _city()
        x, y, w, _ = r
        d = ImageDraw.Draw(img)
        for k, (txt, bg, fg) in enumerate(BOX_SIGNS[c * BOXES:(c + 1) * BOXES]):
            y0 = y + k * BOX_H
            d.rectangle([x, y0, x + w - 1, y0 + BOX_H - 2], fill=bg)
            f, _ = C.fit_lines(d, [txt], "rocknroll", w - 16, BOX_H - 8, max_size=int(BOX_H * 0.68))
            d.text((x + w / 2, y0 + BOX_H / 2), txt, font=f, fill=fg, anchor="mm")
    return draw


def box_uv(A, k):
    """Box k's face (k over all the boxes' cells), as Atlas.uv's corners (v up: a cell's top row is vb)."""
    c, k = divmod(k, BOXES)
    (ua, va), (ub, _), (_, vb), _ = A.uv(f"boxes{c}")
    f0, f1 = (k * BOX_H) / (BOXES * BOX_H), (k * BOX_H + BOX_H - 2) / (BOXES * BOX_H)
    top, bot = vb + (va - vb) * f0, vb + (va - vb) * f1
    return [(ua, bot), (ub, bot), (ub, top), (ua, top)]


def draw_name(name):
    """A building's name in lit letters on a dark band, as the street's office blocks carry theirs high up."""
    def draw(img, r):
        from PIL import ImageDraw
        C = _city()
        x, y, w, h = r
        d = ImageDraw.Draw(img)
        d.rectangle([x, y, x + w - 1, y + h - 1], fill=(26, 28, 32))
        f, _ = C.fit_lines(d, [name], "rocknroll", w - 20, h - 8, max_size=int(h * 0.72))
        d.text((x + w / 2, y + h / 2), name, font=f, fill=(246, 244, 236), anchor="mm")
    return draw


# ---------------------------------------------------------------- the level

class Level:
    def __init__(self, K, centre=CENTRE, r=R):
        from shapely.geometry import Point, Polygon, box
        self.centre, self.r = tuple(centre), float(r)
        from shapely.ops import unary_union
        self.K = K
        K.TEXTURES.update(TEX)
        for key, (make, rep) in hero_tex.SETS.items():
            K.register(key, rep, make)
        asphalt_texture(K)
        paint_texture(K)
        tactile_texture(K, "OETactileBar", False)
        tactile_texture(K, "OETactileDot", True)
        self.geo = K.Geo()
        self.A = K.Atlas(2048, 1024)
        self.T = HP.Ground("shibuya")
        self.X = HP.Parts(K, self.geo, self.T, self.A)
        self.rng = np.random.default_rng(1973)
        spec = importlib.util.spec_from_file_location("shibuya_scramble", os.path.join(HERE, "scramble.py"))
        self.S = S = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(S)
        self.D = D = S.Data("shibuya")
        import road_ground
        self.road_ground = road_ground
        # the junction's plan is the landmarks' own (scramble.Plan): one kerb line, one set of guard pipes
        L = json.load(open(os.path.join(ROOT, "web", "data", "shibuya", "landmarks.json")))
        self.plan = P = S.Plan(D, [q["ring"] for q in L.get("clip", [])], self.centre, self.r, standing=self.standing)
        self.disc, self.solids, self.wells, self.junction, self.roads, self.walks, self.pave = P.disc, P.solids, P.wells, P.junction, P.roads, P.walks, P.pave
        S.write_plan(P, D)   # (what this level is built from, for tools/hero_survey_map.py --check)
        # paint lies on the asphalt: inside the gutter's line, never over a kerb or a pavement
        self.paintable = self.roads.buffer(-(GUTTER_M + 0.12))
        self.box = box

    def Gp(self, x, y, h=0.0):
        return self.X.G((x, y), h)

    def build(self):
        A = self.A
        self.atlas_cells(A)
        self.carriageway()
        self.markings()
        self.pavements()
        self.tactile()
        self.guards()
        self.lamps()
        self.fronts()
        self.qfront_base()
        return self.geo, self.A

    def atlas_cells(self, A):
        """The atlas every level of these streets shares the plan of: the irons and the signs along the top, the shops at
        their places under them, the rooms upstairs and the shops' boards down the right."""
        shop_cells(A)
        for k, (x, y) in enumerate(((0, 0), (126, 0), (0, 126))):
            A.place(f"manhole{k}", x, y, 124, 124, draw_manhole(k))
        A.place("grate", 126, 126, 124, 100, draw_grate)
        A.place("tree_grate", 252, 0, 248, 248, draw_tree_grate)
        for k, name in enumerate(SHOP["shops"]):
            A.free(f"fascia{k}", *FASCIA_PX, draw_fascia(name))
        self.sign_cells()
        for k, name in enumerate(UPSTAIRS["rooms"]):
            A.place(f"up_{name}", UP_AT[0] + k % UP_COLS * UP_PITCH[0], UP_AT[1] + k // UP_COLS * UP_PITCH[1], *UPSTAIRS["cell"], draw_up(k))
        for k, w in enumerate(REVEALS):
            A.place(f"rev_{w}", REVEAL_AT[0] + k * REVEAL_PX, REVEAL_AT[1], REVEAL_PX, REVEAL_PX,
                    lambda img, r, c=WALL_TONE[w]: _paste(img, r, np.full((r[3], r[2], 3), c, float)))
        A.free("up_dark", 16, 16, lambda img, r: _paste(img, r, np.full((r[3], r[2], 3), (5, 6, 8), float)))

    # -- helpers
    def ribbon(self, mat, a, b, w, h, step=2.0, uvk=1.0):
        """A flat band from a to b (x, y), w wide, laid on the ground in pieces `step` long."""
        a, b = np.asarray(a, float)[:2], np.asarray(b, float)[:2]
        L = float(np.linalg.norm(b - a))
        if L < 1e-3:
            return
        f = (b - a) / L
        r = np.array([f[1], -f[0]])
        fn = lambda d, o, hh: self.Gp(*(a + f * d + r * o), hh)
        self.X.strip(mat, fn, 0.0, L, [-w / 2, w / 2], h, step=step, uvk=uvk, across=max(w, 1.0))

    def paint(self, a, b, w, step=2.0):
        """A painted band from a to b, w wide: only its lengths on the asphalt (a stop line or a crosswalk's bar
        measured to a straight kerb would run on over a kerb that bulges, onto the paving)."""
        from shapely.geometry import LineString
        for co in self.lines(LineString([tuple(a[:2]), tuple(b[:2])]).intersection(self.paintable)):
            if np.linalg.norm(co[-1] - co[0]) > 0.3:
                self.ribbon("ground_paint", co[0], co[-1], w, PAINT, step=step, uvk=1.0 / TEX["paint"][1])

    def lines(self, geom):
        for g in getattr(geom, "geoms", [geom]):
            if g.geom_type == "LineString" and g.length > 0.3:
                yield np.asarray(g.coords)
            elif g.geom_type in ("MultiLineString", "GeometryCollection"):
                yield from self.lines(g)

    # -- the carriageway
    def carriageway(self):
        X, A, rng = self.X, self.A, self.rng
        from shapely.geometry import LineString, Point
        k = 1.0 / TEX["road"][1]
        edge = self.roads.buffer(-GUTTER_M)
        # the gutter runs where the road meets a pavement, not across the level's rim or a building's foot
        gutter = self.roads.difference(edge).intersection(self.pave.buffer(KERB_M + 0.3)).buffer(0)
        X.cover("ground_asphalt", self.roads.difference(gutter).buffer(0), LIFT, cell=2.0, uvk=k)
        X.cover("ground_gutter", gutter, LIFT + 0.002, cell=2.0, uvk=1.0 / TEX["conc"][1])
        kerb = self.roads.buffer(KERB_M).difference(self.roads).intersection(self.pave.buffer(KERB_M + 0.05)).intersection(self.disc).difference(self.wells).buffer(0)
        X.cover("ground_kerb", kerb, LIFT + 0.016, cell=2.0, uvk=1.0 / TEX["granite"][1])
        self.kerb_line = kerb
        # manholes down each road's lanes
        inner = self.roads.buffer(-1.6)
        for cls, pts in self.D.roads:
            ln = LineString([p[:2] for p in pts]).intersection(self.disc)
            for co in self.lines(ln):
                P = HP.Path(np.c_[co, np.zeros(len(co))])
                if P.L < 12:
                    continue
                half = self.S.ROADW.get(cls, 7) / 2
                d = rng.uniform(4, 14)
                while d < P.L - 5:
                    o = rng.uniform(-half + 1.2, half - 1.2)
                    q = P.xy(d, o)
                    if inner.contains(Point(*q)) and not self.walks.buffer(0.6).contains(Point(*q)):
                        kind = int(rng.integers(3))
                        s = (0.66, 0.6, 0.5)[kind]
                        X.decal("ground_iron", self.Gp(*q), P.at(d)[1], s, s, uv=A.uv(f"manhole{kind}"), h=LIFT + 0.008)
                    d += rng.uniform(11, 24)
        # gully grates in the gutter, every 14 m or so along each kerb
        for co in self.lines(self.roads.buffer(-GUTTER_M / 2).boundary.intersection(self.pave.buffer(1.2))):
            P = HP.Path(np.c_[co, np.zeros(len(co))])
            d = 5.0
            while d < P.L - 3:
                q, t, _ = P.at(d)
                if not self.walks.buffer(0.3).contains(Point(*q[:2])):
                    X.decal("ground_iron", self.Gp(*q[:2]), t, 0.4, 0.5, uv=A.uv("grate"), h=LIFT + 0.01)
                d += 14.0

    # -- the paint
    def markings(self):
        S, D, rng = self.S, self.D, self.rng
        from shapely.geometry import LineString, Point
        k = 1.0 / TEX["paint"][1]
        walks = S.crosswalk_list(D)
        centre = np.mean([np.asarray(c["a"]) + np.asarray(c["b"]) for c in walks], axis=0) / 2
        bands = S.road_bands(D)
        stand = self.stand()
        for cw in walks + self.plan.zebras:
            for p, q in S.walk_bars(cw):
                self.paint(p, q, S.BAR, step=2.4)
        for cw in walks:
            st = S.stop_line(D, cw, centre)
            if st is None:
                continue
            p, q, lanes, o, left = st
            self.paint(p, q, S.STOP_W)
            for c0 in lanes:                                          # the diamonds 30 m and 50 m before a crossing
                for dd in (30.0, 50.0):
                    cc = c0 + o * dd
                    if not (bands.contains(Point(*cc).buffer(1.0)) and self.disc.contains(Point(*cc).buffer(2.6))):
                        continue
                    if stand is not None and stand.convex_hull.buffer(1.0).intersects(Point(*cc).buffer(2.5)):
                        continue                                      # (none in the bus stand, which the photo has bare)
                    pts = [cc + o * 2.5, cc + left * 0.75, cc - o * 2.5, cc - left * 0.75]
                    for j in range(4):
                        self.paint(pts[j], pts[(j + 1) % 4], 0.2)
        self.traced_paint()
        # centre lines on the two-way streets, up to the stop lines (none through the junction)
        keep_out = self.junction.buffer(S.STOP_BACK + 1.0).union(self.walks.buffer(S.STOP_BACK + 1.0))
        inner = self.roads.buffer(-2.5)
        for piece, line in zip(D.surface.pieces, D.surface.lines):
            w = piece.get("cw") or S.ROADW.get(piece.get("c"), 7)
            # a one-way carriageway the game drives in two lanes (junctions.js shiftOf: the first 1.7 m to the keep
            # side of the line, the second 1.5 m to the other) has its lane line between them, broken, 5 m of paint
            # and 5 m of gap. Until December 2026 only a two-way road had paint along it, and Meiji-dori, mapped as two
            # one-way carriageways 11 and 13 m wide, ran bare under the Ginza line's station
            if piece.get("o") and not piece.get("x") and self.road_ground.lanes_each_way(piece) >= 2:
                # (none within 12.5 m of a crossing's bars, the plan's zebras with the mapped ones, as a lane line stops
                # short of a stop line: and the page takes a piece of paint 45 cm across a bar's direction within 12 m of
                # it for a bar's end, and widens it, web/streets.js zebraCells; a dash askew of the bars measured so)
                if not hasattr(self, "_bars_out"):
                    from shapely.ops import unary_union
                    self._bars_out = unary_union([LineString([tuple(p[:2]), tuple(q[:2])]).buffer(12.5)
                                                  for cw in walks + self.plan.zebras for p, q in S.walk_bars(cw)])
                for co in self.lines(line.offset_curve(0.1).intersection(inner).difference(keep_out).difference(self._bars_out)):
                    P = HP.Path(np.c_[co, np.zeros(len(co))])
                    d = 0.0
                    while d + 5.0 <= P.L:
                        self.paint(P.xy(d, 0.0), P.xy(d + 5.0, 0.0), 0.15)
                        d += 10.0
                continue
            if piece.get("o") or piece.get("x") or w < 9:
                continue
            for co in self.lines(line.intersection(inner).difference(keep_out)):
                if LineString(co).length < 4:
                    continue
                for a, b in zip(co[:-1], co[1:]):
                    self.paint(a, b, 0.15)
            # two lanes each way where the game drives two (web/game/junctions.js: the second lane 3 m outside the
            # first, which is 1.7 m off the line): a broken line between them, 5 m of paint and 5 m of gap
            if self.road_ground.lanes_each_way(piece) < 2:
                continue
            for side in (3.2, -3.2):
                off = line.offset_curve(side)
                for co in self.lines(off.intersection(inner).difference(keep_out)):
                    P = HP.Path(np.c_[co, np.zeros(len(co))])
                    d = 0.0
                    while d + 5.0 <= P.L:
                        self.paint(P.xy(d, 0.0), P.xy(d + 5.0, 0.0), 0.15)
                        d += 10.0

    def traced(self, name="terminal_paint.json"):
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), name)
        return json.load(open(path)) if os.path.exists(path) else {}

    # (the traced paint's curves, as the road graph's berths read them too: pipeline/traced.py)
    smooth = staticmethod(lambda co, *a: __import__("traced").smooth(co, *a))
    curve = staticmethod(lambda co, *a: __import__("traced").curve(co, *a))

    def stand(self):
        """Where the buses stand in front of Hachiko, the west exit's bus pool: inside its painted loop
        (terminal_paint.json), which is closed across its foot."""
        from shapely.geometry import Polygon
        lo = self.traced().get("loop") or []
        if len(lo) < 3:
            return None
        return Polygon(self.curve(lo)).buffer(0)

    def traced_paint(self):
        """The bus stand in front of Hachiko, the west exit's bus pool, as the 2023 orthophoto has it
        (cities/shibuya/terminal_paint.json), and the east exit's bus apron's lanes (apron_paint.json): one asphalt
        plain laid out in paint, a loop round where the buses stand with the bays inside it, a dotted lane edge, a
        hatched wedge. Without it the stand read as a dead end of bare asphalt (issue 213)."""
        from shapely.geometry import LineString, Polygon
        T = self.traced()
        # the pool's outline is one open line, 0.45 m wide, rounded; the bays the buses stand in are lines along the
        # buses' axis through each traced point, cut to the loop's inside 0.6 m clear of it, 0.15 m wide. And the east
        # exit's bus apron, its taxi and bus lanes' paint (apron_paint.json, traced as the stand was): each line on
        # whichever level's asphalt it falls, paint() keeping it to that level's own
        loop = self.curve(T["loop"]) if T.get("loop") else None
        bays = __import__("traced").bay_lines(T)
        for co, w in [(c, 0.15) for c in self.traced("apron_paint.json").get("solid", []) + bays] + ([(loop, 0.45)] if loop is not None else []):
            for a, b in zip(co[:-1], co[1:]):
                self.paint(np.asarray(a, float), np.asarray(b, float), w)
        for co in T.get("dotted", []):                   # the bay edge: dashes 0.5 m long every 1.1 m, 0.2 m wide
            P = LineString(co)
            d = 0.0
            while d + 0.5 <= P.length:
                p, q = P.interpolate(d), P.interpolate(d + 0.5)
                self.paint(np.array([p.x, p.y]), np.array([q.x, q.y]), 0.2)
                d += 1.1
        for ring in T.get("hatched", []):   # an outline and stripes at 45 degrees, 0.45 m every 1.5 m
            poly = Polygon(ring)
            co = np.asarray(poly.exterior.coords)
            for a, b in zip(co[:-1], co[1:]):
                self.paint(a, b, 0.15)
            x0, y0, x1, y1 = poly.bounds
            span = (x1 - x0) + (y1 - y0)
            c = x0 - (y1 - y0)
            while c < x1:
                line = LineString([(c, y0), (c + span, y0 + span)]).intersection(poly.buffer(-0.1))
                for seg in self.lines(line):
                    self.paint(seg[0], seg[-1], 0.45)
                c += 1.5 * np.sqrt(2)

    # -- the pavements
    def beds(self):
        """The planted beds OpenStreetMap maps in the paving (landuse=grass: beside A5a and along Dogenzaka-shita's
        footways; their outlines confirmed on Tokyo's 2023 orthophoto, issue 213): each cut from the paving, a granite
        edge 0.12 m wide and 0.14 m high round a clipped lawn 4 cm under it, and its edge a fence to a walker
        (meta rounds, every 0.35 m). What grows in them waits on a photograph."""
        from shapely.geometry import Polygon
        from shapely.ops import unary_union
        out = []
        # (not on Hachiko Square, whose landmark builds its own planters and bed: city.py; OpenStreetMap's are traced from
        # the air and lie off them)
        square = Polygon(_city().HACHIKO_SQUARE).buffer(1.0)
        for w in self.D.ways:
            if w["tags"].get("landuse") not in ("grass", "flowerbed", "planter") or len(w["xy"]) < 4:
                continue
            g = Polygon(w["xy"]).buffer(0)
            if g.intersects(square):
                continue
            g = g.intersection(self.pave).intersection(self.disc)
            for q in getattr(g, "geoms", [g]):
                if q.geom_type == "Polygon" and q.area > 0.8:
                    out.append(q)
        self.bed_polys = out
        self.bed_rounds = []
        if not out:
            return None
        X, top, E = self.X, LIFT + 0.14, 0.12
        for q in out:
            inner = q.buffer(-E)
            X.cover("ground_kerb", q.difference(inner).buffer(0), top, cell=1.0, uvk=1.0 / TEX["granite"][1])
            if not inner.is_empty:
                X.cover("ground_bed", inner, top - 0.04, cell=1.0, uvk=1.0 / TEX["gravel"][1])
            co = np.asarray(q.exterior.coords)
            if Polygon(co).exterior.is_ccw is False:
                co = co[::-1]
            for a, b in zip(co[:-1], co[1:]):       # the edge's outer face, from the paving up to its top
                if np.linalg.norm(b - a) < 0.02:
                    continue
                self.geo.quad("ground_kerb", self.Gp(*b, LIFT), self.Gp(*a, LIFT), self.Gp(*a, top), self.Gp(*b, top))
            L = q.exterior.length
            n = max(3, int(L / 0.35))
            self.bed_rounds += [[round(p.x, 2), round(p.y, 2), 0.2] for p in (q.exterior.interpolate(i * L / n) for i in range(n))]
        return unary_union(out)

    def pavements(self):
        X, A = self.X, self.A
        plaza = self.box(PLAZA[0], PLAZA[1], PLAZA[2], PLAZA[3])
        bed = self.beds()
        pave = self.pave.difference(bed).buffer(0) if bed is not None else self.pave
        X.cover("ground_sett", pave.intersection(plaza).buffer(0), LIFT + 0.01, cell=2.0, uvk=1.0 / self.K.TEXTURES["plaza"][1])
        X.cover("ground_paver", pave.difference(plaza).buffer(0), LIFT + 0.01, cell=2.0, uvk=1.0 / TEX["paver"][1])
        self.geo.walls += [(np.asarray(a), np.asarray(b), self.T(*a), self.T(*a) + 4.0) for poly in getattr(self.solids, "geoms", [self.solids])
                           for a, b in zip(list(poly.exterior.coords)[:-1], list(poly.exterior.coords)[1:]) if np.linalg.norm(np.subtract(a, b)) > 1.0]
        # a cast-iron grate round each tree that stands in the paving (OpenStreetMap's trees)
        from shapely.geometry import Point
        for n in self.D.nodes:
            if n["tags"].get("natural") == "tree" and self.pave.contains(Point(*n["xy"]).buffer(0.8)):
                X.decal("ground_iron", self.Gp(*n["xy"]), (1, 0), 1.3, 1.3, uv=A.uv("tree_grate"), h=LIFT + 0.02)

    def tactile(self):
        """The yellow blocks as Japan lays them (scramble.tactile_layout, from the footways OpenStreetMap tags
        tactile_paving=yes): guide blocks in straight runs along the paving's grid, their bars along the way; a
        warning block at each bend and branch; a row of warning blocks two deep where a line meets a kerb."""
        lay = self.S.tactile_layout(self.D, self.plan)
        T = self.S.TACT
        for a, b in lay["runs"]:
            a, b = np.asarray(a, float), np.asarray(b, float)
            L = float(np.linalg.norm(b - a))
            f = (b - a) / L
            r = np.array([f[1], -f[0]])
            n = max(1, int(round(L / T)))
            # (uv: across the block along u, so that the bars run along the line; a block a unit of v)
            for i0 in range(0, n, 8):
                d0, d1 = L * i0 / n, L * min(n, i0 + 8) / n
                p0, p1 = a + f * d0, a + f * d1
                q = [self.Gp(*(p0 - r * T / 2), LIFT + 0.022), self.Gp(*(p0 + r * T / 2), LIFT + 0.022), self.Gp(*(p1 + r * T / 2), LIFT + 0.022), self.Gp(*(p1 - r * T / 2), LIFT + 0.022)]
                self.geo.quad("ground_tact_bar", *q, uv=[(0, i0), (1, i0), (1, min(n, i0 + 8)), (0, min(n, i0 + 8))], n=UP)
        for c, f, nw, nd in lay["dots"]:
            c, f = np.asarray(c, float), np.asarray(f, float)
            l = np.array([-f[1], f[0]])
            q = [c + f * s * nw * T / 2 + l * t * nd * T / 2 for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            self.geo.quad("ground_tact_dot", *[self.Gp(*p, LIFT + 0.024) for p in q], uv=[(0, 0), (nw, 0), (nw, nd), (0, nd)], n=UP)

    # -- what stands on the kerbs
    def guards(self):
        """The white guard pipes along the kerbs (scramble.guard_runs: the same runs the landmarks make solid),
        drawn finely: a post every 2 m on a base plate, two rails."""
        G = self.geo
        from shapely.geometry import Point
        # (none along a floor the level lays itself, `no_guard`: a hall's forecourt opens onto its road, and a fence
        # there stood across the way the story walks to the lift)
        clear = getattr(self, "no_guard", None)
        runs = []
        for run in self.S.guard_runs(self.plan):
            part = []
            for q in list(run) + [None]:
                if q is not None and (clear is None or clear.distance(Point(*q)) > 1.5):
                    part.append(q)
                    continue
                if len(part) > 2:
                    runs.append(part)
                part = []
        for run in runs:
            pts = [self.Gp(*q, LIFT + 0.01) for q in run]
            for p in pts:
                G.cylinder("metal_guard", p, 0.038, 0.8, 8)
                G.lathe("metal_guard", p, [(0.07, 0.0), (0.07, 0.012), (0.04, 0.03)], segs=8)
            for h in (0.42, 0.74):
                G.tube("metal_guard", [p + UP * h for p in pts], 0.024, 6)

    def lamps(self):
        """Tall tapered steel posts with a flat LED head out over the road (the square's and the junction's own, from
        photographs), on the pavement 0.9 m behind the kerb, about 26 m apart; their light is the bake's."""
        from shapely.geometry import Point
        from shapely.geometry import Polygon
        from shapely.ops import unary_union
        centre, R = np.asarray(self.centre), self.r
        placed = []
        # (none under what is raised over the ground lower than the post: the station over the west exit's roads has its
        # underside at 3.9 m, and once the level's plan stopped counting it as standing (issue 213) a 9 m post stood
        # through it, in the way frame 6's car leaves its stop)
        over = unary_union([Polygon(s["ring"]).buffer(0) for s in self.D.solids
                            if len(s["ring"]) >= 3 and 2.5 <= s.get("base", 0) < 10.0]).buffer(2.0)
        for co in self.lines(self.roads.buffer(KERB_M + 0.9).boundary.intersection(self.pave)):
            P = HP.Path(np.c_[co, np.zeros(len(co))])
            d = 6.0
            while d < P.L - 2:
                q, t, r = P.at(d)
                q = q[:2]
                to_road = r if self.roads.contains(Point(*(q + r * 1.5))) else -r
                if (np.linalg.norm(q - centre) < R - 8 and not self.walks.buffer(1.5).contains(Point(*q)) and self.solids.distance(Point(*q)) > 1.2
                        and all(np.linalg.norm(q - p) > 20 for p in placed) and not over.contains(Point(*q))
                        and self.plan.footways.distance(Point(*q)) > 1.0 and not self.plan.mouths.contains(Point(*q))):   # (never in a walker's way)
                    placed.append(q)
                    PT.lamp_post(self.geo, q, math.atan2(to_road[1], to_road[0]), self.T(*q) + LIFT + 0.01, h=9.0, arms=((1.9, 8.6),),
                                 low=(-0.9, 4.6), mat="metal_pole", light="lamp_head", rgb=(1.0, 0.9, 0.76), power=230.0)
                    d += 26.0
                else:
                    d += 3.0
        self.lamp_at = placed

    # -- the fronts round the junction
    def seen(self, mid, n):
        """Whether a wall's middle can be seen from somewhere a player stands (the junction's roads and pavements
        within 70 m): from in front of it, with no building between."""
        from shapely.geometry import LineString
        p = np.asarray(mid) + np.asarray(n) * 0.4
        for e in self.eyes:
            if (e - mid) @ n > 1.5 and np.linalg.norm(e - mid) < 130 and not self.block.intersects(LineString([e, p])):
                return True
        return False

    def fronts(self):
        """Each wall a player can see, of the buildings round the junction that the landmarks do not draw whole: a
        skin OUT in front of the city's plain wall. A glazed street floor between piers on a dark stone foot, onto
        a lit shop; above it, storey by storey, facing tile or panel with windows set back in their reveals, frames,
        sills, and a coping on the parapet. The landmarks' signs and screens hang in front of it as before."""
        from shapely.geometry import Point, Polygon
        from shapely.ops import unary_union
        from shapely.prepared import prep
        G, D = self.geo, self.D
        c = np.asarray(self.centre)
        # whole buildings scramble.py draws (QFRONT, 109, MAGNET, Seibu, the station) keep their own fronts
        whole = {"w136691386", "w55895868", "w55896465", "w136692137", "w136692134", "w904652357", "w116710254"}
        L = json.load(open(os.path.join(ROOT, "web", "data", "shibuya", "landmarks.json")))
        gone = set(L.get("hidden", [])) | set(L.get("demolished", []))
        near = [(Polygon(s["ring"]).buffer(0), s) for s in D.solids if len(s["ring"]) >= 3 and np.linalg.norm(np.mean(s["ring"], axis=0) - c) < 160
                and s.get("base", 0) < 2.5 and s["si"] not in gone]
        self.block = prep(unary_union([p.buffer(-0.25) for p, _ in near if p.area > 4]))
        walk = self.roads.union(self.pave).intersection(Point(*c).buffer(70))
        x0, y0, x1, y1 = walk.bounds
        self.eyes = [np.array([x, y]) for x in np.arange(x0, x1, 7.0) for y in np.arange(y0, y1, 7.0) if walk.contains(Point(x, y))]
        self.allp = allp = unary_union([p for p, _ in near]).buffer(0.3)
        # what the landmarks hang on these walls (signs, prints, screens, their boxes and frames): the skin leaves the
        # wall behind each alone, so that nothing of it stands in front of a picture (tools/sign_clear.py's rule)
        M = L["materials"]
        self.hung = []
        for m in L["meshes"]:
            mt = M.get(m["material"], {})
            if not (mt.get("map") or "screen" in m["material"] or "print" in m["material"] or "atlas" in m["material"]):
                continue
            P = np.asarray(m["position"], float).reshape(-1, 3)
            I = np.asarray(m.get("index") or np.arange(len(P)), np.int64).reshape(-1, 3)
            T = P[I]
            keep = np.linalg.norm(T.mean(1)[:, :2] - c, axis=1) < 150
            self.hung += [t for t in T[keep] if t[:, 2].max() - t[:, 2].min() > 0.4]
        n_faces = 0
        for poly, s in near:
            h = s["top"] - s.get("base", 0)
            if s["osm"] in whole or h < 7 or h > 62 or poly.area < 25 or np.linalg.norm(np.asarray(poly.centroid.coords[0]) - c) > 115 or self.skip_front(s, poly):
                continue
            # (a sliver the survey left on a footprint, a hand's breadth across, is opened away: its edges would carry
            # windows with nothing behind them, seen from behind: tools/sign_check.py --hero)
            opened = poly.buffer(-0.15, join_style=2).buffer(0.15, join_style=2)   # (what is under 0.3 m across)
            opened = max(getattr(opened, "geoms", [opened]), key=lambda q: q.area) if not opened.is_empty else poly
            if poly.symmetric_difference(opened).area > 0.05:
                poly = opened
            self.cur = s                                   # (whose walls these are, for a level that dresses some itself)
            rng = np.random.default_rng(sum(ord(ch) for ch in (s["osm"] or str(s["si"]))) * 7919 % (2 ** 31))
            wall = ("wall_white", "wall_cream", "wall_grey")[int(rng.integers(3))]
            ribbon = rng.random() < 0.4                    # an office floor's ribbon windows, or punched ones
            own = FRONTS.get(s["osm"] or f"s{s['si']}")
            if own:
                wall, ribbon = own["wall"], own["ribbon"]
            rep = self.K.TEXTURES[materials()[wall]["tex"]][1]
            co = np.asarray(poly.exterior.coords)[:-1]
            if poly.exterior.is_ccw:
                co = co[::-1]                              # clockwise: the outside is on the left of the way round
            top = s["ground"] + s["top"]
            for i in range(len(co)):
                a, b = co[i], co[(i + 1) % len(co)]
                Ln = float(np.linalg.norm(b - a))
                if Ln < 3.2:
                    continue
                u = (b - a) / Ln
                n = np.array([-u[1], u[0]])
                mid = (a + b) / 2
                # (a wall against a neighbour is no front; nor one no player sees)
                if allp.contains(Point(*(mid + n * 1.2))) or not self.seen(mid, n):
                    continue
                # (nor the edge of a sliver the survey left on a footprint, a hand's breadth across: its windows would
                # stand in the air with nothing behind them, seen from behind: tools/sign_check.py --hero)
                if not poly.contains(Point(*(mid - n * 0.8))):
                    self.slivers = getattr(self, "slivers", 0) + 1
                    continue
                F = PT.Frame(b, a)
                self.front(F, Ln, self.T(*(mid + n * 0.8)) + LIFT, top, wall, rep, ribbon, rng, self.behind(F, Ln))
                G.walls.append((a + n * OUT, b + n * OUT, self.T(*mid), top))
                n_faces += 1
        print(f"tall signs: {getattr(self, 'towers', 0)}")
        print(f"fronts: {n_faces} walls dressed, seen from {len(self.eyes)} places ({getattr(self, 'slivers', 0)} slivers' edges left bare)")

    standing = None   # (scramble.Plan's test of what stands on the ground; a level under a deck gives its own)
    cur = None        # the building whose walls fronts() is dressing

    def sills(self, F, Ln):
        """Whether a wall's windows get their sills (4 cm of stone under each: a level whose fronts stand far from where
        it is walked leaves them off the far ones, hero_miyamasu.py)."""
        return True

    def skip_front(self, s, poly):
        """Whether a building's walls are another level's to dress (a second level, hero_miyamasu.py, leaves the
        Scramble's own alone, so that no wall is drawn twice)."""
        return False

    def qfront_base(self):
        """QFRONT's street floor under its canopy, which the landmark draws as one plain band: the shopfront line a
        metre behind the building's face, glazed from a stone foot to the canopy's soffit onto the shops (the
        coffee shop's stair hall, the bookshop's entrance), and the building's round columns in silver cladding
        standing free in front of it, as the photographs show."""
        from shapely.geometry import Polygon
        SC = self.S
        G, A, D = self.geo, self.A, self.D
        Q = SC.QFRONT
        s = next((s for s in D.solids if s["osm"] == Q["osm"] and s["top"] > 40), None)
        if not s:
            return
        R = Q["round_m"]
        O = Polygon(s["ring"]).buffer(-R, join_style=2).buffer(R, resolution=6)
        cen, toward = np.array(O.centroid.coords[0]), np.asarray(Q["toward"])
        front = lambda mid, n: (toward - cen) @ n / np.linalg.norm(toward - cen) > -0.25 and (mid - cen) @ (toward - cen) > -8.0
        zs = s["ground"] + Q["shop_m"] - 0.55              # the canopy's soffit
        n_bays = 0
        for a, b, n, L in SC.ring_edges(O.buffer(-1.0 + OUT, join_style=2)):
            mid = (a + b) / 2
            if L < 0.6 or not front(mid, n):
                continue
            F = PT.Frame(a, b) if np.allclose(PT.Frame(a, b).n, n, atol=0.05) else PT.Frame(b, a)
            g = self.T(*(mid + n * 1.5)) + LIFT
            nb = max(1, int(round(L / 3.0)))
            bw = L / nb
            for j in range(nb):
                u0, u1 = j * bw, (j + 1) * bw
                z0 = g + 0.3
                # (the coffee shop's and the bookshop's, as the names on its canopy say)
                key = f"shop{SHOP['shops'].index(('cafe', 'books')[(n_bays // 2) % 2])}"
                half = n_bays % 2
                uv = shop_uv(A, key, half / 2, (half + 1) / 2, z0 - g, zs - g, zs - g)
                G.quad("glow_shop", F.P(u0, 0.0, z0), F.P(u1, 0.0, z0), F.P(u1, 0.0, zs), F.P(u0, 0.0, zs), uv=uv, n=F.N, emit=(A.mean[key], 1.3))
                PT.fbox(G, "wall_foot", F, u0, u1, 0.0, 0.05, g, z0, TEX["dark"][1], faces=("front", "top"))
                PT.fbox(G, "metal_alu", F, u0 - 0.035, u0 + 0.035, 0.0, 0.08, z0, zs, faces=("front", "left", "right"))
                PT.fbox(G, "metal_alu", F, u0, u1, 0.0, 0.07, g + 2.5, g + 2.56, faces=("front", "top", "bottom"))
                PT.fbox(G, "metal_alu", F, u0, u1, 0.0, 0.07, zs - 0.08, zs, faces=("front", "bottom"))
                n_bays += 1
        # the columns, on the building's face line, 5.4 m apart along the front
        acc, last, n_cols = 2.7, None, 0
        for a, b, n, L in SC.ring_edges(O.buffer(-0.35, join_style=2)):
            if not front((a + b) / 2, n):
                last = None
                continue
            for t in np.arange(0.0, L, 0.3):
                p = a + (b - a) * (t / L)
                acc += 0.3
                if acc >= 5.4:
                    acc = 0.0
                    g = self.T(*p) + LIFT
                    G.tube("metal_alu", [(p[0], p[1], g), (p[0], p[1], zs)], 0.3, segs=14)
                    G.tube("wall_foot", [(p[0], p[1], g), (p[0], p[1], g + 0.25)], 0.34, segs=14)
                    n_cols += 1
        print(f"QFRONT's street floor: {n_bays} bays of glass, {n_cols} columns")

    # -- the street's signs (issue 57)
    # {osm way: {"blades": n, "boxes": n, "name": text}}: the signs a level hangs on a building's fronts. The Scramble's:
    # the west side of Meiji-dori up from Miyamasuzaka-shita, within this level's reach (hero_miyamasu.py skip_front),
    # as the photographs show it: 渋谷パークサイド共同ビル's south front over the street with its tall signs and boxes,
    # and the slim towers behind it, each a tall sign down its narrow south face
    SIGNED = {
        "w116806280": {"blades": 2, "boxes": 3},    # 渋谷パークサイド共同ビル
        "w138670889": {"blades": 1},                # the slim tower beyond it (47 m)
        "w749184350": {"blades": 1},                # and its low neighbour
    }

    CROSSING = CROSSING
    postered = ()     # the ways whose poster is up

    def faces_crossing(self, F, Ln):
        """Whether the front being dressed is one of the crossing's, and turned to it."""
        to = np.asarray(self.centre) - (F.a + F.b) / 2
        d = np.linalg.norm(to)
        return (self.cur or {}).get("osm") in self.CROSSING and d < 75 and to @ F.n > 0.25 * d

    def poster(self, F, Ln, g, gf, top, hung):
        """The crossing's one poster on this building, on the first of its faces with the room: its place in the wall's
        frame, which the windows then leave alone (behind()), or None."""
        osm = self.cur["osm"]
        w, h = POSTER_M
        if osm in self.postered or Ln < w + 3.4 or top - g < gf + h + 1.5:
            return None
        clear = lambda u0, u1, z0, z1: not any(u0 < q[1] and u1 > q[0] and z0 < q[3] and z1 > q[2] for q in hung)
        for z in np.arange(top - h - 1.2, g + gf + 0.9, -0.5):
            for u in np.arange(1.9, Ln - w - 1.4, 0.5):
                if clear(u - 0.3, u + w + 0.3, z - 0.3, z + h + 0.5):
                    self.postered = (*self.postered, osm)
                    G, A, k, o = self.geo, self.A, self.CROSSING[osm], OUT + 0.12
                    PT.fbox(G, "metal_guard", F, u - 0.1, u + w + 0.1, 0.0, o, z - 0.1, z + h + 0.1, faces=("left", "right", "top", "bottom"))
                    for a, b, c, d in ((u - 0.1, u, z - 0.1, z + h + 0.1), (u + w, u + w + 0.1, z - 0.1, z + h + 0.1), (u, u + w, z - 0.1, z), (u, u + w, z + h, z + h + 0.1)):
                        G.quad("metal_guard", F.P(a, o, c), F.P(b, o, c), F.P(b, o, d), F.P(a, o, d))
                    G.quad("glow_shop", F.P(u, o, z), F.P(u + w, o, z), F.P(u + w, o, z + h), F.P(u, o, z + h), uv=poster_uv(A, k), n=F.N, emit=(A.mean[f"poster{k}"], 1.0))
                    for q in (0.17, 0.5, 0.83):                                      # the lamps over it, on their arms
                        x = u + w * q
                        PT.fbox(G, "metal_guard", F, x - 0.03, x + 0.03, o, o + 0.75, z + h + 0.32, z + h + 0.38, faces=("left", "right", "top", "bottom"))
                        G.quad("glow_shop", F.P(x - 0.3, o + 0.6, z + h + 0.3), F.P(x + 0.3, o + 0.6, z + h + 0.3), F.P(x + 0.3, o + 0.8, z + h + 0.22), F.P(x - 0.3, o + 0.8, z + h + 0.22), uv=[A.uv("strip")[0]] * 4)
                    return (u - 0.1, u + w + 0.1, z - 0.1, z + h + 0.1)
        return None

    def crowd_signs(self, F, Ln, g, gf, floors, st, top, who, hung):
        """A front on the crossing: at each corner a stack of tenants' signs from over the shops to the parapet, larger than
        the lanes' own, and a floor's lit boxes between its windows and those under them."""
        from shapely.geometry import Point
        G, A, o = self.geo, self.A, OUT
        clear = lambda u0, u1, z0, z1: not any(u0 < q[1] and u1 > q[0] and z0 < q[3] and z1 > q[2] for q in hung)
        k0, n = 1.5, 0
        ph = PANEL_M[1] * k0 + 0.04
        for side, u in enumerate((0.5, Ln - 0.5) if Ln > 6 else (0.5,)):
            tip = F.a + F.t * u + F.n * (o + 0.2 + PANEL_M[0] * k0)
            if self.allp.contains(Point(*tip)):
                continue
            # (the longest run of the wall with no picture on it or close beside it)
            z, best = g + gf + 0.45, (0.0, 0.0)
            cuts = sorted((q[2], q[3]) for q in hung if q[0] < u + 0.5 and q[1] > u - 0.5)
            for a, b in [*cuts, (top, top)]:
                best = max(best, (a - 0.3 - z, z))
                z = max(z, b + 0.3)
            m = int(best[0] // ph)
            if m < 3:
                continue
            q = who * 7 + side * 11 + int(abs(F.a[0]))
            keys = [t for t in (self.tenants(who, f)[2] for f in range(floors)) if t]
            keys = list(dict.fromkeys([*keys, *(PANEL_KEYS[(q + i * 5) % len(PANEL_KEYS)] for i in range(len(PANEL_KEYS)))]))[:m]
            self.tower(F, u, best[1], keys if side else keys[::-1], k0)
            n += 1
        h = 0.92
        w = h * 176 / (BOX_H - 2)
        slots = max(1, int((Ln - 2.6) // (w + 0.35)))
        for f in range(1, floors):
            z = g + gf + f * st - 0.12
            key, turn = who * 5 + f * 7, np.random.default_rng(who * 53 + f + int(abs(F.a[1])))
            first = int(turn.integers(2))
            for i in range(slots):
                if slots > 1 and (i + first) % 2 and turn.random() < 0.72:                  # (a tenant's own windows, not the whole wall)
                    continue
                u = Ln * 0.5 + (i - (slots - 1) / 2) * (w + 0.35) - w / 2
                if not clear(u - 0.1, u + w + 0.1, z - h / 2 - 0.1, z + h / 2 + 0.1):
                    continue
                a, b, c, d = u, u + w, z - h / 2, z + h / 2
                PT.fbox(G, "wall_char", F, a, b, o, o + 0.22, c, d, faces=("left", "right", "top", "bottom"))
                K_ = (key + (i // 3) * 5) % len(BOX_SIGNS)
                G.quad("glow_shop", F.P(a, o + 0.22, c), F.P(b, o + 0.22, c), F.P(b, o + 0.22, d), F.P(a, o + 0.22, d), uv=box_uv(A, K_), n=F.N, emit=(A.mean[f"boxes{K_ // BOXES}"], 1.0))
        self.towers = getattr(self, "towers", 0) + n

    def sign_cells(self):
        """The signs' faces, where the atlas has room (no bigger an atlas on a phone)."""
        for t, l in PANELS.items():
            for i in range(len(l)):
                self.A.free(f"panel_{t}{i}", *PANEL_PX, draw_panel(t, i))
        self.A.free("fan", 46, 34, draw_fan)
        self.A.free("strip", 8, 8, lambda img, r: _paste(img, r, np.full((r[3], r[2], 3), (212, 202, 178), float)))   # (a line of light, at the table's most for a sign)
        for k in range(len(POSTERS) if self.CROSSING else 0):
            self.A.free(f"poster{k}", POSTER_PX[1], POSTER_PX[0], draw_poster(k))
        if not self.SIGNED:
            return
        A = self.A
        for c in range(len(BOX_SIGNS) // BOXES):
            A.free(f"boxes{c}", 176, BOXES * BOX_H, draw_boxes(c))
        for osm, sp in self.SIGNED.items():
            if sp.get("name"):
                A.free(f"name_{osm}", 360, 50, draw_name(sp["name"]))
        self.signed = {}

    def hang(self, F, Ln, g, top, hung):
        """After a front is dressed: its signs, if its building has some (SIGNED) and the face is one frame 5 looks at."""
        osm = (self.cur or {}).get("osm")
        spec = self.SIGNED.get(osm)
        if not spec or Ln < 3.2:
            return
        mid = (F.a + F.b) / 2
        to = np.asarray(STAND) - mid
        if to @ F.n < 0.3 * np.linalg.norm(to):        # only the faces the frame looks at
            return
        self.signs(osm, spec, F, Ln, g, top, hung)

    def signs(self, osm, spec, F, Ln, g, top, hung):
        """A front's signs (SIGNED): its name high on its longest face, lit boxes over its shops, and its tall
        tenant signs standing out from an end of the face, read from up and down the street."""
        G, A = self.geo, self.A
        done = self.signed.setdefault(osm, {"blades": 0, "boxes": 0, "name": 0})
        free = lambda u0, u1, z0, z1: not any(u0 < h[1] and u1 > h[0] and z0 < h[3] and z1 > h[2] for h in hung)
        Hh = top - g
        gf = 4.3 if Hh > 11 else 3.3
        o = OUT
        nbox = len(BOX_SIGNS)
        lit = lambda key, *P, uv=None: G.quad("glow_shop", *P, uv=uv or A.uv(key), emit=(A.mean[key], 1.0))
        # the name, once, on a face long enough for it
        if spec.get("name") and not done["name"] and Ln >= 12 and Hh > 16:
            w = min(Ln * 0.6, 15.0)
            h = w / 7.2
            u0, z1 = (Ln - w) / 2, top - 1.4
            if free(u0, u0 + w, z1 - h, z1):
                PT.fbox(G, "wall_char", F, u0 - 0.15, u0 + w + 0.15, o, o + 0.2, z1 - h - 0.15, z1 + 0.15, faces=("front", "left", "right", "top", "bottom"))
                lit(f"name_{osm}", F.P(u0, o + 0.205, z1 - h), F.P(u0 + w, o + 0.205, z1 - h), F.P(u0 + w, o + 0.205, z1), F.P(u0, o + 0.205, z1))
                done["name"] = 1
        # lit boxes on the band over the shops, one to each shop's width along the face
        z0, z1 = g + gf - 0.8, g + gf - 0.22
        slots = max(1, min(3, int(Ln // 5.5)))
        for i in range(slots):
            if self.boards or done["boxes"] >= spec.get("boxes", 0):   # (its shops have their own boards there)
                break
            u = Ln * (i + 0.5) / slots
            w = min(Ln / slots * 0.62, 4.8)
            a = u - w / 2
            if w < 2.0 or not free(a, a + w, z0, z1):
                continue
            k = (sum(ord(ch) for ch in osm) + done["boxes"] * 5) % nbox
            PT.fbox(G, "wall_char", F, a, a + w, o, o + 0.16, z0, z1, faces=("front", "left", "right", "top", "bottom"))
            lit("boxes0", F.P(a + 0.04, o + 0.165, z0 + 0.04), F.P(a + w - 0.04, o + 0.165, z0 + 0.04), F.P(a + w - 0.04, o + 0.165, z1 - 0.04), F.P(a + 0.04, o + 0.165, z1 - 0.04), uv=box_uv(A, k))
            done["boxes"] += 1
        # the tall tenant signs, 0.9 m out from the wall at an end of the face, from over the shops' band
        h = min(Hh - gf - 2.5, 16.0)
        for u in (Ln - 0.9, 0.9):
            if done["blades"] >= spec.get("blades", 0) or h < 5.0:
                break
            b0, b1 = g + gf + 0.4, g + gf + 0.4 + h
            if not free(u - 0.3, u + 0.3, b0, b1):
                continue
            self.tower(F, u, b0, [PANEL_KEYS[(sum(ord(ch) for ch in osm) * 7 + done["blades"] * 11 + k * 5) % len(PANEL_KEYS)] for k in range(int(h // (PANEL_M[1] + 0.04)))])
            done["blades"] += 1

    def tower(self, F, u, z, keys, k0=1.0):
        """A tall sign standing out from a wall at u, from z up: a panel to each tenant, lit on both its faces, and on the
        narrow edge it turns to the pavement in its own ground's colour; arms to the wall every other panel."""
        G, A, o = self.geo, self.A, OUT
        (w, h), t = (q * k0 for q in PANEL_M), 0.1 * k0
        u0, u1, q0, q1 = u - t, u + t, o + 0.16, o + 0.16 + w
        for k, key in enumerate(keys):
            a, b, c = z + k * (h + 0.04), z + k * (h + 0.04) + h, f"panel_{key}"
            emit = (A.mean[c], 1.0)
            G.quad("glow_shop", F.P(u0, q0, a), F.P(u0, q1, a), F.P(u0, q1, b), F.P(u0, q0, b), uv=A.uv(c), emit=emit)   # read from one way along the street
            G.quad("glow_shop", F.P(u1, q1, a), F.P(u1, q0, a), F.P(u1, q0, b), F.P(u1, q1, b), uv=A.uv(c), emit=emit)   # and from the other
            x, y, _, ph = A.cells[c]
            e = [((x + 2.5) / A.size, 1 - (y + ph - 2.5) / A.height)] * 4
            G.quad("glow_shop", F.P(u0, q1, a), F.P(u1, q1, a), F.P(u1, q1, b), F.P(u0, q1, b), uv=e, n=F.N)
            if k % 2 == 0:
                PT.fbox(G, "metal_alu", F, u - 0.03, u + 0.03, o, q0, a + h * 0.5 - 0.03, a + h * 0.5 + 0.03, faces=("left", "right", "bottom"))
        top = z + len(keys) * (h + 0.04)
        PT.fbox(G, "wall_char", F, u0, u1, q0, q1, z - 0.05, top, faces=("top", "bottom"))

    def tenants(self, who, f):
        """The tenant of a building's floor f over its shops: (its rooms or None, how late it keeps, its trade for a sign)."""
        let = np.random.default_rng(who * 131 + f)
        kinds = TENANTS_UP[int(let.choice(len(TENANTS_UP), p=LOW if f < 2 else HIGH))]
        keep = int(let.choice(8, p=OFFICE_KEEPS))
        trade = None if kinds is None else kinds[0] if kinds[0] in PANELS else "other"
        if trade == "office" and let.random() < 0.6:           # (a clinic, a karaoke, a mahjong parlour has windows as an office has)
            trade = "other"
        return kinds, keep, trade and f"{trade}{int(let.integers(len(PANELS[trade])))}"

    def dress(self, F, Ln, g, gf, floors, st, top, who, wins, ribbon, hung):
        """What hangs on a front over its shops: its tenants' tall signs at its ends, standing out over the pavement, and
        between the windows what the building runs on: a rainwater pipe, a cable duct, the condensers of who has none on
        the roof."""
        from shapely.geometry import Point
        G, A, o = self.geo, self.A, OUT
        rng = np.random.default_rng(who * 389 + int(abs(F.a[0] * 11 + F.a[1] * 17)))
        clear = lambda u0, u1, z0, z1: not any(u0 < h[1] and u1 > h[0] and z0 < h[3] and z1 > h[2] for h in hung)
        near = self.faces_crossing(F, Ln)
        if near:
            self.crowd_signs(F, Ln, g, gf, floors, st, top, who, hung)
        keys, seen = [], set()
        for f in range(min(floors, 9)):
            t = self.tenants(who, f)[2]
            if t and t not in seen:
                seen.add(t)
                keys.append(t)
        z = g + gf + 0.45
        keys = keys[:int((top - z) // (PANEL_M[1] + 0.04))]
        tall = len(keys) * (PANEL_M[1] + 0.04)
        signed = (self.cur or {}).get("osm") in self.SIGNED
        n = 0
        at = [(0.42, 0), (Ln - 0.42, 0)] if Ln > 11 else [(0.42, 0)] if rng.random() < 0.5 else [(Ln - 0.42, 0)]
        # (a lane, its other side within 16 m: signs all along it, one to every other pier, set up and down by a panel)
        mid = (F.a + F.b) / 2
        if any(self.allp.contains(Point(*(mid + F.n * q))) for q in (6.0, 9.0, 12.0, 15.0)):
            nb = max(1, int(round(Ln / (4.2 if ribbon else 3.3))))
            at += [(j * Ln / nb, 1 + (j // 2) % 2) for j in range(2, nb - 1, 2)]
        for u, up in at:
            tip = F.a + F.t * u + F.n * (o + 1.3)
            # (not over a picture's face or beside one, where it would stand before it; nor into a neighbour's wall)
            if near or signed or Ln < 4.0 or len(keys) < 2 or not clear(u - 1.8, u + 1.8, z - 0.3, z + tall + 1.6) or self.allp.contains(Point(*tip)) or self.allp.contains(Point(*(tip + F.t * 0.5))) or self.allp.contains(Point(*(tip - F.t * 0.5))):
                continue
            mine = keys if u < Ln / 2 else keys[::-1]
            if up:                                             # (three or four of them, from another tenant on each)
                q = int(rng.integers(len(keys)))
                mine = (keys[q:] + keys[:q])[:max(2, min(4, len(keys) - 1))]
            self.tower(F, u, z + (PANEL_M[1] * 0.5 if up == 2 else 0.0), mine)
            n += 1
        if not ribbon:
            u = 0.16 if rng.random() < 0.5 else Ln - 0.16
            if clear(u - 0.1, u + 0.1, g + gf, top):
                G.tube("metal_alu", [F.P(u, o + 0.07, g + gf), F.P(u, o + 0.07, top)], 0.05, segs=6)                       # the rainwater pipe
            if Ln > 7 and clear(Ln * 0.5 - 0.1, Ln * 0.5 + 0.1, g + gf, top) and not any(w[0] < Ln * 0.5 + 0.08 and w[1] > Ln * 0.5 - 0.08 for w in wins):
                PT.fbox(G, "metal_guard", F, Ln * 0.5 - 0.07, Ln * 0.5 + 0.07, o, o + 0.07, g + gf, top - 0.6, faces=("front", "left", "right"))   # a cable duct between two windows
            for (u0, u1, z0, _, _, k, _) in wins:                                                                        # a condenser on its brackets under a window
                if k in ("dark", "office", "meeting") or rng.random() > 0.45 or z0 - 0.75 < g + gf:
                    continue
                c = u0 + 0.5
                PT.fbox(G, "metal_guard", F, c - 0.4, c + 0.4, o + 0.06, o + 0.36, z0 - 0.72, z0 - 0.14, faces=("left", "right", "top", "bottom"))
                G.quad("glow_shop", F.P(c - 0.4, o + 0.36, z0 - 0.72), F.P(c + 0.4, o + 0.36, z0 - 0.72), F.P(c + 0.4, o + 0.36, z0 - 0.14), F.P(c - 0.4, o + 0.36, z0 - 0.14), uv=A.uv("fan"), n=F.N)
        self.towers = getattr(self, "towers", 0) + n

    def behind(self, F, Ln):
        """The parts of a wall that a landmark's picture hangs on: [(u0, u1, z0, z1)] in the wall's frame, for each
        upright picture face that lies along the wall within 1.6 m in front of it (or 0.6 m inside it: a wall the
        city draws a little off its sign's)."""
        out = []
        for t in self.hung:
            d = (t[:, :2] - F.a) @ F.n
            u = (t[:, :2] - F.a) @ F.t
            if d.min() < -0.6 or d.max() > 1.6 or u.max() < 0.2 or u.min() > Ln - 0.2 or d.max() - d.min() > 0.5 * (u.max() - u.min()) + 0.3:
                continue
            out.append((max(0.0, u.min() - 0.12), min(Ln, u.max() + 0.12), t[:, 2].min() - 0.12, t[:, 2].max() + 0.12))
        # (two triangles to a face, and faces side by side: joined where they overlap, so that the wall is cut once)
        out.sort()
        merged = []
        for r in out:
            for k, q in enumerate(merged):
                if r[0] <= q[1] + 0.3 and r[1] >= q[0] - 0.3 and r[2] <= q[3] + 0.3 and r[3] >= q[2] - 0.3:
                    merged[k] = (min(q[0], r[0]), max(q[1], r[1]), min(q[2], r[2]), max(q[3], r[3]))
                    break
            else:
                merged.append(r)
        return merged

    def door(self, F, u0, u1, g, z0, z1, uv, mean):
        """A shop's way in, in the middle of a bay: a pair of glass doors 0.9 m wide under the transom, the stone
        foot stopping either side of them, the glass running down to a steel threshold. The leaves' stiles and
        rails and the pull handles are the level's finest parts (geo.fine: drawn near, never on a phone)."""
        G, fine = self.geo, self.geo.fine
        um = (u0 + u1) / 2
        d0, d1 = um - 0.92, um + 0.92
        head = g + 2.25
        for a, b in ((u0, d0), (d1, u1)):
            PT.fbox(G, "wall_foot", F, a, b, 0.0, OUT + 0.03, g, z0, TEX["dark"][1], faces=("front", "top", "left", "right"))
            PT.fbox(G, "metal_alu", F, a, b, 0.02, 0.09, z0, z0 + 0.06, faces=("front", "left", "right", "top", "bottom"))
        (ua, va), (ub, _), (_, vb), _ = uv                             # the shop's floor shows through the leaves' feet
        k = lambda u: ua + (ub - ua) * (u - u0) / (u1 - u0)
        vf = va - (vb - va) * (z0 - g - 0.03) / (z1 - z0)
        G.quad("glow_shop", F.P(d0, 0.03, g + 0.03), F.P(d1, 0.03, g + 0.03), F.P(d1, 0.03, z0), F.P(d0, 0.03, z0),
               uv=[(k(d0), vf), (k(d1), vf), (k(d1), va), (k(d0), va)], n=F.N, emit=(mean, 1.3))
        for x in (d0, d1):                                             # the door frame's jambs, to the ground
            PT.fbox(G, "metal_alu", F, x - 0.035, x + 0.035, 0.02, 0.09, g, z1, faces=("front", "left", "right"))
        PT.fbox(G, "metal_alu", F, d0, d1, 0.0, OUT + 0.05, g, g + 0.03, faces=("front", "top"))                     # the threshold
        for lo, hi, s_ in ((d0 + 0.035, um - 0.004, 1), (um + 0.004, d1 - 0.035, -1)):                           # each leaf
            for (m0, m1, y0, y1) in ((lo, lo + 0.05, g + 0.03, head), (hi - 0.05, hi, g + 0.03, head), (lo, hi, g + 0.03, g + 0.16), (lo, hi, head - 0.06, head)):
                PT.fbox(fine, "metal_alu", F, m0, m1, 0.03, 0.075, y0, y1, faces=("front", "left", "right", "top", "bottom"))
            hx = (hi - 0.11) if s_ > 0 else (lo + 0.11)                # the pull handle by the meeting stiles
            fine.tube("metal_alu", [F.P(hx, 0.125, g + 0.85), F.P(hx, 0.125, g + 1.4)], 0.014, 8)
            for hz in (g + 0.92, g + 1.33):
                fine.tube("metal_alu", [F.P(hx, 0.07, hz), F.P(hx, 0.125, hz)], 0.009, 6)

    def front(self, F, Ln, g, top, wall, rep, ribbon, rng, hung=()):
        G, A = self.geo, self.A
        free = lambda u0, u1, z0, z1: not any(u0 < h[1] and u1 > h[0] and z0 < h[3] and z1 > h[2] for h in hung)
        H = top - g
        gf = 4.3 if H > 11 else 3.3
        floors = max(1, int(round((H - gf - 0.6) / STOREY)))
        st = (H - gf - 0.6) / floors
        nb = max(1, int(round(Ln / (4.2 if ribbon else 3.3))))
        bw = Ln / nb
        pier = 0.32 if ribbon else 0.75                    # the wall left either side of a bay's window
        holes = []
        if self.faces_crossing(F, Ln):
            up = self.poster(F, Ln, g, gf, top, hung)
            hung = [*hung, up] if up else hung
        # the street floor: glass onto the shop between piers, over a stone foot
        # (every shop the next but two of the eight, counted on along the street and round its corners: no two neighbours alike)
        rng.integers(8)
        shop_of = {}
        for j in range(nb):
            u0, u1 = j * bw + 0.3, (j + 1) * bw - 0.3
            z0, z1 = g + 0.38, g + gf - 0.85
            if u1 - u0 < 1.2 or not free(u0 - 0.1, u1 + 0.1, g, z1 + 0.1):
                continue
            holes.append((u0, u1, g, z1))
            if j // 2 not in shop_of:
                self.n_shop = getattr(self, "n_shop", -3) + 3
                shop_of[j // 2] = self.n_shop % SHOPS
            key = f"shop{shop_of[j // 2]}"
            half = j % 2                                    # a shop's picture runs across two bays
            uv = shop_uv(A, key, half / 2, (half + 1) / 2, z0 - g, z1 - g, z1 - g)
            G.quad("glow_shop", F.P(u0, 0.03, z0), F.P(u1, 0.03, z0), F.P(u1, 0.03, z1), F.P(u0, 0.03, z1), uv=uv, n=F.N,
                   emit=(A.mean[key], 1.3))
            door = j % 2 == 1 and u1 - u0 >= 2.3                      # every second bay is the shop's way in
            if door:
                self.door(F, u0, u1, g, z0, z1, uv, A.mean[key])
            else:
                PT.fbox(G, "wall_foot", F, u0, u1, 0.0, OUT + 0.03, g, z0, TEX["dark"][1], faces=("front", "top"))
            for (m0, m1, y0, y1) in ((u0, u1, z1 - 0.07, z1), (u0, u1, z0, z0 + 0.06), (u0, u0 + 0.06, z0, z1), (u1 - 0.06, u1, z0, z1)):
                if door and y1 - y0 < 0.1 and y0 == z0:
                    continue                                          # (no sill rail across a doorway)
                PT.fbox(G, "metal_alu", F, m0, m1, 0.02, 0.09, y0, y1, faces=("front", "left", "right", "top", "bottom"))
            for t in (() if door else (0.5,) if u1 - u0 < 2.6 else (0.34, 0.67)):
                um = u0 + (u1 - u0) * t
                PT.fbox(G, "metal_alu", F, um - 0.03, um + 0.03, 0.02, 0.08, z0, z1, faces=("front", "left", "right"))
            PT.fbox(G, "metal_alu", F, u0, u1, 0.02, 0.07, g + 2.25, g + 2.31, faces=("front", "top", "bottom"))     # the transom over the doors
            # the reveal's soffit and jambs
            G.quad(wall, F.P(u1, 0.03, z1), F.P(u0, 0.03, z1), F.P(u0, OUT, z1), F.P(u1, OUT, z1), ao=0.7)
            G.quad(wall, F.P(u0, 0.03, z0), F.P(u0, OUT, z0), F.P(u0, OUT, z1), F.P(u0, 0.03, z1), ao=0.7)
            G.quad(wall, F.P(u1, OUT, z0), F.P(u1, 0.03, z0), F.P(u1, 0.03, z1), F.P(u1, OUT, z1), ao=0.7)
        # the floors above: windows in their reveals
        rng.integers(16)
        who = sum(ord(ch) for ch in (self.cur or {}).get("osm") or str((self.cur or {}).get("si", 0)))
        wins = []
        for f in range(floors):
            zf = g + gf + f * st
            sill, head = zf + (0.85 if ribbon else 0.95), zf + st - 0.4
            # (a floor is one tenant's, on every side of the building, and lit or dark as they keep it)
            kinds, keep, _ = self.tenants(who, f)
            bay = np.random.default_rng(who * 977 + f * 31 + int(abs(F.a[0] * 7 + F.a[1] * 13)))
            for j in range(nb):
                u0, u1 = j * bw + pier, (j + 1) * bw - pier
                kind = kinds[int(bay.integers(len(kinds)))] if kinds else "dark"
                late = min(7, max(0, keep + int(bay.integers(-1, 2)))) if kind in ("office", "meeting") else keep
                if u1 - u0 < 0.8 or head - sill < 1.0 or not free(u0 - 0.2, u1 + 0.2, sill - 0.25, head + 0.2):
                    continue
                holes.append((u0, u1, sill, head))
                wins.append((u0, u1, sill, head, zf, kind, late))
        holes += [(max(0.0, h[0]), min(Ln, h[1]), max(g, h[2]), min(top + 0.5, h[3])) for h in hung]
        PT.wall(G, wall, F, 0.0, Ln, g, top + 0.5, OUT, rep, holes=holes, sub=3.5)
        d = OUT
        for (u0, u1, z0, z1, zf, k, late) in wins:
            cols = max(1, int(round((u1 - u0) / 1.5)))
            # one room to a window, at its own size: a window narrower than the room shows the middle of it
            uv = A.uv("up_dark")
            if k != "dark":
                (ua, va), (ub, _), (_, vb), _ = A.uv(f"up_{k}")
                sw, tall = min(1.0, (u1 - u0) / UPSTAIRS["opening"][0]), UPSTAIRS["opening"][1]
                zf = max(zf, z1 - tall + 0.05)              # (never stretched upward: the page tells the windows apart by where the room stands)
                (s0, s1), (v0, v1) = ((ua + (ub - ua) * (0.5 + q * sw / 2) for q in (-1, 1)), (va + (vb - va) * (z - zf) / tall for z in (z0, z1)))
                uv = [(s0, v0 - late), (s1, v0 - late), (s1, v1 - late), (s0, v1 - late)]   # (whole turns of the atlas: the window's class)
            G.quad("win_glass", F.P(u0, 0.02, z0), F.P(u1, 0.02, z0), F.P(u1, 0.02, z1), F.P(u0, 0.02, z1), uv=uv, n=F.N)
            for ci in range(1, cols):
                a0 = u0 + (u1 - u0) * ci / cols
                PT.fbox(G, "metal_alu", F, a0 - 0.025, a0 + 0.025, 0.02, 0.07, z0, z1, faces=("front", "left", "right"))
            # the reveal: sill, jambs, head
            # in the window's material, with its room and its class: lit by the window for as long as the window is (interior.js)
            if k == "dark" or wall not in REVEALS:
                rm, ruv = wall, None
            else:
                (ra, qa), _, (rb, qb), _ = A.uv(f"rev_{wall}")
                rm, ruv = "win_glass", [((ra + rb) / 2 + UPSTAIRS["rooms"].index(k), (qa + qb) / 2 - late)] * 4
            G.quad(rm, F.P(u0, 0.02, z0), F.P(u1, 0.02, z0), F.P(u1, d, z0), F.P(u0, d, z0), uv=ruv, ao=0.75)
            G.quad(rm, F.P(u1, 0.02, z1), F.P(u0, 0.02, z1), F.P(u0, d, z1), F.P(u1, d, z1), uv=ruv, ao=0.65)
            G.quad(rm, F.P(u0, 0.02, z0), F.P(u0, d, z0), F.P(u0, d, z1), F.P(u0, 0.02, z1), uv=ruv, ao=0.72)
            G.quad(rm, F.P(u1, d, z0), F.P(u1, 0.02, z0), F.P(u1, 0.02, z1), F.P(u1, d, z1), uv=ruv, ao=0.72)
            t = 0.045
            for (m0, m1, y0, y1) in ((u0, u1, z0, z0 + t), (u0, u1, z1 - t, z1), (u0, u0 + t, z0, z1), (u1 - t, u1, z0, z1)):
                PT.fbox(G, "metal_alu", F, m0, m1, 0.02, 0.065, y0, y1, faces=("front", "left", "right", "top", "bottom"))
            if self.sills(F, Ln):
                PT.fbox(G, wall, F, u0 - 0.06, u1 + 0.06, OUT, OUT + 0.04, z0 - 0.1, z0, rep)                        # the sill
        # a band over the shops, and the parapet's coping
        if free(0.0, Ln, g + gf - 0.2, g + gf + 0.1):
            PT.fbox(G, wall, F, 0.0, Ln, OUT, OUT + 0.04, g + gf - 0.12, g + gf, rep, faces=("front", "top", "bottom"))
        # each shop's board over its glass, lit in its own colours
        for sj, k in shop_of.items():
            a, b, z0, z1 = sj * 2 * bw + 0.3, min(Ln, (sj * 2 + 2) * bw) - 0.3, g + gf - 0.78, g + gf - 0.16
            w = min(b - a, (z1 - z0) * FASCIA_PX[0] / FASCIA_PX[1])
            a, b = (a + b - w) / 2, (a + b + w) / 2
            if w < 2.4 or not free(a, b, z0, z1):
                continue
            PT.fbox(G, "metal_alu", F, a, b, OUT, OUT + 0.14, z0, z1, faces=("left", "right", "top", "bottom"))
            z0 += (z1 - z0 - w * FASCIA_PX[1] / FASCIA_PX[0]) / 2
            G.quad("glow_shop", *(F.P(u, OUT + 0.14, z) for u, z in ((a, z0), (b, z0), (b, z0 + w * FASCIA_PX[1] / FASCIA_PX[0]), (a, z0 + w * FASCIA_PX[1] / FASCIA_PX[0]))),
                   uv=A.uv(f"fascia{k}"), n=F.N, emit=(A.mean[f"fascia{k}"], 1.0))
            G.quad("glow_shop", F.P(a, OUT + 0.15, z0 - 0.05), F.P(b, OUT + 0.15, z0 - 0.05), F.P(b, OUT + 0.15, z0 - 0.01), F.P(a, OUT + 0.15, z0 - 0.01), uv=[A.uv("strip")[0]] * 4, n=F.N)   # the line of light along its foot
        self.boards = bool(shop_of)
        self.dress(F, Ln, g, gf, floors, st, top, who, wins, ribbon, hung)
        PT.fbox(G, "metal_alu", F, -0.05, Ln + 0.05, -0.3, OUT + 0.1, top + 0.5, top + 0.62, faces=("front", "left", "right", "top", "bottom"))
        self.hang(F, Ln, g, top, hung)


def build(K):
    """(geo, atlas, materials, meta) for blender/build_hero.py."""
    L = Level(K)
    geo, atlas = L.build()
    M = materials()
    # the pavements, the square, kerbs and gutters in close tones of one grey family (AGENTS.md, "The bar"): each
    # texture brought to its tone by its own mean, so that a yellowish block ends as a grey
    # (the beds' top: grey chippings a shade under the paving, of its family. It was the lawn's texture brought to the
    # orthophoto's grey-yellow (issue 213): a green picture tinted 2.7 / 2.1 / 8.1 to a grey threw its blades' colour
    # noise up as pink, green and blue flecks (issue 326). tint_to now refuses a tint that speckles its picture)
    for mat, key, srgb in (("ground_paver", "paver", (150, 150, 148)), ("ground_bed", "gravel", (146, 147, 142)),
                           ("ground_kerb", "granite", (160, 160, 158)), ("ground_gutter", "conc", (152, 152, 150)),
                           *((w, materials()[w]["tex"], c) for w, c in WALL_TONE.items())):
        M[mat]["tint"] = K.tint_to(key, srgb)
    meta = {"id": ID, "at": list(CENTRE), "r": R, "z": 15.0, "glb": f"hero/{ID}.glb", "bake_gain": 1.0, "cell": 28.0,
            "sky_rays": 20, "sky_reach": 5.0, "sky_strength": 1.0}   # (the sky's light occluded, ray-cast: hero_kit.sky_occlusion)
    # for cities/shibuya/city.json game.hero[]: the paving's height over the game's ground, which walkers are stood on
    # (web/game/nav.js lift), and the lamp posts, which are solid (game.js)
    meta["lift"] = LIFT + 0.01
    meta["posts"] = [[round(float(q[0]), 1), round(float(q[1]), 1)] for q in L.lamp_at]
    meta["bed_rounds"] = L.bed_rounds          # (into city.json's rounds beside the planters: blender/build_hero.py)
    print("game.hero:", json.dumps({"lift": meta["lift"], "posts": meta["posts"]}))
    return geo, atlas, M, meta
