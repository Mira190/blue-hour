"""The time view's evidence (docs/PAST.md, "Shibuya through the years"): the Geospatial Information Authority of
Japan's orthophotographs of the years round each era (GSI tiles, 出典：国土地理院), with the map's buildings near the
Scramble drawn over them, numbered, so that which of today's buildings stood in each era can be read by eye and
written into cities/shibuya/then.py (AERIAL). Also the sheets the reading was done from, for anyone to check it again.

    python3 cities/shibuya/then_aerial.py [out_dir]       (tiles cached in data/raw/shibuya/gsi/)

Layers: ort_old10 (1961 to 1969), gazo1 (1974 to 1978), gazo4 (1988 to 1990), ort (the latest).
"""
import io, json, math, os, sys, urllib.request
from PIL import Image, ImageDraw, ImageFont
from pyproj import Transformer

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CITY = json.load(open(os.path.join(ROOT, "cities", "shibuya", "city.json"), encoding="utf8"))
LON0, LAT0 = CITY["origin"]
INV = Transformer.from_crs(f"+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +x_0=0 +y_0=0 +ellps=WGS84 +units=m +no_defs", "EPSG:4326", always_xy=True)
LAYERS = {"ort_old10": "png", "gazo1": "jpg", "gazo4": "jpg", "ort": "jpg"}
Z = 17
UA = "BlueHour/1.0 (+https://github.com/Mira190/blue-hour)"
CACHE = os.path.join(ROOT, "data", "raw", "shibuya", "gsi")


def tile(layer, x, y):
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, f"{layer}_{Z}_{x}_{y}.{LAYERS[layer]}")
    if not os.path.exists(p):
        req = urllib.request.Request(f"https://cyberjapandata.gsi.go.jp/xyz/{layer}/{Z}/{x}/{y}.{LAYERS[layer]}", headers={"User-Agent": UA})
        open(p, "wb").write(urllib.request.urlopen(req, timeout=30).read())
    return Image.open(p).convert("RGB")


def px(lon, lat):
    n = 2 ** Z
    return (lon + 180) / 360 * n * 256, (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n * 256


def buildings(centre, r):
    d = json.load(open(os.path.join(ROOT, "web", "data", "shibuya", "buildings.json"), encoding="utf8"))
    out = {}
    for s in d["s"]:
        ring = s[4]
        cx, cy = sum(ring[0::2]) / len(ring) * 2 / 10, sum(ring[1::2]) / len(ring) * 2 / 10
        if math.hypot(cx - centre[0], cy - centre[1]) > r:
            continue
        o = out.setdefault(s[0], {"rings": [], "h": 0, "name": d["b"][s[0]][0], "osm": d["b"][s[0]][6]})
        o["rings"].append([(ring[i] / 10, ring[i + 1] / 10) for i in range(0, len(ring), 2)])
        o["h"] = max(o["h"], s[3] / 10)
    return out


def sheet(layer, centre, half, B, out, scale=3.0):
    lon, lat = INV.transform(centre[0], centre[1])
    cx, cy = px(lon, lat)
    mpp = 156543.03392 * math.cos(math.radians(lat)) / 2 ** Z
    span = half / mpp
    x0, y0, x1, y1 = int((cx - span) // 256), int((cy - span) // 256), int((cx + span) // 256), int((cy + span) // 256)
    mos = Image.new("RGB", ((x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256))
    for tx in range(x0, x1 + 1):
        for ty in range(y0, y1 + 1):
            mos.paste(tile(layer, tx, ty), ((tx - x0) * 256, (ty - y0) * 256))
    k = scale * mpp  # output pixels per tile pixel
    box = (cx - span - x0 * 256, cy - span - y0 * 256, cx + span - x0 * 256, cy + span - y0 * 256)
    W = int(2 * half * scale)
    im = mos.crop(tuple(int(v) for v in box)).resize((W, W), Image.LANCZOS)
    dr = ImageDraw.Draw(im)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 13)
    except OSError:
        font = ImageFont.load_default()
    def P(x, y):
        lo, la = INV.transform(x, y)
        X, Y = px(lo, la)
        return ((X - (cx - span)) / (2 * span) * W, (Y - (cy - span)) / (2 * span) * W)
    for bi, b in B.items():
        col = (255, 60, 60) if b["h"] > 31 else (255, 210, 0) if b["h"] > 13 else (80, 200, 255)
        for ring in b["rings"]:
            dr.line([P(*q) for q in ring + ring[:1]], fill=col, width=1)
        xs = [q[0] for r in b["rings"] for q in r]; ys = [q[1] for r in b["rings"] for q in r]
        tx, ty = P(sum(xs) / len(xs), sum(ys) / len(ys))
        if b["h"] > 13:
            dr.text((tx - 12, ty - 7), str(bi), fill=(255, 255, 255), font=font, stroke_width=2, stroke_fill=(0, 0, 0))
    dr.text((8, 8), f"{layer}  centre {centre}  {2 * half} m", fill=(255, 255, 255), font=font, stroke_width=2, stroke_fill=(0, 0, 0))
    im.save(out, quality=88)


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "/tmp/then-aerial"
    os.makedirs(out, exist_ok=True)
    C = (368.0, -1002.0)
    B = buildings(C, 320)
    # four quarters round the Scramble, 340 m each, for each layer
    for q, (dx, dy) in {"nw": (-150, 150), "ne": (150, 150), "sw": (-150, -150), "se": (150, -150)}.items():
        for layer in LAYERS:
            sheet(layer, (C[0] + dx, C[1] + dy), 170, B, os.path.join(out, f"{q}_{layer}.jpg"))
    print(out, len(B), "buildings")
