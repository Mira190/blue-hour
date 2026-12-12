#!/usr/bin/env python3
"""Main's run first: whether a branch waits before it is pushed for its checks (tools/check.sh main_first).

GitHub gives no run a priority, so tools/check.sh holds a branch back while main's newest run still has jobs waiting
for a runner. On a busy night that wait never ended: main was rebuilt again and again as branches landed, each landing
cancelling the run before it, so there was always a newest main run with its jobs queued, and a branch waited out its
whole hour for nothing (runs 1718, 1732 and 1739 on 12 December, each waited on and then cancelled). Now the wait
follows one run, the one it first found: it ends when that run has its runners or completes, and it ends at once,
the branch going on its own run, when that run is cancelled or a newer main run has replaced it. It never waits
longer than CHECK_MAIN_FIRST_WAIT seconds (default 1200).

  python3 tools/main_first.py OWNER/REPO      wait as check.sh does (exit 0: go), saying why on stderr
  python3 tools/main_first.py --self-test     play the cases: done, cancelled, replaced, still queued, too long
"""
import json
import os
import sys
import time
import urllib.request


def decide(first, now, waited, limit):
    """What to do, from the run first waited on and main's newest run now: ('go', why) or ('wait', why).
    A run is {id, number, status, conclusion, queued} (queued: jobs still waiting for a runner)."""
    if now is None:
        return 'go', 'main has no run to wait on'
    if first is None:
        first = now
    if now['id'] != first['id']:
        return 'go', f"main's run {first['number']} was replaced by run {now['number']}: the branch goes on its own run"
    if now['status'] == 'completed':
        return 'go', (f"main's run {now['number']} was cancelled: the branch goes on its own run" if now.get('conclusion') == 'cancelled'
                      else f"main's run {now['number']} is done")
    if not now['queued'] and now['status'] == 'in_progress':
        return 'go', f"main's run {now['number']} has its runners"
    if waited > limit:
        return 'go', f"main's run {now['number']} still waits for runners after {limit // 60} min: the branch goes anyway"
    return 'wait', f"main's run first: run {now['number']} has {now['queued'] or 'all'} jobs waiting for a runner"


def newest(slug):
    url = f'https://api.github.com/repos/{slug}/actions/workflows/checks.yml/runs?branch=main&event=push&per_page=1'
    try:
        r = json.load(urllib.request.urlopen(url, timeout=15))['workflow_runs'][0]
        q = 0
        if r['status'] != 'completed':
            jobs = json.load(urllib.request.urlopen(r['jobs_url'] + '?per_page=100', timeout=15))['jobs']
            q = sum(1 for x in jobs if x['status'] in ('queued', 'waiting', 'pending'))
        return {'id': r['id'], 'number': r['run_number'], 'status': r['status'], 'conclusion': r.get('conclusion'), 'queued': q}
    except Exception:
        return None


def wait(slug, limit, poll=60, read=newest, clock=time.time, sleep=time.sleep, say=lambda s: print(f'checks: {s}', file=sys.stderr)):
    t0, first, told = clock(), None, False
    while True:
        now = read(slug)
        if first is None:
            first = now
        what, why = decide(first, now, clock() - t0, limit)
        if what == 'go':
            if told or 'replaced' in why or 'cancelled' in why or 'anyway' in why:
                say(why)
            return why
        if not told:
            say(f'{why}, so the branch is pushed when they have one, or when the run is cancelled or replaced (CHECK_MAIN_FIRST=0 to go now)')
            told = True
        sleep(poll)


def self_test():
    """Each case a list of main's newest run at each poll; the wait must end as said, at the poll said."""
    R = lambda i, st='queued', con=None, q=8: {'id': i, 'number': i, 'status': st, 'conclusion': con, 'queued': q}
    cases = [
        ('its runs done', [R(1), R(1), R(1, 'completed', 'success', 0)], 'done', 3),
        ('given its runners', [R(1), R(1, 'in_progress', None, 0)], 'has its runners', 2),
        ('cancelled', [R(1), R(1, 'completed', 'cancelled', 0)], 'cancelled', 2),
        ('replaced by a newer run', [R(1), R(2), R(2), R(2)], 'replaced', 2),
        ('replaced while in progress', [R(1, 'in_progress', None, 3), R(2)], 'replaced', 2),
        ('no run', [None], 'no run', 1),
        ('queued past the limit', [R(1)] * 40, 'anyway', 22),
    ]
    bad = 0
    for name, seq, want, polls in cases:
        it, n, t = iter(seq), [0], [0.0]
        class Forever(Exception):
            pass
        def read(_):
            n[0] += 1
            if n[0] > 200:  # (a wait that never ends is the fault itself: said as a failure, never a silent hang)
                raise Forever()
            return next(it, seq[-1])
        try:
            why = wait('x/y', 1200, poll=60, read=read, clock=lambda: t[0], sleep=lambda s: t.__setitem__(0, t[0] + s), say=lambda s: None)
        except Forever:
            why = 'waited forever'
        ok = want in why and n[0] == polls
        print(f"{'ok  ' if ok else 'FAIL'} main_first: {name}: went after {n[0]} polls ({why})")
        bad += not ok
    print(f"{'FAIL' if bad else 'ok  '} main_first: {len(cases) - bad} of {len(cases)} cases: a branch never waits on a run that was cancelled or replaced")
    return 1 if bad else 0


if __name__ == '__main__':
    if sys.argv[1:] == ['--self-test']:
        sys.exit(self_test())
    if len(sys.argv) != 2:
        print(__doc__, file=sys.stderr)
        sys.exit(2)
    wait(sys.argv[1], int(os.environ.get('CHECK_MAIN_FIRST_WAIT', '1200')))
