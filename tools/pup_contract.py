#!/usr/bin/env python3
"""The puppy keeps what the game asks of him, and his budget (blender/build_pup.py; docs/PUP.md). His bones and meshes by name,
his clips, his size, the triangles a desktop draws and those a phone does with akita_pup.lod.json over the same vertices.
Reads the file's JSON alone. Each run also takes a bone, a clip and the phone's coat away in memory and must see each go.
    python3 tools/pup_contract.py"""
import copy
import json
import os
import struct
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "web", "assets", "animals", "akita_pup")
SIDES = ("upper_f", "lower_f", "thigh", "shank", "foot", "ear", "eye", "lid", "brow", "cheek")
BONES = {"AkitaRig", "hips", "spine", "neck", "head", "jaw", "tongue", "tongue_tip", "tail1", "tail2", "tail3"} | {f"{b}.{s}" for b in SIDES for s in "LR"}
MESHES = {"Akita", "Guard hairs", "Muzzle whiskers"}
CLIPS = {"idle", "walk", "trot", "run", "sit", "tilt", "shake", "bow", "yawn", "sit_yawn", "wag", "sniff", "bark", "pant", "carry", "blink"}
BYTES, DESK, PHONE = 1_800_000, 60_000, 25_000


def faults(j, lod, size):
    out = []
    nodes = {n.get("name") for n in j["nodes"]}
    out += [f"no bone {b}" for b in sorted(BONES - nodes)] + [f"no mesh {m}" for m in sorted(MESHES - {m["name"] for m in j["meshes"]})]
    out += [f"no clip {c}" for c in sorted(CLIPS - {a["name"] for a in j["animations"]})]
    acc, desk, phone = j["accessors"], 0, 0
    for m in j["meshes"]:
        for i, p in enumerate(m["primitives"]):
            n = acc[p["indices"]]["count"] // 3
            q = lod["parts"].get(f"{m['name']}:{i}")
            desk += n
            phone += n
            if q:
                if q["vertices"] != acc[p["attributes"]["POSITION"]]["count"]:
                    out.append(f"the phone's index of {m['name']} is another build's: {q['vertices']} vertices")
                else:
                    phone += q["triangles"] - n
    for what, n, top in (("bytes", size, BYTES), ("triangles on a desktop", desk, DESK), ("triangles on a phone", phone, PHONE)):
        if n > top:
            out.append(f"{n} {what}, at most {top}")
    return out, desk, phone


def main():
    b = open(A + ".glb", "rb").read()
    j, lod = json.loads(b[20:20 + struct.unpack_from("<I", b, 12)[0]]), json.load(open(A + ".lod.json"))
    out, desk, phone = faults(j, lod, len(b))
    got, want = j["asset"].get("extras", {}).get("measures", {}), json.load(open(os.path.join(ROOT, "contracts", "animals.json")))["pup"]["measures"]
    out += [f"{k}: {got.get(k)}, the photographs {lo} to {hi}" for k, (lo, hi, _) in want.items() if not lo <= got.get(k, -1) <= hi]   # (docs/ANIMALS.md, 2)
    lost = copy.deepcopy(j)
    lost["animations"] = [a for a in lost["animations"] if a["name"] != "run"]
    next(n for n in lost["nodes"] if n.get("name") == "jaw")["name"] = "Bone.007"
    seen = " ".join(faults(lost, {"parts": {}}, len(b))[0])
    for want in ("no bone jaw", "no clip run", "on a phone"):
        if want not in seen:
            out.append(f"this check no longer sees it: {want}")
    for f in out:
        print("FAIL", f)
    print(f"pup_contract: {'FAIL' if out else 'ok'}; {len(b)} bytes, {desk} triangles, {phone} on a phone, {len(j['meshes'])} meshes in {sum(len(m['primitives']) for m in j['meshes'])} parts, {len(j['animations'])} clips")
    return 1 if out else 0


if __name__ == "__main__":
    sys.exit(main())
