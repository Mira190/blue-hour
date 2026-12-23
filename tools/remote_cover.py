#!/usr/bin/env python3
"""Does the runners' stored result for a commit cover what this clone's tools/check.sh routed? (docs/CHECKS.md,
"Before landing, on the runners")

The workflow leaves a branch run's verdict under refs/checks/<commit>: its `result:`, the `targets:` it played, and,
when it played only what changed since the branch's last pass, `since: <that pass's commit>`. A session's
tools/check.sh routes the targets its change reaches from its own passes and took any stored success for all of them.
On 12 December 2026 a branch was pushed before its tools/check.sh ran: the push's run planned `static` alone (what
changed since its pass at 59a0deff was main's), and tools/check.sh, which wanted `hold`, took that success for hold too.
Hold had been played, at 59a0deff, but nothing in the result said so, and a run that skipped a target the session
wanted for any other reason would have read as green the same way.

So a target counts as covered only where the run played it, or where the pass the run built on (`since:`) played it,
and so back along the branch's passes; a target the runners split into parts (the story, the guide, the walk...) is
covered when each of its parts is. An old result with no `since:` line covers only what it played.

    python3 tools/remote_cover.py <commit> <target>...   the targets not covered, one line; exit 1 if any
    python3 tools/remote_cover.py unit                    the rule on made-up results (static cover)
"""
import re
import subprocess
import sys

# a target and the parts the runners play it in (tools/check.sh: run_story, run_guide, run_walk, run_ride, run_budget...)
PARTS = {
    'story': ['story1', 'story2', 'story3'], 'budget': ['budget1', 'budget2', 'budget3'],
    'budgetm': ['budgetm1', 'budgetm2', 'budgetm3'], 'guide': ['guide1', 'guide2', 'guide3', 'guide4', 'guide5'],
    'walk': ['walk1', 'walk2', 'walk3', 'walk4'], 'ride': ['ride1', 'ride2', 'ride3', 'ride4', 'ride5', 'ride6'],
}
DEPTH = 12   # the branch's passes followed back at most


def parse(text):
    out = {'result': None, 'targets': set(), 'since': None}
    for line in (text or '').split('\n'):
        if line.startswith('result: '):
            out['result'] = line[8:].strip()
        elif line.startswith('targets: '):
            out['targets'] = {t for t in re.split(r'[\s,]+', line[9:]) if t}
        elif line.startswith('since: '):
            out['since'] = line[7:].strip() or None
    return out


def covered(get, sha, depth=DEPTH):
    """the targets a passing result and the passes behind it played"""
    seen, out = set(), set()
    while sha and depth > 0 and sha not in seen:
        seen.add(sha)
        s = parse(get(sha))
        if s['result'] != 'success':
            break
        out |= s['targets']
        sha, depth = s['since'], depth - 1
    return out


def missing(want, cov):
    return [k for k in want if k != 'static' and k not in cov and not (k in PARTS and all(p in cov for p in PARTS[k]))]


def from_git(sha):
    ref = f'refs/checks/{sha}'
    if subprocess.run(['git', 'rev-parse', '-q', '--verify', ref], capture_output=True).returncode != 0:
        subprocess.run(['git', 'fetch', '-q', 'origin', f'+{ref}:{ref}'], capture_output=True)
    r = subprocess.run(['git', 'show', f'{ref}:summary.txt'], capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else None


def unit():
    R = {
        'a': 'result: success\ntargets: static hold\n',
        'b': 'result: success\ntargets: static\nsince: a\n',                 # main merged in: static only, hold at a
        'c': 'result: success\ntargets: static\n',                           # an old result: no since
        'd': 'result: success\ntargets: static story1 story2\nsince: e\n',
        'e': 'result: failure\ntargets: static story3\n',                    # a failed run is no pass behind it
        'f': 'result: success\ntargets: walk1,walk3 walk2 walk4 ride2\n',
        'g': 'result: success\ntargets: static\nsince: g\n',                 # a loop
    }
    get = R.get
    cases = [
        ('a run played it', 'a', ['hold'], []),
        ('the pass the run built on played it', 'b', ['hold'], []),
        ('no since, not played: the hole of 12 December', 'c', ['hold'], ['hold']),
        ('a part behind a failed run', 'd', ['story'], ['story']),
        ('every part played, joined or apart', 'f', ['walk'], []),
        ('a target asked of a run that played another', 'f', ['ride1', 'ride2'], ['ride1']),
        ('the static checks are played wherever', 'c', ['static'], []),
        ('a pass that names itself', 'g', ['hold'], ['hold']),
    ]
    bad = 0
    for name, sha, want, wanted in cases:
        got = missing(want, covered(get, sha))
        if got != wanted:
            bad += 1
            print(f'FAIL cover    {name}: missing {got}, wanted {wanted}')
    # (and a changed harness is played where it is run: the parts tools/check.sh routes it to, L178)
    here = subprocess.run([sys.executable, 'tools/check_cache.py', 'parts', 'tools/visitors_check.js'], capture_output=True, text=True).stdout.split()
    if here != ['walk2']:
        bad += 1
        print(f'FAIL cover    tools/visitors_check.js, run by walk2 alone, is routed to {" ".join(here) or "nothing"}')
    if bad:
        return 1
    print(f'ok   cover    a stored result counts for a target only where it or a pass behind it played it ({len(cases)} cases)')
    return 0


if __name__ == '__main__':
    if sys.argv[1:2] == ['unit']:
        sys.exit(unit())
    sha, want = sys.argv[1], sys.argv[2:]
    m = missing(want, covered(from_git, sha))
    if m:
        print(' '.join(m))
        sys.exit(1)
