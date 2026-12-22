#!/usr/bin/env python3
"""A branch says what it is after, and has tried what it is least sure of, before much is built on it (docs/LEARNING.md 8).

A branch that adds more than ROOM lines to what a player gets (web/, blender/, pipeline/) carries docs/briefs/<topic>.md
with four lines, each `**Field:** words`:

    Player      what somebody sees, hears or does that they could not before
    Done when   what will be measured or looked at, with its number: size in the picture, seconds, milliseconds, bytes
    Least sure  the one belief that, if false, throws most of the work away
    Tried       the smallest trial of that belief, what it showed, and the file, commit or run that shows it

At the commit, so the work stops at ROOM lines and not at a finished thing. A fix of a fault needs none under ROOM.

    python3 tools/brief_check.py              this branch against origin/main
    python3 tools/brief_check.py --file F     one brief alone
    python3 tools/brief_check.py --lines N    a branch of N such lines with no brief (its counterexample)
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOM = 250
SINCE = '2026-12-22T06:00:00+00:00'   # (a branch begun before is let be)
FIELDS = ('Player', 'Done when', 'Least sure', 'Tried')
SHOWN = re.compile(r'\b[\w./-]+\.(?:js|py|md|jpg|png|mp4|json|html)\b|\b[0-9a-f]{8,40}\b|\bruns?/\d+')


def git(*a):
    return subprocess.run(['git', '-C', ROOT, *a], capture_output=True, text=True).stdout.strip()


def read(path):
    """What is wrong with one brief."""
    text = open(path, encoding='utf-8').read()
    got = {f: re.search(r'^\*\*' + f + r':\*\*[ \t]*(.*?)(?=\n\*\*|\n\n|\Z)', text, re.S | re.M) for f in FIELDS}
    bad = [f'no "{f}"' for f in FIELDS if not got[f] or len(got[f][1].split()) < 4]
    if not bad and not re.search(r'\d', got['Done when'][1]):
        bad.append('"Done when" has no number')
    if not bad and not SHOWN.search(got['Tried'][1]):
        bad.append('"Tried" names no file, commit or run that shows it')
    return bad


def judge(n, here):
    if n <= ROOM:
        print(f'ok   brief  {n} lines of what a player gets, under {ROOM}')
        return 0
    if not here:
        print(f'FAIL brief  {n} lines added to what a player gets and no docs/briefs/<topic>.md: what is it after, and what is it least sure of? (docs/LEARNING.md 8)')
        return 1
    bad = [f'{f}: ' + '; '.join(b) for f in here if (b := read(os.path.join(ROOT, f)))]
    print('FAIL brief  ' + ' | '.join(bad) if bad else f'ok   brief  {", ".join(here)}')
    return 1 if bad else 0


def main():
    if sys.argv[1:2] == ['--file']:
        bad = read(sys.argv[2])
        print(f'FAIL brief  {sys.argv[2]}: ' + '; '.join(bad) if bad else f'ok   brief  {sys.argv[2]}')
        return 1 if bad else 0
    if sys.argv[1:2] == ['--lines']:
        return judge(int(sys.argv[2]), [])
    base = git('merge-base', 'HEAD', 'origin/main')
    if not base or git('symbolic-ref', '-q', '--short', 'HEAD') in ('main', ''):
        print('ok   brief  main, or no branch: nothing to ask')
        return 0
    first = git('log', '--first-parent', '--reverse', '--format=%cI', f'{base}..HEAD').split('\n')[0]
    from datetime import datetime
    if first and datetime.fromisoformat(first) < datetime.fromisoformat(SINCE):
        print('ok   brief  a branch begun before briefs were asked for')
        return 0
    n = sum(int(r.split('\t')[0]) for r in git('diff', '--numstat', '--diff-filter=AM', base, '--', 'web/*.js', 'web/*.css', 'web/*.html', 'blender/*.py', 'pipeline/*.py', ':!web/vendor').split('\n') if r and r[0].isdigit())
    here = [f for f in (git('diff', '--name-only', '--diff-filter=AM', base, '--', 'docs/briefs') + '\n' + git('ls-files', '--others', '--exclude-standard', '--', 'docs/briefs')).split('\n') if f.endswith('.md')]
    return judge(n, here)


if __name__ == '__main__':
    sys.exit(main())
