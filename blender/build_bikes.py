"""Build the walk's bicycles: web/assets/bikes/bikes.glb (web/game/bike.js; docs/BIKE.md).

Tokyo's own way between walking and driving is the city bicycle, the mamachari: a step-through frame, a swept-back
bar, a wire basket over the front wheel, a rear carrier, full mudguards, a chain guard, a dynamo lamp, a bell, a
two-legged stand under the carrier and the ring lock (the rear wheel's own lock, a horseshoe on the seat stays). The
share cycle is the same bicycle with a motor's battery behind the seat tube and the dock's terminal on the carrier,
in the scheme's own livery (an original one: deep teal and a pale grey, no operator's colours). The dock's rack is
the rail a share cycle's front wheel stands in, a post a bicycle, and the port's sign.

Sizes are a 26-inch city bicycle's as sold in Japan (JIS D 9111): 26 x 1-3/8 tyres (660 mm across), a wheelbase of
1.08 m, a saddle 0.80 to 0.90 m over the ground, a crank of 165 mm, a 33-tooth ring and a 14-tooth sprocket (a
development of 4.6 m a turn of the pedals), a head angle of 66 degrees.

Every moving part is a node of its own with its origin at its pivot, so the page turns it (bike.js):

  <kind>                 the bicycle; origin on the ground under the bottom bracket, facing +z (Blender -Y)
  <kind>_steer           the fork, the bars, the basket, the lamp and the front mudguard; origin on the steering axis
                         at the head tube's foot, turned by the page about the axis in its extras (`axis`)
  <kind>_wheel_f/_r      a wheel, origin at its axle, turned about x
  <kind>_crank           the cranks and the ring, origin at the bottom bracket, turned about x
  <kind>_pedal_l/_r      a pedal, origin at its spindle, held level by the page as the crank turns
  <kind>_stand           the stand, origin at the rear axle: down (0) or up under the carrier (`up`, radians about x)
  <kind>_grip_l/_r, <kind>_saddle_top, <kind>_pedal_l/_r   empties where the rider's hands, seat and feet go

Materials (by name, the page takes a livery from them): bike_paint_<kind>, bike_paint2_<kind>, bike_steel (chrome and stainless),
bike_alloy, bike_black (tyres, grips, stand feet), bike_rubber_tread, bike_saddle, bike_chain, bike_basket,
bike_lamp (the lamp's lens: its emissive the page lights at night), bike_reflector (red), bike_reflector_amber,
bike_terminal (the share terminal's screen: lit at night too).

    python blender/build_bikes.py                    # (pip install bpy==5.2.3)
    python blender/build_bikes.py -- --preview DIR   # and a still of each
"""
import math
import os
import sys

import bpy
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
from meshopt import compress  # noqa: E402

OUT = os.path.join(ROOT, "web", "assets", "bikes")

# ---- the geometry, in metres. Blender axes: +z up, the bicycle faces -y, +x is its left ---------------------------
R_WHEEL = 0.330          # 26 x 1-3/8: 660 mm over the tyre
R_RIM = 0.296            # the rim's bead seat (ERTRO 590), the tyre 34 mm deep over it
TYRE_R = 0.0175          # the tyre's section radius
AXLE_R, AXLE_F = 0.585, -0.495   # y of the rear and front axles: a wheelbase of 1.08 m
BB = (0.0, 0.0, 0.285)   # the bottom bracket over the origin
HEAD_ANGLE = math.radians(66)
AXIS = np.array([0.0, math.cos(HEAD_ANGLE), math.sin(HEAD_ANGLE)])  # up the steering axis, towards the back
H0 = np.array([0.0, -0.365, 0.640])  # the head tube's foot, on the steering axis
CRANK = 0.165
RING_R, COG_R = 0.0675, 0.0300  # 33 and 14 teeth at a 12.7 mm pitch (pitch radius)
CHAIN_X = -0.048         # the chain line: on the right (-x)
SEAT_TOP = np.array([0.0, 0.215, 0.735])  # the seat tube's top (the clamp)
SADDLE = np.array([0.0, 0.265, 0.875])    # the saddle's top, where the rider sits


def lin(c):
    c = np.asarray(c, float)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def hexc(h):
    return lin([(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255])


MATS = {}
FAR = False  # (building the far model of a parked bicycle: fewer sides, no spokes, treads or chain links)


def cnt(n):
    return n if not FAR else max(3, n // 3)


def mat(name, col, rough, metal=0.0, emit=None, clear=0.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*hexc(col), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if clear and "Coat Weight" in b.inputs:
        b.inputs["Coat Weight"].default_value = clear
    if emit is not None:
        b.inputs["Emission Color"].default_value = (*hexc(emit), 1)
        b.inputs["Emission Strength"].default_value = 0.0  # (the page lights it at night)
    MATS[name] = m
    return m


def materials(livery, tag):
    p1, p2 = livery
    return {
        "paint": mat(f"bike_paint_{tag}", p1, 0.3, 0.25),  # (no clear coat: a physical material is a program of its own, long to link on a phone)
        "paint2": mat(f"bike_paint2_{tag}", p2, 0.38, 0.1),
        "steel": mat("bike_steel", 0xd6d9dc, 0.16, 1.0),
        "alloy": mat("bike_alloy", 0xb9bdc2, 0.34, 1.0),
        "black": mat("bike_black", 0x1b1c1e, 0.62),
        "tread": mat("bike_rubber_tread", 0x232426, 0.82),
        "saddle": mat("bike_saddle", 0x2a2523, 0.48),
        "chain": mat("bike_chain", 0x55595d, 0.42, 0.9),
        "basket": mat("bike_basket", 0xc4c8cc, 0.28, 0.9),
        "lamp": mat("bike_lamp", 0xe9e4d6, 0.08, 0.0, emit=0xfff1d0),
        "refl": mat("bike_reflector", 0xa3161a, 0.2),
        "amber": mat("bike_reflector_amber", 0xd97b10, 0.2),
        "term": mat("bike_terminal", 0x0d1416, 0.18, 0.0, emit=0x7fd8e0),
    }


# ---- mesh helpers --------------------------------------------------------------------------------------------------

def mesh(name, verts, faces, m, smooth=True, parent=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(int(i) for i in f) for f in faces])
    me.validate()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if parent is not None:
        ob.parent = parent
    return ob


class Parts:
    """Pieces gathered by material, joined into one mesh per material under a node at the end."""

    def __init__(self):
        self.by = {}

    def add(self, m, v, f):
        L = self.by.setdefault(m.name, [m, [], []])
        base = sum(len(x) for x in L[1])
        L[1].append(np.asarray(v, float))
        L[2].extend([tuple(i + base for i in q) for q in f])

    def build(self, name, node, origin=(0, 0, 0)):
        o = np.asarray(origin, float)
        for k, (m, vs, fs) in self.by.items():
            if not vs:
                continue
            mesh(f"{name}_{k[5:]}", np.concatenate(vs) - o, fs, m, parent=node)


def frame_of(d):
    d = np.asarray(d, float)
    d = d / np.linalg.norm(d)
    a = np.cross(d, [0, 0, 1] if abs(d[2]) < 0.9 else [1, 0, 0])
    a /= np.linalg.norm(a)
    return d, a, np.cross(d, a)


def tube(P, pts, r, m, sides=10, cap=True, rs=None, oval=1.0):
    """A tube along a polyline (n,3), radius r (or one per point, rs); oval stretches it across (z of its frame)."""
    if FAR:
        if r < 0.003 and rs is None and m.name != "bike_basket":
            return
        sides = max(3, sides // 2)
    pts = np.asarray(pts, float)
    n = len(pts)
    rs = np.full(n, r) if rs is None else np.asarray(rs, float)
    v = []
    prev = None
    for i in range(n):
        d = pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]
        d /= np.linalg.norm(d)
        if prev is None:
            _, a, b = frame_of(d)
        else:  # (parallel transport: the tube does not twist round its bends)
            a = prev - d * np.dot(prev, d)
            a /= np.linalg.norm(a)
            b = np.cross(d, a)
        prev = a
        for k in range(sides):
            t = 2 * math.pi * k / sides
            v.append(pts[i] + rs[i] * (a * math.cos(t) + b * math.sin(t) * oval))
    f = [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k)
         for i in range(n - 1) for k in range(sides)]
    if cap:
        c0, c1 = len(v), len(v) + 1
        v += [pts[0], pts[-1]]
        f += [(c0, (k + 1) % sides, k) for k in range(sides)]
        f += [(c1, (n - 1) * sides + k, (n - 1) * sides + (k + 1) % sides) for k in range(sides)]
    P.add(m, v, f)


def bez(p0, p1, p2, p3, n=12):
    p0, p1, p2, p3 = (np.asarray(p, float) for p in (p0, p1, p2, p3))
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3


def torus(P, c, axis_x, R, r, m, nu=48, nv=8, a0=0.0, a1=2 * math.pi, flat=1.0):
    """A ring about an axis along x through c (a wheel's plane is yz), from angle a0 to a1; flat squashes it across."""
    if FAR:
        nu, nv = max(8, nu // 3), max(4, nv // 2)
    c = np.asarray(c, float)
    full = abs(a1 - a0 - 2 * math.pi) < 1e-6
    nu_ = nu if full else nu + 1
    v = []
    for i in range(nu_):
        u = a0 + (a1 - a0) * i / nu
        ru = np.array([0, math.cos(u), math.sin(u)])
        for k in range(nv):
            t = 2 * math.pi * k / nv
            v.append(c + ru * (R + r * math.cos(t)) + np.array([r * math.sin(t) * flat, 0, 0]))
    f = []
    for i in range(nu if full else nu):
        i2 = (i + 1) % nu_ if full else i + 1
        if not full and i2 >= nu_:
            break
        for k in range(nv):
            f.append((i * nv + k, i2 * nv + k, i2 * nv + (k + 1) % nv, i * nv + (k + 1) % nv))
    P.add(m, v, f)


def box(P, c, size, m, rot=None):
    c = np.asarray(c, float)
    sx, sy, sz = (s / 2 for s in size)
    v = np.array([[x, y, z] for x in (-sx, sx) for y in (-sy, sy) for z in (-sz, sz)])
    if rot is not None:
        v = v @ np.asarray(rot).T
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    P.add(m, v + c, f)


def disc(P, c, r, w, m, sides=24, axis="x", r_in=0.0):
    """A cylinder (or a ring, r_in) about an axis through c, w long."""
    if FAR:
        sides = max(6, sides // 2)
    c = np.asarray(c, float)
    v = []
    for s in (-w / 2, w / 2):
        for rr in ((r, r_in) if r_in else (r,)):
            for k in range(sides):
                t = 2 * math.pi * k / sides
                p = {"x": (s, rr * math.cos(t), rr * math.sin(t)), "y": (rr * math.cos(t), s, rr * math.sin(t)),
                     "z": (rr * math.cos(t), rr * math.sin(t), s)}[axis]
                v.append(c + np.array(p))
    f = []
    if r_in:
        o0, i0, o1, i1 = 0, sides, 2 * sides, 3 * sides
        for k in range(sides):
            k2 = (k + 1) % sides
            f += [(o0 + k, o0 + k2, o1 + k2, o1 + k), (i0 + k2, i0 + k, i1 + k, i1 + k2),
                  (o0 + k2, o0 + k, i0 + k, i0 + k2), (o1 + k, o1 + k2, i1 + k2, i1 + k)]
    else:
        f += [(k, (k + 1) % sides, sides + (k + 1) % sides, sides + k) for k in range(sides)]
        f += [tuple(range(sides - 1, -1, -1)), tuple(range(sides, 2 * sides))]
    P.add(m, v, f)


def node(name, at, parent=None, extras=None):
    ob = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(ob)
    ob.empty_display_size = 0.05
    if parent is not None:
        ob.parent = parent
        ob.location = tuple(np.asarray(at, float) - world_of(parent))
    else:
        ob.location = tuple(map(float, at))
    for k, v in (extras or {}).items():
        ob[k] = v
    return ob


def world_of(ob):
    p = np.zeros(3)
    while ob is not None:
        p += np.asarray(ob.location, float)
        ob = ob.parent
    return p


# ---- the parts ------------------------------------------------------------------------------------------------------

def wheel(name, M, parent, y, front, hub_dynamo=False, band_brake=False):
    c = np.array([0, y, R_WHEEL])
    w = node(name, c, parent)
    P = Parts()
    o = np.zeros(3)
    # the tyre: a round section over the rim, its tread a band of shallow blocks round the crown (a city tyre's)
    torus(P, o, True, R_RIM + TYRE_R * 0.9, TYRE_R, M["black"], nu=72, nv=12)
    n_blk = 0 if FAR else 120
    for i in range(n_blk):
        u = 2 * math.pi * (i + 0.5 * (i % 2)) / n_blk
        rr = R_RIM + TYRE_R * 1.86
        p = np.array([0.006 * (1 if i % 2 else -1), rr * math.cos(u), rr * math.sin(u)])
        rot = np.array([[1, 0, 0], [0, math.cos(u), -math.sin(u)], [0, math.sin(u), math.cos(u)]])
        box(P, p, (0.009, 0.0011, 0.006), M["tread"], rot)
    # the rim: a box section, stainless, with its braking track
    torus(P, o, True, R_RIM - 0.006, 0.0085, M["steel"], nu=72, nv=6, flat=1.35)
    # the hub, its flanges, and 36 spokes laced three-cross from the flanges to the rim
    hub_r = 0.034 if hub_dynamo else (0.030 if band_brake else 0.019)
    disc(P, o, hub_r, 0.07 if hub_dynamo else 0.06, M["alloy"] if not band_brake else M["black"], sides=20)
    disc(P, o, 0.006, 0.13, M["steel"], sides=8)  # the axle and its nuts
    for s in (-1, 1):
        disc(P, o + [s * 0.058, 0, 0], 0.011, 0.012, M["steel"], sides=6)
        disc(P, o + [s * 0.033, 0, 0], 0.032, 0.003, M["steel"], sides=24)
    n = 0 if FAR else 36
    for i in range(n):
        side = 1 if i % 2 else -1
        a_hub = 2 * math.pi * i / n
        a_rim = a_hub + side * 3 * 2 * math.pi / n * (1 if (i // 2) % 2 else -1) * 0.5
        p0 = np.array([side * 0.033, 0.031 * math.cos(a_hub), 0.031 * math.sin(a_hub)])
        p1 = np.array([side * 0.004, (R_RIM - 0.012) * math.cos(a_rim), (R_RIM - 0.012) * math.sin(a_rim)])
        tube(P, [p0, p1], 0.0011, M["steel"], sides=4, cap=False)
    # the valve
    tube(P, [[0.0, 0.0, R_RIM - 0.012], [0.0, 0.0, R_RIM - 0.04]], 0.003, M["steel"], sides=6)
    if band_brake:  # the rear band brake's drum cover, on the right
        disc(P, o + [-0.045, 0, 0], 0.052, 0.012, M["black"], sides=28)
    if hub_dynamo:  # its lead to the lamp
        tube(P, [[0.04, 0, 0.02], [0.05, -0.02, 0.10]], 0.0018, M["black"], sides=5, cap=False)
    P.build(name, w, origin=(0, 0, 0))
    return w


def crankset(name, M, parent):
    c = np.array(BB)
    cr = node(name + "_crank", c, parent)
    P = Parts()
    # the ring: 33 teeth, five arms to the spider
    x = CHAIN_X
    disc(P, [x, 0, 0], RING_R + 0.004, 0.003, M["steel"], sides=66, r_in=RING_R - 0.010)
    for i in range(0 if FAR else 33):
        u = 2 * math.pi * i / 33
        box(P, [x, (RING_R + 0.008) * math.cos(u), (RING_R + 0.008) * math.sin(u)], (0.0028, 0.006, 0.007), M["steel"],
            np.array([[1, 0, 0], [0, math.cos(u), -math.sin(u)], [0, math.sin(u), math.cos(u)]]))
    for i in range(5):
        u = 2 * math.pi * i / 5 + 0.3
        tube(P, [[x, 0, 0], [x, (RING_R - 0.012) * math.cos(u), (RING_R - 0.012) * math.sin(u)]], 0.0055, M["steel"], sides=6)
    # the arms: forged, tapering, 165 mm, at half a turn from each other; the right arm faces +z at 0
    for s, a in ((-1, 0.0), (1, math.pi)):
        e = np.array([s * 0.085, CRANK * math.sin(a) * 0 + 0, CRANK * math.cos(a)])
        tube(P, [[s * 0.06, 0, 0], e], 0.0, M["steel"], sides=8, rs=[0.013, 0.0085], oval=0.45)
        disc(P, e, 0.010, 0.016, M["steel"], sides=10)
    disc(P, [0, 0, 0], 0.012, 0.13, M["alloy"], sides=12)  # the axle through the shell
    P.build(name + "_crank", cr)
    pedals = []
    for s, a, side in ((-1, 0.0, "r"), (1, math.pi, "l")):
        at = c + np.array([s * 0.095, 0, CRANK * math.cos(a)])
        p = node(f"{name}_pedal_{side}", at, cr)
        Q = Parts()
        # a city pedal: a resin block on its spindle, with the amber reflectors front and back
        box(Q, [s * 0.048, 0, 0], (0.085, 0.060, 0.020), M["black"])
        for yy in (-0.031, 0.031):
            box(Q, [s * 0.048, yy, 0], (0.060, 0.004, 0.014), M["amber"])
        for xx in (0.012, 0.084):
            box(Q, [s * xx, 0, 0.0095], (0.006, 0.058, 0.003), M["tread"])
        disc(Q, [s * 0.04, 0, 0], 0.006, 0.09, M["steel"], sides=8)
        Q.build(f"{name}_pedal_{side}", p)
        pedals.append(p)
    return cr, pedals


def chain(P, M):
    """The chain round the ring and the sprocket: rollers and plates, about a link every 12.7 mm."""
    x = CHAIN_X
    c1 = np.array([0, BB[1], BB[2]])
    c2 = np.array([0, AXLE_R, R_WHEEL])
    d = c2 - c1
    L = np.linalg.norm(d)
    u = d / L
    nrm = np.array([0, -u[2], u[1]])  # the normal in the yz plane, upwards on the top run
    a1, a2 = RING_R, COG_R
    ang = math.asin((a1 - a2) / L)
    nt = nrm * math.cos(ang) + u * math.sin(ang)
    top0, top1 = c1 + nt * a1, c2 + nt * a2
    nb = -nrm * math.cos(ang) + u * math.sin(ang)
    bot0, bot1 = c1 + nb * a1, c2 + nb * a2
    path = []

    def seg(a, b):
        n = max(2, int(np.linalg.norm(b - a) / 0.0127))
        for i in range(n):
            path.append(a + (b - a) * i / n)

    def arc(c, r, p0, p1, long):
        v0, v1 = p0 - c, p1 - c
        t0, t1 = math.atan2(v0[2], v0[1]), math.atan2(v1[2], v1[1])
        dt = (t1 - t0) % (2 * math.pi)
        if long != (dt > math.pi):
            dt -= 2 * math.pi
        n = max(2, int(abs(dt) * r / 0.0127))
        for i in range(n):
            t = t0 + dt * i / n
            path.append(c + np.array([0, r * math.cos(t), r * math.sin(t)]))

    seg(top0, top1)
    arc(c2, a2, top1, bot1, False)
    seg(bot1, bot0)
    arc(c1, a1, bot0, top0, True)
    if FAR:
        tube(P, [p + [x, 0, 0] for p in path[::3]] + [path[0] + [x, 0, 0]], 0.004, M["chain"], sides=4, cap=False)
        return
    for i, p in enumerate(path):
        q = path[(i + 1) % len(path)]
        dd = q - p
        rot_u = math.atan2(dd[2], dd[1])
        rot = np.array([[1, 0, 0], [0, math.cos(rot_u), -math.sin(rot_u)], [0, math.sin(rot_u), math.cos(rot_u)]])
        mid = (p + q) / 2
        for s in (-0.0035, 0.0035):  # the side plates
            box(P, mid + [x + s, 0, 0], (0.0012, 0.0127, 0.0062), M["chain"], rot)
        disc(P, p + [x, 0, 0], 0.0026, 0.0075, M["steel"], sides=6)  # the roller


def bicycle(kind, livery, share=False):
    M = materials(livery, kind.replace("_far", ""))
    root = node(kind, (0, 0, 0))
    P = Parts()
    bb = np.array(BB)
    rear = np.array([0, AXLE_R, R_WHEEL])
    H1 = H0 + AXIS * 0.17
    # the main tube: from the head tube, low and curving down to the bottom bracket (the step-through, one big oval tube)
    tube(P, bez(H0 + AXIS * 0.09, H0 + [0, 0.10, -0.10], bb + [0, -0.30, 0.02], bb + [0, -0.03, 0.02], 18), 0.0215, M["paint"], sides=14, oval=1.25)
    # a second, smaller tube under it, from the head tube's foot to the bottom bracket (the twin-tube U frame)
    tube(P, bez(H0 + AXIS * 0.01, H0 + [0, 0.08, -0.16], bb + [0, -0.22, -0.02], bb + [0, -0.02, -0.005], 16), 0.0125, M["paint"], sides=10)
    # the head tube with its lugs and headset
    tube(P, [H0 - AXIS * 0.01, H1], 0.0185, M["paint"], sides=14)
    for t in (-0.012, 0.172):
        tube(P, [H0 + AXIS * (t - 0.006), H0 + AXIS * (t + 0.006)], 0.0215, M["steel"], sides=14)
    # the seat tube and the bottom bracket's shell
    tube(P, [bb, SEAT_TOP], 0.0158, M["paint"], sides=12)
    disc(P, bb, 0.021, 0.07, M["paint"], sides=16)
    # the chain stays and the seat stays, each pair to the rear drop-outs
    for s in (-1, 1):
        tube(P, [bb + [s * 0.02, 0.02, 0], bb + [s * 0.05, 0.25, 0.02], rear + [s * 0.062, -0.02, 0]], 0.0095, M["paint"], sides=8)
        tube(P, [SEAT_TOP + [s * 0.016, 0.01, -0.03], SEAT_TOP + [s * 0.04, 0.12, -0.13], rear + [s * 0.062, -0.01, 0.01]], 0.0085, M["paint"], sides=8)
        box(P, rear + [s * 0.063, 0, 0], (0.008, 0.035, 0.028), M["steel"])  # the drop-out
    # the seat post, the clamp, and the sprung saddle
    tube(P, [SEAT_TOP - [0, 0.01, 0.04], SADDLE - [0, 0.02, 0.06]], 0.0125, M["steel"], sides=10)
    tube(P, [SEAT_TOP + [0, -0.004, -0.01], SEAT_TOP + [0, 0.004, 0.012]], 0.019, M["steel"], sides=12)
    sv, sf = saddle_shape()
    P.add(M["saddle"], sv + SADDLE, sf)
    for s in (-1, 1):  # the two coil springs and the rails
        coil = [SADDLE + [s * 0.055 + 0.009 * math.cos(t), 0.075 + 0.009 * math.sin(t), -0.118 + t * 0.0022] for t in np.linspace(0, 8 * math.pi, 64)]
        tube(P, coil, 0.0022, M["steel"], sides=5, cap=False)
        tube(P, [SADDLE + [s * 0.02, -0.12, -0.03], SADDLE + [s * 0.04, -0.02, -0.06], SADDLE + [s * 0.055, 0.08, -0.064]], 0.0035, M["steel"], sides=6)
    # the rear carrier: two side rails and slats over the wheel, its struts down to the drop-outs, and its mudguard
    rack_z = 0.735
    for s in (-1, 1):
        tube(P, [[s * 0.075, 0.24, rack_z], [s * 0.075, 0.90, rack_z], [s * 0.05, 0.93, rack_z - 0.02]], 0.0062, M["steel"], sides=8)
        tube(P, [rear + [s * 0.065, 0.005, 0.0], [s * 0.075, 0.70, rack_z]], 0.0058, M["steel"], sides=8)
        tube(P, [rear + [s * 0.065, 0.005, 0.0], [s * 0.075, 0.88, rack_z]], 0.0058, M["steel"], sides=8)
        tube(P, [SEAT_TOP + [s * 0.02, 0.012, -0.02], [s * 0.075, 0.26, rack_z]], 0.005, M["steel"], sides=6)
    for yy in np.linspace(0.30, 0.88, 7):
        tube(P, [[-0.075, yy, rack_z + 0.002], [0.075, yy, rack_z + 0.002]], 0.0045, M["steel"], sides=6)
    torus(P, rear, True, R_WHEEL + 0.028, 0.006, M["steel"], nu=40, nv=6, a0=math.radians(-35), a1=math.radians(175), flat=4.5)
    box(P, rear + [0, (R_WHEEL + 0.03) * math.cos(math.radians(-20)), (R_WHEEL + 0.03) * math.sin(math.radians(-20)) + 0.02], (0.07, 0.006, 0.04), M["refl"],
        np.array([[1, 0, 0], [0, math.cos(-1.2), -math.sin(-1.2)], [0, math.sin(-1.2), math.cos(-1.2)]]))  # the red reflector on its tail
    # the ring lock on the seat stays, over the rear wheel: a horseshoe through the spokes and its barrel with the key
    lock_c = rear + [0, -0.05, 0.03]
    torus(P, rear, True, R_WHEEL - 0.03, 0.0065, M["steel"], nu=24, nv=6, a0=math.radians(100), a1=math.radians(140), flat=1)
    box(P, rear + [0.0, (R_WHEEL - 0.02) * math.cos(math.radians(124)), (R_WHEEL - 0.02) * math.sin(math.radians(124))], (0.13, 0.05, 0.035), M["black"],
        np.array([[1, 0, 0], [0, math.cos(0.5), -math.sin(0.5)], [0, math.sin(0.5), math.cos(0.5)]]))
    disc(P, rear + [0.067, (R_WHEEL - 0.02) * math.cos(math.radians(124)), (R_WHEEL - 0.02) * math.sin(math.radians(124))], 0.009, 0.006, M["steel"], sides=10)
    _ = lock_c
    # the chain and its half guard over the top run
    chain(P, M)
    guard = [[CHAIN_X - 0.014, y, BB[2] + RING_R + 0.03 + (y / AXLE_R) * (COG_R - RING_R + 0.045 - 0.03)] for y in np.linspace(-0.05, AXLE_R - 0.03, 14)]
    tube(P, guard, 0.0, M["paint2"], sides=10, rs=np.linspace(0.024, 0.016, 14), oval=0.35)
    disc(P, [CHAIN_X - 0.012, 0, BB[2]], RING_R + 0.03, 0.004, M["paint2"], sides=36, r_in=RING_R - 0.004)
    if share:
        # the motor's battery behind the seat tube, its holder, and the dock's terminal on the carrier (lit at night)
        tube(P, [bb + [0, 0.075, 0.07], SEAT_TOP + [0, 0.05, -0.16]], 0.0, M["paint2"], sides=12, rs=[0.040, 0.040], oval=1.6)
        tube(P, [bb + [0, 0.02, 0.01], bb + [0, 0.07, 0.065]], 0.034, M["black"], sides=12)  # the motor at the bottom bracket
        box(P, [0, 0.62, rack_z + 0.06], (0.12, 0.16, 0.10), M["paint2"])
        box(P, [0, 0.555, rack_z + 0.08], (0.085, 0.006, 0.055), M["term"])
        box(P, [0, 0.62, rack_z + 0.112], (0.13, 0.17, 0.006), M["paint"])
    P.build(kind, root)
    # the stand: two legs from the rear axle, down to the ground (0) or folded up under the carrier (`up`)
    st = node(kind + "_stand", rear, root, {"up": 1.75})
    S = Parts()
    for s in (-1, 1):
        tube(S, [[s * 0.07, 0, 0], [s * 0.095, 0.045, -0.20], [s * 0.11, 0.065, -R_WHEEL + 0.012]], 0.0075, M["steel"], sides=8)
        box(S, [s * 0.11, 0.065, -R_WHEEL + 0.008], (0.03, 0.05, 0.016), M["black"])
    tube(S, [[-0.10, 0.058, -0.25], [0.10, 0.058, -0.25]], 0.006, M["steel"], sides=8)
    S.build(kind + "_stand", st)
    # the wheels
    wheel(kind + "_wheel_r", M, root, AXLE_R, False, band_brake=True)
    crankset(kind, M, root)
    steer(kind, M, root, share)
    # where the rider goes: the saddle's top (the hips over it) and the hands and feet (the pedals' own nodes)
    node(kind + "_saddle_top", SADDLE + [0, 0.02, 0.01], root)
    return root


def saddle_shape():
    """A city saddle's padded top: wide at the back, a rounded nose, 0.27 m long; origin at its top's middle."""
    nu, nv = 14, 10
    v = []
    for i in range(nu):
        t = i / (nu - 1)
        y = -0.15 + 0.27 * t                     # nose (-y) to the back (+y)
        w = 0.035 + 0.095 * (t ** 1.3)             # half its width
        h = 0.045 + 0.02 * t
        for k in range(nv):
            a = math.pi * k / (nv - 1)
            x = w * math.cos(a)
            z = h * math.sin(a) ** 0.6 - h + 0.005 * math.cos(a) ** 2
            v.append([x, y, z])
    v = np.array(v)
    f = [(i * nv + k, i * nv + k + 1, (i + 1) * nv + k + 1, (i + 1) * nv + k) for i in range(nu - 1) for k in range(nv - 1)]
    f += [tuple(range(nv - 1, -1, -1)), tuple(range((nu - 1) * nv, nu * nv))]
    # the base under it
    b0 = len(v)
    bot = v.copy()
    bot[:, 2] = -0.052 + 0.0 * bot[:, 2]
    v = np.concatenate([v, bot[[i * nv for i in range(nu)] + [i * nv + nv - 1 for i in range(nu)]]])
    for i in range(nu - 1):
        f.append((i * nv, (i + 1) * nv, b0 + i + 1, b0 + i))
        f.append((i * nv + nv - 1, b0 + nu + i, b0 + nu + i + 1, (i + 1) * nv + nv - 1))
    return v, f


def steer(kind, M, root, share):
    s = node(kind + "_steer", H0, root, {"axis": [0.0, float(AXIS[2]), float(-AXIS[1])]})  # (the axis in three.js's axes: +y up, +z forward)
    P = Parts()
    front = np.array([0, AXLE_F, R_WHEEL])
    crown = H0 - AXIS * 0.03
    # the fork: a crown and two blades curving forward to the drop-outs (a rake of 45 mm)
    box(P, crown, (0.11, 0.035, 0.025), M["steel"])
    for sx in (-1, 1):
        tube(P, bez(crown + [sx * 0.045, 0, -0.01], crown + [sx * 0.048, -0.04, -0.15], front + [sx * 0.05, 0.03, 0.08], front + [sx * 0.05, 0, 0], 12), 0.0, M["steel"],
             sides=8, rs=np.linspace(0.011, 0.0075, 12), oval=1.3)
    # the steerer up through the head tube, the stem, and the swept-back city bar
    top = H0 + AXIS * 0.23
    tube(P, [H0, top], 0.011, M["steel"], sides=10)
    stem = top + AXIS * 0.06 + np.array([0, -0.02, 0])
    tube(P, [top, stem], 0.0125, M["steel"], sides=10)
    bar_c = stem + [0, 0.005, 0.005]
    grips = []
    for sx in (-1, 1):
        b = bez(bar_c, bar_c + [sx * 0.12, 0.0, 0.01], bar_c + [sx * 0.24, 0.10, 0.04], bar_c + [sx * 0.27, 0.20, 0.015], 14)
        tube(P, b, 0.0112, M["steel"], sides=10)
        g0, g1 = b[-4], b[-1] + (b[-1] - b[-2]) * 0.6
        tube(P, [g0, g1], 0.0155, M["black"], sides=12)
        grips.append(((g0 + g1) / 2, sx))
        # the brake lever: a rod lever under the bar, reaching forward of the grip
        lv0 = b[-6] + [0, -0.01, -0.01]
        tube(P, [lv0, lv0 + [sx * 0.02, 0.0, -0.012], g1 + [0, -0.035, -0.03]], 0.0045, M["steel"], sides=6)
    # the bell, on the left of the bar by the grip (a dome and its striker)
    bell = bar_c + [0.13, 0.03, 0.03]
    disc(P, bell + [0, 0, -0.012], 0.006, 0.02, M["steel"], sides=8, axis="z")
    dome = []
    for i in range(7):
        a = math.pi / 2 * i / 6
        dome.append(bell + [0, 0, 0.022 * math.sin(a) - 0.005])
    tube(P, dome, 0.0, M["steel"], sides=14, rs=[0.026 * math.cos(math.pi / 2 * i / 6) + 0.001 for i in range(7)])
    box(P, bell + [-0.03, -0.012, -0.004], (0.022, 0.008, 0.006), M["black"])
    # the basket over the front wheel, on its stays to the fork and the bar: a wire mesh, 360 x 300 x 260
    bc = front + [0, 0.03, 0.50]
    bw, bd, bh = 0.36, 0.30, 0.24
    x0, x1, y0, y1, z0, z1 = -bw / 2, bw / 2, -bd / 2, bd / 2, -bh / 2, bh / 2
    r = 0.0022
    for z in np.linspace(z0, z1, cnt(7)):  # the horizontal rings
        rr = r * (1.8 if z in (z0, z1) else 1)
        tube(P, [bc + [x0, y0, z], bc + [x1, y0, z], bc + [x1, y1, z], bc + [x0, y1, z], bc + [x0, y0, z]], rr, M["basket"], sides=5, cap=False)
    for x in np.linspace(x0, x1, cnt(13)):  # the uprights front and back
        for y in (y0, y1):
            tube(P, [bc + [x, y, z0], bc + [x, y, z1]], r, M["basket"], sides=4, cap=False)
    for y in np.linspace(y0, y1, cnt(11)):
        for x in (x0, x1):
            tube(P, [bc + [x, y, z0], bc + [x, y, z1]], r, M["basket"], sides=4, cap=False)
    for x in np.linspace(x0, x1, cnt(9)):  # the floor
        tube(P, [bc + [x, y0, z0], bc + [x, y1, z0]], r, M["basket"], sides=4, cap=False)
    for sx in (-1, 1):  # the stays
        tube(P, [front + [sx * 0.05, -0.005, 0.01], bc + [sx * 0.12, 0.02, z0]], 0.0045, M["steel"], sides=6)
    tube(P, [stem + [0, -0.01, -0.03], bc + [0, y1, z1 - 0.06]], 0.006, M["steel"], sides=6)
    # the lamp: on the basket's front, a round head lit by the hub dynamo (its lens is bike_lamp)
    lamp = crown + [0, -0.075, -0.03]
    disc(P, lamp + [0, 0.02, 0], 0.034, 0.05, M["paint2"], sides=20, axis="y")
    disc(P, lamp + [0, -0.008, 0], 0.030, 0.006, M["lamp"], sides=20, axis="y")
    tube(P, [lamp + [0, 0.02, -0.03], crown + [0, -0.01, -0.012]], 0.005, M["steel"], sides=6)
    # the front mudguard, and its reflector-less tail
    torus(P, front, True, R_WHEEL + 0.026, 0.006, M["steel"], nu=36, nv=6, a0=math.radians(-10), a1=math.radians(150), flat=4.0)
    if share:  # the scheme's plate on the basket's front, in its livery
        box(P, bc + [0, y0 - 0.006, 0.02], (0.24, 0.004, 0.12), M["paint"])
    P.build(kind + "_steer", s, origin=H0)
    wheel(kind + "_wheel_f", M, s, AXLE_F, True, hub_dynamo=True)
    for (g, sx) in grips:
        node(f"{kind}_grip_{'l' if sx > 0 else 'r'}", g, s)
    node(kind + "_lamp_at", lamp + [0, -0.012, 0], s)
    node(kind + "_bell_at", bell, s)
    return s


def dock():
    """The share dock: a low rail a front wheel stands in, with its post, and the port's sign on its pole."""
    M = materials((0x1f6f73, 0xd9dcd8), "share")
    root = node("dock_rack", (0, 0, 0))
    P = Parts()
    # one bay: a curved rail at wheel height, a post with the bay's number lamp
    tube(P, bez([0.04, -0.40, 0.0], [0.04, -0.45, 0.30], [0.04, -0.20, 0.42], [0.04, 0.05, 0.40], 12), 0.016, M["paint2"], sides=10)
    tube(P, bez([-0.04, -0.40, 0.0], [-0.04, -0.45, 0.30], [-0.04, -0.20, 0.42], [-0.04, 0.05, 0.40], 12), 0.016, M["paint2"], sides=10)
    tube(P, [[0, 0.05, 0.0], [0, 0.05, 0.62]], 0.03, M["paint"], sides=12)
    box(P, [0, 0.05, 0.66], (0.08, 0.06, 0.08), M["paint"])
    box(P, [0, 0.019, 0.665], (0.05, 0.003, 0.035), M["term"])
    box(P, [0, -0.15, 0.003], (0.20, 0.70, 0.006), M["black"])
    P.build("dock_rack", root)
    sign = node("dock_sign", (0, 0, 0))
    Q = Parts()
    tube(Q, [[0, 0, 0], [0, 0, 2.05]], 0.03, M["alloy"], sides=12)
    box(Q, [0, 0, 2.25], (0.60, 0.05, 0.42), M["paint"])
    box(Q, [0, -0.027, 2.25], (0.54, 0.004, 0.36), M["paint2"])
    # a bicycle drawn on it in the livery's dark: two wheels, a frame
    for xx in (-0.12, 0.12):
        disc(Q, [xx, -0.031, 2.21], 0.075, 0.004, M["paint"], sides=24, axis="y", r_in=0.06)
    tube(Q, [[-0.12, -0.031, 2.21], [-0.02, -0.031, 2.21], [0.08, -0.031, 2.30], [0.12, -0.031, 2.21]], 0.009, M["paint"], sides=6)
    tube(Q, [[-0.02, -0.031, 2.21], [-0.06, -0.031, 2.30], [0.08, -0.031, 2.30]], 0.009, M["paint"], sides=6)
    box(Q, [0, -0.03, 2.43], (0.6, 0.06, 0.02), M["term"])
    Q.build("dock_sign", sign)
    return [root, sign]


def preview(d, roots):
    os.makedirs(d, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"  # (on the CPU: a container has no display for EEVEE)
    sc.cycles.samples = 24
    sc.cycles.device = "CPU"
    sc.render.resolution_x, sc.render.resolution_y = 1200, 800
    world = bpy.data.worlds.new("w")
    world.color = (0.6, 0.62, 0.66)
    sc.world = world
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = 3.5
    so = bpy.data.objects.new("sun", sun)
    so.rotation_euler = (0.8, 0.2, 0.6)
    bpy.context.collection.objects.link(so)
    cam = bpy.data.cameras.new("cam")
    cam.lens = 50
    co = bpy.data.objects.new("cam", cam)
    bpy.context.collection.objects.link(co)
    sc.camera = co
    for r, side in [(r, sd) for r in roots for sd in ((-1, 1) if r.name in ("mama", "share") else (-1,))]:
        for o in bpy.data.objects:
            if o.type == "MESH":
                top = o
                while top.parent is not None:
                    top = top.parent
                o.hide_render = top is not r
        c = np.asarray(r.location, float) + [0, 0.05, 0.5]
        co.location = tuple(c + (side * np.array([2.1, 0.9, 0.55])))
        d_ = c - np.asarray(co.location)
        co.rotation_euler = (math.atan2(math.hypot(d_[0], d_[1]), -d_[2]), 0, math.atan2(d_[1], d_[0]) - math.pi / 2)
        sc.render.filepath = os.path.join(d, f"{r.name}_{'l' if side > 0 else 'r'}.png")
        bpy.ops.render.render(write_still=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    mama = bicycle("mama", (0xd9d4c7, 0x8d9094))           # the commonest: a warm silver-white with a grey guard
    share = bicycle("share", (0x1f6f73, 0xd9dcd8), share=True)  # the scheme's livery: deep teal, pale grey
    share.location = (1.2, 0, 0)
    global FAR
    FAR = True
    far = [bicycle("mama_far", (0xd9d4c7, 0x8d9094)), bicycle("share_far", (0x1f6f73, 0xd9dcd8), share=True)]
    FAR = False
    racks = dock()
    for i, r in enumerate(racks):
        r.location = (2.4 + i * 0.8, 0, 0)
    roots = [mama, share] + racks + far
    for f, x in zip(far, (4.6, 5.8)):
        f.location = (x, 0, 0)
    if "--preview" in argv:
        preview(argv[argv.index("--preview") + 1], roots)
        return
    for r in roots:
        r.location = (0, 0, 0)
    path = os.path.join(OUT, "bikes.glb")
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_normals=True, export_extras=True,
                              export_materials="EXPORT", export_cameras=False, export_lights=False, export_animations=False, export_texcoords=False)
    compress(path)
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    print(f"  {os.path.relpath(path, ROOT)}: {os.path.getsize(path) / 1e3:.0f} kB, {tris} triangles")


if __name__ == "__main__":
    main()
