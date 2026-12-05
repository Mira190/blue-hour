"""The stills of tools/far_tone.js STEP=... laid out as a walker going away across the step: for each hour and cast member a
row, whole at each distance up to the step and as the far copy from it on, each cropped to the figure and scaled to one
height, so that the tone can be set side by side (the size it is drawn at is in its label).
    python3 tools/far_step_sheet.py <dir of STEP stills> <out.jpg> [step metres, 12]"""
import json
import os
import sys

from PIL import Image, ImageDraw

src, out = sys.argv[1], sys.argv[2]
STEP = float(sys.argv[3]) if len(sys.argv) > 3 else 12
boxes = json.load(open(os.path.join(src, "boxes.json")))
TALL = 260
rows = {}
for key, f in boxes.items():
    hour, rest = key.split("-", 1)
    name, d = rest.rsplit("-", 1)
    rows.setdefault((hour, name), []).append((float(d[:-1]), key, f))
tiles = []
for (hour, name), cells in rows.items():
    cells.sort()
    row = []
    for d, key, f in cells:
        for which in (["whole"] if d < STEP else ["whole", "far"] if d == STEP else ["far"]):
            im = Image.open(os.path.join(src, f"step-{key}-{which}.jpg")).convert("RGB")
            W, H = im.size
            y0, y1 = (1 - f["y1"]) * H, (1 - f["y0"]) * H   # (crown and feet, from the top)
            t = y1 - y0
            box = (f["x"] * W - t * 0.32, y0 - t * 0.06, f["x"] * W + t * 0.32, y1 + t * 0.04)
            c = im.crop(tuple(round(v) for v in box)).resize((round(TALL * 0.64 / 1.1), TALL), Image.LANCZOS)
            dr = ImageDraw.Draw(c)
            dr.rectangle((0, 0, c.width, 13), fill=(0, 0, 0))
            dr.text((2, 1), f"{d:g} m {which} {round(t)}px", fill=(255, 255, 255))
            row.append(c)
    tiles.append((f"{hour}  {name}", row))
cw = max(sum(c.width + 4 for c in r) for _, r in tiles)
sheet = Image.new("RGB", (cw, len(tiles) * (TALL + 18)), (24, 24, 28))
dr = ImageDraw.Draw(sheet)
for k, (label, row) in enumerate(tiles):
    y = k * (TALL + 18)
    dr.text((4, y + 2), label, fill=(230, 230, 230))
    x = 0
    for c in row:
        sheet.paste(c, (x, y + 16))
        x += c.width + 4
sheet.save(out, quality=88)
print(f"{out}: {len(tiles)} rows, {sheet.size[0]}x{sheet.size[1]}")
