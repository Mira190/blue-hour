"""The Akita puppy the player is in dog mode: web/assets/animals/akita_pup.glb, ten weeks old.

What makes a puppy a puppy, measured off photographs of red Akita litters of eight to twelve weeks: a head near half
the body's length and as wide as it is long; a high round forehead and a short blunt muzzle; the eyes on the head's
middle line, wide apart; thick round-tipped ears; a barrel of a body on short thick legs with the paws too big for them;
a plump tail over the back. He stands 0.33 m at the withers.

The coat is shells: the skin's coarse twin drawn again and again, each layer further out along the lie of the hair
("Guard hairs"). A tile holds how high the hair at each point of the skin stands (its alpha), and each layer's vertices
carry the height they are at (their colour's alpha, SHELL_CUT over it), so the material's own cut-out leaves of each
layer the hairs that reach it, and the page needs no shader for it. Far off, the tile's mipmaps hold the mean height, so
the outer layers go and the inner ones close to a plain coat. A phone draws fewer layers (akita_pup.lod.json, an index over the
same vertices, as pipeline/lod_index.mjs writes for the other animals).

The mouth is a mouth: the head is one skin with a slit cut into it from under the nose back to below the outer corner of the
eye, black-lipped, hollow behind, and what lies under the slit goes down with the jaw about a hinge at the back of the
cheek. The eyes are balls behind real lids. Each has its bone.
Every bone's rest is unturned (the model's own axes), so a clip's turn is read as it is written.

    pip install bpy==5.2.3
    python blender/build_pup.py            # -> web/assets/animals/akita_pup.glb and .lod.json
"""
import base64
import io
import json
import math
import os
import struct
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
sys.path.insert(0, os.path.join(ROOT, "blender"))
import sculptkit as sk  # noqa: E402

OUT = os.environ.get("PUP_OUT") or os.path.join(ROOT, "web", "assets", "animals", "akita_pup.glb")
CELL = 0.0018             # resolves the lids and the lips
SKIN_TRIS, COAT_TRIS = 13500, 4300
SHELLS = 11
SHELL_CUT = 0.2           # the coat's cut-out: a hair of height a shows on the layer at height h where a >= h
TILE = 0.066              # the coat's tile, metres across

sstep = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0.0, 1.0))
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)

# ------------------------------------------------------------------ his joints, standing: x forward, y left, z up
HC, HS = np.array([0.152, 0.0, 0.337]), 1.13        # the middle of his skull, and how much larger the head is than its own frame
LEG_Y, HIND_Y = 0.050, 0.055
JOINT = {
    "hips": (-0.088, 0, 0.215), "spine": (-0.01, 0, 0.225), "neck": (0.085, 0, 0.262), "head": (0.122, 0, 0.306),
    "jaw": HC + np.array((-0.014, 0, -0.018)) * HS, "tongue": HC + np.array((0.034, 0, -0.032)) * HS, "tongue_tip": HC + np.array((0.0575, 0, -0.0335)) * HS,
    "tail1": (-0.140, 0, 0.252), "tail2": (-0.176, 0.001, 0.304), "tail3": (-0.150, 0.012, 0.354),
}
for _s, _g in (("L", 1), ("R", -1)):
    JOINT.update({
        "upper_f." + _s: (0.070, _g * LEG_Y, 0.200), "lower_f." + _s: (0.050, _g * LEG_Y, 0.118), "paw_f." + _s: (0.064, _g * LEG_Y, 0.036),
        "thigh." + _s: (-0.093, _g * HIND_Y, 0.195), "shank." + _s: (-0.058, _g * HIND_Y, 0.122), "foot." + _s: (-0.119, _g * HIND_Y, 0.072),
    })


# ------------------------------------------------------------------ the eyes: balls behind the lids
EYE_R = 0.0123
GAZE_YAW, GAZE_PITCH = math.radians(17), math.radians(2)
EYE = np.array([0.0480, 0.0280, 0.0035])     # the ball's middle (the head's frame, his left): in photographs of red pups the
#                                              eyes' middles are 0.30 to 0.37 of the head's width apart, his 0.36
LID_W, LID_UP, LID_DOWN, LID_SLANT = 0.0113, 0.0087, 0.0059, 0.12
GAZE = np.array([math.cos(GAZE_YAW) * math.cos(GAZE_PITCH), math.sin(GAZE_YAW) * math.cos(GAZE_PITCH), math.sin(GAZE_PITCH)])
ACROSS = unit(np.cross([0, 0, 1.0], GAZE))    # (towards his outer corner)
UPWARD = np.cross(GAZE, ACROSS)


def eye_frame(x, y, z):
    """A point of the head in the nearer eye's frame: out along the gaze, across to the outer corner, up; and its place
    in the opening of the lids (1 on their edge)."""
    q = (x - EYE[0], np.abs(y) - EYE[1], z - EYE[2])
    g, a, u = (sum(q[k] * ax[k] for k in range(3)) for ax in (GAZE, ACROSS, UPWARD))
    h = u - LID_SLANT * a
    r = np.sqrt((a / LID_W) ** 2 + (h / np.where(h > 0, LID_UP * (1 - 0.28 * np.clip(a / LID_W, -1, 1)), LID_DOWN)) ** 2)
    return g, a, u, np.where(g > 0, r, 9.0)


# ------------------------------------------------------------------ the ears
EAR_AT, EAR_LEN, EAR_W = np.array([-0.010, 0.054, 0.036]), 0.074, 0.0310
EAR_OUT, EAR_TURN = math.radians(36), math.radians(30)      # (how far it leans off the skull, and which way it opens)
EAR_FOLD, EAR_BEND = 0.027, 0.0165                           # (a pup's ear does not stand yet: from here up it folds forward, round this)
EAR_UP = unit(np.array([0.06, math.sin(EAR_OUT), math.cos(EAR_OUT)]))
EAR_FACE = np.array([math.cos(EAR_TURN), math.sin(EAR_TURN), 0.0])
EAR_FACE = unit(EAR_FACE - EAR_UP * (EAR_FACE @ EAR_UP))
EAR_SIDE = np.cross(EAR_UP, EAR_FACE)


def ear_frame(x, y, z, way=False):
    """The ear's own frame, along its fold: depth (towards its opening), across, and up it as a share of its length; with
    `way`, also how far it has folded there, radians."""
    q = (x - EAR_AT[0], np.abs(y) - EAR_AT[1], z - EAR_AT[2])
    f, w, u = (sum(q[k] * ax[k] for k in range(3)) for ax in (EAR_FACE, EAR_SIDE, EAR_UP))
    over = (u > EAR_FOLD) | (f > EAR_BEND)
    th = np.arctan2(u - EAR_FOLD, EAR_BEND - f)
    th = np.where(over, np.where(th < 0, th + 2 * math.pi, th), 0.0)
    d = np.where(over, EAR_BEND - np.hypot(u - EAR_FOLD, EAR_BEND - f), f) + 5.0 * w * w
    t = np.where(over, EAR_FOLD + EAR_BEND * th, u) / EAR_LEN
    return (d, w, t, th) if way else (d, w, t)


def ear(x, y, z):
    d, w, t = ear_frame(x, y, z)
    t1 = np.clip(t, -0.5, 1.0)
    half = EAR_W * np.sqrt(np.clip(1 - np.clip(t1, 0, 1) ** 2.6, 0, 1)) * (1 - 0.16 * np.clip(t1, 0, 1)) + 1e-4
    thick = 0.0120 * (1 - 0.58 * np.clip(t1, 0, 1))
    leaf = (np.sqrt((w / half) ** 2 + (d / thick) ** 2 + np.clip(-t - 0.3, 0, 9) ** 2 * 30 + np.clip(t - 1, 0, 9) ** 2 * 400) - 1) * thick * 0.85
    return leaf


# ------------------------------------------------------------------ the sculpt
LIP_FRONT, LIP_CORNER, LIP_SIDE = 0.084, 0.0345, 0.0365      # (how far forward the slit begins and how far back it runs: under the eye's outer corner)


def lip_line(x):
    """The height of the mouth's slit along the head: from under the nose it falls a little, and comes up a few degrees to its corner. Level or
    falling all the way he looked stern, shut; a mouth that curls up is a toy's."""
    s = np.clip((LIP_FRONT - np.asarray(x, float)) / (LIP_FRONT - LIP_CORNER), 0, 1.3)
    return -0.0322 - 0.0180 * s * (1 - s) - 0.0024 * s * s


def lip_peak(x, y):
    """How much higher the lips' dark skin reaches over the slit: to a peak under the nose. It is colour alone. Cut into the upper lip it
    left a hole when the mouth was shut, with the tongue in it, and cut into both the lower came up through the tongue."""
    return 0.0036 * np.exp(-(np.asarray(y, float) / 0.0090) ** 2) * sstep(x, 0.050, 0.072)


def past_corner(x, y):
    """How far a point is beyond the corner of the mouth, back along the head or out on the cheek (within it: less than nothing)."""
    return np.maximum(LIP_CORNER - x, np.abs(y) - LIP_SIDE)


def slit_half(x, y):
    """Half the width the slit is cut with: finer and finer to the corner, so that little is left there for the lips to close."""
    return 0.00155 * sstep(-past_corner(x, y), -0.004, 0.012)


def head_mass():
    """The head before its mouth is cut: a broad skull, and a wedge of a muzzle that grows out of the cheeks."""
    P = sk.mirror_v
    skull = sk.ellipsoid((-0.012, 0, 0.008), (0.066, 0.074, 0.060))
    forehead = sk.ellipsoid((0.016, 0, 0.022), (0.043, 0.056, 0.038))
    cheeks = P(sk.ellipsoid((-0.009, 0.043, -0.018), (0.043, 0.041, 0.038)))
    jowls = P(sk.ellipsoid((-0.002, 0.036, -0.033), (0.040, 0.038, 0.030)))     # (full below the eyes too: without them his face fell in beside the mouth)
    muzzle = sk.capsule((0.022, 0, -0.018), (0.0735, 0, -0.0170), 0.0365, 0.0200)
    bridge = sk.capsule((0.044, 0, 0.000), (0.0775, 0, -0.0080), 0.0165, 0.0120)
    lips = P(sk.capsule((0.067, 0.0085, -0.0235), (0.032, 0.0200, -0.0265), 0.0130, 0.0150))
    chin = P(sk.capsule((0.0640, 0.0030, -0.0395), (0.008, 0.0180, -0.0430), 0.0095, 0.0175))
    throat = sk.ellipsoid((-0.018, 0, -0.040), (0.044, 0.044, 0.028))
    mass = sk.smooth_union(0.022, skull, forehead, cheeks, jowls, throat)
    mass = sk.smooth_union(0.026, mass, muzzle)
    mass = sk.smooth_union(0.010, mass, bridge, lips, chin)
    # (the cheek runs on into the muzzle, full under the eye: without it a groove of 7 mm stood there, which a soft light hides and one that grazes his face shows as a hollow cheek)
    mass = sk.smooth_union(0.012, mass, P(sk.capsule((0.024, 0.0510, -0.0120), (0.0540, 0.0225, -0.0140), 0.0165, 0.0090)))   # (above the lips: lower, it drags the mouth's corners)
    lids = lambda x, y, z: np.sqrt((x - EYE[0]) ** 2 + (np.abs(y) - EYE[1]) ** 2 + (z - EYE[2]) ** 2) - EYE_R - 0.0019
    mass = sk.smooth_union(0.013, mass, lids)
    return sk.smooth_union(0.013, mass, ear)


def hollow():
    """How far the face falls in between the cheek and the muzzle, under the eye: below the straight line from one to the other, the
    deepest of three heights, in widths of the head."""
    F, xs, ys = head_mass(), np.arange(0.031, 0.0645, 0.003), np.linspace(0, 0.1, 1001)
    deep = 0
    for z in (-0.012, -0.016, -0.020):
        y = np.array([ys[F(np.full(1001, x), ys, np.full(1001, z)) < 0].max() for x in xs])
        deep = max(deep, float((np.interp(xs, xs[[0, -1]], y[[0, -1]]) - y).max()))
    return deep / 0.170


def head_field():
    mass = head_mass()

    def socket(x, y, z):
        g, a, u, r = eye_frame(x, y, z)
        ball = np.sqrt((x - EYE[0]) ** 2 + (np.abs(y) - EYE[1]) ** 2 + (z - EYE[2]) ** 2) - EYE_R - 0.0002
        return np.minimum(ball, np.where(r < 8, (r - 1) * 0.0085, 0.02))
    mass = sk.subtract(0.0012, mass, socket)

    def mouth(x, y, z):
        d = np.abs(z - lip_line(x))
        slit = np.maximum(d - slit_half(x, y), past_corner(x, y))
        k = np.sqrt(((x - 0.040) / 0.033) ** 2 + (y / 0.0190) ** 2 + ((z - lip_line(x)) / 0.0085) ** 2)
        return np.minimum(slit, (k - 1) * 0.0075)
    return sk.subtract(0.0008, mass, mouth)


def mouth_frame(h):
    """Of points of the head: how far over (under: less than nothing) the mouth's slit, how deep under the skin of the head
    uncut, and how much each is of the lower jaw (0..1)."""
    x, y, z = h.T
    over = z - lip_line(x)
    deep = -head_mass()(x, y, z)
    # (at the corner the lips meet, and each goes half the way: the mouth opens as a V from there, and behind it the skin is whole)
    pc = past_corner(x, y)
    half = 0.5 * (1 - sstep(-pc, 0.0, 0.021))
    low = 1 - half * (1 - sstep(-over, 0.0, 0.022))
    high = half * (1 - sstep(over, 0.0, 0.022))
    jaw = np.where(over < 0, low, high) * sstep(-pc, -0.052, 0.004)
    return over, deep, jaw


def nostrils():
    return sk.mirror_v(sk.ellipsoid((0.1005, 0.0072, -0.0120), (0.0062, 0.0033, 0.0028)))


def nose_field():
    pad = sk.ellipsoid((0.0920, 0, -0.0105), (0.0098, 0.0152, 0.0106))
    low = sk.ellipsoid((0.0905, 0, -0.0180), (0.0080, 0.0070, 0.0072))
    slit = sk.mirror_v(sk.capsule((0.0982, 0.0092, -0.0130), (0.0932, 0.0148, -0.0152), 0.0014, 0.0010))
    split = sk.capsule((0.1015, 0, -0.0145), (0.0955, 0, -0.0262), 0.0009)
    return sk.subtract(0.0012, sk.smooth_union(0.004, pad, low), sk.union(nostrils(), slit, split))


def body_field():
    P = sk.mirror_v
    chest = sk.ellipsoid((0.058, 0, 0.212), (0.078, 0.074, 0.080))
    trunk = sk.capsule((0.045, 0, 0.222), (-0.080, 0, 0.217), 0.073, 0.071)
    belly = sk.ellipsoid((-0.022, 0, 0.183), (0.088, 0.079, 0.064))
    rump = sk.ellipsoid((-0.094, 0, 0.210), (0.069, 0.081, 0.079))
    neck = sk.capsule((0.070, 0, 0.250), (0.130, 0, 0.315), 0.067, 0.060)
    shoulders = P(sk.ellipsoid((0.064, LEG_Y, 0.185), (0.042, 0.032, 0.062)))
    thighs = P(sk.ellipsoid((-0.088, HIND_Y, 0.168), (0.060, 0.039, 0.070)))
    up_f = P(sk.capsule((0.068, LEG_Y, 0.185), (0.053, LEG_Y, 0.112), 0.032, 0.0265))
    lo_f = P(sk.capsule((0.053, LEG_Y, 0.112), (0.063, LEG_Y, 0.034), 0.0265, 0.0225))
    shank = P(sk.capsule((-0.065, HIND_Y, 0.128), (-0.113, HIND_Y, 0.074), 0.038, 0.0255))
    hock = P(sk.capsule((-0.113, HIND_Y, 0.074), (-0.105, HIND_Y, 0.030), 0.0250, 0.0225))

    def paw(x, y):
        pad = sk.ellipsoid((x, y, 0.0195), (0.030, 0.0275, 0.0195))
        toes = [sk.ellipsoid((x + 0.0250 - abs(i) * 0.0062, y + i * 0.0128, 0.0140), (0.0165, 0.0082, 0.0135)) for i in (-1.5, -0.5, 0.5, 1.5)]
        return P(sk.smooth_union(0.0035, pad, *toes))
    tail = sk.path(TAIL, TAIL_R)
    b = sk.smooth_union(0.030, chest, trunk, belly, rump, neck, shoulders, thighs)
    legs = sk.smooth_union(0.012, up_f, lo_f, paw(0.070, LEG_Y), shank, hock, paw(-0.096, HIND_Y))
    b = sk.smooth_union(0.020, b, legs)
    return sk.smooth_union(0.018, b, tail)


TAIL = [(-0.138, 0, 0.246), (-0.168, 0, 0.276), (-0.176, 0.002, 0.314), (-0.156, 0.008, 0.342), (-0.123, 0.016, 0.347), (-0.099, 0.024, 0.328), (-0.099, 0.030, 0.304)]
TAIL_R = [0.027, 0.0265, 0.0270, 0.0275, 0.0260, 0.0215, 0.0130]


def _smooth(P, k=5):   # (the curl as a curve, not a chain)
    from scipy.interpolate import CubicSpline
    P = np.array(P, float)
    f = CubicSpline(np.arange(len(P)), P)
    return f(np.linspace(0, len(P) - 1, (len(P) - 1) * k + 1))


TAIL, TAIL_R = [tuple(q) for q in _smooth(TAIL)], list(_smooth(TAIL_R))


def whole():
    b, h = body_field(), head_field()
    return sk.smooth_union(0.024, b, lambda x, y, z: h((x - HC[0]) / HS, y / HS, (z - HC[2]) / HS) * HS)


# ------------------------------------------------------------------ colour, length and lie of the coat
RED, CREAM, DARK = np.array([0.72, 0.305, 0.092]), np.array([0.92, 0.85, 0.74]), np.array([0.012, 0.009, 0.008])


def tail_near(v):
    """Each point's nearest place along the tail (0 at the root, 1 at the tip), its distance off the tail's middle line,
    the way on along the tail there, and that middle line's point."""
    P = np.array(TAIL)
    best, u, way, mid = np.full(len(v), 9.0), np.zeros(len(v)), np.zeros((len(v), 3)), np.zeros((len(v), 3))
    for k in range(len(P) - 1):
        d = P[k + 1] - P[k]
        t = np.clip((v - P[k]) @ d / (d @ d), 0, 1)
        c = P[k] + t[:, None] * d
        r = np.linalg.norm(v - c, axis=1)
        w = r < best
        best[w], u[w], way[w], mid[w] = r[w], (k + t[w]) / (len(P) - 1), unit(d), c[w]
    return u, best, way, mid


def parts(v):
    """Where each point is: how much of it is head, ear and tail (0..1), and the head's and ear's frames."""
    h = (v - HC) / HS
    on_head = sstep(h[:, 0] * 0.75 + h[:, 2] * 0.55, -0.062, -0.030) * (v[:, 0] > 0.03)
    d, w, t, th = ear_frame(*h.T, way=True)
    on_ear = sstep(t, 0.04, 0.22) * (ear(*h.T) < 0.0045) * (h[:, 2] > 0.012)
    u, r, way, mid = tail_near(v)
    on_tail = sstep(u, 0.10, 0.24) * (r < 1.22 * np.interp(u, np.linspace(0, 1, len(TAIL_R)), TAIL_R) + 0.002) * (v[:, 0] < -0.07) * sstep(v[:, 2], 0.268, 0.292)
    return h, on_head, on_ear, (d, w, t, th), on_tail, (u, way, mid)


LIP = np.array([0.030, 0.030, 0.032])      # (black, with no red in it: thinned over white hair a brown lip is a pink patch)


def lip_shade(h):
    """How much of the lips' own dark skin shows at each point of the outside of the head: a band under the slit, a thread over it, faded."""
    over, deep, _ = mouth_frame(h)
    at = (1 - sstep(past_corner(h[:, 0], h[:, 1]), -0.0050, -0.0004)) * (h[:, 0] > 0.02) * (deep < 0.006)
    # the lower lip is white to the slit, and black from its edge in (the inside, below): a dark band on it falls between the coat's vertices, a row of stains
    return at * np.where(over > 0, 1 - sstep(over - 0.8 * lip_peak(h[:, 0], h[:, 1]), 0.0006, 0.0026), 0.0 * over), over, at


def coat_of(v, n):
    """Each point's hair: its colour (linear), its length and its lie (the way its tip goes)."""
    h, on_head, on_ear, (ed, ew, et, eth), on_tail, (tu, tway, tmid) = parts(v)
    x, y, z = v.T
    hx, hy, hz = h.T
    ay = np.abs(hy)
    trunk = (1 - on_head) * (1 - on_tail)
    # the urajiro of the body: whatever faces the ground, the breast, the legs' insides and lower halves
    under = sstep(-n[:, 2], 0.25, 0.55) * (1 - sstep(-x, 0.095, 0.125))
    breast = sstep(x + 0.35 * (0.23 - z), 0.078, 0.102) * (1 - sstep(np.abs(y), 0.056, 0.074))
    legs = 1 - sstep(z - 0.012 * sstep(-x, 0, 0.05), 0.062, 0.082)
    inner = (1 - sstep(z, 0.15, 0.20)) * sstep(-n[:, 1] * np.sign(y), 0.0, 0.4) * (1 - sstep(-x, 0.115, 0.140) * sstep(z, 0.09, 0.11))
    # (but not the fold before the thigh, nor the knee's front: sitting, they turn out against the red flank, white with a hard edge like a tear)
    fold = sstep(-x, 0.010, 0.040) * (1 - sstep(-x, 0.105, 0.130)) * sstep(np.abs(y), 0.010, 0.026) * sstep(z, 0.062, 0.086)
    white = trunk * np.maximum.reduce([under * (1 - fold), breast, legs * (1 - fold), inner * (1 - fold)])
    # the breeches, pale behind under the tail
    white = np.maximum(white, trunk * sstep(-x, 0.134, 0.150) * (1 - sstep(np.abs(y), 0.010, 0.022)) * (1 - sstep(z, 0.205, 0.222)))
    # the tail's underside (inside its curl) and its tip
    if len(v):
        curl = np.array([-0.135, 0.014, 0.308])
        inside = np.einsum("ij,ij->i", unit(curl - tmid), n)
        white = np.maximum(white, on_tail * np.maximum(sstep(inside, -0.10, 0.25), sstep(tu, 0.84, 0.95)))
    # the face: the muzzle white up to a point of red between the eyes, the cheeks below a line from under the eye, the
    # jaw and the throat, and a pale spot over each eye
    # (its upper edge level over the eyes, never falling to the nose, which reads as a frown; a pale streak runs up from it)
    blaze = sstep(hx + 0.10 * np.minimum(ay, 0.03), 0.052, 0.063) * (1 - sstep(hz + 0.25 * np.maximum(ay - 0.016, 0), 0.000, 0.010))
    cheek = 1 - sstep(hz - 0.55 * (hx - 0.03), -0.038, -0.010)
    g, ea, eu, er = eye_frame(hx, hy, hz)
    # his brows: over the inner half of each eye a clean white spot, the breed's own mark
    q = ea + 0.0070
    brow = (1 - sstep(np.hypot(q / 0.0072, (eu - 0.0172 + 0.25 * q) / 0.0082), 0.10, 1.40)) * (g > -0.012)
    white = np.maximum(white, on_head * np.maximum.reduce([blaze, cheek, 0.80 * brow]) * (1 - on_ear))
    c = RED * (1 - white[:, None]) + CREAM * white[:, None]
    # deeper along the back and the crown, as a red coat is
    deep = np.maximum(trunk * sstep(z, 0.235, 0.300), on_head * sstep(hz, 0.030, 0.075)) * (1 - white)
    c = c * (1 - 0.08 * deep[:, None] * np.array([0.7, 1.0, 1.2]))
    # a deeper line down the spine, as a red coat has, and the locks' own tone
    spine = trunk * np.exp(-(y / 0.019) ** 2) * sstep(z, 0.235, 0.275) * (1 - white)
    c = c * (1 - 0.26 * spine[:, None] * np.array([0.8, 1.0, 1.1]))
    # the ears: red behind, a pale fringe, pink skin showing through the down inside
    front = on_ear * sstep(ed, 0.0010, 0.0045) * sstep(et, 0.24, 0.40)
    lim = np.abs(ew) / np.maximum(0.004, EAR_W * np.sqrt(np.clip(1 - np.clip(et, 0, 0.99) ** 2.6, 0.01, 1)))
    c = c * (1 - front[:, None]) + front[:, None] * (np.array([0.80, 0.60, 0.46]) * sstep(lim, 0.30, 0.80)[:, None] + np.array([0.62, 0.40, 0.30]) * (1 - sstep(lim, 0.30, 0.80))[:, None])

    lips, lover, lat = lip_shade(h)
    lips = lips * on_head
    c = c * (1 - lips[:, None]) + LIP * lips[:, None]

    # the length
    L = 0.0235 + 0.0055 * sstep(z, 0.20, 0.27)
    L = np.maximum(L, 0.0310 * breast * trunk)
    L = L * (1 - trunk * (1 - sstep(z, 0.055, 0.150)) * 0.52)
    L = L * (1 - trunk * (1 - sstep(z, 0.022, 0.046)) * 0.42)
    L = L + 0.007 * trunk * sstep(-x, 0.105, 0.145) * sstep(z, 0.10, 0.15)            # (the breeches)
    face = 0.0170 + 0.0075 * sstep(hz, 0.020, 0.050) + 0.0130 * sstep(ay, 0.045, 0.072) * (1 - sstep(hz, 0.005, 0.030))   # (the cheeks' ruff)
    face = face * (1 - 0.76 * sstep(hx, 0.022, 0.060)) * (1 - 0.35 * sstep(hz, 0.0, 0.03) * sstep(hx, 0.0, 0.03))
    near_eye = 1 - 0.84 * (1 - sstep(er, 1.15, 2.7))
    face = face * near_eye
    L = L * (1 - on_head) + face * on_head
    L = L * (1 - on_ear) + on_ear * (0.0085 + 0.004 * front * sstep(lim, 0.3, 0.9) * (1 - sstep(et, 0.3, 0.8)))
    L = L * (1 - on_tail) + on_tail * (0.0390 - 0.008 * sstep(tu, 0.8, 1.0))

    L = L * (1 - 0.88 * lat * on_head * (1 - sstep(np.abs(lover), 0.0010, 0.0075)))
    # (it gathers in locks a few centimetres across: long and short by a sixth, where it is long at all)
    lock = np.sin(x * 118 + 2.1 * np.sin(z * 71)) * np.sin(y * 131 + 1.7 * np.sin(x * 83)) * np.sin(z * 109 + 1.9 * np.sin(y * 77))
    L = L * (1 + 0.30 * np.clip(lock, -0.55, 0.55) * sstep(L, 0.010, 0.022))

    # the lie
    F = np.column_stack((-np.ones_like(x), 0.20 * np.sign(y), -0.35 - 1.3 * sstep(np.abs(n[:, 1]), 0.3, 0.9)))
    low = trunk * (1 - sstep(z, 0.13, 0.19))
    F = F * (1 - low[:, None]) + low[:, None] * np.array([-0.15, 0, -1.0])
    b = trunk * breast
    F = F * (1 - b[:, None]) + b[:, None] * np.array([0.1, 0, -1.0])
    # (the face's hair goes back from the nose, and round the cheeks out and down)
    away = unit(h - np.array([0.095, 0, -0.012])) 
    away[:, 2] -= 0.45 * sstep(ay, 0.03, 0.06) * (1 - sstep(hz, 0.0, 0.03))
    F = F * (1 - on_head[:, None]) + away * on_head[:, None]
    F = F * (1 - on_ear[:, None]) + on_ear[:, None] * ((np.cos(eth)[:, None] * EAR_UP + np.sin(eth)[:, None] * EAR_FACE) * np.column_stack((np.ones_like(y), np.where(y >= 0, 1, -1), np.ones_like(y))))
    F = F * (1 - on_tail[:, None]) + on_tail[:, None] * tway
    F = F - np.einsum("ij,ij->i", F, n)[:, None] * n
    crown = on_head * (1 - on_ear) * sstep(hz, 0.012, 0.040)   # (the crown's down stands up off the skull)
    return c, L, unit(F) * (1 - 0.55 * crown)[:, None], (er, front)


def occlusion(v, t, n, spots, rays=48):
    """How much of the sky each point sees past his own body (1 all of it): the shade between his legs and under his chin."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons(v.tolist(), t.tolist())
    k = np.arange(rays) + 0.5
    ph, zc = k * math.pi * (3 - math.sqrt(5)), 1 - 2 * k / rays
    D = np.column_stack((np.cos(ph) * np.sqrt(1 - zc * zc), np.sin(ph) * np.sqrt(1 - zc * zc), zc))
    out = np.zeros(len(spots))
    for i, (p, m) in enumerate(zip(spots, n)):
        c = D @ m
        o = Vector(p + m * 0.004)
        hit = tot = 0.0
        for d, w in zip(D[c > 0.05], c[c > 0.05]):
            w *= 0.65 + 0.35 * d[2]   # (more light from above than off the ground)
            tot += w
            if bvh.ray_cast(o, Vector(d), 0.16)[0] is None:
                hit += w
        out[i] = hit / max(tot, 1e-9)
    return out


# ------------------------------------------------------------------ meshes
def normals(v, t):
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    n = np.zeros_like(v)
    for k in range(3):
        np.add.at(n, t[:, k], fn)
    return unit(n)


def decimate(bpy, v, t, want, keep):
    """The mesh at `want` triangles, `keep` (0..1 a vertex) saying where it must stay fine."""
    me = bpy.data.meshes.new("m")
    me.from_pydata(v.tolist(), [], t.tolist())
    ob = bpy.data.objects.new("m", me)
    bpy.context.scene.collection.objects.link(ob)
    vg = ob.vertex_groups.new(name="g")
    q = np.round(np.clip(1 - keep, 0, 1) * 20).astype(int)
    for k in range(21):
        idx = np.nonzero(q == k)[0]
        if len(idx):
            vg.add(idx.tolist(), k / 20, "REPLACE")
    m = ob.modifiers.new("d", "DECIMATE")
    m.ratio, m.vertex_group, m.vertex_group_factor, m.use_collapse_triangulate = want / len(t), "g", 1.0, True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    V = np.array([tuple(p.co) for p in ev.vertices])
    T = np.array([tuple(p.vertices) for p in ev.polygons if len(p.vertices) == 3])
    bpy.data.objects.remove(ob)
    return V, T


def tile_uv(v, t):
    """The coat's tile laid from the six sides: (vertex of each new vertex, new triangles, uv)."""
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    ax = np.argmax(np.abs(fn), axis=1)
    key = (t * 3 + ax[:, None]).ravel()
    u, inv = np.unique(key, return_inverse=True)
    vi, a = u // 3, u % 3
    p = v[vi]
    uv = np.where((a == 0)[:, None], p[:, [1, 2]], np.where((a == 1)[:, None], p[:, [0, 2]], p[:, [0, 1]])) / TILE
    return vi, inv.reshape(-1, 3), uv + a[:, None] * 0.37


def coat_tile(size=512, strands=2300, seed=7):
    """The coat's tile: how high the hair stands at each point (alpha) and its own tone. Hairs gather in small locks, as a
    pup's down does, and each lock's hairs are longest at its middle."""
    from PIL import Image
    from scipy.spatial import cKDTree
    rng = np.random.default_rng(seed)
    def scatter(k):   # (evenly spread points on the tile: each new one the farthest of a few tries)
        P = [rng.random(2)]
        for i in range(1, k):
            c = rng.random((8, 2))
            if i % 64 == 1:
                tree = cKDTree(np.array(P), boxsize=1)
                n0 = i
            d = tree.query(c)[0]
            if i > n0:
                q = np.array(P[n0:])
                e = np.abs(c[:, None] - q[None]); e = np.minimum(e, 1 - e)
                d = np.minimum(d, np.sqrt((e ** 2).sum(2)).min(1))
            P.append(c[np.argmax(d)])
        return np.array(P)
    S, K = scatter(strands), scatter(70)
    ks, tk = cKDTree(K, boxsize=1), None
    dk, ik = ks.query(S)
    r = 0.5 / math.sqrt(70)
    height = (1.0 - 0.10 * np.clip(dk / (1.5 * r), 0, 1) ** 1.5) * (0.42 + 0.58 * rng.random(strands) ** 1.5) * rng.uniform(0.95, 1.0, 70)[ik]
    tone = rng.normal(1.0, 0.018, strands)
    g = (np.arange(size) + 0.5) / size
    X = np.stack(np.meshgrid(g, g), -1).reshape(-1, 2)
    d, i = cKDTree(S, boxsize=1).query(X, k=3)
    rad = 0.78 / math.sqrt(strands)
    a = (height[i] * np.sqrt(np.clip(1 - (d / rad) ** 1.6, 0, 1))).max(1)
    a = np.maximum(a, 0.12)
    c = np.clip(tone[i[:, 0]], 0.84, 1.10) / 1.10
    im = np.concatenate([np.repeat(c[:, None], 3, 1), a[:, None]], 1).reshape(size, size, 4)
    b = io.BytesIO()
    Image.fromarray(np.uint8(np.round(im * 255))).save(b, "WEBP", lossless=False, quality=88, alpha_quality=90, method=6, exact=True)
    return b.getvalue(), 1.10


def sphere_cap(r, half, rings, segs, axis, side, up):
    """A cap of a ball about `axis`, `half` radians across from its middle: (points, triangles, their angle off the middle)."""
    P, A = [axis * r], [0.0]
    for i in range(1, rings + 1):
        a = half * i / rings
        for k in range(segs):
            w = 2 * math.pi * k / segs
            P.append(r * (axis * math.cos(a) + math.sin(a) * (side * math.cos(w) + up * math.sin(w))))
            A.append(a)
    T = [(0, 1 + k, 1 + (k + 1) % segs) for k in range(segs)]
    for i in range(rings - 1):
        for k in range(segs):
            a, b, c, d = (1 + i * segs + k, 1 + i * segs + (k + 1) % segs, 1 + (i + 1) * segs + k, 1 + (i + 1) * segs + (k + 1) % segs)
            T += [(a, c, d), (a, d, b)]
    return np.array(P), np.array(T), np.array(A)


# ------------------------------------------------------------------ the bones
PARENT = {"hips": None, "spine": "hips", "neck": "spine", "head": "neck", "jaw": "head", "tongue": "jaw", "tongue_tip": "tongue", "tail1": "hips", "tail2": "tail1", "tail3": "tail2"}
for _s, _g in (("L", 1), ("R", -1)):
    PARENT.update({"upper_f." + _s: "spine", "lower_f." + _s: "upper_f." + _s, "paw_f." + _s: "lower_f." + _s, "thigh." + _s: "hips", "shank." + _s: "thigh." + _s, "foot." + _s: "shank." + _s,
                   "ear." + _s: "head", "eye." + _s: "head", "lid." + _s: "head", "brow." + _s: "head", "cheek." + _s: "head"})
    _m = np.array([1, _g, 1])
    JOINT.update({"ear." + _s: HC + EAR_AT * _m * HS, "eye." + _s: HC + EYE * _m * HS, "lid." + _s: HC + EYE * _m * HS, "brow." + _s: HC + np.array([0.044, 0.021, 0.028]) * _m * HS, "cheek." + _s: HC + np.array([0.0, 0.045, -0.015]) * _m * HS})
BONES = list(PARENT)
BI = {b: i for i, b in enumerate(BONES)}
JOINT = {b: np.array(JOINT[b], float) for b in BONES}
ENDS = {  # the segments whose nearness makes the trunk's and the limbs' weights
    "hips": ((-0.130, 0, 0.215), (-0.060, 0, 0.215)), "spine": ((-0.03, 0, 0.225), (0.080, 0, 0.225)), "neck": ((0.095, 0, 0.262), (0.135, 0, 0.305)),
    "tail1": (TAIL[0], (-0.198, 0, 0.300)), "tail2": ((-0.198, 0, 0.300), (-0.176, 0.010, 0.350)), "tail3": ((-0.170, 0.012, 0.352), TAIL[-1]),
}


def seg_dist(v, a, b):
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    t = np.clip((v - a) @ d / (d @ d), 0, 1)
    return np.linalg.norm(v - a - t[:, None] * d, axis=1)


def weights(v):
    """Each point's bones: along the trunk, the limbs and the tail by how far down each it is, the head in one piece with
    its ears, brows and cheeks free to move a little."""
    W = np.zeros((len(v), len(BONES)))
    h, on_head, on_ear, (ed, ew, et, _), on_tail, (tu, _, _) = parts(v)
    x, y, z = v.T
    W[:, BI["spine"]] = sstep(x, -0.085, 0.030)
    W[:, BI["hips"]] = 1 - W[:, BI["spine"]]
    nk = sstep(x * 0.6 + z * 0.8, 0.255, 0.315) * (x > 0.03)
    W *= 1 - nk[:, None]
    W[:, BI["neck"]] += nk
    for s, sg in (("L", 1), ("R", -1)):
        mine = y * sg > 0
        for (top, mid, end), depth in ((("upper_f.", "lower_f.", "paw_f."), (0.045, 0.030)), (("thigh.", "shank.", "foot."), (0.055, 0.034))):
            A, B, C = JOINT[top + s], JOINT[mid + s], JOINT[end + s]
            tip = np.array([C[0] + 0.025, C[1], 0.010])
            dist = np.minimum.reduce([seg_dist(v, A, B), seg_dist(v, B, C), seg_dist(v, C, tip)])
            on = (1 - sstep(z, 0.130, 0.225)) * (1 - sstep(dist, *((0.040, 0.082) if top == "upper_f." else (0.044, 0.092)))) * sstep(y * sg, 0.006, 0.034)
            on = np.maximum(on, mine * (1 - sstep(z, 0.092, 0.120)) * (1 - sstep(dist, 0.046, 0.066)))
            ab, bc = unit(B - A), unit(C - B)
            k1 = sstep((v - B) @ unit(ab + bc), -0.016, 0.016)
            k2 = sstep((v - C) @ unit(bc + unit(tip - C)), -0.012, 0.012)
            W *= 1 - on[:, None]
            W[:, BI[top + s]] += on * (1 - k1)
            W[:, BI[mid + s]] += on * k1 * (1 - k2)
            W[:, BI[end + s]] += on * k1 * k2
    on = on_tail
    a, b = sstep(tu, 0.22, 0.42), sstep(tu, 0.52, 0.72)
    W *= 1 - on[:, None]
    W[:, BI["tail1"]] += on * (1 - a)
    W[:, BI["tail2"]] += on * a * (1 - b)
    W[:, BI["tail3"]] += on * a * b
    W *= 1 - on_head[:, None]
    free = np.zeros(len(v))
    for s, sg in (("L", 1), ("R", -1)):
        mine = h[:, 1] * sg > 0
        e = mine * on_head * sstep(et, -0.06, 0.30) * on_ear
        c = mine * on_head * (1 - e) * 0.55 * np.exp(-(((h - (0.000, sg * 0.062, -0.030)) / (0.034, 0.030, 0.030)) ** 2).sum(1))
        g, ea, eu, er = eye_frame(*h.T)
        br = mine * on_head * (1 - e) * 0.9 * np.exp(-((ea + 0.002) / 0.017) ** 2 - ((eu - 0.021) / 0.0085) ** 2) * (g > -0.012)
        W[:, BI["ear." + s]] += e
        W[:, BI["cheek." + s]] += c
        W[:, BI["brow." + s]] += br
        free += e + c + br
    _, _, jaw = mouth_frame(h)
    chin = on_head * jaw * np.clip(1 - free, 0, 1)
    W[:, BI["jaw"]] += chin
    free += chin
    W[:, BI["head"]] += np.clip(on_head - free, 0, 1)
    return top4(W)


def top4(W):
    idx = np.argsort(-W, axis=1)[:, :4]
    w = np.take_along_axis(W, idx, 1)
    w[w < 0.01] = 0
    w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    idx[w == 0] = 0
    return idx, w


def rigid(n, bone):
    idx, w = np.zeros((n, 4), int), np.zeros((n, 4))
    idx[:, 0], w[:, 0] = BI[bone], 1
    return idx, w


# ------------------------------------------------------------------ the file
class Glb:
    """A small writer: skinned meshes over one skeleton, its clips, its pictures. The model's z up becomes the file's y up."""
    def __init__(self):
        self.j = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [], "meshes": [], "accessors": [], "bufferViews": [], "materials": [], "skins": [], "animations": [],
                  "textures": [], "images": [], "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}], "extensionsUsed": [], "extensionsRequired": []}
        self.b = b""

    up = staticmethod(lambda a: np.column_stack((a[:, 0], a[:, 2], -a[:, 1])))

    def view(self, data, target=None, stride=None):
        self.b += b"\0" * (-len(self.b) % 4)
        v = {"buffer": 0, "byteOffset": len(self.b), "byteLength": len(data)}
        if target:
            v["target"] = target
        if stride:
            v["byteStride"] = stride
        self.j["bufferViews"].append(v)
        self.b += data
        return len(self.j["bufferViews"]) - 1

    def acc(self, a, kind, ct, norm=False, target=None, bounds=False):
        ty = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5122: np.int16, 5125: np.uint32}[ct]
        a = np.asarray(a)
        d = np.ascontiguousarray(a, dtype=ty)
        q = {"bufferView": self.view(d.tobytes(), target), "componentType": ct, "count": len(a), "type": kind}
        if norm:
            q["normalized"] = True
        if bounds:
            f = d.reshape(len(d), -1)
            q["min"], q["max"] = [float(x) for x in f.min(0)], [float(x) for x in f.max(0)]
        self.j["accessors"].append(q)
        return len(self.j["accessors"]) - 1

    def picture(self, data, name):
        self.j["images"].append({"bufferView": self.view(data), "mimeType": "image/webp", "name": name})
        self.j["textures"].append({"sampler": 0, "extensions": {"EXT_texture_webp": {"source": len(self.j["images"]) - 1}}})
        self.ext("EXT_texture_webp")
        return len(self.j["textures"]) - 1

    def ext(self, e, need=True):
        if e not in self.j["extensionsUsed"]:
            self.j["extensionsUsed"].append(e)
            if need:
                self.j["extensionsRequired"].append(e)

    def material(self, name, rough, tex=None, cut=None, gain=1.0, **more):
        m = {"name": name, "pbrMetallicRoughness": {"baseColorFactor": [gain, gain, gain, 1.0], "metallicFactor": 0.0, "roughnessFactor": rough}}
        if tex is not None:
            m["pbrMetallicRoughness"]["baseColorTexture"] = {"index": tex}
        if cut is not None:
            m.update(alphaMode="MASK", alphaCutoff=cut)
        m.update(more)
        self.j["materials"].append(m)
        return len(self.j["materials"]) - 1

    def prim(self, v, n, t, col, skin, mat, uv=None):
        """col: linear, three or four across."""
        A = {"POSITION": self.acc(self.up(v), "VEC3", 5126, target=34962, bounds=True), "NORMAL": self.acc(self.up(n), "VEC3", 5126, target=34962)}
        if uv is not None:
            A["TEXCOORD_0"] = self.acc(uv, "VEC2", 5126, target=34962)
        c = np.clip(col, 0, 1)
        if c.shape[1] == 3:
            c = np.column_stack((c, np.ones(len(c))))
        A["COLOR_0"] = self.acc(np.round(c * 65535), "VEC4", 5123, True, 34962)
        A["JOINTS_0"] = self.acc(skin[0], "VEC4", 5121, target=34962)
        w = np.round(skin[1] * 65535).astype(int)
        w[:, 0] += 65535 - w.sum(1)
        A["WEIGHTS_0"] = self.acc(w, "VEC4", 5123, True, 34962)
        big = len(v) > 65535
        return {"attributes": A, "indices": self.acc(t.ravel(), "SCALAR", 5125 if big else 5123, target=34963), "material": mat}

    def joined(self, stuff):
        """Primitives of the same material as one draw, in the order the materials first come."""
        out = []
        for mat in dict.fromkeys(q[5] for q in stuff):
            Q, o, T = [q for q in stuff if q[5] == mat], 0, []
            for q in Q:
                T.append(np.asarray(q[2]) + o)
                o += len(q[0])
            uv = None if all(len(q) < 7 or q[6] is None for q in Q) else np.concatenate([q[6] if len(q) > 6 and q[6] is not None else np.zeros((len(q[0]), 2)) for q in Q])
            out.append(self.prim(*(np.concatenate([q[k] for q in Q]) for k in (0, 1)), np.concatenate(T), np.concatenate([q[3] for q in Q]), tuple(np.concatenate([q[4][k] for q in Q]) for k in (0, 1)), mat, uv))
        return out

    def rig(self, name):
        N = self.j["nodes"]
        N.append({"name": name, "children": []})
        p = lambda b: self.up(JOINT[b][None])[0]
        for b in BONES:
            t = p(b) - (p(PARENT[b]) if PARENT[b] else 0)
            N.append({"name": b, "translation": [float(q) for q in t], "children": []})
            N[1 + BI[PARENT[b]] if PARENT[b] else 0]["children"].append(len(N) - 1)
        for q in N[1:]:
            if not q["children"]:
                del q["children"]
        M = np.tile(np.eye(4), (len(BONES), 1, 1))
        for i, b in enumerate(BONES):
            M[i, 3, :3] = -p(b)   # (column-major: the move is the last row here)
        self.j["skins"].append({"name": name, "joints": list(range(1, 1 + len(BONES))), "inverseBindMatrices": self.acc(M.reshape(-1, 16), "MAT4", 5126), "skeleton": 1})

    def mesh(self, name, prims):
        self.j["meshes"].append({"name": name, "primitives": prims})
        self.j["nodes"].append({"name": name, "mesh": len(self.j["meshes"]) - 1, "skin": 0})
        self.j["nodes"][0]["children"].append(len(self.j["nodes"]) - 1)

    def clip(self, name, times, turns, moves):
        """turns: {bone: (frames, 4) x y z w in the model's axes}; moves: {bone: (frames, 3) metres from its rest}."""
        T = self.acc(np.asarray(times), "SCALAR", 5126, bounds=True)
        an = {"name": name, "samplers": [], "channels": []}
        def add(b, path, acc):
            an["samplers"].append({"input": T, "output": acc, "interpolation": "LINEAR"})
            an["channels"].append({"sampler": len(an["samplers"]) - 1, "target": {"node": 1 + BI[b], "path": path}})
        for b, q in turns.items():
            q = np.column_stack((q[:, 0], q[:, 2], -q[:, 1], q[:, 3]))
            add(b, "rotation", self.acc(np.round(np.clip(q, -1, 1) * 32767), "VEC4", 5122, True))
        for b, m in moves.items():
            rest = np.array(self.j["nodes"][1 + BI[b]]["translation"])
            add(b, "translation", self.acc(rest + self.up(m), "VEC3", 5126))
        self.j["animations"].append(an)

    def write(self, path):
        j = {k: v for k, v in self.j.items() if v or k in ("scene",)}
        j["buffers"] = [{"byteLength": len(self.b)}]
        s = json.dumps(j, separators=(",", ":")).encode()
        s += b" " * (-len(s) % 4)
        b = self.b + b"\0" * (-len(self.b) % 4)
        with open(path, "wb") as f:
            f.write(struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(s) + 8 + len(b)) + struct.pack("<I4s", len(s), b"JSON") + s + struct.pack("<I4s", len(b), b"BIN\0") + b)


# ------------------------------------------------------------------ building him
JAW_SHUT = math.radians(2.3)      # (the slit is cut a little open, to be a slit; he is bound with it shut)


def lip_normals(v, n):
    """The lips' outside faces as the head did before the mouth was cut. Averaged with the slit's walls the lower lip looked up, and
    took the light of the screens overhead in patches the hair beside it did not."""
    h, d, F = (v - HC) / HS, 0.0010, head_mass()
    over, deep, _ = mouth_frame(h)
    g = unit(np.stack([F(*(h + e).T) - F(*(h - e).T) for e in np.eye(3) * d], 1))
    k = (h[:, 0] > 0.02) * (1 - sstep(np.abs(over), 0.0070, 0.0110)) * (1 - sstep(deep, 0.0016, 0.0036)) * (1 - sstep(past_corner(h[:, 0], h[:, 1]), 0.000, 0.006))
    return unit(n + k[:, None] * (g - n))


def shut(v, skin, lips=False):
    """His points with the jaw closed, each as far as it goes with it. At the corner both lips go half the way and the slit would stay
    as wide as it was cut: with `lips` each is brought half of what is missing there. Over a long way: brought up in a short one, the lip
    ended in a fold down the cheek."""
    k = np.where(np.isin(skin[0], [BI["jaw"], BI["tongue"], BI["tongue_tip"]]), skin[1], 0).sum(1)[:, None]
    out = v + k * (rotate(nod_(JAW_SHUT), v - JOINT["jaw"]) + JOINT["jaw"] - v)
    if lips:
        h = (v - HC) / HS
        over, _, _ = mouth_frame(h)
        pc = past_corner(h[:, 0], h[:, 1])
        cut_ = (2 * slit_half(h[:, 0], h[:, 1]) + 0.0007) * HS                                          # (how wide the slit is, and a hair's breadth)
        done = (h[:, 0] * HS - (JOINT["jaw"][0] - HC[0])) * math.sin(JAW_SHUT) * sstep(-pc, 0.0, 0.021)   # (how much of it the jaw has shut)
        near = (h[:, 0] > 0) * (1 - sstep(np.abs(over), 0.0016, 0.0130)) * sstep(-pc, -0.006, 0.008)
        out[:, 2] -= np.sign(over) * 0.5 * near * np.maximum(0, cut_ - done)
    return out


def shells(v, t, n, col, L, F, bare, ao):
    """The coat over the coarse skin: SHELLS layers, fewer where the hair is short. Returns the vertices' arrays, and the
    triangles of each layer."""
    vi, T, uv = tile_uv(v, t)
    want = np.where(L < 0.0045, 3, np.where(L < 0.008, 6, SHELLS))[t].max(1)
    skip = bare[t].any(1)
    P, N, C, U, I, tris = [], [], [], [], [], []
    base = 0
    for k in range(1, SHELLS + 1):
        h = k / SHELLS
        drawn = ~skip & np.where(want == 3, np.isin(k, (2, 5, 8)), np.where(want == 6, np.isin(k, (1, 3, 5, 6, 8, 10)), True))
        if not drawn.any():
            continue
        q = T[drawn]
        used, inv = np.unique(q, return_inverse=True)
        s = vi[used]
        lean = 0.60 * h ** 1.35   # (a layer steps aside less than a hair is wide: more, and each hair is a string of beads)
        P.append(v[s] + n[s] * (L[s] * h * 0.78)[:, None] + F[s] * (L[s] * lean)[:, None])
        N.append(unit(n[s] + F[s] * 0.30 * h))
        # the roots lie in the coat's own shade, the tips are the sun-bleached end of the same hair
        pale = sstep(col[s][:, 2], 0.15, 0.55)[:, None]
        root = np.array([0.52, 0.42, 0.36]) * (1 - pale) + np.array([0.84, 0.78, 0.70]) * pale
        tip = 1 + 0.06 * h ** 2
        soft = (1 - 0.62 * (1 - sstep(L[s], 0.004, 0.017)))   # (short velvet has little depth to be dark in)
        C.append(np.column_stack((np.clip(col[s] * root ** (soft * (1 - h) ** 1.2)[:, None] * tip * (1 - (1 - ao[s])[:, None] * (0.38, 0.44, 0.50)), 0, 1), np.full(len(s), min(1.0, SHELL_CUT / (0.16 + 0.80 * h))))))
        U.append(uv[used]); I.append(s)
        tris.append((k, base + inv.reshape(-1, 3)))
        base += len(used)
    return np.concatenate(P), np.concatenate(N), np.concatenate(C), np.concatenate(U), np.concatenate(I), tris


def src_head(v):
    """Which points are the skull's and the cheeks', the ears left out."""
    _, on_head, on_ear, *_ = parts(v)
    return (on_head > 0.9) & (on_ear < 0.1)


def build():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    from scipy.spatial import cKDTree

    print("sculpting ...", flush=True)
    hv, ht = sk.mesh(whole(), (-0.250, -0.115, -0.006), (0.290, 0.115, 0.490), CELL)
    hv = sk.relax(hv, ht, 0.45, 2)
    hv[:, 2] -= hv[:, 2].min()
    hn = normals(hv, ht)
    H = (hv - HC) / HS
    _, _, _, er = eye_frame(*H.T)
    over, deep, _ = mouth_frame(H)
    lips = np.exp(-(over / 0.0050) ** 2) * (past_corner(H[:, 0], H[:, 1]) < 0.006) * (deep < 0.0060)
    face = sstep(H[:, 0], 0.0, 0.05) * (np.abs(H[:, 2]) < 0.06)
    toes = 1 - sstep(hv[:, 2], 0.025, 0.045)
    keep = np.maximum.reduce([0.97 * (1 - sstep(er, 1.3, 2.4)), 0.94 * lips, 0.70 * ((deep > 0.002) & (np.abs(over) < 0.012) & (H[:, 0] > 0.0)), 0.55 * face, 0.35 * toes, 0.45 * sstep(H[:, 2], 0.05, 0.06) * (H[:, 0] > -0.09)])
    v, t = decimate(bpy, hv, ht, SKIN_TRIS, keep)
    print(f"  the sculpt {len(ht)} triangles, the skin {len(t)}", flush=True)
    tree = cKDTree(hv)
    _, near = tree.query(v)
    n = hn[near]
    ck = np.maximum.reduce([0.80 * lips, 0.62 * face, 0.55 * (1 - sstep(er, 1.3, 2.8)), 0.40 * sstep(H[:, 2], 0.05, 0.06) * (H[:, 0] > -0.09), 0.25 * toes])
    cv, ct = decimate(bpy, hv, ht, COAT_TRIS, ck)
    cn = hn[tree.query(cv)[1]]

    nv, nt = sk.mesh(nose_field(), (0.076, -0.020, -0.031), (0.108, 0.020, 0.006), 0.0009)
    nv, nt = decimate(bpy, sk.relax(nv, nt, 0.4, 1) * HS + HC, nt, 1000, np.zeros(len(nv)))
    nn = normals(nv, nt)

    print("shade ...", flush=True)
    ao, cao = occlusion(hv, ht, n, v), occlusion(hv, ht, cn, cv)
    n, cn = lip_normals(v, n), lip_normals(cv, cn)

    g = Glb()
    g.rig("AkitaRig")
    tile, gain = coat_tile()
    tex = g.picture(tile, "Coat")
    skin_m = g.material("Coat", 0.88, tex, gain=gain)
    fur_m = g.material("Guard coat", 0.80, tex, cut=SHELL_CUT, gain=gain)
    wet_m, eye_m = g.material("Nose", 0.5), g.material("Eyes", 0.05)
    glint_m = g.material("Glint", 0.4, emissiveFactor=[1.0, 1.0, 1.0])
    mouth_m = g.material("Mouth", 0.45)

    # the skin, under the coat: the hairs' shaded roots
    col, L, F, (er, front) = coat_of(v, n)
    vi, T, uv = tile_uv(v, t)
    h = (v - HC) / HS
    pale = sstep(col[:, 2], 0.15, 0.55)[:, None]
    c = col * ((1 - pale) * (0.52, 0.42, 0.36) + pale * (0.84, 0.78, 0.70)) ** np.clip(L / 0.010, 0, 1)[:, None] * (1 - (1 - ao)[:, None] * (0.38, 0.44, 0.50))
    rim = (1 - sstep(er, 1.08, 1.36))[:, None]
    up = eye_frame(*h.T)[2]
    round_eye = (er > 1.12) & (er < 1.7) & (up > 0.004)
    lid_hair = c[round_eye].mean(0)   # (a shut lid is the hair it comes down from)
    rim = rim * (1 - sstep(up, 0.0000, 0.0030))[:, None]   # (below only: above, the lid's own dark edge lines the eye, and goes down with it)
    c = c * (1 - rim) + DARK * rim
    # the mouth: black lips (the lower a band, the upper an edge under the hair), and behind them dark red going to pink on the roof
    over, deep, _ = mouth_frame(h)
    at = h[:, 0] > 0.004
    inside = at & (deep > 0.0026) & (np.abs(over) < 0.012)
    c[inside] = (np.where((over > 0)[:, None], (0.300, 0.105, 0.100), (0.230, 0.075, 0.075)) * (0.10 + 0.90 * sstep(h[:, 0], 0.012, 0.066))[:, None])[inside]   # (lit at the lips, dark down the throat)
    edge = (inside * (1 - sstep(deep, 0.0080, 0.0140)))[:, None]
    c = c * (1 - edge) + LIP * 0.5 * edge   # (the lips are as dark within as without: and far enough in that no face of the skin runs from the pink to the lip's edge)
    W = weights(v)
    v0, v = v, shut(v, W, lips=True)
    skin = [(v[vi], n[vi], T, c[vi], (W[0][vi], W[1][vi]), skin_m, uv)]
    skin += [tongue(mouth_m), teeth(mouth_m)]
    ccol, cL, cF, (cer, _) = coat_of(cv, cn)
    ch = (cv - HC) / HS
    cover, cdeep, _ = mouth_frame(ch)
    bare = (cer < 1.10) | ((past_corner(ch[:, 0], ch[:, 1]) < 0.0) & (cdeep > 0.0014) & (np.abs(cover) < 0.012)) | (np.linalg.norm((ch - (0.0920, 0, -0.0110)) / (0.0098, 0.0150, 0.0110), axis=1) < 1)
    bare |= (cv[:, 2] < 0.006) & (cn[:, 2] < -0.5)   # (the pads)
    P, N, C, U, src, tris = shells(cv, ct, cn, ccol, cL, cF, bare, cao)
    W = weights(cv)
    J, S = W[0][src], W[1][src]
    allt = np.concatenate([q_ for _, q_ in tris])
    g.mesh("Guard hairs", [g.prim(shut(P, (J, S), lips=True), N, allt, C, (J, S), fur_m, U)])

    # the nose
    nh = ((nv - HC) / HS)[nt].mean(1)
    hole = nostrils()(*nh.T) < 0.0012
    g.mesh("Nose", [g.prim(nv, nn, nt[~hole], np.tile(DARK * 1.3, (len(nv), 1)), rigid(len(nv), "head"), wet_m), g.prim(nv, nn, nt[hole], np.zeros((len(nv), 3)), rigid(len(nv), "head"), g.material("Nostrils", 1.0))])
    mouth_line(g, hv, ht)
    # the eyes: pupil, iris, the dark ring at its edge, and the white that shows when he looks aside; the glints; the lids
    ep, gp, lp = [], [], []
    for s, sg in (("L", 1), ("R", -1)):
        m = np.array([1, sg, 1.0])
        at = HC + EYE * m * HS
        flip = lambda T: T if sg == 1 else T[:, ::-1]
        gz, ac, up = GAZE * m, ACROSS * m, UPWARD * m
        # (he looks nearly ahead, though his eyes sit turned out: the iris is set towards the nose of the opening)
        look = unit(gz + np.array([0.0, -sg * 0.10, 0.0]))
        ax = unit(np.cross([0, 0, 1.0], look)) * sg
        p, tt, a = sphere_cap(EYE_R * HS, math.radians(105), 16, 28, look, ax, np.cross(look, ax) * sg)
        pupil, iris = 1 - sstep(a, 0.36, 0.44), 1 - sstep(a, 0.80, 0.88)
        k = (np.array([0.30, 0.27, 0.25])[None] * (1 - iris)[:, None] + iris[:, None] * (np.array([0.038, 0.014, 0.0055]) * (0.5 + 1.0 * sstep(a, 0.40, 0.62) * (1 - sstep(a, 0.62, 0.74)))[:, None])) * (1 - pupil)[:, None] + 0.004 * pupil[:, None]
        nrm = unit(p)
        k = k * (1 - 0.80 * sstep(nrm @ up, 0.12, 0.62))[:, None]   # (in the shade of the upper lid)
        fl = np.einsum("ij,ij->i", np.cross(p[tt[:, 1]] - p[tt[:, 0]], p[tt[:, 2]] - p[tt[:, 0]]), p[tt[:, 0]]).mean() < 0
        ep.append((p + at, nrm, tt[:, ::-1] if fl else tt, k, rigid(len(p), "eye." + s), eye_m))
        for ga, gu, gr in ((-0.18 * sg, 0.30, 0.085),):   # (the sky's window above, a small one below: the same side of both eyes)
            d = unit(gz + ac * ga + up * gu)
            q, tq, _ = sphere_cap(EYE_R * HS + 0.00025, gr, 2, 12, d, ac, up)
            fl = np.einsum("ij,ij->i", np.cross(q[tq[:, 1]] - q[tq[:, 0]], q[tq[:, 2]] - q[tq[:, 0]]), q[tq[:, 0]]).mean() < 0
            gp.append((q + at, unit(q), tq[:, ::-1] if fl else tq, rigid(len(q), "head")))
        lp.append(lid(at, gz, ac, up, s, lid_hair))
    g.mesh("Eyes", g.joined(ep))
    for name, stuff, mat in (("Glint", gp, glint_m),):
        o, V_, N_, T_, J_, W_, C_ = 0, [], [], [], [], [], []
        for q in stuff:
            V_.append(q[0]); N_.append(q[1]); T_.append(q[2] + o); J_.append(q[3][0]); W_.append(q[3][1]); C_.append(q[4] if len(q) > 4 else np.ones((len(q[0]), 3))); o += len(q[0])
        V_ = np.concatenate(V_)
        g.mesh(name, [g.prim(V_, np.concatenate(N_), np.concatenate(T_), np.concatenate(C_), (np.concatenate(J_), np.concatenate(W_)), mat)])
    g.mesh("Lids", g.joined([(*q[:3], q[4], q[3], skin_m, np.zeros((len(q[0]), 2))) for q in lp]))   # (apart: simplified for a phone, a shut lid lets the eye through)
    g.mesh("Akita", g.joined(skin))
    whiskers(g, hv, ht)
    add_clips(g)
    # (what contracts/animals.json holds against the photographs, measured off what was built: tools/animal.py)
    # (as a lens 0.8 m before him sees them, as the photographs were taken: what is nearer it looks larger, and the eyes are nearer than the cheeks)
    seen = lambda y, x: np.abs(y) / (0.8 + HC[0] - x)
    q = P[(np.abs(P[:, 2] - HC[2]) < 0.045 * HS) & src_head(P)]
    wide = 2 * float(np.percentile(seen(q[:, 1], q[:, 0]), 98))
    eye_x, eye_y = HC[0] + EYE[0] * HS, EYE[1] * HS
    across = lambda y, x: 2 * float(seen(y, x)) / wide
    g.j["asset"]["extras"] = {"measures": {k: round(float(q), 3) for k, q in {
        "eyes apart / head width": across(eye_y, eye_x), "nose width / head width": across(np.ptp(nv[:, 1]) / 2, nv[:, 0].mean()),
        "mouth corner / eye's outer corner": LIP_SIDE / (EYE[1] + LID_W * ACROSS[1]),
        "hollow of the cheek / head width": hollow()}.items()}}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    g.write(OUT)
    raw = os.path.getsize(OUT)
    import meshopt
    meshopt.compress(OUT)
    total = sum(g.j["accessors"][p["indices"]]["count"] // 3 for m in g.j["meshes"] for p in m["primitives"])
    print(f"wrote {OUT}: {raw / 1024:.0f} kB, {os.path.getsize(OUT) / 1024:.0f} kB compressed; {total} triangles, {len(allt)} of them coat")
    print(f"  on a phone: {total - lean_index(tris, len(P))} triangles")


def mouth_line(g, hv, ht):
    """The dark skin that shows through the short hair of the lips: down from the nose, then out along the lips' edge to
    either side, falling as it goes back (a dog's closed mouth, never a smile)."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons(hv.tolist(), ht.tolist())
    O = np.array([0.045, 0, -0.028])
    def at(yaw, pitch):
        d = np.array([math.cos(yaw) * math.cos(pitch), math.sin(yaw) * math.cos(pitch), math.sin(pitch)])
        p = bvh.ray_cast(Vector(HC + O * HS + d * 0.12), Vector(-d))
        return np.array(p[0]), np.array(p[1])
    lines = [([at(0, math.radians(a)) for a in np.linspace(10, 0.5, 6)], 0.00095, 0.00080)]
    V, N, T = [], [], []
    for pts, w0, w1 in lines:
        P, m = np.array([q[0] for q in pts]), unit(np.array([q[1] for q in pts]))
        way = np.gradient(P, axis=0)
        side = unit(np.cross(m, way)) * np.linspace(w0, w1, len(P))[:, None]
        o = len(V)
        for i in range(len(P)):
            for k in (-1, 1):
                V.append(P[i] + m[i] * 0.0021 + side[i] * k); N.append(m[i])
            if i:
                a = o + 2 * i
                f = [(a - 2, a - 1, a + 1), (a - 2, a + 1, a)]
                fn = np.cross(V[f[0][1]] - V[f[0][0]], V[f[0][2]] - V[f[0][0]])
                T += f if fn @ m[i] > 0 else [q[::-1] for q in f]
    V = np.array(V)
    g.mesh("Lips", [g.prim(V, np.array(N), np.array(T), np.tile(LIP * 0.8, (len(V), 1)), rigid(len(V), "head"), g.material("Lips", 0.7))])


def lid(at, gz, ac, up, s, hair):
    """The upper lid: a leaf of a slightly larger ball, open under the brow; its bone turns it down over the eye."""
    sg = 1 if s == "L" else -1
    r = EYE_R * HS + 0.0009
    rows, cols = 7, 14
    P, C = [], []
    for i in range(rows):
        lat = math.radians((-40, -27, -22, -4, 16, 40, 66)[i])    # (shut: from under the lower lid's edge to well under the brow)
        for k in range(cols):
            lon = math.radians(-64 + 128 * k / (cols - 1))
            lt = lat * (1 - 0.35 * (lon / math.radians(64)) ** 2) if i == 0 else lat
            P.append(r * (math.cos(lt) * (gz * math.cos(lon) + ac * math.sin(lon)) + up * math.sin(lt)))
            C.append(DARK if i < 2 else hair * (0.74, 0.70, 0.66) * (0.80, 1.0, 1.0, 1.0, 1.0)[i - 2])
    P = np.array(P)
    n = unit(unit(P) + gz * 1.6)   # (flatter to the light than the ball it slides on)
    T = []
    for i in range(rows - 1):
        for k in range(cols - 1):
            a, b, c, d = i * cols + k, i * cols + k + 1, (i + 1) * cols + k, (i + 1) * cols + k + 1
            T += [(a, b, d), (a, d, c)]
    T = np.array(T)
    if np.einsum("ij,ij->i", np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), P[T[:, 0]]).mean() < 0:
        T = T[:, ::-1]
    # as built it is shut; bound open: turned up LID_OPEN about the line across the eye
    q = turn(ac * sg, -LID_OPEN * sg)
    if (rotate(q, gz) @ up) < 0:
        q = turn(ac * sg, LID_OPEN * sg)
    return rotate(q, P) + at, rotate(q, n), T, rigid(len(P), "lid." + s), np.array(C)


LID_OPEN = math.radians(70)


def teeth(mat):
    """A pup's milk teeth, needles: four fangs and the small ones between, the upper in the skull and the lower in the jaw."""
    V, N, T, C, J = [], [], [], [], []
    for up in (1, -1):
        for y, x, ln, r_ in [(q * 0.0088, 0.0640, 0.0052, 0.00125) for q in (-1, 1)] + [(q * 0.0026, 0.0690 - 0.10 * abs(q * 0.0026), 0.0021, 0.0010) for q in (-2.5, -1.5, -0.5, 0.5, 1.5, 2.5)]:
            x -= 0.003 * (up < 0)
            y *= 1 if up > 0 else 0.90
            z = float(lip_line(x)) + (0.0030 if up > 0 else -0.0024)
            o = len(V)
            tip = np.array([x + 0.0004, y, z - up * ln * (1 if up > 0 else 0.85)])
            for k in range(6):
                a = TAU * k / 6
                V.append((x + r_ * math.cos(a), y + r_ * math.sin(a), z)); N.append((math.cos(a), math.sin(a), 0))
            V.append(tip); N.append((0.3, 0, -up))
            T += [(o + k, o + (k + 1) % 6, o + 6)[::(-1 if up > 0 else 1)] for k in range(6)]
            C += [(0.62, 0.52, 0.42)] * 6 + [(0.86, 0.81, 0.70)]
            J += ["head" if up > 0 else "jaw"] * 7
    idx, w = np.zeros((len(V), 4), int), np.zeros((len(V), 4))
    idx[:, 0], w[:, 0] = [BI[q] for q in J], 1
    return shut(np.array(V) * HS + HC, (idx, w)), unit(np.array(N, float)), np.array(T), np.array(C), (idx, w), mat


def tongue_skin(v):
    """Its root lies in the jaw; from the middle on it bends."""
    x = (v[:, 0] - HC[0]) / HS
    a, b = sstep(x, 0.026, 0.042), sstep(x, 0.0530, 0.0620)
    idx, w = np.zeros((len(v), 4), int), np.zeros((len(v), 4))
    idx[:, :3] = BI["jaw"], BI["tongue"], BI["tongue_tip"]
    w[:, 0], w[:, 1], w[:, 2] = 1 - a, a * (1 - b), a * b
    return idx, w


def tongue(mat):
    rows, cols = 15, 7
    P, C = [], []
    for i in range(rows):
        u = i / (rows - 1)
        x, w = 0.012 + 0.0530 * u, 0.0136 * (0.86 + 0.14 * u) * math.sqrt(max(0.02, 1 - max(0, (u - 0.72) / 0.29) ** 2.4))
        for k in range(cols):
            q = 2 * k / (cols - 1) - 1
            P.append((x, q * w, float(lip_line(x)) - 0.0032 + 0.0050 * math.sin(math.pi * min(1, u * 1.12)) + 0.0012 * q * q - 0.0009 * math.exp(-(q / 0.22) ** 2)))   # (a groove down its middle, its edges a little up)
            C.append(np.array([0.74, 0.27, 0.285]) * (0.60 + 0.40 * u) * (1 - 0.16 * math.exp(-(q / 0.2) ** 2)))
    P = np.array(P) * HS + HC
    T = []
    for i in range(rows - 1):
        for k in range(cols - 1):
            a, b, c, d = i * cols + k, i * cols + k + 1, (i + 1) * cols + k, (i + 1) * cols + k + 1
            T += [(a, d, b), (a, c, d)]
    T = np.array(T)
    n = normals(P, T)
    if n[:, 2].mean() < 0:
        T, n = T[:, ::-1], -n
    under = P - n * 0.0022
    V = np.concatenate([P, under])
    k = len(P)
    edge = [i * cols for i in range(rows)] + [(rows - 1) * cols + q for q in range(1, cols)] + [i * cols + cols - 1 for i in range(rows - 2, -1, -1)]
    rim = [x for a, b in zip(edge, edge[1:]) for x in ((a, a + k, b + k), (a, b + k, b))]
    TT = np.concatenate([T, T[:, ::-1] + k, np.array(rim)[:, ::-1]])
    V = shut(V, tongue_skin(V))
    return V, normals(V, TT), TT, np.concatenate([np.array(C), np.array(C) * 0.8]), tongue_skin(V), mat


def whiskers(g, hv, ht):
    """Each a tapered tube of rings of three from its own root on the lips' pads (companion.js thin() draws them)."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons(hv.tolist(), ht.tolist())
    rng = np.random.default_rng(19)
    V, T = [], []
    for side in (-1, 1):
        for row in range(3):
            for j in range(4):
                o = HC + np.array((0.074 - j * 0.0065 + row * 0.001, side * 0.06, -0.0235 - row * 0.0045)) * HS
                hit = bvh.ray_cast(Vector(o), Vector((0, -side, 0)))[0]
                if hit is None:
                    continue
                root, ln, start = np.array(hit), (0.030 + 0.004 * j) * rng.uniform(0.8, 1.1), len(V)
                for k in range(5):
                    u = k / 4
                    mid = root + np.array((-0.45 * u * ln, side * u * ln * 0.85, ((1 - row) * 0.10 * u - 0.22 * u * u) * ln))
                    r = 0.00017 * (1 - u) + 0.00002
                    for i in range(3):
                        a = 2 * math.pi * i / 3
                        V.append(mid + (r * math.cos(a), 0, r * math.sin(a)))
                        if k:
                            q, m = start + k * 3, (i + 1) % 3
                            f = [(q - 3 + i, q + i, q + m), (q - 3 + i, q + m, q - 3 + m)]
                            T += f if side == 1 else [c[::-1] for c in f]
    V, T = np.array(V), np.array(T)
    g.mesh("Muzzle whiskers", [g.prim(V, normals(V, T), T, np.tile((0.55, 0.50, 0.45), (len(V), 1)), rigid(len(V), "head"), g.material("Whisker keratin", 0.6))])


def lean_index(tris, count):
    """A phone's: four layers of the coat over the same vertices, and the skin simplified by pipeline/lod_index.mjs."""
    import subprocess
    path = OUT.replace(".glb", ".lod.json")
    subprocess.run(["node", os.path.join(ROOT, "pipeline", "lod_index.mjs"), OUT, path, "Akita:0:0.45"], check=True)
    out = json.load(open(path))
    I = np.concatenate([q for k, q in tris if k in (3, 5, 8, SHELLS)]).astype(np.uint16 if count < 65536 else np.uint32).ravel()
    out["parts"]["Guard hairs:0"] = {"vertices": count, "triangles": len(I) // 3, "of": sum(len(q) for _, q in tris), "bits": I.itemsize * 8, "index": base64.b64encode(I.tobytes()).decode()}
    with open(path, "w") as f:
        json.dump(out, f)
    return sum(p["of"] - p["triangles"] for p in out["parts"].values())


# ------------------------------------------------------------------ turns (quaternions x y z w)
def turn(axis, a):
    axis = unit(np.asarray(axis, float))
    return np.array([*(axis * math.sin(a / 2)), math.cos(a / 2)])


def qmul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])


def rotate(q, p):
    p = np.asarray(p, float)
    u, w = np.asarray(q[:3]), q[3]
    return p + 2 * np.cross(np.broadcast_to(u, p.shape), np.cross(np.broadcast_to(u, p.shape), p) + w * p)


# ------------------------------------------------------------------ how he moves
FPS = 30
# m/s over the ground and one stride's seconds: short legs, quick steps
WALK_SPEED, WALK_T = 0.62, 0.40
TROT_SPEED, TROT_T = 1.55, 0.2667
RUN_SPEED, RUN_T = 3.4, 0.2667
rad = math.radians
yaw_ = lambda a: turn((0, 0, 1), a)            # to his left
nod_ = lambda a: turn((0, -1, 0), a)           # nose up
roll_ = lambda a: turn((1, 0, 0), a)           # his left side up (his head tipped to his right)
inv = lambda q: np.array([-q[0], -q[1], -q[2], q[3]])
ID = np.array([0, 0, 0, 1.0])
TOE_F, TOE_H = np.array([0.026, 0, -0.030]), np.array([0.043, 0, -0.060])   # (from the wrist and the hock to under the toes, standing)


def many(*qs):
    out = ID
    for q in qs:
        out = qmul(out, q)
    return out


def arc(a, b):
    """The shortest turn from one direction to another."""
    a, b = unit(np.asarray(a, float)), unit(np.asarray(b, float))
    q = np.array([*np.cross(a, b), 1 + a @ b])
    return q / np.linalg.norm(q)


def two_bones(root, target, l1, l2, pole):
    d = target - root
    L = np.linalg.norm(d)
    far = min(max(L, abs(l1 - l2) + 1e-4), l1 + l2 - 1e-4)
    d = d / max(L, 1e-9)
    p = unit(pole - (pole @ d) * d)
    c = (l1 * l1 + far * far - l2 * l2) / (2 * l1 * far)
    knee = root + l1 * (c * d + math.sqrt(max(0.0, 1 - c * c)) * p)
    return knee, root + far * d, L - far


def pose(root=(0, 0, 0), hips=(0, 0, 0), spine=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), tail=(0, 0), wag=0.0, wag2=None, fore=None, hind=None, fore_foot=(0, 0), hind_foot=(0, 0),
         fore_pole=(-1, 0, 0.05), hind_pole=(1, 0, 0.35), splay=(0.0, 0.0), ears=(0, 0), ear_out=(0, 0), lids=None, brow=0.0, eyes=(0, 0), jaw=None, tongue=0.0, cheek=0.0):
    """One frame. hips, spine, neck, head: (yaw to his left, nose up, left side up), each over the bone before it, degrees.
    root: the hips' move, metres. fore, hind: each paw's (forward, left, up) from where it stands, left then right; None:
    it stands. fore_foot, hind_foot: each foot's own turn, degrees, toes up. ears: each one's lean forward; ear_out: outward,
    degrees. lids: 0 open .. 1 shut. jaw: degrees open, None: left to the page. tail: (the root's lift, the curl's), degrees."""
    fore, hind = fore or ((0, 0, 0),) * 2, hind or ((0, 0, 0),) * 2
    e = lambda t: many(yaw_(rad(t[0])), nod_(rad(t[1])), roll_(rad(t[2])))
    q = {"hips": e(hips), "spine": e(spine), "neck": e(neck), "head": e(head)}
    w, at = {}, {}
    for b in ("hips", "spine", "neck", "head"):
        p = PARENT[b]
        w[b] = q[b] if p is None else qmul(w[p], q[b])
        at[b] = JOINT[b] + np.array(root, float) if p is None else at[p] + rotate(w[p], JOINT[b] - JOINT[p])
    wag2 = wag if wag2 is None else wag2
    q["tail1"] = many(yaw_(rad(wag)), nod_(rad(-tail[0])))
    q["tail2"] = many(yaw_(rad(wag2 * 0.7)), nod_(rad(-tail[1] * 0.6)))
    q["tail3"] = many(yaw_(rad(wag2 * 0.6)), nod_(rad(-tail[1] * 0.6)))
    miss = 0.0
    for i, s in enumerate("LR"):
        for (a, b, c), carrier, TOE, off, turn_, pole in ((("upper_f.", "lower_f.", "paw_f."), "spine", TOE_F, fore[i], fore_foot[i], fore_pole), (("thigh.", "shank.", "foot."), "hips", TOE_H, hind[i], hind_foot[i], hind_pole)):
            A, B, C = JOINT[a + s], JOINT[b + s], JOINT[c + s]
            start = at[carrier] + rotate(w[carrier], A - JOINT[carrier])
            sp = yaw_(rad(splay[i]) if a == "thigh." else 0.0)
            foot = qmul(sp, nod_(rad(turn_)))
            toe = C + TOE + np.array(off, float)
            end = toe - rotate(foot, TOE)
            knee, end, short = two_bones(start, end, np.linalg.norm(B - A), np.linalg.norm(C - B), rotate(sp, unit(np.array(pole, float))))
            if off[2] <= 1e-4:
                miss = max(miss, short)
            qa, qb = arc(B - A, knee - start), arc(C - B, end - knee)
            q[a + s], q[b + s], q[c + s] = qmul(inv(w[carrier]), qa), qmul(inv(qa), qb), qmul(inv(qb), foot)
        g = 1 if s == "L" else -1
        q["ear." + s] = many(turn(EAR_SIDE * (1, g, 1), rad(ears[i]) * (1 if rotate(turn(EAR_SIDE * (1, g, 1), 0.1), EAR_UP * (1, g, 1))[0] > EAR_UP[0] else -1)), roll_(-g * rad(ear_out[i])))
        q["eye." + s] = many(yaw_(rad(eyes[0])), nod_(rad(eyes[1])))
        if lids is not None:
            gz, ac = GAZE * (1, g, 1), ACROSS * (1, g, 1)
            sg = -1 if rotate(turn(ac, 0.1), gz)[2] > gz[2] else 1
            q["lid." + s] = turn(ac, sg * LID_OPEN * min(1.0, lids))
    m = {"hips": np.array(root, float)}
    for s in "LR":
        m["brow." + s] = np.array([0.0005, 0, 0.0042]) * brow
        m["cheek." + s] = np.array([0, 0, 0.0050]) * cheek
    if jaw is not None:
        q["jaw"] = nod_(rad(-jaw))
        q["tongue"] = nod_(rad(-tongue))
    return q, m, miss


def step(u, duty, sweep, lift):
    """A paw's (forward, up) through one stride: on the ground going back at the clip's speed, then lifted and thrown forward."""
    u %= 1.0
    if u < duty:
        return sweep * (0.5 - u / duty), 0.0
    k = (u - duty) / (1 - duty)
    e = k * k * (3 - 2 * k)
    return sweep * (-0.5 + e), lift * math.sin(math.pi * k) ** 1.1


def roll_off(u, duty, down, up):
    """A foot's own turn through the stride, degrees: it leaves the ground heel first and comes down toes up."""
    u %= 1.0
    if u < duty:
        return -down * max(0.0, u / duty - 0.62) / 0.38
    k = (u - duty) / (1 - duty)
    return -down * (1 - k) ** 1.5 + up * math.sin(math.pi * k)


def late(x, hz, damp, dt=1 / FPS, loop=True):
    """What hangs from x and follows it: a damped spring, run round the loop until it has settled."""
    x, w = np.asarray(x, float), 2 * math.pi * hz
    p, v, out, sub = x[0], 0.0, np.zeros(len(x)), 16
    for r in range(14 if loop else 1):
        for i in range(len(x)):
            a, b = x[i - 1] if (i or loop) else x[0], x[i]
            for k in range(sub):
                t = a + (b - a) * (k + 1) / sub
                v += (w * w * (t - p) - 2 * damp * w * v) * dt / sub
                p += v * dt / sub
            out[i] = p
    return out


def gait(T, speed, duty, phases, lift, drop, bob, sway, rump, rock, head, beats=2, bob_at=0.0, rock_at=0.0, flex=0.0, ear=9.0, fore_at=0.0, narrow=0.010):
    """phases: LF RF LH RH. bob: the trunk's rise, metres; sway: its shift over the paws that carry him; rump: how far his
    behind swings and rolls, degrees; flex: how far the back bends and stretches (a gallop's)."""
    n = int(round(T * FPS * 2))    # (keys at 60 a second: a stride is a quarter of a second)
    U = np.arange(n) / n
    W = 2 * math.pi * U
    z = bob * np.cos(beats * W - bob_at)
    follow = late(z, 4.2, 0.28, dt=T / n)
    slack = (z - follow) / max(bob, 1e-6)
    tail = late(rump * np.sin(W + 0.9), 3.0, 0.3, dt=T / n)
    out = []
    for i, u in enumerate(U):
        w = W[i]
        f = [step(u + phases[k], duty, speed * T * duty, lift * (1.0 if k < 2 else 0.85)) for k in range(4)]
        sw = math.sin(w)
        fx = flex * math.sin(w * beats + rock_at)
        r = rock * math.sin(beats * w + rock_at)
        side = [(f[k][0] + (fore_at if k < 2 else -0.004), -narrow * (1 if k % 2 == 0 else -1), f[k][1]) for k in range(4)]
        out.append(pose(root=(0, sway * sw, -drop + z[i]), hips=(rump * sw, r - fx * 0.5, rump * 0.75 * math.cos(w)), spine=(-1.7 * rump * sw, fx, -1.4 * rump * math.cos(w)),
                        neck=(0.55 * rump * sw, -fx * 0.4 - head * math.sin(beats * w + 1.0), rump * 0.35 * math.cos(w)), head=(0.2 * rump * sw, -r * 0.6 + head * 0.9 * math.sin(beats * w + 1.9) - 2, 0.25 * rump * math.cos(w)),
                        tail=(3 * slack[i], 7 * slack[i]), wag=tail[i] * 1.4, wag2=tail[i - 2] * 1.6, fore=side[:2], hind=side[2:],
                        fore_foot=[roll_off(u + phases[k], duty, 38, 14) for k in (0, 1)], hind_foot=[roll_off(u + phases[k], duty, 34, 10) for k in (2, 3)],
                        ears=[-ear * slack[i] - ear * 0.4, -ear * slack[(i - 1) % n] - ear * 0.4], ear_out=[ear * 0.35 * slack[i]] * 2, cheek=1.0 * slack[i]))
    return out, T


def acted(T, f, loop=True):
    """A clip played as a scene: f(t in seconds) -> the pose's arguments; ears, cheeks and tail follow his head's fall and turn."""
    n = int(round(T * FPS))
    A = [f(i / FPS) for i in range(n + (0 if loop else 1))]
    g = lambda k, j: np.array([a.get(k, (0, 0, 0))[j] for a in A], float)
    turn_, nod, up = g("hips", 0) + g("spine", 0) + g("neck", 0) + g("head", 0), g("neck", 1) + g("head", 1) + g("hips", 1) + g("spine", 1), g("root", 2) * 900
    tilt = g("head", 2) + g("neck", 2) + g("spine", 2) + g("hips", 2)
    s1, s2 = (nod + up) - late(nod + up, 4.0, 0.35, loop=loop), tilt - late(tilt, 4.5, 0.3, loop=loop)
    out = []
    for i, a in enumerate(A):
        e, o = a.get("ears", (0, 0)), a.get("ear_out", (0, 0))
        a["ears"] = (e[0] - 0.9 * s1[i], e[1] - 0.9 * s1[i])
        a["ear_out"] = tuple(np.clip((o[0] + 0.5 * s2[i], o[1] - 0.5 * s2[i]), -13, 16))   # (further, and the scalp tears)
        a["cheek"] = a.get("cheek", 0) + float(np.clip(0.06 * s1[i], -1, 1))
        out.append(pose(**a))
    return out, T


ease = lambda t, a, b: float(sstep(t, a, b))
hump = lambda t, a, b, c, d: ease(t, a, b) * (1 - ease(t, c, d))
blink = lambda t, *at: max([0.0] + [max(0.0, 1 - abs(t - a) / 0.085) ** 0.7 for a in at])
TAU = 2 * math.pi


def a_idle(t, T=5.0):
    """He stands, and is ten weeks old: he breathes fast, looks about, an ear hears something, his weight goes over."""
    br = math.sin(TAU * t * 6 / T)
    look = 13 * hump(t, 1.0, 1.35, 2.5, 2.9) - 9 * hump(t, 3.3, 3.6, 4.3, 4.7)
    sh = math.sin(TAU * t / T)
    w = 0.35 + 0.65 * hump(t, 0.9, 1.3, 3.0, 3.6)
    wg = math.sin(TAU * t * 11 / T) * w
    return dict(root=(0, 0.0045 * sh, -0.009 + 0.0012 * br), hips=(1.8 * wg, 0.4 * br, 1.2 * sh), spine=(-1.8 * wg, -0.5 * br, -1.2 * sh), neck=(look * 0.4, 1.0 * br - 2, 0), head=(look * 0.6, -2 + 1.5 * hump(t, 1.0, 1.4, 2.5, 2.9), 5 * hump(t, 1.3, 1.6, 2.4, 2.8)),
                wag=17 * wg, wag2=20 * math.sin(TAU * t * 11 / T - 0.7) * w, ears=(6 * hump(t, 1.0, 1.15, 2.4, 2.7) - 14 * blink(t, 3.4, 3.62), 6 * hump(t, 1.0, 1.15, 2.4, 2.7)),
                lids=blink(t, 0.6, 2.75, 4.5, 4.75), eyes=(8 * hump(t, 0.85, 0.95, 1.5, 1.9) - 7 * hump(t, 3.15, 3.25, 3.7, 4.0), 0), brow=0.8 * hump(t, 1.0, 1.2, 2.4, 2.7))


SIT = dict(root=(-0.006, -0.004, -0.1175), fore=((-0.022, -0.006, 0), (-0.020, 0.008, 0)), hind=((0.098, 0.022, 0.0), (0.112, -0.034, 0.0)), hind_foot=(52, 50), splay=(16, -34), hind_pole=(0.6, 0, 1.0), tail=(-12, 8))


def a_sit(t, T=4.8):
    """Down on his behind and over on one hip, the other leg stuck out, as a puppy sits; his head corrects for it."""
    br, sl = math.sin(TAU * t * 5 / T), math.sin(TAU * t / T)
    wg = math.sin(TAU * t * 9 / T) * hump(t, 0.8, 1.2, 2.6, 3.2)
    return dict(SIT, hips=(3 + 2 * wg, 37 + 0.6 * br, -9 + 0.8 * sl), spine=(-2 - 2 * wg, -6, 5), neck=(3, -14 + 0.8 * br, 3), head=(2 + 7 * hump(t, 2.8, 3.1, 4.0, 4.5), -14 - 1.5 * sl, 2 + 2 * sl),
                wag=16 * wg - 8, wag2=14 * wg, lids=blink(t, 0.9, 2.7, 3.9), eyes=(6 * hump(t, 2.65, 2.75, 3.2, 3.5), 3), brow=0.5 + 0.4 * hump(t, 2.8, 3.0, 4.0, 4.4), ears=(2, -2))


def a_tilt(t, T=2.6):
    """What was that? His head goes over to one side, and then to the other."""
    k = 25 * hump(t, 0.12, 0.34, 1.10, 1.32) - 23 * hump(t, 1.22, 1.46, 2.15, 2.5)
    up = hump(t, 0.05, 0.25, 2.2, 2.55)
    return dict(root=(0.002 * up, 0, -0.009), neck=(-0.12 * k, 3 * up, 0.35 * k), head=(-0.15 * k, 3 * up, 0.65 * k), hips=(0, 0, 0), wag=5 * math.sin(TAU * 2 * t / T), ears=(11 * up, 11 * up), brow=1.0 * up, lids=blink(t, 1.2), eyes=(0, 3 * up))


def a_shake(t, T=1.6):
    """The coat shaken out: it starts at the head and runs down him to the tail, and he shuts his eyes for it."""
    f = 5.6
    env = lambda d: hump(t, 0.10 + d, 0.30 + d, 0.95 + d, 1.28 + d)
    s = lambda d: math.sin(TAU * f * (t - d)) * env(d)
    b = hump(t, 0.02, 0.2, 1.1, 1.45)
    he, sp, hi, ta = s(0), s(0.055), s(0.115), s(0.17)
    return dict(root=(0, 0, -0.009 - 0.014 * b), hips=(2 * hi, 0, 9 * hi), spine=(2 * sp, 0, 11 * sp - 9 * hi), neck=(3 * he, -8 * b, 9 * he - 6 * sp), head=(5 * he, -6 * b, 24 * he - 6 * sp),
                wag=26 * ta, wag2=34 * s(0.21), lids=b, ear_out=(10 * he, -10 * he), cheek=0.8 * he,
                fore=((0, 0.012 * b, 0), (0, -0.012 * b, 0)), hind=((0, 0.012 * b, 0), (0, -0.012 * b, 0)))


def a_bow(t, T=2.2):
    """Play with me: down in front, his behind up and going from side to side."""
    b = hump(t, 0.05, 0.32, 1.75, 2.12)
    b += 0.10 * math.sin(TAU * t * 1.6) * hump(t, 0.4, 0.6, 1.5, 1.7)
    wg = math.sin(TAU * 4.4 * t) * hump(t, 0.25, 0.45, 1.7, 2.0)
    return dict(root=(-0.024 * b, 0.010 * wg * b, -0.009 - 0.002 * b), hips=(9 * wg, -29 * b, 6 * wg), spine=(-9 * wg, -7 * b, -6 * wg), neck=(0, 21 * b, 0), head=(4 * math.sin(TAU * 0.8 * t) * b, 17 * b, 7 * hump(t, 0.6, 0.8, 1.3, 1.6)),
                fore=((0.062 * b, 0.018 * b, 0), (0.062 * b, -0.018 * b, 0)), fore_pole=(-1, 0, -0.55 * b + 0.05), tail=(8 * b, -4 * b), wag=30 * wg, wag2=34 * math.sin(TAU * 4.4 * t - 0.8) * hump(t, 0.25, 0.45, 1.7, 2.0),
                ears=(9 * b, 9 * b), brow=b, lids=blink(t, 1.45), eyes=(0, 6 * b))


def a_yawn(t, T=3.0):
    """It begins with his ears, takes the whole head, and ends in a smack and a blink."""
    o = hump(t, 0.35, 1.05, 1.55, 1.95)
    p = hump(t, 0.10, 0.8, 1.6, 2.3)
    smack = 7 * blink(t, 2.22, 2.24) + 5 * blink(t, 2.5)
    return dict(root=(-0.004 * p, 0, -0.010 - 0.004 * p), neck=(0, 7 * p, 0), head=(0, 15 * o - 3 * p, 4 * o), jaw=31 * o + smack, tongue=-3 * o, lids=max(0.95 * hump(t, 0.5, 0.95, 1.75, 2.15), blink(t, 2.6)), ears=(-17 * p, -17 * p), ear_out=(8 * p, 8 * p), brow=0.7 * o,
                cheek=0.5 * o, wag=4 * math.sin(TAU * t * 2 / T), spine=(0, 1.5 * p, 0))


def a_sit_yawn(t, T=3.0):
    """The same yawn, sitting."""
    s, y = a_sit(0.0), a_yawn(t, T)
    p = y["neck"][1] / 7
    s.update({k: y[k] for k in ("jaw", "tongue", "lids", "ears", "ear_out", "brow", "cheek")}, neck=(3, s["neck"][1] + 6 * p, 3), head=(2, s["head"][1] + y["head"][1] * 0.9, 2 + y["head"][2]))
    return s


def a_wag(t, T):
    """Somebody he likes: the tail wags the whole behind."""
    w, l = math.sin(TAU * 4 * t / T), lambda d: math.sin(TAU * 4 * t / T - d)
    return dict(root=(0, 0.007 * w, -0.010 + 0.002 * math.cos(TAU * 8 * t / T)), hips=(10 * w, 0, 5 * w), spine=(-13 * w, 0, -5 * w), neck=(4 * l(0.4), 4, 0), head=(2 * l(0.7), 3, 0), tail=(5, -4), wag=30 * l(0.3), wag2=36 * l(1.1), ears=(-13, -13), ear_out=(5, 5), brow=0.7)


def a_sniff(t, T=1.6):
    """His nose to the ground."""
    s = math.sin(TAU * 5 * t / T)
    k = math.sin(TAU * t / T)
    return dict(root=(-0.004, 0, -0.022), hips=(1.5 * k, -11, 0), spine=(0, -9, 0), neck=(6 * k, -34 + 1.0 * s, 0), head=(4 * k, -6 + 2.0 * s, 0), fore=((0.020, 0.012, 0), (0.012, -0.012, 0)), ears=(5, 5), wag=9 * math.sin(TAU * 3 * t / T), wag2=9 * math.sin(TAU * 3 * t / T - 0.7), tail=(-3, 0), brow=0.2, eyes=(0, -6))


# (the mouth's own clips turn the jaw and the tongue and nothing else, so that they lie over any other: a bark at a run, a
# glove carried at a trot; and a blink, the lids alone)
def mouth_clip(T, f):
    n = int(round(T * FPS)) + 1
    q = [f(i / FPS) for i in range(n)]
    q = [(*a, 0.0, 0.0)[:4] for a in q]
    return {"jaw": np.array([nod_(rad(-a[0])) for a in q]), "tongue": np.array([nod_(rad(-a[1])) for a in q]), "tongue_tip": np.array([nod_(rad(-a[2])) for a in q])}, T, np.array([(a[3], 0, 0.50 * a[3]) for a in q])


MOUTHS = {
    "bark": lambda: mouth_clip(0.3, lambda t: (21 * hump(t, 0.0, 0.07, 0.11, 0.25), -6 * hump(t, 0.0, 0.07, 0.11, 0.25))),
    "pant": lambda: mouth_clip(0.4, lambda t: (16 + 2.5 * math.sin(TAU * t / 0.2), 0.0, 44 + 6 * math.sin(TAU * t / 0.2 - 0.6), 0.0305 + 0.002 * math.sin(TAU * t / 0.2 - 0.6))),
    "carry": lambda: mouth_clip(0.5, lambda t: (14.0, 0.0)),
}


CLIPS = {
    "idle": lambda: acted(5.0, a_idle),
    "walk": lambda: gait(WALK_T, WALK_SPEED, 0.62, (0.5, 0.0, 0.25, 0.75), 0.030, 0.020, 0.0032, 0.0060, 7.0, 0.9, 3.0, ear=8),
    "trot": lambda: gait(TROT_T, TROT_SPEED, 0.40, (0.0, 0.5, 0.5, 0.0), 0.044, 0.026, 0.0095, 0.0045, 6.0, 1.2, 2.6, bob_at=math.pi * 1.55, ear=11),
    "run": lambda: gait(RUN_T, RUN_SPEED, 0.21, (0.50, 0.62, 0.0, 0.10), 0.062, 0.030, 0.017, 0.0030, 3.5, 8.0, 5.0, beats=1, rock_at=0.5, bob_at=TAU * 0.80, flex=13.0, ear=15),
    "sit": lambda: acted(4.8, a_sit),
    "tilt": lambda: acted(2.6, a_tilt, loop=False), "shake": lambda: acted(1.6, a_shake, loop=False), "bow": lambda: acted(2.2, a_bow, loop=False), "yawn": lambda: acted(3.0, a_yawn, loop=False),
    "sit_yawn": lambda: acted(3.0, a_sit_yawn, loop=False), "wag": lambda: acted(0.9333, lambda t: a_wag(t, 0.9333)), "sniff": lambda: acted(1.6, a_sniff),
}
LOOPS = ("idle", "walk", "trot", "run", "sit", "wag", "sniff")


def add_clips(g):
    for name, make in CLIPS.items():
        frames, T = make()
        miss = max(f[2] for f in frames)
        print(f"  clip {name}: {T:.2f} s, {len(frames)} keys" + (f", a leg {miss * 1000:.1f} mm short of the ground" if miss > 5e-4 else ""), flush=True)
        if name in LOOPS:
            frames = frames + frames[:1]
        times = np.linspace(0, T, len(frames))
        turns = {}
        for b in frames[0][0]:
            Q = np.array([f[0][b] for f in frames])
            for i in range(1, len(Q)):
                if Q[i] @ Q[i - 1] < 0:
                    Q[i] = -Q[i]
            turns[b] = Q
        moves = {b: np.array([f[1][b] for f in frames]) for b in frames[0][1]}
        g.clip(name, times, turns, moves)
    for name, make in MOUTHS.items():
        turns, T, out = make()
        g.clip(name, np.linspace(0, T, len(turns["jaw"])), turns, {"tongue": out})
    n = 7
    q = [pose(lids=1 - abs(i / 3 - 1)) [0] for i in range(n)]
    g.clip("blink", np.linspace(0, 0.2, n), {b: np.array([f[b] for f in q]) for b in ("lid.L", "lid.R")}, {})


if __name__ == "__main__":
    build()
