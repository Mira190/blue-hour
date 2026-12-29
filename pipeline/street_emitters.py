"""The lit faces that stand over a hero level's street, as a few dozen flat lights: its shop fronts and the signs on its
walls, each with where it is, which way it faces, how large it is and the mean colour of its picture. The page lays their
light on the street round them (web/night.js) and all of them gleam on the ground (web/sheen.js); docs/NIGHT.md, "What a
shop front gives its street". And the heads of the level's own street lamps, whose pools its bake holds.

Read from what is drawn: the level's own model (`glow_shop*`, `lamp_head`) and the landmarks' meshes with a glowing picture or colour.
Faces in one plane, side by side and on the same storeys, are one light, up to 14 m long. Written into the level's entry of
cities/<id>/city.json as `lights`, [x, y, z, facing east, facing north, half width, half height, r, g, b, shop]: the map's
metres (z over the sea), the picture's mean linear light as it is drawn at full night, and what it is: 1 a shop front, which
shuts; 0 a sign; 2 a lamp's head, facing down (0, 0), its light the bake's (blender/hero_parts.py lamp_post).
Then `python pipeline/game_text.py --city <id>` and `python pipeline/pack.py` carry it to the page.

  python pipeline/street_emitters.py --city shibuya [--level scramble] [--check]

--check writes nothing and fails where the entry is not what the models give now (a level or a sign built again)."""
import argparse
import io
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
LONG, PLANE, TURN = 14.0, 2.0, 20.0       # one light: at most this long (m), its faces within this of one plane (m) and this turn (degrees)
STOREYS = (0.0, 6.0, 20.0, 45.0)          # and on one of these bands over the street (m)
LEAST = 3.0                               # a smaller one is left out (m2)
NOT = ("x_pass", "pf_", "x_tread", "x_riser", "x_tile", "x_sig", "x_red")   # under the ground, a stair's own light, a signal

DUMP = r"""
import { readGlb, local, mul } from './tools/glb_read.mjs';
import { MeshoptDecoder } from './pipeline/vendor/meshoptimizer/meshopt_decoder.mjs';
import fs from 'fs';
await MeshoptDecoder.ready;
const file = process.argv[1], { json, read } = readGlb(file), out = { faces: [], heads: [], image: null };
const I = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
const walk = (i, M) => {
  const n = json.nodes[i], W = mul(M, local(n));
  if (n.mesh != null) for (const p of json.meshes[n.mesh].primitives) {
    const m = json.materials[p.material];
    const head = m.name === 'lamp_head';
    if (!head && !/^glow_shop/.test(m.name || '')) continue;
    const P = read(p.attributes.POSITION), T = read(p.attributes.TEXCOORD_0), X = read(p.indices, true), a = json.accessors[p.attributes.POSITION], b = json.accessors[p.attributes.TEXCOORD_0];
    const q = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }, pk = a.normalized ? 1 / q[a.componentType] : 1, tk = b.normalized ? 1 / q[b.componentType] : 1;
    const tr = m.emissiveTexture && m.emissiveTexture.extensions && m.emissiveTexture.extensions.KHR_texture_transform || {}, o = tr.offset || [0, 0], s = tr.scale || [1, 1];
    const at = k => { const x = P[3*k]*pk, y = P[3*k+1]*pk, z = P[3*k+2]*pk; return [W[0]*x+W[4]*y+W[8]*z+W[12], -(W[2]*x+W[6]*y+W[10]*z+W[14]), W[1]*x+W[5]*y+W[9]*z+W[13], T[2*k]*tk*s[0]+o[0], T[2*k+1]*tk*s[1]+o[1]]; };
    for (let t = 0; t < X.length; t += 3) (head ? out.heads : out.faces).push([at(X[t]), at(X[t+1]), at(X[t+2])]);
    if (!head && m.extras && m.extras.rooms) out.rooms = typeof m.extras.rooms === 'string' ? JSON.parse(m.extras.rooms) : m.extras.rooms;
    if (!head && out.image == null && m.emissiveTexture) out.image = json.textures[m.emissiveTexture.index];
  }
  for (const c of n.children || []) walk(c, W);
};
for (const r of json.scenes[json.scene || 0].nodes) walk(r, I);
const t = out.image, src = t && (t.source ?? (t.extensions && Object.values(t.extensions)[0].source));
if (src != null) {
  const v = json.bufferViews[json.images[src].bufferView], buf = fs.readFileSync(file); let o = 12;
  while (buf.readUInt32LE(o + 4) !== 0x004e4942) o += 8 + buf.readUInt32LE(o);
  out.image = buf.subarray(o + 8 + (v.byteOffset || 0), o + 8 + (v.byteOffset || 0) + v.byteLength).toString('base64');
}
console.log(JSON.stringify(out));
"""


def linear(img):
    return (np.asarray(img.convert("RGB"), float) / 255.0) ** 2.2


def mean_under(px, uv, flip):
    """The mean colour of a picture under a triangle's own corner of it (its box: the faces are quads in pairs)."""
    h, w = px.shape[:2]
    u, v = uv[:, 0], (1 - uv[:, 1]) if flip else uv[:, 1]
    x0, x1 = sorted((int(np.clip(u.min(), 0, 1) * (w - 1)), int(np.clip(u.max(), 0, 1) * (w - 1))))
    y0, y1 = sorted((int(np.clip(v.min(), 0, 1) * (h - 1)), int(np.clip(v.max(), 0, 1) * (h - 1))))
    return px[y0:y1 + 1, x0:x1 + 1].reshape(-1, 3).mean(0)


def is_room(rooms, uv):
    """Whether a glow_shop face shows a shop's room: the boards over the fronts and the blade signs share its material and its
    picture, and are signs. The material says where in the picture its rooms are (`rooms`: at, pitch, cols, two rows; pixels
    from the top left); a level built before it did has shop fronts alone."""
    if not rooms:
        return True
    x, y = uv[0] * rooms["atlas"][0] - rooms["at"][0], uv[1] * rooms["atlas"][1] - rooms["at"][1]
    return 0 <= x < rooms["pitch"][0] * rooms["cols"] and 0 <= y < rooms["pitch"][1] * 2


def faces_of(city, level):
    """[(corners 3x3 in the map's metres, linear rgb as drawn, shop)] of every lit face near the level."""
    data, out = ROOT / "web/data" / city, []
    (cx, cy), r = level["at"], level["r"]
    d = json.loads(subprocess.run(["node", "--input-type=module", "-e", DUMP, str(data / level["glb"])], cwd=ROOT, check=True, capture_output=True, text=True).stdout)
    import base64
    px = linear(Image.open(io.BytesIO(base64.b64decode(d["image"]))))
    for f in np.asarray(d["faces"], float):
        out.append((f[:, :3], mean_under(px, f[:, 3:], False), int(is_room(d.get("rooms"), f[:, 3:].mean(0)))))
    lm = json.loads((data / "landmarks.json").read_text())
    pics = {}
    for m in lm["meshes"]:
        mt = lm["materials"].get(m["material"], {})
        if m["material"].startswith(NOT) or not ("emissive" in mt or mt.get("emissive_map")) or "position" not in m:
            continue
        P, uv = np.asarray(m["position"], float).reshape(-1, 3), np.asarray(m.get("uv") or [], float).reshape(-1, 2)
        glow = mt.get("glow", 1.0)
        for t in np.asarray(m["index"]).reshape(-1, 3):
            q = P[t]
            if math.hypot(q[:, 0].mean() - cx, q[:, 1].mean() - cy) > r + 5:
                continue
            if mt.get("emissive_map"):
                if mt["map"] not in pics:
                    pics[mt["map"]] = linear(Image.open(data / mt["map"]))
                c = mean_under(pics[mt["map"]], uv[t], True) * glow
            else:
                c = (np.array([int(mt["emissive"][i:i + 2], 16) for i in (1, 3, 5)]) / 255.0) ** 2.2 * glow
            out.append((q, c, 0))
    return out, np.asarray(d["heads"], float)[:, :, :3]


# a level's lamp as its bake has it (cities/shibuya/hero.py lamps(), blender/hero_parts.py lamp_post): a square metre of this
# light facing down, a third of it at the lower arm over the footway
LAMP, LAMP_LOW, HIGH_M = np.array([1.0, 0.9, 0.76]) * 230.0, 0.35, 6.5


def heads(tris, street):
    """The lamps' heads: a quad is two triangles, one after the other."""
    out = []
    for q in tris.reshape(-1, 6, 3):
        c, z = (q.max(0) + q.min(0)) / 2, q[:, 2].mean()
        rgb = LAMP * (1.0 if z - street > HIGH_M else LAMP_LOW)
        out.append([round(float(v), 2) for v in c] + [0.0, 0.0, 0.5, 0.5] + [round(float(v), 1) for v in rgb] + [2])
    return sorted(out)


def lights(faces, street):
    """The faces as flat lights. street: the street's height at (x, y)."""
    groups = {}
    for q, c, shop in faces:
        n = np.cross(q[1] - q[0], q[2] - q[0])
        area = np.linalg.norm(n) / 2
        if area < 1e-4 or abs(n[2]) / (2 * area) > 0.5:      # (a face that looks up or down lights no street from its side)
            continue
        az = math.degrees(math.atan2(n[1], n[0])) % 360
        a = round(az / TURN) * TURN % 360
        nn = np.array([math.cos(math.radians(a)), math.sin(math.radians(a))])
        m = q.mean(0)
        over = m[2] - street
        band = sum(over >= s for s in STOREYS)
        if band == 0 or band == len(STOREYS):
            continue
        k = (shop, a, round((m[:2] @ nn) / PLANE), math.floor((m[0] * -nn[1] + m[1] * nn[0]) / LONG), band)
        groups.setdefault(k, []).append((q, c, area, n / (2 * area)))
    out = {}
    for (shop, *_), g in groups.items():
        A = np.array([x[2] for x in g])
        if A.sum() < LEAST:
            continue
        n = sum(x[3] * x[2] for x in g)[:2]
        n = n / np.linalg.norm(n)
        P = np.concatenate([x[0] for x in g])
        s = P[:, 0] * -n[1] + P[:, 1] * n[0]
        hw, hh = np.ptp(s) / 2, np.ptp(P[:, 2]) / 2
        mid, d = (s.max() + s.min()) / 2, (A @ np.array([x[0].mean(0)[:2] @ n for x in g])) / A.sum()
        # (the light of the faces over the whole of the rectangle they stand in, piers and walls between them and all)
        rgb = (A[:, None] * np.array([x[1] for x in g])).sum(0) / max(4 * hw * hh, A.sum())
        if rgb.max() * 4 * hw * hh < 1.0:
            continue
        x, y = n[0] * d - n[1] * mid, n[1] * d + n[0] * mid
        at = tuple(round(float(v), 2) for v in (x, y, (P[:, 2].max() + P[:, 2].min()) / 2, n[0], n[1], hw, hh))
        # (a face's two triangles can fall either side of a cell's edge: the same rectangle twice, half its light in each)
        out[at + (shop,)] = out.get(at + (shop,), 0) + rgb
    return sorted([*k[:-1], *(round(float(v), 3) for v in c), k[-1]] for k, c in out.items())


def same(a, b):
    """Whether two lists of lights are one: as many, each within a step of the last digit written of one of the other's. Not equal
    to the digit: the maths library takes its sums in another order on another processor, and a figure on the edge of a rounding
    falls either side of it (7 of 256 lights, a centimetre, between two machines with the same files: L114)."""
    left = list(b)
    for x in a:
        step = [0.0101] * 7 + [0.11 if x[-1] == 2 else 0.0011] * 3 + [0]
        k = next((i for i, y in enumerate(left) if all(abs(p - q) <= t for p, q, t in zip(x, y, step))), None)
        if k is None:
            return False
        left.pop(k)
    return not left


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--city", default="shibuya")
    ap.add_argument("--level", default="scramble")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    path = ROOT / "cities" / a.city / "city.json"
    text = path.read_text()
    city = json.loads(text)
    level = next(h for h in city["game"]["hero"] if h["id"] == a.level)
    faces, lamps = faces_of(a.city, level)
    street = min(q[:, 2].min() for q, _, shop in faces if shop)
    L = lights(faces, street) + heads(lamps, street)
    if a.check:
        table = json.loads((ROOT / "pipeline/light_levels.json").read_text())
        want = f"const SHOP_LIGHT = [{table['sign']['throws']}, {table['shop']['throws']}];"
        high = f"const HIGH_SIGN = {table['sign']['high']}, HIGH_REACH = {table['sign']['reach_m']};"
        page = (ROOT / "web/night.js").read_text()
        if want not in page or high not in page:
            print(f"FAIL street_emitters: web/night.js has not the table's light (pipeline/light_levels.json): {want} {high}")
            sys.exit(1)
        if not same(L, level.get("lights") or []) or text.count('"lights": [[') != sum("lights" in h for h in city["game"]["hero"]):
            print(f"FAIL street_emitters: {a.level}'s lights are not its shop fronts' and signs' now: python pipeline/street_emitters.py --city {a.city}, then game_text.py and pack.py")
            sys.exit(1)
        print(f"ok street_emitters: {len(L)} lights over {a.level}'s street, as its models have them")
        return
    # (the one line put in or changed, the rest of the file left as it is written)
    line = f'"lights": {json.dumps(L, separators=(",", ":"))}'
    at = text.index(f'"glb": "{level["glb"]}"')
    if "lights" in level:                                    # (it stands straight before the model's name)
        text = text[:text.rindex('"lights": [[', 0, at)] + line + ", " + text[at:]
    else:
        text = text[:at] + line + ", " + text[at:]
    level["lights"] = L
    if json.loads(text) != city:
        sys.exit("street_emitters: the entry did not go in as it should; nothing written")
    path.write_text(text)
    print(f"{len(L)} lights ({sum(x[-1] == 1 for x in L)} shop fronts, {len(lamps) // 2} lamp heads) from {len(faces)} faces, the street at {street:.1f} m")


if __name__ == "__main__":
    main()
