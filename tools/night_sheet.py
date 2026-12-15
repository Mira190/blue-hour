#!/usr/bin/env python3
"""Probe only: contact sheets of the probe's stills, printed base64 between markers, for a log that is all one can read."""
import base64, glob, io, os, sys
from PIL import Image, ImageDraw
root = sys.argv[1]
sets = sorted({os.path.dirname(f) for f in glob.glob(os.path.join(root, '**', '*.jpg'), recursive=True) + glob.glob(os.path.join(root, '**', '*.png'), recursive=True)})
for d in sets:
    fs = sorted(glob.glob(os.path.join(d, '*.jpg')) + glob.glob(os.path.join(d, '*.png')))
    if not fs: continue
    ims = [Image.open(f).convert('RGB') for f in fs]
    w = 480 if ims[0].width > ims[0].height else 200
    th = [im.resize((w, round(im.height * w / im.width))) for im in ims]
    cols = 4 if w == 480 else 8
    h = max(t.height for t in th) + 16
    rows = (len(th) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * w, rows * h), (12, 12, 14))
    dr = ImageDraw.Draw(sheet)
    for i, (t, f) in enumerate(zip(th, fs)):
        x, y = (i % cols) * w, (i // cols) * h
        sheet.paste(t, (x, y + 16)); dr.text((x + 3, y + 2), os.path.basename(f)[:40], fill=(230, 230, 230))
    b = io.BytesIO(); sheet.save(b, 'JPEG', quality=80)
    print(f'==== SHEET {os.path.relpath(d, root)} {sheet.width}x{sheet.height}')
    print(base64.b64encode(b.getvalue()).decode())
    print('==== END')
