#!/usr/bin/env python3
"""A batch of exact replacements that lands whole, or changes nothing and says which anchor failed (docs/LESSONS.md L02).

Batches run from scripts of their own stopped at a wrong anchor before they wrote anything, the commands after them ran on
the old files, and a still of code that had never changed was taken for a pass. Here every pair is tried first, in
order, each on the text as the pairs before it left it; one that is not found exactly once, or that changes nothing, is
named with the nearest line of the file; and no file is written unless every pair of every file lands. Exit 1 then, so
that what depends on the edit is chained with &&.

    python3 tools/edit_batch.py edits.json && <what needs the edit>       ("-" reads the batch from stdin)
    [{"file": "web/game/game.js", "old": "...", "new": "..."}, ...]
    python3 tools/edit_batch.py --unit                                    (static edit_batch)
"""
import difflib
import json
import os
import sys
import tempfile


def apply(edits, root='.'):
    """[(what failed)]; the files are written only when it is empty"""
    text, bad = {}, []
    for i, e in enumerate(edits, 1):
        f, old, new = os.path.join(root, e['file']), e['old'], e['new']
        if f not in text:
            try:
                text[f] = open(f, encoding='utf-8', newline='').read()
            except OSError as x:
                bad.append(f'edit {i}: {e["file"]}: {x.strerror}')
                continue
        n = text[f].count(old) if old else 0
        if old == new:
            bad.append(f'edit {i}: {e["file"]}: changes nothing')
        elif n != 1:
            first = next((l for l in old.split('\n') if l.strip()), '')
            near = difflib.get_close_matches(first, text[f].split('\n'), 1, 0.6) if n == 0 else []
            bad.append(f'edit {i}: {e["file"]}: its anchor is found {n} times, not once: {first.strip()[:90]!r}' + (f'; the nearest line is {near[0]!r}'[:260] if near else ''))
        else:
            text[f] = text[f].replace(old, new)
    if not bad:
        for f, t in text.items():
            open(f, 'w', encoding='utf-8', newline='').write(t)
    return bad


def unit():
    bad = []
    with tempfile.TemporaryDirectory() as d:
        def put():
            for f in 'ab':
                open(os.path.join(d, f), 'w').write('one\n  two\nthree\n')
        def got(f):
            return open(os.path.join(d, f)).read()
        good = {'file': 'a', 'old': 'one', 'new': 'four'}
        for what, second in (('a wrong anchor', {'file': 'b', 'old': '    two', 'new': 'x'}), ('an anchor found twice', {'file': 'b', 'old': 'e\n', 'new': 'x'}),
                             ('a pair that changes nothing', {'file': 'b', 'old': 'two', 'new': 'two'}), ('an anchor the edit before it took away', {'file': 'a', 'old': 'one', 'new': 'x'})):
            put()
            if not apply([good, second], d):
                bad.append(f'{what} is not said')
            if got('a') != 'one\n  two\nthree\n' or got('b') != 'one\n  two\nthree\n':
                bad.append(f'{what}: part of the batch landed')
        put()
        if apply([good, {'file': 'a', 'old': 'four\n', 'new': 'five\n'}], d) or got('a') != 'five\n  two\nthree\n':
            bad.append('a good batch does not land')
    for b in bad:
        print(f'FAIL edits    {b}')
    if not bad:
        print('ok   edits    a batch of edits lands whole or not at all, and names the anchor that failed')
    return 1 if bad else 0


if __name__ == '__main__':
    if sys.argv[1:] == ['--unit']:
        sys.exit(unit())
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    E = json.load(sys.stdin if sys.argv[1] == '-' else open(sys.argv[1], encoding='utf-8'))
    failed = apply(E)
    for b in failed:
        print(f'FAIL {b}')
    print(f'nothing written: {len(failed)} of {len(E)} edits do not land' if failed else f'{len(E)} edits landed in {len({e["file"] for e in E})} files')
    sys.exit(1 if failed else 0)
