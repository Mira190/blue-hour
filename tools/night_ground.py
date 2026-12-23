#!/usr/bin/env python3
"""The ground after dark against the ground at dusk, from stills (docs/LOOK.md, "The ground at night").

Each view of tools/views/night-ground.json is taken three times from the same place: at noon under an overcast sky
(the light even, so what a pixel shows there is mostly the colour of what it sees), at sunset+20 and at 21:00. On the
lower half of each frame (the ground), pixel by pixel:

  lit      L(21:00) / L(noon): the light the ground has at night, the paving's own colour cancelled
  dusk     L(21:00) / L(dusk): how much darker the night is than the dusk there

The ground is split by the frame itself: the pools, the quarter of its pixels the night lights most (lit), and the
ground between them, the half it lights least. A night that reads as one is (a photograph of the Scramble at 21:00
beside one at dusk, docs/LOOK.md):

  between, night over dusk   at most BETWEEN (0.55 on the crossing, which no lamp stands over): off the pools the night
                             is darker than the dusk, whose sky lights the ground everywhere
  pools, night over dusk     at most POOLS: a lamp is no brighter at 21:00 than at sunset+20 (85 % on by then), so a
                             pool keeps most of its light but never gains on the dusk
  the pools' contrast        lit(pools) / lit(between) at least CONTRAST: never one flat wash

A view on the ground round the Scramble is held to its light itself, not to one hour over the other: "dusk" and "night",
each the ground between the pools over noon, from a least to a most. The signs over the shops light that ground once the twilight has
left it, so its night is near its dusk (0.7 to 1.0 of it) and the ratio no longer tells a lit street from a wash. A wash does stand
out from noon: the card over the square puts the crossing at 0.40 of noon where the signs put it at 0.17, and without them it is 0.10.

The ratio's bounds, which the view from the air keeps, sit between the ground as it was (December 2026: between the pools 0.74 to 0.81 of the dusk on a desktop, 0.65
to 0.76 on a phone, the crossing 0.65 to 0.67) and as it is once each light is counted once (0.64 to 0.66, 0.68 to 0.70,
the crossing 0.35 and 0.47); docs/LOOK.md, "The ground at night".

People move between the three stills and the signs change, so each figure is a median, and pixels too dark at noon to
say what they are (a deep shadow, the sky) or blown at night are left out.

  python3 tools/night_ground.py <stills dir> [--views tools/views/night-ground.json] [--json out.json]
Exits 1 on a view past its bounds (a view may set its own: "bounds": {"between": .., "pools": .., "contrast": .., "dusk": [least, most], "night": [least, most],
"late": [least, most]}, the last on a view that is also taken at 01:00; "sky": the most red over blue, on a view of the sky taken at sunset+20 alone).
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image

BETWEEN, POOLS, CONTRAST = 0.72, 0.85, 1.1


def lum(path):
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.float64) / 255.0
    a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    y = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
    return y[y.shape[0] // 2:]


def redness(path):
    """The red of the upper half of a still over its blue, the median: how far a sky is from the blue hour's."""
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.float64)
    a = a[: a.shape[0] // 2]
    return float(np.median(a[..., 0] / np.maximum(a[..., 2], 1.0)))


def measure(noon, dusk, night):
    ok = (noon > 0.01) & (night < 0.97) & (dusk > 1e-4)
    if ok.sum() < 1000:
        return None
    lit = night[ok] / noon[ok]
    nd = night[ok] / dusk[ok]
    hi, lo = np.percentile(lit, 75), np.percentile(lit, 50)
    pools, between = lit >= hi, lit <= lo
    return {
        "between": float(np.median(nd[between])),
        "night": float(np.median(lit[between])),
        "dusk": float(np.median((dusk[ok] / noon[ok])[between])),
        "pools": float(np.median(nd[pools])),
        "contrast": float(np.median(lit[pools]) / max(1e-6, np.median(lit[between]))),
        "night_mean": float(night.mean()), "dusk_mean": float(dusk.mean()),
        "pixels": int(ok.sum()),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("stills")
    ap.add_argument("--views", default=os.path.join(os.path.dirname(__file__), "views", "night-ground.json"))
    ap.add_argument("--json")
    a = ap.parse_args()
    views = json.load(open(a.views))
    poses = []
    for v in views:
        base = v["name"].rsplit("_", 1)[0]
        if base not in [p for p, _ in poses]:
            poses.append((base, v.get("bounds", {})))
    bad, out = 0, {}
    for base, b in poses:
        if "sky" in b:   # (a view of the sky over where the sun went down, at sunset+20 alone)
            f = os.path.join(a.stills, f"{base}_dusk.png")
            if not os.path.exists(f):
                print(f"FAIL night_ground {base}: a still is missing ({base}_dusk.png)")
                bad += 1
                continue
            q = redness(f)
            print(f"{'ok  ' if q <= b['sky'] else 'FAIL'} night_ground {base}: the sky at sunset+20 has {q:.3f} of its blue in red (at most {b['sky']})" + ("" if q <= b["sky"] else ": the west's warm band is still in the blue hour (world.js uArchK)"))
            bad += q > b["sky"]
            continue
        files = [os.path.join(a.stills, f"{base}_{t}.png") for t in ("noon", "dusk", "night")]
        if not all(os.path.exists(f) for f in files):
            print(f"FAIL night_ground {base}: a still is missing ({', '.join(os.path.basename(f) for f in files if not os.path.exists(f))})")
            bad += 1
            continue
        m = measure(*(lum(f) for f in files))
        late = os.path.join(a.stills, f"{base}_late.png")
        if m and "late" in b:
            if not os.path.exists(late):
                print(f"FAIL night_ground {base}: a still is missing ({base}_late.png)")
                bad += 1
                continue
            m["late"] = measure(*(lum(f) for f in (files[0], files[1], late)))["night"]
        if m is None:
            print(f"FAIL night_ground {base}: too little ground lit at noon to measure")
            bad += 1
            continue
        out[base] = m
        lim = {"between": b.get("between", BETWEEN), "pools": b.get("pools", POOLS), "contrast": b.get("contrast", CONTRAST)}
        why = []
        for t in ("dusk", "night", "late"):   # (late: 01:00, the shops shut and the lamps as they were)
            if t in b and not b[t][0] <= m[t] <= b[t][1]:
                why.append(f"between the pools the {t}'s light is {m[t]:.3f} of noon's (it stands from {b[t][0]} to {b[t][1]})")
        if "night" not in b and m["between"] > lim["between"]:
            why.append(f"between the pools the night is {m['between']:.2f} of the dusk (at most {lim['between']})")
        if "night" not in b and m["pools"] > lim["pools"]:
            why.append(f"in the pools the night is {m['pools']:.2f} of the dusk (at most {lim['pools']})")
        if m["contrast"] < lim["contrast"]:
            why.append(f"the pools are {m['contrast']:.2f} times the ground between them (at least {lim['contrast']}): an even wash")
        line = f"{base}: between {m['between']:.2f}, pools {m['pools']:.2f}, contrast {m['contrast']:.2f}, of noon: dusk {m['dusk']:.3f}, night {m['night']:.3f}" + (f", 01:00 {m['late']:.3f}" if "late" in m else "")
        if why:
            print(f"FAIL night_ground {line}: " + "; ".join(why))
            bad += 1
        else:
            print(f"ok   night_ground {line}")
    if a.json:
        json.dump(out, open(a.json, "w"), indent=1)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
