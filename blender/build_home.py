"""Build the flat the one you play lives in, and the way to it from the street: web/assets/home/home.glb and its plan,
web/assets/home/home.json (web/game/home.js; docs/HOME.md).

The building is the map's own: the six-storey block on the corner of Udagawa-cho where Center-gai opens onto the
Scramble (OpenStreetMap way 136690966, cities/shibuya/city.json game.home). Its corner is cut at forty-odd degrees and
looks straight down at the crossing, fifty metres off; the flat is a 1K on the sixth floor behind that cut, its window
and balcony on it. The plan is a Tokyo 1K's as the letting agents draw them: a room of about seven mats, a corridor
kitchen, a unit bath, a washer's alcove, a genkan a step down, and the building's corridor and lift outside the door;
on the street, a narrow entrance hall with the mailboxes and the lift.

Everything is laid out in two frames read off the building's footprint: the corner's (u along the cut, n into the
building, metres; the flat, the sixth floor's corridor) and the street side's (s along the facade, m into the building;
the entrance hall). The model's origin is the cut's south end at the sixth floor's finished floor; its axes are the
map's (x east, y north, z up), so the page places it without turning it.

Light indoors is baked, not lit: Cycles bakes the light each source gives each vertex (the sky through the window, the
room's ceiling light, the floor lamp, the kitchen's and the genkan's, the unit bath's, the building's common lights),
and the page mixes them by the hour and the switches (home.js). Six lamps as scene lights would make every material in
the city compile again; the bake costs eight floats a vertex. The building's corridor and the street are lit as the
city is. Surfaces are dense enough for light to read on them (a grid of SUB metres), and nothing random is laid over
any of them: tone changes where the material does.

    python blender/build_home.py              # needs pip install bpy==5.2.3, and Node for meshopt
    python blender/build_home.py --samples 32 # a quick bake while working
    python blender/build_home.py --no-bake    # the geometry alone (the light flat)
"""
import json
import math
import os
import sys

import bpy
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
from meshopt import compress  # noqa: E402

OUT = os.path.join(ROOT, "web", "assets", "home")
SUB = 0.11  # m: the grid the baked light is read on
CHANNELS = ["sky", "ceiling", "lamp", "kitchen", "bath", "common"]


def lin(c):
    c = np.asarray(c, float)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def hexc(h):
    return ((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255)


# ---- the place, from the map ---------------------------------------------------------------------------------------

def site():
    C = json.load(open(os.path.join(ROOT, "cities", "shibuya", "city.json")))["game"]["home"]
    B = json.load(open(os.path.join(ROOT, "web", "data", "shibuya", "buildings.json")))
    bid = next(i for i, b in enumerate(B["b"]) if b[6] == C["building"])
    s = next(s for s in B["s"] if s[0] == bid)
    ring = [(s[4][k] / 10, s[4][k + 1] / 10) for k in range(0, len(s[4]), 2)]
    if ring[0] == ring[-1]:
        ring = ring[:-1]
    area = sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1] for i in range(len(ring))) / 2
    if area < 0:
        ring = ring[::-1]  # counter-clockwise: the outside of an edge a -> b is to its right
    look = C["looks_at"]
    # the cut: the edge of at least 6 m whose outside faces the crossing most squarely
    best = None
    for i in range(len(ring)):
        a, b = ring[i], ring[(i + 1) % len(ring)]
        L = math.dist(a, b)
        if L < 6:
            continue
        ox, oy = (b[1] - a[1]) / L, -(b[0] - a[0]) / L
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        d = math.hypot(look[0] - mx, look[1] - my)
        k = (ox * (look[0] - mx) + oy * (look[1] - my)) / d
        if best is None or k > best[0]:
            best = (k, i)
    i = best[1]
    D, E = ring[i], ring[(i + 1) % len(ring)]
    P = ring[i - 1]  # the street side, along which the entrance is: the edge before the cut, ending at D
    base, height = s[1] / 10, s[3] / 10
    b = B["b"][bid]
    storey, ground_floor = b[11], b[12]
    z6 = base + ground_floor + (C["storey"] - 2) * storey  # the sixth floor's slab, over the map's datum
    return dict(C=C, bid=bid, ring=ring, D=D, E=E, P=P, base=base, top=base + height, z6=z6, storey=storey,
                ground_floor=ground_floor, cut=math.dist(D, E))


S = site()
DX, DY = S["D"]
U = np.array([S["E"][0] - DX, S["E"][1] - DY]) / S["cut"]
N = np.array([-U[1], U[0]])  # into the building (the ring is counter-clockwise)
H6 = S["z6"] - S["base"]  # the sixth floor over the street, near enough (the street's own height is the page's)
HALL = -(H6 + 0.15)  # the entrance hall's floor under the sixth floor's: the model's h is from the sixth floor


# The plan is drawn with its flat's +u wall at u = 7.95 + 0.2 (RU1, below); UOFF slides it along the cut so that that wall
# meets the cut's far end, whatever the cut's length: the flat keeps to the corner, the corridor and the lift behind it
UOFF = 7.95 + 0.2 - S["cut"]


def F(u, n, h):  # the corner's frame -> the model's (x east, y north, z up; origin at the cut's south end, the flat's floor)
    p = U * (u - UOFF) + N * n
    return (p[0], p[1], h)


# the lift, behind the flat's corridor; the entrance hall runs to it straight in from the street, through the face of the
# building that the lift stands squarely behind (its foot inside that face's length by a metre each side), the nearest such
LIFT6 = (-0.4, 8.85)  # (u, n) of the middle of the lift's door on the flat's floor
_l = U * (LIFT6[0] - UOFF) + N * (LIFT6[1] + 0.7)  # the shaft's middle, 0.7 m behind its door (from the origin D)


def street_side():
    ring = [np.array(p) - np.array(S["D"]) for p in S["ring"]]
    best = None
    for i in range(len(ring)):
        a, b = ring[i], ring[(i + 1) % len(ring)]
        L = float(np.linalg.norm(b - a))
        if L < 3 or (np.allclose(a + np.array(S["D"]), S["D"]) and np.allclose(b + np.array(S["D"]), S["E"])):
            continue
        sv = (b - a) / L
        mv = np.array([-sv[1], sv[0]])  # (the ring counter-clockwise: in, to the left)
        t, d = float(np.dot(_l - a, sv)), float(np.dot(_l - a, mv))
        if 1.0 <= t <= L - 1.0 and d > 2.0 and (best is None or d < best[0]):
            best = (d, a, sv, mv, t)
    if best is None:
        sys.exit(f"build_home: no face of {S['C']['building']} has the lift squarely behind it")
    return best[1:]


SA, SV, MV, HALL_S0 = street_side()
HALL_M1 = float(np.dot(_l - SA, MV)) - 0.7  # the hall's depth to its lift door


MAILBOXES = (0.12, min(2.3, HALL_M1 - 0.15)) if HALL_M1 < 2.6 else (1.1, 2.3)  # (m from, to along the -s wall)


def Hf(s, m, h):  # the street side's frame: s across the hall from its axis, m in from the facade
    p = SA + SV * (HALL_S0 + s) + MV * m
    return (p[0], p[1], h)


# ---- a mesh builder ------------------------------------------------------------------------------------------------

class Part:
    """One node of the model: quads in the model's frame, each with a colour (sRGB), a material and its UVs in metres,
    split into a grid of at most `sub` metres so that the baked light has somewhere to sit."""

    def __init__(self, name, sub=SUB):
        self.name, self.sub = name, sub
        self.V, self.C, self.UV, self.F, self.M = [], [], [], [], []
        self.mats = []
        self.pivot = (0.0, 0.0, 0.0)

    def mat(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def quad(self, P, col, mat, sub=None, uvs=None):
        P = [np.array(p, float) for p in P]
        e1, e2 = P[1] - P[0], P[3] - P[0]
        nrm = np.cross(e1, e2)
        if np.linalg.norm(nrm) < 1e-9:
            return
        nrm /= np.linalg.norm(nrm)
        sub = self.sub if sub is None else sub
        nu = max(1, int(math.ceil(np.linalg.norm(e1) / sub))) if sub else 1
        nv = max(1, int(math.ceil(np.linalg.norm(e2) / sub))) if sub else 1
        # UVs in metres on the plane: a horizontal axis and up for a wall, the map's axes for a floor
        if abs(nrm[2]) > 0.7:  # (a floor's planks run along n, towards the window, in every room of the flat)
            ax, ay = np.array([U[0], U[1], 0.0]), np.array([N[0], N[1], 0.0])
        else:
            ax = np.array([-nrm[1], nrm[0], 0.0]); ax /= np.linalg.norm(ax); ay = np.array([0, 0, 1.0])
        mi = self.mat(mat)
        base = len(self.V)
        col = lin(col)
        for j in range(nv + 1):
            for i in range(nu + 1):
                a, b = i / nu, j / nv
                p = (P[0] * (1 - a) * (1 - b) + P[1] * a * (1 - b) + P[2] * a * b + P[3] * (1 - a) * b)
                self.V.append(p)
                self.C.append(col)
                self.UV.append((float(np.dot(p, ax)), float(np.dot(p, ay))) if uvs is None else uvs(a, b))
        for j in range(nv):
            for i in range(nu):
                k = base + j * (nu + 1) + i
                self.F.append((k, k + 1, k + nu + 2, k + nu + 1))
                self.M.append(mi)

    def box(self, fr, a0, b0, h0, a1, b1, h1, col, mat, skip="", sub=None):
        """A box in a frame (fr: F or Hf), its sides named by the frame's axes: -a, +a, -b, +b, bottom, top."""
        p = lambda a, b, h: fr(a, b, h)
        faces = {
            "bottom": [p(a0, b0, h0), p(a0, b1, h0), p(a1, b1, h0), p(a1, b0, h0)],
            "top": [p(a0, b0, h1), p(a1, b0, h1), p(a1, b1, h1), p(a0, b1, h1)],
            "-b": [p(a0, b0, h0), p(a1, b0, h0), p(a1, b0, h1), p(a0, b0, h1)],
            "+b": [p(a1, b1, h0), p(a0, b1, h0), p(a0, b1, h1), p(a1, b1, h1)],
            "-a": [p(a0, b1, h0), p(a0, b0, h0), p(a0, b0, h1), p(a0, b1, h1)],
            "+a": [p(a1, b0, h0), p(a1, b1, h0), p(a1, b1, h1), p(a1, b0, h1)],
        }
        for k, q in faces.items():
            if k not in skip:
                self.quad(q, col, mat, sub)

    def cyl(self, fr, ca, cb, h0, h1, r0, col, mat, seg=20, r1=None, cap=True):
        r1 = r0 if r1 is None else r1
        mi = self.mat(mat)
        col = lin(col)
        nh = max(1, int(math.ceil(abs(h1 - h0) / self.sub))) if self.sub else 1
        base = len(self.V)
        for j in range(nh + 1):
            t = j / nh
            h, r = h0 + (h1 - h0) * t, r0 + (r1 - r0) * t
            for i in range(seg + 1):
                a = i / seg * 2 * math.pi
                self.V.append(np.array(fr(ca + math.cos(a) * r, cb + math.sin(a) * r, h)))
                self.C.append(col)
                self.UV.append((a * r, h))
        for j in range(nh):
            for i in range(seg):
                k = base + j * (seg + 1) + i
                self.F.append((k, k + 1, k + seg + 2, k + seg + 1))
                self.M.append(mi)
        if cap:
            for h, r, up in ((h1, r1, True), (h0, r0, False)):
                c = len(self.V)
                self.V.append(np.array(fr(ca, cb, h))); self.C.append(col); self.UV.append((0, 0))
                for i in range(seg):
                    a0_, a1_ = i / seg * 2 * math.pi, (i + 1) / seg * 2 * math.pi
                    k = len(self.V)
                    for a in (a0_, a1_):
                        self.V.append(np.array(fr(ca + math.cos(a) * r, cb + math.sin(a) * r, h))); self.C.append(col)
                        self.UV.append((math.cos(a) * r, math.sin(a) * r))
                    self.F.append((c, k, k + 1) if up else (c, k + 1, k))
                    self.M.append(mi)

    def rbox(self, fr, a0, b0, h0, a1, b1, h1, col, mat, r=0.02, sag=0.0, skip=""):
        """A box in a frame with its edges rounded to r: a cushion, a futon, a table's top, a door's edge. Its top sinks by sag
        in the middle, where it has been sat or slept on, and comes back to its edges; the part is welded where its faces
        meet, so it shades as one surface (Part.obj), soft where r is large and a bevel that catches the light where small."""
        self.weld = True
        r = max(1e-4, min(r, (a1 - a0) / 2 - 1e-4, (b1 - b0) / 2 - 1e-4, (h1 - h0) / 2 - 1e-4))
        ia, ib, ih = (a0 + r, a1 - r), (b0 + r, b1 - r), (h0 + r, h1 - r)
        sub = self.sub or 0.2

        def axis(lo, hi):  # samples along an edge: four within r of each end, for the arc, and the flat between
            m = [lo + r * k / 4 for k in range(5)] + [hi - r * k / 4 for k in range(5)]
            n = max(1, int(math.ceil((hi - lo - 2 * r) / sub)))
            m += [lo + r + (hi - lo - 2 * r) * k / n for k in range(n + 1)]
            return sorted(set(round(v, 7) for v in m))

        def shape(a, b, h):
            ca, cb, ch = min(max(a, ia[0]), ia[1]), min(max(b, ib[0]), ib[1]), min(max(h, ih[0]), ih[1])
            d = np.array([a - ca, b - cb, h - ch])
            L = float(np.linalg.norm(d))
            if L > 1e-9:
                a, b, h = ca + d[0] / L * r, cb + d[1] / L * r, ch + d[2] / L * r
            if sag and h > ih[0]:
                ta, tb = (a - a0) / (a1 - a0), (b - b0) / (b1 - b0)
                h -= sag * (max(0.0, math.sin(math.pi * ta) * math.sin(math.pi * tb)) ** 0.7) * (h - h0) / (h1 - h0)
            return np.array(fr(a, b, h))

        A, Bv, Hv = axis(a0, a1), axis(b0, b1), axis(h0, h1)
        faces = {  # (u samples, v samples, point(u, v), name): each face's outward side by its order
            "bottom": (A, Bv, lambda u, v: (u, v, h0), True), "top": (A, Bv, lambda u, v: (u, v, h1), False),
            "-b": (A, Hv, lambda u, v: (u, b0, v), False), "+b": (A, Hv, lambda u, v: (u, b1, v), True),
            "-a": (Bv, Hv, lambda u, v: (a0, u, v), True), "+a": (Bv, Hv, lambda u, v: (a1, u, v), False),
        }
        mi = self.mat(mat)
        c = lin(col)
        for name, (us, vs, pt, flip) in faces.items():
            if name in skip:
                continue
            base = len(self.V)
            for v in vs:
                for u in us:
                    self.V.append(shape(*pt(u, v))); self.C.append(c); self.UV.append((u, v))
            nu = len(us)
            for j in range(len(vs) - 1):
                for i in range(nu - 1):
                    k = base + j * nu + i
                    q = (k, k + 1, k + nu + 1, k + nu)
                    self.F.append(q[::-1] if flip else q); self.M.append(mi)

    def obj(self):
        if not self.F:
            return None
        V = np.array(self.V) - np.array(self.pivot)
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([tuple(map(float, v)) for v in V], [], self.F)
        me.validate()
        att = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        rgba = np.concatenate([np.array(self.C), np.ones((len(self.C), 1))], axis=1)
        att.data.foreach_set("color", rgba.ravel())
        me.color_attributes.active_color = att
        uvl = me.uv_layers.new(name="UVMap")
        uv = np.array([self.UV[li.vertex_index] for li in me.loops], float)
        uvl.data.foreach_set("uv", uv.ravel())
        for p, m in zip(me.polygons, self.M):
            p.material_index = m
            p.use_smooth = True
        for m in self.mats:
            me.materials.append(MATS[m]())
        if getattr(self, "weld", False):  # (a rounded part: its faces' seams joined, so the arcs shade as one surface)
            import bmesh
            bm = bmesh.new(); bm.from_mesh(me)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
            bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(self.name, me)
        ob.location = self.pivot
        bpy.context.collection.objects.link(ob)
        return ob


PARTS = {}


def part(name, sub=SUB):
    if name not in PARTS:
        PARTS[name] = Part(name, sub)
    return PARTS[name]


# ---- materials: named for the page (home.js), which gives each its own -------------------------------------------
# A name's colour here is what Cycles bounces in the bake; the page's material takes the vertex colour as its albedo.
# "ext_" is lit as the city is (outside, or the building's own common parts in the street); the rest are baked.

_mats = {}


def _mat(name, emit=False, glass=False):
    def make():
        if name in _mats:
            return _mats[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        vc = nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name = "Col"
        if glass:
            sh = nt.nodes.new("ShaderNodeBsdfTransparent")
        elif emit:
            sh = nt.nodes.new("ShaderNodeEmission")
            sh.inputs["Strength"].default_value = 0.0
            nt.links.new(vc.outputs["Color"], sh.inputs["Color"])
        else:
            sh = nt.nodes.new("ShaderNodeBsdfPrincipled")
            nt.links.new(vc.outputs["Color"], sh.inputs["Base Color"])
            sh.inputs["Roughness"].default_value = 0.7
        nt.links.new(sh.outputs[0], out.inputs["Surface"])
        _mats[name] = m
        return m
    return make


MATS = {n: _mat(n) for n in ["floor", "wall", "ceiling", "wood", "oak", "fabric", "linen", "metal", "steel", "tile", "ceramic",
                              "plastic", "stone", "paper", "rubber", "ext_metal", "ext_paint", "ext_concrete", "ext_steel", "ext_stone",
                              "ext_frost", "ext_wood", "screen", "lacquer", "leaf"]}
MATS.update({n: _mat(n, glass=True) for n in ["glass", "ext_glass", "lace", "cutter", "mirror"]})
MATS.update({f"lamp_{c}": _mat(f"lamp_{c}", emit=True) for c in CHANNELS[1:]})

# colours (sRGB)
WHITE_CLOTH = hexc(0xe9e6df)    # vinyl wall cloth, the white every letting agent's photo shows
CEIL = hexc(0xf0eee8)
OAK = hexc(0xb38a5e)
OAK_PALE = hexc(0xcfb08a)
FLOORING = hexc(0xa07a52)
ALU = hexc(0xa9aaa6)            # anodised aluminium (the sash, the railing)
ALU_DARK = hexc(0x5d5a55)       # bronze-anodised (the door's frame)
STEEL = hexc(0xc4c6c6)
DOOR = hexc(0x4a4540)           # the front door's baked finish, a warm dark grey
TILE = hexc(0x5c5955)
FRP = hexc(0xece6d8)            # the unit bath's panels
WHITEP = hexc(0xf2f2ef)
SOFA = hexc(0x8a8278)
LINEN = hexc(0xcdc3b2)
FUTON = hexc(0xeae6dc)
COVER = hexc(0x6f7f8c)          # the kakebuton's cover, a washed indigo
RUG = hexc(0xd8d0c0)
CONC = hexc(0x9e9b95)
INK = hexc(0x26282a)


# ---- the flat --------------------------------------------------------------------------------------------------------
# (u, n) metres: u along the cut from its south end, n in from its face. Its floor is h = 0.

RU0, RU1 = 4.45, 7.95      # the flat's width
WN = 0.18                  # the window wall's inside face
PN = 3.55                  # the partition between the room and the kitchen (its room side)
KU = 6.45                  # the corridor kitchen's -u wall (its corridor side)
GN0, GN1 = 6.3, 7.3        # the genkan
CN0, CN1 = 7.45, 8.85      # the building's corridor
CU0 = -1.4                 # its far end, the stair door
WIN = (5.3, 7.1, 2.0)      # the balcony window's opening: u from, to, its head
RH, KH, BH, CH = 2.45, 2.3, 2.1, 2.1   # ceiling heights: room, kitchen and genkan, unit bath, building's corridor (over its floor)
FD = (7.0, 7.85)           # the front door's opening along u
RD = (6.55, 7.35)          # the room's sliding door
BD = (4.0, 4.65)           # the bath's door along n
BAL = -1.15                # the balcony's outer edge
GH, CF, BF = -0.15, -0.15, -0.12   # floors: genkan, the building's corridor, the balcony


def wall_run(p, fr, a0, b0, a1, b1, h0, h1, col, mat, inside, gaps=()):
    """The inside face of a wall from (a0, b0) to (a1, b1) in a frame, h0 to h1, with openings (t0, t1, hb, ht) along it
    (t in metres from its start), facing `inside`, a point (a, b) in the room it bounds. (A side given by hand, left or
    right of the run, was wrong for most of the flat's walls: they faced out, and from inside the city showed through.)"""
    L = math.hypot(a1 - a0, b1 - b0)
    da, db = (a1 - a0) / L, (b1 - b0) / L
    right = (inside[0] - a0) * db - (inside[1] - b0) * da > 0  # (a quad (t0, t1 along the run, then up) faces its right)
    at = lambda t, h: fr(a0 + da * t, b0 + db * t, h)
    cuts = sorted(gaps)
    spans = []  # (t0, t1, hlo, hhi) pieces of wall
    t = 0.0
    for g0, g1, hb, ht in cuts:
        if g0 > t:
            spans.append((t, g0, h0, h1))
        if hb > h0:
            spans.append((g0, g1, h0, hb))
        if ht < h1:
            spans.append((g0, g1, ht, h1))
        t = g1
    if t < L:
        spans.append((t, L, h0, h1))
    for t0, t1, lo, hi in spans:
        q = [at(t0, lo), at(t1, lo), at(t1, hi), at(t0, hi)]
        p.quad(q if right else q[::-1], col, mat)


def flat():
    sh = part("home_shell")
    # floors
    sh.quad([F(RU0, WN, 0), F(RU1, WN, 0), F(RU1, PN + 0.1, 0), F(RU0, PN + 0.1, 0)], FLOORING, "floor")
    sh.quad([F(KU - 0.1, PN + 0.1, 0), F(RU1, PN + 0.1, 0), F(RU1, GN0, 0), F(KU - 0.1, GN0, 0)], FLOORING, "floor")
    sh.quad([F(KU, GN0, GH), F(RU1, GN0, GH), F(RU1, GN1 + 0.15, GH), F(KU, GN1 + 0.15, GH)], TILE, "tile")
    # the step up from the genkan (agari-kamachi): an oak nosing over a pale riser
    sh.box(F, KU, GN0 - 0.04, GH, RU1, GN0 + 0.02, 0.005, OAK, "oak", skip="bottom-b")
    # ceilings
    sh.quad([F(RU0, WN, RH), F(RU0, PN, RH), F(RU1, PN, RH), F(RU1, WN, RH)], CEIL, "ceiling")
    sh.quad([F(KU - 0.1, PN, KH), F(KU - 0.1, GN1, KH), F(RU1, GN1, KH), F(RU1, PN, KH)], CEIL, "ceiling")
    sh.box(F, RU0, PN, KH, RU1, PN + 0.1, RH, CEIL, "ceiling", skip="top+b")  # the bulkhead over the partition
    # the room's walls (the window wall with its opening; the curtain box over it)
    wall_run(sh, F, RU0, WN, RU1, WN, 0, RH, WHITE_CLOTH, "wall", ((RU0 + RU1) / 2, (WN + PN) / 2), gaps=[(WIN[0] - RU0, WIN[1] - RU0, 0, WIN[2])])
    wall_run(sh, F, RU1, WN, RU1, PN, 0, RH, WHITE_CLOTH, "wall", ((RU0 + RU1) / 2, (WN + PN) / 2))
    wall_run(sh, F, RU0, PN, RU0, WN, 0, RH, WHITE_CLOTH, "wall", ((RU0 + RU1) / 2, (WN + PN) / 2))
    wall_run(sh, F, RU1, PN, RU0, PN, 0, KH, WHITE_CLOTH, "wall", ((RU0 + RU1) / 2, (WN + PN) / 2), gaps=[(RU1 - RD[1], RU1 - RD[0], 0, 2.0)])
    wall_run(sh, F, RU1, PN + 0.1, KU - 0.1, PN + 0.1, 0, KH, WHITE_CLOTH, "wall", ((KU + RU1) / 2, (PN + GN1) / 2), gaps=[(RU1 - RD[1], RU1 - RD[0], 0, 2.0)])  # (its kitchen side)
    # reveal of the window: the wall's thickness round the opening
    for u in WIN[:2]:
        sh.quad([F(u, 0.0, 0), F(u, WN, 0), F(u, WN, WIN[2]), F(u, 0.0, WIN[2])] if u == WIN[0] else [F(u, WN, 0), F(u, 0.0, 0), F(u, 0.0, WIN[2]), F(u, WN, WIN[2])], WHITE_CLOTH, "wall")
    sh.quad([F(WIN[0], 0.0, WIN[2]), F(WIN[0], WN, WIN[2]), F(WIN[1], WN, WIN[2]), F(WIN[1], 0.0, WIN[2])], WHITE_CLOTH, "wall")
    # the kitchen corridor and genkan
    wall_run(sh, F, RU1, PN, RU1, GN1, GH, KH, WHITE_CLOTH, "wall", ((KU + RU1) / 2, (PN + GN1) / 2))
    wall_run(sh, F, KU, GN1, KU, PN + 0.1, GH, KH, WHITE_CLOTH, "wall", ((KU + RU1) / 2, (PN + GN1) / 2), gaps=[(GN1 - BD[1], GN1 - BD[0], 0, 2.0), (GN1 - 6.25, GN1 - 5.5, 0, 2.0)])
    wall_run(sh, F, KU, GN1, RU1, GN1, GH, KH, WHITE_CLOTH, "wall", ((KU + RU1) / 2, (PN + GN1) / 2), gaps=[(FD[0] - KU, FD[1] - KU, GH, 2.0 + GH)])
    # skirting, 6 cm, round the room and the corridor
    for (a0, b0, a1, b1) in [(RU0, WN, WIN[0], WN), (WIN[1], WN, RU1, WN)]:
        sh.box(F, a0, b0, 0, a1, b0 + 0.012, 0.06, WHITE_CLOTH, "plastic", skip="bottom-b")
    sh.box(F, RU1 - 0.012, WN, 0, RU1, GN0, 0.06, WHITE_CLOTH, "plastic", skip="bottom+a")
    sh.box(F, RU0, WN, 0, RU0 + 0.012, PN, 0.06, WHITE_CLOTH, "plastic", skip="bottom-a")
    # the window: a two-panel sliding door in a bronze-anodised frame, 4 cm proud of the building's face (the city's
    # wall is drawn there; the page cuts it away behind the glass, home.js "cutter")
    fr = part("home_ext", sub=0.5)
    w0, w1, wh = WIN
    fr.box(F, w0 - 0.05, -0.07, -0.02, w0, 0.02, wh + 0.05, ALU_DARK, "ext_metal")
    fr.box(F, w1, -0.07, -0.02, w1 + 0.05, 0.02, wh + 0.05, ALU_DARK, "ext_metal")
    fr.box(F, w0, -0.07, wh, w1, 0.02, wh + 0.05, ALU_DARK, "ext_metal")
    fr.box(F, w0, -0.07, -0.02, w1, 0.04, 0.02, ALU_DARK, "ext_metal")  # the sill and its rails
    # the fixed outer panel (-u half) and the sliding inner one (+u half; it slides over the fixed one to open)
    mid = (w0 + w1) / 2
    for name, a0, a1, nn in (("home_sash_fixed", w0, mid + 0.03, -0.055), ("home_sash", mid - 0.03, w1, -0.025)):
        sp = part(name, sub=0.5)
        sp.box(F, a0, nn - 0.015, 0.02, a1, nn + 0.015, wh, ALU_DARK, "ext_metal", skip="")
        sp.quad([F(a0 + 0.05, nn, 0.08), F(a1 - 0.05, nn, 0.08), F(a1 - 0.05, nn, wh - 0.05), F(a0 + 0.05, nn, wh - 0.05)], (0.8, 0.85, 0.86), "ext_glass", sub=0)
        # (the glass is between the frame's two faces: the box above is its frame, drawn whole; the page draws glass last)
        sp.box(F, a0 + 0.07, nn - 0.018, 0.9, a0 + 0.09, nn - 0.03, 1.15, ALU_DARK, "ext_metal")  # the pull
    # the portal: what the page draws first in depth only, so the city's wall behind the glass is not drawn
    cu = part("home_cutter_window", sub=0)
    cu.quad([F(w0, -0.012, -0.02), F(w1, -0.012, -0.02), F(w1, -0.012, wh + 0.05), F(w0, -0.012, wh + 0.05)][::-1], (0, 0, 0), "cutter")
    # the curtain rail and its box
    sh.box(F, w0 - 0.35, WN, 2.12, w1 + 0.35, WN + 0.16, 2.2, WHITE_CLOTH, "plastic", skip="top-b")
    curtains()
    balcony()
    room_things()
    kitchen()
    unit_bath()
    genkan()
    corridor()


def pleats(p, fr, a0, a1, b, h0, h1, col, mat, depth=0.045, n=None):
    """A curtain's panel hanging from a0 to a1 along u at n = b: folds as a sine across, a gentle sway down."""
    n = n or max(4, int(abs(a1 - a0) / 0.1))
    k = 2 * n
    sub = p.sub
    rows = max(2, int(math.ceil((h1 - h0) / 0.15)))
    base = len(p.V)
    mi = p.mat(mat)
    c = lin(col)
    for j in range(rows + 1):
        h = h0 + (h1 - h0) * j / rows
        for i in range(k + 1):
            t = i / k
            u = a0 + (a1 - a0) * t
            # (pleats deepest at the top where the hooks gather them, a little looser at the hem)
            d = depth * math.sin(t * n * 2 * math.pi) * (0.75 + 0.25 * (h - h0) / max(0.01, h1 - h0))
            p.V.append(np.array(fr(u, b + d, h))); p.C.append(c); p.UV.append((t * abs(a1 - a0), h))
    for j in range(rows):
        for i in range(k):
            q = base + j * (k + 1) + i
            # (one face, towards the room: the page draws it from both sides, home.js. Two faces on the same vertices
            # gave each vertex a normal of nothing, and the bake read no light on the curtains: black, the owner's still)
            p.F.append((q, q + k + 1, q + k + 2, q + 1) if a1 > a0 else (q, q + 1, q + k + 2, q + k + 1)); p.M.append(mi)


def curtains():
    # two drapes over two sheers, each panel a node with its pivot at its outer edge: the page draws them open by
    # scaling a panel along u towards that edge (home.js curtains)
    w0, w1, _ = WIN
    mid = (w0 + w1) / 2
    for side, edge, inner in (("l", w0 - 0.3, mid + 0.03), ("r", w1 + 0.3, mid - 0.03)):
        for kind, b, col, mat, dep in (("drape", WN + 0.12, LINEN, "linen", 0.05), ("sheer", WN + 0.06, (0.96, 0.96, 0.94), "lace", 0.03)):
            p = part(f"home_{kind}_{side}", sub=0.15)
            pleats(p, F, edge, inner, b, 0.02, 2.11, col, mat, depth=dep)
            p.pivot = F(edge, b, 0)


def balcony():
    p = part("home_balcony", sub=0.5)
    a0, a1 = RU0 - 0.1, RU1 + 0.1
    # the slab, its edge and its soffit (seen from the street)
    p.box(F, a0, BAL, BF - 0.22, a1, 0.0, BF, CONC, "ext_concrete", skip="+b")
    p.quad([F(a0, BAL, BF + 0.001), F(a1, BAL, BF + 0.001), F(a1, -0.0, BF + 0.001), F(a0, -0.0, BF + 0.001)][::-1], hexc(0x8d8a84), "ext_stone")
    # its roof (the building's parapet carried out over it)
    p.box(F, a0, BAL - 0.05, 2.62, a1, 0.0, 2.8, CONC, "ext_concrete", skip="+b")
    # the railing: aluminium posts and rails over frosted panels, 1.1 m over the floor
    rh = BF + 1.1
    for u in np.linspace(a0 + 0.06, a1 - 0.06, 6):
        p.box(F, u - 0.025, BAL + 0.02, BF, u + 0.025, BAL + 0.07, rh, ALU, "ext_metal")
    p.box(F, a0, BAL + 0.0, rh - 0.05, a1, BAL + 0.09, rh, ALU, "ext_metal")
    p.box(F, a0, BAL + 0.03, BF + 0.1, a1, BAL + 0.06, BF + 0.13, ALU, "ext_metal")
    p.box(F, a0 + 0.05, BAL + 0.04, BF + 0.15, a1 - 0.05, BAL + 0.05, rh - 0.12, hexc(0xc9cfd2), "ext_frost")
    # the partition to the next balcony (the board you may break through to escape a fire)
    p.box(F, a0 - 0.02, BAL + 0.1, BF, a0 + 0.02, -0.02, BF + 1.85, hexc(0xd5d3cc), "ext_paint")
    p.box(F, a0 + 0.02, -0.75, BF + 1.0, a0 + 0.021, -0.45, BF + 1.12, hexc(0x2e7d4f), "ext_paint")  # its green notice
    # the air conditioner's outdoor unit, and its pipes up into the wall
    p.box(F, RU1 - 0.85, BAL + 0.18, BF + 0.05, RU1 - 0.06, BAL + 0.48, BF + 0.62, hexc(0xe7e6e1), "ext_paint")
    p.cyl(F, RU1 - 0.45, BAL + 0.181, BF + 0.34, BF + 0.34, 0.2, hexc(0x3c3d3e), "ext_metal", seg=24, cap=False)
    for i in range(9):
        z = BF + 0.16 + i * 0.045
        p.box(F, RU1 - 0.65, BAL + 0.17, z, RU1 - 0.25, BAL + 0.18, z + 0.012, hexc(0xd9d8d3), "ext_paint")
    p.box(F, RU1 - 0.16, -0.14, BF + 0.4, RU1 - 0.1, -0.08, 2.0, hexc(0xe4e2dc), "ext_paint")  # the pipe cover
    p.box(F, RU1 - 0.06, BAL + 0.3, BF + 0.05, RU1 - 0.02, BAL + 0.36, BF + 0.08, hexc(0xd4d2cc), "ext_paint")
    # the two hangers a laundry pole sits in, down from the roof
    for u in (RU0 + 0.5, RU1 - 0.5):
        p.box(F, u - 0.015, -0.55, 2.2, u + 0.015, -0.5, 2.62, ALU, "ext_metal")
    pole = part("home_pole", sub=0.5)
    pole.box(F, RU0 + 0.35, -0.545, 2.19, RU1 - 0.35, -0.505, 2.23, ALU, "ext_metal")
    # balcony sandals by the window
    for k, u in enumerate((mid_u() - 0.05, mid_u() + 0.08)):
        p.box(F, u, -0.42 - 0.02 * k, BF, u + 0.1, -0.16 - 0.02 * k, BF + 0.03, hexc(0x3f4a4f), "ext_paint")
    # a pot of rosemary in the corner
    p.cyl(F, RU0 + 0.25, -0.3, BF, BF + 0.26, 0.13, hexc(0x9b6a4d), "ext_paint", seg=18, r1=0.16)
    leaves = part("home_herb", sub=0.3)
    for i in range(14):
        a = i * 2.39996
        r = 0.04 + 0.08 * ((i * 7) % 5) / 4
        leaves.cyl(F, RU0 + 0.25 + math.cos(a) * r, -0.3 + math.sin(a) * r, BF + 0.26, BF + 0.48 + 0.12 * ((i * 3) % 4) / 3, 0.01, hexc(0x4e6b47), "ext_paint", seg=5, r1=0.004, cap=False)


def mid_u():
    return (WIN[0] + WIN[1]) / 2 + 0.25


def room_things():
    # the ceiling light: a round LED fitting, a white acrylic dome
    cl = part("home_lamp_ceiling", sub=0.08)
    cu_, cn_ = (RU0 + RU1) / 2, (WN + PN) / 2
    cl.cyl(F, cu_, cn_, RH - 0.1, RH - 0.02, 0.29, (1, 1, 1), "lamp_ceiling", seg=40, r1=0.27)
    cl.cyl(F, cu_, cn_, RH - 0.02, RH, 0.3, hexc(0xdedbd5), "plastic", seg=40, cap=False)
    # the sofa: a low two-seater in a warm grey weave on oak feet, facing the window (1.45 m by 0.78, its seat 0.42 m up:
    # the size of the small sofas sold for a 1K). Its cushions are rounded and sunk a little where they are sat on
    so = part("home_sofa", sub=0.06)
    s0, s1, d0, d1 = 5.95, 7.4, 2.6, 3.38
    so.rbox(F, s0 + 0.13, d0 + 0.06, 0.1, s1 - 0.13, d1, 0.31, SOFA, "fabric", r=0.03)               # the base
    for a, b in ((s0 + 0.13, (s0 + s1) / 2 - 0.004), ((s0 + s1) / 2 + 0.004, s1 - 0.13)):
        so.rbox(F, a, d0, 0.29, b, d1 - 0.17, 0.44, SOFA, "fabric", r=0.055, sag=0.022)            # the seat cushions
        so.rbox(F, a, d1 - 0.23, 0.33, b, d1 - 0.03, 0.8, SOFA, "fabric", r=0.075, sag=0.012)      # the back cushions
    for a0_, a1_ in ((s0, s0 + 0.13), (s1 - 0.13, s1)):
        so.rbox(F, a0_, d0 + 0.04, 0.1, a1_, d1, 0.58, SOFA, "fabric", r=0.06)                     # the arms
    for a in (s0 + 0.05, s1 - 0.08):
        for b in (d0 + 0.1, d1 - 0.08):
            so.rbox(F, a, b, 0.0, a + 0.035, b + 0.035, 0.105, OAK, "oak", r=0.008)                 # its feet
    # a throw over the left arm, a cushion in the right corner
    so.rbox(F, s0 - 0.012, d0 + 0.18, 0.24, s0 + 0.145, d0 + 0.64, 0.6, hexc(0x9a6b4f), "linen", r=0.03)
    so.rbox(F, s1 - 0.4, d1 - 0.36, 0.42, s1 - 0.13, d1 - 0.2, 0.7, hexc(0xc9bfa9), "linen", r=0.07, sag=0.01)
    # the low table, pale oak: a top 3 cm thick with eased edges, four square legs
    tb = part("home_table", sub=0.08)
    t0, t1, e0, e1 = 6.2, 7.15, 1.6, 2.1
    tb.rbox(F, t0, e0, 0.35, t1, e1, 0.38, OAK_PALE, "oak", r=0.008)
    for a in (t0 + 0.04, t1 - 0.08):
        for b in (e0 + 0.04, e1 - 0.08):
            tb.rbox(F, a, b, 0.0, a + 0.04, b + 0.04, 0.352, OAK_PALE, "oak", r=0.004)
    tb.rbox(F, t0 + 0.12, e0 + 0.08, 0.38, t0 + 0.34, e0 + 0.24, 0.396, hexc(0x2f3b45), "paper", r=0.003)  # a paperback, face down
    # the rug, oatmeal wool
    rg = part("home_rug", sub=0.12)
    rg.box(F, 5.8, 1.25, 0.0, 7.6, 2.7, 0.008, RUG, "fabric", skip="bottom")
    # the floor lamp: an oak stem, a linen drum shade (its own light)
    lp = part("home_lamp_floor", sub=0.08)
    lu, ln = 7.72, 2.48
    lp.cyl(F, lu, ln, 0.0, 0.025, 0.14, hexc(0x2b2b2b), "metal", seg=20)
    lp.cyl(F, lu, ln, 0.025, 1.3, 0.012, OAK, "oak", seg=10)
    lp.cyl(F, lu, ln, 1.25, 1.55, 0.19, (1, 0.96, 0.88), "lamp_lamp", seg=32, cap=False)
    lp.cyl(F, lu, ln, 1.252, 1.548, 0.188, (1, 0.96, 0.88), "lamp_lamp", seg=32, cap=False)  # (its inside)
    # a writing desk under the window's +u end, where the daylight falls on it, and its chair; a laptop shut on it, a notebook
    dk = part("home_desk", sub=0.08)
    k0_, k1_ = 0.35, 1.35
    dk.rbox(F, RU1 - 0.55, k0_, 0.70, RU1, k1_, 0.725, OAK, "oak", r=0.006)
    for b in (k0_ + 0.03, k1_ - 0.05):
        dk.rbox(F, RU1 - 0.52, b, 0.0, RU1 - 0.5, b + 0.02, 0.7, hexc(0x2b2b2b), "metal", r=0.004)
        dk.rbox(F, RU1 - 0.04, b, 0.0, RU1 - 0.02, b + 0.02, 0.7, hexc(0x2b2b2b), "metal", r=0.004)
    dk.rbox(F, RU1 - 0.5, k0_ + 0.05, 0.725, RU1 - 0.17, k0_ + 0.55, 0.742, hexc(0x8d9095), "metal", r=0.006)  # the laptop
    dk.rbox(F, RU1 - 0.45, k0_ + 0.65, 0.725, RU1 - 0.24, k0_ + 0.95, 0.735, hexc(0x3b4a5a), "paper", r=0.004)  # a notebook
    ch = part("home_chair", sub=0.06)
    ca0, cb0 = RU1 - 0.98, k0_ + 0.3
    ch.rbox(F, ca0, cb0, 0.42, ca0 + 0.42, cb0 + 0.4, 0.45, OAK, "oak", r=0.012)          # the seat
    ch.rbox(F, ca0, cb0, 0.45, ca0 + 0.025, cb0 + 0.4, 0.82, OAK, "oak", r=0.01)          # the back, on the side away from the desk
    for a in (ca0 + 0.02, ca0 + 0.37):
        for b in (cb0 + 0.02, cb0 + 0.35):
            ch.rbox(F, a, b, 0.0, a + 0.03, b + 0.03, 0.42, OAK, "oak", r=0.006)
    # a low bookshelf along the +u wall beyond the desk, books and a plant on it
    bs = part("home_shelf", sub=0.08)
    b0, b1 = 1.45, 2.2
    for z0_, z1_ in ((0.0, 0.03), (0.36, 0.38), (0.72, 0.75)):
        bs.rbox(F, RU1 - 0.32, b0, z0_, RU1, b1, z1_, OAK, "oak", r=0.004)
    for b in (b0, b1 - 0.02):
        bs.rbox(F, RU1 - 0.32, b, 0.03, RU1, b + 0.02, 0.72, OAK, "oak", r=0.004)
    spines = [0x6b4a3a, 0x2f4858, 0xc8b99a, 0x8c2f2f, 0x3d5a40, 0xe4ddd0, 0x5a5a66, 0xb9864a, 0x1f2a33, 0xd7c8a8]
    for row, (z0, top) in enumerate(((0.03, 0.36), (0.38, 0.72))):
        b = b0 + 0.04
        k = row * 3
        while b < b1 - 0.08:
            w = 0.018 + 0.008 * ((k * 5) % 4)
            hgt = 0.2 + 0.03 * ((k * 7) % 4) - (0.04 if row else 0)
            if (k % 11) == 6:
                b += 0.12; k += 1; continue  # (a gap where a few books are out)
            bs.box(F, RU1 - 0.28, b, z0, RU1 - 0.06, b + w, z0 + hgt, hexc(spines[k % len(spines)]), "paper")
            b += w + 0.003; k += 1
    bs.cyl(F, RU1 - 0.16, b1 - 0.22, 0.75, 0.88, 0.07, hexc(0xd8d4cc), "ceramic", seg=16, r1=0.08)
    pl = part("home_plant", sub=0.2)
    for i in range(11):
        a = i * 2.39996
        r = 0.02 + 0.05 * ((i * 3) % 4) / 3
        pl.box(F, RU1 - 0.16 + math.cos(a) * r - 0.025, b1 - 0.22 + math.sin(a) * r - 0.012, 0.88, RU1 - 0.16 + math.cos(a) * r + 0.025, b1 - 0.22 + math.sin(a) * r + 0.012, 0.9 + 0.09 * ((i * 5) % 4) / 3, hexc(0x557552), "leaf")
    bs.box(F, RU1 - 0.24, b0 + 0.06, 0.75, RU1 - 0.06, b0 + 0.08, 0.96, hexc(0x2d2a26), "wood")    # a framed photograph, leant
    bs.box(F, RU1 - 0.235, b0 + 0.081, 0.765, RU1 - 0.065, b0 + 0.082, 0.945, hexc(0x8fa3b1), "paper")
    # the closet on the -u wall, white doors on a pale frame
    cs = part("home_closet", sub=0.1)
    k0, k1 = 2.35, PN
    cs.box(F, RU0, k0, 0.0, RU0 + 0.62, k1, RH - 0.05, WHITEP, "plastic", skip="-a")
    for i in range(3):
        b = k0 + 0.01 + i * (k1 - k0 - 0.02) / 3
        cs.rbox(F, RU0 + 0.615, b + 0.005, 0.03, RU0 + 0.635, b + (k1 - k0 - 0.02) / 3 - 0.005, RH - 0.08, WHITEP, "plastic", r=0.004)
        cs.box(F, RU0 + 0.63, b + 0.04, 1.0, RU0 + 0.645, b + 0.06, 1.25, STEEL, "metal")
    # a full-length mirror on the closet's middle door, where you see what you are wearing (the wardrobe: home.js mirror)
    mb = k0 + 0.01 + (k1 - k0 - 0.02) / 3
    cs.box(F, RU0 + 0.63, mb + 0.05, 0.25, RU0 + 0.636, mb + (k1 - k0 - 0.02) / 3 - 0.05, 1.85, hexc(0xb9c3c6), "mirror")
    # the air conditioner over the window wall's +u end
    ac = part("home_aircon", sub=0.08)
    ac.box(F, RU1 - 0.9, WN, 1.98, RU1 - 0.1, WN + 0.24, 2.27, hexc(0xf3f3f0), "plastic")
    ac.box(F, RU1 - 0.86, WN + 0.24, 2.0, RU1 - 0.14, WN + 0.245, 2.04, hexc(0x9a9a96), "plastic")
    ac.box(F, RU1 - 0.2, WN + 0.24, 2.2, RU1 - 0.19, WN + 0.244, 2.21, hexc(0x6bd18b), "screen")  # its lamp, on
    # switches and sockets: the room's switch by its door, a socket under the window's ends
    sw = part("home_fittings", sub=0)
    sw.box(F, RU1 - 0.04, PN - 0.012, 1.15, RU1 - 0.12, PN, 1.27, WHITEP, "plastic")
    sw.box(F, RU1 - 0.065, PN - 0.016, 1.17, RU1 - 0.095, PN - 0.012, 1.25, hexc(0xe8e7e2), "plastic")
    for u in (RU0 + 0.3, RU1 - 0.3):
        sw.box(F, u - 0.035, WN, 0.22, u + 0.035, WN + 0.01, 0.34, WHITEP, "plastic")
    # the futon: folded in its corner by day, laid out by the window at night (two nodes, home.js shows one)
    ff = part("home_futon_folded", sub=0.06)
    f0, f1, g0, g1 = RU0 + 0.08, RU0 + 0.78, 1.62, 2.3
    ff.rbox(F, f0, g0, 0.0, f1, g1, 0.1, FUTON, "linen", r=0.04)                               # the shikibuton, in three
    ff.rbox(F, f0 + 0.01, g0 + 0.01, 0.095, f1 - 0.01, g1 - 0.01, 0.19, FUTON, "linen", r=0.04)
    ff.rbox(F, f0 + 0.005, g0 + 0.005, 0.185, f1 - 0.005, g1 - 0.005, 0.33, COVER, "linen", r=0.06, sag=0.012)  # the kakebuton on it
    ff.rbox(F, f0 + 0.1, g0 + 0.14, 0.325, f0 + 0.56, g0 + 0.46, 0.42, hexc(0xf1eee6), "linen", r=0.045, sag=0.015)  # the pillow
    fl = part("home_futon_laid", sub=0.06)
    fu0, fu1, fn0, fn1 = RU0 + 0.15, RU0 + 1.15, 0.42, 2.42
    fl.rbox(F, fu0, fn0, 0.0, fu1, fn1, 0.085, FUTON, "linen", r=0.035, sag=0.01)             # the shikibuton, 1 m by 2
    fl.rbox(F, fu0 + 0.22, fn0 + 0.06, 0.07, fu1 - 0.22, fn0 + 0.38, 0.18, hexc(0xf1eee6), "linen", r=0.05, sag=0.03)  # the pillow, at the window end
    # the kakebuton over it, turned back from the pillow in a soft roll
    fl.rbox(F, fu0 - 0.04, fn0 + 0.6, 0.07, fu1 + 0.04, fn1 + 0.04, 0.15, COVER, "linen", r=0.04, sag=0.02)
    fl.rbox(F, fu0 - 0.04, fn0 + 0.46, 0.07, fu1 + 0.04, fn0 + 0.66, 0.2, hexc(0x7d8c97), "linen", r=0.07)
    # the mug, and the bowl that comes with a late supper (where they were left: home.js)
    mg = part("home_mug", sub=0.03)
    mg.cyl(F, 0, 0, 0.0, 0.095, 0.042, hexc(0xe7e1d3), "ceramic", seg=24)
    mg.cyl(F, 0, 0, 0.08, 0.081, 0.036, hexc(0x8a5a2b), "ceramic", seg=24, cap=False)
    mg.box(F, 0.04, -0.006, 0.025, 0.065, 0.006, 0.07, hexc(0xe7e1d3), "ceramic")
    bw = part("home_bowl", sub=0.03)
    bw.cyl(F, 0, 0, 0.0, 0.07, 0.04, hexc(0x2c2a2a), "lacquer", seg=28, r1=0.075)
    bw.cyl(F, 0, 0, 0.06, 0.061, 0.068, hexc(0xc9a56b), "ceramic", seg=28, cap=False)
    bw.box(F, -0.09, 0.02, 0.07, 0.11, 0.028, 0.078, hexc(0x9a7b55), "wood")  # chopsticks across it
    bw.box(F, -0.09, 0.035, 0.07, 0.11, 0.043, 0.078, hexc(0x9a7b55), "wood")


def kitchen():
    k = part("home_kitchen", sub=0.08)
    c0, c1 = RU1 - 0.6, RU1
    n0, n1 = PN + 0.2, PN + 1.7
    k.box(F, c0, n0, 0.0, c1, n1, 0.1, hexc(0x3a3936), "plastic", skip="+a")       # the plinth
    k.box(F, c0 + 0.02, n0, 0.1, c1, n1, 0.82, hexc(0xe9e6df), "plastic", skip="+a")
    for b in np.linspace(n0, n1, 4)[:-1]:  # three doors, a line between each, a bar handle
        k.box(F, c0, b + 0.003, 0.1, c0 + 0.02, b + 0.497, 0.8, hexc(0xefede8), "plastic")
        k.box(F, c0 - 0.02, b + 0.08, 0.7, c0, b + 0.42, 0.715, STEEL, "metal")
    k.box(F, c0 - 0.02, n0 - 0.02, 0.82, c1, n1 + 0.02, 0.85, STEEL, "steel", skip="+a")  # the stainless top
    # the sink, inset; its tap
    s0, s1 = n1 - 0.55, n1 - 0.12
    k.box(F, c0 + 0.08, s0, 0.67, c1 - 0.08, s1, 0.851, hexc(0xb7b9b8), "steel", skip="top")
    k.cyl(F, c1 - 0.08, (s0 + s1) / 2, 0.85, 1.12, 0.012, STEEL, "metal", seg=12)
    k.box(F, c1 - 0.08, (s0 + s1) / 2 - 0.01, 1.1, c1 - 0.24, (s0 + s1) / 2 + 0.01, 1.12, STEEL, "metal")
    # two induction rings in black glass
    k.box(F, c0 + 0.06, n0 + 0.05, 0.85, c1 - 0.06, n0 + 0.6, 0.856, hexc(0x111213), "screen")
    for b in (n0 + 0.18, n0 + 0.46):
        k.cyl(F, (c0 + c1) / 2, b, 0.856, 0.857, 0.09, hexc(0x2a2c2e), "screen", seg=28, cap=False)
    # the wall panel over the top, the range hood
    k.box(F, c1 - 0.01, n0, 0.85, c1, n1, 1.5, hexc(0xf1efea), "plastic", skip="+a")
    k.box(F, c0 + 0.05, n0, 1.62, c1, n0 + 0.62, 1.95, hexc(0xf1efea), "plastic")
    k.box(F, c0 + 0.05, n0 + 0.02, 1.6, c0 + 0.08, n0 + 0.6, 1.62, hexc(0x8a8b8c), "metal")
    # the fridge and the microwave on it
    f0, f1 = n1 + 0.05, n1 + 0.6
    k.box(F, c0 + 0.03, f0, 0.0, c1 - 0.03, f1, 1.22, hexc(0xdcdcd8), "plastic")
    k.box(F, c0 + 0.02, f0 + 0.02, 0.0, c0 + 0.03, f1 - 0.02, 1.22, hexc(0xe3e3df), "plastic")
    k.box(F, c0 + 0.0, f1 - 0.06, 0.55, c0 + 0.02, f1 - 0.04, 1.0, hexc(0xa8a9a8), "metal")
    k.box(F, c0 + 0.015, f0 + 0.12, 0.92, c0 + 0.02, f0 + 0.24, 1.07, hexc(0xf4ecd0), "paper")  # a note under a magnet
    k.box(F, c0 + 0.06, f0 + 0.04, 1.22, c1 - 0.05, f1 - 0.04, 1.5, hexc(0x2f2f30), "plastic")
    k.box(F, c0 + 0.055, f0 + 0.06, 1.25, c0 + 0.06, f0 + 0.38, 1.47, hexc(0x0c0d0e), "screen")
    # the pot on the near ring; the kettle by the sink (a node of its own: its lamp and steam, home.js)
    k.cyl(F, (c0 + c1) / 2, n0 + 0.18, 0.857, 0.97, 0.1, hexc(0xb8b9b8), "metal", seg=24)
    k.box(F, (c0 + c1) / 2 - 0.2, n0 + 0.17, 0.95, (c0 + c1) / 2 - 0.1, n0 + 0.19, 0.965, hexc(0x2b2b2b), "plastic")
    kt = part("home_kettle", sub=0.03)
    kt.cyl(F, 0, 0, 0.0, 0.02, 0.085, hexc(0x2b2b2b), "plastic", seg=20)
    kt.cyl(F, 0, 0, 0.022, 0.2, 0.075, hexc(0xe8e6e0), "plastic", seg=24, r1=0.06)
    kt.box(F, -0.02, 0.06, 0.12, 0.02, 0.1, 0.2, hexc(0xe8e6e0), "plastic")
    kt.box(F, -0.015, -0.11, 0.12, 0.015, -0.065, 0.15, hexc(0xe8e6e0), "plastic")
    kt.cyl(F, 0, 0.0, 0.025, 0.03, 0.086, hexc(0xff8a3c), "lamp_kitchen", seg=20, cap=False)  # its ring, lit as it boils
    # the kitchen's downlight and the genkan's
    for n in (PN + 0.95, GN0 + 0.5):
        dl = part("home_lamp_kitchen", sub=0.05)
        dl.cyl(F, (KU + RU1) / 2 + (0.15 if n < GN0 else 0), n, KH - 0.005, KH - 0.004, 0.06, (1, 1, 1), "lamp_kitchen", seg=20)
        dl.cyl(F, (KU + RU1) / 2 + (0.15 if n < GN0 else 0), n, KH - 0.006, KH - 0.003, 0.075, hexc(0xdedbd5), "plastic", seg=20, cap=False)
    # the washer's alcove: the pan, the drum washer, a shelf with the detergents
    w = part("home_washer", sub=0.08)
    w.box(F, RU0 + 0.9, 5.5, 0.0, KU - 0.12, 6.22, 0.06, WHITEP, "plastic")
    w.box(F, RU0 + 0.98, 5.56, 0.06, KU - 0.2, 6.16, 0.9, hexc(0xeeeeea), "plastic")
    w.cyl(lambda a, b, h: F(KU - 0.2 + h, b, a), 0.48, 5.86, 0.0, 0.004, 0.2, hexc(0x3c4449), "screen", seg=28)
    w.box(F, RU0 + 0.9, 5.5, 1.5, KU - 0.12, 6.22, 1.52, WHITEP, "plastic")
    for i, c in enumerate((0x3a7bbf, 0xe8e2d2, 0x6a9a6f)):
        w.box(F, KU - 0.5 - i * 0.18, 5.7, 1.52, KU - 0.38 - i * 0.18, 5.85, 1.75 - 0.03 * i, hexc(c), "plastic")


def unit_bath():
    b = part("home_bath", sub=0.08)
    u0, u1, n0, n1 = RU0, KU - 0.1, PN + 0.1, 5.35
    fl = 0.15
    b.box(F, u0, n0, 0.0, u1, n1, fl, FRP, "plastic", skip="bottom")
    # its panels and ceiling (a unit bath is one moulded room set inside the flat's)
    wall_run(b, F, u0, n0, u1, n0, fl, BH, FRP, "plastic", ((u0 + u1) / 2, (n0 + n1) / 2))
    wall_run(b, F, u1, n1, u0, n1, fl, BH, FRP, "plastic", ((u0 + u1) / 2, (n0 + n1) / 2))
    wall_run(b, F, u0, n1, u0, n0, fl, BH, FRP, "plastic", ((u0 + u1) / 2, (n0 + n1) / 2))
    wall_run(b, F, u1, n0, u1, n1, fl, BH, FRP, "plastic", ((u0 + u1) / 2, (n0 + n1) / 2), gaps=[(BD[0] - n0, BD[1] - n0, fl, 1.95)])
    b.quad([F(u0, n0, BH), F(u0, n1, BH), F(u1, n1, BH), F(u1, n0, BH)], hexc(0xf4f1ea), "plastic")
    # the tub along the -u wall
    b.box(F, u0, n0, fl, u0 + 0.72, n0 + 1.15, fl + 0.5, hexc(0xf6f2ea), "ceramic", skip="bottom")
    b.box(F, u0 + 0.06, n0 + 0.06, fl + 0.12, u0 + 0.66, n0 + 1.09, fl + 0.501, hexc(0xe9e3d6), "ceramic", skip="top")
    # the basin and the toilet along the +n wall, a mirror cabinet over the basin
    b.box(F, u0 + 0.85, n1 - 0.45, fl + 0.72, u0 + 1.3, n1, fl + 0.85, hexc(0xf6f2ea), "ceramic")
    b.box(F, u0 + 0.85, n1 - 0.02, fl + 1.1, u0 + 1.3, n1, fl + 1.65, hexc(0xb8c2c6), "mirror")
    b.box(F, u1 - 0.55, n1 - 0.65, fl, u1 - 0.15, n1 - 0.2, fl + 0.4, hexc(0xf6f2ea), "ceramic")
    b.box(F, u1 - 0.5, n1 - 0.2, fl, u1 - 0.2, n1, fl + 0.75, hexc(0xf6f2ea), "ceramic")
    # the shower's rail and head
    b.box(F, u0 + 0.02, n0 + 0.5, fl + 0.9, u0 + 0.04, n0 + 0.52, fl + 1.9, STEEL, "metal")
    b.cyl(lambda a, c, h: F(u0 + 0.04 + h, c, a), fl + 1.7, n0 + 0.51, 0.0, 0.12, 0.035, STEEL, "metal", seg=16)
    lt = part("home_lamp_bath", sub=0.05)
    lt.box(F, (u0 + u1) / 2 - 0.15, (n0 + n1) / 2 - 0.15, BH - 0.03, (u0 + u1) / 2 + 0.15, (n0 + n1) / 2 + 0.15, BH - 0.002, (1, 1, 1), "lamp_bath")
    # its door, frosted, swinging in (a node: doors.js)
    d = part("home_door_bath", sub=0.1)
    d.box(F, u1 + 0.0, BD[0] + 0.02, fl, u1 + 0.04, BD[1] - 0.02, 1.95, hexc(0xe4e2dc), "plastic")
    d.box(F, u1 - 0.005, BD[0] + 0.1, 0.9, u1 + 0.045, BD[1] - 0.1, 1.8, hexc(0xd8dde0), "ext_frost")
    d.box(F, u1 + 0.04, BD[1] - 0.1, 0.95, u1 + 0.06, BD[1] - 0.06, 1.05, STEEL, "metal")


def genkan():
    g = part("home_genkan", sub=0.08)
    # the shoe cabinet, oak doors, its top for keys
    g.box(F, KU, GN0 + 0.05, GH, KU + 0.36, GN1 - 0.05, GH + 0.95, OAK, "oak")
    g.box(F, KU + 0.36, GN0 + 0.1, GH + 0.5, KU + 0.375, GN0 + 0.14, GH + 0.7, STEEL, "metal")
    g.box(F, KU + 0.08, GN0 + 0.3, GH + 0.95, KU + 0.26, GN0 + 0.45, GH + 0.97, hexc(0x2b2b2b), "lacquer")  # the key tray
    # a pair of white trainers, and an umbrella in its stand by the door
    for k_, n in enumerate((GN0 + 0.3, GN0 + 0.42)):
        g.box(F, KU + 0.55, n, GH, KU + 0.82, n + 0.1, GH + 0.08, hexc(0xefefec), "rubber")
    g.cyl(F, RU1 - 0.15, GN1 - 0.18, GH, GH + 0.45, 0.08, hexc(0x3f3f3f), "metal", seg=16)
    g.cyl(F, RU1 - 0.15, GN1 - 0.18, GH + 0.45, GH + 0.85, 0.012, hexc(0x1d2b3a), "plastic", seg=8)
    # the intercom's handset beside the room's door
    g.box(F, RU1 - 0.01, PN + 0.25, 1.35, RU1, PN + 0.45, 1.55, hexc(0xf1f0ec), "plastic")
    g.box(F, RU1 - 0.012, PN + 0.28, 1.43, RU1 - 0.01, PN + 0.4, 1.52, hexc(0x1d2a33), "screen")
    # the front door: a steel leaf, its lever, its viewer and its guard; it opens out, into the corridor
    d = part("home_door_front", sub=0.1)
    d.box(F, FD[0] + 0.01, GN1 + 0.08, GH + 0.005, FD[1] - 0.01, GN1 + 0.125, GH + 2.0, DOOR, "lacquer")
    for side in (-1, 1):
        nn = GN1 + 0.08 - 0.02 if side < 0 else GN1 + 0.125
        d.box(F, FD[0] + 0.07, nn, GH + 0.98, FD[0] + 0.21, nn + 0.02, GH + 1.0, STEEL, "metal")
        d.cyl(lambda a, c, h: F(a, nn + (0.0 if side > 0 else 0.02) + side * h, c), FD[0] + 0.5, GH + 1.5, 0.0, 0.012, 0.012, STEEL, "metal", seg=12)
    d.box(F, FD[0] + 0.1, GN1 + 0.06, GH + 1.3, FD[0] + 0.14, GN1 + 0.08, GH + 1.36, STEEL, "metal")
    # its frame
    g.box(F, FD[0] - 0.04, GN1, GH, FD[0], GN1 + 0.15, GH + 2.04, ALU_DARK, "metal")
    g.box(F, FD[1], GN1, GH, FD[1] + 0.04, GN1 + 0.15, GH + 2.04, ALU_DARK, "metal")
    g.box(F, FD[0], GN1, GH + 2.0, FD[1], GN1 + 0.15, GH + 2.04, ALU_DARK, "metal")


def corridor():
    c = part("home_corridor", sub=0.15)
    a0, a1, b0, b1 = CU0, RU1, CN0, CN1
    h0, h1 = CF, CF + CH
    c.quad([F(a0, GN1, h0), F(a1, GN1, h0), F(a1, b1, h0), F(a0, b1, h0)], hexc(0x8b8780), "stone")
    c.quad([F(a0, b0, h1), F(a0, b1, h1), F(a1, b1, h1), F(a1, b0, h1)], hexc(0xe6e3dc), "ceiling")
    paint = hexc(0xdcd6ca)
    # its -n side: the flats' front wall (ours with its door, the next one's with its own)
    wall_run(c, F, a0, b0, KU - 0.1, b0, h0, h1, paint, "wall", ((a0 + a1) / 2, (b0 + b1) / 2), gaps=[(2.6 - a0, 3.45 - a0, h0, h0 + 2.0)])
    wall_run(c, F, KU - 0.1, b0, a1, b0, h0, h1, paint, "wall", ((a0 + a1) / 2, (b0 + b1) / 2), gaps=[(FD[0] - KU + 0.1, FD[1] - KU + 0.1, h0, h0 + 2.04)])
    c.box(F, FD[0] - 0.04, GN1 + 0.15, h0, FD[1] + 0.04, b0, h0 + 2.04, ALU_DARK, "metal", skip="-b")  # our door's reveal
    wall_run(c, F, a1, b1, a0, b1, h0, h1, paint, "wall", ((a0 + a1) / 2, (b0 + b1) / 2), gaps=[(a1 - LIFT6[0] - 0.45, a1 - LIFT6[0] + 0.45, h0, h0 + 2.05)])
    wall_run(c, F, a0, b1, a0, b0, h0, h1, paint, "wall", ((a0 + a1) / 2, (b0 + b1) / 2), gaps=[(0.25, 1.15, h0, h0 + 2.0)])
    wall_run(c, F, a1, b0, a1, b1, h0, h1, paint, "wall", ((a0 + a1) / 2, (b0 + b1) / 2))
    # a dado of grey laminate along both sides, scuffed by nobody
    for bb, sgn in ((b0, 1), (b1, -1)):
        c.box(F, a0, bb if sgn > 0 else bb - 0.01, h0, a1, bb + 0.01 if sgn > 0 else bb, h0 + 0.1, hexc(0x6c6a66), "plastic")
    # the next flat's door, and the stair's
    c.box(F, 2.6, b0 - 0.04, h0, 3.45, b0 + 0.005, h0 + 2.0, DOOR, "lacquer")
    c.box(F, 2.67, b0 + 0.005, h0 + 0.98, 2.81, b0 + 0.025, h0 + 1.0, STEEL, "metal")
    c.box(F, a0 - 0.04, b1 - 1.15, h0, a0 + 0.005, b1 - 0.25, h0 + 2.0, hexc(0x6d6f6c), "lacquer")
    exit_ = part("home_lamp_common", sub=0.05)
    exit_.box(F, a0 + 0.005, b1 - 0.9, h0 + 2.03, a0 + 0.03, b1 - 0.5, h0 + 2.12, hexc(0x2fa35a), "lamp_common")  # the exit's green sign
    # name plates and the doorbells
    for u, txt in ((FD[0] - 0.2, "601"), (2.6 - 0.2, "602")):
        c.box(F, u - 0.06, b0, h0 + 1.45, u + 0.06, b0 + 0.008, h0 + 1.53, hexc(0xb9b4a8), "metal")
        c.box(F, u - 0.025, b0, h0 + 1.2, u + 0.025, b0 + 0.015, h0 + 1.3, hexc(0xe9e7e2), "plastic")
        letters(c, txt, F, u, b0 + 0.0095, h0 + 1.49, 0.045, INK, "paper")
    # the lift's landing: its doors (two leaves, nodes), its frame, the call button and the floor's number over it
    lu = LIFT6[0]
    c.box(F, lu - 0.55, b1 - 0.02, h0, lu - 0.45, b1 + 0.0, h0 + 2.15, STEEL, "steel")
    c.box(F, lu + 0.45, b1 - 0.02, h0, lu + 0.55, b1 + 0.0, h0 + 2.15, STEEL, "steel")
    c.box(F, lu - 0.55, b1 - 0.02, h0 + 2.05, lu + 0.55, b1 + 0.0, h0 + 2.15, STEEL, "steel")
    c.box(F, lu + 0.7, b1 - 0.015, h0 + 0.95, lu + 0.8, b1, h0 + 1.2, STEEL, "steel")
    c.cyl(lambda a, bb, h: F(a, b1 - 0.015 - h, bb), lu + 0.75, h0 + 1.08, 0.0, 0.006, 0.018, hexc(0xe4e7e9), "plastic", seg=14)
    ind = part("home_lamp_common", sub=0.05)
    ind.box(F, lu - 0.12, b1 - 0.012, h0 + 2.2, lu + 0.12, b1, h0 + 2.3, hexc(0xffb54a), "lamp_common")
    lift_doors("home_lift6", F, lu, b1, h0, -1)
    lift_car(F, lu, b1, h0)
    # the corridor's two ceiling lights
    for u in (0.5, 5.2):
        lc = part("home_lamp_common", sub=0.05)
        lc.box(F, u - 0.2, (b0 + b1) / 2 - 0.07, h1 - 0.06, u + 0.2, (b0 + b1) / 2 + 0.07, h1 - 0.001, (1, 1, 1), "lamp_common")


def lift_doors(name, fr, a, b, h0, face):
    """Two stainless leaves meeting in the middle at a, in the wall at b; each a node that slides apart (home.js)."""
    for side in (-1, 1):
        p = part(f"{name}_{'l' if side < 0 else 'r'}", sub=0.2)
        p.box(fr, a + (0 if side > 0 else -0.45), b - 0.012 * face if face < 0 else b, h0, a + (0.45 if side > 0 else 0), b + 0.03 * -face, h0 + 2.05, STEEL, "steel")


def lift_car(fr, a, b, h0):
    p = part("home_liftcar", sub=0.15)
    lc0, lc1, d0, d1 = a - 0.65, a + 0.65, b + 0.04, b + 1.4
    p.quad([fr(lc0, d0, h0), fr(lc1, d0, h0), fr(lc1, d1, h0), fr(lc0, d1, h0)], hexc(0x4b4844), "stone")
    p.quad([fr(lc0, d0, h0 + 2.2), fr(lc0, d1, h0 + 2.2), fr(lc1, d1, h0 + 2.2), fr(lc1, d0, h0 + 2.2)], (1, 1, 1), "lamp_common")
    for q in ([fr(lc1, d0, h0), fr(lc1, d1, h0), fr(lc1, d1, h0 + 2.2), fr(lc1, d0, h0 + 2.2)],
              [fr(lc1, d1, h0), fr(lc0, d1, h0), fr(lc0, d1, h0 + 2.2), fr(lc1, d1, h0 + 2.2)],
              [fr(lc0, d1, h0), fr(lc0, d0, h0), fr(lc0, d0, h0 + 2.2), fr(lc0, d1, h0 + 2.2)]):
        p.quad(q, hexc(0xb9b2a5), "steel")
    p.box(fr, lc0 + 0.05, d1 - 0.05, h0 + 0.85, lc1 - 0.05, d1 - 0.02, h0 + 0.88, STEEL, "metal")  # the handrail
    p.box(fr, a - 0.3, d1 - 0.02, h0 + 1.0, a + 0.3, d1 - 0.015, h0 + 1.9, hexc(0xaeb7bb), "mirror")


def letters(p, text, fr, a, b, h, size, col, mat):
    """Latin letters and numbers in Blender's own font, flat on a wall facing -b of the frame, centred on (a, h)."""
    cu = bpy.data.curves.new("t", "FONT")
    cu.body, cu.size, cu.align_x, cu.align_y = text, size, "CENTER", "CENTER"
    ob = bpy.data.objects.new("t", cu)
    bpy.context.collection.objects.link(ob)
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    V = [v.co[:] for v in me.vertices]
    mi = p.mat(mat)
    for poly in me.polygons:
        k = len(p.V)
        for vi in poly.vertices:
            x, y = V[vi][0], V[vi][1]
            p.V.append(np.array(fr(a + x, b, h + y))); p.C.append(lin(col)); p.UV.append((x, y))
        p.F.append(tuple(range(k, k + len(poly.vertices)))[::-1]); p.M.append(mi)
    bpy.data.objects.remove(ob)


# ---- the entrance hall, on the street -----------------------------------------------------------------------------

def hall():
    h0 = HALL
    hw, m1 = 0.95, HALL_M1
    p = part("home_hall", sub=0.15)
    hc = h0 + 2.6
    p.quad([Hf(-hw, -0.06, h0), Hf(hw, -0.06, h0), Hf(hw, m1, h0), Hf(-hw, m1, h0)], hexc(0x9c968c), "stone")
    # the stone's joints: 600 mm squares, grout a shade darker, laid as the tiles are
    for m in np.arange(0.6, m1, 0.6):
        p.quad([Hf(-hw, m - 0.003, h0 + 0.0008), Hf(hw, m - 0.003, h0 + 0.0008), Hf(hw, m + 0.003, h0 + 0.0008), Hf(-hw, m + 0.003, h0 + 0.0008)], hexc(0x7d776e), "stone", sub=0)
    p.quad([Hf(-0.003, -0.06, h0 + 0.0008), Hf(0.003, -0.06, h0 + 0.0008), Hf(0.003, m1, h0 + 0.0008), Hf(-0.003, m1, h0 + 0.0008)], hexc(0x7d776e), "stone", sub=0)
    p.quad([Hf(-hw, 0, hc), Hf(-hw, m1, hc), Hf(hw, m1, hc), Hf(hw, 0, hc)], hexc(0xece9e2), "ceiling")
    wain = hexc(0x8f877c)
    for s, inward in ((-hw, -1), (hw, 1)):
        a, b = (s, 0), (s, m1)
        if inward < 0:
            wall_run(p, Hf, s, m1, s, 0, h0, h0 + 1.0, wain, "stone", (0.0, m1 / 2))
            wall_run(p, Hf, s, m1, s, 0, h0 + 1.0, hc, hexc(0xe7e3da), "wall", (0.0, m1 / 2))
        else:
            wall_run(p, Hf, s, 0, s, m1, h0, h0 + 1.0, wain, "stone", (0.0, m1 / 2))
            wall_run(p, Hf, s, 0, s, m1, h0 + 1.0, hc, hexc(0xe7e3da), "wall", (0.0, m1 / 2))
    wall_run(p, Hf, -hw, m1, hw, m1, h0, hc, hexc(0xe7e3da), "wall", (0.0, m1 / 2), gaps=[(hw - 0.45, hw + 0.45, h0, h0 + 2.05)])
    wall_run(p, Hf, hw, 0.04, -hw, 0.04, h0, hc, hexc(0xe7e3da), "wall", (0.0, m1 / 2), gaps=[(hw - 0.8, hw + 0.8, h0, h0 + 2.2)])
    # the mailboxes: four rows of three, grey steel, each a slot and a name card
    mb = part("home_mailboxes", sub=0.1)
    ma, mb1 = MAILBOXES  # (along the -s wall, as deep as the hall allows)
    mb.box(Hf, -hw, ma, h0 + 0.85, -hw + 0.34, mb1, h0 + 1.75, hexc(0x77787a), "metal")
    for r in range(4):
        for k in range(3):
            m0 = ma + 0.02 + k * (mb1 - ma - 0.04) / 3
            z = h0 + 0.88 + r * 0.215
            mb.box(Hf, -hw + 0.34, m0 + 0.01, z, -hw + 0.345, m0 + (mb1 - ma - 0.04) / 3 - 0.01, z + 0.2, hexc(0x8a8b8d), "metal")
            mb.box(Hf, -hw + 0.345, m0 + 0.06, z + 0.13, -hw + 0.35, m0 + 0.3, z + 0.16, hexc(0x1e1f20), "metal")
            mb.box(Hf, -hw + 0.345, m0 + 0.06, z + 0.03, -hw + 0.348, m0 + 0.16, z + 0.06, hexc(0xefede6), "paper")
    # the auto-lock's panel on the other side, by the door
    mb.box(Hf, hw - 0.12, 0.5, h0 + 1.0, hw, 0.78, h0 + 1.45, STEEL, "steel")
    mb.box(Hf, hw - 0.125, 0.55, h0 + 1.3, hw - 0.12, 0.73, h0 + 1.42, hexc(0x123044), "screen")
    # a fig in a pot at the far end, where the hall is deep enough to keep it clear of the lift's doors
    if m1 >= 2.6:
      mb.cyl(Hf, hw - 0.3, m1 - 0.4, h0, h0 + 0.4, 0.17, hexc(0x2e2e2e), "ceramic", seg=20, r1=0.19)
    leaf = part("home_hall_plant", sub=0.2)
    for i in range(16 if m1 >= 2.6 else 0):
        a = i * 2.39996
        r = 0.05 + 0.12 * ((i * 3) % 5) / 4
        z = h0 + 0.9 + 0.6 * ((i * 7) % 8) / 7
        leaf.box(Hf, hw - 0.3 + math.cos(a) * r - 0.06, m1 - 0.4 + math.sin(a) * r - 0.04, z, hw - 0.3 + math.cos(a) * r + 0.06, m1 - 0.4 + math.sin(a) * r + 0.04, z + 0.015, hexc(0x3f5c3a), "leaf")
    if m1 >= 2.6:
        leaf.cyl(Hf, hw - 0.3, m1 - 0.4, h0 + 0.4, h0 + 1.3, 0.012, hexc(0x5c4632), "wood", seg=6)
    # the downlights
    for m in (np.arange(1.0, m1, 1.8) if m1 > 1.6 else [m1 / 2]):
        dl = part("home_lamp_common", sub=0.05)
        dl.cyl(Hf, 0, m, hc - 0.004, hc - 0.002, 0.06, (1, 1, 1), "lamp_common", seg=18)
    # the lift: its doors, frame, button and number
    c = part("home_hall", sub=0.15)
    c.box(Hf, -0.55, m1 - 0.02, h0, -0.45, m1, h0 + 2.15, STEEL, "steel")
    c.box(Hf, 0.45, m1 - 0.02, h0, 0.55, m1, h0 + 2.15, STEEL, "steel")
    c.box(Hf, -0.55, m1 - 0.02, h0 + 2.05, 0.55, m1, h0 + 2.15, STEEL, "steel")
    c.box(Hf, 0.65, m1 - 0.015, h0 + 0.95, 0.75, m1, h0 + 1.2, STEEL, "steel")
    ind = part("home_lamp_common", sub=0.05)
    ind.box(Hf, -0.12, m1 - 0.012, h0 + 2.2, 0.12, m1, h0 + 2.3, hexc(0xffb54a), "lamp_common")
    lift_doors("home_lift1", Hf, 0.0, m1, h0, -1)
    lift_car(Hf, 0.0, m1, h0)
    # the way in, on the street: two glass leaves that slide apart (nodes), a steel surround and a shallow canopy, the
    # building's name on the wall beside it; all a few centimetres proud of the city's facade (cut away behind, as above)
    e = part("home_entrance", sub=0.4)
    e.box(Hf, -0.92, -0.1, h0, -0.82, 0.0, h0 + 2.3, ALU_DARK, "ext_steel")
    e.box(Hf, 0.82, -0.1, h0, 0.92, 0.0, h0 + 2.3, ALU_DARK, "ext_steel")
    e.box(Hf, -0.92, -0.1, h0 + 2.2, 0.92, 0.0, h0 + 2.3, ALU_DARK, "ext_steel")
    e.box(Hf, -1.3, -0.95, h0 + 2.6, 1.3, 0.0, h0 + 2.72, hexc(0x3b3a37), "ext_steel")
    e.box(Hf, -1.3, -0.12, h0, 1.3, 0.0, h0 + 0.02, hexc(0x77736c), "ext_stone")  # the threshold's granite
    e.box(Hf, 1.0, -0.03, h0 + 1.5, 1.6, 0.0, h0 + 1.72, hexc(0x2b2b2a), "ext_steel")
    letters(e, "MAISON UDAGAWA", Hf, 1.3, -0.031, h0 + 1.61, 0.05, hexc(0xd8d2c4), "ext_metal")
    for side in (-1, 1):
        lv = part(f"home_hall_door_{'l' if side < 0 else 'r'}", sub=0.5)
        a0, a1 = (-0.82, 0.0) if side < 0 else (0.0, 0.82)
        lv.box(Hf, a0, -0.075, h0 + 0.005, a1, -0.04, h0 + 0.06, ALU_DARK, "ext_steel")
        lv.box(Hf, a0, -0.075, h0 + 2.12, a1, -0.04, h0 + 2.2, ALU_DARK, "ext_steel")
        lv.box(Hf, a0 if side > 0 else a1 - 0.04, -0.075, h0, a0 + 0.04 if side > 0 else a1, -0.04, h0 + 2.2, ALU_DARK, "ext_steel")
        lv.quad([Hf(a0, -0.058, h0 + 0.06), Hf(a1, -0.058, h0 + 0.06), Hf(a1, -0.058, h0 + 2.12), Hf(a0, -0.058, h0 + 2.12)], (0.8, 0.85, 0.86), "ext_glass", sub=0)
    cu = part("home_cutter_hall", sub=0)
    cu.quad([Hf(-0.92, -0.02, h0), Hf(0.92, -0.02, h0), Hf(0.92, -0.02, h0 + 2.3), Hf(-0.92, -0.02, h0 + 2.3)][::-1], (0, 0, 0), "cutter")


# ---- the plan: walking floors, walls, doors and spots, in the map's metres -------------------------------------------

def ring(fr, a0, b0, a1, b1):
    pts = [fr(a0, b0, 0), fr(a1, b0, 0), fr(a1, b1, 0), fr(a0, b1, 0)]
    return [round(v, 3) for p in pts for v in (p[0] + DX, p[1] + DY)]


def wbox(fr, a0, b0, a1, b1, h0, h1):
    return {"ring": ring(fr, a0, b0, a1, b1), "h0": round(h0, 3), "h1": round(h1, 3)}


def world(fr, a, b, h=0.0):
    p = fr(a, b, h)
    return [round(p[0] + DX, 3), round(p[1] + DY, 3), round(h, 3)]


def plan():
    fl = lambda fr, a0, b0, a1, b1, h, ceil, name: {"name": name, "ring": ring(fr, a0, b0, a1, b1), "h": h, "ceil": round(ceil, 3)}
    floors = [
        fl(F, RU0, WN - 0.02, RU1, PN + 0.1, 0.0, RH, "room"),
        fl(F, KU - 0.1, PN, RU1, GN0, 0.0, KH, "kitchen"),
        fl(F, RU0, PN + 0.1, KU, 5.35, 0.15, BH, "bath"),
        fl(F, KU - 0.1, BD[0], KU, BD[1], 0.15, 2.0, "bath"),
        fl(F, KU - 0.1, GN0, RU1, GN1 + 0.08, GH, KH, "genkan"),
        fl(F, CU0, GN1, RU1, CN1, CF, CF + CH, "corridor"),
        fl(F, RU0, BAL + 0.05, RU1, WN - 0.02, BF, 2.62, "balcony"),
        fl(Hf, -0.95, -0.6, 0.95, HALL_M1, HALL, HALL + 2.6, "hall"),
    ]
    T = 0.1
    walls = [
        # the window wall, either side of the opening, and the balcony's ends and rail
        wbox(F, RU0 - 0.2, -0.02, WIN[0], WN, BF, RH), wbox(F, WIN[1], -0.02, RU1 + 0.2, WN, BF, RH),
        wbox(F, RU0 - 0.2, BAL - 0.05, RU1 + 0.2, BAL + 0.1, BF, BF + 1.1),
        wbox(F, RU0 - 0.2, BAL, RU0, 0.0, BF, 2.6), wbox(F, RU1, BAL, RU1 + 0.2, 0.0, BF, 2.6),
        wbox(F, RU1 - 0.85, BAL + 0.15, RU1, BAL + 0.5, BF, BF + 0.65),
        # the flat's sides
        wbox(F, RU1, WN, RU1 + 0.2, CN1 + 0.15, -0.3, RH), wbox(F, RU0 - 0.2, WN, RU0, GN1 + 0.15, -0.3, RH),
        # the partition, its door's gap
        wbox(F, RU0, PN, RD[0], PN + T, 0, RH), wbox(F, RD[1], PN, RU1, PN + T, 0, RH),
        # the unit bath's and the alcove's wall on the corridor, the bath's door's gap
        wbox(F, KU - T, PN, KU, BD[0], 0, RH), wbox(F, KU - T, BD[1], KU, GN1, -0.3, RH),
        wbox(F, RU0, 5.35, KU, 5.45, 0, RH),
        # the front wall, the door's gap
        wbox(F, RU0 - 0.2, GN1, FD[0], CN0, -0.3, RH), wbox(F, FD[1], GN1, RU1 + 0.2, CN0, -0.3, RH),
        # the building's corridor: its far side (the lift's wall), its ends
        wbox(F, CU0 - 0.2, CN0 - 0.02, RU0 - 0.2, CN0, -0.3, RH),
        wbox(F, CU0 - 0.2, CN1, RU1 + 0.2, CN1 + 0.2, -0.3, RH), wbox(F, CU0 - 0.2, CN0, CU0, CN1, -0.3, RH),
        # what stands in the flat
        wbox(F, 5.95, 2.62, 7.4, 3.38, 0, 0.8), wbox(F, 6.2, 1.6, 7.15, 2.1, 0, 0.8), wbox(F, RU1 - 0.6, PN + 0.2, RU1, PN + 2.3, 0, 1.5),
        wbox(F, RU1 - 0.55, 0.35, RU1, 1.35, 0, 0.8), wbox(F, RU1 - 0.98, 0.65, RU1 - 0.56, 1.05, 0, 0.8), wbox(F, RU1 - 0.32, 1.45, RU1, 2.2, 0, 0.8), wbox(F, RU0, 2.35, RU0 + 0.62, PN, 0, RH), wbox(F, 7.62, 2.38, 7.82, 2.58, 0, 1.5),
        wbox(F, KU, GN0 + 0.05, KU + 0.36, GN1 - 0.05, GH, GH + 0.95),
        wbox(F, RU0, PN + 0.1, RU0 + 0.72, PN + 1.25, 0.15, 0.8),  # the tub
        # the hall: its sides, its end, the facade either side of the doors, the mailboxes
        wbox(Hf, -1.15, -0.4, -0.95, HALL_M1, HALL - 0.3, HALL + 2.6), wbox(Hf, 0.95, -0.4, 1.15, HALL_M1, HALL - 0.3, HALL + 2.6),
        wbox(Hf, -1.15, HALL_M1, 1.15, HALL_M1 + 0.2, HALL - 0.3, HALL + 2.6),
        wbox(Hf, -1.4, -0.1, -0.82, 0.1, HALL - 0.3, HALL + 2.6), wbox(Hf, 0.82, -0.1, 1.4, 0.1, HALL - 0.3, HALL + 2.6),
        wbox(Hf, -0.95, MAILBOXES[0], -0.6, MAILBOXES[1], HALL, HALL + 1.8),
    ]
    rel = lambda p: [round(p[0] - DX, 3), round(p[1] - DY, 3)]
    fw = world(F, (FD[0] + FD[1]) / 2, GN1 + 0.1, GH)
    doors = [
        {"id": "front", "at": fw, "reach": 1.6, "time": 0.9, "leaves": [{"meshes": ["home_door_front"], "hinge": rel(world(F, FD[1] - 0.01, GN1 + 0.1)), "deg": -95}]},
        {"id": "bath", "at": world(F, KU - 0.05, (BD[0] + BD[1]) / 2, 0.15), "reach": 1.1, "time": 0.7, "leaves": [{"meshes": ["home_door_bath"], "hinge": rel(world(F, KU - 0.08, BD[0] + 0.02)), "deg": -90}]},
        {"id": "window", "at": world(F, (WIN[0] + WIN[1]) / 2, 0.0, 0.0), "reach": 1.3, "time": 1.1, "leaves": [{"meshes": ["home_sash"], "slide": [round(v, 3) for v in (-U * ((WIN[1] - WIN[0]) / 2 - 0.06))]}]},
        {"id": "hall", "at": world(Hf, 0, -0.05, HALL), "reach": 3.0, "time": 0.8, "leaves": [
            {"meshes": ["home_hall_door_l"], "slide": [round(v, 3) for v in (-SV * 0.8)]}, {"meshes": ["home_hall_door_r"], "slide": [round(v, 3) for v in (SV * 0.8)]}]},
    ]
    face = lambda v: [round(float(v[0]), 4), round(float(v[1]), 4)]
    spots = {
        # E within reach of `at` (on its floor), facing `face` (x east, y north) while it is done
        "lift_up": {"at": world(Hf, 0.0, HALL_M1 - 0.6, HALL), "face": face(MV), "reach": 1.2},
        "lift_down": {"at": world(F, LIFT6[0], CN1 - 0.6, CF), "face": face(N), "reach": 1.2},
        "arrive6": {"at": world(F, LIFT6[0] + 2.2, (CN0 + CN1) / 2, CF), "face": face(U)},  # (out of the lift and turned along the corridor to the door: the lens behind you, down the corridor's length)
        "arrive1": {"at": world(Hf, 0.0, HALL_M1 - 0.6, HALL), "face": face(-MV)},
        "switch": {"at": world(F, RU1 - 0.45, PN - 0.35, 0), "face": face(N), "reach": 0.9},
        "lamp": {"at": world(F, 7.55, 2.2, 0), "face": face(U), "reach": 0.7},
        "curtains": {"at": world(F, (WIN[0] + WIN[1]) / 2, 0.75, 0), "face": face(-N), "reach": 0.9},
        "kettle": {"at": world(F, RU1 - 0.95, PN + 1.0, 0), "face": face(U), "reach": 0.8, "item": world(F, RU1 - 0.3, PN + 1.08, 0.85)},
        "hob": {"at": world(F, RU1 - 0.95, PN + 0.45, 0), "face": face(U), "reach": 0.55},
        "sink": {"at": world(F, RU1 - 0.95, PN + 1.4, 0), "face": face(U), "reach": 0.5},
        "shower": {"at": world(F, KU + 0.4, (BD[0] + BD[1]) / 2, 0), "face": face(-U), "reach": 0.7},
        "futon": {"at": world(F, RU0 + 0.95, 2.0, 0), "face": face(-U), "reach": 0.8},
        "futon_fold": {"at": world(F, RU0 + 1.4, 0.9, 0), "face": face(-U), "reach": 0.6},
        "table": {"mug": world(F, 6.52, 1.78, 0.38), "bowl": world(F, 6.85, 1.88, 0.38), "counter": world(F, RU1 - 0.3, PN + 1.08, 0.85)},
        "steam_pot": world(F, (RU1 - 0.3), PN + 0.38, 0.98), "steam_bath": world(F, RU0 + 0.9, 4.5, 1.2),
        "mirror": {"at": world(F, RU0 + 1.25, 2.35 + (PN - 2.35) / 2, 0), "face": face(-U), "reach": 0.7},
        "sleep_lie": {"at": world(F, RU0 + 0.65, 1.35, 0.09), "face": face(N)},
    }
    sofa = {"name": "sofa", "at": world(F, 6.68, 2.92)[:2], "face": face(-N), "look": [float(v) for v in S["C"]["looks_at"]] + [S["base"] + 1.0],
            "seat": 0.42, "rake": 0.15, "cam": {"back": 0.5, "side": 0.12, "up": 1.55, "tall_back": 0.0, "tall_up": 0.1}}  # (straight behind the seat and over the head: the window ahead, you at the foot of the frame, nothing for perch.js to swing the aim round for)
    return dict(floors=floors, walls=walls, doors=doors, spots=spots, sofa=sofa)


# ---- the light: baked by Cycles into the vertices, one channel a source -----------------------------------------------

def bake(obs, samples):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 3
    sc.cycles.transparent_max_bounces = 4
    sc.world = bpy.data.worlds.new("w")
    sc.world.use_nodes = True
    sc.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.0
    # the sky: a plane of light outside the window, over the balcony's rail, as far off as the street's far side
    sky = bpy.data.meshes.new("sky")
    a0, a1 = RU0 - 3, RU1 + 3
    P = [F(a0, -3.5, -2.0), F(a1, -3.5, -2.0), F(a1, -3.5, 4.5), F(a0, -3.5, 4.5)]
    sky.from_pydata(P, [], [(0, 3, 2, 1)])
    skyo = bpy.data.objects.new("sky", sky)
    bpy.context.collection.objects.link(skyo)
    sm = bpy.data.materials.new("skyem"); sm.use_nodes = True
    em = sm.node_tree.nodes.new("ShaderNodeEmission"); em.inputs["Strength"].default_value = 1.0
    sm.node_tree.links.new(em.outputs[0], sm.node_tree.nodes["Material Output"].inputs["Surface"])
    sky.materials.append(sm)
    # the street seen through the hall's door: a plane of light outside it
    st = bpy.data.meshes.new("street")
    P = [Hf(-2.5, -2.5, HALL - 0.5), Hf(2.5, -2.5, HALL - 0.5), Hf(2.5, -2.5, HALL + 4), Hf(-2.5, -2.5, HALL + 4)]
    st.from_pydata(P, [], [(0, 3, 2, 1)])
    sto = bpy.data.objects.new("street", st)
    bpy.context.collection.objects.link(sto)
    st.materials.append(sm)
    emit_mats = {c: bpy.data.materials.get(f"lamp_{c}") for c in CHANNELS[1:]}
    # (each source's strength: the room's ceiling light about 3,000 lm, the lamp 800, a downlight 500, the bath's 600,
    # the common lights 900 each; read as radiance over each emitter's area, then all made one scale by the page)
    strength = {"ceiling": 9.0, "lamp": 14.0, "kitchen": 30.0, "bath": 7.0, "common": 9.0}
    targets = [o for o in obs if not any(m.name in ("cutter",) for m in o.data.materials)]
    for o in targets:
        for c in CHANNELS:
            o.data.color_attributes.new(f"b_{c}", "FLOAT_COLOR", "POINT")
    for c in CHANNELS:
        em.inputs["Strength"].default_value = 1.0 if c == "sky" else 0.0
        for k, m in emit_mats.items():
            if m:
                m.node_tree.nodes["Emission"].inputs["Strength"].default_value = strength[k] if k == c else 0.0
        bpy.ops.object.select_all(action="DESELECT")
        for o in targets:
            o.select_set(True)
            o.data.color_attributes.active_color = o.data.color_attributes[f"b_{c}"]
        bpy.context.view_layer.objects.active = targets[0]
        print(f"  bake {c} ...", flush=True)
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS", margin=0)
    bpy.data.objects.remove(skyo)
    bpy.data.objects.remove(sto)
    for o in targets:
        me = o.data
        n = len(me.vertices)
        vals = []
        for c in CHANNELS:
            a = np.zeros(n * 4)
            me.color_attributes[f"b_{c}"].data.foreach_get("color", a)
            a = a.reshape(n, 4)[:, :3]
            vals.append(a @ np.array([0.2126, 0.7152, 0.0722]))
        vals = smooth(me, np.array(vals).T)
        for name, cols in (("_LIGHTA", vals[:, 0:4]), ("_LIGHTB", np.c_[vals[:, 4:6], np.zeros((n, 2))])):
            at = me.color_attributes.new(name, "FLOAT_COLOR", "POINT")
            at.data.foreach_set("color", np.clip(cols, 0, 64).astype(np.float32).ravel())
        for c in CHANNELS:
            me.color_attributes.remove(me.color_attributes[f"b_{c}"])
        me.color_attributes.active_color = me.color_attributes["Col"]


def smooth(me, vals, rounds=2):
    """Two rounds of averaging each vertex with its neighbours across its own faces: the bake's grain, which a few
    hundred samples leave, gone; the light's real gradients (a metre or more) kept."""
    n = len(me.vertices)
    E = np.array([e.vertices[:] for e in me.edges], int).reshape(-1, 2)
    if not len(E):
        return vals
    for _ in range(rounds):
        acc = vals.copy() * 2
        cnt = np.full(n, 2.0)
        np.add.at(acc, E[:, 0], vals[E[:, 1]]); np.add.at(acc, E[:, 1], vals[E[:, 0]])
        np.add.at(cnt, E[:, 0], 1); np.add.at(cnt, E[:, 1], 1)
        vals = acc / cnt[:, None]
    return vals


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    samples = int(argv[argv.index("--samples") + 1]) if "--samples" in argv else 256
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    flat()
    hall()
    obs = [o for o in (p.obj() for p in PARTS.values()) if o]
    for o in obs:
        print(f"  {o.name}: {len(o.data.vertices)} vertices")
    print(f"  {sum(len(o.data.vertices) for o in obs)} vertices in all")
    if "--plan" in argv:  # the plan alone (home.json), the model as it is
        obs = []
    elif "--no-bake" not in argv:
        bake(obs, samples)
    if "--plan" in argv:
        write_plan()
        return
    root = bpy.data.objects.new("home", None)
    bpy.context.collection.objects.link(root)
    for o in obs:
        o.parent = root
    path = os.path.join(OUT, "home.glb")
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_normals=True,
                              export_attributes=True, export_materials="EXPORT", export_cameras=False, export_lights=False,
                              export_animations=False, export_texcoords=True, export_yup=True)
    compress(path)
    write_plan()
    print(f"  {os.path.relpath(path, ROOT)}: {os.path.getsize(path) / 1e3:.0f} kB")


def fits(P):
    """Every indoor floor of the plan inside the building's footprint (the balcony and the hall's step out to the street
    are outside it by design): a building that cannot hold the plan fails the build, not the page."""
    from shapely.geometry import Polygon
    foot = Polygon(S["ring"]).buffer(0.25)
    bad = []
    for f in P["floors"]:
        if f["name"] in ("balcony", "hall"):
            continue
        r = f["ring"]
        q = Polygon([(r[i], r[i + 1]) for i in range(0, len(r), 2)])
        out = q.difference(foot).area
        if out > 0.05:
            bad.append(f"{f['name']} {out:.2f} m2 outside")
    w = [p for p in P["walls"]]
    if bad:
        sys.exit("build_home: the plan does not fit " + S["C"]["building"] + ": " + "; ".join(bad))


def write_plan():
    P = plan()
    fits(P)
    meta = {
        "_": "The flat and the way to it (blender/build_home.py; docs/HOME.md). Rings are the map's x, y in metres; every h is "
             "over the sixth floor's finished floor, which the page sets from the street's height at the door: "
             "z6 = street + street_to_6f.",
        "building": S["C"]["building"], "origin": [round(DX, 3), round(DY, 3)], "street_to_6f": round(-HALL, 3),
        "z6_data": round(S["z6"], 3), "door_out": world(Hf, 0.0, -1.0, HALL)[:2],
        "entrance": {"a": world(Hf, -1.0, 0.0, HALL)[:2], "b": world(Hf, 1.0, 0.0, HALL)[:2],
                     "_": "the street door's opening, with its surround: a street's shopfront leaves it open (cities/shibuya/streets.py)"}, "load_m": S["C"].get("load_m", 90),
        "channels": CHANNELS, "number": S["C"].get("number", "601"), **P,
    }
    json.dump(meta, open(os.path.join(OUT, "home.json"), "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
