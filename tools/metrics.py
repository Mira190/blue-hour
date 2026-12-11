#!/usr/bin/env python3
"""The metrics ledger: the numbers the checks already measure, kept per commit of main as a series, and a regression
flagged against the trend (docs/LEARNING.md, "The metrics ledger").

An improvement is measured, not asserted: a commit that says "lighter on a phone" is lighter when the series says so,
and a later search over variants (an evolutionary one) has a fitness signal to read. The checks measure each beat's
GPU memory, draws and triangles on a phone and on the medium tier (tools/story_play.js BUDGET), each beat's frames
(HITCH: the longest and the 99th percentile), how long each play took and each shard's wall time; until now they were
read once against a budget and thrown away.

    python3 tools/metrics.py collect <check dir> <shard>    on a runner, after a shard: its numbers as one JSON object
                                                             (written to <check dir>/metrics.json)
    python3 tools/metrics.py append <dir of metrics-*.json> <ledger.jsonl>
                                                             on main, after the shards: one line for the commit
    python3 tools/metrics.py backfill <ledger.jsonl>         the series so far, from the runners' history: each main
                                                             run's shard wall times (90 days of jobs) and the budget and
                                                             hitch artifacts still kept (30 days)
    python3 tools/metrics.py trend [ledger.jsonl] [--last N]  each metric of the last commit (or of the last N) against
                                                             the median of the 10 before it: a regression is worse by more
                                                             than max(3 MADs, 5 %), and a step that holds two commits
                                                             running is a shift, not noise (now: beyond the whole spread of the ten before, held three commits). Exit 1 on a regression of
                                                             what holds still: a shard's beats' highest GPU memory and
                                                             their draws and triangles summed (a beat's own count swings
                                                             by a third as the crowd moves; times wander with the
                                                             runner): those are told, not failed on.

The ledger lives on the branch check-metrics (metrics.jsonl), which .github/workflows/checks.yml appends to on main;
`git fetch origin check-metrics && git show origin/check-metrics:metrics.jsonl` reads it. Every metric is one where
higher is worse (MB, ms, s, draws, triangles). A key is <shard>/<beat>/<measure>, or <shard>/wall_s.
"""
import glob
import json
import os
import re
import statistics
import subprocess
import sys
import zipfile
import io

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.environ.get('MINE_REPO', 'Mira190/blue-hour')
LEDGER = os.path.join(ROOT, 'metrics.jsonl')
BEAT = ('gpu_mb', 'gpu_peak_mb', 'tex_mb', 'buf_mb', 'draws', 'tris', 'js_ms')


def p99(xs):
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(0.99 * len(xs)))] if xs else None


def from_budget(lines, shard, out):
    for l in lines:
        try:
            r = json.loads(l)
        except ValueError:
            continue
        b = r.get('still')
        if not b:
            continue
        for k in BEAT:
            if isinstance(r.get(k), (int, float)):
                out[f'{shard}/{b}/{k}'] = round(r[k], 1)


def from_hitch(lines, shard, out):
    for l in lines:
        try:
            r = json.loads(l)
        except ValueError:
            continue
        fr = [f[0] for f in r.get('fr') or [] if isinstance(f, list) and f]
        if r.get('still') and fr:
            out[f"{shard}/{r['still']}/frame_max_ms"] = round(max(fr), 1)
            out[f"{shard}/{r['still']}/frame_p99_ms"] = round(p99(fr), 1)


def from_log(text, shard, out):
    m = re.findall(r'played in (\d+) s', text)
    if m:
        out[f'{shard}/played_s'] = max(int(x) for x in m)
    m = re.findall(r'GPU peak[^0-9]*([\d.]+) ?MB', text)
    if m:
        out[f'{shard}/gpu_peak_mb'] = max(float(x) for x in m)


def collect(d, shard):
    out = {}
    for p in glob.glob(os.path.join(d, '*-budget.jsonl')):
        from_budget(open(p, errors='replace'), shard, out)
    for p in glob.glob(os.path.join(d, '*-hitch.jsonl')):
        from_hitch(open(p, errors='replace'), shard, out)
    for p in glob.glob(os.path.join(d, '*.log')):
        from_log(open(p, errors='replace').read(), shard, out)
    if os.environ.get('SHARD_S'):
        out[f'{shard}/wall_s'] = int(os.environ['SHARD_S'])
    json.dump(out, open(os.path.join(d, 'metrics.json'), 'w'), indent=0, sort_keys=True)
    print(f'{len(out)} metrics of {shard}')


def append(d, ledger):
    m = {}
    for p in glob.glob(os.path.join(d, '**', '*.json'), recursive=True):
        try:
            m.update(json.load(open(p)))
        except ValueError:
            pass
    line = {'sha': os.environ.get('GITHUB_SHA', ''), 'at': os.environ.get('AT', ''), 'run': os.environ.get('GITHUB_RUN_ID', ''), 'm': m}
    with open(ledger, 'a') as f:
        f.write(json.dumps(line, sort_keys=True) + '\n')
    print(f'{len(m)} metrics appended for {line["sha"][:8]}')


def gh(path, raw=False):
    r = subprocess.run(['gh', 'api', path], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    if r.returncode:
        return None
    return r.stdout if raw else json.loads(r.stdout)


def backfill(ledger):
    """the series so far: main's push runs of checks.yml, each shard's wall time and the artifacts still kept"""
    wid = next(w['id'] for w in gh(f'repos/{REPO}/actions/workflows')['workflows'] if w['path'].endswith('/checks.yml'))
    runs, page = [], 1
    while True:
        d = gh(f'repos/{REPO}/actions/workflows/{wid}/runs?branch=main&event=push&per_page=100&page={page}') or {}
        rs = d.get('workflow_runs') or []
        runs += [r for r in rs if r['status'] == 'completed']
        if len(rs) < 100:
            break
        page += 1
    rows = []
    for r in sorted(runs, key=lambda r: r['created_at']):
        m = {}
        js = (gh(f"repos/{REPO}/actions/runs/{r['id']}/jobs?per_page=100") or {}).get('jobs') or []
        for j in js:
            if j['conclusion'] == 'success' and j['name'] not in ('plan', 'passes', 'result', 'report') and j.get('started_at') and j.get('completed_at'):
                from datetime import datetime
                t = lambda s: datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ')
                m[f"{j['name']}/wall_s"] = int((t(j['completed_at']) - t(j['started_at'])).total_seconds())
        for a in (gh(f"repos/{REPO}/actions/runs/{r['id']}/artifacts?per_page=100") or {}).get('artifacts') or []:
            if not a['name'].startswith('hitch-') or a.get('expired'):
                continue
            z = gh(f"repos/{REPO}/actions/artifacts/{a['id']}/zip", raw=True)
            if not z:
                continue
            shard = a['name'][len('hitch-'):]
            with zipfile.ZipFile(io.BytesIO(z)) as zf:
                for n in zf.namelist():
                    lines = zf.read(n).decode('utf-8', 'replace').split('\n')
                    (from_budget if n.endswith('-budget.jsonl') else from_hitch)(lines, shard, m)
        if m:
            rows.append({'sha': r['head_sha'], 'at': r['created_at'], 'run': r['id'], 'ok': r['conclusion'] == 'success', 'm': m})
    with open(ledger, 'w') as f:
        for x in rows:
            f.write(json.dumps(x, sort_keys=True) + '\n')
    print(f'{len(rows)} commits of main in {ledger}, {sum(len(x["m"]) for x in rows)} numbers')


def aggregate(m):
    """per shard, what holds still from run to run: the beats' highest GPU memory and their draws and triangles summed.
    A beat's own count swings by a third as the crowd moves through it; the shard's whole does not"""
    out = dict(m)
    for k, v in m.items():
        p = k.split('/')
        if len(p) != 3 or not isinstance(v, (int, float)):
            continue
        s, _, what = p
        if what == 'gpu_mb':
            out[f'{s}/all/gpu_mb_max'] = max(out.get(f'{s}/all/gpu_mb_max', 0), v)
        elif what in ('draws', 'tris'):
            out[f'{s}/all/{what}_sum'] = out.get(f'{s}/all/{what}_sum', 0) + v
    return out


def load(ledger):
    rows = [json.loads(l) for l in open(ledger) if l.strip()]
    for r in rows:
        r['m'] = aggregate(r['m'])
    return rows


# Steps known for what they are: a commit whose cost was meant, with what it bought (the coordinator's reading, 11
# December 2026). Its shift is told as expected, not failed.
EXPECTED = {
    '17d5d78a': "far-tone: every passer-by's far copy in their whole figure's tone, frame 7 on the medium tier 71.9 to 74.6 M "
                "triangles (far-copy-px took about 1 % of it back)",
}
AFTER = 3   # a level is a shift when the commit and the two after it hold it


def trend(ledger, last=1, quiet=False):
    """each held metric of the last `last` commits against the ten before: a regression is a level beyond the whole
    spread of those ten (a beat's triangles swing by +-3 M between runs, more than most single changes) and beyond 5 %,
    held by the commit and the AFTER - 1 after it; a commit too recent for that is a suspect, told and not failed"""
    rows = load(ledger)
    bad, good = [], []
    for i in range(max(0, len(rows) - last), len(rows)):
        now = rows[i]
        for k, v in sorted(now['m'].items()):
            # (the commits before, from the last expected step on: what a meant cost moved is the new level)
            j0 = max([0, i - 10] + [x for x in range(max(0, i - 10), i) if rows[x]['sha'][:8] in EXPECTED])
            hist = [r['m'][k] for r in rows[j0:i] if k in r['m']]
            if len(hist) < 4 or not isinstance(v, (int, float)):
                continue
            med = statistics.median(hist)
            mad = statistics.median([abs(h - med) for h in hist])
            spread = max(hist) - min(hist)
            tol = max(3 * mad, 0.05 * abs(med), spread, 1e-9)
            # (only what the page counts is held: its memory, draws and triangles. Times on a shared runner's software
            # renderer, a frame's, a script's, a shard's, wander with the machine: they are told, never failed on)
            loose = not re.search(r'/all/(gpu_mb_max|draws_sum|tris_sum)$', k)
            if v > med + tol:
                after = [r['m'][k] for r in rows[i:i + AFTER] if k in r['m']]
                if len(after) < AFTER:
                    how = 'suspect'          # (too recent to know: measure it again, or wait for the next commits)
                elif statistics.median(after) > med + tol:
                    how = 'expected' if now['sha'][:8] in EXPECTED else 'shift'
                else:
                    how = 'swing'            # (one run over, the next ones back: the noise, not the commit)
                if how != 'swing':
                    bad.append((now['sha'][:8], k, med, v, how, loose or how in ('suspect', 'expected')))
            elif v < med - tol:
                good.append((now['sha'][:8], k, med, v, '', loose))
    hard = [b for b in bad if not b[5]]
    if not quiet:
        for s, k, med, v, how, loose in bad:
            say = {'shift': ', held: a shift', 'suspect': ', too recent to know: measure it again', 'expected': f', expected: {EXPECTED.get(s, "")}'}.get(how, '')
            print(f"{'note' if loose else 'FAIL'} metrics {s} {k}: {v:g} against a median of {med:g} over the commits before ({100 * (v - med) / (med or 1):+.0f} %){say}")
        for s, k, med, v, _, loose in good[:30]:
            print(f"better  {s} {k}: {v:g} against {med:g} ({100 * (v - med) / (med or 1):+.0f} %)")
        print(f'metrics: {len(rows)} commits; at the last {last}: {len(hard)} regressions, {len(bad) - len(hard)} told (suspects, expected steps, slower walls), {len(good)} improvements')
    return 1 if hard else 0


def main(a):
    if not a or a[0] in ('-h', '--help'):
        print(__doc__)
        return 0
    if a[0] == 'collect':
        return collect(a[1], a[2]) or 0
    if a[0] == 'append':
        return append(a[1], a[2]) or 0
    if a[0] == 'backfill':
        return backfill(a[1] if len(a) > 1 else LEDGER) or 0
    if a[0] == 'trend':
        rest = [x for x in a[1:] if not x.startswith('--')]
        last = int(a[a.index('--last') + 1]) if '--last' in a else 1
        rest = [x for x in rest if x != str(last)] if '--last' in a else rest
        return trend(rest[0] if rest else LEDGER, last)
    print(__doc__)
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
