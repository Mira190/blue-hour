#!/usr/bin/env python3
"""The preload lists (web/data/<map>/first.json, index.html's guard asks for them at once) name only files that are there.

A list is written by tools/first_load.js --write from a load as a player has it; a file renamed or taken out since would be
asked for ahead and answered 404 on every first visit. Run by tools/check.sh's static checks.
"""
import json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB = ROOT / 'web'
bad = []
for f in sorted((WEB / 'data').glob('*/first.json')):
    F = json.loads(f.read_text())
    for key, lst in (F.get('sets') or {}).items():
        if len(set(lst)) != len(lst):
            bad.append(f'{f.relative_to(ROOT)} {key}: a file listed twice')
        for p in lst:
            for who in ('W', 'M') if '{player}' in p else ('',):
                q = p.replace('{player}', who)
                if q.startswith('/') or '..' in q or not (WEB / q).is_file():
                    bad.append(f'{f.relative_to(ROOT)} {key}: {q} is not under web/')
for b in bad:
    print('FAIL', b)
if bad:
    print('write the list again: xvfb-run -a node tools/first_load.js phone 4g --write (and desktop cable, TIER=medium and low)')
    sys.exit(1)
print('ok   first.json: every file the preload asks for is there')
