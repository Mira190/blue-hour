#!/usr/bin/env python3
"""The steps of Checks that fail one run and pass the next (issue 250): a table from GitHub's runs, for its comment.

Reads the last N runs of checks.yml on main and the trains (train-<n>, not train-<n>-next, whose runs are the static
checks only), every attempt of each (a re-run of the failed jobs is another attempt on the same commit), and for each
failed job the FAIL lines of its log. A failure is grouped with the same failure elsewhere by its line with the numbers
masked, and called:

  flaky      a later attempt of the same run, on the same commit, passed that job
  next-ok    the branch's next run passed the job (its code differs: weaker)
  red        failed and not passed after in what was read

    python3 tools/flaky_table.py [N]            (default 20 runs; prints markdown)
    FLAKY_JSON=out.json python3 tools/flaky_table.py 20    (and the rows as JSON)

Uses `gh api` (REST), a call a run, an attempt and a failed job.
"""
import json
import os
import re
import subprocess
import sys

REPO = 'Mira190/blue-hour'


def gh(path):
    r = subprocess.run(['gh', 'api', path], capture_output=True, text=True, timeout=120)
    if r.returncode:
        raise RuntimeError(f'gh api {path}: {r.stderr.strip()[:200]}')
    return r.stdout


def runs(n):
    # (each branch asked for by name: the list of all runs is mostly train-<n>-next's static runs)
    out = []
    for b in ['main'] + [f'train-{k}' for k in range(9, 0, -1)]:
        d = json.loads(gh(f'repos/{REPO}/actions/workflows/checks.yml/runs?branch={b}&per_page={n}'))
        out += [r for r in d['workflow_runs'] if r['status'] == 'completed' and r['conclusion'] != 'cancelled']
    out.sort(key=lambda r: r['created_at'], reverse=True)
    return out[:n]


def jobs(run_id, attempt):
    out, page = [], 1
    while True:
        d = json.loads(gh(f'repos/{REPO}/actions/runs/{run_id}/attempts/{attempt}/jobs?per_page=100&page={page}'))
        out += d['jobs']
        if len(d['jobs']) < 100:
            return out
        page += 1


STAMP = re.compile(r'^\S+Z ')


def fails(job_id):
    try:
        log = gh(f'repos/{REPO}/actions/jobs/{job_id}/logs')
    except RuntimeError:
        return ['(no log)']
    lines = [STAMP.sub('', l) for l in log.split('\n')]
    got = [l.strip() for l in lines if re.match(r'\s*FAIL ', l)]
    # (the target's own summary lines, "FAIL <target> <what>", before the inner ones)
    return got[:4] or ['(failed, no FAIL line: a step stopped or cancelled)']


def key(line):
    s = re.sub(r'\(see [^)]*\)', '', line)
    s = re.sub(r'-?\d+(\.\d+)?', '#', s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s[:140]


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 20
    rows = {}
    R = runs(n)
    by_branch = {}
    for r in sorted(R, key=lambda r: r['created_at']):
        by_branch.setdefault(r['head_branch'], []).append(r)
    for r in R:
        att = {}
        for a in range(1, r['run_attempt'] + 1):
            att[a] = {j['name']: j for j in jobs(r['id'], a)}
        later = by_branch[r['head_branch']]
        nxt = next((q for q in later if q['created_at'] > r['created_at']), None)
        nxt_jobs = {j['name']: j for j in jobs(nxt['id'], nxt['run_attempt'])} if nxt else {}
        for a, J in att.items():
            for name, j in J.items():
                if j['conclusion'] != 'failure':
                    continue
                passed_after = any(att[b].get(name, {}).get('conclusion') == 'success' for b in att if b > a)
                nxt_ok = nxt_jobs.get(name, {}).get('conclusion') == 'success'
                for line in fails(j['id']):
                    k = (name, key(line))
                    row = rows.setdefault(k, {'job': name, 'line': line[:200], 'seen': [], 'flaky': 0, 'next_ok': 0, 'red': 0})
                    row['seen'].append(f"{r['head_branch']}@{r['head_sha'][:8]} a{a} ({r['id']})")
                    if passed_after:
                        row['flaky'] += 1
                    elif nxt_ok:
                        row['next_ok'] += 1
                    else:
                        row['red'] += 1
    out = sorted(rows.values(), key=lambda q: (-(q['flaky'] + q['next_ok']), -len(q['seen'])))
    if os.environ.get('FLAKY_JSON'):
        json.dump(out, open(os.environ['FLAKY_JSON'], 'w'), indent=1)
    print(f'| step | failure (first line) | times | flaky (passed on a re-run of the same commit) | passed in the branch\'s next run | still red after |')
    print('|---|---|---|---|---|---|')
    for q in out:
        line = q['line'].replace('|', '\\|')
        print(f"| {q['job']} | `{line[:150]}` | {len(q['seen'])} | {q['flaky']} | {q['next_ok']} | {q['red']} |")
    print(f'\n{len(R)} runs read: ' + ', '.join(f"{r['head_branch']}@{r['head_sha'][:8]}" for r in R))
    return 0


if __name__ == '__main__':
    sys.exit(main())
