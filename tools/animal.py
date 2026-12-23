#!/usr/bin/env python3
"""An animal's model from its script to the sheets a person judges, in the order of docs/ANIMALS.md, one command a stage.
    python3 tools/animal.py pup face      build, measure against the photographs, and a sheet of the face: open, shut, both sides
    python3 tools/animal.py pup moves     his bones, clips and budget, and a sheet of every gait, on a desktop's index and a phone's
    python3 tools/animal.py pup film      in the street, moving (ten minutes: as a job)
    ... --dry                             nothing built: what is on the disk is measured and drawn
An animal is an entry of contracts/animals.json: its script, its model, and each measure with the range photographs gave and which.
`moves` is refused while a measure is out: clips made on a face that is still wrong are made twice. What a sheet looks like is
for the eye, beside the photographs; this says where it lies. The page's server must be up on PORT (8800)."""
import json
import os
import struct
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get("ANIMAL_OUT", "/tmp/oe-animal")


def measured(model):
    b = open(os.path.join(ROOT, "web", "assets", "animals", model + ".glb"), "rb").read()
    return json.loads(b[20:20 + struct.unpack_from("<I", b, 12)[0]])["asset"].get("extras", {}).get("measures", {})


def judge(want, got):
    out = 0
    for name, (lo, hi, whence) in want.items():
        v = got.get(name)
        ok = v is not None and lo <= v <= hi
        out += not ok
        print(f"{'ok  ' if ok else 'FAIL'} {name}: {v}, the photographs {lo} to {hi} ({whence})")
    return out


def shut(a):
    """Nothing of the inside of the mouth may show while it is shut: looked for from nine sides, at a desktop's index and a phone's."""
    bad = 0
    for lean in ("", "1"):
        e = dict(os.environ, CLIP="idle", AT="0,0.4", VIEWS="front,three,side,low,face,face34,faceside,mouth,under", COLS="6", SIZE="420", MODEL=a["model"], MARK=a["inside"])
        if lean:
            e["LEAN"] = lean
        out = subprocess.run(["node", os.path.join(ROOT, "tools", "pup_shot.js"), os.path.join(OUT, "shut" + lean + ".png")], env=e, check=True, capture_output=True, text=True).stdout
        seen = json.loads(out.splitlines()[0])["seen"]
        shows = {k: n for k, n in seen.items() if n}
        bad += bool(shows)
        print(f"{'FAIL' if shows else 'ok  '} the shut mouth, {'a phone' if lean else 'a desktop'}: " + (f"its inside shows, pixels by view {shows}" if shows else f"nothing of its inside in {len(seen)} pictures"))
    return bad


def sheet(a, name, rows, **env):
    """One picture, a row a clip."""
    def one(k):
        clip, at, views = rows[k]
        f = os.path.join(OUT, f"{name}-{k}.png")
        e = dict(os.environ, CLIP=clip, AT=at, VIEWS=views, COLS="4", SIZE="420", MODEL=a["model"], **env)
        subprocess.run(["node", os.path.join(ROOT, "tools", "pup_shot.js"), f], env=e, check=True, stdout=subprocess.DEVNULL)
        return f
    with ThreadPoolExecutor(2) as pool:
        files = list(pool.map(one, range(len(rows))))
    from PIL import Image
    ims = [Image.open(f).convert("RGB") for f in files]
    page = Image.new("RGB", (max(i.width for i in ims), sum(i.height for i in ims)))
    y = 0
    for i in ims:
        page.paste(i, (0, y))
        y += i.height
    to = os.path.join(OUT, name + ".jpg")
    page.save(to, quality=90)
    print("look at", to)


def main():
    args = [q for q in sys.argv[1:] if not q.startswith("--")]
    animals = json.load(open(os.path.join(ROOT, "contracts", "animals.json")))
    if len(args) != 2 or args[0] not in animals or args[1] not in ("face", "moves", "film"):
        sys.exit(__doc__)
    a, stage = animals[args[0]], args[1]
    os.makedirs(OUT, exist_ok=True)
    if stage == "face" and "--dry" not in sys.argv:
        subprocess.run([sys.executable, os.path.join(ROOT, a["build"])], check=True, cwd=ROOT)
    bad = judge(a["measures"], measured(a["model"]))
    if stage == "face":
        sheet(a, f"{args[0]}-face", [(c.split(":")[0], c.split(":")[1], "face,close,faceside,front") for c in a["face"]])
        sheet(a, f"{args[0]}-graze", [(c.split(":")[0], c.split(":")[1], "face,close,face34,three") for c in a["face"][:2]], LIGHT="graze")
        bad += shut(a)
        return 1 if bad else 0
    if bad or shut(a):
        sys.exit("the face first: nothing moved or filmed while a measure is out (docs/ANIMALS.md, 2)")
    if stage == "film":
        return subprocess.run(["node", os.path.join(ROOT, a["film"]), OUT], cwd=ROOT).returncode
    code = subprocess.run([sys.executable, os.path.join(ROOT, a["check"])]).returncode
    rows = [(c, "0.1,0.6", "side,three") for c in a["moves"]]
    sheet(a, f"{args[0]}-moves", rows)
    sheet(a, f"{args[0]}-phone", [("idle", "0", "front,three,side,close")], LEAN="1")
    return code


if __name__ == "__main__":
    sys.exit(main())
