"""JR Shibuya's two island platforms where they run out of the station's box into the open, as they stand after the
Yamanote's move of January 2023 (docs/RAIL.md, "The stations").

The Yamanote Line's island (tracks 1 and 2, 外回り and 内回り) and the Saikyo and Shonan-Shinjuku lines' (tracks 3 and 4)
run south out of the works-site box over Route 246 to the new south exit. cities/shibuya/rail.py platforms() lays them
out from OpenStreetMap's tracks and the measured figures in cities/shibuya/stations.json (the floor over the rail, the
edge from the track's middle). rail.py draws their structure: the faces down to the bed, the underside over the street
and the railing across a free end. What a passenger stands among is drawn here, into the Scramble's kit
(scramble.py), and built with the landmarks. Its words and pictures are an atlas of their own (ATLAS_FILE, 1024 x 512):
the Scramble's was full, and in it they doubled it to 2048 x 8192, about 4 MB more of a desktop's GPU memory from the
title on.


  * the floor: grey slip-resistant tiles on a 30 cm grid; a pale precast coping at each edge; the yellow dot blocks
    with the inner line (内方線付き点状ブロック, JIS T 9251, MLIT's guideline) 0.8 m in from the edge: Japan's
    "yellow line" is these blocks, not paint;
  * the roof's columns, in a row down the middle every POST_M where a roof is over the platform: square steel
    columns painted off-white on a base plate, with a cross-head under the roof;
  * the roof's underside over the platform: aluminium panels with LED line lights in two rows along it, which light
    the platform at night;
  * the station's name boards (駅名標), parallel to each track and read from the train and across it: the station's
    name in kanji, kana and roman letters, its station number in the line's colour, and the stations either side
    in the direction they lie;
  * the departure boards (発車標), hung over the middle and read along the platform: each track's line, its
    direction and its train's cars; no clock time, which a still picture would get wrong at every other hour;
  * benches of single moulded seats on a steel beam, back to back down the middle between the columns;
  * a pair of drink vending machines, lit, at the box's end.

Every word and number on the boards is set here in an open font from the real information (station numbers, the
lines' colours, the directions: rail_lines.json, docs/RAIL.md); no operator's logo, artwork or typeface is copied.
No platform screen doors: the Yamanote's at Shibuya are not fitted (JR East's plan, FY2028; Tokyo's barrier-free plan,
by FY2031), and none are planned on tracks 3 and 4.
"""
import json
import os

import numpy as np
from shapely.geometry import LineString, Point

import adkit as ad
from japankit import Atlas

HERE = os.path.dirname(os.path.abspath(__file__))
FACTS = json.load(open(os.path.join(HERE, "stations.json"), encoding="utf8"))

POST_M = 12.0          # the roof's columns, down the platform's middle
COLUMN = 0.36          # a column's side (m)
COPING = 0.30          # the precast coping at the edge
DOTS = (0.80, 1.10)    # the dot blocks, in from the edge (the inner line along their inner side)
INNER = 0.03           # the inner line's width (m)
LED_ROWS = (0.27, 0.73)  # the roof's line lights, as shares of the platform's width from its west edge
BENCH_SEATS = 4
SEAT_W = 0.48

MATERIALS = {
    # (what the roof's LED lines light at night: neutral white from the roof, not the street lamps' warm light, a glow
    # of its own as the Scramble's passage takes its lamps': scramble.py x_pass_floor)
    "pf_floor": {"color": "#8f8e8a", "roughness": 0.62, "metalness": 0.0, "pattern": "granite", "joints_m": [0.3, 0.3],
                 "emissive": "#e8eae8", "glow": 0.12, "glow_day": 0.0},
    "pf_coping": {"color": "#c9c6be", "roughness": 0.7, "metalness": 0.0, "pattern": "granite", "joints_m": [0.9, 0.0],
                  "emissive": "#e8eae8", "glow": 0.2, "glow_day": 0.0},
    "pf_dots": {"color": "#e3b212", "roughness": 0.7, "metalness": 0.0, "pattern": "granite", "joints_m": [0.075, 0.075], "decal": True,
                "emissive": "#f0c43a", "glow": 0.18, "glow_day": 0.0},
    "pf_inner": {"color": "#e8b914", "roughness": 0.65, "metalness": 0.0, "decal": True, "emissive": "#f0c43a", "glow": 0.18, "glow_day": 0.0},
    "pf_column": {"color": "#e6e5e0", "roughness": 0.45, "metalness": 0.0, "emissive": "#eef0ee", "glow": 0.22, "glow_day": 0.0},
    "pf_steel": {"color": "#5d6266", "roughness": 0.5, "metalness": 0.6, "solid": False},
    "pf_ceiling": {"color": "#d4d5d2", "roughness": 0.6, "metalness": 0.1, "pattern": "granite", "joints_m": [0.6, 1.2], "solid": False,
                   "emissive": "#f4f2ea", "glow": 0.28, "glow_day": 0.1},
    "pf_led": {"color": "#f6f5ef", "roughness": 0.4, "metalness": 0.0, "emissive": "#fbf6ea", "glow": 3.2, "glow_day": 1.0, "solid": False},
    "pf_seat": {"color": "#7d8a93", "roughness": 0.4, "metalness": 0.0, "solid": False, "emissive": "#e8eae8", "glow": 0.12, "glow_day": 0.0},
    "pf_board": {"color": "#ffffff", "roughness": 0.55, "metalness": 0.0, "map": "jr_platform.jpg", "emissive_map": True, "glow": 0.45,
                 "glow_day": 0.0, "solid": False},
    "pf_lcd": {"color": "#ffffff", "roughness": 0.25, "metalness": 0.0, "map": "jr_platform.jpg", "emissive_map": True, "glow": 1.15,
               "glow_day": 0.85, "solid": False},
}
LIT = {"pf_floor", "pf_coping", "pf_dots", "pf_inner", "pf_column", "pf_seat", "pf_ceiling", "pf_led", "pf_board", "pf_lcd"}

# what each island's boards say, by its tracks' platform numbers (OpenStreetMap's stopping points, rail.py)
LINES = {
    "yamanote": {"no": "JY", "colour": "#9acd32", "name": ("山手線", "Yamanote Line"),
                 "north": ("原宿", "Harajuku", "JY 19"), "south": ("恵比寿", "Ebisu", "JY 21"), "here": "JY 20"},
    "saikyo": {"no": "JA", "colour": "#00b48d", "name": ("埼京線・湘南新宿ライン", "Saikyo Line, Shonan-Shinjuku Line"),
               "north": ("新宿", "Shinjuku", "JA 11"), "south": ("恵比寿", "Ebisu", "JA 09"), "here": "JA 10"},
}
WAY = {1: ("外回り", "新宿・池袋方面", "for Shinjuku, Ikebukuro"), 2: ("内回り", "品川・東京方面", "for Shinagawa, Tokyo"),
       3: ("", "新宿・池袋・大宮方面", "for Shinjuku, Ikebukuro, Omiya"), 4: ("", "大崎・新木場方面", "for Osaki, Shin-Kiba")}
CARS = {"yamanote": 11, "saikyo": 10}


def _rail():
    import sys
    return sys.modules.get("shibuya_rail") or __import__("rail")


ATLAS_FILE = "jr_platform.jpg"


def atlas_items():
    items = []
    for line in LINES:
        items += [(f"pf_name_{line}_w", 448, 112), (f"pf_name_{line}_e", 448, 112), (f"pf_dep_{line}", 384, 120)]
    items += [("pf_vend", 96, 144), ("pf_no_yamanote", 128, 64), ("pf_no_saikyo", 128, 64)]
    return items


ATLAS = Atlas(atlas_items(), width=1024)


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v) or 1.0)


class Island:
    """One platform out of its box: its west and east edges a, b (rail.py platforms()) and its floor z, sampled along it."""

    def __init__(self, P):
        self.P = P
        self.a, self.b, self.z = np.asarray(P["a"], float), np.asarray(P["b"], float), np.asarray(P["z"], float)
        self.w = np.linalg.norm(self.b - self.a, axis=1)
        self.u = (self.b - self.a) / self.w[:, None]                      # across, west edge to east
        self.mid = (self.a + self.b) / 2
        self.s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(self.mid, axis=0), axis=1))])
        self.line = self._line()
        self.roofs = P["roofs"]

    def _line(self):
        T = {t["id"]: t for t in _rail().layout()["tracks"]}
        ids = self.P.get("tracks") or []
        lines = {T[i]["line"] for i in ids if i in T}
        return "saikyo" if lines & {"saikyo", "shonan"} or any(i.startswith("saikyo") for i in ids) else "yamanote"

    def at(self, s, f):
        """The floor's point s metres along the middle, f metres in from the west edge (negative: from the east)."""
        k = float(np.interp(s, self.s, np.arange(len(self.s))))
        i = int(min(len(self.s) - 2, k))
        t = k - i
        a = self.a[i] * (1 - t) + self.a[i + 1] * t
        b = self.b[i] * (1 - t) + self.b[i + 1] * t
        w = np.linalg.norm(b - a)
        z = self.z[i] * (1 - t) + self.z[i + 1] * t
        p = a + (b - a) / w * (f if f >= 0 else w + f)
        return np.array([p[0], p[1], z])

    def width(self, s):
        return float(np.interp(s, self.s, self.w))

    def along(self, s):
        """The way along the platform at s, from its first sample to its last."""
        return unit(self.at(min(s + 0.5, self.s[-1]), self.width(s) / 2)[:2] - self.at(max(s - 0.5, 0), self.width(s) / 2)[:2])

    def roof_over(self, s, f=None):
        x, y = self.at(s, self.width(s) / 2 if f is None else f)[:2]
        return next((zu for F, zu in self.roofs if F.buffer(-0.6).contains(Point(x, y))), None)

    def band(self, m, f0, f1, dz, step=2.0):
        """A strip of the floor from f0 to f1 metres in from the west edge (negative: from the east), dz over it."""
        ss = [*np.arange(0, self.s[-1], step), self.s[-1]]
        for s0, s1 in zip(ss, ss[1:]):
            p0, p1, q1, q0 = self.at(s0, f0), self.at(s1, f0), self.at(s1, f1), self.at(s0, f1)
            d = np.array([0, 0, dz])
            # (its texture across from the platform's middle line, so that the joints of every strip run on in one grid)
            v = lambda f, s: (f if f >= 0 else self.width(s) + f) - self.width(s) / 2
            uv = [[s0, v(f0, s0)], [s0, v(f1, s0)], [s1, v(f1, s1)], [s1, v(f0, s1)]]
            pts = [p0 + d, q0 + d, q1 + d, p1 + d]
            n = np.cross(pts[1] - pts[0], pts[3] - pts[0])
            if n[2] < 0:                                   # (wound to face up whichever way the strip runs)
                pts, uv = pts[::-1], uv[::-1]
            m.quad(*pts, uv)


def floor(K, I):
    """The finish: coping, dot blocks with the inner line, and the tiles between, a little over rail.py's slab."""
    d0, d1 = DOTS
    I.band(K["pf_coping"], 0.0, COPING, 0.012)
    I.band(K["pf_floor"], COPING, d0, 0.012)
    I.band(K["pf_dots"], d0, d1, 0.018)
    I.band(K["pf_inner"], d1 - INNER - 0.02, d1 - 0.02, 0.022)
    I.band(K["pf_floor"], d1, -d1, 0.012)
    I.band(K["pf_inner"], -(d1 - 0.02), -(d1 - INNER - 0.02), 0.022)
    I.band(K["pf_dots"], -d1, -d0, 0.018)
    I.band(K["pf_floor"], -d0, -COPING, 0.012)
    I.band(K["pf_coping"], -COPING, -1e-4, 0.012)


def box(m, c, f, w, d, z0, z1):
    """An upright box centred on c (x, y), its width w along f, its depth d across, from z0 to z1."""
    f = unit(f)
    l = np.array([-f[1], f[0]])
    q = [c + f * sf * w / 2 + l * sl * d / 2 for sf, sl in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for p, r in zip(q, q[1:] + q[:1]):
        m.quad([*p, z0], [*r, z0], [*r, z1], [*p, z1])
    m.quad(*[[*p, z1] for p in q])
    m.quad(*[[*p, z0] for p in q[::-1]])


def posts(I):
    """Where the roof's columns stand: down the middle every POST_M under a roof, from the platform's own end in."""
    own = I.P["ends"][0]
    ss = np.arange(3.0, I.s[-1] - 1.0, POST_M) if own else np.arange(I.s[-1] - 3.0, 1.0, -POST_M)
    return [s for s in ss if I.roof_over(s) is not None]


def columns(K, I, at):
    for s in at:
        top = I.roof_over(s)
        c = I.at(s, I.width(s) / 2)
        f = I.along(s)
        box(K["pf_column"], c[:2], f, COLUMN, COLUMN, c[2], top)
        box(K["pf_steel"], c[:2], f, 0.6, 0.6, c[2], c[2] + 0.03)                 # its base plate
        # its head: a beam across the platform under the roof, tapering to the edges' purlins
        l = np.array([-f[1], f[0]])
        half = I.width(s) / 2 - 0.4
        K["pf_steel"].box([*(c[:2] - l * half), top - 0.12], [*(c[:2] + l * half), top - 0.12], 0.2, 0.24)


def ceiling(K, I):
    """The roof's underside over the platform and its two rows of LED line lights."""
    step = 2.0
    ss = [*np.arange(0, I.s[-1], step), I.s[-1]]
    for s0, s1 in zip(ss, ss[1:]):
        z0, z1 = I.roof_over(s0), I.roof_over(s1)
        if z0 is None or z1 is None:
            continue
        p0, p1, q1, q0 = I.at(s0, 0.0), I.at(s1, 0.0), I.at(s1, -0.0001), I.at(s0, -0.0001)
        pts = [[*p0[:2], z0 - 0.02], [*p1[:2], z1 - 0.02], [*q1[:2], z1 - 0.02], [*q0[:2], z0 - 0.02]]
        n = np.cross(np.subtract(pts[1], pts[0]), np.subtract(pts[3], pts[0]))
        if n[2] > 0:                                    # (faces down)
            pts = pts[::-1]
        W = I.width(s0)
        K["pf_ceiling"].quad(*pts, [[s0, 0], [s1, 0], [s1, W], [s0, W]])
        for r in LED_ROWS:
            a, b = I.at(s0, I.width(s0) * r), I.at(s1, I.width(s1) * r)
            K["pf_led"].box([*a[:2], z0 - 0.07], [*b[:2], z1 - 0.07], 0.12, 0.06)


def name_boards(K, A, I, at):
    """Name boards facing each track, hung from the roof, or on two legs in the open; each printed on both faces, the
    back read by whoever stands on the island facing the other way."""
    line = I.line
    picks = [s for s in np.arange(9.0, I.s[-1] - 6.0, 30.0)]
    for s in picks:
        f = I.along(s)
        for side, key, n_sign in ((0, f"pf_name_{line}_w", -1), (1, f"pf_name_{line}_e", 1)):
            inset = 2.6
            c = I.at(s, inset if side == 0 else -inset)
            across = unit(I.at(s, -1e-4)[:2] - I.at(s, 0.0)[:2])                 # west edge to east, here
            n = -across if side == 0 else across                               # facing its track
            t = np.array([-n[1], n[0]])
            w, h = 2.4, 0.6
            z0 = c[2] + 2.35
            top = I.roof_over(s, inset if side == 0 else I.width(s) - inset)
            m = K["pf_steel"]
            box(m, c[:2] - n * 0.04, t, w + 0.08, 0.08, z0 - 0.04, z0 + h + 0.04)
            o = c[:2] + n * 0.005
            A.quad(K["pf_board"], [*(o - t * w / 2), z0], [*(o + t * w / 2), z0], [*(o + t * w / 2), z0 + h], [*(o - t * w / 2), z0 + h], key)
            # its back, toward the island's middle: the board read the other way (a reader facing the other track)
            back, ob = (f"pf_name_{line}_e" if side == 0 else f"pf_name_{line}_w"), c[:2] - n * 0.085
            A.quad(K["pf_board"], [*(ob + t * w / 2), z0], [*(ob - t * w / 2), z0], [*(ob - t * w / 2), z0 + h], [*(ob + t * w / 2), z0 + h], back)
            for e in (-0.9, 0.9):
                p = c[:2] + t * e
                if top is not None:
                    m.tube([[*p, z0 + h], [*p, top]], 0.025, 5)                # hung from the roof
                else:
                    m.tube([[*p, c[2]], [*p, z0]], 0.045, 6)                   # on its legs


def departures(K, A, I, at):
    """A departure board over the middle at each end of the roof, read along the platform both ways."""
    roofed = [s for s in np.arange(4.0, I.s[-1] - 4.0, 2.0) if I.roof_over(s) is not None]
    if not roofed:
        return
    for s in sorted({roofed[0] + 3.0, roofed[-1] - 3.0}):
        top = I.roof_over(s)
        c = I.at(s, I.width(s) / 2)
        f = I.along(s)
        w, h, d = 2.2, 0.62, 0.16
        z0 = c[2] + 2.55
        box(K["pf_steel"], c[:2], f, d, w + 0.06, z0 - 0.04, z0 + h + 0.04)
        for sg in (1, -1):                                                    # (each face out along ±f)
            n = f * sg
            t = np.array([-n[1], n[0]])
            o = c[:2] + n * (d / 2 + 0.005)
            A.quad(K["pf_lcd"], [*(o - t * w / 2), z0], [*(o + t * w / 2), z0], [*(o + t * w / 2), z0 + h], [*(o - t * w / 2), z0 + h], f"pf_dep_{I.line}")
        for e in (-0.8, 0.8):
            l = np.array([-f[1], f[0]])
            K["pf_steel"].tube([[*(c[:2] + l * e), z0 + h], [*(c[:2] + l * e), top]], 0.025, 5)
        # the platform's number beside it, on the column-line, in the line's colour
        o = c[:2] - f * 1.6
        n = f
        t = np.array([-n[1], n[0]])
        box(K["pf_steel"], o - n * 0.05, t, 0.66, 0.08, z0 + 0.1, z0 + 0.48)
        A.quad(K["pf_lcd"], [*(o - t * 0.3), z0 + 0.14], [*(o + t * 0.3), z0 + 0.14], [*(o + t * 0.3), z0 + 0.44], [*(o - t * 0.3), z0 + 0.44], f"pf_no_{I.line}")


def benches(K, I, at):
    """Back-to-back benches down the middle, half-way between columns, where the platform is wide enough."""
    for s0, s1 in zip(at, at[1:]):
        s = (s0 + s1) / 2
        if I.width(s) < 7.5:
            continue
        c = I.at(s, I.width(s) / 2)
        f = I.along(s)
        l = np.array([-f[1], f[0]])
        L = BENCH_SEATS * SEAT_W
        m, st = K["pf_seat"], K["pf_steel"]
        st.box([*(c[:2] - f * L / 2), c[2] + 0.36], [*(c[:2] + f * L / 2), c[2] + 0.36], 0.08, 0.06)
        for e in (-L / 2 + 0.15, L / 2 - 0.15):
            st.box([*(c[:2] + f * e), c[2]], [*(c[:2] + f * e), c[2] + 0.36], 0.06, 0.5)
        for sg in (1, -1):                                                    # each row faces its track
            for k in range(BENCH_SEATS):
                q = c[:2] + f * (-L / 2 + SEAT_W * (k + 0.5)) + l * sg * 0.26
                box(m, q, f, SEAT_W - 0.04, 0.42, c[2] + 0.40, c[2] + 0.44)          # the seat
                qb = c[:2] + f * (-L / 2 + SEAT_W * (k + 0.5)) + l * sg * 0.03
                box(m, qb, f, SEAT_W - 0.04, 0.04, c[2] + 0.46, c[2] + 0.86)         # its back


def vending(K, A, I):
    """A pair of drink machines at the box's end of the platform, their fronts toward the open end."""
    s = I.s[-1] - 4.0 if I.P["ends"][0] else 4.0
    if I.width(s) < 8.0:
        return
    c = I.at(s, I.width(s) / 2)
    f = I.along(s) * (-1 if I.P["ends"][0] else 1)                           # facing back down the platform
    l = np.array([-f[1], f[0]])
    for e in (-0.55, 0.55):
        q = c[:2] + l * e
        box(K["pf_steel"], q - f * 0.35, l, 1.0, 0.7, c[2], c[2] + 1.83)
        o = q + f * 0.005
        A.quad(K["pf_lcd"], [*(o - l * 0.48), c[2] + 0.1], [*(o + l * 0.48), c[2] + 0.1], [*(o + l * 0.48), c[2] + 1.78], [*(o - l * 0.48), c[2] + 1.78], "pf_vend")


def build(K, A=None, D=None):
    """Every island out of its box (rail.py platforms()), drawn into the Scramble's kit, with its own atlas."""
    A = ATLAS
    out = []
    for P in _rail().platforms():
        I = Island(P)
        at = posts(I)
        floor(K, I)
        columns(K, I, at)
        ceiling(K, I)
        name_boards(K, A, I, at)
        departures(K, A, I, at)
        benches(K, I, at)
        vending(K, A, I)
        out.append(I)
    return out


# ---------------------------------------------------------------- the art (scramble.jpg)

def _im(w, h, c):
    from PIL import Image
    return Image.new("RGB", (w, h), ad.rgb(c) if isinstance(c, str) else c)


def _name(img, rect, line, left, right):
    """A station name board: the name, its kana and roman letters, the number in the line's colour, and the stations
    either side, `left` on the left of a reader facing it."""
    from PIL import ImageDraw
    L = LINES[line]
    x, y, w, h = rect
    im = _im(w, h, (247, 247, 244))
    d = ImageDraw.Draw(im)
    col = ad.rgb(L["colour"])
    # the station number: a square in the line's colour, its letters over its number
    sq = int(h * 0.42)
    x0, y0 = int(w * 0.06), int(h * 0.1)
    d.rounded_rectangle([x0, y0, x0 + sq, y0 + sq], radius=int(sq * 0.18), outline=col, width=max(3, sq // 9))
    no, num = L["here"].split()
    ad.text(im, (x0 + sq / 2, y0 + sq * 0.32), no, "bebas", int(sq * 0.34), fill="#222222")
    ad.text(im, (x0 + sq / 2, y0 + sq * 0.7), num, "bebas", int(sq * 0.42), fill="#222222")
    ad.text(im, (w * 0.5, h * 0.12), "しぶや", "zenm", int(h * 0.11), fill="#333333")
    ad.text(im, (w * 0.5, h * 0.36), "渋谷", "zenm", int(h * 0.34), fill="#111111", spacing=int(h * 0.12))
    ad.text(im, (w * 0.5, h * 0.6), "Shibuya", "zenm", int(h * 0.12), fill="#333333")
    # the band: the line's colour under the name, the stations either side on it
    d.rectangle([0, int(h * 0.72), w, int(h * 0.78)], fill=col)
    for (kj, ro, cd), sg in ((left, -1), (right, 1)):
        # an arrow at the board's end the station lies toward, its name beside it and its roman letters and number under
        tip = w * 0.5 + sg * w * 0.47
        d.polygon([(tip, h * 0.86), (tip - sg * h * 0.07, h * 0.81), (tip - sg * h * 0.07, h * 0.91)], fill=(40, 40, 40))
        xx = tip - sg * h * 0.12
        an = "rm" if sg > 0 else "lm"
        ad.text(im, (xx, h * 0.85), kj, "zenm", int(h * 0.1), fill="#222222", anchor=an)
        ad.text(im, (xx, h * 0.95), f"{ro}  {cd}", "zenm", int(h * 0.055), fill="#555555", anchor=an)
    img.paste(im, (x, y))


def _departure(img, rect, line):
    """A departure board: each of the island's two tracks, its number, line, direction and cars, in the amber and white
    of a JR board's LCD, the English beneath."""
    from PIL import ImageDraw
    x, y, w, h = rect
    im = _im(w, h, (8, 10, 14))
    d = ImageDraw.Draw(im)
    tracks = (1, 2) if line == "yamanote" else (3, 4)
    for k, no in enumerate(tracks):
        y0 = int(h * (0.04 + 0.48 * k))
        d.rectangle([4, y0, w - 5, y0 + int(h * 0.44)], outline=(40, 44, 52), width=1)
        d.rounded_rectangle([10, y0 + 6, 10 + int(h * 0.3), y0 + 6 + int(h * 0.3)], radius=5, fill=ad.rgb(LINES[line]["colour"]))
        ad.text(im, (10 + h * 0.15, y0 + 6 + h * 0.15), str(no), "bebas", int(h * 0.26), fill="#ffffff")
        loop, way, en = WAY[no]
        kind = "普通" if line == "yamanote" else "各駅停車"
        ad.text(im, (w * 0.17, y0 + h * 0.13), kind, "dot", int(h * 0.13), fill="#ffffff", anchor="lm")
        ad.text(im, (w * 0.4, y0 + h * 0.13), (loop + " " if loop else "") + way, "dot", int(h * 0.13), fill="#ffb13b", anchor="lm", max_w=w * 0.45)
        ad.text(im, (w * 0.93, y0 + h * 0.13), f"{CARS[line]}両", "dot", int(h * 0.13), fill="#ffffff", anchor="rm")
        ad.text(im, (w * 0.4, y0 + h * 0.32), en, "dot", int(h * 0.09), fill="#9fd5ff", anchor="lm", max_w=w * 0.55)
    img.paste(im, (x, y))


def _number(img, rect, line):
    x, y, w, h = rect
    im = _im(w, h, (20, 22, 26))
    tracks = (1, 2) if line == "yamanote" else (3, 4)
    from PIL import ImageDraw
    d = ImageDraw.Draw(im)
    for k, no in enumerate(tracks):
        cx = w * (0.27 + 0.46 * k)
        d.rounded_rectangle([cx - h * 0.36, h * 0.14, cx + h * 0.36, h * 0.86], radius=8, fill=ad.rgb(LINES[line]["colour"]))
        ad.text(im, (cx, h * 0.5), str(no), "bebas", int(h * 0.64), fill="#ffffff")
    img.paste(im, (x, y))


def _vend(img, rect):
    """A drink machine's lit front: rows of bottles and cans behind its window, the buttons under each, no brand."""
    from PIL import ImageDraw
    x, y, w, h = rect
    im = _im(w, h, (236, 238, 240))
    d = ImageDraw.Draw(im)
    d.rectangle([int(w * 0.06), int(h * 0.05), int(w * 0.94), int(h * 0.6)], fill=(250, 250, 246))
    rng = np.random.default_rng(23)
    cols = [(196, 40, 40), (32, 92, 168), (238, 238, 232), (40, 140, 70), (230, 170, 40), (90, 60, 40), (220, 220, 210)]
    for r in range(4):
        yy = h * (0.08 + 0.13 * r)
        for c in range(6):
            xx = w * (0.11 + 0.14 * c)
            cc = cols[int(rng.integers(len(cols)))]
            d.rounded_rectangle([xx, yy, xx + w * 0.09, yy + h * 0.095], radius=3, fill=cc)
            d.rectangle([xx + w * 0.02, yy + h * 0.1, xx + w * 0.07, yy + h * 0.112], fill=(60, 180, 90))
    d.rectangle([int(w * 0.06), int(h * 0.64), int(w * 0.94), int(h * 0.7)], fill=(30, 30, 34))
    d.rectangle([int(w * 0.16), int(h * 0.8), int(w * 0.84), int(h * 0.92)], fill=(40, 40, 44))
    img.paste(im, (x, y))


def write(out_dir):
    """The atlas (ATLAS_FILE), next to landmarks.json; its name."""
    img = _im(ATLAS.W, ATLAS.H, (30, 32, 36))
    draw(img, ATLAS.rects)
    img.save(os.path.join(out_dir, ATLAS_FILE), quality=90)
    return ATLAS_FILE


def draw(img, rects):
    for line, L in LINES.items():
        # facing the west track (a reader looks east: north on their left) and facing the east (south on their left)
        _name(img, rects[f"pf_name_{line}_w"], line, L["north"], L["south"])
        _name(img, rects[f"pf_name_{line}_e"], line, L["south"], L["north"])
        _departure(img, rects[f"pf_dep_{line}"], line)
        _number(img, rects[f"pf_no_{line}"], line)
    _vend(img, rects["pf_vend"])
