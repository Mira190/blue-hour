"""The trains' LED destination displays: one picture, each stock's front and side display in Japanese and in English,
drawn dot by dot (docs/RAIL.md "The displays").

Each display is a full-colour LED matrix 16 dots high, as the lines' displays are: the front one 144 dots wide, the side
one 96. The glyphs are GNU Unifont's (its Japanese build, 16 dots high: the grid an LED display's characters are drawn
on; SIL Open Font License 1.1, Debian's fonts-unifont), each lit pixel drawn as a round lamp with a dark one where it is
off. What is written is ours: the line's mark in its colour and where the train goes, short as such a display has it.

    python pipeline/rail_led.py      -> web/assets/vehicles/railstock_led.webp

The picture is laid out for web/game/trains.js: a row of 64 pixels, with 8 dark ones above and below, per stock and language (STOCKS order, Japanese
then English), the front display in the first 576 pixels of the row and the side one after it, at a lamp every 4
pixels. The cars' display faces are mapped onto one row (blender/build_railstock.py, `display`) and the page picks the
row by the texture's offset.
"""
import os

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "web", "assets", "vehicles", "railstock_led.webp")
FONT = "/usr/share/fonts/opentype/unifont/unifont_jp.otf"
CELL, ROWS, FRONT, SIDE, W = 4, 16, 144, 96, 1024
GUTTER = 8   # (dark pixels above and below each row: a smaller mipmap of one row does not take the next one's colours)
PITCH = ROWS * CELL + 2 * GUTTER
ORANGE, WHITE, RED, GREEN, OFF = (255, 150, 40), (240, 240, 232), (255, 70, 50), (90, 230, 110), (34, 22, 14)

# each stock: (its line's colour, its mark in Japanese and English, then the front display's words and the side's, each
# a list of (text, colour)); the order is trains.js's LED_ROWS
STOCKS = [
    ("e235", (128, 194, 65), ("山手線", "JY"),
     ([("渋谷・新宿", ORANGE)], [("for Shinjuku", ORANGE)]),
     ([("渋谷・新宿", ORANGE)], [("Shinjuku", ORANGE)])),
    ("e233s", (0, 172, 154), ("埼京線", "JA"),
     ([("各停 ", WHITE), ("大宮", ORANGE)], [("Local ", WHITE), ("Omiya", ORANGE)]),
     ([("各停 ", WHITE), ("大宮", ORANGE)], [("Omiya", ORANGE)])),
    ("e233t", (246, 139, 30), ("湘南新宿", "JS"),
     ([("小田原", ORANGE)], [("Rapid ", RED), ("Odawara", ORANGE)]),   # (the line's long name leaves no room for 快速 at the front)
     ([("快速", RED), ("小田原", ORANGE)], [("Odawara", ORANGE)])),
    ("ginza1000", (243, 151, 0), ("銀座線", "G"),
     ([("浅草", ORANGE)], [("Asakusa", ORANGE)]),
     ([("浅草", ORANGE)], [("Asakusa", ORANGE)])),
]


def glyphs(text, font):
    """The text's lit dots: a 1-bit picture 16 high, as Unifont draws it at its own size."""
    w = int(font.getlength(text))
    im = Image.new("1", (max(1, w), ROWS), 0)
    d = ImageDraw.Draw(im)
    d.fontmode = "1"
    d.text((0, 0), text, font=font, fill=1)
    return im


def panel(width, mark, mark_colour, words, font):
    """One display's dots: [(x, y): colour] for every dot of the panel, lit or not. The mark: the line's name in white
    on its colour, then the words, centred in what is left."""
    dots = {(x, y): OFF for x in range(width) for y in range(ROWS)}
    x = 0
    if mark:
        g = glyphs(mark, font)
        mw = g.width + 4
        for xx in range(mw):
            for y in range(ROWS):
                dots[(xx, y)] = mark_colour
        for (gx, gy) in ((a, b) for a in range(g.width) for b in range(ROWS)):
            if g.getpixel((gx, gy)):
                dots[(2 + gx, gy)] = WHITE
        x = mw + 3
    else:
        x = 10   # (after the side display's square of the line's colour)
    parts = [(glyphs(t, font), c) for t, c in words]
    total = sum(g.width for g, _ in parts)
    x = max(x, x + (width - x - total) // 2)
    for g, c in parts:
        for gx in range(g.width):
            for gy in range(ROWS):
                if g.getpixel((gx, gy)) and x + gx < width:
                    dots[(x + gx, gy)] = c
        x += g.width
    if x > width:
        raise SystemExit(f"rail_led: {''.join(t for t, _ in words)} is {x} dots, wider than its display ({width})")
    return dots


def lamp(d, ox, oy, colour, lit):
    """One lamp: a round dot in its cell, a soft rim round a lit one."""
    cx, cy = ox + CELL / 2 - 0.5, oy + CELL / 2 - 0.5
    r = 1.55 if lit else 1.3
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=colour)


def main():
    font = ImageFont.truetype(FONT, 16)
    im = Image.new("RGB", (W, len(STOCKS) * 2 * PITCH), (6, 5, 4))
    d = ImageDraw.Draw(im)
    for k, (name, colour, marks, front, side) in enumerate(STOCKS):
        for lang in (0, 1):
            oy = (k * 2 + lang) * PITCH + GUTTER
            for ox, width, mark, words in ((0, FRONT, marks[lang], front[lang]), (FRONT * CELL, SIDE, None, side[lang])):
                if mark is None:   # the side display: a square of the line's colour before the words
                    dots = panel(width, None, colour, words, font)
                    for xx in range(2, 8):
                        for y in range(4, 12):
                            dots[(xx, y)] = colour
                else:
                    dots = panel(width, mark, colour, words, font)
                for (x, y), c in dots.items():
                    lamp(d, ox + x * CELL, oy + y * CELL, c, c != OFF)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    im.save(OUT, "WEBP", lossless=True)
    print(f"{OUT}: {im.width}x{im.height}, {os.path.getsize(OUT) / 1024:.0f} KB, {len(STOCKS)} stocks")


if __name__ == "__main__":
    main()
