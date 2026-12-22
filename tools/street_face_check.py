"""The street lights light what faces them and is under their heads; the rest takes only what the lit street sends back up.

    python tools/street_face_check.py

The lamps are cutoff luminaires, their light all below the horizontal (web/night.js). The light map lit every surface
under the lamps whichever way it faced, and the soffit of JR Shibuya's new south exit over the Yamanote island glowed
orange-brown (December 2026). This fails where that can come back:
  - night.js's streetLight() no longer scales its light by streetFace(), or streetFace() gives a face turned down more
    than the street's bounce (0.25), a wall or a floor under the lamps' heads less than 0.95 of the light, a wall 3 m
    over their heads more than the bounce, or a roof over them anything;
  - a shader patch in web/ adds the street light to a surface (`totalEmissiveRadiance += ... streetLight(`) without
    setting oeStreetN from that surface's normal just before it. A sampling of its own that faces sideways (a wall's,
    buildings.js) or a person's single colour (people.js, over the patch world.js streetLit made) is named here.
"""
import glob
import math
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OWN = {"web/trees.js": "a crown's own facing (oeTF): lit from beside and beneath by the lamps it stands among, less the higher up",
       "web/buildings.js": "a wall's own sampling, 2.5 m out along its horizontal normal",
       "web/game/people.js": "a person's light, in the patch world.js streetLit made (its facing set there)"}


def main():
    fails = []
    js = open(os.path.join(ROOT, "web", "night.js"), encoding="utf8").read()
    if "* streetFace(wp, uv);" not in js or "vec3 oeStreetN = vec3(0.0);" not in js:
        fails.append("web/night.js: streetLight() no longer scales its light by streetFace()")
    m = re.search(r"FACE_DOWN = ([\d.]+)", js)
    a = re.search(r"direct = 1\.0 - smoothstep\(head - ([\d.]+), head \+ ([\d.]+), wp\.y\)", js)
    b = re.search(r"max\(direct \* smoothstep\((-?[\d.]+), (-?[\d.]+), ny\), \$\{FACE_DOWN[^}]*\} \* \(1\.0 - smoothstep\((-?[\d.]+), (-?[\d.]+), ny\)\)\)", js)
    if not (m and a and b):
        fails.append("web/night.js: streetFace() not found as this check reads it")
    else:
        down = float(m.group(1)); h0, h1 = -float(a.group(1)), float(a.group(2)); f0, f1, u0, u1 = (float(v) for v in b.groups())
        ss = lambda e0, e1, x: (lambda t: t * t * (3 - 2 * t))(min(1.0, max(0.0, (x - e0) / (e1 - e0))))
        face = lambda ny, over: max((1 - ss(h0, h1, over)) * ss(f0, f1, ny), down * (1 - ss(u0, u1, ny)))
        for name, ny, over, lo, hi in (("a face turned down under the heads", -1.0, -5, 0.0, 0.25), ("a wall under the heads", 0.0, -5, 0.95, 1.0),
                                       ("a floor under the heads", 1.0, -5, 0.95, 1.0), ("a face 45 degrees down", -math.sqrt(0.5), -5, 0.0, 0.3),
                                       ("a wall 3 m over the heads", 0.0, 3, 0.0, 0.25), ("a roof over the heads", 1.0, 3, 0.0, 0.01)):
            if not lo <= face(ny, over) <= hi:
                fails.append(f"web/night.js streetFace: {name} takes {face(ny, over):.2f} of the street's light (wants {lo} to {hi})")
    n = 0
    for f in sorted(glob.glob(os.path.join(ROOT, "web", "**", "*.js"), recursive=True)):
        rel = os.path.relpath(f, ROOT)
        text = open(f, encoding="utf8").read()
        for mm in re.finditer(r"totalEmissiveRadiance \+= [^\n]*streetLight\(", text):
            if rel in OWN:
                continue
            n += 1
            before = text[max(0, mm.start() - 400):mm.start()]
            if "oeStreetN = inverseTransformDirection(normal, viewMatrix);" not in before:
                line = text.count("\n", 0, mm.start()) + 1
                fails.append(f"{rel}:{line}: the street light added to a surface without its normal (oeStreetN set before it)")
    for f in fails:
        print(f"FAIL {f}")
    if not fails:
        print(f"ok   street_face: the street lights take each lit surface's facing and the lamps' heads ({n} patches): a soffit, or a wall over the heads, a fifth")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
