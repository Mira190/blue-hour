"""Shibuya through the years: the data of the walk's time view (web/game/then.js; docs/PAST.md, "Shibuya through the
years"). Writes web/data/shibuya/then.json, fetched only when the view is opened.

    python3 cities/shibuya/then.py

What it holds:
  - eras: the six stops of the view (1964, 1973, the 1990s, 2012, today, the plans), each with the year it is seen at,
    its street lamps' colour (lamp), the grade of its picture (grade) and its traffic (cars).
  - city: today's buildings round the Scramble (within R of it) that did not stand in every era: [key, from, to],
    key their OpenStreetMap way, else their centre to the metre ("x,y"); from: the year it opened, to: the year it went.
    A building in no row stood in every era.
  - add: what is not in today's map: what stood and is gone (from, to), what stood on a plot before today's building
    (a predecessor), and what is planned (plan: true). Each a ring in metres, its ground (base), height, storey, style,
    wall and roof colours, as buildings.json's rows, so the city's own facade shader draws it (buildings-geo.js).
  - models: the finer models of what is gone, from the story's own (assets/past/past.glb): the Tokyu Bunka Kaikan and
    its dome.
  - lm: the map's landmark meshes by name, and the years each stood (a mesh none names stands in every era).

How a building's years are known (docs/PAST.md): KNOWN, from the sources there; else the rule of the height limit:
until 1963 a building in Japan stood no higher than 31 m (the Building Standard Law's absolute limit, lifted by the
1963 and 1970 amendments), and the orthophotographs of 1961 to 1969 (GSI ort_old10; cities/shibuya/then_aerial.py)
show the blocks round the crossing two to four storeys high, so a building of today over 13 m with no record is not
of 1964 or 1973; over 31 m it is of the 1980s or later (the 1988 to 1990 photographs, gazo4, show the towers of the
crossing's ring standing then that KNOWN names). Where today's building was not yet built, a predecessor stands on its
plot, cut into lots of LOT m along the plot's long side, as low as the era's photographs show: a liberty in its form
(the photographs give the grain, not each house), said so in docs/PAST.md.
"""
import hashlib, json, math, os
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from shapely import affinity

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "web", "data", "shibuya", "then.json")
AT = (368.0, -1002.0)   # the Scramble (city.json game.hero scramble)
R = 300.0               # the ring of buildings that change; the view looks no further for them
LOT = 11.0              # a predecessor's lot along its plot

# The eras: the year each is seen at; its street lamps (linear tint of white: mercury's blue-green white, sodium's
# orange, the fluorescent's cool white, LED's white); its picture's grade (sat: saturation, warm: the print's warmth,
# grain, lift: under 0 the film's firmer contrast, never a grey veil); its traffic (a mix of the body kinds then.js draws: sedan, taxi, bus, truck, three-wheeler, kei).
ERAS = [
    {"id": "1964", "year": 1964.8, "lamp": [0.78, 0.98, 1.0], "grade": {"sat": 0.7, "warm": 0.13, "grain": 0.055, "lift": -0.045},
     "cars": {"n": 26, "mix": {"sedan64": 4, "taxi64": 4, "bus64": 2, "truck64": 2, "three": 2}}},
    {"id": "1973", "year": 1973.9, "lamp": [0.95, 0.86, 0.72], "grade": {"sat": 0.8, "warm": 0.1, "grain": 0.04, "lift": -0.03},
     "cars": {"n": 34, "mix": {"sedan73": 5, "taxi73": 4, "bus73": 2, "truck64": 1, "kei": 1}}},
    {"id": "1990s", "year": 1995.5, "lamp": [1.0, 0.74, 0.46], "grade": {"sat": 0.93, "warm": 0.05, "grain": 0.02, "lift": -0.015},
     "cars": {"n": 40, "mix": {"sedan90": 6, "taxi90": 4, "bus90": 2, "kei": 1, "van90": 1}}},
    {"id": "2012", "year": 2012.5, "lamp": [0.98, 0.9, 0.8], "grade": {"sat": 1.0, "warm": 0.0, "grain": 0.0, "lift": 0.0},
     "cars": {"n": 40, "mix": {"sedan90": 3, "taxi90": 3, "bus90": 1, "hatch12": 3, "van90": 1}}},
    {"id": "today", "year": 2026.9, "lamp": [1.0, 1.0, 1.0], "grade": {"sat": 1.0, "warm": 0.0, "grain": 0.0, "lift": 0.0}, "cars": None},
    {"id": "plan", "year": 2034.0, "lamp": [1.0, 1.0, 1.0], "grade": {"sat": 0.96, "warm": -0.03, "grain": 0.0, "lift": 0.0}, "cars": None},
]

# Today's buildings whose years are recorded (docs/PAST.md, "Sources"): OpenStreetMap way -> (from, to, what)
KNOWN = {
    "w55896465": (1968, None, "Seibu Shibuya, A building"),
    "w136692137": (1968, None, "Seibu Shibuya, B building"),
    "w55895868": (1979, None, "SHIBUYA109"),
    "w116806281": (1987, None, "MAGNET by SHIBUYA109, opened as 109-2"),
    "w136691386": (1999, None, "QFRONT"),
    "w87250190": (2000, None, "Shibuya Mark City East"),
    "w54500467": (2000, None, "Shibuya Mark City"),
    "w204091879": (2012, None, "Shibuya Hikarie"),
    "w623977152": (2018, None, "Shibuya Stream"),
    "w617560918": (2019, None, "Shibuya Scramble Square"),
    "w55588118": (2019, None, "Shibuya Fukuras"),
    "w1200029947": (2023, None, "Shibuya Sakura Stage"),
    "w1031373713": (2024, None, "Shibuya AXSH"),
    "w1333409445": (2019, None, "the Shibunishi deck"),
    "w904652318": (2020, None, "the JR station's new concourse"),
    "w904652357": (2020, None, "the JR station's new building"),
    "w1350895889": (2015, None, "the station's new south exit"),
    "w138594103": (2022, None, "Terrace Shibuya Mitake"),
    "w1391515604": (1987, None, "Seibu's parking building"),
    "w521438304": (2018, None, "Shibuya Stream"),
    "w1238520570": (2023, None, "Shibuya Sakura Stage, Central building"),
    "w139107565": (2023, None, "Park Axis Sakuragaoka West (Shibuya Sakura Stage)"),
    "w139107563": (2023, None, "Park Axis Sakuragaoka South (Shibuya Sakura Stage)"),
    "w55441040": (2001, None, "Cerulean Tower"),
    "w680254745": (2019, None, "Shibuya Solasta"),
    "w1243122188": (2020, None, "MIYASHITA PARK"),
    "w209462774": (2017, None, "Shibuya Cast"),
    "w55441047": (1976, None, "Shibuya Cross Tower"),
    "w140493157": (1998, None, "Shibuya Infos Tower"),
    "w93182025": (1994, None, "Yebisu Garden Place"),
    "w136692138": (1987, None, "Seibu Loft"),
}
# today's buildings of the station that stood in 1964 (the map keeps them: city.json today.keep): by their centre
SURVIVORS = {"Tokyu Toyoko department store, West building (Tokyu Kaikan, 1954)": (392.0, -1083.0),
             "Tokyu Toyoko department store, South building (1970)": (432.0, -1130.0)}
SURVIVOR_FROM = {"Tokyu Toyoko department store, West building (Tokyu Kaikan, 1954)": 1954,
                 "Tokyu Toyoko department store, South building (1970)": 1970}
# the plans (cities/shibuya/today.json sites; docs/PAST.md): what goes from the map, by centre, when they are built
PLAN_GOES = {(392.0, -1083.0): 2027, (432.0, -1130.0): 2027}

# The era colours of a predecessor's walls: mortar and tile of the 1950s and 60s, the brown tile of the 70s
WALLS = {1964: ["#b9b19f", "#a8a291", "#c4bba6", "#9d9584", "#b3a58c"], 1973: ["#a98d70", "#c2b398", "#b7ae9c", "#8f8170", "#c9bfa9"],
         1990: ["#c9c3b6", "#b5b2aa", "#d6d0c2", "#a9a49a", "#c0b49e"]}


def h(s):
    return int(hashlib.md5(str(s).encode()).hexdigest()[:8], 16) / 0xFFFFFFFF


def load():
    d = json.load(open(os.path.join(ROOT, "web", "data", "shibuya", "buildings.json"), encoding="utf8"))
    by = {}
    for s in d["s"]:
        ring = [(s[4][i] / 10, s[4][i + 1] / 10) for i in range(0, len(s[4]), 2)]
        o = by.setdefault(s[0], {"polys": [], "top": 0.0, "base": 1e9, "big": (0.0, None)})
        ar = abs(sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1] for i in range(len(ring)))) / 2
        if ar > o["big"][0]:
            o["big"] = (ar, ring)
        try:
            o["polys"].append(Polygon(ring).buffer(0))
        except Exception:
            continue
        o["top"] = max(o["top"], s[3] / 10)
        o["base"] = min(o["base"], s[1] / 10)
    out = []
    osm_count = {}
    for bi, o in by.items():
        osm = d["b"][bi][6]
        osm_count[osm] = osm_count.get(osm, 0) + 1
    for bi, o in by.items():
        g = unary_union(o["polys"])
        if g.is_empty or g.area < 4:
            continue
        c = g.centroid
        osm = d["b"][bi][6]
        ring = math.hypot(c.x - AT[0], c.y - AT[1]) <= R
        if not ring and osm not in KNOWN:
            continue  # (outside the ring, only a tower of record: the rest are held to their era's height, then.js)
        key = osm if osm and osm_count[osm] == 1 else centre(o["big"][1])
        out.append({"bi": bi, "key": key, "osm": osm, "name": d["b"][bi][0], "geom": g, "top": o["top"], "base": o["base"], "c": (c.x, c.y), "ring": ring})
    return out


def centre(ring):
    """A building with no way of its own is known by the centre of its largest solid's ring, to a tenth of a metre
    (then.js finds it within 2 m: the same sum, its own floats)."""
    A = cx = cy = 0.0
    for i in range(len(ring)):
        x0, y0 = ring[i]; x1, y1 = ring[(i + 1) % len(ring)]
        k = x0 * y1 - x1 * y0
        A += k; cx += (x0 + x1) * k; cy += (y0 + y1) * k
    if abs(A) < 1e-9:
        return [round(sum(p[0] for p in ring) / len(ring), 1), round(sum(p[1] for p in ring) / len(ring), 1)]
    return [round(cx / (3 * A), 1), round(cy / (3 * A), 1)]


def ring_of(poly, base):
    poly = poly.simplify(0.4)
    if poly.geom_type != "Polygon":
        poly = max(poly.geoms, key=lambda p: p.area)
    xy = list(poly.exterior.coords)[:-1]
    if Polygon(xy).exterior.is_ccw is False:
        xy = xy[::-1]
    return [round(v, 1) for p in xy for v in p]


def lots(g, lot=LOT):
    """A plot cut across its long side into lots about `lot` m wide: the grain of the street before today's building."""
    mrr = g.minimum_rotated_rectangle
    pts = list(mrr.exterior.coords)[:-1]
    e0 = (pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]); e1 = (pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])
    L0, L1 = math.hypot(*e0), math.hypot(*e1)
    ax = e0 if L0 >= L1 else e1
    ang = math.degrees(math.atan2(ax[1], ax[0]))
    gr = affinity.rotate(g, -ang, origin=(0, 0))
    x0, y0, x1, y1 = gr.bounds
    n = max(1, round((x1 - x0) / lot))
    w = (x1 - x0) / n
    out = []
    for i in range(n):
        piece = gr.intersection(box(x0 + i * w, y0 - 1, x0 + (i + 1) * w, y1 + 1))
        # deep plots: a second row behind the street's
        if piece.area > 0 and (y1 - y0) > 26:
            ym = (y0 + y1) / 2
            parts = [piece.intersection(box(x0 - 1, y0 - 1, x1 + 1, ym)), piece.intersection(box(x0 - 1, ym, x1 + 1, y1 + 1))]
        else:
            parts = [piece]
        for p in parts:
            p = p.buffer(-0.35)  # a joint between neighbours
            if p.is_empty:
                continue
            for q in (p.geoms if p.geom_type == "MultiPolygon" else [p]):
                if q.area > 12:
                    out.append(affinity.rotate(q, ang, origin=(0, 0)))
    return out


def years(b):
    """(from, to, how) for today's building b."""
    if b["osm"] in KNOWN:
        f, t, what = KNOWN[b["osm"]]
        return f, t, what
    for name, at in SURVIVORS.items():
        if math.hypot(b["c"][0] - at[0], b["c"][1] - at[1]) < 14:
            to = next((y for k, y in PLAN_GOES.items() if math.hypot(b["c"][0] - k[0], b["c"][1] - k[1]) < 14), None)
            return SURVIVOR_FROM[name], to, name
    if b["top"] <= 13.0:
        return None, None, "low"
    if b["top"] <= 31.0:
        return 1975, None, "rule: over 13 m"
    return 1985, None, "rule: over 31 m"


def building(name, ring, base, top, storey, style, wall, roof, f, t, **kw):
    o = {"n": name, "ring": ring, "base": round(base, 1), "top": round(top, 1), "storey": storey, "style": style, "wall": wall, "roof": roof, "from": f, "to": t}
    o.update(kw)
    return o


def main():
    B = load()
    city, add = [], []
    for b in B:
        f, t, how = years(b)
        if f is None and t is None:
            continue
        city.append([b["key"], f, t])
        if f is None or f <= 1964 or not b["ring"] or how.startswith("the JR") or how.startswith("the Shibunishi") or b["osm"] in ("w617560918", "w55588118", "w204091879", "w623977152", "w136691386"):
            continue  # stood in 1964, or its plot is drawn by `add` below (the station's own, the Tokyu buildings')
        # what stood on its plot before it: low lots in 1964; where it came after the 1970s, the 1970s' taller ones
        for i, p in enumerate(lots(b["geom"])):
            r = h(f"{b['key']}:{i}")
            fl64 = 2 + int(r * 2.6)  # two to four storeys
            st = 3.1 + 0.3 * h(f"st{b['key']}{i}")
            wall = WALLS[1964][int(h(f"w{b['key']}{i}") * 5)]
            if f <= 1990 or f is None:
                add.append(building("", ring_of(p, b["base"]), b["base"], fl64 * st + 0.6, round(st, 2), "mixed" if fl64 > 2 else "retail", wall, "#7d7b76", 1900, f))
            else:  # it stood from the 1970s on a plot built again later: low until 1975, then four to eight storeys
                add.append(building("", ring_of(p, b["base"]), b["base"], fl64 * st + 0.6, round(st, 2), "mixed", wall, "#7d7b76", 1900, 1975))
                fl90 = 4 + int(h(f"9{b['key']}{i}") * 4.6)
                add.append(building("", ring_of(p, b["base"]), b["base"], fl90 * 3.3 + 0.8, 3.3, "office" if fl90 > 6 else "mixed", WALLS[1973][int(h(f"x{b['key']}{i}") * 5)], "#76746f", 1975, f))
    # ---- what is gone, by its own record (docs/PAST.md, "Sources")
    by_osm = {b["osm"]: b for b in B if b["osm"]}
    def site(osm):
        b = by_osm[osm]
        return b["geom"], b["base"]
    # the Tokyu Toyoko department store's East building (1934 to 2013), on Scramble Square's site: its north part,
    # seven storeys over the station, the Ginza line in at its third floor
    g, base = site("w617560918")
    x0, y0, x1, y1 = g.bounds
    east = g.intersection(box(x0, y0 + 0.42 * (y1 - y0), x1, y1)).buffer(-1.5)
    add.append(building("Tokyu Toyoko department store, East building", ring_of(east, base), base, 34.0, 4.6, "retail", "#cfc7b4", "#77756f", 1934, 2013, sign="toyoko"))
    # the Minegishi Building (1960), on QFRONT's corner until QFRONT was built in 1999: a bank on its ground floor and
    # the Shibuya Takarazuka theatre in it; seven storeys (its height is not recorded: as the 1992 photograph has it)
    g, base = site("w136691386")
    add.append(building("Minegishi Building", ring_of(g.buffer(-0.6), base), base, 7 * 3.6 + 0.6, 3.6, "retail", "#cdc6b6", "#76746f", 1960, 1997, sign="minegishi"))
    for i, p in enumerate(lots(g)):
        add.append(building("", ring_of(p, base), base, (2 + int(h(f"mg{i}") * 2)) * 3.2 + 0.6, 3.2, "mixed", WALLS[1964][i % 5], "#7d7b76", 1900, 1960))
    # the Toyoko line's terminal, at its south: a long low shed over the platforms on the viaduct (1964 to 2013)
    south = g.intersection(box(x0, y0, x1, y0 + 0.40 * (y1 - y0))).buffer(-2.5)
    add.append(building("Tokyu Toyoko line terminal", ring_of(south, base), base, 14.0, 7.0, "industrial", "#c9c6bd", "#d9d6cc", 1934, 2013, roof_shape="round"))
    # Tokyu Plaza Shibuya (the Shibuya Tokyu Building, 1965 to 2015) on Shibuya Fukuras's plot
    g, base = site("w55588118")
    add.append(building("Tokyu Plaza Shibuya", ring_of(g.buffer(-1.0), base), base, 41.0, 4.2, "retail", "#d4cfc2", "#7a7a76", 1965, 2015, sign="plaza"))
    # before 1965 on that plot, and before 2018 on Shibuya Stream's (the Toyoko line's tracks and the river walled
    # under them): low lots and the viaduct's shed
    for i, p in enumerate(lots(g)):
        add.append(building("", ring_of(p, base), base, (2 + int(h(f"pl{i}") * 2)) * 3.2 + 0.6, 3.2, "mixed", WALLS[1964][i % 5], "#7d7b76", 1900, 1965))
    g, base = site("w623977152")
    add.append(building("Toyoko line viaduct", ring_of(g.buffer(-3.0), base), base, 9.0, 9.0, "plain", "#9c988e", "#6f6e6a", 1927, 2013))
    # ---- the plans (cities/shibuya/today.json sites; docs/PAST.md): drawn white, as a model of what is to come
    today = json.load(open(os.path.join(ROOT, "cities", "shibuya", "today.json"), encoding="utf8"))
    base_at = lambda x, y: min((b["base"] for b in B if b["geom"].distance(Polygon([(x - 1, y - 1), (x + 1, y - 1), (x + 1, y + 1), (x - 1, y + 1)])) < 30), default=15.0)
    PLAN_H = {"Shibuya Upper West Project": (155.7, 2029), "Dogenzaka 2-chome South": (155.0, 2027)}  # (MITAKE Link Park: no height found; not drawn)
    for s in today["sites"]:
        nm = next((k for k in PLAN_H if s["name"].startswith(k)), None)
        if not nm:
            continue
        pg = Polygon(s["ring"]).buffer(0)
        c = pg.centroid
        add.append(building(nm, ring_of(pg, 0), base_at(c.x, c.y), PLAN_H[nm][0], 4.2, "glass", "#e9e8e4", "#e9e8e4", PLAN_H[nm][1], None, plan=True))
    # Scramble Square's West and Central buildings, on the Toyoko store's West and South buildings' plots (2027 on)
    keep = Polygon(json.load(open(os.path.join(ROOT, "cities", "shibuya", "city.json"), encoding="utf8"))["today"]["keep"][0]["ring"])
    w = keep.intersection(box(350, -1110, 460, -1050)).buffer(-1)
    cen = keep.intersection(box(350, -1175, 460, -1110)).buffer(-1)
    add.append(building("Shibuya Scramble Square, West building", ring_of(w, 15), 15.0, 76.0, 4.4, "glass", "#e9e8e4", "#e9e8e4", 2031, None, plan=True))
    add.append(building("Shibuya Scramble Square, Central building", ring_of(cen, 15), 15.0, 61.0, 4.4, "glass", "#e9e8e4", "#e9e8e4", 2031, None, plan=True))
    # ---- the landmark meshes (landmarks.json) by name: the years they stood; a mesh none names stands in every era
    lm = [
        ["^scramble_x_paint$", 1973, None, "the scramble's paint: diagonal crossing from 1973"],
        ["^scramble_x_qf_", 1999, None, "QFRONT"], ["^scramble_qfront", 1999, None, "QFRONT"],
        ["^scramble_st_", 1968, None, "Seibu's fronts"],
        ["^sky_", 2019, None, "SHIBUYA SKY"],
        ["^p5_screens$", 1999, None, "the big screens"], ["^p5_screen_frame$", 1999, None, "the big screens"],
        ["^p5_lit_atlas_print$", 1999, None, "the screens' prints"],
        ["^p5_crane_yellow$", 2024, None, "today's cranes"], ["^p5_lit_aviation$", 2000, None, "the towers' warning lights"],
        ["^p5_white_wall$", 2019, None, "today's hoardings"], ["^p5_concrete$", 2019, None, "today's works"],
        ["^scramble_x_(dark|print|atlas|alu|fin|skin|light|shop|panel|glass|frame|gate|clap|bk_|guard|tactile|pass_|station|koban|red_lamp|tread|riser|tile)", 2019, None, "today's fronts round the crossing (the hero level's landmark parts)"],
        ["^scramble_x_koban$", 2008, None, "the koban"],
        # today's signs and their backs, merged over the whole map (landmarks.json): before 2012 none of them
        ["^sign_back$", 2012, None, "today's signs' backs"], ["^scramble_x_jr_steel$", 1999, None, "the steel of the roofs' hoardings round the crossing, merged with the railway bridge's (landmarks.json): before QFRONT, none of it"], ["^p5_deck_", 2019, None, "the west deck's stairs and walk"], ["^p5_steel_dark$", 2012, None, "today's signs' frames"], ["^p5_lit_atlas$", 2012, None, "today's lit signs"],
    ]
    models = [{"node": "dome", "n": "Tokyu Bunka Kaikan and the Gotoh Planetarium", "from": 1956, "to": 2003}]
    out = {"note": "Shibuya through the years (cities/shibuya/then.py; docs/PAST.md)", "at": list(AT), "r": R,
           "eras": ERAS, "city": city, "add": add, "lm": lm, "models": models,
           "sources": "docs/PAST.md, \"Shibuya through the years\""}
    json.dump(out, open(OUT, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    print(f"{OUT}: {len(city)} of today's buildings dated, {len(add)} added ({sum(1 for a in add if a.get('plan'))} planned), {os.path.getsize(OUT) // 1024} KB")


if __name__ == "__main__":
    main()
