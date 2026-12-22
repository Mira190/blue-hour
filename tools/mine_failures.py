#!/usr/bin/env python3
"""Mine the checks' failures: the flake ledger and the failure taxonomy (docs/FAILURES.md, docs/failures.json).

A check is a reward signal: a session's work is judged by it. A flaky check is a noisy reward, and a failure that comes
back after a fix is a lesson not yet enforced (docs/LEARNING.md). This reads every run of .github/workflows/checks.yml
from GitHub's API (read only, paged per_page=100&page=N), every job (a target's shard) of every attempt, and the log of
each failed job, and from them:

  - each failed shard's FAIL lines (tools/check.sh writes a failed step as `FAIL <name> <why>`), its cause's signature
    (the line with its numbers, paths and ids taken out) and the cluster of every failure with that signature;
  - a flake: a shard that failed and passed on the same commit (a re-run of the job, or another run of that commit),
    or a step tools/check.sh itself passed as FLAKY (it failed, then failed on another step when run again);
  - the fix: for a cause that failed on main, the first later run of main where that shard passed, and the commits
    between (git log), the last of them named;
  - per check, its runs, its failures, its flakes and its flake rate (flakes over runs).

    python3 tools/mine_failures.py            fetch what is new (cached in ~/.cache/blue-hour-mine), write the ledger
    python3 tools/mine_failures.py --offline  write the ledger from the cache alone
    python3 tools/mine_failures.py --closed   write the ledger again from docs/failures.json with the closed causes

A cause looked into and closed without a fix to make (no failure of it since its last, its logs read, nothing to change)
is written in docs/failures_closed.json by hand: its step, its signature, the day, what was read and why. The ledger
marks it closed, and a closed cause is not counted among the relapses to work; a failure of it after the day it was
closed opens it again (`reopened`), so a close never hides a return.

No author, e-mail or other personal detail is written: a run is its id, its branch, its commit and its time.
"""
import collections
import concurrent.futures as cf
import datetime as dt
import json
import os
import re
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.environ.get('MINE_REPO', 'Mira190/blue-hour')
CACHE = os.path.expanduser(os.environ.get('MINE_CACHE', '~/.cache/blue-hour-mine'))
OFFLINE = '--offline' in sys.argv
SKIP_JOBS = {'plan', 'result', 'report', 'passes'}


GONE = object()      # GitHub says there is no such thing any more (404, 410)
REFUSED = []         # what GitHub said each time it would not answer: a rate limit, a permission, a network fault


def gh(path, raw=False):
    """the answer; GONE where GitHub says the thing is gone; None where it would not answer, which is no word on the thing.
    The two were one until 21 December 2026: the weekly digest was refused every log it asked for, wrote "log gone" for
    all 1,742 failed shards, kept that in its cache, and ranked it as the causes (docs/LESSONS.md L51)"""
    for n in range(4):
        if len(REFUSED) >= 40:   # (it is refusing everything: ask no more this run)
            return None
        r = subprocess.run(['gh', 'api', path], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if r.returncode == 0:
            return r.stdout.decode('utf-8', 'replace') if raw else json.loads(r.stdout)
        err = r.stderr.decode('utf-8', 'replace')
        if re.search(r'HTTP (404|410)\b', err):
            return GONE
        if re.search(r'rate limit|HTTP (403|429)\b', err):
            break
        time.sleep(n)
    REFUSED.append(err.strip().split('\n')[-1][:160])
    return None


def cached(name, fetch):
    p = os.path.join(CACHE, name)
    if os.path.exists(p):
        return json.load(open(p))
    if OFFLINE:
        return None
    v = fetch()
    if v is not None:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        json.dump(v, open(p, 'w'))
    return v


def workflow_id():
    w = cached('workflow.json', lambda: gh(f'repos/{REPO}/actions/workflows'))
    return next(x['id'] for x in w['workflows'] if x['path'].endswith('/checks.yml'))


def runs():
    """every completed run of checks.yml, newest first (the pages of runs are fetched again each time: they move)"""
    p, out, wid = os.path.join(CACHE, 'runs.json'), {}, workflow_id()
    if os.path.exists(p):
        out = {r['id']: r for r in json.load(open(p))}
    if not OFFLINE:
        page = 1
        while True:
            d = gh(f'repos/{REPO}/actions/workflows/{wid}/runs?per_page=100&page={page}')
            rs = (d if isinstance(d, dict) else {}).get('workflow_runs') or []
            new = 0
            for r in rs:
                if r['status'] != 'completed':
                    continue
                r['head_branch'] = clean(r['head_branch'] or '')
                k = {x: r[x] for x in ('id', 'head_branch', 'head_sha', 'event', 'conclusion', 'run_attempt', 'created_at')}
                if r['id'] not in out or out[r['id']] != k:
                    new += 1
                out[r['id']] = k
            if len(rs) < 100 or (new == 0 and page > 2):
                break
            page += 1
        os.makedirs(CACHE, exist_ok=True)
        json.dump(sorted(out.values(), key=lambda r: r['created_at'], reverse=True), open(p, 'w'))
    return sorted(out.values(), key=lambda r: r['created_at'])


def jobs(run):
    def fetch():
        out, page = [], 1
        while True:
            d = gh(f"repos/{REPO}/actions/runs/{run['id']}/jobs?filter=all&per_page=100&page={page}")
            if d is None:
                return None   # (not answered: asked again next time, never kept as a run with no jobs)
            js = (d if isinstance(d, dict) else {}).get('jobs') or []
            out += [{x: j.get(x) for x in ('id', 'name', 'conclusion', 'run_attempt', 'started_at', 'completed_at')} for j in js]
            if len(js) < 100:
                return out
            page += 1
    return cached(f"jobs/{run['id']}-{run['run_attempt']}.json", fetch) or []


TS = re.compile(r'^\d{4}-\d\d-\d\dT[\d:.]+Z ')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from house_check import BRANCH as TOOL
from game_titles import PATTERN as TITLE  # (a log can quote what a check found: another game's title stays out of the ledger)


def clean(line):
    # (nor a coding tool's name, which the branches sessions make begin with: AGENTS.md, held by static house)
    return TOOL.sub('', TITLE.sub('(another game)', line))


def fails(job):
    """the FAIL and FLAKY lines of a job's log"""
    def fetch():
        log = gh(f"repos/{REPO}/actions/jobs/{job['id']}/logs", raw=True)
        if log is None:
            return None
        if log is GONE:
            return {'gone': 'said by GitHub', 'fail': [], 'flaky': []}
        L = [TS.sub('', l) for l in log.split('\n')]
        return {'fail': [clean(l)[:300] for l in L if l.startswith('FAIL ')][:20],
                'flaky': [clean(l)[:300] for l in L if re.match(r'^(FLAKY|ok\s+\S+.*FLAKY)', l)][:20],
                'error': [clean(l)[:300] for l in L if l.startswith('##[error]')][:5]}
    p = f"logs/{job['id']}.json"
    d = cached(p, fetch)
    if d and d.get('gone') is True:   # (kept before a refusal was told from a log that is gone: asked again)
        if OFFLINE:
            return None
        os.remove(os.path.join(CACHE, p))
        d = cached(p, fetch)
    return d and {k: [clean(x) for x in v] if isinstance(v, list) else v for k, v in d.items()}


def signature(line):
    """a cause's signature: the FAIL line's step and its words, without numbers, paths, hashes, ids or quoted values"""
    s = re.sub(r'^FAIL\s+', '', line)
    s = re.sub(r'\(see [^)]*\)', '', s)
    # (a check that gives its reason only in the parentheses, "clip (walkers inside a building's wall; see ...)": the
    # reason is the cause. Cut with the parentheses, every clip failure was one cluster: walls, a context lost, no words)
    m = re.match(r'^(\S+)\s+\(([^;]*?)\s*(?:;|see |\)\s*$)', s)
    if m and not re.match(r'^\d+x\d+\b', m.group(2)):
        s = m.group(1) + ' ' + (m.group(2) or 'no reason given')
    # (one cause, not one reading of it: the first clause, without the state dumped after it)
    s = re.sub(r'^(\S+)\s+\([^)]*\)\s*', r'\1 ', s)   # (the screen and the hour a pursuit names before its cause: "pursuit (1440x900, blue, rain) FAIL tail")
    s = re.sub(r'[{\[].*', '', s).split(';')[0].split(' (')[0]
    s = re.sub(r'\bFAIL\b', '', s)
    s = re.sub(r'https?://\S+', 'URL', s)
    s = re.sub(r'[\w./-]*/[\w./-]+', 'PATH', s)
    s = re.sub(r'\b[0-9a-f]{7,40}\b', 'SHA', s)
    s = re.sub(r'[-+]?\d+(\.\d+)?', 'N', s)
    s = re.sub(r'"[^"]*"|\'[^\']*\'', 'Q', s)
    # (one cause, wherever in the story it showed: a beat's name is where, not what. "GPU memory ... at 5-flight", "at
    # 5-flight-lift" and "at 5-said-go-call-the-office" were one cause in six clusters, each counting relapses of its own;
    # and the shard a check was cut into, story1 or budget3, is where too. 12 December 2026)
    s = re.sub(r'(?<![\w#-])(?:intoN|N|end)-[\w-]+(?=:|$)', 'BEAT', s)
    s = re.sub(r'^\S+', lambda m: shard_free(m.group(0)), s)
    s = re.sub(r'\s+', ' ', s).strip(' :,')
    return s[:90]


def shard_free(step):
    """a check's name without the part it was cut into: story1, story2 and story3 are the story; storyp, a phone's, stays"""
    return re.sub(r'^([a-z]+?)(?:\d+|N)([a-z]*)$', r'\1\2', step)


def step_of(line):
    m = re.match(r'^FAIL\s+(\S+)', line)
    return shard_free(m.group(1)) if m else '?'


def git(*a):
    r = subprocess.run(['git'] + list(a), cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    return r.stdout.decode('utf-8', 'replace').strip()


def main():
    rs = runs()
    print(f'{len(rs)} runs of checks.yml', file=sys.stderr)
    with cf.ThreadPoolExecutor(8) as ex:
        J = dict(zip([r['id'] for r in rs], ex.map(jobs, rs)))
    failed = [(r, j) for r in rs for j in J[r['id']] if j['conclusion'] == 'failure' and j['name'] not in SKIP_JOBS]
    print(f'{len(failed)} failed shards; reading their logs', file=sys.stderr)
    with cf.ThreadPoolExecutor(8) as ex:
        # (the newest first: where GitHub stops answering, what is left unread is the oldest)
        F = dict(zip([j['id'] for _, j in reversed(failed)], ex.map(lambda rj: fails(rj[1]), reversed(failed))))
    unread = sum(1 for _, j in failed if F.get(j['id']) is None)
    if unread:
        print(f"{unread} of {len(failed)} logs not read: {'; '.join(sorted(set(REFUSED))[:3]) or 'offline'}", file=sys.stderr)

    # every shard's outcome by (commit, shard): a flake is a commit on which a shard both failed and passed
    by = collections.defaultdict(list)
    for r in rs:
        for j in J[r['id']]:
            if j['name'] in SKIP_JOBS or j['conclusion'] not in ('success', 'failure'):
                continue
            by[(r['head_sha'], j['name'])].append((j['completed_at'] or r['created_at'], j['conclusion'], r, j))
    per = collections.defaultdict(lambda: {'runs': 0, 'fail': 0, 'flaky': 0, 'flaky_steps': 0})
    for (sha, name), xs in by.items():
        for _, c, _, _ in xs:
            per[name]['runs'] += 1
            per[name]['fail'] += c == 'failure'
    flakes = []
    for (sha, name), xs in by.items():
        xs.sort(key=lambda x: x[0])
        for i, (t, c, r, j) in enumerate(xs):
            if c == 'failure' and any(c2 == 'success' for _, c2, _, _ in xs[i + 1:]):
                per[name]['flaky'] += 1
                lines = (F.get(j['id']) or {}).get('fail') or []
                flakes.append({'shard': name, 'sha': sha[:10], 'branch': r['head_branch'], 'run': r['id'], 'at': t,
                               'fail': lines[:3], 'how': 're-run passed' if any(x[2]['id'] == r['id'] for x in xs[i + 1:]) else 'another run passed'})
    # (and the steps tools/check.sh passed as FLAKY: in the logs of failed shards only, the others' logs are not read)
    flaky_steps = collections.Counter()
    for (r, j) in failed:
        for l in (F.get(j['id']) or {}).get('flaky') or []:
            flaky_steps[(j['name'], signature(l))] += 1
            per[j['name']]['flaky_steps'] += 1

    # clusters of causes
    cl = collections.defaultdict(lambda: {'n': 0, 'shards': set(), 'branches': set(), 'first': None, 'last': None, 'example': '', 'main': [], 'flaky': 0})
    flaky_ids = {(f['run'], f['shard']) for f in flakes}
    for r, j in failed:
        d = F.get(j['id'])
        if d is None:   # (a log not read says nothing of the cause: counted as unread, never as a cause)
            continue
        lines = d.get('fail') or (['FAIL ' + j['name'] + ' (no FAIL line: ' + ('log gone' if d.get('gone') else (d.get('error') or ['the job failed before a check spoke'])[0]) + ')'])
        for x in {signature(x): x for x in reversed(lines)}.values():
            l = signature(x)
            k = (step_of(x), l)
            c = cl[k]
            c['n'] += 1
            c['shards'].add(j['name'])
            c['branches'].add(r['head_branch'])
            c['first'] = c['first'] or r['created_at']
            c['last'] = r['created_at']
            c['example'] = c['example'] or next((x for x in lines if signature(x) == l), l)
            c['flaky'] += (r['id'], j['name']) in flaky_ids
            if r['head_branch'] == 'main':
                c['main'].append((r['created_at'], r['head_sha'], j['name']))
    # the fix: the first later main run where the shard passed, and the commits between
    mains = [r for r in rs if r['head_branch'] == 'main' and r['event'] == 'push']
    passed_at = collections.defaultdict(list)
    for r in mains:
        for j in J[r['id']]:
            if j['conclusion'] == 'success':
                passed_at[j['name']].append((r['created_at'], r['head_sha']))
    # (by the commits' history, never the clock: a run that started later can be of a commit without the one before it.
    # The fix is the first later main run whose commit contains the failing one; a cause is back after its fix only on a
    # commit that contains the fix's: 11 December 2026, a failure read as after its fix was on a commit without it)
    anc = {}
    def contains(new, old):
        if (old, new) not in anc:
            anc[(old, new)] = subprocess.run(['git', 'merge-base', '--is-ancestor', old, new], cwd=ROOT, capture_output=True).returncode == 0
        return anc[(old, new)]
    for k, c in cl.items():
        if not c['main']:
            continue
        t, sha, shard = c['main'][-1]
        nxt = next(((t2, s2) for t2, s2 in passed_at[shard] if t2 > t and contains(s2, sha)), None)
        if nxt:
            log = git('log', '--format=%h %s', f'{sha}..{nxt[1]}')
            commits = [l for l in log.split('\n') if l]
            c['fix'] = {'passed': nxt[1][:10], 'at': nxt[0], 'commits': len(commits), 'last': clean(commits[0])[:120] if commits else ''}
        else:
            c['fix'] = None
        # relapses: a failure on main after main passed that shard on a commit containing an earlier failure, on a commit
        # that contains that pass: a fix that did not hold. On main only (a branch's own change fails there too)
        M, rel = sorted(c['main']), 0
        for i in range(1, len(M)):
            t, s2, sh = M[i]
            if any(tp > M[k][0] and tp < t and contains(sp, M[k][1]) and contains(s2, sp) for k in range(i) for tp, sp in passed_at[sh]):
                rel += 1
        c['relapses'] = rel

    out = {'made': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'runs': len(rs),
           'from': rs[0]['created_at'] if rs else None, 'to': rs[-1]['created_at'] if rs else None,
           'failed_shards': len(failed), 'unread': unread, 'refused': sorted(set(REFUSED))[:3],
           'checks': {k: dict(v, rate=round(v['flaky'] / v['runs'], 3) if v['runs'] else 0) for k, v in sorted(per.items())},
           'clusters': sorted(({'step': k[0], 'signature': k[1], 'n': c['n'], 'flaky': c['flaky'], 'shards': sorted(c['shards']),
                                'branches': len(c['branches']), 'on_main': len(c['main']), 'first': c['first'], 'last': c['last'],
                                'example': c['example'], 'fix': c.get('fix'), 'relapses': c.get('relapses', 0)} for k, c in cl.items()), key=lambda c: -c['n']),
           'flakes': sorted(flakes, key=lambda f: f['at'], reverse=True),
           'flaky_steps': [{'shard': s, 'signature': g, 'n': n} for (s, g), n in flaky_steps.most_common()]}
    write(out)
    print(f"docs/FAILURES.md: {len(out['clusters'])} causes, {len(flakes)} flakes over {len(failed)} failed shards", file=sys.stderr)


def closed_list():
    try:
        return json.load(open(os.path.join(ROOT, 'docs', 'failures_closed.json')))
    except (OSError, ValueError):
        return []


def close(out):
    """Mark each cause docs/failures_closed.json closes: closed while none of its failures is later than the day it was
    closed, and its relapses kept but not counted for work (open_relapses); reopened once one is."""
    shut = {(e['step'], e['signature']): e for e in closed_list()}
    seen = set()
    for c in out['clusters']:
        c.pop('closed', None); c.pop('reopened', None)
        e = shut.get((c['step'], c['signature']))
        if e:
            seen.add((c['step'], c['signature']))
            if c['last'][:10] <= e['at']:
                c['closed'] = {'at': e['at'], 'why': e['why']}
            else:
                c['reopened'] = e['at']
        c['open_relapses'] = 0 if c.get('closed') else c.get('relapses', 0)
    for k in shut:
        if k not in seen:
            print(f"docs/failures_closed.json: no cause '{k[0]}: {k[1]}' in the ledger", file=sys.stderr)
    return out


def write(out):
    close(out)
    json.dump(out, open(os.path.join(ROOT, 'docs', 'failures.json'), 'w'), indent=1)
    open(os.path.join(ROOT, 'docs', 'FAILURES.md'), 'w').write(markdown(out))


def markdown(o):
    L = [f"# The checks' failures",
         '',
         f"Written by `python3 tools/mine_failures.py` from every run of `.github/workflows/checks.yml` ({o['runs']} runs, "
         f"{(o['from'] or '')[:10]} to {(o['to'] or '')[:10]}; made {o['made']}). Do not edit by hand: run it again. Why it exists:",
         "docs/LEARNING.md, \"Mine the failures\". The data behind it is `docs/failures.json`.",
         *([f"**{o['unread']} of {o['failed_shards']} failed shards' logs were not read** ({'; '.join(o.get('refused') or []) or 'offline'}): the causes below are of the others."] if o.get('unread') else []),
         '',
         'A **flake** is a shard that failed and passed on the same commit (a re-run of the job, or another run of the',
         'commit): a noisy reward. Its **flake rate** is flakes over the shard\'s runs. A **cause** is a FAIL line with its',
         'numbers, paths and ids taken out; its **fix** is the first later run of main, on a commit that contains the failing one, where the',
         'shard passed; "relapsed" counts its failures on main after main had passed it on a commit containing an earlier failure,',
         'on commits containing that pass: a fix that did not hold (by the commits\' history, never the clock).',
         '',
         '## The flakiest checks',
         '',
         '| Shard | Runs | Failed | Flakes | Flake rate | Steps passed as FLAKY |',
         '|---|---:|---:|---:|---:|---:|']
    ch = sorted(o['checks'].items(), key=lambda kv: (-kv[1]['rate'], -kv[1]['flaky']))
    for k, v in ch:
        if v['fail'] or v['flaky_steps']:
            L.append(f"| `{k}` | {v['runs']} | {v['fail']} | {v['flaky']} | {100 * v['rate']:.1f} % | {v['flaky_steps']} |")
    L += ['', '## The causes, most frequent first', '',
          '| Step | Cause (signature) | Failures | Of them flakes | Shards | Branches | On main | Last | Fixed by |',
          '|---|---|---:|---:|---|---:|---:|---|---|']
    for c in o['clusters'][:60]:
        fx = c.get('fix')
        fixed = '' if not c['on_main'] else (f"{fx['passed']} ({fx['commits']} commits; last: {md(fx['last'][:70])})" + (f"; **relapsed {c['relapses']} times on main**" if c.get('relapses') else '') if fx else '**not yet on main**')
        if c.get('closed'):
            fixed += f"; closed {c['closed']['at']}, nothing left to fix (docs/failures_closed.json)"
        elif c.get('reopened'):
            fixed += f"; **failed again after it was closed on {c['reopened']}**"
        L.append(f"| `{c['step']}` | {md(c['signature'][:110])} | {c['n']} | {c['flaky']} | {', '.join(c['shards'][:4])} | {c['branches']} | {c['on_main']} | {c['last'][:10]} | {fixed} |")
    shut = [c for c in o['clusters'] if c.get('closed')]
    if shut:
        L += ['', '## Closed: looked into, nothing left to fix', '', 'No failure since, nothing to change '
              '(`docs/failures_closed.json`); a failure after the day reopens it.', '', '| Step | Cause | Closed | Why |', '|---|---|---|---|']
        for c in shut:
            L.append(f"| `{c['step']}` | {md(c['signature'][:110])} | {c['closed']['at']} | {md(c['closed']['why'])} |")
    L += ['', '## The latest flakes', '', '| When | Shard | Commit | Branch | How | First FAIL line |', '|---|---|---|---|---|---|']
    for f in o['flakes'][:40]:
        L.append(f"| {f['at'][:16]} | `{f['shard']}` | {f['sha']} | {md(f['branch'] or '')} | {f['how']} | {md((f['fail'] or [''])[0][:120])} |")
    if o['flaky_steps']:
        L += ['', '## Steps tools/check.sh passed as FLAKY (in failed shards\' logs)', '', '| Shard | Step | Times |', '|---|---|---:|']
        for s in o['flaky_steps'][:20]:
            L.append(f"| `{s['shard']}` | {md(s['signature'][:120])} | {s['n']} |")
    return '\n'.join(L) + '\n'


def unit():
    """a refusal told from a log that is gone, on made-up answers (static mine, docs/LESSONS.md L51)"""
    global CACHE, OFFLINE
    import tempfile
    from unittest import mock
    bad, OFFLINE = [], False
    with tempfile.TemporaryDirectory() as CACHE:
        def answer(code, out=b'', err=b''):
            REFUSED.clear()
            return mock.patch.object(subprocess, 'run', lambda *a, **k: subprocess.CompletedProcess(a, code, out, err))
        def want(what, ok):
            if not ok:
                bad.append(what)
        os.makedirs(os.path.join(CACHE, 'logs'))
        json.dump({'gone': True, 'fail': [], 'flaky': []}, open(os.path.join(CACHE, 'logs/1.json'), 'w'))
        with answer(1, err=b'gh: API rate limit exceeded for installation ID 404410. (HTTP 403)'):
            want('a refusal is read as a log that is gone', fails({'id': 1}) is None and fails({'id': 2}) is None)
            want('a refusal is kept in the cache', not os.path.exists(os.path.join(CACHE, 'logs/2.json')))
            want('a run whose jobs were refused is kept as a run with none', jobs({'id': 5, 'run_attempt': 1}) == [] and not os.path.exists(os.path.join(CACHE, 'jobs/5-1.json')))
        with answer(0, b'2026-12-21T10:29:10.0752618Z FAIL roads  the drive to 109: stuck'):
            want('a log refused before is not read once GitHub answers', (fails({'id': 1}) or {}).get('fail') == ['FAIL roads  the drive to 109: stuck'])
        with answer(1, err=b'gh: Not Found (HTTP 404)'):
            want('a log that is gone is not said to be', (fails({'id': 3}) or {}).get('gone'))
    for b in bad:
        print(f'FAIL mine     {b}')
    if not bad:
        print('ok   mine     the failure miner tells a log GitHub refused from one that is gone, and keeps no refusal')
    return 1 if bad else 0


def md(s):
    return s.replace('|', '/').replace('\n', ' ')


if __name__ == '__main__':
    if 'unit' in sys.argv:
        sys.exit(unit())
    if '--closed' in sys.argv:
        write(json.load(open(os.path.join(ROOT, 'docs', 'failures.json'))))
    else:
        main()
