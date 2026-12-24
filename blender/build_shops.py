"""The shops behind the Scramble's glass: each furnished, staffed and lit as its trade is, path-traced once, and kept
as two pictures the hero levels' atlas takes (cities/shibuya/hero.py; docs/HERO.md, "The shops behind the glass"):

  room      what a person sees looking in from the pavement: walls, ceiling and lamps, the goods along the walls and on
            the floor. Its frame is the shop's opening exactly, from the floor to the glass's head, so that every point
            of the room falls inside it and the page can find it again for an eye that stands anywhere
            (web/interior.js pictures: the eye's ray meets the room's box, and the picture is read where that point
            was drawn from EYE);
  display   what stands just behind the glass (mannequins, stacked goods, hung posters, price cards), seen square on, its
            colours run on past its edges;
  mask      where the display is, as the distance to its edge (half way is the edge, REACH px either side of it), at half
            the size: an edge that stays an edge however it is filtered, made smaller or compressed. (Black for "nothing
            here" gave everything at the window a black rim: a filtered edge is half black.)

    pip install bpy==5.2.3 && python pipeline/fetch_rocketbox.py
    python blender/build_shops.py                     # all of them -> cities/shibuya/shops.webp, shops.json
    python blender/build_shops.py --only cafe --out d # one, as two PNGs in d (to look at while it is drawn)

Every name, price and poster is invented. The people are the project's own avatars (Microsoft Rocketbox, MIT); all the
rest is modelled here.
"""
import argparse
import functools
import glob
import importlib.util
import json
import math
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RAW = os.path.join(ROOT, "data", "raw", "rocketbox", "Assets")
DST = os.path.join(ROOT, "cities", "shibuya", "shops")

W, H = 5.6, 3.3                  # the opening: two bays of a front, from the floor to the glass's head (m)
EYE = (2.8, 1.65, 8.0)           # where the room is drawn from: across, up, and out from the glass
SHOW_H, SHOW_Z = 1.95, 0.55      # the display's height, and how far behind the glass it stands
CELL, SHOW = (408, 240), (408, 142)   # their pictures in the atlas (px)
MASK, REACH = (204, 71), 8       # the mask's picture (px), and how far from an edge it counts (display px)
SS = 2                           # drawn this much finer, then brought down

rng = np.random.default_rng(11)
_mats = {}


@functools.lru_cache(None)
def city():
    sys.path[:0] = [os.path.join(ROOT, "pipeline"), os.path.join(ROOT, "cities", "shibuya")]
    spec = importlib.util.spec_from_file_location("shibuya_city", os.path.join(ROOT, "cities", "shibuya", "city.py"))
    C = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(C)
    return C


def lin(c):
    if isinstance(c, str):
        c = [int(c[i:i + 2], 16) for i in (1, 3, 5)]
    return tuple((v / 255.0) ** 2.2 for v in c)


# ---------------------------------------------------------------- the modelling

def mat(c, rough=0.6, metal=0.0, emit=0.0):
    import bpy
    key = (str(c), rough, metal, emit)
    if key not in _mats:
        m = bpy.data.materials.new("m"); m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*lin(c), 1)
        b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = rough, metal
        if emit:
            b.inputs["Emission Color"].default_value = (*lin(c), 1); b.inputs["Emission Strength"].default_value = emit
        _mats[key] = m
    return _mats[key]


def mesh(V, F, m, colours=None, uvs=None):
    """A mesh from corners and quads; colours: one a quad (a shelf of goods is one mesh)."""
    import bpy
    me = bpy.data.meshes.new("s"); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F])
    if colours is not None:
        a = me.color_attributes.new("C", "FLOAT_COLOR", "CORNER")
        a.data.foreach_set("color", np.repeat(np.c_[np.asarray(colours, float), np.ones(len(colours))], 4, axis=0).astype(np.float32).ravel())
    if uvs is not None:
        me.uv_layers.new().data.foreach_set("uv", np.asarray(uvs, np.float32).ravel())
    me.materials.append(m)
    o = bpy.data.objects.new("s", me); bpy.context.scene.collection.objects.link(o)
    return o


CUBE = np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], float)
SIDES = np.array([[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]])


def box(x0, x1, y0, y1, z0, z1, c, **k):
    return mesh(np.array([x0, y0, z0]) + CUBE * np.array([x1 - x0, y1 - y0, z1 - z0]), SIDES, c if not isinstance(c, (str, tuple)) else mat(c, **k))


def cyl(x, y, z0, z1, r, c, r1=None, n=20, **k):
    a = np.arange(n) / n * 2 * math.pi
    r1 = r if r1 is None else r1
    V = [(x + r * math.cos(t), y + r * math.sin(t), z0) for t in a] + [(x + r1 * math.cos(t), y + r1 * math.sin(t), z1) for t in a]
    F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh(V, F, mat(c, **k))
    import bpy
    me = o.data
    extra = bpy.data.meshes.new("caps"); extra.from_pydata(V, [], [tuple(range(n, 2 * n)), tuple(range(n - 1, -1, -1))]); extra.materials.append(me.materials[0])
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("caps", extra))
    return o


def ball(x, y, z, r, c, **k):
    import bpy
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, z), segments=20, ring_count=12)
    o = bpy.context.object; o.data.materials.append(mat(c, **k))
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def goods_mat():
    import bpy
    if "goods" not in _mats:
        m = bpy.data.materials.new("goods"); m.use_nodes = True
        nt = m.node_tree; a = nt.nodes.new("ShaderNodeVertexColor"); a.layer_name = "C"
        nt.links.new(a.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
        nt.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.4
        _mats["goods"] = m
    return _mats["goods"]


def goods(place, L, levels, depth, pal, item=(0.06, 0.14), tall=(0.12, 0.24), fill=0.96, runs=(2, 6), label=True):
    """Goods along a shelf L long: at each level runs of one article faced side by side, as a shop sets them, each with
    its label band. place(u, d, z) -> the world, u along the shelf and d out from its back."""
    V, F, C = [], [], []

    def block(u0, u1, d0, d1, z0, z1, c):
        n = len(V)
        V.extend(place(u0 + (u1 - u0) * p[0], d0 + (d1 - d0) * p[1], z0 + (z1 - z0) * p[2]) for p in CUBE)
        F.extend((SIDES + n).tolist()); C.extend([c] * 6)
    for z in levels:
        u = 0.01
        while u < L - 0.05:
            wd, ht, c = rng.uniform(*item), rng.uniform(*tall), np.array(lin(pal[int(rng.integers(len(pal)))]))
            band = np.array(lin(pal[int(rng.integers(len(pal)))]))
            for _ in range(int(rng.integers(*runs))):
                if u + wd > L - 0.01:
                    break
                if rng.random() < fill:
                    k = rng.uniform(0.9, 1.05)
                    block(u, u + wd * 0.92, 0.02, depth, z, z + ht, np.clip(c * k, 0, 1))
                    if label:
                        block(u + wd * 0.06, u + wd * 0.86, depth, depth + 0.004, z + ht * 0.3, z + ht * 0.62, np.clip(band * k, 0, 1))
                u += wd
            u += 0.012
    if V:
        o = mesh(V, F, goods_mat(), colours=C)
        import bpy
        bpy.context.view_layer.objects.active = o
        o.data.update()


def back(x0, y):
    return lambda u, d, z: (x0 + u, y - d, z)


def left(y0, x=0.0):
    return lambda u, d, z: (x + d, y0 + u, z)


def right(y0, x=W):
    return lambda u, d, z: (x - d, y0 + u, z)


def shelves(place, L, levels, depth, pal, frame="#e6e4de", back_c=None, top=None, strip=None, **k):
    """A shelf unit: its back, boards with a price rail on each edge, and goods on them; strip: a lit strip under each board."""
    top = top or levels[-1] + 0.4

    def slab(u0, u1, d0, d1, z0, z1, c, **kk):
        P = [place(u0 + (u1 - u0) * p[0], d0 + (d1 - d0) * p[1], z0 + (z1 - z0) * p[2]) for p in CUBE]
        mesh(P, SIDES, mat(c, **kk))
    slab(0, L, 0, 0.015, 0, top, back_c or frame)
    for z in levels:
        slab(0, L, 0, depth + 0.03, z - 0.025, z, frame)
        slab(0, L, depth + 0.03, depth + 0.036, z - 0.045, z + 0.005, "#f7f3da")
        if strip:
            slab(0, L, depth - 0.02, depth, z - 0.035, z - 0.026, strip, emit=9.0)
    for u in (0.0, L - 0.03):
        slab(u, u + 0.03, 0, depth + 0.03, 0, top, frame)
    goods(place, L, levels, depth, pal, **k)


def card(x0, x1, z0, z1, y, draw, px=220, emit=0.0, turn=0.0):
    """A printed sheet facing the glass: draw(d, img, w, h) paints it."""
    import bpy
    from PIL import Image, ImageDraw
    w, h = max(8, int((x1 - x0) * px)), max(8, int((z1 - z0) * px))
    im = Image.new("RGB", (w, h), (255, 255, 255)); draw(ImageDraw.Draw(im), im, w, h)
    b = bpy.data.images.new("card", w, h)
    b.pixels.foreach_set(np.dstack([np.asarray(im, np.float32)[::-1] / 255.0, np.ones((h, w), np.float32)]).ravel().astype(np.float32)); b.pack()
    m = bpy.data.materials.new("card"); m.use_nodes = True
    nt = m.node_tree; t = nt.nodes.new("ShaderNodeTexImage"); t.image = b; s = nt.nodes["Principled BSDF"]
    s.inputs["Roughness"].default_value = 0.5
    nt.links.new(t.outputs["Color"], s.inputs["Base Color"])
    if emit:
        nt.links.new(t.outputs["Color"], s.inputs["Emission Color"]); s.inputs["Emission Strength"].default_value = emit
    cx, k = (x0 + x1) / 2, (x1 - x0) / 2
    c, sn = math.cos(turn) * k, math.sin(turn) * k
    mesh([(cx - c, y - sn, z0), (cx + c, y + sn, z0), (cx + c, y + sn, z1), (cx - c, y - sn, z1)], [(0, 1, 2, 3)], m, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])


def words(lines, bg, fg, face="rocknroll", frame=None):
    """A sheet of words: lines [(text, share of the height, colour or None)]."""
    C = city()

    def draw(d, im, w, h):
        d.rectangle([0, 0, w, h], fill=bg)
        if frame:
            d.rectangle([2, 2, w - 3, h - 3], outline=frame, width=max(2, w // 40))
        y = 0.0
        tot = sum(s for _, s, _ in lines)
        for txt, s, c in lines:
            bh = h * s / tot
            f, _ = C.fit_lines(d, [txt], face, w * 0.88, bh, max_size=max(9, int(bh * 0.8)))
            d.text((w / 2, y + bh / 2), txt, font=f, fill=c or fg, anchor="mm"); y += bh
    return draw


def picture(kind, words_, bg, fg):
    """A poster: a flat designed picture over most of the sheet, its words at the foot."""
    C = city()

    def draw(d, im, w, h):
        a, b = np.array([int(bg[i:i + 2], 16) for i in (1, 3, 5)], float), np.array([int(fg[i:i + 2], 16) for i in (1, 3, 5)], float)
        g = np.linspace(0, 1, h)[:, None, None]
        im.paste(__import__("PIL.Image", fromlist=["x"]).fromarray(np.clip(np.broadcast_to(a * (1 - 0.35 * g) + b * 0.35 * g, (h, w, 3)), 0, 255).astype(np.uint8)))
        cx, cy, r = w * 0.5, h * 0.4, min(w * 0.3, h * 0.26)
        if kind == "sun":
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=fg)
        elif kind == "face":                                  # a head and shoulders, cut in two tones
            d.ellipse([cx - r * 1.5, cy + r * 0.8, cx + r * 1.5, cy + r * 3.4], fill=fg)
            d.ellipse([cx - r * 0.62, cy - r * 0.85, cx + r * 0.62, cy + r * 0.75], fill="#e8c2a4")
            d.pieslice([cx - r * 0.78, cy - r * 1.05, cx + r * 0.78, cy + r * 0.6], 170, 370, fill="#2a1c18")
        elif kind == "bowl":
            d.pieslice([cx - r * 1.3, cy - r * 1.3, cx + r * 1.3, cy + r * 1.3], 0, 180, fill="#c8201c")
            d.ellipse([cx - r * 1.3, cy - r * 0.35, cx + r * 1.3, cy + r * 0.35], fill="#f0b850")
            for k in (-0.5, 0.1, 0.6):
                d.ellipse([cx + r * k - r * 0.2, cy - r * 0.16, cx + r * k + r * 0.2, cy + r * 0.12], fill="#fff2dc")
        elif kind == "cup":
            d.rounded_rectangle([cx - r * 0.7, cy - r * 0.6, cx + r * 0.7, cy + r], r * 0.25, fill="#fbf6ec")
            d.ellipse([cx - r * 0.7, cy - r * 0.8, cx + r * 0.7, cy - r * 0.35], fill="#5a3420")
        else:                                                  # bars, a designer's grid
            for k in range(5):
                d.rectangle([w * (0.1 + 0.17 * k), h * (0.55 - 0.09 * ((k * 3) % 5)), w * (0.22 + 0.17 * k), h * 0.68], fill=fg)
        f, _ = C.fit_lines(d, [words_], "rocknroll", w * 0.88, h * 0.2, max_size=int(h * 0.16))
        d.text((w / 2, h * 0.86), words_, font=f, fill="#ffffff" if a.sum() < 420 else "#1c1c20", anchor="mm")
    return draw


_people = {}


def person(avatar, clip, x, y, turn=0.0, frame=12, plaster=None, z=0.0):
    """One of the project's avatars, posed from a clip's frame; plaster: a colour for all of it (a mannequin)."""
    import bpy
    from mathutils import Euler, Vector
    fbx = glob.glob(os.path.join(RAW, "Avatars", "*", avatar, "Export", f"{avatar}.fbx"))[0]
    act = glob.glob(os.path.join(RAW, "**", f"{clip}.max.fbx"), recursive=True)[0]

    def bring(path):
        o0, a0 = set(bpy.data.objects), set(bpy.data.actions)
        bpy.ops.import_scene.fbx(filepath=path)
        return [o for o in bpy.data.objects if o not in o0], [a for a in bpy.data.actions if a not in a0]
    obs, _ = bring(fbx)
    rig = next(o for o in obs if o.type == "ARMATURE")
    for im in bpy.data.images:                                # (the FBX names its author's folders)
        q = os.path.join(os.path.dirname(os.path.dirname(fbx)), "Textures", os.path.basename(im.filepath.replace("\\", "/")))
        if im.filepath and not os.path.exists(bpy.path.abspath(im.filepath)) and os.path.exists(q):
            im.filepath = q
    src, _ = bring(act)
    srig = next(o for o in src if o.type == "ARMATURE")
    bpy.context.scene.frame_set(frame); bpy.context.view_layer.update()
    names = [b.name for b in rig.pose.bones if b.name in srig.pose.bones]
    # (each bone turned as the clip's is in the world, parents first; the lengths stay the avatar's own)
    want = {n: (srig.matrix_world @ srig.pose.bones[n].matrix).to_quaternion() for n in names}
    rig.animation_data_clear()
    inv = rig.matrix_world.to_quaternion().inverted()
    for b in rig.pose.bones:
        if b.name in want:
            M = (inv @ want[b.name]).to_matrix().to_4x4(); M.translation = b.matrix.translation
            b.matrix = M; bpy.context.view_layer.update()
    for o in src:
        bpy.data.objects.remove(o, do_unlink=True)
    dg = bpy.context.evaluated_depsgraph_get()
    for o in [o for o in obs if o.type == "MESH"]:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
        for i, m in enumerate(me.materials):
            if plaster:
                me.materials[i] = mat(plaster, rough=0.35)
        P = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3)
        _people.setdefault(id(rig), []).append((me, P))
    parts = _people.pop(id(rig))
    A = np.concatenate([p for _, p in parts]); mid, low = (A.min(0) + A.max(0)) / 2, A[:, 2].min()
    for o in obs:
        bpy.data.objects.remove(o, do_unlink=True)
    for me, _ in parts:
        o = bpy.data.objects.new("person", me); bpy.context.scene.collection.objects.link(o)
        R = Euler((0, 0, turn)); o.rotation_euler = R
        o.location = Vector((x, y, z - low)) - R.to_matrix() @ Vector((mid[0], mid[1], 0))


def lamp(x, y, z, w, d, power, c="#ffffff", down=True, face=None):
    """An area light, and with face the lit panel seen in the ceiling."""
    import bpy
    L = bpy.data.lights.new("l", "AREA"); L.shape = "RECTANGLE"; L.size, L.size_y, L.energy, L.color = w, d, power, lin(c)
    o = bpy.data.objects.new("l", L); o.location = (x, y, z - 0.03); bpy.context.scene.collection.objects.link(o)
    if face:
        box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z - 0.02, z, c, emit=face)


def shell(D, wall, floor, ceil, side=None, floor_rough=0.35):
    box(-0.1, W + 0.1, 0, D + 0.1, -0.1, 0, floor, rough=floor_rough)
    box(-0.1, W + 0.1, 0, D + 0.1, H, H + 0.1, ceil)
    box(-0.1, W + 0.1, D, D + 0.1, 0, H, wall)
    box(-0.1, 0, 0, D + 0.1, 0, H, side or wall); box(W, W + 0.1, 0, D + 0.1, 0, H, side or wall)


def garment(x, y, z, c, ln=0.8, w=0.42, turn=0.0):
    """A garment on its hanger, hung from z: shoulders, then the cloth's fall a little wider at the hem."""
    pr = [(-0.05, 0.0), (0.05, 0.0), (w / 2, -0.09), (w * 0.62, -ln * 0.45), (w * 0.5, -ln * 0.47), (w * 0.52, -ln), (-w * 0.52, -ln), (-w * 0.5, -ln * 0.47), (-w * 0.62, -ln * 0.45), (-w / 2, -0.09)]
    c0, s0 = math.cos(turn), math.sin(turn)
    V = [(x + a * c0 - t * s0, y + a * s0 + t * c0, z + b) for t in (-0.03, 0.03) for a, b in pr]
    n = len(pr)
    mesh(V, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], mat(c, rough=0.9))


# ---------------------------------------------------------------- the shops
# each: room(), display(), and its lamps' look. Eight trades of the streets round the junction, no two alike in colour:
# the convenience store's white, the drugstore's yellow, a coffee shop's amber, fashion's rose, a bookshop's wood,
# ramen's red lanterns, a phone shop's cold blue, a game centre's violet.

SNACK = ["#e0392b", "#f2b91d", "#2f7fc1", "#3da35d", "#f4efe2", "#e98434", "#8a4fa0", "#ffffff", "#c9242f"]
DRUG = ["#ffffff", "#f7d23a", "#e84a5f", "#58b6d8", "#f3a6c0", "#6cc08b", "#f4f1ea", "#2c6fb3", "#ef7d32"]
BOOK = ["#843c34", "#344e70", "#c4b084", "#e8e4d8", "#466050", "#2e2e34", "#a87840", "#d6ceba", "#c84b3c", "#5c8aa8"]
DRINK = ["#2a8a4a", "#d8342c", "#3a78c8", "#f2e6c0", "#7a4a2a", "#f0a020", "#e8e8ea"]


def conveni():
    D = 6.0
    shell(D, "#f1f1ee", "#d9d8d2", "#f6f6f4", floor_rough=0.2)
    for x in (0.9, 2.8, 4.7):
        for y in (0.9, 2.4, 3.9, 5.2):
            lamp(x, y, H - 0.02, 1.3, 0.16, 26, "#f4f8ff", face=9)
    # the chilled drinks along the back, lit behind their doors
    for k in range(5):
        x = 0.35 + k * 1.0
        shelves(back(x, D - 0.02), 0.92, [0.2, 0.52, 0.84, 1.16, 1.48, 1.8], 0.3, DRINK, frame="#cfd6da", back_c="#eef6ff", top=2.1, strip="#eaf4ff", item=(0.06, 0.08), tall=(0.18, 0.25))
        box(x + 0.92, x + 1.0, D - 0.4, D, 0, 2.15, "#30343a")
    box(0.3, 5.4, D - 0.42, D, 2.12, 2.5, "#1c8f5a", emit=1.4)
    for i, x in enumerate((1.5, 3.3)):
        for s in (-1, 1):
            pl = (lambda u, d, z, x=x, s=s: (x + s * (0.03 + d), 1.5 + u, z))
            shelves(pl, 2.9, [0.15, 0.45, 0.75, 1.05], 0.28, SNACK, top=1.35, item=(0.09, 0.17), tall=(0.14, 0.22))
        box(x - 0.34, x + 0.34, 1.42, 1.5, 0, 1.35, "#f0f0ec")
        shelves(back(x - 0.33, 1.42), 0.66, [0.2, 0.5, 0.8, 1.1], 0.16, SNACK, top=1.38, item=(0.08, 0.13), tall=(0.14, 0.2))
    shelves(left(1.2), 4.0, [0.2, 0.6, 1.0, 1.4, 1.8], 0.35, SNACK, item=(0.1, 0.2), tall=(0.16, 0.28))
    # the till, its hot case and who stands at it
    box(4.4, 4.95, 1.6, 4.4, 0, 0.95, "#e8e6e0"); box(4.36, 4.99, 1.55, 4.45, 0.95, 1.0, "#1c8f5a")
    box(4.5, 4.9, 2.1, 2.7, 1.0, 1.42, "#ffcf8a", emit=2.0); box(4.55, 4.85, 3.4, 3.7, 1.0, 1.35, "#22262c")
    shelves(right(1.4), 3.2, [1.0, 1.35, 1.7, 2.05], 0.25, SNACK, item=(0.05, 0.08), tall=(0.1, 0.2))
    person("Female_Adult_03", "f_idle_neutral_01", 5.2, 3.1, turn=-1.2)
    person("Male_Adult_04", "m_documents_check", 2.4, 3.6, turn=0.8)


def conveni_show():
    # the magazine rack at the glass, its covers inward and its back papered; posters of the season
    for i, (x, t, bg, fg) in enumerate([(0.55, "おでん", "#d8342c", "#f6c040"), (1.55, "新発売", "#1c8f5a", "#e8f4d0"), (2.55, "肉まん", "#f2b91d", "#a83020"), (3.6, "ATM", "#2460a8", "#cfe4ff"), (4.7, "冷やし麺", "#58a8d8", "#ffffff")]):
        card(x - 0.32, x + 0.32, 0.95, 1.85, 0.3, picture(("bowl", "bars", "sun", "bars", "bowl")[i], t, bg, fg))
    shelves(back(0.2, 0.75), 5.2, [0.35, 0.68], 0.2, BOOK + SNACK, frame="#c8c8c4", top=0.95, item=(0.17, 0.2), tall=(0.24, 0.27), runs=(1, 3), label=True)


def drug():
    D = 5.6
    shell(D, "#fbf6dc", "#e6e2d6", "#fafaf6", floor_rough=0.25)
    for x in (0.8, 2.1, 3.5, 4.8):
        for y in (0.8, 2.1, 3.4, 4.7):
            lamp(x, y, H - 0.02, 0.9, 0.22, 24, "#fff8ee", face=9)
    shelves(back(0.4, D - 0.02), 4.8, [0.2, 0.55, 0.9, 1.25, 1.6, 1.95], 0.32, DRUG, top=2.35, item=(0.05, 0.11), tall=(0.12, 0.28), strip="#ffffff")
    box(0.3, 5.3, D - 0.4, D, 2.38, 2.85, "#e8b400", emit=1.0)
    card(1.6, 4.0, 2.4, 2.83, D - 0.42, words([("くすり  化粧品", 1, None)], "#ffd21c", "#c01820"), emit=1.4)
    shelves(left(0.9), 4.3, [0.2, 0.55, 0.9, 1.25, 1.6, 1.95], 0.35, DRUG, item=(0.06, 0.13), tall=(0.14, 0.28))
    shelves(right(0.9), 4.3, [0.2, 0.55, 0.9, 1.25, 1.6, 1.95], 0.35, DRUG, item=(0.06, 0.13), tall=(0.14, 0.28))
    for x in (1.75, 3.85):
        for s in (-1, 1):
            shelves((lambda u, d, z, x=x, s=s: (x + s * (0.03 + d), 1.4 + u, z)), 2.7, [0.15, 0.48, 0.81, 1.14], 0.26, DRUG, top=1.45, item=(0.06, 0.12), tall=(0.14, 0.24))
        shelves(back(x - 0.32, 1.4), 0.64, [0.15, 0.45, 0.75, 1.05], 0.2, DRUG, top=1.4, item=(0.07, 0.11), tall=(0.12, 0.2))
        card(x - 0.3, x + 0.3, 1.45, 1.85, 1.2, words([("お買得", 1, "#ffffff"), ("¥298", 1.6, "#ffe600")], "#d81e28", "#fff"))
    for i, (x, y) in enumerate(((0.95, 2.6), (2.8, 3.4), (4.7, 3.0))):   # cards hung from the ceiling over the aisles
        card(x - 0.38, x + 0.38, 2.35, 2.75, y, words([(["日焼け止め", "目薬", "マスク", "ビタミン"][i], 1, None)], "#fff2a0", "#c01820", frame="#d81e28"))
    person("Female_Adult_12" if glob.glob(os.path.join(RAW, "Avatars", "*", "Female_Adult_12")) else "Female_Adult_05", "f_documents_check", 2.8, 2.9, turn=0.5)


def drug_show():
    # wire bins and stacked cartons at the door, every one with its card
    x = 0.15
    for i in range(7):
        wd = rng.uniform(0.6, 0.78)
        ht = rng.uniform(0.6, 0.95)
        box(x, x + wd, 0.4, 0.8, 0, ht - 0.12, DRUG[(i * 2 + 1) % len(DRUG)])
        goods(back(x, 0.8), wd, [ht - 0.12], 0.36, [DRUG[(i * 3) % len(DRUG)], DRUG[(i * 3 + 1) % len(DRUG)]], item=(0.07, 0.13), tall=(0.14, 0.26))
        card(x + 0.06, x + wd - 0.06, ht + 0.16, ht + 0.52, 0.3, words([(["ティッシュ", "洗剤", "のど飴", "目薬", "シャンプー", "入浴剤", "マスク"][i], 1, None), (f"¥{[198, 278, 98, 498, 398, 128, 330][i]}", 1.7, "#d81e28")], "#ffe95a", "#1a1a1a"), turn=0.0)
        x += wd + 0.03
    card(0.5, 2.0, 1.5, 1.9, 0.25, words([("免税  TAX FREE", 1, None)], "#d81e28", "#ffffff"))
    card(3.4, 5.1, 1.5, 1.9, 0.25, words([("ポイント5倍", 1, None)], "#ffffff", "#d81e28", frame="#d81e28"))


def cafe():
    D = 6.2
    shell(D, "#8c6a4c", "#6a4a34", "#4a3a30", side="#b59a78", floor_rough=0.3)
    for x in (0.9, 2.1, 3.3, 4.5):
        cyl(x, 4.0, 2.25, 2.5, 0.16, "#2a2420", r1=0.04); ball(x, 4.0, 2.24, 0.075, "#ffd79a", emit=40)
        lamp(x, 4.0, 2.2, 0.3, 0.3, 42, "#ffcf90")
    for x in (1.0, 2.8, 4.6):
        lamp(x, 1.8, H - 0.02, 0.35, 0.35, 75, "#ffd9a4", face=10)
    box(0.5, 4.5, 4.1, 4.7, 0, 1.02, "#5e3d26"); box(0.45, 4.55, 4.05, 4.75, 1.02, 1.07, "#d9cbb4", rough=0.2)
    box(0.7, 2.0, 4.12, 4.5, 1.07, 1.42, "#ffe2b0", emit=0.9)               # the pastry case
    goods(back(0.75, 4.5), 1.2, [1.1, 1.26], 0.3, ["#c8843c", "#8a4a20", "#e8c078", "#f4e8d0"], item=(0.1, 0.14), tall=(0.05, 0.09), label=False)
    box(2.7, 3.5, 4.2, 4.65, 1.07, 1.5, "#b8bcc0", rough=0.2, metal=0.9)     # the espresso machine
    shelves(back(0.5, D - 0.02), 4.6, [1.1, 1.5, 1.9], 0.24, ["#f0e8d8", "#c89a60", "#5a3a28", "#e8dcc4", "#2f4a3c"], frame="#4e3422", back_c="#6e4c34", top=2.1, item=(0.09, 0.13), tall=(0.1, 0.24))
    card(0.7, 2.4, 2.2, 3.0, D - 0.3, words([("MENU", 1, "#ffd890"), ("ブレンド  480", 0.8, None), ("カフェラテ  560", 0.8, None), ("ほうじ茶  520", 0.8, None)], "#23201c", "#f2ead8"), emit=0.5)
    card(2.7, 4.4, 2.2, 3.0, D - 0.3, words([("本日の豆", 1, "#ffd890"), ("深煎り  浅煎り", 0.8, None), ("レモンケーキ  450", 0.8, None)], "#23201c", "#f2ead8"), emit=0.5)
    for x, y in ((1.2, 1.9), (3.4, 1.7), (4.8, 2.6)):                        # tables
        cyl(x, y, 0.70, 0.74, 0.34, "#a8794c"); cyl(x, y, 0, 0.7, 0.03, "#22201e")
        for s in (-1, 1):
            box(x + s * 0.62 - 0.2, x + s * 0.62 + 0.2, y - 0.2, y + 0.2, 0.42, 0.47, "#3a2a20"); box(x + s * 0.8 - 0.02, x + s * 0.8 + 0.02, y - 0.2, y + 0.2, 0.0, 0.85, "#3a2a20")
        cyl(x + 0.1, y - 0.05, 0.74, 0.82, 0.045, "#f6f2ea")
    cyl(0.35, 3.0, 0, 0.4, 0.2, "#d8cfc0")
    for a in range(16):
        ball(0.35 + 0.22 * math.cos(a), 3.0 + 0.2 * math.sin(a * 1.7), 0.6 + 0.07 * a, 0.17, "#3e6a3c")
    person("Male_Adult_08", "m_work_mid", 2.3, 5.1, turn=0.0)
    person("Female_Adult_08", "f_drink_idle", 3.9, 3.3, turn=2.2)


def cafe_show():
    # the counter along the window with its stools, cups and reading people; the day's card, plants
    box(0.1, 5.5, 0.45, 0.8, 0.95, 1.0, "#a8794c")
    for x in (0.7, 1.5, 2.3, 3.1, 3.9, 4.7):
        cyl(x, 0.95, 0.62, 0.67, 0.17, "#3a2a20"); cyl(x, 0.95, 0, 0.62, 0.02, "#6a6460")
    for x in (0.9, 2.5, 4.4):
        cyl(x, 0.6, 1.0, 1.1, 0.05, "#f6f2ea")
    person("Female_Adult_04", "f_cell_phone_textmessage", 1.55, 1.15, turn=0.15)
    person("Male_Adult_01", "m_documents_note", 3.95, 1.15, turn=-0.2)
    for x in (0.25, 5.3):
        cyl(x, 0.6, 1.0, 1.14, 0.09, "#e8dccc")
        for a in range(9):
            ball(x + 0.11 * math.cos(a * 2.1), 0.6 + 0.08 * math.sin(a * 2.1), 1.2 + 0.05 * a, 0.075, "#4e8048")
    card(2.55, 3.15, 1.2, 1.85, 0.3, picture("cup", "栗のラテ", "#7a4424", "#f4dcb0"))


def fashion():
    D = 5.4
    shell(D, "#f2dfe0", "#d8c8bc", "#faf4f2", side="#f0d6d8", floor_rough=0.15)
    for x in np.linspace(0.6, 5.0, 6):
        for y in (1.0, 2.4, 3.8):
            lamp(x, y, H - 0.02, 0.16, 0.16, 13, "#ffeede", face=22)
    box(1.7, 3.9, D - 0.06, D, 0.4, 2.7, "#ffe9ea", emit=1.3)
    card(1.9, 3.7, 0.9, 2.6, D - 0.08, picture("face", "MIRAI", "#e8a0ac", "#a82848"), emit=0.6)
    cols = ["#f0e6da", "#c88a94", "#2c2c34", "#a8bccc", "#e8c8a0", "#7a2f3c", "#ffffff", "#5c6a58"]
    for x0, x1 in ((0.2, 1.5), (4.1, 5.4)):
        box(x0, x1, D - 0.32, D - 0.29, 1.72, 1.75, "#c8a060", metal=0.9, rough=0.25)
        for x in np.arange(x0 + 0.08, x1 - 0.05, 0.1):
            garment(x, D - 0.3, 1.72, cols[int(rng.integers(8))], rng.uniform(0.7, 1.1), turn=1.35)
        shelves(back(x0, D - 0.02), x1 - x0, [2.0, 2.3], 0.28, cols, frame="#f6ece8", top=2.4, item=(0.22, 0.3), tall=(0.08, 0.2), label=False)
    for side in (0.3, W - 0.3):                                             # rails down both sides
        box(side - 0.015, side + 0.015, 1.2, 4.6, 1.6, 1.63, "#c8a060", metal=0.9, rough=0.25)
        for y in np.arange(1.25, 4.6, 0.11):
            garment(side, y, 1.6, cols[int(rng.integers(8))], rng.uniform(0.6, 1.1), turn=0.12)
    box(2.0, 3.6, 2.1, 3.1, 0, 0.75, "#ffffff"); goods(back(2.05, 3.05), 1.5, [0.75], 0.4, cols, item=(0.26, 0.32), tall=(0.06, 0.16), label=False)
    goods(back(2.05, 2.6), 1.5, [0.75], 0.4, cols, item=(0.26, 0.32), tall=(0.05, 0.12), label=False)
    person("Female_Adult_11", "f_gestic_listen_neutral_01", 4.2, 3.2, turn=-0.7)


def fashion_show():
    box(0.1, 5.5, 0.3, 1.0, 0, 0.1, "#ffffff")
    for x, a, t in ((0.8, "Female_Adult_02", 0.25), (1.9, "Female_Adult_09", -0.2), (3.75, "Female_Adult_08", 0.15), (4.75, "Female_Adult_05", -0.35)):
        person(a, "f_idle_neutral_02", x, 0.65, turn=t, z=0.1, frame=int(20 + x * 30))
    card(2.4, 3.2, 0.7, 1.85, 0.35, words([("WINTER", 1, None), ("SALE", 1.6, None), ("30%", 1.8, None)], "#c02848", "#ffffff"))
    for x, c in ((2.55, "#c88a94"), (3.05, "#2c2c34")):                       # bags on the plinth
        box(x - 0.15, x + 0.15, 0.5, 0.65, 0.1, 0.38, c, rough=0.4)


def books():
    D = 6.4
    shell(D, "#c9ab80", "#96704c", "#efe8da", side="#c9ab80", floor_rough=0.4)
    for x in (1.0, 2.8, 4.6):
        for y in (1.0, 2.6, 4.2, 5.6):
            lamp(x, y, H - 0.02, 1.0, 0.25, 26, "#ffedd0", face=7)
    k = dict(item=(0.02, 0.045), tall=(0.2, 0.28), runs=(1, 5), label=False)
    lv = [0.15, 0.5, 0.85, 1.2, 1.55, 1.9, 2.25]
    shelves(back(0.4, D - 0.02), 4.8, lv, 0.2, BOOK, frame="#8a6238", top=2.6, **k)
    shelves(left(1.0), 4.9, lv, 0.24, BOOK, frame="#8a6238", top=2.6, **k); shelves(right(1.0), 4.9, lv, 0.24, BOOK, frame="#8a6238", top=2.6, **k)
    for x, y in ((1.75, 1.7), (3.85, 1.7), (2.8, 3.6)):                       # tables of new books, stacked face up
        box(x - 0.65, x + 0.65, y - 0.4, y + 0.4, 0, 0.72, "#a87848")
        for i in range(5):
            for j in range(3):
                h0, c = rng.uniform(0.06, 0.24), BOOK[int(rng.integers(len(BOOK)))]
                box(x - 0.6 + i * 0.245, x - 0.39 + i * 0.245, y - 0.37 + j * 0.26, y - 0.16 + j * 0.26, 0.72, 0.72 + h0, c)
        card(x - 0.25, x + 0.25, 1.0, 1.3, y + 0.1, words([("話題の本", 1, None)], "#fff8e0", "#a02820", frame="#a02820"))
    for x, t in ((1.1, "文芸"), (2.8, "写真集"), (4.5, "旅")):
        card(x - 0.4, x + 0.4, 2.7, 2.95, 3.2, words([(t, 1, None)], "#2c4a3a", "#fbf4e2"))
    person("Male_Adult_13", "m_documents_check", 1.1, 3.0, turn=2.4); person("Female_Adult_09", "f_documents_check", 4.3, 3.9, turn=-2.5)


def books_show():
    # the window's books, faced to the street on stepped stands, and the author's poster
    for r, (y, z) in enumerate(((0.45, 0.35), (0.62, 0.72), (0.79, 1.09))):
        box(0.1, 5.5, y - 0.02, y + 0.16, 0, z, "#b98a58")
        for x in np.arange(0.22, 5.3, 0.31):
            if 2.3 < x < 3.3 and r == 2:
                continue
            a, b = BOOK[int(rng.integers(len(BOOK)))], BOOK[int(rng.integers(len(BOOK)))]
            card(x - 0.1, x + 0.1, z, z + 0.29, y - 0.01, picture(["sun", "bars", "face", "bars"][int(rng.integers(4))], ["海", "夜道", "手紙", "坂", "星", "灯"][int(rng.integers(6))], a if a != b else "#e8e4d8", b))
    card(2.35, 3.25, 1.12, 1.88, 0.5, words([("第十回", 0.7, None), ("ほんの森大賞", 1, "#a02820"), ("発表", 1, None)], "#fffaf0", "#26303c", face="mincho", frame="#a02820"))


def ramen():
    D = 4.8
    shell(D, "#6e2a1c", "#4a4440", "#3a2c24", side="#8a4a2c", floor_rough=0.3)
    for x in (0.7, 1.75, 2.8, 3.85, 4.9):
        lamp(x, 2.3, 2.5, 0.3, 0.3, 40, "#ffc070"); ball(x, 2.3, 2.62, 0.17, "#e02a10", emit=1.6)  # lanterns over the counter
        cyl(x, 2.3, 2.75, H, 0.008, "#181414")
    for x in (1.4, 2.8, 4.2):
        lamp(x, 3.9, H - 0.02, 1.0, 0.2, 40, "#ffe2b4", face=9)
    box(0.0, W, 2.5, 2.95, 0, 1.0, "#5a3420"); box(0, W, 2.4, 3.0, 1.0, 1.05, "#c8925a", rough=0.25)
    for x in np.arange(0.55, 5.4, 0.72):
        cyl(x, 2.0, 0.6, 0.66, 0.17, "#c02018"); cyl(x, 2.0, 0, 0.6, 0.025, "#8a8a8c", metal=0.9)
        box(x + 0.22, x + 0.3, 2.7, 2.78, 1.05, 1.22, "#b02018"); cyl(x + 0.38, 2.75, 1.05, 1.2, 0.035, "#20201e")
    for x in (1.3, 3.4):
        cyl(x, 2.62, 1.05, 1.14, 0.075, "#f2ece0", r1=0.12)
    box(0.0, W, 4.1, D, 0, 0.95, "#a8acb0", metal=0.9, rough=0.3)
    for x in (1.2, 1.9, 3.7):
        cyl(x, 4.4, 0.95, 1.4, 0.26, "#b8bcc0", metal=0.9, rough=0.25)
    shelves(back(0.2, D - 0.02), 5.2, [1.75], 0.25, ["#f2ece0", "#c02018", "#e8dcc0"], frame="#5a3420", back_c="#7a3424", top=2.1, item=(0.13, 0.16), tall=(0.08, 0.16), label=False)
    menu = ["醤油", "味噌", "塩", "担々麺", "餃子", "炒飯", "替玉", "ビール", "唐揚げ", "つけ麺"]
    for i, t in enumerate(menu):                                               # the strips over the kitchen
        card(0.35 + i * 0.5, 0.75 + i * 0.5, 2.35, 3.0, D - 0.05, words([(t, 1.3, None), (f"{[850, 900, 850, 980, 420, 780, 150, 550, 480, 950][i]}円", 0.8, "#c02018")], "#fff4d4", "#20140e", face="mincho"), emit=0.25)
    person("Male_Adult_14", "m_work_mid", 2.6, 3.6, turn=0.1); person("Male_Adult_02", "m_drink_idle", 1.6, 1.95, turn=3.1); person("Business_Male_03", "m_idle_neutral_01", 4.1, 1.95, turn=3.0)


def ramen_show():
    # the noren over the way in, the wax models of the bowls in their case, and the ticket machine
    for i, ch in enumerate("らーめん宮益"):
        card(0.12 + i * 0.9, 0.99 + i * 0.9, 1.36, 1.92, 0.4 + 0.03 * (i % 2), words([(ch, 1, None)], "#b01c14", "#fff4e0", face="mincho"))
    box(0.1, 3.4, 0.3, 0.8, 0, 0.42, "#4a2a1a")
    for i, x in enumerate(np.arange(0.4, 3.3, 0.55)):
        cyl(x, 0.55, 0.42, 0.56, 0.1, ("#c02018", "#f2ece0", "#28343c")[i % 3], r1=0.19); cyl(x, 0.55, 0.55, 0.565, 0.175, ("#c8782c", "#e8c060", "#a83018")[i % 3])
        ball(x + 0.06, 0.5, 0.57, 0.045, "#fff2d8"); box(x - 0.1, x + 0.02, 0.56, 0.62, 0.55, 0.63, "#2c5a30")
        card(x - 0.17, x + 0.17, 0.24, 0.4, 0.28, words([(f"¥{[850, 900, 980, 850, 950, 780][i % 6]}", 1, None)], "#fff4d4", "#b01c14"))
    box(4.2, 4.95, 0.5, 0.85, 0, 1.3, "#d8d4cc")
    card(4.26, 4.89, 0.55, 1.25, 0.48, words([("食券", 1, "#ffffff"), ("■ ■ ■ ■", 0.6, "#ffd400"), ("■ ■ ■ ■", 0.6, "#ffffff"), ("■ ■ ■ ■", 0.6, "#58c0f0")], "#a02018", "#ffffff"), emit=1.0)


def phones():
    D = 5.2
    shell(D, "#e8f0f8", "#c8ccd0", "#fafcff", floor_rough=0.12)
    for y in (0.7, 1.7, 2.7, 3.7, 4.7):
        lamp(W / 2, y, H - 0.02, 4.8, 0.1, 62, "#e6f0ff", face=14)
    box(0.0, W, D - 0.06, D, 0.0, H, "#123a78")
    card(0.5, 3.2, 1.1, 2.7, D - 0.1, picture("sun", "KUMO X", "#10305c", "#58d8ff"), emit=1.6)
    card(3.5, 5.1, 1.1, 2.7, D - 0.1, words([("乗りかえ", 1, "#ffffff"), ("¥0", 2.2, "#ffe95a"), ("から", 0.8, "#ffffff")], "#1c74d0", "#ffffff"), emit=1.2)
    for x in (1.3, 2.8, 4.3):                                                 # tables of handsets on stands
        box(x - 0.42, x + 0.42, 1.5, 3.9, 0.82, 0.88, "#fafafa", rough=0.2); box(x - 0.36, x + 0.36, 1.7, 3.7, 0, 0.82, "#dfe6ec")
        for y in np.arange(1.65, 3.8, 0.42):
            for s in (-0.2, 0.2):
                card(x + s - 0.05, x + s + 0.05, 0.96, 1.13, y, picture(["sun", "bars"][int(y * 10) % 2], "", "#2060c8" if s < 0 else "#e05080", "#bfe8ff"), emit=2.5)
                box(x + s - 0.02, x + s + 0.02, y + 0.01, y + 0.05, 0.88, 1.0, "#aab0b6")
    for y in np.arange(1.2, 4.6, 0.85):                                       # lit panels down both sides
        for x, c in ((0.02, "#3a90e8"), (W - 0.06, "#e85a90")):
            box(x, x + 0.04, y, y + 0.7, 0.9, 2.3, c, emit=1.1)
    person("Business_Female_01", "f_gestic_presentation_left_01", 2.05, 3.0, turn=0.6); person("Male_Adult_05", "m_gestic_listen_neutral_01", 3.5, 2.6, turn=-1.2)


def phones_show():
    for i, x in enumerate((0.55, 1.45, 4.2, 5.05)):
        box(x - 0.3, x + 0.3, 0.4, 0.75, 0, 0.85, "#fafcff")
        card(x - 0.13, x + 0.13, 0.92, 1.42, 0.45, picture(["sun", "bars", "sun", "face"][i], ["X", "9", "mini", "pro"][i], ["#10305c", "#e05080", "#1c9a80", "#302050"][i], ["#58d8ff", "#ffd8e0", "#d8fff0", "#c0a0ff"][i]), emit=1.6)
        card(x - 0.24, x + 0.24, 0.5, 0.75, 0.38, words([(["¥980/月", "¥1,980", "学割", "下取り"][i], 1, None)], "#1c74d0", "#ffffff"))
    card(2.0, 3.6, 0.35, 1.85, 0.4, picture("face", "KUMO  新登場", "#0c2850", "#38b0f0"), emit=1.0)


def games():
    D = 6.0
    shell(D, "#3a2468", "#2c2444", "#241a40", side="#4a2a80", floor_rough=0.12)
    for x, c in ((0.9, "#ff50c0"), (2.8, "#60a0ff"), (4.7, "#ff50c0")):
        box(x - 0.04, x + 0.04, 0.3, D - 0.2, H - 0.06, H - 0.02, c, emit=16)
        lamp(x, 3.0, H - 0.08, 0.3, 5.2, 46, c)
    plush = ["#ffb0d0", "#ffe070", "#90d8ff", "#ffffff", "#c8a0ff", "#a0e8b0", "#f08040"]
    for r, y in enumerate((1.6, 3.2, 4.8)):                                   # rows of crane machines, lit within
        for i in range(5):
            x = 0.5 + i * 0.98 + (r % 2) * 0.12
            c = ["#ff4fa0", "#40c0ff", "#ffd040", "#8a5cff", "#50e0a0"][(i + r) % 5]
            box(x, x + 0.8, y, y + 0.75, 0, 0.72, c, rough=0.3); box(x, x + 0.8, y, y + 0.75, 1.72, 2.02, c, emit=2.2)
            box(x + 0.02, x + 0.78, y + 0.7, y + 0.75, 0.72, 1.72, "#ffffff", emit=1.3)
            for p in (x, x + 0.77):
                box(p, p + 0.03, y, y + 0.03, 0.72, 1.72, "#e8e8f0")
            for _ in range(16):
                ball(x + rng.uniform(0.1, 0.7), y + rng.uniform(0.1, 0.6), 0.78 + rng.uniform(0, 0.24), rng.uniform(0.07, 0.11), plush[int(rng.integers(7))], rough=0.9)
            box(x + 0.34, x + 0.46, y + 0.3, y + 0.42, 1.4, 1.7, "#d0d0d8", metal=0.8)
    card(1.0, 4.6, 2.3, 3.0, D - 0.1, words([("GAME  PLAZA", 1, None)], "#ff2f92", "#ffffff"), emit=2.2)
    person("Male_Adult_06", "m_idle_look_around_01", 2.0, 1.35, turn=3.0); person("Female_Adult_01", "f_cheer_01", 3.95, 1.35, turn=2.8, frame=40)


def games_show():
    plush = ["#ffb0d0", "#ffe070", "#90d8ff", "#ffffff", "#c8a0ff", "#a0e8b0", "#f08040"]
    for i, x in enumerate((0.15, 1.2, 3.55, 4.6)):                              # the machines nearest the street
        c = ["#ff4fa0", "#40c0ff", "#ffd040", "#8a5cff"][i]
        box(x, x + 0.86, 0.5, 0.9, 0, 0.66, c, rough=0.3); box(x, x + 0.86, 0.45, 0.9, 1.6, 1.92, c, emit=2.0)
        box(x + 0.02, x + 0.84, 0.86, 0.9, 0.66, 1.6, "#fff4fa", emit=1.2)
        for p in (x, x + 0.83):
            box(p, p + 0.03, 0.5, 0.53, 0.66, 1.6, "#e8e8f0")
        for _ in range(9):
            r, cc = rng.uniform(0.1, 0.15), plush[int(rng.integers(7))]
            px, pz = x + rng.uniform(0.15, 0.7), 0.74 + rng.uniform(0, 0.3)
            ball(px, 0.7, pz, r, cc, rough=0.9)
            for s in (-1, 1):
                ball(px + s * r * 0.7, 0.68, pz + r * 0.8, r * 0.36, cc, rough=0.9); ball(px + s * r * 0.35, 0.7 - r * 0.92, pz + r * 0.15, r * 0.12, "#241a20")
        box(x + 0.36, x + 0.48, 0.6, 0.7, 1.28, 1.58, "#c0c0cc", metal=0.8)
        card(x + 0.08, x + 0.78, 1.64, 1.88, 0.44, words([(["UFO", "1PLAY ¥100", "ぬいぐるみ", "BIG!"][i], 1, None)], c, "#ffffff"), emit=1.6)


# trade: (its room, its display, the room's depth, the display's own light in watts)
SHOPS = {"conveni": (conveni, conveni_show, 6.0, "#f4f8ff"), "drug": (drug, drug_show, 5.6, "#fff8ee"), "cafe": (cafe, cafe_show, 6.2, "#ffd9a4"),
         "fashion": (fashion, fashion_show, 5.4, "#fff0e4"), "books": (books, books_show, 6.4, "#ffedd0"), "ramen": (ramen, ramen_show, 4.8, "#ffd090"),
         "phones": (phones, phones_show, 5.2, "#e6f0ff"), "games": (games, games_show, 6.0, "#ffd8f4")}


# ---------------------------------------------------------------- upstairs
# the rooms behind the windows over the shops, few kinds and each seen truly: a suspended ceiling of 60 cm tiles with its
# luminaires, which is most of what the street sees of them, a wall, what stands against it, somebody still there

UW, UH = 3.6, 3.0
UP_EYE = (1.8, 1.5, 6.0)
UP_CELL = (134, 112)


def up_shell(D, wall, floor, tile="#e4e6e4", grid=True):
    box(-0.1, UW + 0.1, 0, D + 0.1, -0.1, 0, floor); box(-0.1, UW + 0.1, 0, D + 0.1, UH, UH + 0.1, tile)
    box(-0.1, UW + 0.1, D, D + 0.1, 0, UH, wall); box(-0.1, 0, 0, D + 0.1, 0, UH, wall); box(UW, UW + 0.1, 0, D + 0.1, 0, UH, wall)
    if grid:
        for x in np.arange(0.6, UW, 0.6):
            box(x - 0.012, x + 0.012, 0, D, UH - 0.012, UH - 0.002, "#8c9090")
        for y in np.arange(0.6, D, 0.6):
            box(0, UW, y - 0.012, y + 0.012, UH - 0.012, UH - 0.002, "#8c9090")


def desk(x, y, person_=None, on=True):
    box(x - 0.6, x + 0.6, y - 0.35, y + 0.35, 0.68, 0.72, "#d8d2c6"); box(x - 0.58, x - 0.54, y - 0.3, y + 0.3, 0, 0.68, "#707478"); box(x + 0.54, x + 0.58, y - 0.3, y + 0.3, 0, 0.68, "#707478")
    box(x - 0.28, x + 0.28, y - 0.1, y - 0.07, 0.86, 1.2, "#22262a"); box(x - 0.26, x + 0.26, y - 0.069, y - 0.066, 0.88, 1.18, "#a8c8ec", emit=1.5 if on else 0)
    box(x - 0.24, x + 0.24, y + 0.5, y + 0.56, 0.5, 1.05, "#30343a")


def up_office():
    up_shell(7.0, "#dcdcd6", "#6c7078")
    for x in (0.9, 2.7):
        for y in (0.9, 2.7, 4.5, 6.3):
            lamp(x, y, UH - 0.012, 0.28, 1.18, 26, "#eef6ff", face=8)
    for x, y in ((0.8, 1.6), (2.7, 1.6), (0.8, 3.6), (2.7, 3.6)):
        desk(x, y)
    shelves(back(0.1, 6.98), 3.4, [0.1, 0.5, 0.9, 1.3, 1.7], 0.32, ["#3c6ea8", "#e8e6de", "#c8c4b8", "#4a4e54", "#a84838"], frame="#b8bcc0", item=(0.06, 0.09), tall=(0.28, 0.33), top=2.0, label=False)
    person("Business_Male_02", "m_work_mid", 2.55, 2.5, turn=0.2)


def up_meeting():
    up_shell(5.0, "#c8ccd0", "#44484e")
    for y in (1.2, 2.5, 3.8):
        lamp(1.8, y, UH - 0.012, 3.0, 0.1, 34, "#e2eeff", face=9)
    box(0.6, 3.0, 4.93, 4.98, 1.0, 2.2, "#f6f8f8", emit=0.25)
    card(0.7, 1.7, 1.3, 2.1, 4.9, words([("Q4", 1, "#2060a0"), ("企画会議", 0.8, None)], "#f8fafa", "#30343a"))
    box(0.7, 2.9, 1.6, 3.4, 0.7, 0.75, "#8a6c50")
    person("Business_Female_01", "f_gestic_presentation_left_01", 2.6, 4.2, turn=0.3); person("Business_Male_03", "m_gestic_listen_neutral_01", 0.6, 2.6, turn=1.2)


def up_salon():
    up_shell(5.6, "#f0e6da", "#a88c6c", tile="#f4efe8", grid=False)
    for x in (0.7, 1.8, 2.9):
        for y in (0.9, 2.2, 3.5, 4.8):
            lamp(x, y, UH - 0.012, 0.16, 0.16, 11, "#ffe2b8", face=22)
    for y in (1.3, 2.7, 4.1):                                   # mirrors down one side with their lit rims, a chair to each
        box(0.0, 0.03, y - 0.38, y + 0.38, 1.0, 2.2, "#ffe8c4", emit=2.2); box(0.03, 0.05, y - 0.3, y + 0.3, 1.08, 2.12, "#5c6468", rough=0.05, metal=0.9)
        box(0.8, 1.3, y - 0.25, y + 0.25, 0.42, 0.56, "#28242a"); box(1.25, 1.33, y - 0.25, y + 0.25, 0.5, 1.15, "#28242a")
    shelves(back(2.0, 5.58), 1.4, [1.0, 1.4, 1.8], 0.2, ["#e8d0c0", "#c88a94", "#f4f0e8", "#708890"], frame="#d8b890", top=2.2, item=(0.06, 0.09), tall=(0.16, 0.24))
    person("Female_Adult_05", "f_work_mid", 1.7, 2.7, turn=-1.4)


def up_class():
    up_shell(6.4, "#f2ead0", "#b09468")
    for y in (1.2, 3.0, 4.8):
        for x in (0.9, 2.7):
            lamp(x, y, UH - 0.012, 1.18, 0.28, 24, "#fff4dc", face=8)
    box(0.4, 3.2, 6.33, 6.38, 0.95, 2.25, "#2c5c48"); card(0.6, 2.6, 1.4, 2.1, 6.3, words([("Good evening!", 1, None), ("~ing / ~ed", 0.8, None)], "#2c5c48", "#f0f4ea", face="klee"))
    for x in (0.7, 1.8, 2.9):
        for y in (1.6, 2.9, 4.2):
            box(x - 0.35, x + 0.35, y - 0.22, y + 0.22, 0.68, 0.71, "#c8a470")
    person("Female_Adult_12" if glob.glob(os.path.join(RAW, "Avatars", "*", "Female_Adult_12")) else "Female_Adult_05", "f_gestic_talk_neutral_01", 1.2, 5.6, turn=0.0)
    person("Male_Adult_05", "m_documents_note", 2.9, 2.2, turn=3.0)


def up_izakaya():
    up_shell(5.0, "#7a4a2c", "#3a2a20", tile="#3c2c22", grid=False)
    for y in np.arange(0.4, 5.0, 0.42):
        box(0, UW, y - 0.05, y + 0.05, UH - 0.14, UH, "#5c3c24")
    for x in (0.8, 2.8):
        for y in (1.3, 3.2):
            ball(x, y, 2.25, 0.17, "#ff8a30", emit=5); cyl(x, y, 2.4, UH, 0.008, "#181414"); lamp(x, y, 2.1, 0.3, 0.3, 26, "#ffb060")
            box(x - 0.5, x + 0.5, y - 0.35, y + 0.35, 0.68, 0.73, "#a8703c")
    for i, t in enumerate(["焼鳥", "刺身", "日本酒", "枝豆", "生ビール"]):
        card(0.35 + i * 0.62, 0.72 + i * 0.62, 1.5, 2.35, 4.95, words([(t, 1, None)], "#f4e4bc", "#2a1810", face="mincho"), emit=0.15)
    person("Male_Adult_02", "m_drink_idle", 1.6, 2.2, turn=1.4); person("Business_Male_03", "m_gestic_talk_neutral_01", 2.3, 3.4, turn=-1.2)


def up_late():
    """After hours: the room dark but for the passage behind it, through a door left open, and a screen nobody turned off."""
    up_shell(6.0, "#a8acb0", "#50545a", tile="#b0b4b4")
    for x, y in ((0.8, 1.8), (2.7, 1.8), (0.8, 3.8)):
        desk(x, y, on=x < 1)
    box(2.4, 3.2, 5.95, 5.99, 0, 2.1, "#dcecff", emit=2.6); lamp(2.8, 5.6, 2.0, 0.6, 0.5, 9, "#dcecff")


UPSTAIRS = {"office": (up_office, 7.0), "meeting": (up_meeting, 5.0), "salon": (up_salon, 5.6), "class": (up_class, 6.4), "izakaya": (up_izakaya, 5.0), "late": (up_late, 6.0)}


# ---------------------------------------------------------------- the pictures

def render(path, show, samples, up=False):
    import bpy
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = samples; sc.render.threads_mode, sc.render.threads = "FIXED", 2; sc.cycles.use_denoising = True
    sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.caustics_reflective, sc.cycles.caustics_refractive = 6, 4, False, False
    w, h = (UP_CELL if up else SHOW if show else CELL)
    W, H, EYE = (UW, UH, UP_EYE) if up else (globals()["W"], globals()["H"], globals()["EYE"])
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w * SS, h * SS, 100
    sc.render.film_transparent = show
    sc.render.image_settings.file_format, sc.render.image_settings.color_mode = "PNG", "RGBA"
    sc.view_settings.view_transform, sc.view_settings.look = "AgX", "AgX - Punchy"
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
    co.rotation_euler = (math.pi / 2, 0, 0); cam.clip_start = 0.05
    if show:
        cam.type = "ORTHO"; cam.ortho_scale = W; co.location = (W / 2, -5.0, SHOW_H / 2)
    else:
        cam.sensor_width = 36.0; cam.lens = 36.0 * EYE[2] / W; cam.shift_x = (W / 2 - EYE[0]) / W; cam.shift_y = (H / 2 - EYE[1]) / W
        co.location = (EYE[0], -EYE[2], EYE[1])
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)


def one(kind, out, samples=48, parts=("room", "show")):
    import bpy
    from PIL import Image
    global rng
    room, show, _, warm = SHOPS[kind]
    for part, build in (("room", room), ("show", show)):
        if part not in parts:
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True); _mats.clear()
        rng = np.random.default_rng(list(SHOPS).index(kind) * 2 + (part == "show"))
        bpy.context.scene.world = w = bpy.data.worlds.new("w"); w.use_nodes = True
        w.node_tree.nodes["Background"].inputs["Color"].default_value = (*lin(warm), 1)
        w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.05 if part == "room" else 0.45
        if part == "show":                                    # (the window's own spots, over and in front of what it shows)
            for x in (0.7, 2.1, 3.5, 4.9):
                L = bpy.data.lights.new("l", "AREA"); L.size, L.energy, L.color = 0.5, 34, lin(warm)
                o = bpy.data.objects.new("l", L); o.location = (x, -0.5, 3.0); o.rotation_euler = (0.42, 0, 0); bpy.context.scene.collection.objects.link(o)
        build()
        p = os.path.join(out, f"{kind}_{part}.png")
        render(p, part == "show", samples)
        im = Image.open(p).convert("RGBA")
        if part == "show":
            from scipy.ndimage import distance_transform_edt as edt
            a = np.asarray(im)
            solid = a[..., 3] > 127
            near = edt(~solid, return_distances=False, return_indices=True)      # (each clear pixel takes its nearest solid one's colour)
            im = Image.fromarray(a[..., :3][tuple(near)])
            d = np.clip(0.5 + (np.where(solid, edt(solid) - 0.5, 0.5 - edt(~solid)) / SS) / (2 * REACH), 0, 1)
            Image.fromarray((d * 255).astype(np.uint8)).resize(MASK, Image.BOX).save(os.path.join(out, f"{kind}_mask.png"))
        im.convert("RGB").resize(SHOW if part == "show" else CELL, Image.LANCZOS).save(p)


def upstairs(kind, out, samples):
    import bpy
    from PIL import Image
    global rng
    bpy.ops.wm.read_factory_settings(use_empty=True); _mats.clear()
    rng = np.random.default_rng(90 + list(UPSTAIRS).index(kind))
    bpy.context.scene.world = w = bpy.data.worlds.new("w"); w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.5, 0.6, 0.8, 1); w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.03
    UPSTAIRS[kind][0]()
    p = os.path.join(out, f"up_{kind}.png"); render(p, False, samples, up=True)
    Image.open(p).convert("RGB").resize(UP_CELL, Image.LANCZOS).save(p)


def up_sheet(out):
    from PIL import Image
    im = Image.new("RGB", (UP_CELL[0] * len(UPSTAIRS), UP_CELL[1]))
    for i, k in enumerate(UPSTAIRS):
        im.paste(Image.open(os.path.join(out, f"up_{k}.png")), (i * UP_CELL[0], 0))
    q = os.path.join(os.path.dirname(DST), "upstairs")
    im.save(q + ".png", optimize=True)
    json.dump({"note": "Written by blender/build_shops.py (docs/HERO.md, 'The rooms upstairs')", "rooms": list(UPSTAIRS), "depth": [v[1] for v in UPSTAIRS.values()],
               "opening": [UW, UH], "eye": UP_EYE, "cell": UP_CELL}, open(q + ".json", "w"), indent=1)


def sheet(out):
    """The pictures on one sheet, the rooms over the displays, a column a shop, and what the levels need to know of them."""
    from PIL import Image
    im = Image.new("RGB", (CELL[0] * len(SHOPS), CELL[1] + SHOW[1] + MASK[1]))
    for i, k in enumerate(SHOPS):
        im.paste(Image.open(os.path.join(out, f"{k}_room.png")), (i * CELL[0], 0)); im.paste(Image.open(os.path.join(out, f"{k}_show.png")), (i * CELL[0], CELL[1]))
        im.paste(Image.open(os.path.join(out, f"{k}_mask.png")), (i * CELL[0], CELL[1] + SHOW[1]))
    im.save(DST + ".png", optimize=True)
    json.dump({"note": "Written by blender/build_shops.py (docs/HERO.md, 'The shops behind the glass')", "shops": list(SHOPS), "depth": [SHOPS[k][2] for k in SHOPS],
               "opening": [W, H], "eye": EYE, "cell": CELL, "show": SHOW, "show_m": [SHOW_H, SHOW_Z], "mask": MASK, "reach": REACH}, open(DST + ".json", "w"), indent=1)
    print(f"{DST}.png {os.path.getsize(DST + '.png') // 1024} kB")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--only"); ap.add_argument("--part", choices=("room", "show")); ap.add_argument("--out", default=os.path.join(ROOT, "data", "raw", "shops")); ap.add_argument("--samples", type=int, default=48)
    ap.add_argument("--sheet", action="store_true", help="only put the pictures already drawn on their sheet")
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    if a.only and a.only in UPSTAIRS:
        upstairs(a.only, a.out, a.samples)
    elif a.only:
        for k in a.only.split(","):
            one(k, a.out, a.samples, (a.part,) if a.part else ("room", "show"))
    else:
        if not a.sheet:                                       # (a process each: Blender's memory goes with it)
            for k in [*SHOPS, *UPSTAIRS]:
                subprocess.run([sys.executable, os.path.abspath(__file__), "--only", k, "--out", a.out, "--samples", str(a.samples)], check=True)
        sheet(a.out)
        up_sheet(a.out)
