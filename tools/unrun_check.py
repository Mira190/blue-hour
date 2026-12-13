#!/usr/bin/env python3
"""A check that nothing runs holds nothing.

Three harnesses were found in two days that judged the page and that no target of tools/check.sh played: ui_fit.js,
face_check.js and talk_check.js (December 2026). They had been written, passed once by hand, and left: whatever they
were written to hold had been free to break since. So every harness in tools/ (a script named *_check, *_play, *_probe,
*_fit or *_unit) is reached by a target, or is listed in tools/unrun.json with what it is and why no target plays it:

  probe     prints what it finds at a place or a moment, run by hand while a fault is traced; holds no rule
  manual    a sweep, a film, a soak or a survey for a person to look at, or a step another target already plays
  wiring    holds a rule, and a branch in flight puts it into a target (named in its why)
  unwired   holds a rule and no target plays it: debt, counted on every run until it is wired or cut
  nightly   holds a rule, passes, and is too long for a page change's run: on the nightly list in docs/CHECKS.md, its
            command in `run`, played each night by .github/workflows/nightly.yml

Reached: in a target's harness list in tools/check_cache.py (with what it requires, check_cache closure), or named
outside a comment in tools/check.sh or a workflow. A listed entry that a target reaches now fails too, so that the list
says what is true: take it out once it is wired.

    python3 tools/unrun_check.py     exit 1 on a harness neither reached nor listed, or a listed one that is reached
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
NAME = re.compile(r'_(check|play|probe|fit|unit)\.(js|mjs|py)$')
KINDS = {'probe', 'manual', 'wiring', 'unwired', 'nightly'}
LIST = os.path.join(ROOT, 'tools', 'unrun.json')


def uncommented(path):
    out = []
    for line in open(path, encoding='utf-8'):
        s = line.lstrip()
        if s.startswith('#'):
            continue
        out.append(re.sub(r'\s#\s.*$', '', line))  # (a comment after the command: `cmd   # (why)`)
    return ''.join(out)


def reached():
    import check_cache as C
    got = set()
    for v in C.HARNESS.values():
        got |= {os.path.normpath(f) for f in C.closure(v)}
    text = uncommented(os.path.join(ROOT, 'tools', 'check.sh'))
    for wf in glob.glob(os.path.join(ROOT, '.github', 'workflows', '*.yml')):
        text += uncommented(wf)
    for f in harnesses():
        if re.search(r'(?<![\w/])' + re.escape(f) + r'\b', text):
            got.add(f)
    return got


def harnesses():
    os.chdir(ROOT)
    return sorted(f for f in glob.glob('tools/*.js') + glob.glob('tools/*.mjs') + glob.glob('tools/*.py') if NAME.search(f))


def main():
    os.chdir(ROOT)
    listed = json.load(open(LIST, encoding='utf-8'))
    hs, got = harnesses(), reached()
    bad = []
    for f in hs:
        b = os.path.basename(f)
        if f not in got and b not in listed:
            bad.append(f'{f}: no target plays it and tools/unrun.json does not say why (wire it into a target of tools/check.sh, or list it with its kind and why)')
    for b, e in listed.items():
        f = f'tools/{b}'
        if not os.path.exists(f):
            bad.append(f'tools/unrun.json lists {b}, which is not in tools/ (take it out)')
        elif f in got:
            bad.append(f'tools/unrun.json lists {b} as {e.get("kind")}, and a target plays it now (take it out)')
        if e.get('kind') not in KINDS:
            bad.append(f'tools/unrun.json: {b} is of kind {e.get("kind")!r}, not one of {sorted(KINDS)}')
        if e.get('kind') == 'nightly' and not (e.get('run') or '').strip():
            bad.append(f'tools/unrun.json: {b} is nightly and says no run (the command .github/workflows/nightly.yml plays it with, OUT and PORT set)')
        if not (e.get('why') or '').strip():
            bad.append(f'tools/unrun.json: {b} says no why')
    for m in bad:
        print('FAIL unrun', m)
    if bad:
        return 1
    n = {k: sum(1 for e in listed.values() if e.get('kind') == k) for k in sorted(KINDS)}
    print(f'ok   unrun    {len(hs) - len(listed)} harnesses played by a target; {len(listed)} not, each said why '
          f'({", ".join(f"{v} {k}" for k, v in n.items())})')
    if n['unwired']:
        print(f'     unwired, holding a rule no target plays: {", ".join(b for b, e in listed.items() if e.get("kind") == "unwired")}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
