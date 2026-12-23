#!/usr/bin/env python3
"""The weekly digest: what the learning loop found this week, as a short ranked list of work (docs/DIGEST.md).

It closes the loop without anyone asking (docs/LEARNING.md): .github/workflows/digest.yml runs it once a week on a
runner, after tools/mine_failures.py has brought docs/FAILURES.md up to date, and pushes the result to the branch
check-digest (nothing else is written anywhere). It reads only what the other tools keep:

  - main's latest run of checks.yml: a shard red on main now is the first item (AGENTS.md: main green comes first);
  - the latest run of .github/workflows/mutants.yml: a check that passed its counterexample tests nothing;
  - docs/failures.json (tools/mine_failures.py): a cause seen on main that no later run of main has passed, by count;
    the flakiest shards (a noisy reward);
  - the metrics ledger (check-metrics, tools/metrics.py): a regression of what holds still, held over two commits;
  - docs/players.json (tools/players.py, refreshed where PostHog can be read: a session; a runner has no key): the
    largest drop in the story's funnel, and what fails players most.

    python3 tools/digest.py [--ledger metrics.jsonl] [--no-net]     writes docs/DIGEST.md and docs/digest.json

Each item has a rank (by kind, then size), what it is, the evidence with its numbers, and where to look.
"""
import datetime as dt
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.environ.get('MINE_REPO', 'Mira190/blue-hour')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def gh(path):
    r = subprocess.run(['gh', 'api', path], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    return json.loads(r.stdout) if r.returncode == 0 and r.stdout else None


def load(p):
    try:
        return json.load(open(os.path.join(ROOT, p)))
    except (OSError, ValueError):
        return None


def latest_run(workflow, branch=None):
    q = f'repos/{REPO}/actions/workflows/{workflow}/runs?per_page=10&status=completed' + (f'&branch={branch}' if branch else '')
    rs = (gh(q) or {}).get('workflow_runs') or []
    rs = [r for r in rs if (not branch or r['event'] in ('push', 'schedule', 'workflow_dispatch')) and r['conclusion'] in ('success', 'failure')]   # (a cancelled run has no verdict)
    return rs[0] if rs else None


def jobs(run):
    return ((gh(f"repos/{REPO}/actions/runs/{run['id']}/jobs?per_page=100") or {}).get('jobs')) or []


def main(a):
    net = '--no-net' not in a
    ledger = a[a.index('--ledger') + 1] if '--ledger' in a else None
    items = []

    def add(rank, kind, what, evidence, where):
        items.append({'rank': rank, 'kind': kind, 'what': what, 'evidence': evidence, 'where': where})

    if net:
        # 1. main red now
        r = latest_run('checks.yml', 'main')
        if r:
            red = [j['name'] for j in jobs(r) if j['conclusion'] == 'failure' and j['name'] not in ('plan', 'passes', 'metrics', 'result')]
            if red:
                add(1, 'main red', f"main is red at {r['head_sha'][:8]}: {', '.join(red)}", f"run {r['id']}, {r['created_at'][:16]}",
                    f"https://github.com/{REPO}/actions/runs/{r['id']}")
        # 2. checks that pass their counterexample
        # (main's own runs only, weekly or by hand: a branch's run holds that branch's counterexamples, an older set, and
        # its dead ones are the branch's business; the first digest took another session's branch for main's)
        m = latest_run('mutants.yml', 'main')
        if not m:
            add(2, 'no proof yet', 'no run of the counterexamples on main yet: the weekly one (Sunday 03:17 UTC) or one by hand',
                'none completed on main', '.github/workflows/mutants.yml')
        if m:
            dead = [j['name'] for j in jobs(m) if j['conclusion'] == 'failure' and j['name'] != 'plan']
            for d in dead:
                add(2, 'dead check', f'{d}: the check passed its counterexample (it tests nothing), or the counterexample is wrong',
                    f"mutants run {m['id']} on {m['head_branch']}, {m['created_at'][:10]}", 'tools/mutants/, python3 tools/check_mutants.py run ' + d)
    # 3. causes on main not yet passed again
    f = load('docs/failures.json') or {}
    if f.get('unread'):   # (a ledger made of the logs GitHub let it read says so before it says anything else)
        add(1, 'ledger blind', f"{f['unread']} of {f['failed_shards']} failed shards' logs were not read", f"GitHub answered: {'; '.join(f.get('refused') or []) or 'nothing'}; the causes below are of the others", 'tools/mine_failures.py')
    for c in [c for c in f.get('clusters', []) if c.get('on_main') and not c.get('fix')][:6]:
        add(3, 'open on main', f"{c['step']}: {c['signature']}", f"{c['n']} failures, {c['on_main']} on main, {c['flaky']} of them flakes, last {c['last'][:10]}; no later run of main passed {', '.join(c['shards'][:3])}",
            'docs/FAILURES.md')
    # 4. flaky shards (a noisy reward)
    fl = sorted(((k, v) for k, v in (f.get('checks') or {}).items() if v.get('rate', 0) >= 0.01), key=lambda kv: -kv[1]['rate'])
    for k, v in fl[:4]:
        add(4, 'flaky', f'{k} is flaky', f"{v['flaky']} flakes in {v['runs']} runs ({100 * v['rate']:.1f} %)", 'docs/FAILURES.md, "The flakiest checks"')
    # 5. metrics regressions held over two commits
    if ledger and os.path.exists(ledger):
        import io
        import contextlib
        import metrics
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            metrics.trend(ledger, 10)
        for l in buf.getvalue().split('\n'):
            if l.startswith('FAIL metrics') and 'shift' in l:
                add(5, 'regression', l[len('FAIL metrics '):].split(':')[0], l[len('FAIL metrics '):][:200], 'check-metrics, python3 tools/metrics.py trend')
    # 6. players: the largest drop, and what fails them
    p = load('docs/players.json') or {}
    for row in p.get('funnel', []):
        steps = [('visitors', 'opened'), ('loaded', 'a view loaded'), ('began', 'began the story'), ('f2', 'frame 2'), ('ended', 'the last card')]
        drops = []
        for (k0, n0), (k1, n1) in zip(steps, steps[1:]):
            if row.get(k0):
                drops.append((1 - row.get(k1, 0) / row[k0], n0, n1, row[k0], row.get(k1, 0)))
        if drops:
            d, n0, n1, a0, a1 = max(drops)
            add(6, 'players', f"{row['device']}: the funnel's largest drop is from {n0} to {n1}", f"{a0} to {a1} visitors ({100 * d:.0f} % lost), over the {p.get('days')} days to {str(p.get('made'))[:10]}", 'docs/PLAYERS.md')
    # (and where a load is given up, on the builds that say so: telemetry version 15. Per device, the plate's step most
    # loads end on, and how many of them the visitor loaded again by a reload within ten minutes: a retry, not a loss)
    gu = p.get('given_up') or []
    for d in sorted({r['device'] for r in gu}):
        rs = [r for r in gu if r['device'] == d]
        n = sum(r['n'] for r in rs)
        by = {}
        for r in rs:
            by[(r['plate'], r['step'])] = by.get((r['plate'], r['step']), 0) + r['n']
        (pl, st), k = max(by.items(), key=lambda kv: kv[1])
        rel = sum(r['n'] for r in rs if r['next'] == 'a reload')
        add(6, 'players load', f"{d}: {n} loads given up, most at the plate's step \"{st or pl or '?'}\"",
            f"{k} of {n} there; {rel} of {n} were loaded again by a reload within 10 min", 'docs/PLAYERS.md, "Loads given up"')
    top = sorted(p.get('failures', []), key=lambda x: -x['visitors'])[:2]
    for t in top:
        add(7, 'players fail', f"{t['device']}: {t['event']} {t['why']}".strip(), f"{t['visitors']} visitors, {t['n']} events", 'docs/PLAYERS.md, "What fails them"')

    items.sort(key=lambda x: x['rank'])
    made = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
    json.dump({'made': made, 'items': items}, open(os.path.join(ROOT, 'docs', 'digest.json'), 'w'), indent=1, ensure_ascii=False)
    L = ['# This week\'s digest', '',
         f'Written by `python3 tools/digest.py` ({made}), weekly by `.github/workflows/digest.yml`; do not edit by hand. The',
         'loop it closes and how each list is made: docs/LEARNING.md. Ranked: main red first, then a check that tests nothing,',
         'a cause open on main, a flaky check, a held regression, and what the players met.', '',
         '| # | Kind | What | Evidence | Where |', '|---:|---|---|---|---|']
    for i, it in enumerate(items, 1):
        L.append(f"| {i} | {it['kind']} | {it['what'].replace('|', '/')} | {it['evidence'].replace('|', '/')} | {it['where']} |")
    if not items:
        L.append('| | | nothing found | | |')
    open(os.path.join(ROOT, 'docs', 'DIGEST.md'), 'w').write('\n'.join(L) + '\n')
    print('\n'.join(L))


if __name__ == '__main__':
    main(sys.argv[1:])
