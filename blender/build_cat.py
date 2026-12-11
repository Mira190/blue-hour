"""The calico who keeps to the station's corners: web/assets/animals/calico.glb (web/game/stray.js; docs/STRAY.md).

A street cat of Shibuya: a female Japanese domestic shorthair, calico (white with patches of orange and black; a calico is
nearly always female, the orange and the black being carried on her two X chromosomes), her left ear tipped: a sakura cat,
trapped, spayed and returned, the tip cut straight across as the wards' TNR programmes mark them (city of Kumamoto's
leaflet; Shibuya ward's own 地域猫 programme). The notebook's cat (docs/FINDS.md) is this cat.

Sizes: an adult female domestic cat stands about 23 to 25 cm at the shoulder, about 46 cm from the chest to the rump and
weighs 3 to 4 kg; the tail is about 28 cm (veterinary references: Feline anatomy, Hudson and Hamilton; the breed's
standard for a Japanese Bobtail is not hers: a street cat's tail is long). This one stands 0.24 m at the shoulder, 0.46 m
from breast to rump, and her tail is 0.30 m.

Coat: the patches are where the genes put them, not noise. White from the belly up (the white-spotting gene starts on
the underside and the paws), so the chest, the belly, the legs and paws, the muzzle and chin are white; the colour is
on the back, the flanks' tops, the head's crown and one side of the face, and the tail, in a few large patches with crisp
edges (a patch of orange meets one of black at a line, the X's in each cell lineage), the orange carrying a faint tabby
banding of its own and the black none. Nose leather and the ears' insides pink.

Clips, all on the spot (the page moves her, web/game/companion.js): `idle` (standing, the tail up and its tip moving),
`walk` (a cat's walk, the hind paw landing in the fore's print), `trot`, `sit` (on her haunches, the forelegs straight,
the tail laid round her side) and `eat` (crouched to a dish, the head down, the jaw working). The legs are placed by
inverse kinematics in her sagittal plane (blender/build_dog.py's method), so a paw on the ground stays on it.

    pip install bpy==5.2.3
    python blender/build_cat.py            # -> web/assets/animals/calico.glb (meshopt-compressed) and calico.lod.json
"""
import math
import os
import sys
import tempfile

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sculptkit as sk  # noqa: E402
from build_dog import ik, rot2, add, sub, ang, wrap, step, toe_turn  # noqa: E402  (the planar legs: the dog's method)

OUT = os.path.join(ROOT, "web", "assets", "animals", "calico.glb")
CELL = 0.0042         # resolves the ears' cups, the eyes' sockets and the toes
FPS = 30
WALK_SPEED, WALK_T = 0.62, 0.70      # m/s over the ground, one stride's seconds (a cat's unhurried walk)
TROT_SPEED, TROT_T = 1.5, 0.40
HEAD_AT = (0.205, 0.0, 0.286)        # the middle of her skull, standing
LEG_Y, HIND_Y = 0.034, 0.040

# the joints, standing: (x forward, z up) in her sagittal plane; metres
HIPS = (-0.13, 0.225)
CHEST = (0.09, 0.230)
NECK0, NECK1, NOSE = (0.11, 0.235), (0.18, 0.286), (0.255, 0.278)
TAIL0, TAIL1, TAIL2, TAIL3 = (-0.19, 0.235), (-0.30, 0.270), (-0.37, 0.350), (-0.39, 0.440)
SHOULDER, ELBOW, WRIST = (0.100, 0.205), (0.082, 0.118), (0.104, 0.020)
HIP, STIFLE, HOCK, TOE = (-0.130, 0.205), (-0.080, 0.135), (-0.175, 0.072), (-0.150, 0.012)


def ear(x, y, z):
    """One upright ear in the head's frame (y > 0: her left): a thin triangular cone, its opening forward and a little
    out, a cup inside it. The left ear's tip is cut straight across: the sakura cut."""
    ay = np.abs(y)
    # a frame along the ear: u up it, w across it, d through it (the ear leans out 22 degrees and back 8)
    bx, by, bz = -0.012, 0.024, 0.030
    lo, ba = math.radians(22), math.radians(8)
    px, py, pz = x - bx, ay - by, z - bz
    u = pz * math.cos(lo) + py * math.sin(lo)
    w = py * math.cos(lo) - pz * math.sin(lo)
    d = px * math.cos(ba) + u * math.sin(ba)
    u = u * math.cos(ba) - px * math.sin(ba)
    H = 0.046
    t = np.clip(u / H, 0, 1)
    half = 0.022 * (1 - t) + 0.0016                    # (its half-width, base to tip)
    shell = np.maximum.reduce([np.abs(w) - half, np.abs(d + 0.002 * t) - (0.0075 * (1 - t) + 0.0012), -u, u - H])
    cup = np.maximum.reduce([np.abs(w) - (half - 0.0028), (d + 0.0055) - 0.0052, -(u - 0.004), u - H * 0.92])
    e = np.maximum(shell, -cup)
    # the sakura cut: the left ear's last fifth taken off level
    return np.where(y > 0, np.maximum(e, z - (bz + H * 0.80 * math.cos(lo))), e)


def head():
    pair = sk.mirror_v
    skull = sk.ellipsoid((-0.006, 0, 0.006), (0.040, 0.041, 0.035))
    cheeks = pair(sk.ellipsoid((0.004, 0.024, -0.012), (0.030, 0.024, 0.024)))   # (a female's cheeks: rounded, less jowl than a tom's)
    brow = pair(sk.ellipsoid((0.026, 0.017, 0.016), (0.012, 0.012, 0.007)))
    dome = sk.smooth_union(0.012, skull, cheeks, brow)
    bridge = sk.capsule((0.024, 0, 0.012), (0.046, 0, 0.000), 0.0115, 0.0085)
    pads = pair(sk.ellipsoid((0.040, 0.0105, -0.012), (0.013, 0.0125, 0.0105)))  # (the whisker pads either side under the nose)
    chin = sk.ellipsoid((0.034, 0, -0.025), (0.011, 0.011, 0.0075))
    face = sk.smooth_union(0.007, dome, bridge, pads, chin)
    nose = sk.ellipsoid((0.0505, 0, -0.0025), (0.0055, 0.0075, 0.0050))
    face = sk.smooth_union(0.003, face, nose)
    # the eyes' sockets: the eyeball is its own glass sphere set in them (main: eyes())
    sockets = pair(sk.ellipsoid((0.030, 0.0185, 0.0055), (0.0085, 0.0105, 0.0075)))
    face = sk.subtract(0.002, face, sockets)
    mouth = pair(sk.capsule((0.044, 0.0, -0.0175), (0.030, 0.016, -0.0205), 0.0014, 0.0009))
    face = sk.subtract(0.0015, face, mouth)
    return sk.smooth_union(0.006, face, ear)


def body():
    """The cat standing, as a signed distance field: x forward, y to her left, z up from the ground."""
    L = sk.mirror_v
    chest = sk.ellipsoid((0.065, 0.0, 0.196), (0.082, 0.062, 0.072))
    trunk = sk.capsule((0.050, 0.0, 0.205), (-0.110, 0.0, 0.200), 0.066, 0.064)
    belly = sk.ellipsoid((-0.030, 0.0, 0.165), (0.090, 0.060, 0.052))           # (a spayed female's slack belly flap, low between the legs)
    rump = sk.ellipsoid((-0.130, 0.0, 0.198), (0.072, 0.066, 0.072))
    neck = sk.capsule((0.100, 0.0, 0.228), (0.180, 0.0, 0.276), 0.046, 0.034)
    shoulders = L(sk.ellipsoid((0.090, LEG_Y + 0.004, 0.190), (0.040, 0.026, 0.058)))
    upper_f = L(sk.capsule((0.100, LEG_Y, 0.200), (0.082, LEG_Y, 0.118), 0.027, 0.018))
    lower_f = L(sk.capsule((0.082, LEG_Y, 0.118), (0.104, LEG_Y, 0.024), 0.0170, 0.0130))

    def paw(x, y, fore):
        pad = sk.ellipsoid((x, y, 0.0115), (0.020 if fore else 0.018, 0.0165, 0.0115))
        toes = [sk.ellipsoid((x + 0.016 - abs(i) * 0.004, y + i * 0.0085, 0.0085), (0.0095, 0.0065, 0.0085)) for i in (-1.5, -0.5, 0.5, 1.5)]
        return L(sk.smooth_union(0.003, pad, *toes))
    paws_f = paw(0.108, LEG_Y, True)
    thighs = L(sk.ellipsoid((-0.122, HIND_Y, 0.165), (0.058, 0.033, 0.068)))
    shanks = L(sk.capsule((-0.085, HIND_Y, 0.140), (-0.175, HIND_Y, 0.072), 0.023, 0.014))
    hocks = L(sk.capsule((-0.175, HIND_Y, 0.072), (-0.155, HIND_Y, 0.018), 0.0125, 0.0115))
    paws_h = paw(-0.148, HIND_Y, False)
    tail = sk.path([(TAIL0[0], 0.0, TAIL0[1]), (TAIL1[0], 0.0, TAIL1[1]), (-0.345, 0.0, 0.305), (TAIL2[0], 0.0, TAIL2[1]), (-0.385, 0.0, 0.395), (TAIL3[0], 0.0, TAIL3[1])],
                   [0.019, 0.0145, 0.013, 0.012, 0.0115, 0.010])
    h = head()
    hd = lambda x, y, z: h(x - HEAD_AT[0], y, z - HEAD_AT[2])
    b = sk.smooth_union(0.03, chest, trunk, belly, rump, neck, shoulders, thighs)
    legs = sk.smooth_union(0.012, upper_f, lower_f, paws_f, shanks, hocks, paws_h)
    d = sk.smooth_union(0.016, b, legs)
    d = sk.smooth_union(0.022, d, hd)
    d = sk.smooth_union(0.014, d, tail)
    return d


# ------------------------------------------------------------------ the coat
WHITE = np.array([0.80, 0.78, 0.73])
ORANGE = np.array([0.50, 0.215, 0.062])   # (a calico's red: a warm ginger, deeper than cream)
BLACK = np.array([0.026, 0.023, 0.021])
PINK = np.array([0.62, 0.33, 0.31])

# The patches: (centre (x, y, z), radii, which: 0 orange, 1 black). Laid by hand from photographs of calico street cats:
# a black saddle over the shoulders and back, orange over the rump and haunch, the crown split, orange on her left side of
# the face and black on her right, the tail in two colours along it. Their edges are crisp (a few millimetres): two
# patches meet at a line, as two cell lineages do.
PATCHES = [
    ((0.03, 0.0, 0.275), (0.110, 0.075, 0.065), 1),     # the saddle, over the shoulders and the back
    ((-0.13, 0.03, 0.265), (0.080, 0.070, 0.070), 0),   # the rump and her left haunch
    ((-0.12, -0.05, 0.240), (0.050, 0.045, 0.050), 1),  # her right haunch
    ((-0.04, 0.06, 0.225), (0.050, 0.030, 0.030), 0),   # a splash on her left flank under the saddle
    ((0.205, 0.035, 0.321), (0.040, 0.040, 0.040), 0),  # the crown and left ear, orange
    ((0.205, -0.035, 0.321), (0.040, 0.040, 0.040), 1), # the crown and right ear, black
    ((0.225, 0.028, 0.291), (0.022, 0.018, 0.016), 0),  # round her left eye
    ((0.225, -0.028, 0.291), (0.022, 0.018, 0.016), 1), # round her right eye
    ((-0.26, 0.0, 0.255), (0.07, 0.04, 0.05), 0),       # the tail's root, orange
    ((-0.37, 0.0, 0.37), (0.05, 0.04, 0.10), 1),        # the tail's end, black
]


def coat(v, n):
    """Each vertex's colour (linear RGB), and where the skin is wet (the nose)."""
    s = lambda x, a, b: np.clip((x - a) / (b - a), 0.0, 1.0) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0.0, 1.0))
    x, y, z = v[:, 0], v[:, 1], v[:, 2]
    hx, hy, hz = x - HEAD_AT[0], y, z - HEAD_AT[2]
    on_head = s(x, 0.16, 0.18)
    # which patch, if any: the nearest whose ellipsoid holds the vertex, with a crisp edge
    col = np.zeros((len(v), 3))
    cover = np.zeros(len(v))
    for c, r, which in PATCHES:
        q = np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)
        k = 1 - s(q, 0.93, 1.0)
        take = k > cover
        col[take] = (ORANGE if which == 0 else BLACK)
        cover = np.maximum(cover, k)
    # the white from below: the belly, the chest, the legs, the paws, the muzzle and chin, the throat
    white = np.maximum.reduce([
        s(-n[:, 2], 0.05, 0.45) * (1 - on_head),                          # what faces the ground
        1 - s(z, 0.125, 0.150),                                           # the legs and paws
        s(x, 0.06, 0.12) * (1 - s(z, 0.215, 0.255)) * (1 - on_head),     # the chest and bib
        on_head * s(hx, 0.022, 0.032) * (1 - s(hz, 0.004, 0.010)),       # the muzzle, its pads and the chin
        on_head * (1 - s(hz, -0.020, -0.012)),                            # under the jaw
        on_head * np.exp(-(hy / 0.0045) ** 2) * s(hx, 0.018, 0.030),     # the blaze up the bridge of the nose
    ])
    cover *= 1 - white
    # the orange's own tabby: faint bands across the back, a few centimetres apart (the agouti stripes of the red), none
    # on the black
    band = 0.5 + 0.5 * np.sin((x * 70.0) + 3.0 * np.sin(z * 30.0))
    orange = (col[:, 0] > 0.2)[:, None]
    tint = np.where(orange, 1.0 - 0.16 * band[:, None] * np.array([1.0, 1.15, 1.3]), 1.0)
    c = WHITE * (1 - cover[:, None]) + col * tint * cover[:, None]
    # the nose leather, the ears' insides, the lips' line
    nose = on_head * s(hx, 0.047, 0.051) * (1 - s(np.hypot(hy / 0.0075, (hz + 0.0025) / 0.005), 0.8, 1.1))
    c = c * (1 - nose[:, None]) + PINK * nose[:, None]
    inner = on_head * (hz > 0.030) * s(n[:, 0], 0.25, 0.6) * s(np.abs(hy), 0.020, 0.030) * (hx < 0.004)
    c = c * (1 - 0.75 * inner[:, None]) + PINK * 1.05 * 0.75 * inner[:, None]
    lips = on_head * np.exp(-((hz + 0.019) / 0.0018) ** 2) * s(hx, 0.028, 0.034) * (1 - s(np.abs(hy), 0.012, 0.017))
    c = c * (1 - 0.8 * lips[:, None]) + BLACK * 0.8 * lips[:, None]
    # the paw pads, under the toes: pink
    pads = (z < 0.006) * (n[:, 2] < -0.5)
    c[pads] = PINK * 0.8
    return c, nose


# ------------------------------------------------------------------ the poses
L_UP, L_LO = math.dist(SHOULDER, ELBOW), math.dist(ELBOW, WRIST)
L_TH, L_SH = math.dist(HIP, STIFLE), math.dist(STIFLE, HOCK)
FOOT = sub(TOE, HOCK)


def pose(root=(0.0, 0.0), pitch=0.0, fore=((0, 0), (0, 0)), hind=((0, 0), (0, 0)), foot=(0.0, 0.0), neck=0.0, head=0.0, tail=(0.0, 0.0, 0.0), wag=0.0, head_yaw=0.0, jaw=0.0):
    """One frame: each bone's turn from standing, in the sagittal plane (radians, nose up), and the hips' move.
    tail: the three tail bones' lifts; wag: the tail's swing to her left; jaw: the head's nod for chewing."""
    hips = add(HIPS, root)
    at = lambda j: add(hips, rot2(sub(j, HIPS), pitch))
    out = {"hips": pitch, "spine": pitch, "neck": pitch + neck, "head": pitch + neck + head + jaw,
           "tail1": pitch + tail[0], "tail2": pitch + tail[0] + tail[1], "tail3": pitch + tail[0] + tail[1] + tail[2]}
    for i, side in enumerate("LR"):
        a1, a2 = ik(at(SHOULDER), add(WRIST, fore[i]), L_UP, L_LO, knee_forward=False)
        out["upper_f." + side] = wrap(a1 - ang(sub(ELBOW, SHOULDER)))
        out["lower_f." + side] = wrap(a2 - ang(sub(WRIST, ELBOW)))
        toe = add(TOE, hind[i])
        hock = sub(toe, rot2(FOOT, foot[i]))
        a1, a2 = ik(at(HIP), hock, L_TH, L_SH, knee_forward=True)
        out["thigh." + side] = wrap(a1 - ang(sub(STIFLE, HIP)))
        out["shank." + side] = wrap(a2 - ang(sub(HOCK, STIFLE)))
        out["foot." + side] = foot[i]
    return {"root": root, "turn": out, "wag": wag, "head_yaw": head_yaw}


def clip_gait(T, speed, duty, phases, lift, drop, bob, nod):
    """A cat's walk: lateral sequence (LH, LF, RH, RF), the head held level, the tail up with its tip curved."""
    n = int(round(T * FPS))
    sweep = speed * T * duty
    frames = []
    for f in range(n):
        u = f / n
        lf, rf, lh, rh = (step(u + p, duty, sweep, lift) for p in phases)
        w = 2 * math.pi * u
        frames.append(pose(root=(0.0, -drop + bob * math.cos(2 * w)), pitch=math.radians(0.8) * math.sin(2 * w + 0.6),
                           fore=(lf, rf), hind=(add(lh, (0.01, 0)), add(rh, (0.01, 0))), foot=(toe_turn(u + phases[2], duty, 0.8), toe_turn(u + phases[3], duty, 0.8)),
                           neck=math.radians(nod) * math.sin(2 * w + 1.2) - math.radians(4), head=math.radians(4),
                           tail=(math.radians(18) + math.radians(2) * math.sin(w), math.radians(8), math.radians(-14) + math.radians(6) * math.sin(w + 1.0)),
                           wag=math.radians(4) * math.sin(w)))
    return frames


def clip_idle(T=3.0):
    n = int(round(T * FPS))
    out = []
    for f in range(n):
        w = 2 * math.pi * f / n
        out.append(pose(root=(0.0, -0.004 + 0.0015 * math.sin(w)), pitch=math.radians(0.4) * math.sin(w), neck=math.radians(1.5) * math.sin(w + 0.8),
                        head=math.radians(1.5) * math.sin(w + 1.6),
                        tail=(math.radians(26), math.radians(6), math.radians(-24) + math.radians(14) * math.sin(w)), wag=math.radians(6) * math.sin(w)))
    return out


def clip_sit(T=3.2):
    """On her haunches: the hind legs folded under her, the forelegs straight and together, her head up, the tail laid
    along the ground round her right side to her paws."""
    n = int(round(T * FPS))
    out = []
    P = math.radians(50)
    for f in range(n):
        w = 2 * math.pi * f / n
        br = math.sin(w)   # (breathing, about twenty times a minute at rest: one cycle of this clip is three seconds)
        out.append(pose(root=(-0.010, -0.150 + 0.0012 * br), pitch=P + math.radians(0.6) * br, fore=((-0.030, 0.0), (-0.030, 0.0)), hind=((0.105, 0.0), (0.105, 0.0)),
                        foot=(ang((1.0, -0.05)) - ang(FOOT), ang((1.0, -0.05)) - ang(FOOT)), neck=-math.radians(40) + math.radians(1) * br, head=-math.radians(14),
                        tail=(math.radians(28), math.radians(22), math.radians(18)), wag=-math.radians(55) + math.radians(3) * math.sin(w)))
    return out


def clip_eat(T=1.6):
    """Crouched over a dish: the forelegs bent, the head down to the ground, nodding as she chews."""
    n = int(round(T * FPS))
    out = []
    for f in range(n):
        w = 2 * math.pi * f / n
        out.append(pose(root=(0.0, -0.055), pitch=-math.radians(5), fore=((0.04, 0.0), (0.04, 0.0)), hind=((0.03, 0.0), (0.03, 0.0)),
                        foot=(ang((1.0, -0.2)) - ang(FOOT) + 0.4, ang((1.0, -0.2)) - ang(FOOT) + 0.4),
                        neck=-math.radians(52), head=-math.radians(30), jaw=math.radians(5) * max(0.0, math.sin(3 * w)),
                        tail=(-math.radians(10), math.radians(4), math.radians(10)), wag=math.radians(5) * math.sin(w)))
    return out


CLIPS = {
    "idle": clip_idle,
    # (lateral sequence: the left hind, then the left fore a quarter later, then the right side; the hind lands in the fore's print)
    "walk": lambda: clip_gait(WALK_T, WALK_SPEED, 0.62, (0.25, 0.75, 0.0, 0.5), 0.028, 0.006, 0.0018, 2.0),
    "trot": lambda: clip_gait(TROT_T, TROT_SPEED, 0.45, (0.0, 0.5, 0.5, 0.0), 0.040, 0.012, 0.004, 1.2),
    "sit": clip_sit,
    "eat": clip_eat,
}

BONES = [  # name, head, tail (x, z), y, parent
    ("hips", HIPS, (HIPS[0] + 0.07, HIPS[1]), 0.0, None),
    ("spine", (HIPS[0] + 0.07, HIPS[1]), CHEST, 0.0, "hips"),
    ("neck", NECK0, NECK1, 0.0, "spine"),
    ("head", NECK1, NOSE, 0.0, "neck"),
    ("tail1", TAIL0, TAIL1, 0.0, "hips"),
    ("tail2", TAIL1, TAIL2, 0.0, "tail1"),
    ("tail3", TAIL2, TAIL3, 0.0, "tail2"),
] + [b for side, sg in (("L", 1), ("R", -1)) for b in [
    ("upper_f." + side, SHOULDER, ELBOW, sg * LEG_Y, "spine"),
    ("lower_f." + side, ELBOW, WRIST, sg * LEG_Y, "upper_f." + side),
    ("thigh." + side, HIP, STIFLE, sg * HIND_Y, "hips"),
    ("shank." + side, STIFLE, HOCK, sg * HIND_Y, "thigh." + side),
    ("foot." + side, HOCK, TOE, sg * HIND_Y, "shank." + side),
]]


def eyes(bpy, rig):
    """Her eyes: glass spheres in the sockets, an amber-green iris round a slit pupil (open a little in the dark of a
    lane), the cornea's gloss over it. One mesh, weighted to the head."""
    vs, fs, cs = [], [], []
    R = 0.0094
    for sg in (1, -1):
        c = np.array([HEAD_AT[0] + 0.0275, sg * 0.0182, HEAD_AT[2] + 0.0055])
        look = np.array([0.93, sg * 0.36, 0.0])
        look /= np.linalg.norm(look)
        up = np.array([0.0, 0.0, 1.0])
        side = np.cross(up, look)
        base = len(vs)
        nu, nv = 24, 16
        for j in range(nv + 1):
            th = math.pi * j / nv
            for i in range(nu):
                ph = 2 * math.pi * i / nu
                d = math.cos(th) * look + math.sin(th) * (math.cos(ph) * side + math.sin(ph) * up)
                vs.append(tuple(c + R * d))
                # the iris over the front, the slit pupil in it (tall and narrow), the sclera hidden in the socket
                a, b = float(np.dot(d, side)), float(np.dot(d, up))
                fr = float(np.dot(d, look))
                iris = fr > 0.55
                pupil = iris and abs(a) < 0.07 * (1 - (b / 0.75) ** 2) + 0.012 and abs(b) < 0.75
                rim = fr < 0.62 and iris
                cs.append(BLACK * 0.5 if pupil else (np.array([0.32, 0.30, 0.05]) * (0.7 if rim else 1.0) if iris else np.array([0.20, 0.17, 0.11])))
        for j in range(nv):
            for i in range(nu):
                a, b = base + j * nu + i, base + j * nu + (i + 1) % nu
                c2, d2 = a + nu, b + nu
                fs += [(a, c2, d2), (a, d2, b)]
    me = bpy.data.meshes.new("Eyes")
    me.from_pydata(vs, [], fs)
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    ca = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    ca.data.foreach_set("color", np.c_[np.array(cs), np.ones(len(cs))].ravel())
    ob = bpy.data.objects.new("Eyes", me)
    bpy.context.scene.collection.objects.link(ob)
    mat = bpy.data.materials.new("Cornea")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    attr = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Color"
    mat.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.06   # (wet glass over the iris: it holds a point of the sky)
    me.materials.append(mat)
    ob.vertex_groups.new(name="head").add(list(range(len(vs))), 1, "REPLACE")
    ob.parent = rig
    ob.modifiers.new("Skin", "ARMATURE").object = rig
    return ob


def whiskers(bpy, skin, rig):
    """Twelve whiskers a side from the pads, white, longer than the head is wide (about 6 cm), curving forward and down;
    and a few over each eye. Tubes of rings of three, as companion.js thin() expects."""
    from mathutils import Vector
    rng = np.random.default_rng(2611)
    V, F = [], []

    def strand(root, dirn, length, r0):
        start = len(V)
        for k in range(6):
            t = k / 5
            mid = root + dirn * length * t + Vector((0.006 * t, 0, -0.010 * t * t))
            radius = r0 * (1 - t) + 0.00002
            for i in range(3):
                a = i * 2 * math.pi / 3
                V.append(tuple(mid + Vector((0, radius * math.cos(a), radius * math.sin(a)))))
                if k:
                    q = start + k * 3
                    nn = (i + 1) % 3
                    F.extend([(q - 3 + i, q + i, q + nn), (q - 3 + i, q + nn, q - 3 + nn)])
    for side in (-1, 1):
        for row in range(4):
            for j in range(3):
                x = HEAD_AT[0] + 0.036 + j * 0.0045
                z = HEAD_AT[2] - 0.0085 - row * 0.0028
                hit, root, _, _ = skin.ray_cast(Vector((x, side * 0.06, z)), Vector((0, -side, 0)))
                if not hit:
                    continue
                dirn = Vector((0.25 - 0.1 * j, side * 1.0, -0.12 * row + 0.08)).normalized()
                strand(root, dirn, 0.055 * rng.uniform(0.8, 1.1) * (1 - 0.1 * row), 0.00028)
        for j in range(3):   # (over the eye)
            hit, root, _, _ = skin.ray_cast(Vector((HEAD_AT[0] + 0.025 + j * 0.004, side * 0.06, HEAD_AT[2] + 0.017)), Vector((0, -side, 0)))
            if hit:
                strand(root, Vector((0.3, side * 0.6, 0.75)).normalized(), 0.030, 0.0002)
    me = bpy.data.meshes.new("Vibrissae")
    me.from_pydata(V, [], F)
    me.update()
    ob = bpy.data.objects.new("Whiskers", me)
    bpy.context.scene.collection.objects.link(ob)
    mat = bpy.data.materials.new("Whisker keratin")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.78, 0.76, 0.72, 1)
    bsdf.inputs["Roughness"].default_value = 0.55
    me.materials.append(mat)
    ob.vertex_groups.new(name="head").add(list(range(len(V))), 1, "REPLACE")
    ob.parent = rig
    ob.modifiers.new("Skin", "ARMATURE").object = rig
    return ob


def fur(bpy, skin, rig, v, normal, color):
    """A short coat's guard hairs: cards a centimetre long laid back along the body, so the silhouette is soft and a
    patch's edge is a line of hairs, not a painted border."""
    rng = np.random.default_rng(1980)
    hx = v[:, 0] - HEAD_AT[0]
    face = (hx > 0.02) | ((hx > -0.045) & (v[:, 2] > HEAD_AT[2] + 0.022))   # (the face's and the ears' short fur is the skin's own picture)
    eligible = np.flatnonzero((v[:, 2] > 0.02) & ~face)
    roots = np.sort(rng.choice(eligible, min(9000, len(eligible)), replace=False))
    p, n = v[roots], normal[roots]
    x, y, z = p.T
    flow = np.column_stack((-np.ones_like(x), 0.1 * np.sign(y), -0.35 - 2.0 * (z < 0.15)))
    tail = x < -0.19
    flow[tail] = np.column_stack((-0.3 * np.ones(tail.sum()), np.zeros(tail.sum()), np.ones(tail.sum())))
    flow -= np.sum(flow * n, axis=1)[:, None] * n
    flow /= np.maximum(np.linalg.norm(flow, axis=1)[:, None], 1e-6)
    side = np.cross(flow, n)
    length = (0.008 + 0.004 * (z > 0.15) + 0.004 * tail) * rng.uniform(0.75, 1.2, len(p))
    width = length * rng.uniform(0.09, 0.14, len(p))
    along, across = flow * length[:, None], side * width[:, None]
    base = p - n * 0.0008
    ridge = p + along * 0.45 + n * (length * 0.22)[:, None]
    tip = p + along + n * (length * 0.26)[:, None]
    verts = np.stack([base - across, base + across, ridge, tip], axis=1).reshape(-1, 3)
    faces = (4 * np.arange(len(p))[:, None, None] + np.array([[0, 1, 2], [0, 2, 3], [2, 1, 3]])).reshape(-1, 3)
    me = bpy.data.meshes.new("Outer coat")
    me.from_pydata(verts.tolist(), [], faces.tolist())
    me.update()
    me.polygons.foreach_set("use_smooth", np.ones(len(faces), dtype=bool))
    me.normals_split_custom_set_from_vertices(np.repeat(n, 4, axis=0).tolist())
    rgb = np.minimum(1, color[roots, None, :] * np.array([0.97, 0.99, 1.02, 1.05])[None, :, None]).reshape(-1, 3)
    ca = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    ca.data.foreach_set("color", np.c_[rgb, np.ones(len(rgb))].ravel())
    ob = bpy.data.objects.new("Guard hairs", me)
    bpy.context.scene.collection.objects.link(ob)
    uv = np.tile([[0, 0], [1, 0], [0.5, 0.45], [0.5, 1]], (len(p), 1))
    me.uv_layers.new(name="Locks").data.foreach_set("uv", uv[faces.ravel()].astype(np.float32).ravel())
    hair = skin.data.materials[0].copy()
    hair.name = "Guard coat"
    hair.use_backface_culling = True
    nodes, links = hair.node_tree.nodes, hair.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    from PIL import Image, ImageDraw
    image = Image.new("RGBA", (128, 256), (247, 242, 233, 0))
    draw = ImageDraw.Draw(image)
    for r0 in np.linspace(0.03, 0.97, 13):
        end = rng.uniform(0.7, 1.0)
        def pt(t, sd):
            u = 0.5 + (r0 - 0.5) * (1 - t) + sd * (0.022 * (1 - t / end) + 0.003)
            return (u * 127, (1 - t) * 255)
        steps = np.linspace(0, end, 14)
        draw.polygon([pt(t, -1) for t in steps] + [pt(t, 1) for t in steps[::-1]], fill=(250, 250, 250, 255))
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "guard-hairs.png")
        image.save(path)
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(path)
        tex.image.pack()
    mul = nodes.new("ShaderNodeMixRGB")
    mul.blend_type = "MULTIPLY"
    mul.inputs[0].default_value = 1
    links.new(next(nd for nd in nodes if nd.type == "VERTEX_COLOR").outputs["Color"], mul.inputs[1])
    links.new(tex.outputs["Color"], mul.inputs[2])
    links.new(mul.outputs[0], bsdf.inputs["Base Color"])
    clip = nodes.new("ShaderNodeMath")
    clip.operation = "GREATER_THAN"
    clip.inputs[1].default_value = 0.30
    links.new(tex.outputs["Alpha"], clip.inputs[0])
    links.new(clip.outputs[0], bsdf.inputs["Alpha"])
    me.materials.append(hair)
    groups = [ob.vertex_groups.new(name=g.name) for g in skin.vertex_groups]
    for i, r in enumerate(roots):
        idx = list(range(i * 4, i * 4 + 4))
        for g in skin.data.vertices[int(r)].groups:
            groups[g.group].add(idx, g.weight, "REPLACE")
    ob.parent = rig
    ob.modifiers.new("Skin", "ARMATURE").object = rig
    return ob


def main():
    import bpy
    from mathutils import Matrix, Vector

    print("sculpting ...")
    v, t = sk.mesh(body(), (-0.43, -0.10, -0.01), (0.29, 0.10, 0.47), CELL)
    v = sk.relax(v, t, 0.45, 2)
    v[:, 2] -= v[:, 2].min()   # (her paws on the ground)
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    vn = np.zeros_like(v)
    for k in range(3):
        np.add.at(vn, t[:, k], fn)
    vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
    col, wet = coat(v, vn)
    print(f"  {len(v)} vertices, {len(t)} triangles; {v[:, 2].max():.3f} m to her ears, {v[:, 0].max() - v[:, 0].min():.3f} m long")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new("Calico")
    me.from_pydata(v.tolist(), [], t.tolist())
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    me.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    ob = bpy.data.objects.new("Calico", me)
    bpy.context.scene.collection.objects.link(ob)
    mat = bpy.data.materials.new("Coat")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    attr = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Color"
    mat.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.84
    bsdf.inputs["Metallic"].default_value = 0.0
    me.materials.append(mat)
    nose = mat.copy()
    nose.name = "Nose"
    nose.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.38
    me.materials.append(nose)

    arm = bpy.data.armatures.new("CalicoRig")
    rig = bpy.data.objects.new("CalicoRig", arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, h, tl, y, parent in BONES:
        b = arm.edit_bones.new(name)
        b.head, b.tail = (h[0], y, h[1]), (tl[0], y, tl[1])
        b.roll = 0.0
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    names = [g.name for g in ob.vertex_groups]
    W = np.zeros((len(v), len(BONES)))
    for vert in me.vertices:
        for g in vert.groups:
            W[vert.index, [b[0] for b in BONES].index(names[g.group])] = g.weight
    lost = int((W.sum(1) < 1e-6).sum())
    print(f"  weights: {lost} vertices without a bone")
    if lost > len(v) * 0.01:
        raise SystemExit("the automatic weights failed")
    for j, (name, *_rest) in enumerate(BONES):   # (a side's leg never moved by the other side's bones)
        if name.endswith(".L") or name.endswith(".R"):
            wrong = (v[:, 1] < -0.006) if name.endswith(".L") else (v[:, 1] > 0.006)
            idx = np.nonzero(wrong & (W[:, j] > 0))[0]
            if len(idx):
                ob.vertex_groups[name].remove(idx.tolist())
    hd = np.nonzero(v[:, 0] > HEAD_AT[0] - 0.035 + (0.30 - v[:, 2]) * 0.5)[0]   # (the head one piece: skull, ears, muzzle)
    for g in ob.vertex_groups:
        if g.name != "head":
            g.remove(hd.tolist())
    ob.vertex_groups["head"].add(hd.tolist(), 1.0, "REPLACE")
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.vertex_group_limit_total(limit=4)
    hairs = fur(bpy, ob, rig, v, vn, col)
    wh = whiskers(bpy, ob, rig)
    ey = eyes(bpy, rig)
    me.polygons.foreach_set("material_index", (wet[t].mean(axis=1) > 0.45).astype(np.int32))
    me.color_attributes["Color"].data.foreach_set("color", np.c_[col[t.ravel()], np.ones(t.size)].ravel())

    rest = {b.name: b.matrix_local.to_3x3() for b in arm.bones}
    parent = {b[0]: b[4] for b in BONES}
    rig.animation_data_create()
    roty = lambda a: Matrix.Rotation(-a, 3, "Y")
    rotz = lambda a: Matrix.Rotation(a, 3, "Z")
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
    for cname, make in CLIPS.items():
        frames = make()
        act = bpy.data.actions.new(cname)
        rig.animation_data.action = act
        last = {}
        for f, fr in enumerate(frames + frames[:1]):
            D = {}
            for name, *_r in BONES:
                d = roty(fr["turn"][name])
                if name.startswith("tail"):
                    d = rotz(fr["wag"] * {"tail1": 1.0, "tail2": 1.5, "tail3": 2.0}[name]) @ d
                if name == "head":
                    d = rotz(fr["head_yaw"]) @ d
                D[name] = d
            for name, *_r in BONES:
                pb = rig.pose.bones[name]
                R = rest[name]
                Dp = D[parent[name]] if parent[name] else Matrix.Identity(3)
                q = (R.inverted() @ Dp.inverted() @ D[name] @ R).to_quaternion()
                if name in last and last[name].dot(q) < 0:
                    q.negate()
                last[name] = q.copy()
                pb.rotation_quaternion = q
                pb.keyframe_insert("rotation_quaternion", frame=f)
                if name == "hips":
                    pb.location = R.inverted() @ Vector((fr["root"][0], 0.0, fr["root"][1]))
                    pb.keyframe_insert("location", frame=f)
        rig.animation_data.action = None
        tr = rig.animation_data.nla_tracks.new()
        tr.name = cname
        tr.strips.new(cname, 0, act)
        print(f"  clip {cname}: {len(frames)} frames")
    for pb in rig.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)

    bpy.context.scene.render.fps = FPS
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in (rig, ob, hairs, wh, ey):
        o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_skins=True, export_animations=True,
                              export_animation_mode="NLA_TRACKS", export_optimize_animation_size=True, export_vertex_color="ACTIVE",
                              export_all_vertex_colors=False, export_materials="EXPORT", export_morph=False, export_yup=True)
    raw = os.path.getsize(OUT)
    import meshopt
    meshopt.compress(OUT)
    print(f"wrote {os.path.relpath(OUT, ROOT)}: {raw / 1024:.0f} kB, {os.path.getsize(OUT) / 1024:.0f} kB compressed")
    import subprocess
    subprocess.run(["node", os.path.join(ROOT, "pipeline", "lod_index.mjs"), OUT, OUT.replace(".glb", ".lod.json"), "Calico:0:0.3"], check=True)


if __name__ == "__main__":
    main()
