"""A shader that finds an object's own place through instanceMatrix finds it through batchingMatrix too.

three.js draws a mesh three ways: alone (modelMatrix), instanced (modelMatrix * instanceMatrix) and in a batch
(modelMatrix * batchingMatrix, a BatchedMesh: web/batch.js, the trains' pools). A shader patched to work in an object's
own frame that handles the first two and not the third takes a batched object's frame as the batch's: the trains'
saloons, seen from their platform, looked into the wrong frame and were black at night (December 2026); the weather's
wet and snow, the surface's detail and the beams' softness had the same gap. This fails any `#ifdef USE_INSTANCING`
block in the page's code that uses instanceMatrix and has no USE_BATCHING case in the same block.

    python3 tools/batch_frame_check.py
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLOCK = re.compile(r"#ifdef USE_INSTANCING(.*?)#endif", re.S)


def main():
    bad, n = [], 0
    for base, dirs, files in os.walk(os.path.join(ROOT, "web")):
        dirs[:] = [d for d in dirs if d not in ("vendor", "data", "assets")]
        for f in files:
            if not f.endswith(".js"):
                continue
            p = os.path.join(base, f)
            src = open(p, encoding="utf8", errors="replace").read().replace("\\n", "\n")
            for m in BLOCK.finditer(src):
                if "instanceMatrix" not in m.group(1):
                    continue
                n += 1
                after = src[m.end():m.end() + 160]   # (or a block of its own straight after: weather.js's height pass)
                if "USE_BATCHING" not in m.group(1) and "#ifdef USE_BATCHING" not in after:
                    line = src[:m.start()].count("\n") + 1
                    bad.append(f"{os.path.relpath(p, ROOT)}:{line}")
    if bad:
        print(f"FAIL batch   {len(bad)} shader blocks take an object's frame from instanceMatrix with no USE_BATCHING case: {', '.join(bad)}")
        sys.exit(1)
    print(f"ok   batch    {n} shader blocks that take an object's frame from instanceMatrix take it from batchingMatrix in a batch too")


if __name__ == "__main__":
    main()
