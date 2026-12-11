"""A counterexample of the ground check (tools/mutants): a copy of the map's data with a bump in its ground under a road,
150 to 300 m from the start and away from the hero levels, its height and radius given. The copy links every file but
game.json, whose terrain is changed: python3 tools/mutants/ground_bump.py <dir>/shibuya <height m> <radius m>
"""
import base64
import json
import os
import sys

import numpy as np

src = 'web/data/shibuya'; dst = sys.argv[1]; H = float(sys.argv[2]); R = float(sys.argv[3])
os.makedirs(dst, exist_ok=True)
for f in os.listdir(src):
    if f != 'game.json' and not os.path.exists(os.path.join(dst, f)):
        os.symlink(os.path.abspath(os.path.join(src, f)), os.path.join(dst, f))
g = json.load(open(os.path.join(src, 'game.json'))); sc = json.load(open(os.path.join(src, 'scene.json')))
t = g['terrain']; Z = np.frombuffer(base64.b64decode(t['data']), '<i2').reshape(t['ny'], t['nx']).astype(np.float64) * t['scale']
x0, y1, c = sc['frame']['x'][0], sc['frame']['y'][1], t['cell']
# a road point 150 to 300 m from the start, away from the hero levels
sx, sy = g['start']['at'][:2]
hero = [(h['at'], h['r']) for h in g.get('hero', []) if h.get('at')]
pick = None
for e in g['paths']['road']:
    p = np.asarray(e['p'], float).reshape(-1, 3) / 10
    for q in p:
        d = np.hypot(q[0] - sx, q[1] - sy)
        if 150 < d < 300 and all(np.hypot(q[0] - a[0], q[1] - a[1]) > r + 30 for a, r in hero):
            pick = q; break
    if pick is not None: break
X = x0 + (np.arange(t['nx']) + 0.0) * c; Y = y1 - (np.arange(t['ny']) + 0.0) * c
XX, YY = np.meshgrid(X, Y)
Z = Z + H * np.clip(1 - np.hypot(XX - pick[0], YY - pick[1]) / R, 0, 1)
t['data'] = base64.b64encode(np.round(Z / t['scale']).astype('<i2').tobytes()).decode()
json.dump(g, open(os.path.join(dst, 'game.json'), 'w'))
print('bump', H, 'm, r', R, 'at', pick[:2].round(1), file=sys.stderr)
