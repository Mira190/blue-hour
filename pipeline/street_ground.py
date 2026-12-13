"""A city's walking ground graded under its streets: each carriageway level across and smooth along.

The game walks and drives on a 5 m grid of the bare-earth survey (game.json "terrain", game_data.py), drawn as two
triangles a cell. A 5 m survey cannot hold an edge: where a street runs along a terrace, a retaining wall, a
station's podium or a railway's embankment, the drop is smeared over the cell next to it, so the carriageway's far
lane climbs a slope of 50 % or more that the street does not have; and on a hillside a street that crosses the slope
tilts with it. From first principles the ground of a street is the street's: level across it from building line to
building line, and along it a line as smooth as the survey allows. So (level()):

  - a street (a road, or a footway wide enough to hold: a pedestrian street) where it lies on the ground, not on a
    deck or over a tunnel, has its level read along it where it is (the weighted median of the grid's nodes round each
    metre of it, the nearest counting most: the terrace the street is on, not the one beside it), then smoothed: a
    running median over 13 m (no spike or pit survives), then a Gaussian of SIGMA_M (a street's grade changes over
    tens of metres, not in a step). The long grade is the survey's own: nothing is terraced along it;
  - every node within its half width and PIN_M of its line is set to that level: a cell past the kerb, so that no
    triangle under the carriageway or the pavement beside it keeps a corner on the bank. Past it, over FEATHER_M, the
    nodes are drawn towards it less and less, so that the difference goes into the building or the bank beside the
    street (where the walls are drawn down to whichever ground is drawn); a node there more than BANK_M off the
    street's level is the bank's own slope or a wall, and stays;
  - a footpath is narrower than a cell and cannot be held level on its own account. Where it runs beside a street at
    the street's level it is the street's pavement and takes its level; elsewhere it keeps its own smoothed profile;
    and it counts for little in a node a street reaches (FOOT_WEIGHT);
  - where several lines meet, the nearest count most. Streets that meet on a hill, each level across, part by their
    grade times the way from the corner: that much disagreement is a junction's and is blended; more is two levels (a
    street under a footbridge, a cutting with stairs down its sides), and the node is left;
  - a pit by a street a node or two wide (a hole in the survey, a trench dug when it flew) is filled to the ground
    round it;
  - inside a hero level's radius, a larger hole the survey carries (a ramp down to a basement the game does not
    have, a dig: a closed hollow of 2 to 4 m) is filled as a membrane over its rim (holes()), after the grading.

Three earlier rules made Sydney's hillside streets worse than surveyed (issue 524), and are gone: half a cell of
pinned ground past the kerb (the outer lane and the pavement rose and fell with the grid's corners, the terraces);
footpaths levelled like streets (three benches down a hillside where there is one street); and every node where two
lines disagreed by 0.4 m left as surveyed (a hole in the grading at each junction on a slope).

Then the ground between the streets (lots()): under and between the buildings of a block the survey carries what its
filter left of them, and every node there that no street holds becomes a membrane stretched from the streets round
it; the buildings of the lots are set down on that ground (rebase(): buildings.json, so stations.py, lobby.py, the
city's own base passes, roofkit.py and pack.py are run after it), and the street lights' roads take the new heights
(night.json).

The survey is kept, as game_data.py wrote it, in cities/<id>/ground_survey.json (not served), and every grading
starts from it: a change to the method needs no rebuild of the city, and a second run writes the same.

It is kept only where it makes the whole map's carriageways more even than the survey (fewer cross-falls of over
15 %, no more creases of over 15 %; see run()). --check holds a map to that (tools/check.sh): the ground graded by
the method as it is now, the roads' cross-falls and creases within their limits map-wide and round the start, and the
floor a graded hero level draws level across too.

Left as they are: the water; a hero level that draws its own ground (docs/HERO.md) unless its entry says "graded":
true (Shibuya's Scramble: its builder drapes the level on game.json's terrain, so it is rebuilt after this, and its
floor exported again, pipeline/hero_floor.py); the ground under a landmark's flat faces near the ground (paving, a
plinth, a planter: within LANDMARK_M of it; a wall's face holds no ground); the ground under a building's part that
stands over it (its clearance); a city's fine patches; any node a street would move more than MAX_MOVE_M (an
underpass, a cutting the data maps on the ground). A line that runs onto such ground fades out over EDGE_M along it;
one that runs beside it (at an embankment's foot) is levelled up to it; towards the water everything fades, and a
shore stays as surveyed. The heights stay to the
decimetre, as game_data.py writes them: in centimetres the game's pack grew by a third for creases of 2 % that no
one feels.

The points of the paths and the props laid on the old ground (within 15 cm of it) are laid on the new, as
refresh_terrain.py does; the viewer's 10 m grid (terrain.json) takes every other node.

    python pipeline/street_ground.py --city shibuya
    python pipeline/street_ground.py --live            # the live cities (cities/index.json less its parked ones)
    python pipeline/street_ground.py --live --measure  # only print how even the streets are
    python pipeline/street_ground.py --live --check
    python pipeline/street_ground.py --live --holes    # every hole the test finds, filled or left
    python pipeline/street_ground.py --city sydney --force   # grade again from the kept survey

game_data.py runs it as its last step, on the grid it has just written. Run it again (--force) after a step that
changes what it leaves alone (landmarks.py, a hero level's entry), then pipeline/pack.py; and after it, for a hero
level marked "graded", blender/build_hero.py, tools/hero_ground_probe.js and pipeline/hero_floor.py.
"""
import argparse
import base64
import json
import os
import zlib

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# half the width of a carriageway by class (m): a street's own width where the data has it (cw), these otherwise
ROAD_HW = {"motorway": 7.0, "trunk": 6.5, "primary": 6.0, "secondary": 5.0, "tertiary": 4.5, "residential": 3.0,
           "unclassified": 3.0, "living_street": 3.0, "service": 2.5}
FOOT_HW = {"pedestrian": 2.5, "footway": 1.0, "path": 1.0, "cycleway": 1.25, "living_street": 3.0}  # (steps are left alone)
STREET_FOOT = ("pedestrian", "living_street")  # the footways wide enough to grade as streets
PIN_M = 5.0          # past the half width, the nodes still set to the street's level: a cell, so that no triangle under
                     # the carriageway or the pavement beside it has a corner left on the bank (with half a cell the
                     # outer lane and the pavement rose and fell with the grid's corners, a scallop every few metres)
FOOT_PIN_M = 3.5     # the same for a footpath (its own half width is a metre)
FEATHER_M = 2.5      # and past that, drawn towards it less and less
SIDE_M = 3.5         # a footpath this far past a street's band, or nearer, may be the street's pavement
AGREE_M = 0.6        # and is, where its own ground is within this of the street's level
FOOT_WEIGHT = 0.05   # a footpath's say in a node a street reaches too
PIT_M = 1.0          # a node this far under the median of the eight round it, by a street, is a pit: filled
BANK_M = 1.5         # a node in that feather further off the street's level is a bank's or a wall's: left
ON_GROUND_M = 0.3    # a line's point within this of the ground lies on it (otherwise a deck, a ramp, a tunnel)
SPANS = 1            # the rule of spans_nothing(), as recorded with the survey: raise it when the rule changes
RAMP = 0.12          # a street's steepest (docs/LEVELS.md: the road standard's 12 %)
CLEAR_M = 2.5        # what a deck stands over, at the least, to be over anything (web/game/decks.js RISE)
LEVEL_M = 8.5        # the data lifts a bridge one level, 6 m: a run higher than that over its ground is a viaduct
DIP_M = 1.5          # ground this far under the line between a run's two ends is a dip the run does span
RAIL_M = 8.0         # a railway within this of a run is under it
SPREAD_M = 0.4       # where the lines that reach a node disagree on its level by more (a street under a footbridge, a
                     # cutting with stairs down its sides, lines at two levels), it is left
JUNCTION_M = 10.0    # (more where the lines are steep: a junction on a hill, see level())
EDGE_M = 12.0        # a line's levelling fades out over this, along it, towards ground left as it is
MAX_MOVE_M = 4.0     # a node a street would move further is left (an underpass, a cutting)
LANDMARK_M = 1.5     # a landmark's flat face this near the ground stands on it: the ground under it stays
PAVING_M = 0.5       # and one this near is the ground there (paving): the nodes a cell round it stay too
MEDIAN_N, SIGMA_M = 13, 5.0  # the smoothing along a line (samples a metre apart)
COVER = 0.4          # the share of a node's cell a landmark's flat faces cover for the node to be the landmark's
HOLE_M = 2.0         # a closed hollow deeper than this under its rim is a hole of the survey's (see holes())
HOLE_NODES = 80      # and this many nodes at most (2000 m2): a larger hollow is the land's shape
VIADUCT_M = 2.5       # a track this far over the lowest ground near it stands on an embankment or a viaduct
VIADUCT_LOOK_M = 20.0 # ... near: within this of it
VIADUCT_SIDE_M = 12.0 # the survey's smear of an embankment reaches this far from a track's middle (the bed's 2.1 m and two cells)
LOT_OPEN_M = 15.0    # ground further than this from every building is open land (a park, a railway's corridor): surveyed
LAST = {}            # the masks of the last lots(), for a tool that asks why a node is as it is
VERSION = 4


def grid(t):
    return np.frombuffer(base64.b64decode(t["data"]), "<i2").reshape(t["ny"], t["nx"]).astype(np.float64) * t["scale"]


def encode(a, scale):
    return base64.b64encode(np.round(a / scale).astype("<i2").tobytes()).decode()


class Ground:
    """The grid as the game walks it: each cell split from its north-east to its south-west corner (nav.js terrain)."""

    def __init__(self, T, x0, y1, cell):
        self.T, self.x0, self.y1, self.cell = T, x0, y1, cell
        self.ny, self.nx = T.shape

    def at(self, x, y):
        T = self.T
        c = np.clip((np.asarray(x) - self.x0) / self.cell, 0, self.nx - 1.001)
        r = np.clip((self.y1 - np.asarray(y)) / self.cell, 0, self.ny - 1.001)
        c0, r0 = c.astype(int), r.astype(int)
        fc, fr = c - c0, r - r0
        a, b, d, e = T[r0, c0], T[r0, c0 + 1], T[r0 + 1, c0], T[r0 + 1, c0 + 1]
        up = fc + fr <= 1
        return np.where(up, a + fc * (b - a) + fr * (d - a), e + (1 - fc) * (d - e) + (1 - fr) * (b - e))

    def street(self, x, y):
        """The level of a street at each (x, y): the weighted median of the 4 x 4 nodes round it, the nearest
        counting most (a node 1.5 m off counts 1/e of one under it), so that a street beside a smeared drop takes the
        terrace it lies on."""
        c = (x - self.x0) / self.cell
        r = (self.y1 - y) / self.cell
        c0, r0 = np.floor(c).astype(int) - 1, np.floor(r).astype(int) - 1
        vals, wts = [], []
        for dr in range(4):
            for dc in range(4):
                rr, cc = np.clip(r0 + dr, 0, self.ny - 1), np.clip(c0 + dc, 0, self.nx - 1)
                d = np.hypot((cc - c) * self.cell, (rr - r) * self.cell)
                vals.append(self.T[rr, cc]); wts.append(np.exp(-(d / 1.5) ** 2) + 1e-9)
        V, W = np.stack(vals, 1), np.stack(wts, 1)
        o = np.argsort(V, 1)
        V, W = np.take_along_axis(V, o, 1), np.take_along_axis(W, o, 1)
        cw = np.cumsum(W, 1)
        k = (cw < cw[:, -1:] / 2).sum(1)
        return V[np.arange(len(V)), k]


def half_width(e, kind):
    if kind == "road":
        return e["cw"] / 2 if e.get("cw") else ROAD_HW.get(e.get("c", ""), 3.5)
    return FOOT_HW.get(e.get("c", ""))


def runs(e, G):
    """The pieces of a line (game.json path, decimetres) that lie on the ground, each resampled every metre: [(xy, n)]."""
    p = np.asarray(e["p"], np.float64).reshape(-1, 3) / 10
    # (which of its points lie on the ground was settled once, against the survey: on_ground())
    on = e["_on"] if "_on" in e else np.abs(p[:, 2] - G.at(p[:, 0], p[:, 1])) < ON_GROUND_M
    out, cur = [], []
    for i in range(len(p) - 1):
        if not (on[i] and on[i + 1]):
            if len(cur) > 1:
                out.append(np.array(cur))
            cur = []
            continue
        a, b = p[i, :2], p[i + 1, :2]
        n = max(1, int(np.ceil(np.hypot(*(b - a)))))
        seg = a + (b - a) * (np.arange(n + 1)[:, None] / n)
        cur.extend(seg if not cur else seg[1:])
    if len(cur) > 1:
        out.append(np.array(cur))
    return out


def smooth(z):
    if len(z) >= 3:
        z = ndimage.median_filter(z, size=min(MEDIAN_N, len(z) if len(z) % 2 else len(z) - 1), mode="nearest")
        z = ndimage.gaussian_filter1d(z, SIGMA_M, mode="nearest")
    return z


def draws_ground(out, h):
    """Does a hero level draw ground (a material named ground*, docs/HERO.md)? Tokyo's Marunouchi draws the station's
    building only: the ground round it is the game's own, levelled with the rest."""
    import struct
    path = os.path.join(out, h.get("glb", ""))
    if not h.get("glb") or not os.path.exists(path):
        return True
    b = open(path, "rb").read(1 << 22)
    n = struct.unpack("<I", b[12:16])[0]
    return any("ground" in (m.get("name") or "").lower() for m in json.loads(b[20:20 + n]).get("materials", []))


def protected(game, scene, landmarks, G, out="", raised=True):
    """The nodes the streets leave as they are (see the module's note), and those of them that only a landmark keeps;
    raised=False: without the ground under a building's raised part (holes() asks for that apart, raised_parts)."""
    ny, nx, cell = G.ny, G.nx, G.cell
    wm = game["water"]
    keep = np.unpackbits(np.frombuffer(base64.b64decode(wm["bits"]), np.uint8))[:nx * ny].reshape(ny, nx).astype(bool)
    gy, gx = np.mgrid[0:ny, 0:nx]
    X, Y = G.x0 + gx * cell, G.y1 - gy * cell
    for h in game.get("hero", []):
        if h.get("at") and h.get("r") and draws_ground(out, h) and not h.get("graded"):
            keep |= np.hypot(X - h["at"][0], Y - h["at"][1]) < h["r"] + 2 * cell
    for p in game.get("patches", []):
        if p.get("hero"):
            continue  # (a hero level's drawn ground, pipeline/hero_floor.py: the level's, kept by the line above)
        x1, y1 = p["x0"] + p["nx"] * p["cell"], p["y0"] + p["ny"] * p["cell"]
        keep |= (X > p["x0"] - cell) & (X < x1 + cell) & (Y > p["y0"] - cell) & (Y < y1 + cell)
    # the landmarks laid on the ground: their flat triangles near it (a wall's face holds no ground: the street at its
    # foot is the street's), drawn on the node grid (a pixel a node). Paving, setts, a plinth's foot (within PAVING_M
    # of the ground) are the ground there, and the nodes a cell round them stay too, so that no triangle rises through
    # them; what stands higher (a planter's soil, an embankment's ballast) keeps the nodes under it only. A face that
    # covers little of a node's cell (a guard rail's cap, a plinth's strip along a wall) holds no ground
    K = 5  # (drawn at a pixel a metre; a node is the landmark's where its faces cover COVER of the node's cell)
    img, img2 = Image.new("L", (nx * K, ny * K), 0), Image.new("L", (nx * K, ny * K), 0)
    d, d2 = ImageDraw.Draw(img), ImageDraw.Draw(img2)
    for m in (landmarks or {}).get("meshes", []):
        P = np.asarray(m["position"], np.float64).reshape(-1, 3)
        I = np.asarray(m["index"], np.int64).reshape(-1, 3) if m.get("index") else np.arange(len(P)).reshape(-1, 3)
        if not len(I):
            continue
        dz = P[:, 2] - G.at(P[:, 0], P[:, 1])
        n = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
        flat = np.abs(n[:, 2]) > 0.7 * np.maximum(np.linalg.norm(n, axis=1), 1e-9)
        low, laid = (dz < LANDMARK_M)[I].any(1) & flat, (np.abs(dz) < PAVING_M)[I].all(1) & flat
        px, py = ((P[:, 0] - G.x0) / cell + 0.5) * K, ((G.y1 - P[:, 1]) / cell + 0.5) * K
        for (a, b, c), on in zip(I[low], laid[low]):
            tri = [(px[a], py[a]), (px[b], py[b]), (px[c], py[c])]
            d.polygon(tri, fill=1)
            if on:
                d2.polygon(tri, fill=1)
    cover = lambda im: np.asarray(im, np.float64).reshape(ny, K, nx, K).mean((1, 3)) >= COVER
    img, img2 = cover(img), cover(img2)
    pav = np.asarray(img2, bool)
    # (the cell round paving: a node beside it at the paving's own level, a square's edge; not the street at the foot
    # of an embankment whose top the paving is)
    Tp, ring = np.pad(np.where(pav, G.T, np.inf), 1, constant_values=np.inf), np.zeros((ny, nx), bool)
    for dr in (-1, 0, 1):
        for dc in (-1, 0, 1):
            ring |= np.abs(Tp[1 + dr:1 + dr + ny, 1 + dc:1 + dc + nx] - G.T) < PAVING_M
    laid = np.asarray(img, bool) | pav | ring
    laid &= ~keep  # (the nodes that only a landmark keeps: level() gives those far over a street back to the street)
    # and under a building's part that stands over the ground (min_dm: a bridge between two blocks, an upper floor over
    # a street): its clearance stays as surveyed (Shibuya's over Route 246 by Mark City is 1.6 m over the road, and 10 cm
    # more ground under it left the traffic no room, so the trunk road was kept off and the streets round it jammed)
    if raised:
        keep |= raised_parts(G, out)
    return keep | laid, laid & ~keep


def raised_parts(G, out):
    """The nodes under a building's part that stands over the ground, grown a node."""
    bp = os.path.join(out, "buildings.json")
    img = Image.new("L", (G.nx, G.ny), 0)
    if out and os.path.exists(bp):
        B = json.load(open(bp, encoding="utf8"))
        f = B["s_fields"]
        k_min, k_ring = f.index("min_dm"), f.index("ring_dm")
        d = ImageDraw.Draw(img)
        for sd in B["s"]:
            if sd[k_min] > 0:
                r = sd[k_ring]
                d.polygon([((r[i] / 10 - G.x0) / G.cell, (G.y1 - r[i + 1] / 10) / G.cell) for i in range(0, len(r) - 1, 2)], fill=1, outline=1)
    return ndimage.binary_dilation(np.asarray(img, bool), iterations=1)


def survey_path(cid):
    return os.path.join(ROOT, "cities", cid, "ground_survey.json")


def save_survey(cid, t):
    """The grid as game_data.py wrote it, before any grading, kept beside the city's sources (not served): every grading
    starts from it, so a change to the method needs no rebuild of the city."""
    raw = base64.b64decode(t["data"])
    json.dump({"note": "The game's 5 m walking grid as surveyed (game_data.py), before pipeline/street_ground.py graded its streets.",
               "cell": t["cell"], "nx": t["nx"], "ny": t["ny"], "scale": t["scale"], "encoding": "int16le-zlib-base64",
               "data": base64.b64encode(zlib.compress(raw, 9)).decode()}, open(survey_path(cid), "w", encoding="utf8"))


def on_ground(cid, game, G, write=True):
    """Which points of the game's lines lie on the ground, settled once and kept with the survey (its "on": a string
    of 0 and 1 for each line): e["_on"] on every line, in memory only.

    Whether a point lies on the ground or on a deck was read from its height over the ground as it is now, and the
    grading then moved both the ground and the points on it: a point 0.2 m over the ground was a street for the
    grading but was not laid on the new ground, so that the next run found it a deck, left the ground there as
    surveyed, and the run after found it a street again. A second grading moved 7,586 nodes and 420 buildings, a third
    2,919 and 175, and it never settled (issue 163): the ground was a function of itself. Now it is a function of
    the survey and of this record, and a second run writes the same. The record is made from the lines as they are
    when there is none (after game_data.py: against the survey itself), and made again when the lines change."""
    sp = survey_path(cid)
    sv = json.load(open(sp, encoding="utf8")) if os.path.exists(sp) else {}
    kinds = {k: game["paths"][k] for k in ("road", "foot")}
    mark = [[len(e["p"]) // 3 for e in v] for v in kinds.values()]
    rec = sv.get("on")
    if not rec or rec.get("points") != mark:
        rec = {"points": mark, "lines": []}
        for v in kinds.values():
            row = []
            for e in v:
                p = np.asarray(e["p"], np.float64).reshape(-1, 3) / 10
                row.append("".join("1" if o else "0" for o in np.abs(p[:, 2] - G.at(p[:, 0], p[:, 1])) < ON_GROUND_M))
            rec["lines"].append(row)
        if sv and write:
            sv["on"] = rec
            json.dump(sv, open(sp, "w", encoding="utf8"))
    if rec.get("spans") != SPANS and spans_nothing(rec, kinds, game, G):
        rec["spans"] = SPANS
        if sv and write:
            sv["on"] = rec
            json.dump(sv, open(sp, "w", encoding="utf8"))
    for v, row in zip(kinds.values(), rec["lines"]):
        for e, bits in zip(v, row):
            e["_on"] = np.frombuffer(bits.encode(), np.uint8) == 49


def spans_nothing(rec, kinds, game, G):
    """A bridge that spans nothing lies on the ground (issue 173): the runs of a line's points that stand off the
    ground with nothing under them to be over, marked on the ground in the record. How many points were.

    The data gives a bridge one level (6 m over its ends) whatever it crosses, and the map draws a walled river only
    where it is open: where the river runs under a street the ground is kept across it (inland_water.py "decks"), and
    upstream of where it comes out there is no river at all. A point lifted there stood 6 m over level ground between
    two ends on the ground 16 to 24 m apart, the page laid a deck through the three (decks.js), and your car met a
    hump of 1 to 3 m rising at 30 %, its end a wall. Nothing can be bridged in that length: at a street's steepest
    (RAMP) a deck needs CLEAR_M / RAMP either side to clear anything. So a run off the ground between two ends on it
    is the street itself where it is shorter than that, or stands less than a clearance over its ground, and where no
    water is drawn under it, no railway runs under it and the ground does not fall away under it (a dip it does span).
    A real bridge keeps its deck, and the page lays it."""
    T, cell = G.T, G.cell
    wm = game.get("water")
    water = np.unpackbits(np.frombuffer(base64.b64decode(wm["bits"]), np.uint8))[:T.size].reshape(T.shape).astype(bool) if wm else np.zeros(T.shape, bool)
    wet = lambda x, y: water[np.clip(np.round((G.y1 - y) / cell).astype(int), 0, T.shape[0] - 1), np.clip(np.round((x - G.x0) / cell).astype(int), 0, T.shape[1] - 1)]
    rails = [np.asarray(t["p"], np.float64).reshape(-1, 3)[:, :2] / 10 for t in (game.get("trains") or {}).get("tracks", [])]
    rails = np.concatenate(rails) if rails else np.zeros((0, 2))
    n_on = 0
    for v, row in zip(kinds.values(), rec["lines"]):
        for li, e in enumerate(v):
            p = np.asarray(e["p"], np.float64).reshape(-1, 3) / 10
            on, n, k = np.frombuffer(row[li].encode(), np.uint8) == 49, len(p), 1
            while k < n - 1:
                if on[k] or not on[k - 1]:
                    k += 1
                    continue
                j = k
                while j + 1 < n and not on[j + 1]:
                    j += 1
                if j + 1 < n:   # (a run that ends in the air at the line's end is another line's to settle)
                    q = p[k - 1:j + 2]
                    d = np.hypot(*np.diff(q[:, :2], axis=0).T)
                    m = max(2, int(d.sum()) + 1)
                    s = np.linspace(0, d.sum(), m)
                    c = np.r_[0, np.cumsum(d)]
                    x, y = np.interp(s, c, q[:, 0]), np.interp(s, c, q[:, 1])
                    g = G.at(x, y)
                    over = q[1:-1, 2] - G.at(q[1:-1, 0], q[1:-1, 1])
                    chord = np.interp(s, [0, d.sum()], [q[0, 2], q[-1, 2]])
                    short = d.sum() < 2 * CLEAR_M / RAMP or over.max() < CLEAR_M
                    if (short and over.min() > 0 and over.max() < LEVEL_M and not wet(x, y).any() and (chord - g).max() < DIP_M
                            and (not len(rails) or np.hypot(rails[:, 0][:, None] - x, rails[:, 1][:, None] - y).min() > RAIL_M)):
                        on[k:j + 1] = True
                        n_on += j + 1 - k
                k = j + 1
            row[li] = "".join("1" if o else "0" for o in on)
    return n_on


def load_survey(cid, t):
    sv = json.load(open(survey_path(cid), encoding="utf8"))
    assert (sv["nx"], sv["ny"], sv["cell"]) == (t["nx"], t["ny"], t["cell"]), "the kept survey is not this grid's: rebuild with game_data.py"
    return np.frombuffer(zlib.decompress(base64.b64decode(sv["data"])), "<i2").reshape(sv["ny"], sv["nx"]).astype(np.float64) * sv["scale"]


def update_survey(cid, cells, values):
    """The kept survey set at `cells` (a mask of the grid) to `values` (the grid's own integers): for a step that moves
    the ground itself after game_data.py (refresh_terrain.py), so that the next grading starts from it."""
    if not os.path.exists(survey_path(cid)):
        return False
    sv = json.load(open(survey_path(cid), encoding="utf8"))
    g = np.frombuffer(zlib.decompress(base64.b64decode(sv["data"])), "<i2").reshape(sv["ny"], sv["nx"]).copy()
    g[cells] = values[cells]
    sv["data"] = base64.b64encode(zlib.compress(g.astype("<i2").tobytes(), 9)).decode()
    json.dump(sv, open(survey_path(cid), "w", encoding="utf8"))
    return True


def graded(e, kind):
    """Is a line a street with a width a 5 m grid can hold level (a carriageway, a pedestrian street)? A footpath is
    narrower than a cell: it is smoothed along, and takes the level of the street it runs beside."""
    return kind == "road" or e.get("c") in STREET_FOOT


def splat(G, lines, reach=0.0):
    """Each line's level laid on the nodes round it. lines: [(xy, z, hw, pin, weight, fade)], a point every metre; fade
    0 to 1, how much of the line's say is left there (see level()). Returns the weighted sums (level, weight, level
    squared, fade), per node how far past the nearest line's pinned band it lies (<= 0 inside it), and the steepest
    grade of the lines that reach it."""
    ny, nx, cell = G.ny, G.nx, G.cell
    num, den, sq, fd = np.zeros((ny, nx)), np.zeros((ny, nx)), np.zeros((ny, nx)), np.zeros((ny, nx))
    umin, gmax = np.full((ny, nx), np.inf), np.zeros((ny, nx))
    for xy, z, hw, pin, wt, fade in lines:
        grade = np.abs(np.gradient(z)) if len(z) > 1 else np.zeros(len(z))
        c, r = (xy[:, 0] - G.x0) / cell, (G.y1 - xy[:, 1]) / cell
        far = hw + pin + reach + FEATHER_M
        R = int(np.ceil(far / cell)) + 1
        for dr in range(-R, R + 1):
            for dc in range(-R, R + 1):
                rr, cc = np.round(r).astype(int) + dr, np.round(c).astype(int) + dc
                d = np.hypot((cc - c) * cell, (rr - r) * cell)  # from the line
                ok = (rr >= 0) & (rr < ny) & (cc >= 0) & (cc < nx) & (d < far)
                if not ok.any():
                    continue
                rr, cc, d, zz = rr[ok], cc[ok], d[ok], z[ok]
                w = wt / (0.5 + d) ** 3
                np.add.at(num, (rr, cc), w * zz)
                np.add.at(den, (rr, cc), w)
                np.add.at(sq, (rr, cc), w * zz * zz)
                np.add.at(fd, (rr, cc), w * fade[ok])
                np.minimum.at(umin, (rr, cc), d - hw - pin - reach)
                np.maximum.at(gmax, (rr, cc), grade[ok])
    return num, den, sq, fd, umin, gmax


def nodes_of(G, xy):
    return (np.clip(np.round((G.y1 - xy[:, 1]) / G.cell).astype(int), 0, G.ny - 1),
            np.clip(np.round((xy[:, 0] - G.x0) / G.cell).astype(int), 0, G.nx - 1))


def level(T, G, game, keep, on=None, laid=None, water=None):
    """The grid with its streets graded, and the per-node weight of the change (0 where nothing moved). T is the survey;
    `on` the ground the lines lie on now (the survey's own, or an earlier grading's); `laid` the nodes of `keep` that
    only a landmark's flat faces keep."""
    ny, nx, cell = G.ny, G.nx, G.cell
    on = on or G
    streets, paths = [], []
    for kind in ("road", "foot"):
        for e in game["paths"][kind]:
            hw = half_width(e, kind)
            if hw is None:
                continue
            for xy in runs(e, on):
                (streets if graded(e, kind) else paths).append((xy, hw))
    # the streets: each level across at its own smoothed profile, out to the building line (PIN_M past the kerb)
    lines = [(xy, smooth(G.street(xy[:, 0], xy[:, 1])), hw, PIN_M, 1.0, np.ones(len(xy))) for xy, hw in streets]
    acc = splat(G, lines)
    # a landmark's flat face holds the ground under it where it is the street's own paving, or stands clear of the
    # street. Where it lies in a street's band and more than BANK_M over the street's level it is something that
    # stands beside the street (a railway embankment's top at the carriageway's edge, Shibuya's north of the station):
    # the survey smeared its height over the street's outer lane, and the street takes those nodes back, so that the
    # drop is inside the landmark's own walls
    freed = np.zeros((ny, nx), bool)  # (those nodes: an embankment is higher than a street may move its own ground)
    if laid is not None:
        sure = acc[1] > 0
        over = T - np.where(sure, acc[0] / np.where(sure, acc[1], 1), T)
        freed = laid & sure & (acc[4] <= 0) & (over > BANK_M)
        keep = keep & ~freed
    # where a line runs onto ground left as it is (a hero level's, a landmark's paving), its say fades over EDGE_M
    # along it, so that it comes onto that ground as it was there, without a crease where the two meet. Along it, not
    # round it: a street that runs beside such ground (at an embankment's foot, along a quay) is levelled up to it.
    def fade(xy):
        inside = keep[nodes_of(G, xy)]
        return np.clip(ndimage.distance_transform_edt(~inside) / EDGE_M - 0.2, 0, 1) if inside.any() else np.ones(len(xy))
    fd = splat(G, [(xy, z, hw, pin, wt, fade(xy)) for xy, z, hw, pin, wt, _ in lines])[3]
    # the streets' level where a footpath may run beside one (SIDE_M past the band), as a field to read it from
    far = splat(G, lines, SIDE_M)
    has = far[1] > 0
    Zs = np.where(has, far[0] / np.where(has, far[1], 1), np.nan)
    Zs = Zs[tuple(ndimage.distance_transform_edt(~has, return_distances=False, return_indices=True))]
    beside = Ground(Zs, G.x0, G.y1, cell)
    # the footpaths: narrower than a cell, so not held level on their own account. One that runs beside a street at the
    # street's level (within AGREE_M: a pavement, not a walk on top of the wall over it) is the street's, and takes its
    # level; elsewhere it keeps its own smoothed profile. Either way it counts for little where a street reaches
    # (FOOT_WEIGHT): the carriageway is the street's.
    flines = []
    for xy, hw in paths:
        own = smooth(G.street(xy[:, 0], xy[:, 1]))
        zs = beside.at(xy[:, 0], xy[:, 1])
        near = has[nodes_of(G, xy)] & (far[4][nodes_of(G, xy)] < 0) & (np.abs(own - zs) < AGREE_M)
        if len(near) > 9:
            near = ndimage.binary_opening(ndimage.binary_closing(near, np.ones(9)), np.ones(9))
        w = ndimage.gaussian_filter1d(near.astype(float), 4.0, mode="nearest")
        z = w * zs + (1 - w) * own
        flines.append((xy, ndimage.gaussian_filter1d(z, 2.0, mode="nearest") if len(z) > 2 else z, hw, FOOT_PIN_M, FOOT_WEIGHT, fade(xy)))
    accf = splat(G, flines)
    num, den, sq = (a + b for a, b in zip(acc[:3], accf[:3]))
    fd = fd + accf[3]
    umin, gmax = np.minimum(acc[4], accf[4]), np.maximum(acc[5], accf[5])
    has = den > 0
    target = np.where(has, num / np.where(has, den, 1), T)
    alpha = np.clip(1 - umin / FEATHER_M, 0, 1) * np.where(has, fd / np.where(has, den, 1), 0)
    move = np.abs(target - T)
    spread = np.sqrt(np.maximum(np.where(has, sq / np.where(has, den, 1), 0) - np.where(has, target, 0) ** 2, 0))
    # (where graded streets meet, each level across, their levels part by the grade times the way from the corner: that
    # much disagreement is a junction's, blended; more is two levels)
    two = spread > SPREAD_M + gmax * JUNCTION_M
    alpha[~has | keep | ((move > MAX_MOVE_M) & ~freed) | ((umin > 0) & (move > BANK_M)) | two] = 0
    # towards the water the grading fades over EDGE_M whichever way the street runs: a shore falls to the water as
    # surveyed (a street along a quay would otherwise lift the beach beside it to its own level)
    if water is not None and water.any():
        alpha *= np.clip(ndimage.distance_transform_edt(~water) * cell / EDGE_M - 0.2, 0, 1)
    new = T + alpha * (target - T)
    # a pit by a street, a node or two wide and more than PIT_M under the nodes round it (a hole in the survey, a trench
    # dug when it flew: a construction site's, Sakuragaoka's south of Shibuya Station, 3 m deep under a street that runs
    # level over it), filled to the ground round it; a bank (high on one side, low on the other) is no pit
    # (where a main road runs down at the pit's own level it is a cutting or an underpass's ramp, and stays)
    near = np.isfinite(umin) & (umin < FEATHER_M) & ~keep
    cut = np.zeros((ny, nx), bool)
    for e in game["paths"]["road"]:
        if e.get("c") not in ("motorway", "trunk", "primary"):
            continue
        q = np.asarray(e["p"], np.float64).reshape(-1, 3) / 10
        for dr in range(-2, 3):
            for dc in range(-2, 3):
                rr, cc = np.round((G.y1 - q[:, 1]) / cell).astype(int) + dr, np.round((q[:, 0] - G.x0) / cell).astype(int) + dc
                ok = (rr >= 0) & (rr < ny) & (cc >= 0) & (cc < nx)
                rr, cc = rr[ok], cc[ok]
                cut[rr, cc] |= np.abs(T[rr, cc] - q[ok, 2]) < 1.5
    near &= ~cut
    for _ in range(3):
        P = np.pad(new, 1, mode="edge")
        ring = np.stack([P[1 + dr:1 + dr + ny, 1 + dc:1 + dc + nx] for dr in (-1, 0, 1) for dc in (-1, 0, 1) if dr or dc])
        med = np.median(ring, axis=0)
        # (two of the eight round it as low at most, the two along a trench a node wide: on a bank's slope three or more
        # are lower, and it is no pit; and no deeper than a street's own MAX_MOVE_M)
        low = (ring < new[None] + 0.3).sum(0)
        pit = near & (new < med - PIT_M) & (low <= 2) & (med - new <= MAX_MOVE_M)
        if not pit.any():
            break
        new[pit] = med[pit]
        alpha[pit] = 1.0
    return new, alpha


def by_street(G, game, streets=False):
    """The nodes a road or a footway on the ground reaches (its half width, PIN_M and FEATHER_M past it); streets: only
    those wide enough to grade (graded())."""
    img = Image.new("L", (G.nx, G.ny), 0)
    d = ImageDraw.Draw(img)
    for kind in ("road", "foot"):
        for e in game["paths"][kind]:
            hw = half_width(e, kind)
            if hw is None or (streets and not graded(e, kind)):
                continue
            w = max(1, int(round(2 * (hw + PIN_M + FEATHER_M) / G.cell)))
            for xy in runs(e, G):
                d.line([((x - G.x0) / G.cell, (G.y1 - y) / G.cell) for x, y in xy[::2]], fill=1, width=w)
    return np.asarray(img, bool)


def holes(T, G, game, keep, raised, on=None):
    """The survey's holes in the hero levels filled: the grid, the nodes that moved, and what was found.

    A laser survey carries a hole where the ground was open the day it flew: a ramp down to a basement, a dig, a light
    well. The game has no basement there, so the street's asphalt sinks into a bowl with whatever the data has standing
    in it at the bottom: Tokyo's, 20 by 25 m and 3 m deep in the traffic plaza 50 m south of the Marunouchi start (your
    car, driven over its rim, left the ground by half a metre). A hole is a closed hollow: ground that water would
    stand in, more than HOLE_M deep under the lowest point of its rim and MAX_MOVE_M at most, its floor no more than a
    metre under the sea (deeper is an underpass), HOLE_NODES nodes at most, by a street, and not where a main road runs
    down at its level (a cutting, an underpass's ramp) or a street passes under a building's raised part (its clearance
    stays as surveyed). The water, a hero level's drawn ground and the patches are left (keep). It is filled as a membrane
    stretched over its rim (each node the mean of the four round it), so the fill carries the ground's own fall.

    Only inside a hero level's radius, where the ground is owed and each fill was looked at in a still. The same test
    over a whole map also finds low blocks behind a river's levee and real hollows, which are the land's shape: those
    it lists (found, "filled": false) and leaves."""
    import heapq
    ny, nx, cell = G.ny, G.nx, G.cell
    wm = game["water"]
    water = np.unpackbits(np.frombuffer(base64.b64decode(wm["bits"]), np.uint8))[:nx * ny].reshape(ny, nx).astype(bool)
    # the level water would stand at over each node (a priority flood from the map's edge and its water)
    F = np.full((ny, nx), np.inf)
    seen = water.copy()
    seen[0, :] = seen[-1, :] = seen[:, 0] = seen[:, -1] = True
    heap = [(T[r, c], r, c) for r, c in zip(*np.nonzero(seen))]
    for z, r, c in heap:
        F[r, c] = z
    heapq.heapify(heap)
    while heap:
        z, r, c = heapq.heappop(heap)
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            rr, cc = r + dr, c + dc
            if 0 <= rr < ny and 0 <= cc < nx and not seen[rr, cc]:
                seen[rr, cc] = True
                F[rr, cc] = max(z, T[rr, cc])
                heapq.heappush(heap, (F[rr, cc], rr, cc))
    depth = F - T
    near = by_street(on or G, game)  # (the lines lie on the ground as it was: `on`)
    cut = np.zeros((ny, nx), bool)
    for e in game["paths"]["road"]:
        if e.get("c") not in ("motorway", "trunk", "primary"):
            continue
        q = np.asarray(e["p"], np.float64).reshape(-1, 3) / 10
        rr, cc = np.round((G.y1 - q[:, 1]) / cell).astype(int), np.round((q[:, 0] - G.x0) / cell).astype(int)
        ok = (rr >= 0) & (rr < ny) & (cc >= 0) & (cc < nx)
        rr, cc = rr[ok], cc[ok]
        cut[rr, cc] |= (np.abs(T[rr, cc] - q[ok, 2]) < 1.5) & (depth[rr, cc] > PIT_M)
    gy, gx = np.mgrid[0:ny, 0:nx]
    X, Y = G.x0 + gx * cell, G.y1 - gy * cell
    hero = np.zeros((ny, nx), bool)
    for h in game.get("hero", []):
        if h.get("at") and h.get("r"):
            hero |= np.hypot(X - h["at"][0], Y - h["at"][1]) < h["r"]
    lab, n = ndimage.label(depth > 0.05, structure=np.ones((3, 3)))
    new, moved, found = T.copy(), np.zeros((ny, nx), bool), []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        m = lab[sl] == i
        deep, floor = float(depth[sl][m].max()), float(T[sl][m].min())
        if m.sum() < 3 or m.sum() > HOLE_NODES or deep <= HOLE_M or deep > MAX_MOVE_M or floor < -1.0:
            continue
        if not near[sl][m].any() or cut[sl][m].any() or keep[sl][m].any() or (raised[sl] & near[sl] & m).any():
            continue
        rr, cc = np.nonzero(m)
        one = {"at": [round(float(G.x0 + (sl[1].start + cc.mean()) * cell)), round(float(G.y1 - (sl[0].start + rr.mean()) * cell))],
               "nodes": int(m.sum()), "deep_m": round(deep, 1), "floor_m": round(floor, 1), "filled": bool(hero[sl][m].all())}
        found.append(one)
        if not one["filled"]:
            continue
        # the membrane over its rim: the nodes of the hollow relaxed to the mean of their four neighbours
        r0, r1, c0, c1 = max(sl[0].start - 1, 0), min(sl[0].stop + 1, ny), max(sl[1].start - 1, 0), min(sl[1].stop + 1, nx)
        M = np.zeros((r1 - r0, c1 - c0), bool)
        M[sl[0].start - r0:sl[0].stop - r0, sl[1].start - c0:sl[1].stop - c0] = m
        Z = new[r0:r1, c0:c1].copy()
        Z[M] = F[r0:r1, c0:c1][M]
        for _ in range(400):
            P = np.pad(Z, 1, mode="edge")
            Z[M] = ((P[:-2, 1:-1] + P[2:, 1:-1] + P[1:-1, :-2] + P[1:-1, 2:]) / 4)[M]
        Z[M] = np.maximum(Z[M], T[r0:r1, c0:c1][M])
        new[r0:r1, c0:c1] = Z
        moved[r0:r1, c0:c1] |= M & (np.abs(Z - T[r0:r1, c0:c1]) >= 0.005)
    return new, moved, found


def standing(G, out):
    """The nodes inside the footprint of a building's part that stands on the ground."""
    bp = os.path.join(out, "buildings.json")
    img = Image.new("L", (G.nx, G.ny), 0)
    if out and os.path.exists(bp):
        B = json.load(open(bp, encoding="utf8"))
        f = B["s_fields"]
        k_min, k_ring = f.index("min_dm"), f.index("ring_dm")
        d = ImageDraw.Draw(img)
        for sd in B["s"]:
            if sd[k_min] <= 0:
                r = sd[k_ring]
                d.polygon([((r[i] / 10 - G.x0) / G.cell, (G.y1 - r[i + 1] / 10) / G.cell) for i in range(0, len(r) - 1, 2)], fill=1, outline=1)
    return np.asarray(img, bool)


def viaduct(G, game):
    """The nodes under and beside a railway's bed where it stands over the ground round it: an embankment or a viaduct.

    The survey has the Yamanote's embankment in it as earth: 4 to 5 m of it, smeared by the 5 m grid over a cell or
    two either side of the bed's walls, and kept as surveyed because the bed's ballast lay on it. So beside the line
    the paving climbed a bank to the foot of a wall that stood on the bank's top, where the place has a vertical wall
    from the street to the bed (issues 158 and 163: the paved mound against a viaduct). From first principles the
    embankment is a built thing, not ground: the bed stands on its walls (cities/<id>/rail.py draws them from the bed
    down to the ground, and a girder over each street), and nothing is known of the ground under it but the ground
    round it. So the nodes within VIADUCT_SIDE_M of a track that stands VIADUCT_M or more over the lowest ground
    within VIADUCT_LOOK_M of it are unknown: lots() gives them the level of the open ground nearest them. A track at
    grade or in a cutting keeps its survey: the cutting is ground."""
    out = np.zeros((G.ny, G.nx), bool)
    lo = ndimage.minimum_filter(G.T, size=2 * int(VIADUCT_LOOK_M / G.cell) + 1)
    gy, gx = np.mgrid[0:G.ny, 0:G.nx]
    for tr in (game.get("trains") or {}).get("tracks", []):
        p = np.asarray(tr["p"], np.float64).reshape(-1, 3) / 10
        if len(p) < 2:
            continue
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]
        s = np.arange(0, d[-1], G.cell / 2)
        x, y, z = (np.interp(s, d, p[:, k]) for k in range(3))
        rr, cc = nodes_of(G, np.stack([x, y], 1))
        up = z - lo[rr, cc] >= VIADUCT_M
        # (a stretch of it, not a point: closed over gaps of 20 m, and nothing shorter than 30 m)
        k = int(40 / G.cell)
        up = ndimage.binary_opening(ndimage.binary_closing(up, np.ones(k)), np.ones(int(1.5 * k)))
        r = int(np.ceil(VIADUCT_SIDE_M / G.cell))
        for xi, yi in zip(x[up], y[up]):
            c0, r0 = int(round((xi - G.x0) / G.cell)), int(round((G.y1 - yi) / G.cell))
            sl = np.s_[max(0, r0 - r):r0 + r + 1, max(0, c0 - r):c0 + r + 1]
            out[sl] |= np.hypot(G.x0 + gx[sl] * G.cell - xi, G.y1 - gy[sl] * G.cell - yi) <= VIADUCT_SIDE_M
    return out


def stood(landmarks, G, built=None):
    """The nodes round a landmark's feet: a cell round every vertex of it within LANDMARK_M of the ground."""
    img = np.zeros((G.ny, G.nx), bool)
    F = []
    for r in (built or {}).get("runs", []):
        for ax, ay, bx, by, *_ in r["bays"]:
            n = max(2, int(np.hypot(bx - ax, by - ay) / 0.5) + 1)
            F.append(np.stack([np.linspace(ax, bx, n), np.linspace(ay, by, n)], 1))
    for x, y, _, _, rad in (built or {}).get("feet", []):
        a = np.linspace(0, 2 * np.pi, 9)[:-1]
        F.append(np.vstack([[[x, y]], np.stack([x + rad * np.cos(a), y + rad * np.sin(a)], 1)]))
    F = np.vstack(F) if F else np.zeros((0, 2))
    if len(F):
        from scipy.spatial import cKDTree
        tree = cKDTree(F)
    for m in (landmarks or {}).get("meshes", []):
        P = np.asarray(m["position"], np.float64).reshape(-1, 3)
        if not len(P):
            continue
        P = P[np.abs(P[:, 2] - G.at(P[:, 0], P[:, 1])) < LANDMARK_M]
        if len(P) and len(F):
            # (what was built by the rule of levels follows the ground: pipeline/levels.py, landmarks.json cities/<id>/levels.json. It is built again after the grading and holds no lump of the survey under itself)
            P = P[tree.query(P[:, :2])[0] > 0.6]
        rr, cc = nodes_of(G, P[:, :2])
        img[rr, cc] = True
    return ndimage.binary_dilation(img, structure=np.ones((3, 3)))


def lots(new, G, game, keep, alpha, water, out, on=None, unknown=None):
    """The ground between the streets, as a membrane stretched from the streets round it: the grid, and the nodes of it.

    A bare-earth survey is made by taking the buildings out of a laser's surface, and in a town built wall to wall
    there is little ground left to take them out to: under and between the buildings of a block the 5 m grid carries
    what the filter left of them, lumps of one to five metres that no street has. The streets are graded (level()), and
    the lots were left as surveyed: a forecourt, a back lane the data does not map and the gap between two towers rose
    and fell like dunes, the paving draped over them, a building's floor (the lowest ground under it) stood a storey
    over the ground on one side and was buried on the other, and the ground climbed through a building's inside, where
    a car that got under a wall was lifted into its solids. From first principles nothing is known of the ground under
    a building but the ground round it: so every node within LOT_OPEN_M of a building that no street holds is the
    mean of the four round it, a membrane fixed along the streets as graded, on the open land past the buildings (a
    park, a railway's corridor: surveyed, and the survey is good there) and on everything the streets leave alone
    (keep: the water, a hero level's ground, a landmark's paving, the clearance under a raised part; the nodes
    by a street that it would not move, a bank or two levels). A block on a hillside keeps the hill: its streets
    carry it. A node the membrane would move more than MAX_MOVE_M is a terrace the streets do not tell of (a campus on
    its own hill, a cutting): it stays, and the membrane is stretched over it too.

    `unknown`: nodes whose survey is of a built thing, not of ground (viaduct(): a railway's embankment). Like the
    ground under a building they take the level of the open ground nearest them, however far that moves them."""
    from scipy import sparse
    from scipy.sparse.linalg import spsolve
    ny, nx, cell = G.ny, G.nx, G.cell
    bld = standing(G, out)
    if not bld.any():
        return new, np.zeros((ny, nx), bool)
    # (a footpath is narrower than a cell and holds no node: one through a block lies on the membrane, and a node it
    # was kept from stood up out of it as a spike)
    near = by_street(on or G, game, streets=True)  # (the lines lie on the ground as it was: `on`)
    fixed = keep | (near & ((alpha >= 0.999) | (alpha <= 0))) | (ndimage.distance_transform_edt(~bld) * cell > LOT_OPEN_M)
    if water is not None:
        fixed = fixed | water
    if unknown is not None and unknown.any():
        fixed = (fixed & ~unknown) | (unknown & near & (alpha >= 0.999))   # (a street under the line is the street's)
        bld = bld | (unknown & ~fixed)
    else:
        unknown = np.zeros((ny, nx), bool)
    fixed[0, :] = fixed[-1, :] = fixed[:, 0] = fixed[:, -1] = True
    Z = new
    for _ in range(4):
        free = ~fixed
        # A plot is levelled to the street it fronts, and a difference of level between two streets is taken up in
        # the buildings between them, as it is in the place (a building on a slope has its doors on two floors) and
        # as a game's level is built (the terrain yields to the plots, the buildings' bases take the slope): issues
        # 158 and 163. The membrane stretched from street to street through the buildings carried the difference
        # across the open ground too, 50 % of paving between a street at 30 m and one at 16.5 m. So it is not
        # stretched through a building: the open ground (free nodes outside every footprint) is levelled from the
        # streets and the open ground it joins, and nothing else; then the ground under a building takes the level of
        # the open ground nearest it, so that the strip along each wall is flat and the step between two sides lies
        # inside the footprint, where nothing is drawn and the building's base (rebase(): the lowest ground along its
        # walls) and its plinth take it.
        opn = free & ~bld
        n = int(opn.sum())
        idx = np.full((ny, nx), -1)
        idx[opn] = np.arange(n)
        rr, cc = np.nonzero(opn)
        me, b, deg, rows, cols = idx[rr, cc], np.zeros(n), np.zeros(n), [], []
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            r2, c2 = rr + dr, cc + dc
            f = opn[r2, c2]
            g = fixed[r2, c2]
            rows.append(me[f]); cols.append(idx[r2, c2][f])
            np.add.at(b, me[g], new[r2, c2][g])
            np.add.at(deg, me[f | g], 1.0)
        rows, cols = np.concatenate(rows), np.concatenate(cols)
        # (a court shut in by buildings on every side joins no street: it takes the level of the fixed ground nearest
        # it, and every node a whisper of that, so that the system has one answer)
        ir, ic = ndimage.distance_transform_edt(~fixed, return_distances=False, return_indices=True)
        V = new[ir, ic][rr, cc]
        A = sparse.coo_matrix((-np.ones(len(rows)), (rows, cols)), shape=(n, n)).tocsc() + sparse.diags(deg + 1e-6, format="csc")
        Z = new.copy()
        Z[opn] = spsolve(A, b + 1e-6 * V)
        under = free & bld
        ir, ic = ndimage.distance_transform_edt(under, return_distances=False, return_indices=True)
        Z[under] = Z[ir, ic][under]
        far = free & ~unknown & (np.abs(Z - new) > MAX_MOVE_M)
        if not far.any():
            break
        fixed = fixed | far
    LAST.update(fixed=fixed, bld=bld, near=near, keep=keep, alpha=alpha, Z=np.round(Z * 10) / 10)
    return Z, ~fixed


def rebase(cid, Gn, lot, game, scene, dry=False):
    """The buildings of the lots stood on the ground as it is now: what moved, and how far.

    A building's base is the lowest ground under it (build_scene.py), and everything of it is measured from there: its
    top, its roof, its storeys and shopfronts. Where lots() took a lump of the survey from under it, it is set down
    with the ground: every solid of the building moves by what brings its lowest standing part to the lowest ground
    along that part's walls now. Left where they are: a building no node of the lots touches, one a landmark draws
    instead (scene.json hidden_solids), one with piers or posts of its own, one in or by a hero level, and one with a
    part raised over a street (its clearance is the street's)."""
    out = os.path.join(ROOT, "web", "data", cid)
    bp = os.path.join(out, "buildings.json")
    if not os.path.exists(bp):
        return {}
    B = json.load(open(bp, encoding="utf8"))
    f = B["s_fields"]
    k_b, k_base, k_min, k_ring = f.index("building"), f.index("base_dm"), f.index("min_dm"), f.index("ring_dm")
    cell = Gn.cell
    near = by_street(Gn, game)
    heroes = [(h["at"], h["r"]) for h in game.get("hero", []) if h.get("at") and h.get("r")]
    skip = set()
    for i in scene.get("hidden_solids", []):
        skip.add(B["s"][i][k_b])
    for key in ("piers", "inner_posts"):
        for i in (B.get(key) or {}):
            skip.add(B["s"][int(i)][k_b] if key == "piers" else int(i))
    by = {}
    for i, sd in enumerate(B["s"]):
        by.setdefault(sd[k_b], []).append(i)
    moved, shifts = 0, []
    for bi, idxs in by.items():
        if bi in skip:
            continue
        low, base, touched, ok = np.inf, np.inf, False, True
        for i in idxs:
            sd = B["s"][i]
            r = np.asarray(sd[k_ring], np.float64).reshape(-1, 2) / 10
            if any(np.hypot(r[:, 0] - at[0], r[:, 1] - at[1]).min() < rad + 10 for at, rad in heroes):
                ok = False
                break
            rr, cc = nodes_of(Gn, r)
            if sd[k_min] > 0:
                if near[rr, cc].any():
                    ok = False
                    break
                continue
            P = []
            for a, b in zip(r, np.roll(r, -1, 0)):
                m = max(1, int(np.ceil(np.hypot(*(b - a)))))
                P.append(a + (b - a) * np.linspace(0, 1, m, endpoint=False)[:, None])
            P = np.vstack(P)
            c0, r0 = np.clip(np.floor((P[:, 0] - Gn.x0) / cell).astype(int), 0, Gn.nx - 2), np.clip(np.floor((Gn.y1 - P[:, 1]) / cell).astype(int), 0, Gn.ny - 2)
            touched = touched or bool((lot[r0, c0] | lot[r0, c0 + 1] | lot[r0 + 1, c0] | lot[r0 + 1, c0 + 1]).any())
            low, base = min(low, float(Gn.at(P[:, 0], P[:, 1]).min())), min(base, sd[k_base] / 10)
        # (every building, not only one the lots' membrane touched: a building beside a graded street whose base was
        # the survey's lowest point under its corners stood 1 to 1.7 m over its street, 50 of them: issue 163)
        if not ok or not np.isfinite(low):
            continue
        d = int(round(max(low, 0.0) * 10)) - int(round(base * 10))
        if d:
            for i in idxs:
                B["s"][i][k_base] += d
            moved += 1
            shifts.append(d / 10)
    rep = {"buildings": moved}
    if shifts:
        a = np.abs(shifts)
        rep.update(down=int((np.asarray(shifts) < 0).sum()), up=int((np.asarray(shifts) > 0).sum()), median_m=round(float(np.median(a)), 2), p99_m=round(float(np.percentile(a, 99)), 1), max_m=round(float(a.max()), 1))
    if moved and not dry:
        json.dump(B, open(bp, "w"), separators=(",", ":"))
    return rep


def evenness(T, G, game, centre, radius, keep, on=None, kinds=("road", "foot")):
    """How even the streets' ground is: along each road and footway on the ground within radius of centre (outside the
    nodes left as they are), every metre, the cross-fall over the half width each side (counts over 6 and 15 %), the change
    of grade between the 3 m before and after (counts over 6 and 15 %), and the height off a 20 m running mean (rms, cm).
    `on` is the ground the lines lie on (see level())."""
    G2 = Ground(T, G.x0, G.y1, G.cell)
    n = cross = crease = cross2 = crease2 = 0
    sq = 0.0
    worst = (0.0, None)   # (the most a road's ground stands off its own 20 m running mean, and where)
    for kind in kinds:
        for e in game["paths"][kind]:
            hw = half_width(e, kind)
            if hw is None:
                continue
            for xy in runs(e, on or G):
                far = np.hypot(xy[:, 0] - centre[0], xy[:, 1] - centre[1]) > radius
                use = ~far & ~keep[nodes_of(G, xy)]
                if use.sum() < 12:
                    continue
                z = G2.at(xy[:, 0], xy[:, 1])
                t = np.gradient(xy, axis=0)
                t /= np.maximum(np.hypot(t[:, 0], t[:, 1]), 1e-6)[:, None]
                nrm = np.stack([-t[:, 1], t[:, 0]], 1) * min(hw, 3.0)
                zl, zr = G2.at(*(xy + nrm).T), G2.at(*(xy - nrm).T)
                cf = np.abs(zl - zr) / (2 * min(hw, 3.0))
                g = np.full(len(z), np.nan)
                g[3:-3] = (z[6:] - z[3:-3]) / 3 - (z[3:-3] - z[:-6]) / 3
                m = ndimage.uniform_filter1d(z, size=21, mode="nearest")
                n += use.sum(); cross += (cf[use] > 0.06).sum(); crease += (np.abs(g[use]) > 0.06).sum()
                cross2 += (cf[use] > 0.15).sum(); crease2 += (np.abs(g[use]) > 0.15).sum()
                sq += ((z - m)[use] ** 2).sum()
                off = np.abs(z - m) * use
                k = int(np.argmax(off))
                if off[k] > worst[0]:
                    worst = (float(off[k]), [round(float(xy[k, 0]), 1), round(float(xy[k, 1]), 1)])
    return {"samples": int(n), "crossfall_over_6pc": int(cross), "creases_over_6pc": int(crease),
            "crossfall_over_15pc": int(cross2), "creases_over_15pc": int(crease2), "off_mean_cm": round(float(np.sqrt(sq / max(n, 1))) * 100, 2),
            "worst_off_m": round(worst[0], 2), "worst_at": worst[1]}


def report(T, G, game, centre, radius, keep, on):
    """The roads' and the footways' evenness apiece: a car feels the first, and a 5 m grid can hold only the first level."""
    return {k: evenness(T, G, game, centre, radius, keep, on, (k,)) for k in ("road", "foot")}


def run(cid, measure=False, force=False, radius=300.0, only_holes=False, dry=False):
    out = os.path.join(ROOT, "web", "data", cid)
    gp, sp, tp, lp = (os.path.join(out, f) for f in ("game.json", "scene.json", "terrain.json", "landmarks.json"))
    game, scene = json.load(open(gp, encoding="utf8")), json.load(open(sp, encoding="utf8"))
    landmarks = json.load(open(lp, encoding="utf8")) if os.path.exists(lp) else None
    t = game["terrain"]
    Tc = grid(t)  # the ground as it is now: the lines lie on it
    if not t.get("levelled") and not measure:
        save_survey(cid, t)  # fresh from game_data.py
    T = load_survey(cid, t) if os.path.exists(survey_path(cid)) else Tc
    x0, y1 = scene["frame"]["x"][0], scene["frame"]["y"][1]
    G, Gc = Ground(T, x0, y1, t["cell"]), Ground(Tc, x0, y1, t["cell"])
    on_ground(cid, game, Gc)
    keep, laid = protected(game, scene, landmarks, G, out)
    # a railway's bed on an embankment is built (its walls, its bridges): the ground under and beside it is nobody's
    # survey to keep, outside the hero levels (viaduct())
    gy, gx = np.mgrid[0:T.shape[0], 0:T.shape[1]]
    hero = np.zeros(T.shape, bool)
    for h in game.get("hero", []):
        if h.get("at") and h.get("r") and not h.get("graded"):
            hero |= np.hypot(x0 + gx * t["cell"] - h["at"][0], y1 - gy * t["cell"] - h["at"][1]) < h["r"] + 2 * t["cell"]
    # (... and inside a level that says so, hero[].viaduct: the Scramble's, whose bed north of the girder bridge stood
    # on the survey's earth as a paved mound until the level was built again on the ground without it, issue 158)
    opened = np.zeros(T.shape, bool)
    for h in game.get("hero", []):
        if h.get("at") and h.get("r") and h.get("viaduct"):
            opened |= np.hypot(x0 + gx * t["cell"] - h["at"][0], y1 - gy * t["cell"] - h["at"][1]) < h["r"] + 2 * t["cell"]
    via = viaduct(G, game) & (~hero | opened)
    keep, laid = keep & ~via, laid & ~via
    centre = game["start"]["at"]
    rep = {"city": cid, "graded": t.get("levelled", 0), "radius_m": radius, "now": report(Tc, G, game, centre, radius, keep, Gc),
           "map_now": report(Tc, G, game, centre, 1e9, keep, Gc)}
    # (a hole is filled under a landmark's paving too: the ground under its edge is the hole's rim)
    fill = lambda A: holes(A, Ground(A, x0, y1, t["cell"]), game, protected(game, scene, None, G, out, raised=False)[0], raised_parts(G, out), Gc)
    if only_holes:
        # what the test finds on the grid as it is (the grading fills the hero levels' own, below)
        rep["holes"] = fill(Tc)[2]
        return rep
    if measure or (t.get("levelled") == VERSION and not force):
        return rep
    wm = game["water"]
    water = np.unpackbits(np.frombuffer(base64.b64decode(wm["bits"]), np.uint8))[:T.size].reshape(T.shape).astype(bool)
    new, alpha = level(T, G, game, keep, Gc, laid, water)
    # the survey's holes in the hero levels, filled on the graded ground (holes())
    new, _, rep["holes"] = fill(new)
    rep["hole_nodes"] = int(sum(h["nodes"] for h in rep["holes"] if h["filled"]))
    # the ground between the streets, stretched from them (lots())
    # (every hero level's ground stays as it is now, whether or not the level draws it: each was built and looked at
    # on this ground, and the membrane is fixed along it)
    held = hero & ~via
    # (and the ground a landmark stands on: protected() keeps what lies under its flat faces for the streets, but a
    # hoarding, a crane's mast or a wall has only its feet on the ground, and with a lump of the survey taken from
    # under them the story's frame 5 hoarding hung 3 m in the air)
    import levels
    held |= stood(landmarks, Gc, levels.record(cid)) & ~(alpha >= 0.999) & ~via
    new = np.where(held, Tc, new)
    streets_only = new
    new, lot = lots(new, G, game, keep | held, alpha, water, out, Gc, via)
    rep["lot_nodes"] = int((np.abs(new - streets_only) >= 0.05).sum())
    new = np.round(new / t["scale"]) * t["scale"]  # (as it is written, so that what is measured is what is walked)
    rep["nodes"] = int((np.abs(new - T) >= 0.005).sum())
    rep["moved_max_m"] = round(float(np.abs(new - T).max()), 2)
    rep["surveyed"] = report(T, G, game, centre, radius, keep, Gc)
    rep["after"] = report(new, G, game, centre, radius, keep, Gc)
    # kept only if it makes the whole map's carriageways more even: fewer steep cross-falls and no more sharp creases
    # than the survey has (a footway is narrower than a cell, and where one crosses a street's bank it gains a crease
    # the survey's slope did not have: reported, not a reason to leave the cars on a tilted road)
    b, a = report(T, G, game, centre, 1e9, keep, Gc), report(new, G, game, centre, 1e9, keep, Gc)
    rep["map"] = {kind: {k: [b[kind][k], a[kind][k]] for k in ("samples", "crossfall_over_15pc", "creases_over_15pc")} for kind in b}
    if a["road"]["creases_over_15pc"] > b["road"]["creases_over_15pc"] or a["road"]["crossfall_over_15pc"] > b["road"]["crossfall_over_15pc"]:
        rep["kept_as_surveyed"] = True
        return rep
    if dry:   # (--settled: what a second grading would move; nothing is written)
        rep["would_move"] = int((np.abs(new - Tc) >= 0.05).sum())
        rep["would_rebase"] = rebase(cid, Ground(new, x0, y1, t["cell"]), lot, game, scene, dry=True).get("buildings", 0)
        return rep
    # the paths' and the props' points on the old ground, onto the new (within 15 cm of it: a deck stays)
    Gn = Ground(new, x0, y1, t["cell"])
    pts = 0
    def reground(flat, on=None):
        nonlocal pts
        a = np.asarray(flat, np.float64).reshape(-1, 3) / 10
        if not len(a):
            return
        if on is None:
            on = np.abs(a[:, 2] - Gc.at(a[:, 0], a[:, 1])) < 0.15
        nz = np.round(Gn.at(a[:, 0], a[:, 1]) * 10)
        ch = on & (nz != np.round(a[:, 2] * 10))
        for i in np.nonzero(ch)[0]:
            flat[3 * i + 2] = int(nz[i])
        pts += int(ch.sum())
    for kind in game["paths"].values():
        for e in kind:
            reground(e["p"], e.pop("_on", None))
    for flat in game.get("props", {}).values():
        reground(flat)
    rep["points"] = pts
    rep["rebased"] = rebase(cid, Gn, lot, game, scene)  # (the buildings of the lots, set down on them)
    t.update(data=encode(new, t["scale"]), levelled=VERSION)
    json.dump(game, open(gp, "w", encoding="utf8"), separators=(",", ":"), ensure_ascii=False)
    record_even(cid)   # (what check() holds the map to from now on)
    # the street lights stand along the roads at the roads' heights (night.json, baked from game.json): left as they
    # were, a pole's foot hung over ground that had come down or stood under ground that had come up, its head at the
    # road's surface, and your car met a lamp post nobody could see
    if os.path.exists(os.path.join(out, "night.json")):
        import night_lights
        night_lights.write(out, game)
    # the viewer's 10 m grid: every other node where the game's changed
    if os.path.exists(tp):
        V = json.load(open(tp, encoding="utf8"))
        vs = scene["terrain"].get("scale", 0.1)
        v = np.frombuffer(base64.b64decode(V["data"]), "<i2").reshape(V["ny"], V["nx"]).astype(np.float64) * vs
        step = int(round(scene["terrain"]["cell"] / t["cell"]))
        moved = np.abs(new - Tc) >= 0.005
        sub, m = new[::step, ::step][:v.shape[0], :v.shape[1]], moved[::step, ::step][:v.shape[0], :v.shape[1]]
        v[:sub.shape[0], :sub.shape[1]][m] = sub[m]
        V["data"] = encode(v, vs)
        json.dump(V, open(tp, "w", encoding="utf8"))
        rep["viewer_nodes"] = int(m.sum())
    return rep


class Floor(Ground):
    """The ground with the hero levels' drawn floors over it (game.json "patches" marked smooth, pipeline/hero_floor.py),
    read as nav.js reads them: what is walked and driven on inside a level."""

    def __init__(self, T, x0, y1, cell, game):
        super().__init__(T, x0, y1, cell)
        self.patches = []
        for p in game.get("patches", []):
            if p.get("smooth"):
                z = np.frombuffer(base64.b64decode(p["data"]), "<i2").reshape(p["ny"], p["nx"]).astype(np.float64)
                self.patches.append((p, np.where(z == -32768, np.nan, z / 100)))
        self.lifts = [(h["at"], h["r"], h.get("lift", 0.0)) for h in game.get("hero", []) if h.get("at") and h.get("r")]
        self.heroes = {h["id"]: h for h in game.get("hero", []) if h.get("at") and h.get("r")}

    def at(self, x, y):
        x, y = np.asarray(x, np.float64), np.asarray(y, np.float64)
        z = super().at(x, y)
        for p, Z in self.patches:
            fx, fy = (x - p["x0"]) / p["cell"] - 0.5, (y - p["y0"]) / p["cell"] - 0.5
            ok = (fx >= 0) & (fy >= 0) & (fx < p["nx"] - 1) & (fy < p["ny"] - 1)
            h = self.heroes.get(p.get("hero"))
            if h:  # (a level's floor only within its circle, as nav.js patchAt reads it)
                ok &= np.hypot(x - h["at"][0], y - h["at"][1]) <= h["r"]
            c0, r0 = np.clip(np.floor(fx).astype(int), 0, p["nx"] - 2), np.clip(np.floor(fy).astype(int), 0, p["ny"] - 2)
            tx, ty = fx - c0, fy - r0
            v = (Z[r0, c0] * (1 - tx) + Z[r0, c0 + 1] * tx) * (1 - ty) + (Z[r0 + 1, c0] * (1 - tx) + Z[r0 + 1, c0 + 1] * tx) * ty
            z = np.where(ok & np.isfinite(v), v, z)
        return z


# what tools/check.sh holds a live map's carriageways to (shares of the samples a metre apart along every road on the
# ground): the graded maps stand at 0.6 to 1.3 % and 0.12 to 0.16 % map-wide, the surveys at 2.7 to 7.3 % and 0.2 to 0.8 %
MAX_CROSSFALL_15 = 0.016    # cross-falls of over 15 %, map-wide
MAX_CREASES_15 = 0.0025     # changes of grade of over 15 % in 3 m, map-wide
MAX_START_CROSSFALL_15 = 0.01  # cross-falls of over 15 % within 300 m of the start
MAX_LEVEL_CROSSFALL_15 = 0.02  # and on the floor a graded hero level draws (the Scramble, issue 522)


def check(cid, data=None, measure_only=False):
    """Is the map's ground graded by this method, and its carriageways as even as that leaves them? Lines of 'ok' or
    'FAIL' (tools/check.sh). `data`: another copy of the map's data folder (a counterexample's)."""
    out = data or os.path.join(ROOT, "web", "data", cid)
    game, scene = json.load(open(os.path.join(out, "game.json"), encoding="utf8")), json.load(open(os.path.join(out, "scene.json"), encoding="utf8"))
    lp = os.path.join(out, "landmarks.json")
    landmarks = json.load(open(lp, encoding="utf8")) if os.path.exists(lp) else None
    t = game["terrain"]
    fails = []
    if t.get("levelled") != VERSION:
        fails.append(f"its ground is not graded by this method (terrain.levelled {t.get('levelled')}, method {VERSION}): python pipeline/street_ground.py --city {cid}, then pipeline/pack.py")
    if not os.path.exists(survey_path(cid)):
        return [f"FAIL {cid}: no kept survey ({os.path.relpath(survey_path(cid), ROOT)}): the ground cannot be graded again"]
    Tc, T = grid(t), load_survey(cid, t)
    x0, y1 = scene["frame"]["x"][0], scene["frame"]["y"][1]
    G, Gc = Ground(T, x0, y1, t["cell"]), Ground(Tc, x0, y1, t["cell"])
    keep, _ = protected(game, scene, landmarks, G, out)
    # (which points of the roads lie on the ground: as settled against the survey, not as the ground is now. Read from
    # the ground as it is, a bump under a road lifted the road off it and took it out of what is measured: a 2 m bump
    # under the Scramble passed, 10 December 2026, docs/LEARNING.md)
    on_ground(cid, game, G, write=False)
    centre = game["start"]["at"]
    m, s0 = evenness(Tc, G, game, centre, 1e9, keep, Gc, ("road",)), evenness(T, G, game, centre, 1e9, keep, Gc, ("road",))
    if measure_only:
        return m
    near = evenness(Tc, G, game, centre, 300.0, keep, Gc, ("road",))
    share = lambda e, k: e[k] / max(e["samples"], 1)
    for e, k, lim, what in ((m, "crossfall_over_15pc", MAX_CROSSFALL_15, "of its roads tilt over 15 % across"),
                            (m, "creases_over_15pc", MAX_CREASES_15, "of its roads crease over 15 %"),
                            (near, "crossfall_over_15pc", MAX_START_CROSSFALL_15, "of the roads within 300 m of the start tilt over 15 % across")):
        if share(e, k) > lim:
            fails.append(f"{share(e, k):.2%} {what} ({e[k]} of {e['samples']} m; at most {lim:.2%})")
    for k in ("crossfall_over_15pc", "creases_over_15pc"):
        if m[k] > s0[k]:
            fails.append(f"its roads are less even than the survey's ({k} {s0[k]} -> {m[k]})")
    # (and no less even than the grading left them, as it recorded: the shares above are map-wide, with room for a 2 m
    # bump on a road to add two creases and pass, and the survey is several times rougher than any graded map. The
    # counts are the grid's own, the same on every run; a grading records them again: record_even(), --record-even)
    even = (json.load(open(survey_path(cid), encoding="utf8")).get("even") or {}) if os.path.exists(survey_path(cid)) else {}
    for k in ("crossfall_over_15pc", "creases_over_15pc"):
        if k in even and m[k] > even[k]:
            near_at = f" (the worst a road stands off its own 20 m mean: {m['worst_off_m']} m at {m['worst_at']})"
            fails.append(f"its roads are less even than the grading left them ({k} {even[k]} -> {m[k]}){near_at}: grade again "
                         f"(python pipeline/street_ground.py --city {cid} --force), or, for a change of the ground on purpose, "
                         f"--record-even with the reason in the commit")
    # (and the record no looser than the ground: a record left from a rougher map holds nothing. The roads were laid
    # again evener, 507 creases recorded over 449 measured, and a 2 m bump adding two passed, December 2026. The
    # counts are deterministic, so a record stands exactly as measured or is recorded again with the change)
    for k in ("crossfall_over_15pc", "creases_over_15pc"):
        if k in even and m[k] < even[k]:
            fails.append(f"its evenness record is looser than its roads ({k} recorded {even[k]}, measured {m[k]}): it would let "
                         f"a bump pass. Record it again with the change that made the roads evener "
                         f"(python pipeline/street_ground.py --city {cid} --record-even)")
    if not even:
        fails.append(f"no evenness recorded for its graded roads ({os.path.relpath(survey_path(cid), ROOT)} 'even'): "
                     f"python pipeline/street_ground.py --city {cid} --record-even")
    # the floor a graded hero level draws: its carriageways as walked (the level's own patch over the grid)
    lv = ""
    F = Floor(Tc, x0, y1, t["cell"], game)
    for h in game.get("hero", []):
        if h.get("graded") and h.get("at") and h.get("r"):
            e = floor_evenness(F, game, h["at"], h["r"] - 5.0, Gc)
            lv += f"; {h['id']}'s drawn floor {e['crossfall_over_15pc']} of {e['samples']} m over 15 %"
            if share(e, "crossfall_over_15pc") > MAX_LEVEL_CROSSFALL_15:
                fails.append(f"{share(e, 'crossfall_over_15pc'):.2%} of the roads on {h['id']}'s drawn floor tilt over 15 % across ({e['crossfall_over_15pc']} of {e['samples']} m; at most {MAX_LEVEL_CROSSFALL_15:.0%}): rebuild the level on the graded ground (docs/HERO.md)")
    if fails:
        return [f"FAIL {cid}: {f}" for f in fails]
    return [f"ok   {cid}: roads over 15 % across {m['crossfall_over_15pc']} of {m['samples']} m (surveyed {s0['crossfall_over_15pc']}), creases over 15 % {m['creases_over_15pc']} (surveyed {s0['creases_over_15pc']}), off a 20 m mean {m['off_mean_cm']} cm{lv}"]


def record_even(cid):
    """keep the graded roads' counts (crosses and creases over 15 %) with the survey, for check() to hold the map to"""
    m = check(cid, measure_only=True)
    sp = survey_path(cid)
    sv = json.load(open(sp, encoding="utf8"))
    sv["even"] = {k: m[k] for k in ("crossfall_over_15pc", "creases_over_15pc", "samples")}
    json.dump(sv, open(sp, "w", encoding="utf8"))
    print(f"recorded {cid}: {sv['even']}")


def floor_evenness(F, game, centre, radius, on):
    """evenness() of the roads within radius of centre, on a floor read through F.at (a hero level's)."""
    n = cross = cross6 = 0
    for e in game["paths"]["road"]:
        hw = half_width(e, "road")
        for xy in runs(e, on):
            use = np.hypot(xy[:, 0] - centre[0], xy[:, 1] - centre[1]) < radius
            if use.sum() < 12:
                continue
            t = np.gradient(xy, axis=0)
            t /= np.maximum(np.hypot(t[:, 0], t[:, 1]), 1e-6)[:, None]
            nrm = np.stack([-t[:, 1], t[:, 0]], 1) * min(hw, 3.0)
            cf = np.abs(F.at(*(xy + nrm).T) - F.at(*(xy - nrm).T)) / (2 * min(hw, 3.0))
            n += use.sum(); cross += (cf[use] > 0.15).sum(); cross6 += (cf[use] > 0.06).sum()
    return {"samples": int(n), "crossfall_over_15pc": int(cross), "crossfall_over_6pc": int(cross6)}


def live():
    idx = json.load(open(os.path.join(ROOT, "cities", "index.json"), encoding="utf8"))
    parked = set(idx.get("parked", []))
    return [c["id"] for c in idx["cities"] if c.get("status") == "live" and c["id"] not in parked and os.path.exists(os.path.join(ROOT, "web", "data", c["id"], "game.json"))]


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--city")
    ap.add_argument("--live", action="store_true", help="every live city")
    ap.add_argument("--measure", action="store_true", help="only print how even the streets round the start are")
    ap.add_argument("--force", action="store_true", help="grade a city again")
    ap.add_argument("--holes", action="store_true", help="only list the survey's holes the test finds on the grid as it is (the grading fills those in the hero levels)")
    ap.add_argument("--check", action="store_true", help="fail where a map's ground is not graded by this method, or its roads are not as even as that leaves them (tools/check.sh)")
    ap.add_argument("--record-even", action="store_true", help="keep the graded roads' evenness with the survey, for --check to hold the map to (a change of the ground on purpose)")
    ap.add_argument("--data", help="with --check: another copy of the map's data folder (a counterexample's)")
    ap.add_argument("--settled", action="store_true", help="grade again without writing: fail if the ground or a building would move (the grading is a function of the survey, not of itself)")
    ap.add_argument("--radius", type=float, default=300.0, help="the measure's radius round the start (m)")
    a = ap.parse_args()
    if a.record_even:
        for cid in (live() if a.live else [a.city]):
            record_even(cid)
        raise SystemExit(0)
    if a.check:
        lines = [ln for cid in (live() if a.live else [a.city]) for ln in check(cid, a.data)]
        print("\n".join(lines))
        raise SystemExit(any(ln.startswith("FAIL") for ln in lines))
    if a.settled:
        bad = 0
        for cid in (live() if a.live else [a.city]):
            r = run(cid, force=True, dry=True)
            n, b = r.get("would_move", 0), r.get("would_rebase", 0)
            bad += n + b
            print(f"{'FAIL' if n + b else 'ok'} {cid}: a second grading would move {n} nodes and {b} buildings")
        raise SystemExit(bad > 0)
    for cid in (live() if a.live else [a.city]):
        print(json.dumps(run(cid, a.measure, a.force, a.radius, a.holes)), flush=True)


if __name__ == "__main__":
    main()
