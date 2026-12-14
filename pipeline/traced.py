"""The paint traced from the orthophoto (cities/<id>/*_paint.json), as one source for what is drawn and what is driven.

The hero level paints it (cities/shibuya/hero.py traced_paint) and the road graph lays the berths it marks
(pipeline/bus_ways.py): both read the same curves and the same berths from here, so the buses stand between the
lines the level paints.
"""
import numpy as np
from shapely.geometry import LineString, Polygon

BUS_W = 2.5          # m: a bus's width (blender/build_vehicles.py), and room beside it to the line
BERTH_CLEAR = 1.4    # m: a berth's line kept this far inside the pool's outline (half a bus, 1.25 m, and a hand)
BERTH_MIN = 11.0     # m: a berth shorter than a bus is none


def smooth(co, k=3):
    """A curve traced as a few points, rounded by cutting its corners (Chaikin): a painted arc, not a polygon."""
    co = np.asarray(co, float)
    for _ in range(k):
        q = [co[0]]
        for a, b in zip(co[:-1], co[1:]):
            q += [a * 0.75 + b * 0.25, a * 0.25 + b * 0.75]
        co = np.vstack(q + [co[-1]])
    return co


def curve(co, chord=0.6):
    """A traced curve as it is painted: rounded, then laid in even chords. The level's paint() drops a piece under
    0.3 m (a sliver a kerb cuts off), and the rounding alone cut the pool's north arc into pieces of a quarter of a
    metre, which left it unpainted (tools/traced_paint_check.py)."""
    P = LineString(smooth(co))
    return np.array([P.interpolate(d).coords[0] for d in np.linspace(0.0, P.length, max(2, int(P.length / chord) + 1))])


def bay_axis(T):
    ax = np.asarray(T["bays"]["axis"], float)
    return ax / np.linalg.norm(ax)


def bay_lines(T, clear=0.6):
    """The bay lines painted inside the pool: along the buses' axis through each traced point, cut to the outline's
    inside `clear` m from it."""
    if not T.get("loop") or not T.get("bays"):
        return []
    inner = Polygon(curve(T["loop"])).buffer(-clear)
    ax = bay_axis(T)
    out = []
    for pt in T["bays"]["at"]:
        pt = np.asarray(pt, float)
        g = LineString([pt - ax * 30, pt + ax * 30]).intersection(inner)
        out += [np.asarray(s.coords) for s in getattr(g, "geoms", [g]) if s.geom_type == "LineString" and s.length > 0.3]
    return out


def berths(T):
    """Where the buses stand in the pool: a line down the middle of each berth, from the end a bus drives in at to the
    end it leaves by, in the order the buses' axis runs (bays.axis points the way they face). The berths are the
    spaces the bay lines part: between each two, and one beyond each outer line as wide as the bays are apart (the
    photograph's three buses at the west exit), each cut to the outline's inside BERTH_CLEAR m from it, and kept where
    a bus's length fits."""
    if not T.get("loop") or not T.get("bays"):
        return []
    ax = bay_axis(T)
    side = np.array([-ax[1], ax[0]])
    at = sorted((np.asarray(p, float) for p in T["bays"]["at"]), key=lambda p: float(p @ side))
    s = [float(p @ side) for p in at]
    gaps = [b - a for a, b in zip(s[:-1], s[1:])]
    w = float(np.median(gaps)) if gaps else BUS_W + 1.5
    mids = [s[0] - w / 2] + [(a + b) / 2 for a, b in zip(s[:-1], s[1:])] + [s[-1] + w / 2]
    along = float(np.mean([p @ ax for p in at]))
    inner = Polygon(curve(T["loop"])).buffer(-BERTH_CLEAR)
    out = []
    for m in mids:
        c = side * m + ax * along
        g = LineString([c - ax * 40, c + ax * 40]).intersection(inner)
        segs = [s for s in getattr(g, "geoms", [g]) if s.geom_type == "LineString"]
        if not segs:
            continue
        seg = max(segs, key=lambda q: q.length)
        if seg.length < BERTH_MIN:
            continue
        co = np.asarray(seg.coords)
        if (co[-1] - co[0]) @ ax < 0:
            co = co[::-1]
        out.append(co)
    return out
