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


def which(a, b):
    """The buildings by id that one pass changed, added or took away."""
    try:
        A = {str(x.get('id')): x for x in json.loads(a).get('buildings', [])}
        B = {str(x.get('id')): x for x in json.loads(b).get('buildings', [])}
    except Exception:  # (not a list of buildings: said as a file)
        return ''
    ch = [k for k in A if k in B and A[k] != B[k]]
    add, gone = [k for k in B if k not in A], [k for k in A if k not in B]
    out = []
    if ch: out.append(f"{len(ch)} changed ({', '.join(ch[:5])}{'...' if len(ch) > 5 else ''})")
    if add: out.append(f"{len(add)} added ({', '.join(add[:5])}{'...' if len(add) > 5 else ''})")
    if gone: out.append(f"{len(gone)} taken away ({', '.join(gone[:5])}{'...' if len(gone) > 5 else ''})")
    return '; '.join(out)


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
    for m in bad:
        print('FAIL ' + m)
    if bad:
        print(f"FAIL the buildings are not what their passes make of them: run the passes (tools/regrade.sh, AGENTS.md 'Shared assets') and pack")
        return 1
    print(f"ok   {CITY}: the buildings are a fixed point of their five passes ({', '.join(os.path.basename(p[0]) for p in PASSES)})")
    return 0


if __name__ == '__main__':
    sys.exit(main())
