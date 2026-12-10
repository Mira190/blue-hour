#!/usr/bin/env python3
"""The map's buildings are a fixed point of their own passes (AGENTS.md "Shared assets"; docs/BUILDINGS.md).

After a step that writes buildings.json, five passes keep what the raw data lacks, in this order: proportion.py,
stations.py, lobby.py, the map's scrsq_base.py and roofkit.py. Each changes nothing when run again, so the
buildings a commit carries are what the passes make of them. On 9 December 2026 main's were not: stations.py
carved five solids out of the trains' new courses and added four, and scrsq_base.py restored two of Scramble
Square's base solids, because a branch had changed what they read (the rail stock's courses) and not run them
again. The drawn world then differed from what the walk's grid and vis.bin were built from.

This runs the five passes on a copy of the map's data, in a folder of its own (the working tree is not touched),
and fails on a file any of them changed, naming the pass and the buildings by id.
  python3 tools/passes_fixed.py [city]
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CITY = sys.argv[1] if len(sys.argv) > 1 else 'shibuya'
PASSES = [['pipeline/proportion.py', '--city', CITY], ['pipeline/stations.py', '--city', CITY],
          ['pipeline/lobby.py', '--city', CITY], [f'cities/{CITY}/scrsq_base.py'], ['pipeline/roofkit.py', '--city', CITY]]
WATCH = [f'web/data/{CITY}/buildings.json', f'web/data/{CITY}/game.json', f'cities/{CITY}/city.json']


def copy(tmp):
    for d in ('pipeline', 'tools', 'blender'):
        shutil.copytree(os.path.join(ROOT, d), os.path.join(tmp, d), ignore=shutil.ignore_patterns('*.glb', '*.blend', '__pycache__', 'node_modules'))
    shutil.copytree(os.path.join(ROOT, 'cities', CITY), os.path.join(tmp, 'cities', CITY))
    src, dst = os.path.join(ROOT, 'web', 'data', CITY), os.path.join(tmp, 'web', 'data', CITY)
    os.makedirs(dst)
    for f in os.listdir(src):
        if f.endswith('.json'):
            shutil.copy2(os.path.join(src, f), dst)


def read(tmp):
    return {p: open(os.path.join(tmp, p), 'rb').read() for p in WATCH if os.path.exists(os.path.join(tmp, p))}


def first_diff(a, b, path=''):
    """Where two rows first differ, and the values there: 'field 4[17] 4932 -> 4933'."""
    if isinstance(a, list) and isinstance(b, list):
        for i in range(min(len(a), len(b))):
            if a[i] != b[i]:
                return first_diff(a[i], b[i], f"{path}[{i}]" if path else f"field {i}")
        return f"{path or 'the row'}: {len(a)} values -> {len(b)}"
    return f"{path or 'value'} {a!r} -> {b!r}"[:160]


def which(a, b):
    """What one pass changed in buildings.json, table by table (its columnar form: b the buildings, s their solids,
    r the roofs, f and p the rest), as rows changed, added or taken away, and the buildings named (osm_id, or the
    building a solid belongs to)."""
    try:
        A, B = json.loads(a), json.loads(b)
    except Exception:  # (not JSON: said as a file)
        return ''
    out = []
    for k in sorted(set(A) | set(B)):
        x, y = A.get(k), B.get(k)
        if x == y:
            continue
        if not (isinstance(x, list) and isinstance(y, list)):
            out.append(f"{k} {x!r} -> {y!r}"[:120])
            continue
        n = min(len(x), len(y))
        ch = [i for i in range(n) if x[i] != y[i]]
        who = []
        for i in ch[:5]:
            r = y[i]
            if k == 'b' and isinstance(r, list) and len(r) > 6: who.append(str(r[6] or r[0] or i))  # (osm_id, or the name)
            elif k == 's' and isinstance(r, list) and r: who.append(f"of building {r[0]}")
            else: who.append(f"row {i}")
        t = f"{k}: {len(ch)} rows changed" + (f" ({', '.join(who)}{'...' if len(ch) > 5 else ''})" if ch else '')
        if ch: t += f"; row {ch[0]}: {first_diff(x[ch[0]], y[ch[0]])}"   # (the value that differed: a pass that is not a fixed point says where)
        if len(y) != len(x): t += f", {len(y) - len(x):+d} rows"
        out.append(t)
    return '; '.join(out)


def nudged():
    """Scramble Square's base pass again with every length it takes nudged a few units in the last place, as another
    CPU's arithmetic gives them (numpy's BLAS kernels are the CPU's): it must keep every row. On the runners it once
    rewrote ten of building 39216's solids from the same input, main's run 48395375554."""
    import copy, importlib.util, math
    f = os.path.join(ROOT, 'cities', CITY, 'scrsq_base.py')
    if not os.path.exists(f):
        return []
    spec = importlib.util.spec_from_file_location('scrsq_base_nudged', f)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    B = json.load(open(os.path.join(ROOT, 'web', 'data', CITY, 'buildings.json')))
    G = json.load(open(os.path.join(ROOT, 'web', 'data', CITY, 'game.json')))
    import numpy as np
    out, h, nm = [], math.hypot, np.linalg.norm
    try:
        for eps in (3e-16, -3e-16, 2e-12, -2e-12):
            m.math.hypot = lambda *a, e=eps: h(*a) * (1 + e)
            np.linalg.norm = lambda *a, e=eps, **k: nm(*a, **k) * (1 + e)
            C = copy.deepcopy(B); m.run(C, G)
            ch = [i for i, (x, y) in enumerate(zip(B['s'], C['s'])) if x != y]
            if ch or len(C['s']) != len(B['s']):
                out.append(f"scrsq_base.py, its lengths nudged by {eps:g}: {len(ch)} rows rewritten (row {ch[0]}: {first_diff(B['s'][ch[0]], C['s'][ch[0]])})" if ch else f"scrsq_base.py nudged by {eps:g}: {len(C['s']) - len(B['s']):+d} rows")
    finally:
        m.math.hypot = h; np.linalg.norm = nm
    return out


def main():
    bad = []
    with tempfile.TemporaryDirectory(prefix='passes-') as tmp:
        copy(tmp)
        for p in PASSES:
            if not os.path.exists(os.path.join(tmp, p[0])):
                continue
            was = read(tmp)
            r = subprocess.run([sys.executable] + p, cwd=tmp, capture_output=True, text=True)
            if r.returncode:
                print(f"FAIL {p[0]} did not run: {(r.stderr or r.stdout).strip().splitlines()[-1:]}")
                return 1
            now = read(tmp)
            for f in WATCH:
                if was.get(f) != now.get(f):
                    bad.append(f"{p[0]} changed {f}" + (f": {which(was[f], now[f])}" if f.endswith('buildings.json') and f in was and f in now else ''))
    bad += nudged()
    for m in bad:
        print('FAIL ' + m)
    if bad:
        print(f"FAIL the buildings are not what their passes make of them: run the passes (tools/regrade.sh, AGENTS.md 'Shared assets') and pack")
        return 1
    print(f"ok   {CITY}: the buildings are a fixed point of their five passes ({', '.join(os.path.basename(p[0]) for p in PASSES)})")
    return 0


if __name__ == '__main__':
    sys.exit(main())
