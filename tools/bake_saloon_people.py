"""The saloons' seated people (tools/bake_saloon_people.js): the page's float cells into the atlas trains.js samples.

Each cell is downsampled by two (premultiplied), taken from linear to sRGB, its colour bled out into the clear texels
round the figure (so that a far mipmap, which averages a figure with its surround, has no dark fringe), and laid in an
atlas of a row a view (the front, three-quarters, the back) and a column a person, written as a WebP with its alpha:
web/assets/vehicles/saloon_people.webp, and its layout in saloon_people.json beside it.

    python3 tools/bake_saloon_people.py /tmp/saloon_people.json
"""
import base64
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', 'web', 'assets', 'vehicles')


def srgb(x):
    x = np.clip(x, 0.0, 1.0)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def bleed(rgb, a, passes=24):
    """the colour of the nearest opaque texels carried out into the clear ones, a step a pass"""
    rgb = rgb.copy()
    have = a > 0.02
    for _ in range(passes):
        if have.all():
            break
        acc = np.zeros_like(rgb)
        n = np.zeros(a.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            sh = np.roll(np.roll(have, dy, 0), dx, 1)
            acc += np.roll(np.roll(rgb, dy, 0), dx, 1) * sh[..., None]
            n += sh
        grow = (~have) & (n > 0)
        rgb[grow] = acc[grow] / n[grow][:, None]
        have = have | grow
    return rgb


def main(src):
    d = json.load(open(src))
    C = d['cell']
    w, h = C['px'] // 2, C['py'] // 2
    cast, views = d['cast'], d['views']
    atlas = np.zeros((h * len(views), w * len(cast), 4), dtype=np.uint8)
    for i, person in enumerate(cast):
        for j, b64 in enumerate(person['views']):
            px = np.frombuffer(base64.b64decode(b64), dtype=np.float32).reshape(C['py'], C['px'], 4)[::-1]  # (rows from the top)
            a = px[..., 3:4].clip(0, 1)
            pre = px[..., :3] * a
            # (two by two, premultiplied)
            pre = pre.reshape(h, 2, w, 2, 3).mean(axis=(1, 3))
            a2 = a.reshape(h, 2, w, 2, 1).mean(axis=(1, 3))[..., 0]
            rgb = np.where(a2[..., None] > 1e-4, pre / np.maximum(a2[..., None], 1e-4), 0.0)
            rgb = bleed(srgb(rgb), a2)
            cell = np.concatenate([rgb, a2[..., None]], axis=2)
            atlas[j * h:(j + 1) * h, i * w:(i + 1) * w] = np.round(cell * 255).astype(np.uint8)
    # (seated as a person sits on a bench 0.43 m high: the head's top 1.22 to 1.40 m over the floor, a seated height of 0.85
    # m for a woman and 0.91 m for a man (Japan's adults, the means); one higher sits in the window's middle, as if
    # standing in a case)
    bad = [(c['character'], c.get('top_m')) for c in cast if not (1.22 <= (c.get('top_m') or 0) <= 1.40)]
    for c in cast:
        print('%-28s head %.2f m, top %.2f m, scale %.3f' % (c['character'], c.get('head_m', 0), c.get('top_m', 0), c.get('scale', 0)))
    if bad:
        sys.exit('seated too high or too low: %s' % bad)
    os.makedirs(ROOT, exist_ok=True)
    Image.fromarray(atlas, 'RGBA').save(os.path.join(ROOT, 'saloon_people.webp'), lossless=True, quality=100, method=6)
    json.dump({'cell_m': [C['w'], C['h']], 'cell_px': [w, h], 'views': views, 'cast': [c['character'] for c in cast],
               'head_m': [c.get('head_m') for c in cast],
               'note': 'the seated people of the trains\' saloons, baked by tools/bake_saloon_people.js and .py from '
                       'the Rocketbox crowd (MIT, assets/people/LICENSE-Rocketbox.txt): a row a view, a column a person'},
              open(os.path.join(ROOT, 'saloon_people.json'), 'w'), indent=1)
    print('atlas %d x %d, %d people, %d views' % (atlas.shape[1], atlas.shape[0], len(cast), len(views)))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '/tmp/saloon_people.json')
