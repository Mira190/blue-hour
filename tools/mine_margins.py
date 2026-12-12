#!/usr/bin/env python3
"""The margins ledger: how close each measured check runs to its limit (docs/MARGINS.md, docs/margins.json).

A ledger of passes and failures sees a measure only when it crosses its limit. Three of 12 December's reds were measures
that had sat on theirs: the guide's held-off way at 111 of 110 m, a phone's title at 61.8 of 60 s, a roll's contrast at
4.1 of 4.5. Each check that holds a value to a limit prints `MEASURE <name> <value> <limit> <max|min>` (tools/measure.js,
tools/beat_budget.py), and tools/check.sh copies those lines into its output with the target's name. This reads them
from the logs of main's last runs (GitHub's API, read only, cached beside the failure miner's) and keeps the last values
of each measure, with its headroom: how far under (max) or over (min) its limit it ran, as a share of the limit.

A measure is flagged when, over its last values:
  - near: the least headroom is under NEAR (5%) of its limit, though it passed;
  - crossing: its values fall on both sides of the limit (a flake by measure, not by chance of a re-run).
Each flag names what ate the room: the merges to main, between the two runs where the headroom fell most, that touched a
file the target reads (its pass's harness and the page's files it ran, tools/check_cache.py), as the owner to ask.

    python3 tools/mine_margins.py            fetch what is new (cached in ~/.cache/blue-hour-mine), write the ledger
    python3 tools/mine_margins.py --offline  write the ledger from the cache alone
    python3 tools/mine_margins.py alarm      the flagged measures of docs/margins.json, one line each (exit 0: a warning)
    python3 tools/mine_margins.py unit       the alarm's rules on made-up series (static margins; exit 1 on a wrong flag)

Ideas only, from flaky-test research and SRE practice (docs/CHECKS.md "Margins"): no code was taken from them.
"""
import collections
import concurrent.futures as cf
import datetime as dt
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
NEAR = 0.05      # a measure whose least headroom over its last values is under this share of its limit
LAST = int(os.environ.get('MARGIN_LAST', 10))   # the values judged
KEEP = int(os.environ.get('MARGIN_KEEP', 20))   # the values kept per measure
RUNS = int(os.environ.get('MARGIN_RUNS', 40))   # main's runs read
LEDGER = os.path.join(ROOT, 'docs', 'margins.json')
REPORT = os.path.join(ROOT, 'docs', 'MARGINS.md')
LINE = re.compile(r'MEASURE (\S+) (\S+) (-?[\d.eE+-]+) (-?[\d.eE+-]+) (max|min)\s*$')


def headroom(v, limit, d):
    """how far inside its limit a value ran, as a share of the limit (negative: over it)"""
    room = (limit - v) if d == 'max' else (v - limit)
    return room / abs(limit) if limit else room


def judge(vals):
    """the flags of one measure's values (oldest first): [(kind, words)]"""
    vs = vals[-LAST:]
    if not vs:
        return []
    rooms = [headroom(x['v'], x['limit'], x['dir']) for x in vs]
    out = []
    if min(rooms) < 0 <= max(rooms):
        out.append(('crossing', f'{sum(r < 0 for r in rooms)} of its last {len(rooms)} over the limit, the rest under'))
    elif 0 <= min(rooms) < NEAR:
        w = vs[rooms.index(min(rooms))]
        out.append(('near', f'{w["v"]:g} of {w["limit"]:g} ({min(rooms) * 100:.1f}% room) at its closest of the last {len(rooms)}'))
    return out


def fall(vals):
    """the two runs between which the headroom fell most: (older, newer) or None"""
    vs = vals[-LAST:]
    best, at = 0, None
    for a, b in zip(vs, vs[1:]):
        d = headroom(a['v'], a['limit'], a['dir']) - headroom(b['v'], b['limit'], b['dir'])
        if d > best:
            best, at = d, (a, b)
    return at


def git(*a):
    r = subprocess.run(['git'] + list(a), cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    return r.stdout.decode('utf-8', 'replace').strip()


def files_of(target):
    """what a target reads: its harness and the page's files its pass ran (tools/check_cache.py), as main has them"""
    try:
        import check_cache as cc
        fs = set(cc.harness(target))
        for _, p in cc.passes(target):
            fs |= set((p.get('cover') or {}).keys()) | set((p.get('blobs') or {}).keys())
        return sorted(fs)
    except Exception:
        return []


def owners(target, vals):
    """the merges to main that touched what the target reads between the two runs where its headroom fell most"""
    at = fall(vals)
    if not at:
        return []
    fs = files_of(target)
    log = git('log', '--first-parent', '--format=%h %s', f'{at[0]["sha"]}..{at[1]["sha"]}', '--', *fs) if fs else ''
    return [l[:120] for l in log.split('\n') if l][:4]


def collect():
    import mine_failures as mf
    rs = [r for r in mf.runs() if r['head_branch'] == 'main' and r['event'] == 'push' and r['conclusion'] in ('success', 'failure')][-RUNS:]  # (a run cancelled by the next landing has no jobs)
    print(f'{len(rs)} of main\'s runs', file=sys.stderr)

    def measures(rj):
        r, j = rj

        def fetch():
            raw = mf.gh(f"repos/{mf.REPO}/actions/jobs/{j['id']}/logs", raw=True)
            if raw is None:
                return None
            return [m.groups() for m in (LINE.search(l) for l in raw.split('\n')) if m]
        return r, j, mf.cached(f"margins/{j['id']}.json", fetch) or []
    with cf.ThreadPoolExecutor(8) as ex:
        J = dict(zip([r['id'] for r in rs], ex.map(mf.jobs, rs)))
        todo = [(r, j) for r in rs for j in J[r['id']] if j['conclusion'] in ('success', 'failure') and j['name'] not in mf.SKIP_JOBS]
        got = list(ex.map(measures, todo))
    series = collections.defaultdict(list)
    for r, j, ms in got:
        for target, name, v, limit, d in ms:
            series[(target, name)].append({'v': float(v), 'limit': float(limit), 'dir': d, 'sha': r['head_sha'][:10], 'at': r['created_at'], 'run': r['id']})
    out = []
    for (target, name), vals in sorted(series.items()):
        vals.sort(key=lambda x: x['at'])
        vals = vals[-KEEP:]
        flags = judge(vals)
        out.append({'target': target, 'name': name, 'dir': vals[-1]['dir'], 'limit': vals[-1]['limit'], 'values': vals,
                    'least_room': round(min(headroom(x['v'], x['limit'], x['dir']) for x in vals[-LAST:]), 4),
                    'flags': flags, 'owners': owners(target, vals) if flags else []})
    return {'made': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'runs': len(rs), 'near': NEAR, 'last': LAST,
            'measures': sorted(out, key=lambda m: m['least_room'])}


def write(L):
    json.dump(L, open(LEDGER, 'w'), indent=1)
    open(LEDGER, 'a').write('\n')
    md = ['# Margins', '', f'Made by `tools/mine_margins.py` on {L["made"]} from main\'s last {L["runs"]} runs: each measure a check '
          f'holds to a limit, its least headroom over its last {L["last"]} values, closest first. Flagged: under '
          f'{int(L["near"] * 100)}% of its limit (near), or on both sides of it (crossing). docs/CHECKS.md, "Margins".', '',
          '| Target | Measure | Last | Limit | Least room | Flag | What ate the room |', '|---|---|---|---|---|---|---|']
    for m in L['measures']:
        last = m['values'][-1]['v']
        fl = '; '.join(f'**{k}**: {w}' for k, w in m['flags'])
        md.append(f'| {m["target"]} | `{m["name"]}` | {last:g} | {m["dir"]} {m["limit"]:g} | {m["least_room"] * 100:.1f}% | {fl} | {"<br>".join(m["owners"])} |')
    if not L['measures']:
        md.append('| | (no MEASURE lines in main\'s runs yet) | | | | | |')
    open(REPORT, 'w').write('\n'.join(md) + '\n')
    print(f'{os.path.relpath(REPORT, ROOT)}: {len(L["measures"])} measures, {sum(bool(m["flags"]) for m in L["measures"])} flagged', file=sys.stderr)


def alarm():
    try:
        L = json.load(open(LEDGER))
    except (OSError, ValueError):
        print('ok   margins  no ledger yet (python3 tools/mine_margins.py)')
        return 0
    flagged = [m for m in L['measures'] if m['flags']]
    for m in flagged:
        for k, w in m['flags']:
            print(f'near margins  {m["target"]} {m["name"]}: {k}, {w}' + (f'; what ate it: {m["owners"][0]}' if m['owners'] else ''))
    print(f'ok   margins  {len(L["measures"])} measures from main\'s runs of {L["made"]}, {len(flagged)} near their limits (said, not failed)')
    return 0


def unit():
    def S(vs, limit, d='max'):
        return [{'v': v, 'limit': limit, 'dir': d, 'sha': 'x', 'at': str(i)} for i, v in enumerate(vs)]
    cases = [
        ('far under its ceiling', S([50, 52, 51], 60), []),
        ('within 5% of its ceiling, passing', S([50, 58, 59], 60), ['near']),
        ('on both sides of its ceiling', S([58, 61.8, 59], 60), ['crossing']),
        ('over its floor, near it', S([4.6, 4.62], 4.5, 'min'), ['near']),
        ('on both sides of its floor', S([4.6, 4.1], 4.5, 'min'), ['crossing']),
        ('far over its floor', S([7.0, 6.8], 4.5, 'min'), []),
        ("the guide's held-off way, 109 then 111 of 110", S([95, 109, 111], 110), ['crossing']),
        ('over its limit every time: a red, not a margin', S([62, 63], 60), []),
    ]
    bad = 0
    for name, vals, want in cases:
        got = [k for k, _ in judge(vals)]
        if got != want:
            bad += 1
            print(f'FAIL margins  {name}: flagged {got}, wanted {want}')
    f = fall(S([50, 51, 58, 59], 60))
    if not f or f[0]['v'] != 51 or f[1]['v'] != 58:
        bad += 1
        print(f'FAIL margins  the fall: {f}, wanted the step from 51 to 58')
    if bad:
        return 1
    print(f'ok   margins  the alarm flags a measure near its limit or on both sides of it, in {len(cases)} series and the fall')
    return alarm()


if __name__ == '__main__':
    if 'unit' in sys.argv:
        sys.exit(unit())
    if 'alarm' in sys.argv:
        sys.exit(alarm())
    write(collect())
