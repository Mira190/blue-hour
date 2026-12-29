#!/usr/bin/env python3
"""A red run, read in one step (docs/LEARNING.md 9): what failed and in which words, the pace of the machine it failed on,
whether the target passed before, and which lessons its name stands in. A lesson that comes up here is a cause that may have
come back: its rule held one case of it.

    python3 tools/triage.py <run id>          the run's failures; their logs under $OUT (default /tmp/triage/<run>)
    python3 tools/triage.py main              main's newest finished run of the checks
    python3 tools/triage.py --self-test       the reading of a log and of the lessons, on made-up ones
"""
import io
import json
import os
import re
import subprocess
import sys
import zipfile
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def api(path, raw=False):
    out = subprocess.run(['gh', 'api', path], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if out.returncode:
        raise RuntimeError(f'{path}: {out.stderr.decode()[:200]}')
    return out.stdout if raw else json.loads(out.stdout)


def repo():
    url = subprocess.run(['git', 'remote', 'get-url', 'origin'], cwd=ROOT, stdout=subprocess.PIPE).stdout.decode().strip()
    return '/'.join(re.sub(r'\.git$', '', url).split('/')[-2:]).split(':')[-1]


def pages(path, key):
    got, n = [], 1
    while True:
        d = api(f'{path}{"&" if "?" in path else "?"}per_page=100&page={n}')[key]
        got += d
        if len(d) < 100:
            return got
        n += 1


def said(text):
    """the failure's own words in a harness's log, and how slow the page was"""
    words = []
    for line in text.split('\n'):
        if re.match(r'(FAIL|error:|pageerror|\w*Error:)', line) and line[:160] not in [w[:160] for w in words]:
            words.append(line[:600])
    pace = None
    m = re.search(r'not drawn \d+: (\d+) ms of the wall each.*?drawn \d+: (\d+) ms of the wall each', text)
    if m:
        pace = (int(m.group(1)), int(m.group(2)))
    return words, pace


def lessons(target, text):
    """the lessons that name a target, or the whole it is a part of"""
    whole = re.sub(r'\d$', '', target)
    out = []
    for m in re.finditer(r'^### (L\d+) (.*?)\n(.*?)(?=^### |\Z)', text, re.S | re.M):
        if re.search(rf'\b({re.escape(target)}|{re.escape(whole)})\b(?!\.)', m.group(3)):
            out.append(f'{m.group(1)} {m.group(2)}')
    return out


def self_test():
    log = ('ok   a\nerror: a dead moment: frame 1\nFAIL x\nerror: a dead moment: frame 1\nplayed in 9 s; 3 of 9 frames drawn; not drawn 6: 78 ms of the '
           'wall each, 70 of script; drawn 3: 6662 ms of the wall each, 680 of script')
    words, pace = said(log)
    book = '### L1 One\n- **Bit:** budgetm1 on main.\n\n### L2 Two\n- **Bit:** the walk.\n\n### L3 Three\n- **Bit:** budgetm, twice.\n'
    bad = [w for w, ok in (('the words', words == ['error: a dead moment: frame 1', 'FAIL x']), ('the pace', pace == (78, 6662)),
                           ('the lessons', lessons('budgetm1', book) == ['L1 One', 'L3 Three'])) if not ok]
    for b in bad:
        print(f'FAIL triage: {b} of a made-up run are misread')
    if not bad:
        print('ok   triage: a made-up run read: its words once each, its pace, the lessons that name it')
    return 1 if bad else 0


def main(a):
    if a[:1] == ['--self-test']:
        return self_test()
    if len(a) != 1:
        print(__doc__)
        return 2
    R = repo()
    runs = [r for r in api(f'repos/{R}/actions/runs?branch=main&event=push&per_page=60')['workflow_runs'] if r['name'] == 'Checks' and r['conclusion'] in ('success', 'failure')]
    run = str(runs[0]['id']) if a[0] == 'main' else a[0]
    out = os.path.join(os.environ.get('OUT', '/tmp/triage'), run)
    jobs = pages(f'repos/{R}/actions/runs/{run}/jobs', 'jobs')
    red = [j for j in jobs if j['conclusion'] == 'failure']
    open_ = [j['name'] for j in jobs if not j['conclusion']]
    print(f"run {run}: {sum(j['conclusion'] == 'success' for j in jobs)} passed, {len(red)} failed" + (f", {len(open_)} not finished ({' '.join(open_)})" if open_ else ''))
    if not red:
        return 0
    arts = {x['name']: x['id'] for x in pages(f'repos/{R}/actions/runs/{run}/artifacts', 'artifacts')}
    past6 = [str(r['id']) for r in runs if str(r['id']) != run][:6]
    with ThreadPoolExecutor(6) as ex:
        before = dict(zip(past6, ex.map(lambda i: {j['name']: j['conclusion'] for j in pages(f'repos/{R}/actions/runs/{i}/jobs', 'jobs')}, past6)))
    book = open(os.path.join(ROOT, 'docs', 'LESSONS.md'), encoding='utf-8').read()
    for j in red:
        name = j['name']
        log = api(f"repos/{R}/actions/jobs/{j['id']}/logs", raw=True).decode('utf-8', 'replace')
        d = os.path.join(out, name)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'job.log'), 'w').write(log)
        m = re.search(r'\bcheck-\d+\b', log)
        words, pace = [], None
        if m and m.group(0) in arts:
            z = zipfile.ZipFile(io.BytesIO(api(f'repos/{R}/actions/artifacts/{arts[m.group(0)]}/zip', raw=True)))
            z.extractall(d)   # (zipfile keeps every member under d)
            for f in sorted(z.namelist()):
                if f.endswith('.log') and not re.search(r'chrome|server|steps', f):
                    w, p = said(z.read(f).decode('utf-8', 'replace'))
                    words += [f'{f}: {x}' for x in w]
                    pace = p or pace
        if not words:
            words = [re.sub(r'^\S+Z ', '', x)[:600] for x in log.split('\n') if ' FAIL' in x][:4]
        print(f'\n== {name}   ({d})')
        for w in words[:6]:
            print('  ' + w)
        if pace:
            print(f"  pace: a frame drawn whole {pace[1] / 1000:.1f} s of the wall, one not drawn {pace[0]} ms" + (': a limit in seconds of the wall is a frame or two here (L103, L179, L181)' if pace[1] > 3000 else ''))
        past = [f"{k} {v[name]}" for k, v in before.items() if v.get(name) in ('success', 'failure')]
        print(f"  on main before: {'; '.join(past) or 'not played in its last six'}")
        L = lessons(name, book)
        if L:
            print(f"  lessons that name it: {'; '.join(L[-8:])}")
    print('\nnext: for each, the rule, data or step that made it, before any change (docs/LEARNING.md 9)')
    return 1


if __name__ == '__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except BrokenPipeError:   # (read through head)
        os._exit(0)
